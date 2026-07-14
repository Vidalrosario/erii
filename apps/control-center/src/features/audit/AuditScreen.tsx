import { useState } from 'react'
import { History, ShieldOff } from 'lucide-react'
import { useAuth } from '@/app/AuthContext'
import { useAudit } from '@/hooks/queries'
import { shortDate } from '@/lib/format'
import { EmptyState, SkeletonBlock } from '@/components/ui/bits'

const ENTITIES = [
  { key: '', label: 'Todo' },
  { key: 'products', label: 'Productos' },
  { key: 'product_variants', label: 'Variantes' },
  { key: 'product_store_publications', label: 'Publicaciones' },
  { key: 'orders', label: 'Pedidos' },
  { key: 'user_roles', label: 'Roles' },
  { key: 'app_settings', label: 'Ajustes' },
]

const ACTION_LABEL: Record<string, string> = {
  INSERT: 'creó',
  UPDATE: 'modificó',
  DELETE: 'eliminó',
  ROLE_CHANGE: 'cambió el rol de',
  BOOTSTRAP_SUPERADMIN: 'se convirtió en superadmin',
  MOVEMENT: 'registró movimiento en',
}

export function AuditScreen() {
  const { can } = useAuth()
  const [entity, setEntity] = useState('')
  const audit = useAudit(entity || undefined)

  if (!can('audit.read')) {
    return (
      <EmptyState
        icon={<ShieldOff size={40} />}
        title="Acceso denegado"
        message="La auditoría solo está disponible para administradores."
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-safe">
      <header className="pt-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight">Actividad</h1>
        <p className="mt-1 text-[13px] text-muted">
          Registro inmutable: quién hizo qué, cuándo y con qué valores.
        </p>
      </header>

      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
        {ENTITIES.map((e) => (
          <button
            key={e.key}
            onClick={() => setEntity(e.key)}
            className={`press h-9 shrink-0 rounded-full border px-4 text-[13px] font-medium
              ${entity === e.key ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface text-muted'}`}
          >
            {e.label}
          </button>
        ))}
      </div>

      {audit.isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-16" />
          ))}
        </div>
      ) : audit.data?.items.length ? (
        <div className="mt-4 space-y-2 pb-8">
          {audit.data.items.map((a) => (
            <details key={a.id} className="group rounded-2xl border border-line bg-surface px-4 py-3">
              <summary className="cursor-pointer list-none">
                <p className="text-[13px] leading-snug">
                  <b>{a.actor_email ?? 'Sistema'}</b>{' '}
                  <span className="text-muted">{ACTION_LABEL[a.action] ?? a.action.toLowerCase()}</span>{' '}
                  {ENTITIES.find((e) => e.key === a.entity)?.label.toLowerCase() ?? a.entity}
                </p>
                <p className="mt-0.5 text-[12px] text-muted">{shortDate(a.created_at)}</p>
              </summary>
              <div className="mt-2.5 grid gap-2 border-t border-line pt-2.5 text-[11px] sm:grid-cols-2">
                {a.old_data && (
                  <div className="overflow-x-auto rounded-xl bg-ink-2 p-2.5">
                    <p className="mb-1 font-semibold text-danger/80">Antes</p>
                    <pre className="whitespace-pre-wrap break-all font-mono text-muted">{compact(a.old_data)}</pre>
                  </div>
                )}
                {a.new_data && (
                  <div className="overflow-x-auto rounded-xl bg-ink-2 p-2.5">
                    <p className="mb-1 font-semibold text-ok/80">Después</p>
                    <pre className="whitespace-pre-wrap break-all font-mono text-muted">{compact(a.new_data)}</pre>
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>
      ) : (
        <EmptyState icon={<History size={40} />} title="Sin actividad todavía" message="Cada cambio importante quedará registrado aquí." />
      )}
    </div>
  )
}

/** Muestra solo los campos relevantes, no el JSON completo */
function compact(data: Record<string, unknown>): string {
  const IGNORE = new Set(['created_at', 'updated_at', 'created_by', 'updated_by', 'id', 'product_id', 'deleted_at'])
  const entries = Object.entries(data).filter(([k, v]) => !IGNORE.has(k) && v != null && v !== '')
  return entries
    .slice(0, 10)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join('\n')
}
