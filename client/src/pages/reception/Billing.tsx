import { useMemo, useState } from 'react'
import { Download, ReceiptText } from 'lucide-react'
import { CreateInvoiceModal } from '@/components/shared/CreateInvoiceModal'
import { InvoiceModal } from '@/components/shared/InvoiceModal'
import { InvoiceStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { PAYMENT_METHODS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { useRealtime } from '@/hooks/useRealtime'
import { billingService } from '@/services/billing.service'
import type { Invoice } from '@/types'
import { exportCsv } from '@/utils/csv'
import { formatCurrency, formatDate, formatDateTime, todayStr } from '@/utils/format'

export default function Billing({ title = 'Billing', description = 'Create bills, record payments and print receipts.' }: { title?: string; description?: string }) {
  const [tab, setTab] = useState('unpaid')
  const [q, setQ] = useState('')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => billingService.list({ q: debounced || undefined }), [debounced])
  const [createOpen, setCreateOpen] = useState(false)
  const [open, setOpen] = useState<Invoice | null>(null)
  useRealtime(['invoices:changed'], () => void reload(true))

  const rows = useMemo(() => (data ?? []).filter((i) => tab === 'all' || i.status === tab), [data, tab])
  const today = todayStr()
  const collectedToday = (data ?? []).filter((i) => i.status === 'paid' && i.paidAt?.slice(0, 10) === today).reduce((s, i) => s + i.total, 0)
  const pending = (data ?? []).filter((i) => i.status === 'unpaid').reduce((s, i) => s + i.total, 0)

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <Button
              variant="outline"
              icon={<Download className="h-4 w-4" />}
              onClick={() =>
                exportCsv(`invoices-${today}`, rows, [
                  { header: 'Invoice', value: (i) => i.code },
                  { header: 'Date', value: (i) => i.createdAt.slice(0, 10) },
                  { header: 'Patient', value: (i) => i.patient?.user?.name },
                  { header: 'Patient ID', value: (i) => i.patient?.code },
                  { header: 'Subtotal', value: (i) => i.subtotal },
                  { header: 'Discount', value: (i) => i.discount },
                  { header: 'Tax', value: (i) => i.tax },
                  { header: 'Total', value: (i) => i.total },
                  { header: 'Status', value: (i) => i.status },
                  { header: 'Method', value: (i) => (i.paymentMethod ? PAYMENT_METHODS[i.paymentMethod] : '') },
                  { header: 'Paid at', value: (i) => i.paidAt ?? '' },
                ])
              }
            >
              Export CSV
            </Button>
            <Button icon={<ReceiptText className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              New bill
            </Button>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Collected today</p>
          <p className="num mt-1 text-3xl font-bold text-slate-900 dark:text-white">{formatCurrency(collectedToday)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Waiting to be collected</p>
          <p className="num mt-1 text-3xl font-bold text-pulse-600">{formatCurrency(pending)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Bills this list</p>
          <p className="num mt-1 text-3xl font-bold text-slate-900 dark:text-white">{rows.length}</p>
        </Card>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'unpaid', label: 'Unpaid', count: (data ?? []).filter((i) => i.status === 'unpaid').length },
            { id: 'paid', label: 'Paid' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'all', label: 'All' },
          ]}
        />
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search invoice or patient" />
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Invoice>
          data={rows}
          loading={loading}
          rowKey={(i) => i.id}
          onRowClick={setOpen}
          pageSize={12}
          empty={{ title: 'No bills here', icon: <ReceiptText className="h-6 w-6" /> }}
          columns={[
            { key: 'code', header: 'Invoice', sortValue: (i) => i.code, render: (i) => <span className="num font-semibold text-slate-900 dark:text-white">{i.code}</span> },
            { key: 'date', header: 'Date', sortValue: (i) => i.createdAt, render: (i) => formatDate(i.createdAt) },
            {
              key: 'patient',
              header: 'Patient',
              sortValue: (i) => i.patient?.user?.name ?? '',
              render: (i) => (
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{i.patient?.user?.name}</p>
                  <p className="text-xs text-slate-500">{i.patient?.code}</p>
                </div>
              ),
            },
            { key: 'total', header: 'Amount', sortValue: (i) => i.total, render: (i) => <span className="num font-semibold">{formatCurrency(i.total)}</span> },
            { key: 'status', header: 'Status', render: (i) => <InvoiceStatusBadge status={i.status} /> },
            { key: 'paid', header: 'Payment', hideOnMobile: true, render: (i) => (i.paidAt ? <span className="text-xs text-slate-500">{PAYMENT_METHODS[i.paymentMethod ?? 'cash']}, {formatDateTime(i.paidAt)}</span> : '-') },
          ]}
        />
      </Card>
      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(inv) => { void reload(true); setOpen(inv) }} />
      {open && <InvoiceModal invoice={open} mode="staff" onClose={() => setOpen(null)} onChanged={(inv) => { setOpen(inv); void reload(true) }} />}
    </div>
  )
}
