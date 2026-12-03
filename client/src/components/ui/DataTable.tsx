import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { EmptyState } from './EmptyState'
import { Skeleton } from './Spinner'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** value used for sorting; leave out to make the column unsortable */
  sortValue?: (row: T) => string | number
  className?: string
  /** hide on small screens */
  hideOnMobile?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[] | null
  rowKey: (row: T) => string
  loading?: boolean
  pageSize?: number
  onRowClick?: (row: T) => void
  empty?: { title: string; description?: string; icon?: ReactNode; action?: ReactNode }
  initialSort?: { key: string; dir: 'asc' | 'desc' }
}

/** Table with sorting and pages, used on almost every list screen */
export function DataTable<T>({ columns, data, rowKey, loading, pageSize = 10, onRowClick, empty, initialSort }: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    const rows = data ?? []
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col?.sortValue) return rows
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const va = col.sortValue!(a)
      const vb = col.sortValue!(b)
      return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))) * dir
    })
  }, [data, sort, columns])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pages - 1)
  const visible = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)

  const toggleSort = (key: string) => {
    setPage(0)
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  if (loading && !data) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }

  if (!sorted.length) {
    return <EmptyState title={empty?.title ?? 'Nothing here yet'} description={empty?.description} icon={empty?.icon} action={empty?.action} />
  }

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-slate-500 dark:border-night-700 dark:text-slate-400">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-3 font-semibold', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                  {c.sortValue ? (
                    <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      {c.header}
                      {sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={cn(loading && 'opacity-60')}>
            {visible.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'border-b border-line/70 last:border-0 dark:border-night-700/70',
                  onRowClick && 'cursor-pointer hover:bg-brand-50/50 dark:hover:bg-night-700/50',
                )}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3 align-middle', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-slate-500 dark:border-night-700 dark:text-slate-400">
          <span className="num">
            {safePage * pageSize + 1} to {Math.min(sorted.length, (safePage + 1) * pageSize)} of {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
              className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-night-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="num px-2">
              Page {safePage + 1} of {pages}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= pages - 1}
              onClick={() => setPage(safePage + 1)}
              className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-night-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
