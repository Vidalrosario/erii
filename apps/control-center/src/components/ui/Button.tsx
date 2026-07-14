import { forwardRef, type ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'surface' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const VARIANTS: Record<Variant, string> = {
  primary: 'gradient-accent text-white font-semibold shadow-lg shadow-black/40',
  surface: 'bg-surface text-paper border border-line',
  ghost: 'bg-transparent text-muted hover:text-paper',
  danger: 'bg-danger/15 text-danger border border-danger/30 font-semibold',
  outline: 'bg-transparent border border-line text-paper',
}

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-full',
  md: 'h-11 px-5 text-[15px] rounded-full',
  lg: 'h-13 px-6 text-base rounded-full',
  icon: 'h-11 w-11 rounded-full',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'surface', size = 'md', loading, className = '', children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 touch-target press select-none
        disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap
        ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white"
        />
      )}
      {children}
    </button>
  )
})
