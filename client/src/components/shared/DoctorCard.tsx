import { Clock, Languages, Video } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import type { Doctor } from '@/types'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import { RatingStars } from './RatingStars'

interface DoctorCardProps {
  doctor: Doctor
  selected?: boolean
  onSelect?: () => void
}

export function DoctorCard({ doctor, selected, onSelect }: DoctorCardProps) {
  const name = doctor.user?.name ?? 'Doctor'
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex w-full flex-col gap-3 rounded-2xl border bg-white p-4 text-left transition-colors dark:bg-night-800',
        selected ? 'border-brand-600 ring-2 ring-brand-500/25' : 'border-line hover:border-brand-300 dark:border-night-600 dark:hover:border-brand-500/50',
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar name={name} src={doctor.user?.avatar} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900 dark:text-white">{name}</p>
          <p className="text-sm text-brand-700 dark:text-brand-300">{doctor.specialization}</p>
          <p className="truncate text-xs text-slate-500">{doctor.qualification}</p>
        </div>
        <div className="text-right">
          <p className="num text-base font-bold text-slate-900 dark:text-white">{formatCurrency(doctor.fee)}</p>
          <p className="text-[11px] text-slate-500">per visit</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <RatingStars value={doctor.rating} showValue count={doctor.ratingCount} />
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {doctor.experienceYears} yrs experience
        </span>
        <span className="inline-flex items-center gap-1">
          <Languages className="h-3.5 w-3.5" /> {doctor.languages.join(', ')}
        </span>
        {doctor.videoConsult && (
          <span className="inline-flex items-center gap-1 text-brand-700 dark:text-brand-300">
            <Video className="h-3.5 w-3.5" /> Video visits
          </span>
        )}
      </div>
    </button>
  )
}
