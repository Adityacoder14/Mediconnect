import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronDown, FileImage, RotateCcw, ScanText, Sparkles, WandSparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import { onOcrProgress, preprocessImage, type OcrProgress } from '@/ai/ocrEngine'
import { parsePrescription } from '@/ai/prescriptionParser'
import { OCR_SAMPLES } from '@/ai/samples'
import { MedicineEditor } from '@/components/shared/MedicineEditor'
import { PatientPicker } from '@/components/shared/PatientPicker'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Field'
import { FileDropzone } from '@/components/ui/FileDropzone'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Switch } from '@/components/ui/Switch'
import { Tabs } from '@/components/ui/Tabs'
import { aiService } from '@/services/ai.service'
import { prescriptionService } from '@/services/clinical.service'
import { uploadService } from '@/services/misc.service'
import { patientService } from '@/services/people.service'
import type { Medicine, OcrResult, Patient, Prescription } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { env } from '@/config/env'

type Stage = 'idle' | 'running' | 'done'

/** AI module 2: photo of a paper prescription -> structured, editable medicines */
export default function PrescriptionOcr() {
  const [file, setFile] = useState<File | null>(null)
  const [sampleId, setSampleId] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [cleanedUrl, setCleanedUrl] = useState('')
  const [view, setView] = useState('original')
  const [binarise, setBinarise] = useState(false)
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState<OcrProgress | null>(null)
  const [result, setResult] = useState<OcrResult | null>(null)
  const [fallback, setFallback] = useState(false)
  const [showText, setShowText] = useState(false)
  const [medicines, setMedicines] = useState<Medicine[]>([])
  const [confidence, setConfidence] = useState<number[]>([])
  const [patient, setPatient] = useState<Patient | null>(null)
  const [diagnosis, setDiagnosis] = useState('')
  const [advice, setAdvice] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<Prescription | null>(null)

  useEffect(() => onOcrProgress(setProgress), [])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    let alive = true
    preprocessImage(file, binarise)
      .then((u) => alive && setCleanedUrl(u))
      .catch(() => alive && setCleanedUrl(''))
    return () => {
      alive = false
      URL.revokeObjectURL(url)
    }
  }, [file, binarise])

  const reset = () => {
    setFile(null)
    setSampleId(null)
    setResult(null)
    setStage('idle')
    setMedicines([])
    setConfidence([])
    setPatient(null)
    setDiagnosis('')
    setAdvice('')
    setSaved(null)
    setFallback(false)
  }

  const pick = (f: File, sample: string | null = null) => {
    if (!f.type.startsWith('image/')) {
      toast.error('Upload a JPG or PNG photo of the prescription.')
      return
    }
    reset()
    setFile(f)
    setSampleId(sample)
  }

  const loadSample = async (id: string) => {
    const sample = OCR_SAMPLES.find((s) => s.id === id)!
    const blob = await fetch(sample.url).then((r) => r.blob())
    pick(new File([blob], `${id}-prescription.jpg`, { type: 'image/jpeg' }), id)
  }

  const applyResult = async (res: OcrResult) => {
    setResult(res)
    setMedicines(res.medicines.map(({ name, dosage, frequency, duration, instructions }) => ({ name, dosage, frequency, duration, instructions })))
    setConfidence(res.medicines.map((m) => m.confidence))
    setDiagnosis(res.detected.diagnosis ?? '')
    setAdvice(res.detected.advice ?? '')
    setStage('done')
    if (res.detected.patientName) {
      const matches = await patientService.list({ q: res.detected.patientName }).catch(() => [])
      if (matches.length === 1) {
        setPatient(matches[0])
        toast.success(`Matched patient ${matches[0].user?.name}`)
      }
    }
  }

  const run = async () => {
    if (!file) return
    setStage('running')
    setProgress({ stage: 'preprocessing', progress: 0.05, message: 'Uploading the image' })
    try {
      const res = await aiService.ocr(file, binarise)
      await applyResult(res)
      toast.success(`Found ${res.medicines.length} medicine(s)`)
    } catch (err) {
      const sample = OCR_SAMPLES.find((s) => s.id === sampleId)
      if (sample) {
        // Offline demo safety net: parse the known text of the sample
        const parsed = parsePrescription(sample.text)
        setFallback(true)
        await applyResult({ text: sample.text, confidence: 0.9, ...parsed, engine: 'Offline fallback: sample text + MediConnect parser', durationMs: 0 })
        toast('OCR model could not load, so the sample text was used.', { icon: 'ℹ️' })
      } else {
        setStage('idle')
        toast.error(getErrorMessage(err))
      }
    }
  }

  const save = async () => {
    if (!file || !patient) return
    setSaving(true)
    try {
      const uploaded = await uploadService.upload(file)
      const avg = confidence.length ? confidence.reduce((a, b) => a + b, 0) / confidence.length : result?.confidence
      const rx = await prescriptionService.create({
        patientId: patient.id,
        diagnosis: diagnosis || 'Digitised prescription',
        medicines: medicines.filter((m) => m.name.trim()),
        advice,
        source: 'ocr',
        originalImage: uploaded.url,
        ocrConfidence: avg ? Number(avg.toFixed(2)) : undefined,
      })
      setSaved(rx)
      toast.success(`Saved as ${rx.code}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const pct = Math.round((progress?.progress ?? 0) * 100)

  return (
    <div>
      <PageHeader
        title="Prescription OCR"
        description="Photograph a paper prescription. AI reads the text and turns it into medicine, dose, frequency and duration that you check and save to the patient's record."
        actions={
          (file || result) && (
            <Button variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={reset}>
              Start over
            </Button>
          )
        }
      />

      {saved ? (
        <Card className="mx-auto max-w-xl p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
          <p className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Prescription digitised</p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            {saved.code} with {saved.medicines.length} medicines was added to {saved.patient?.user?.name}'s record.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="outline" onClick={reset}>
              Scan another
            </Button>
            <Link to="/doctor/prescriptions">
              <Button>View prescriptions</Button>
            </Link>
          </div>
        </Card>
      ) : !file ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Card className="p-6">
            <FileDropzone accept="image/*" onFile={(f) => pick(f)} title="Drop a photo of the prescription, or click to browse" hint="JPG or PNG. Hold the phone flat, in good light, so the whole page is visible." />
            <p className="mt-6 text-sm font-semibold text-slate-900 dark:text-white">No prescription handy? Try a sample</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {OCR_SAMPLES.map((s) => (
                <button key={s.id} type="button" onClick={() => void loadSample(s.id)} className="group overflow-hidden rounded-xl border border-line text-left hover:border-brand-400 dark:border-night-600">
                  <img src={s.url} alt="" className="h-36 w-full object-cover object-top opacity-90 group-hover:opacity-100" />
                  <span className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                    <FileImage className="h-4 w-4 text-brand-600" /> {s.label}
                  </span>
                </button>
              ))}
            </div>
          </Card>
          <Card className="h-fit p-5 text-sm text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">How the AI pipeline works</p>
            <ol className="mt-3 list-decimal space-y-2 pl-4">
              <li>
                <strong>Clean-up:</strong> {env.useMock ? 'the photo is resized, turned grey and its contrast stretched on a canvas.' : 'OpenCV resizes the photo, removes noise, boosts contrast (CLAHE) and straightens tilted text.'}
              </li>
              <li>
                <strong>Text recognition:</strong> {env.useMock ? 'an LSTM neural network (Tesseract.js) reads every line in the browser.' : 'a deep-learning OCR model (PaddleOCR, or EasyOCR) in the Python FastAPI service finds and reads every line.'}
              </li>
              <li>
                <strong>Understanding:</strong> rules find the medicine form, name, dose (mg, ml), frequency (1-0-1, BD, TDS) and duration (x 5 days), and correct spelling against a list of {`150+`} medicines.
              </li>
              <li>
                <strong>Review:</strong> each row shows a confidence score. Low-confidence rows are marked for you to check.
              </li>
            </ol>
          </Card>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <Card>
              <CardHeader
                title="Image"
                action={
                  <Tabs
                    value={view}
                    onChange={setView}
                    tabs={[
                      { id: 'original', label: 'Original' },
                      { id: 'cleaned', label: 'Cleaned for OCR' },
                    ]}
                  />
                }
              />
              <div className="p-4">
                {(view === 'cleaned' && cleanedUrl) || previewUrl ? <img src={view === 'cleaned' && cleanedUrl ? cleanedUrl : previewUrl} alt="Prescription" className="max-h-[520px] w-full rounded-xl border border-line object-contain dark:border-night-600" /> : <div className="h-80 animate-pulse rounded-xl bg-slate-100 dark:bg-night-700" />}
                <div className="mt-4">
                  <Switch checked={binarise} onChange={setBinarise} label="Black and white mode" description="Helps with faint or shadowed photos" disabled={stage === 'running'} />
                </div>
              </div>
            </Card>
            {result && (
              <Card>
                <button type="button" onClick={() => setShowText((s) => !s)} className="flex w-full items-center justify-between px-5 py-4 text-left" aria-expanded={showText}>
                  <span className="font-semibold text-slate-900 dark:text-white">Raw text read by OCR</span>
                  <ChevronDown className={cn('h-4 w-4 transition-transform', showText && 'rotate-180')} />
                </button>
                {showText && <pre className="max-h-72 overflow-auto border-t border-line px-5 py-4 font-mono text-xs whitespace-pre-wrap text-slate-700 dark:border-night-700 dark:text-slate-300">{result.text}</pre>}
              </Card>
            )}
          </div>

          <div className="space-y-4">
            {stage !== 'done' && (
              <Card className="p-6">
                {stage === 'running' ? (
                  <div>
                    <p className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                      <WandSparkles className="h-5 w-5 animate-pulse text-brand-600" /> {progress?.message ?? 'Working'}
                    </p>
                    <ProgressBar className="mt-4" value={progress?.stage === 'recognizing' ? 20 + pct * 0.75 : progress?.stage === 'parsing' ? 96 : progress?.stage === 'loading' ? 5 + pct * 0.15 : 4} />
                    <p className="mt-2 text-xs text-slate-500">The first run downloads the OCR model (about 4 MB). Later runs are faster.</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <ScanText className="mx-auto h-10 w-10 text-brand-600" />
                    <p className="mt-3 font-semibold text-slate-900 dark:text-white">Ready to read this prescription</p>
                    <p className="mt-1 text-sm text-slate-500">Check the cleaned image. Switch on black and white mode if the text looks faint.</p>
                    <Button className="mt-5" size="lg" icon={<Sparkles className="h-5 w-5" />} onClick={run}>
                      Read prescription
                    </Button>
                  </div>
                )}
              </Card>
            )}

            {stage === 'done' && result && (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="success">{medicines.length} medicines found</Badge>
                    <Badge tone={result.confidence >= 0.8 ? 'success' : 'warning'}>Text confidence {Math.round(result.confidence * 100)}%</Badge>
                    {result.durationMs > 0 && <Badge>{(result.durationMs / 1000).toFixed(1)} s</Badge>}
                    {fallback && <Badge tone="warning">Offline fallback</Badge>}
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-slate-500">Name on paper</dt>
                      <dd className="font-medium">{result.detected.patientName ?? 'Not found'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Date on paper</dt>
                      <dd className="font-medium">{result.detected.date ?? 'Not found'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Written by</dt>
                      <dd className="font-medium">{result.detected.doctorName ?? 'Not found'}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-slate-500">Engine: {result.engine}</p>
                </Card>
                <Card>
                  <CardHeader title="Check the medicines" description="Edit anything the OCR got wrong. Rows below 80% confidence are marked." />
                  <div className="p-5">
                    <MedicineEditor value={medicines} onChange={(m) => { setMedicines(m); setConfidence((c) => c.slice(0, m.length)) }} confidence={confidence} allergies={patient?.allergies} />
                  </div>
                </Card>
                <Card>
                  <CardHeader title="Save to a patient's record" />
                  <div className="space-y-4 p-5">
                    <PatientPicker value={patient} onChange={setPatient} />
                    <Input label="Diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="As written on the prescription" />
                    <Textarea label="Advice" rows={2} value={advice} onChange={(e) => setAdvice(e.target.value)} />
                    <div className="flex justify-end">
                      <Button onClick={save} loading={saving} disabled={!patient || !medicines.some((m) => m.name.trim())}>
                        Save digital prescription
                      </Button>
                    </div>
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
