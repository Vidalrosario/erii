import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'

/**
 * Bottom sheet móvil (física suave) que en escritorio se convierte
 * en un diálogo centrado. Accesible: role=dialog, cierre con Escape.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  tall,
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  tall?: boolean
}) {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.button
            aria-label="Cerrar"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`glass-strong relative flex w-full flex-col rounded-t-sheet sm:max-w-lg sm:rounded-sheet
              ${tall ? 'max-h-[92dvh] h-[92dvh] sm:h-auto sm:max-h-[85dvh]' : 'max-h-[85dvh]'}`}
            initial={reduced ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 380 }}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-paper/20 sm:hidden" />
            <div className="flex items-center justify-between px-5 pb-1 pt-3">
              {title ? <h2 className="font-display text-lg font-semibold">{title}</h2> : <span />}
              <button
                onClick={onClose}
                aria-label="Cerrar"
                className="touch-target press -mr-2 flex items-center justify-center rounded-full text-muted hover:text-paper"
              >
                <X size={20} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-safe">
              <div className="pb-6">{children}</div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/** Confirmación para acciones destructivas o importantes */
export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  danger,
  loading,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  loading?: boolean
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-5">
        <div className="text-[15px] leading-relaxed text-muted">{message}</div>
        <p className="text-[13px] text-muted/70">Esta acción quedará registrada en la auditoría.</p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="press h-12 flex-1 rounded-full border border-line bg-surface text-[15px]"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`press h-12 flex-1 rounded-full text-[15px] font-semibold disabled:opacity-50
              ${danger ? 'bg-danger text-white' : 'gradient-accent text-white'}`}
          >
            {loading ? 'Procesando…' : confirmLabel}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
