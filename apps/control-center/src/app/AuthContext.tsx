import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { SessionUser } from '@/types/domain'
import type { Backend } from '@/services/backend'
import { backendMode, getBackend } from '@/services'
import { can, type Ability } from '@/lib/permissions'

interface AuthState {
  loading: boolean
  user: SessionUser | null
  backend: Backend | null
  can: (ability: Ability) => boolean
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<SessionUser | null>(null)
  const [backend, setBackend] = useState<Backend | null>(null)

  const refresh = useCallback(async () => {
    if (backendMode === 'unconfigured') {
      setLoading(false)
      return
    }
    const b = await getBackend()
    setBackend(b)
    setUser(await b.getSessionUser())
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!backend) return
    return backend.onAuthChange(setUser)
  }, [backend])

  const signOut = useCallback(async () => {
    await backend?.signOut()
    setUser(null)
  }, [backend])

  const value = useMemo<AuthState>(
    () => ({
      loading,
      user,
      backend,
      can: (ability) => can(user?.role, ability),
      refresh,
      signOut,
    }),
    [loading, user, backend, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}

/** Backend garantizado (solo dentro de rutas protegidas) */
export function useBackend(): Backend {
  const { backend } = useAuth()
  if (!backend) throw new Error('Backend no disponible: ¿ruta sin proteger?')
  return backend
}
