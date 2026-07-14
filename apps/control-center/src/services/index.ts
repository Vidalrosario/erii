import type { Backend, BackendMode } from './backend'
import { detectBackendMode } from './backend'

export const backendMode: BackendMode = detectBackendMode()

let instance: Backend | null = null

/**
 * Punto único de acceso al backend. Si el modo es 'unconfigured'
 * la app muestra la pantalla de configuración y nunca llega aquí.
 */
export async function getBackend(): Promise<Backend> {
  if (instance) return instance
  if (backendMode === 'supabase') {
    const { SupabaseBackend } = await import('./supabaseBackend')
    instance = new SupabaseBackend(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    )
  } else if (backendMode === 'demo') {
    const { DemoBackend } = await import('./demoBackend')
    instance = new DemoBackend()
  } else {
    throw new Error('Backend sin configurar: define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY')
  }
  return instance
}
