import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-surface ${className}`}>{children}</div>
  )
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon?: ReactNode
  title: string
  message?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      {icon && <div className="mb-1 text-muted/50">{icon}</div>}
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {message && <p className="max-w-xs text-[14px] leading-relaxed text-muted">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Entrada suave de tarjetas en listados */
export function Rise({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: [0.22, 0.8, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
}) {
  return (
    <div role="tablist" className="flex rounded-full border border-line bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`press relative flex h-9 flex-1 items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors
            ${value === o.value ? 'bg-surface-2 text-paper' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Círculos de filtro rápido, como los avatares de la referencia */
export function FilterCircle({
  active,
  label,
  count,
  onClick,
  children,
}: {
  active: boolean
  label: string
  count?: number
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button onClick={onClick} className="press flex w-16 shrink-0 flex-col items-center gap-1.5">
      <span
        className={`relative flex size-14 items-center justify-center rounded-full border-2 transition-colors
          ${active ? 'border-transparent' : 'border-line'}`}
        style={
          active
            ? {
                backgroundImage:
                  'linear-gradient(var(--color-surface), var(--color-surface)), linear-gradient(135deg, var(--color-accent), var(--color-accent-pink), var(--color-accent-violet))',
                backgroundOrigin: 'border-box',
                backgroundClip: 'padding-box, border-box',
              }
            : { background: 'var(--color-surface)' }
        }
      >
        {children}
        {count != null && count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </span>
      <span className={`text-[11px] leading-none ${active ? 'text-paper' : 'text-muted'}`}>{label}</span>
    </button>
  )
}
