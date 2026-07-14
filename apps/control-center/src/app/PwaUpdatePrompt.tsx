import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

/**
 * Actualización controlada de la PWA: cuando hay una versión nueva,
 * se avisa y el usuario decide cuándo aplicarla (nunca a mitad de un
 * formulario). En desarrollo el service worker está deshabilitado.
 */
export function PwaUpdatePrompt() {
  const [needsUpdate, setNeedsUpdate] = useState(false)
  const [apply, setApply] = useState<(() => Promise<void>) | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
    const update = registerSW({
      onNeedRefresh() {
        setNeedsUpdate(true)
      },
    })
    setApply(() => () => update(true))
  }, [])

  if (!needsUpdate) return null
  return (
    <div className="glass-strong fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+12px)] z-[70] mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-float">
      <p className="text-[13px] leading-snug">
        Hay una versión nueva de OTHERLEVEL lista.
      </p>
      <button
        onClick={() => void apply?.()}
        className="gradient-accent press h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold text-white"
      >
        Actualizar
      </button>
    </div>
  )
}
