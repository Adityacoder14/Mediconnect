import { useState } from 'react'
import { Receipt } from 'lucide-react'
import { InvoiceModal } from '@/components/shared/InvoiceModal'
import { InvoiceStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { billingService } from '@/services/billing.service'
import type { Invoice } from '@/types'
import { formatCurrency, formatDate } from '@/utils/format'

export default function Bills() {
  const { data, loading, error, reload, setData } = useApi(() => billingService.list(), [])
  const [open, setOpen] = useState<Invoice | null>(null)
  useRealtime(['invoices:changed'], () => void reload(true))

  const due = data?.filter((i) => i.status === 'unpaid') ?? []
  const paidTotal = data?.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0) ?? 0
  const dueTotal = due.reduce((s, i) => s + i.total, 0)

  return (
    <div>
      <PageHeader title="Bills and payments" description="Pay outstanding bills online and download receipts for insurance claims." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Amount due</p>
          <p className={`num mt-1 text-3xl font-bold ${dueTotal ? 'text-pulse-600' : 'text-slate-900 dark:text-white'}`}>{formatCurrency(dueTotal)}</p>
          <p className="mt-1 text-xs text-slate-500">{due.length} unpaid bill(s)</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Paid so far</p>
          <p className="num mt-1 text-3xl font-bold text-slate-900 dark:text-white">{formatCurrency(paidTotal)}</p>
          <p className="mt-1 text-xs text-slate-500">All time</p>
        </Card>
        <Card className="flex flex-col justify-center p-5">
          {due[0] ? (
            <>
              <p className="text-sm text-slate-500">Oldest unpaid: {due[due.length - 1].code}</p>
              <Button className="mt-2" onClick={() => setOpen(due[due.length - 1])}>
                Pay {formatCurrency(due[due.length - 1].total)}
              </Button>
            </>
          ) : (
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">You have no pending bills.</p>
          )}
        </Card>
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Invoice>
          data={data}
          loading={loading}
          rowKey={(i) => i.id}
          onRowClick={setOpen}
          empty={{ title: 'No bills yet', icon: <Receipt className="h-6 w-6" /> }}
          columns={[
            { key: 'code', header: 'Invoice', sortValue: (i) => i.code, render: (i) => <span className="num font-semibold text-slate-900 dark:text-white">{i.code}</span> },
            { key: 'date', header: 'Date', sortValue: (i) => i.createdAt, render: (i) => formatDate(i.createdAt) },
            { key: 'items', header: 'For', hideOnMobile: true, render: (i) => <span className="line-clamp-1 text-slate-600 dark:text-slate-300">{i.items.map((x) => x.description).join(', ')}</span> },
            { key: 'total', header: 'Amount', sortValue: (i) => i.total, render: (i) => <span className="num font-semibold">{formatCurrency(i.total)}</span> },
            { key: 'status', header: 'Status', render: (i) => <InvoiceStatusBadge status={i.status} /> },
          ]}
        />
      </Card>
      {open && (
        <InvoiceModal
          invoice={open}
          mode="patient"
          onClose={() => setOpen(null)}
          onChanged={(inv) => {
            setData((list) => list?.map((x) => (x.id === inv.id ? inv : x)) ?? null)
            setOpen(inv)
          }}
        />
      )}
    </div>
  )
}
