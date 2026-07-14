import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/app/AuthContext'
import { Button } from '@/components/ui/Button'

// El usuario existe pero un superadmin aún no le asigna rol.
export function NoRoleScreen() {
  const { user, signOut } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
      <ShieldAlert size={40} className="text-warn" />
      <h1 className="font-display text-2xl font-bold">Acceso pendiente</h1>
      <p className="max-w-sm leading-relaxed text-muted">
        Tu cuenta <b className="text-paper">{user?.email}</b> fue creada, pero todavía no tiene un
        rol asignado. Pide a la persona administradora que te active desde{' '}
        <b className="text-paper">Ajustes → Usuarios</b>.
      </p>
      <Button variant="outline" onClick={() => void signOut()}>
        Salir
      </Button>
    </div>
  )
}
