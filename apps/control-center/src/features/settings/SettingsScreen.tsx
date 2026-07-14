import { useEffect, useState } from 'react'
import { Gauge, ShieldOff, Store as StoreIcon, Users } from 'lucide-react'
import type { AppRole } from '@/types/domain'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useInvalidate, useSettings, useStores, useTeam, useUsage } from '@/hooks/queries'
import { humanBytes } from '@/lib/format'
import { ROLE_LABEL } from '@/lib/labels'
import { Input, Label, Select, Textarea } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { EmptyState, SkeletonBlock } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'

export function SettingsScreen() {
  const { can, user } = useAuth()

  if (!can('settings.write')) {
    return (
      <EmptyState
        icon={<ShieldOff size={40} />}
        title="Acceso denegado"
        message="Los ajustes solo están disponibles para administradores."
      />
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-5 pb-10 pt-safe">
      <header className="pt-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight">Ajustes</h1>
      </header>

      <BusinessSection />
      <StoresSection />
      {can('users.manage') && <TeamSection myId={user!.id} />}
      <UsageSection />
    </div>
  )
}

// ---------- Negocio ----------
function BusinessSection() {
  const settings = useSettings()
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const [form, setForm] = useState({ whatsapp: '', threshold: '3', template: '' })
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (settings.data && !loaded) {
      setForm({
        whatsapp: (settings.data.whatsapp_number as string) ?? '',
        threshold: String(settings.data.low_stock_threshold ?? 3),
        template: (settings.data.order_message_template as string) ?? '',
      })
      setLoaded(true)
    }
  }, [settings.data, loaded])

  const save = async () => {
    setBusy(true)
    try {
      await backend.setSetting('whatsapp_number', form.whatsapp.trim())
      await backend.setSetting('low_stock_threshold', Number(form.threshold) || 3)
      await backend.setSetting('order_message_template', form.template)
      invalidate.settings()
      toast.success('Cambios guardados')
    } catch (e) {
      toast.error('No se pudieron guardar los ajustes', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="font-display mb-3 text-[17px] font-semibold">Negocio</h2>
      <div className="space-y-4 rounded-card border border-line bg-surface p-4">
        <label className="block">
          <Label hint="con código de país">WhatsApp del negocio</Label>
          <Input inputMode="tel" placeholder="18095550000" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          <p className="mt-1 text-[12px] text-muted">Se usa para los mensajes de pedidos. Nunca va escrito en el código.</p>
        </label>
        <label className="block">
          <Label>Umbral de poco inventario</Label>
          <Input type="number" inputMode="numeric" min={1} value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} />
        </label>
        <label className="block">
          <Label hint="variables: {nombre} {numero} {detalle} {total}">Plantilla del mensaje de pedido</Label>
          <Textarea value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })} className="min-h-28 font-mono text-[13px]" />
        </label>
        <Button variant="primary" className="w-full" loading={busy} onClick={() => void save()}>
          Guardar ajustes
        </Button>
      </div>
    </section>
  )
}

// ---------- Tiendas ----------
function StoresSection() {
  const stores = useStores()
  return (
    <section>
      <h2 className="font-display mb-3 flex items-center gap-2 text-[17px] font-semibold">
        <StoreIcon size={16} /> Tiendas conectadas
      </h2>
      <div className="space-y-2">
        {stores.data?.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium">{s.name}</p>
              <p className="text-[12px] text-muted">{s.url ?? 'Aún sin publicar'}</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${s.is_active ? 'bg-ok/12 text-ok' : 'bg-paper/8 text-muted'}`}>
              {s.is_active ? 'Activa' : 'Inactiva'}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ---------- Equipo ----------
function TeamSection({ myId }: { myId: string }) {
  const team = useTeam()
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()

  const changeRole = async (userId: string, role: AppRole) => {
    try {
      await backend.setUserRole(userId, role)
      invalidate.team()
      toast.success('Rol actualizado', 'El cambio quedó registrado en la auditoría.')
    } catch (e) {
      toast.error('No se pudo cambiar el rol', e instanceof Error ? e.message : undefined)
    }
  }

  return (
    <section>
      <h2 className="font-display mb-3 flex items-center gap-2 text-[17px] font-semibold">
        <Users size={16} /> Usuarios y roles
      </h2>
      {team.isLoading ? (
        <SkeletonBlock className="h-24" />
      ) : (
        <div className="space-y-2">
          {team.data?.map((m) => (
            <div key={m.user_id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{m.full_name || m.email}</p>
                <p className="truncate text-[12px] text-muted">{m.email}</p>
              </div>
              {m.user_id === myId ? (
                <span className="rounded-full bg-accent/12 px-3 py-1.5 text-[12px] font-medium text-accent">
                  {m.role ? ROLE_LABEL[m.role] : 'Sin rol'} (tú)
                </span>
              ) : (
                <Select
                  aria-label={`Rol de ${m.email}`}
                  className="h-10 w-36 text-[13px]"
                  value={m.role ?? ''}
                  onChange={(e) => void changeRole(m.user_id, e.target.value as AppRole)}
                >
                  <option value="" disabled>
                    Sin rol
                  </option>
                  {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          ))}
          <p className="px-1 text-[12px] text-muted">
            Los usuarios nuevos se registran desde la pantalla de entrada y quedan “Sin rol” hasta
            que aquí les asignes uno.
          </p>
        </div>
      )}
    </section>
  )
}

// ---------- Monitor de consumo ----------
function UsageSection() {
  const usage = useUsage()
  const u = usage.data

  // límites orientativos del nivel gratuito de Supabase
  const STORAGE_LIMIT = 1024 * 1024 * 1024 // 1 GB

  return (
    <section>
      <h2 className="font-display mb-3 flex items-center gap-2 text-[17px] font-semibold">
        <Gauge size={16} /> Consumo del plan gratuito
      </h2>
      {usage.isLoading ? (
        <SkeletonBlock className="h-32" />
      ) : u ? (
        <div className="space-y-3 rounded-card border border-line bg-surface p-4">
          <UsageRow label="Productos" value={String(u.products)} />
          <UsageRow label="Imágenes" value={`${u.media_count} (${humanBytes(u.media_bytes)})`} />
          <UsageRow label="Tamaño promedio de imagen" value={humanBytes(u.avg_image_bytes)} />
          <UsageRow label="Pedidos este mes" value={String(u.orders_this_month)} />
          <UsageRow label="Movimientos este mes" value={String(u.movements_this_month)} />
          <div>
            <div className="mb-1.5 flex justify-between text-[12px] text-muted">
              <span>Almacenamiento de fotos</span>
              <span>{Math.round((u.media_bytes / STORAGE_LIMIT) * 100)}% de 1 GB</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-2">
              <div
                className={`h-full rounded-full ${u.media_bytes / STORAGE_LIMIT > 0.8 ? 'bg-danger' : 'gradient-accent'}`}
                style={{ width: `${Math.min((u.media_bytes / STORAGE_LIMIT) * 100, 100)}%` }}
              />
            </div>
            {u.media_bytes / STORAGE_LIMIT > 0.8 && (
              <p className="mt-1.5 text-[12px] text-danger">
                Te acercas al límite gratuito. Considera eliminar fotos antiguas o subir de plan.
              </p>
            )}
          </div>
          <p className="text-[12px] text-muted/70">
            Los niveles gratuitos de Supabase y Netlify pueden cambiar; revisa sus paneles para
            cifras oficiales.
          </p>
        </div>
      ) : null}
    </section>
  )
}

function UsageRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-[13px]">
      <span className="text-muted">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}
