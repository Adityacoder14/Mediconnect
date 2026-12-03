import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, SearchX } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { prescriptionService } from '@/services/clinical.service'
import type { PrescriptionVerification } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatDateTime } from '@/utils/format'

/** Public page opened by scanning the QR code on a prescription PDF */
export default function VerifyPrescription() {
  useDocumentTitle('Verify a prescription')
  const { code } = useParams()
  const navigate = useNavigate()
  const [input, setInput] = useState(code ?? '')
  const [result, setResult] = useState<PrescriptionVerification | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!code) return
    setLoading(true)
    setError('')
    setResult(null)
    prescriptionService
      .verify(code)
      .then(setResult)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [code])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (input.trim()) navigate(`/verify/${input.trim().toUpperCase()}`)
  }

  return (
    <div className="min-h-screen bg-paper dark:bg-night-900">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5">
        <Link to="/">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Verify a prescription</h1>
        <p className="mt-1 text-sm text-slate-500">Pharmacists and patients can confirm that a MediConnect prescription is genuine. Scan its QR code or type the prescription number.</p>
        <form onSubmit={submit} className="mt-6 flex gap-2">
          <Input wrapperClassName="flex-1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. RX-5012" aria-label="Prescription number" />
          <Button type="submit">Verify</Button>
        </form>

        <div className="mt-8">
          {loading && (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          )}
          {error && (
            <div className="card flex items-start gap-3 p-5">
              <SearchX className="h-7 w-7 shrink-0 text-pulse-600" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Not verified</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{error} Check the number, or contact the clinic before dispensing.</p>
              </div>
            </div>
          )}
          {result && (
            <div className="card overflow-hidden">
              <div className="flex items-center gap-3 bg-emerald-50 px-5 py-4 dark:bg-emerald-500/10">
                <BadgeCheck className="h-8 w-8 text-emerald-600" />
                <div>
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">Genuine prescription</p>
                  <p className="text-sm text-emerald-800/80 dark:text-emerald-200/80">
                    {result.code}, issued {formatDateTime(result.issuedAt)} by {result.clinicName}
                  </p>
                </div>
              </div>
              <dl className="grid gap-4 p-5 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Doctor</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{result.doctorName}</dd>
                  <dd className="text-xs text-slate-500">{result.doctorQualification}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Registration number</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{result.registrationNo}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Patient</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{result.patientInitials}</dd>
                  <dd className="text-xs text-slate-500">Initials only, for privacy</dd>
                </div>
              </dl>
              <div className="border-t border-line px-5 py-4 dark:border-night-700">
                <p className="mb-2 text-xs font-semibold text-slate-500">Medicines</p>
                <ul className="space-y-1.5 text-sm">
                  {result.medicines.map((m, i) => (
                    <li key={i} className="flex flex-wrap gap-x-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{m.name}</span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {[m.dosage, m.frequency, m.duration].filter(Boolean).join(', ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
