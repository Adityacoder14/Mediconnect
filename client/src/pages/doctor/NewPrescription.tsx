import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { MedicineEditor, emptyMedicine } from '@/components/shared/MedicineEditor'
import { PatientPicker } from '@/components/shared/PatientPicker'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { prescriptionService } from '@/services/clinical.service'
import { patientService } from '@/services/people.service'
import type { Medicine, Patient, Prescription } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { todayStr } from '@/utils/format'
import { downloadPrescriptionPdf } from '@/utils/pdf'

export default function NewPrescription() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const settings = useClinicSettings()
  const [patient, setPatient] = useState<Patient | null>(null)
  const [diagnosis, setDiagnosis] = useState('')
  const [medicines, setMedicines] = useState<Medicine[]>([emptyMedicine()])
  const [advice, setAdvice] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<Prescription | null>(null)

  useEffect(() => {
    const id = params.get('patient')
    if (id) patientService.get(id).then(setPatient).catch(() => undefined)
  }, [params])

  const save = async () => {
    if (!patient) return toast.error('Choose a patient first.')
    setBusy(true)
    try {
      const rx = await prescriptionService.create({ patientId: patient.id, diagnosis, medicines: medicines.filter((m) => m.name.trim()), advice, followUpDate: followUp || undefined, source: 'digital' })
      setCreated(rx)
      toast.success(`Prescription ${rx.code} saved`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader title="New prescription" description="For follow-ups or repeat medicines outside a consultation. The patient is notified and can download it." />
      <div className="mx-auto max-w-4xl space-y-6">
        <Card className="p-5">
          <PatientPicker value={patient} onChange={setPatient} />
        </Card>
        <Card>
          <CardHeader title="Diagnosis and medicines" />
          <div className="space-y-4 p-5">
            <Input label="Diagnosis" required value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Essential hypertension, follow-up" />
            <MedicineEditor value={medicines} onChange={setMedicines} allergies={patient?.allergies} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Advice" />
          <div className="grid gap-4 p-5 md:grid-cols-[1fr_220px]">
            <Textarea label="Advice for the patient" rows={3} value={advice} onChange={(e) => setAdvice(e.target.value)} />
            <Input label="Follow-up date" type="date" min={todayStr()} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          </div>
        </Card>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={!patient || !diagnosis.trim() || !medicines.some((m) => m.name.trim())}>
            Save prescription
          </Button>
        </div>
      </div>
      {created && (
        <Modal
          open
          onClose={() => navigate('/doctor/prescriptions')}
          title="Prescription saved"
          footer={
            <>
              <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => void downloadPrescriptionPdf(created, settings)}>
                Download PDF
              </Button>
              <Button onClick={() => navigate('/doctor/prescriptions')}>Done</Button>
            </>
          }
        >
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> {created.code} was added to {created.patient?.user?.name}'s record and they were notified.
          </p>
        </Modal>
      )}
    </div>
  )
}
