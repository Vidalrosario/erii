import type { ReactNode } from 'react'

export type Tone = 'ok' | 'warn' | 'danger' | 'muted' | 'accent'

const TONES: Record<Tone, string> = {
  ok: 'bg-ok/12 text-ok border-ok/25',
  warn: 'bg-warn/12 text-warn border-warn/25',
  danger: 'bg-danger/12 text-danger border-danger/25',
  muted: 'bg-paper/6 text-muted border-line',
  accent: 'bg-accent/12 text-accent border-accent/25',
}

export function Badge({
  tone = 'muted',
  children,
  className = '',
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function Dot({ tone = 'muted' }: { tone?: Tone }) {
  const color =
    tone === 'ok' ? 'bg-ok' : tone === 'warn' ? 'bg-warn' : tone === 'danger' ? 'bg-danger' : tone === 'accent' ? 'bg-accent' : 'bg-muted'
  return <span aria-hidden className={`inline-block size-1.5 rounded-full ${color}`} />
}
