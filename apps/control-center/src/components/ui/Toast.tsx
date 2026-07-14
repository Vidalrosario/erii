import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react'

type Kind = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  kind: Kind
  title: string
  detail?: string
}

const ToastContext = createContext<{ push: (kind: Kind, title: string, detail?: string) => void } | null>(null)

const ICONS: Record<Kind, ReactNode> = {
  success: <CheckCircle2 size={18} className="text-ok" />,
  error: <XCircle size={18} className="text-danger" />,
  warning: <AlertTriangle size={18} className="text-warn" />,
  info: <Info size={18} className="text-accent" />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const push = useCallback((kind: Kind, title: string, detail?: string) => {
    const id = ++seq.current
    setItems((xs) => [...xs, { id, kind, title, detail }].slice(-3))
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      {/* No bloquea la pantalla: flota sobre la barra inferior */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+116px)]"
      >
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: 24, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 12, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', damping: 26, stiffness: 420 }}
              className="glass-strong pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-2xl px-4 py-3 shadow-float"
            >
              <span className="mt-px shrink-0">{ICONS[t.kind]}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium leading-snug">{t.title}</span>
                {t.detail && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{t.detail}</span>}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider')
  return {
    success: (t: string, d?: string) => ctx.push('success', t, d),
    error: (t: string, d?: string) => ctx.push('error', t, d),
    warning: (t: string, d?: string) => ctx.push('warning', t, d),
    info: (t: string, d?: string) => ctx.push('info', t, d),
  }
}
