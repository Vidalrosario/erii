import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, ChevronRight, History, LogOut, Settings, Users } from 'lucide-react'
import { useAuth, useBackend } from '@/app/AuthContext'
import { ROLE_LABEL } from '@/lib/labels'
import { Input, Label } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'

export function ProfileScreen() {
  const { user, signOut, refresh, can } = useAuth()
  const backend = useBackend()
  const toast = useToast()
  const [editOpen, setEditOpen] = useState(false)
  const [name, setName] = useState(user?.profile?.full_name ?? '')
  const [phone, setPhone] = useState(user?.profile?.phone ?? '')
  const [busy, setBusy] = useState(false)

  const saveProfile = async () => {
    setBusy(true)
    try {
      await backend.updateProfile({ full_name: name.trim(), phone: phone.trim() })
      await refresh()
      toast.success('Cambios guardados')
      setEditOpen(false)
    } catch (e) {
      toast.error('No se pudo guardar el perfil', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const LINKS = [
    { to: '/inventario', icon: Boxes, label: 'Inventario', show: true },
    { to: '/clientes', icon: Users, label: 'Clientes', show: true },
    { to: '/auditoria', icon: History, label: 'Actividad y auditoría', show: can('audit.read') },
    { to: '/ajustes', icon: Settings, label: 'Ajustes del negocio', show: can('settings.write') },
  ].filter((l) => l.show)

  return (
    <div className="mx-auto max-w-2xl px-5 pt-safe">
      <header className="flex items-center gap-4 pt-6">
        <span className="gradient-accent flex size-16 items-center justify-center rounded-full text-2xl font-black text-white">
          {(user?.profile?.full_name?.[0] ?? user?.email[0] ?? 'O').toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="font-display truncate text-2xl font-bold">
            {user?.profile?.full_name || user?.email.split('@')[0]}
          </h1>
          <p className="truncate text-[13px] text-muted">{user?.email}</p>
          <span className="mt-1 inline-block rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-medium text-accent">
            {user?.role ? ROLE_LABEL[user.role] : 'Sin rol'}
          </span>
        </div>
      </header>

      <Button className="mt-5 w-full" onClick={() => setEditOpen(true)}>
        Editar mi perfil
      </Button>

      <nav className="mt-6 overflow-hidden rounded-card border border-line">
        {LINKS.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} className="flex items-center gap-3.5 border-b border-line bg-surface px-4 py-4 last:border-0">
            <Icon size={18} className="text-muted" />
            <span className="flex-1 text-[14px]">{label}</span>
            <ChevronRight size={16} className="text-muted/50" />
          </Link>
        ))}
      </nav>

      <button
        onClick={() => void signOut()}
        className="press mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-danger/30 bg-danger/10 py-3.5 text-[14px] font-medium text-danger"
      >
        <LogOut size={16} /> Cerrar sesión
      </button>

      <p className="mt-8 pb-4 text-center text-[11px] text-muted/50">
        OTHERLEVEL Control Center · v0.1
      </p>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Mi perfil">
        <div className="space-y-4">
          <label className="block">
            <Label>Nombre</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <Label>Teléfono</Label>
            <Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void saveProfile()}>
            Guardar
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
