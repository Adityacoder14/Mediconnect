import { cn } from '@/utils/cn'
import { initials } from '@/utils/format'

const palette = [
  'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
]

const sizes = { xs: 'h-7 w-7 text-[11px]', sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-lg', xl: 'h-24 w-24 text-2xl' }

interface AvatarProps {
  name: string
  src?: string
  size?: keyof typeof sizes
  className?: string
}

export function Avatar({ name, src, size = 'sm', className }: AvatarProps) {
  const color = palette[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % palette.length]
  if (src) {
    return <img src={src} alt="" className={cn('shrink-0 rounded-full object-cover', sizes[size], className)} referrerPolicy="no-referrer" />
  }
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', sizes[size], color, className)}>
      {initials(name)}
    </span>
  )
}
