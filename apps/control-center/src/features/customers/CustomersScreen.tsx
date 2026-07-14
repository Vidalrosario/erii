import { useState } from 'react'
import { Search, UserPlus, Users } from 'lucide-react'
import type { Customer } from '@/types/domain'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useCustomers, useInvalidate, useSettings } from '@/hooks/queries'
import { money, shortDate } from '@/lib/format'
import { EmptyState, SkeletonBlock } from '@/components/ui/bits'
import { Input, Label, Textarea } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'

export function CustomersScreen() {
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Partial<Customer> | null>(null)
  const customers = useCustomers(search || undefined)
  const settings = useSettings()
  const { can } = useAuth()
  const currency = (settings.data?.currency as string) ?? 'RD$'

  return (
    <div className="mx-auto max-w-3xl px-5 pt-safe">
      <header className="flex items-center justify-between pt-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight">Clientes</h1>
        {can('customers.write') && (
          <Button variant="primary" size="sm" onClick={() => setEditing({})}>
            <UserPlus size={15} /> Nuevo
          </Button>
        )}
      </header>

      <label className="relative mt-4 block">
        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o teléfono" className="pl-11" />
      </label>

      {customers.isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-20" />
          ))}
        </div>
      ) : customers.data?.length ? (
        <div className="mt-4 space-y-2">
          {customers.data.map((c) => (
            <button
              key={c.id}
              onClick={() => can('customers.write') && setEditing(c)}
              className="press flex w-full items-center gap-3.5 rounded-2xl border border-line bg-surface p-3.5 text-left"
            >
              <span className="glass flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold">
                {c.name[0]?.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{c.name}</span>
                <span className="text-[12px] text-muted">
                  {c.orders_count} pedido{c.orders_count === 1 ? '' : 's'} · {money(c.total_spent, currency)}
                  {c.last_order_at ? ` · última: ${shortDate(c.last_order_at)}` : ''}
                </span>
              </span>
              {c.tags.slice(0, 1).map((t) => (
                <span key={t} className="rounded-full bg-paper/8 px-2 py-0.5 text-[11px] text-muted">
                  {t}
                </span>
              ))}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Users size={42} />}
          title={search ? 'Sin resultados' : 'Aún no hay clientes'}
          message="Los clientes se crean automáticamente con los pedidos, o manualmente aquí."
        />
      )}

      {editing && <CustomerSheet customer={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function CustomerSheet({ customer, onClose }: { customer: Partial<Customer>; onClose: () => void }) {
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const [form, setForm] = useState({
    name: customer.name ?? '',
    phone: customer.phone ?? '',
    email: customer.email ?? '',
    notes: customer.notes ?? '',
    tags: (customer.tags ?? []).join(', '),
  })
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!form.name.trim()) {
      toast.warning('El nombre es obligatorio')
      return
    }
    setBusy(true)
    try {
      await backend.upsertCustomer({
        ...(customer.id ? { id: customer.id } : {}),
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        notes: form.notes.trim() || null,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      })
      invalidate.orders()
      toast.success('Cambios guardados')
      onClose()
    } catch (e) {
      toast.error('No se pudo guardar el cliente', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={customer.id ? 'Editar cliente' : 'Nuevo cliente'} tall>
      <div className="space-y-4">
        <label className="block">
          <Label>Nombre</Label>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <Label>Teléfono</Label>
            <Input inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="block">
            <Label>Correo</Label>
            <Input inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
        </div>
        <label className="block">
          <Label hint="separadas por coma">Etiquetas</Label>
          <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="frecuente, mayorista" />
        </label>
        <label className="block">
          <Label hint="solo visibles para el equipo">Notas internas</Label>
          <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </label>
        <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void save()}>
          Guardar
        </Button>
      </div>
    </Sheet>
  )
}
