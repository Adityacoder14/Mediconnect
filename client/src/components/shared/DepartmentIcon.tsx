import { Baby, Bone, Brain, Droplet, Droplets, Ear, Eye, HeartHandshake, HeartPulse, Smile, Sparkles, Stethoscope, UtensilsCrossed, Wind, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = { Baby, Bone, Brain, Droplet, Droplets, Ear, Eye, HeartHandshake, HeartPulse, Smile, Sparkles, Stethoscope, UtensilsCrossed, Wind }

export const DEPARTMENT_ICON_NAMES = Object.keys(ICONS)

export function DepartmentIcon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Stethoscope
  return <Icon className={className} aria-hidden />
}
