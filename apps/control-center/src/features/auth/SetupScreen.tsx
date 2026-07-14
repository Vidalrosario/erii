// Pantalla que aparece cuando la app está desplegada SIN credenciales
// de Supabase. Nunca mostramos datos falsos: explicamos qué falta y dónde va.
export function SetupScreen() {
  return (
    <div className="flex min-h-dvh flex-col justify-center px-6 pb-safe pt-safe">
      <div className="mx-auto w-full max-w-md">
        <span className="gradient-accent mb-5 flex size-14 items-center justify-center rounded-2xl text-2xl font-black text-white">
          O
        </span>
        <h1 className="font-display text-3xl font-bold">Falta un paso</h1>
        <p className="mt-3 leading-relaxed text-muted">
          OTHERLEVEL Control Center está instalado, pero todavía no está conectado a su base de
          datos. No se muestra información de ejemplo: solo datos reales.
        </p>
        <ol className="mt-6 space-y-4 text-[15px] leading-relaxed">
          <li className="rounded-2xl border border-line bg-surface p-4">
            <b>1.</b> Crea un proyecto gratis en <b>supabase.com</b> y ejecuta las migraciones de{' '}
            <code className="text-cream">supabase/migrations/</code>.
          </li>
          <li className="rounded-2xl border border-line bg-surface p-4">
            <b>2.</b> Copia <code className="text-cream">Project URL</code> y la clave{' '}
            <code className="text-cream">anon</code> desde Settings → API.
          </li>
          <li className="rounded-2xl border border-line bg-surface p-4">
            <b>3.</b> Pégalas como <code className="text-cream">VITE_SUPABASE_URL</code> y{' '}
            <code className="text-cream">VITE_SUPABASE_ANON_KEY</code> en las variables de entorno
            del sitio (Netlify → Site configuration → Environment variables) y vuelve a desplegar.
          </li>
        </ol>
        <p className="mt-6 text-[13px] text-muted/70">
          Guía completa en <code>docs/CONFIGURACION.md</code> del repositorio.
        </p>
      </div>
    </div>
  )
}
