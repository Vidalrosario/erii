import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ClipboardList, Plus, Search } from 'lucide-react'
import type { OrderStatus } from '@/types/domain'
import { useAuth } from '@/app/AuthContext'
import { useOrders, useSettings } from '@/hooks/queries'
import { money, shortDate } from '@/lib/format'
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/lib/labels'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, Rise, SkeletonBlock } from '@/components/ui/bits'
import { Input } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { NewOrderSheet } from './NewOrderSheet'

const CHIPS: { key: string; label: string; status?: OrderStatus | 'open' | 'all' }[] = [
  { key: 'abiertos', label: 'Abiertos', status: 'open' },
  { key: 'todos', label: 'Todos', status: 'all' },
  { key: 'nuevos', label: 'Nuevos', status: 'new' },
  { key: 'pagados', label: 'Pagados', status: 'paid' },
  { key: 'enviados', label: 'Enviados', status: 'shipped' },
  { key: 'entregados', label: 'Entregados', status: 'delivered' },
]

export function OrdersScreen() {
  const [params, setParams] = useSearchParams()
  const [chip, setChip] = useState(params.get('estado') ?? 'abiertos')
  const [search, setSearch] = useState('')
  const [newOpen, setNewOpen] = useState(params.get('nuevo') === '1')
  const navigate = useNavigate()
  const { can } = useAuth()
  const settings = useSettings()
  const currency = (settings.data?.currency as string) ?? 'RD$'

  const status = useMemo(() => CHIPS.find((c) => c.key === chip)?.status ?? 'open', [chip])
  const orders = useOrders({ status, search: search || undefined })

  return (
    <div className="mx-auto max-w-3xl px-5 pt-safe">
      <header className="flex items-center justify-between pt-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight">Pedidos</h1>
        {can('orders.write') && (
          <Button variant="primary" size="sm" onClick={() => setNewOpen(true)}>
            <Plus size={15} /> Registrar
          </Button>
        )}
      </header>

      <label className="relative mt-4 block">
        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Número, cliente o teléfono"
          className="pl-11"
        />
      </label>

      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        {CHIPS.map((c) => (
          <button
            key={c.key}
            onClick={() => {
              setChip(c.key)
              params.set('estado', c.key)
              setParams(params, { replace: true })
            }}
            className={`press h-9 shrink-0 rounded-full border px-4 text-[13px] font-medium
              ${chip === c.key ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface text-muted'}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {orders.isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-24" />
          ))}
        </div>
      ) : orders.data?.items.length ? (
        <div className="mt-4 space-y-2.5">
          {orders.data.items.map((o, i) => (
            <Rise key={o.id} delay={Math.min(i * 0.03, 0.25)}>
              <button
                onClick={() => navigate(`/pedidos/${o.id}`)}
                className="press w-full rounded-card border border-line bg-surface p-4 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[13px] text-muted">{o.number}</span>
                  <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                </div>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{o.customer_name}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {(o.items ?? []).reduce((n, x) => n + x.qty, 0)} artículo
                      {(o.items ?? []).reduce((n, x) => n + x.qty, 0) === 1 ? '' : 's'} ·{' '}
                      {shortDate(o.created_at)}
                    </p>
                  </div>
                  <span className="font-display shrink-0 text-lg font-bold">{money(o.total, currency)}</span>
                </div>
              </button>
            </Rise>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<ClipboardList size={42} />}
          title={search ? 'Sin resultados' : 'Aún no hay pedidos'}
          message={
            search
              ? 'Prueba con otro número o nombre.'
              : 'Cuando registres un pedido aparecerá aquí con su estado y su historial.'
          }
          action={
            can('orders.write') && !search ? (
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                Registrar mi primer pedido
              </Button>
            ) : undefined
          }
        />
      )}

      <NewOrderSheet
        open={newOpen}
        onClose={() => {
          setNewOpen(false)
          params.delete('nuevo')
          setParams(params, { replace: true })
        }}
      />
    </div>
  )
}
