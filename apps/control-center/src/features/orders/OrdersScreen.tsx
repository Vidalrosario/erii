import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ClipboardList, MessageCircle, Plus, Search } from 'lucide-react'
import type { Order, OrderStatus } from '@/types/domain'
import { useAuth } from '@/app/AuthContext'
import { useOrders, useProducts, useSettings } from '@/hooks/queries'
import { money, shortDate } from '@/lib/format'
import { buildOrderMessage, waLink } from '@/lib/whatsapp'
import { ORDER_FLOW, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/lib/labels'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, Rise, SkeletonBlock } from '@/components/ui/bits'
import { Photo } from '@/components/ui/Photo'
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
  const products = useProducts({ status: 'all', pageSize: 100 })

  const photoFor = (o: Order): string | undefined => {
    for (const item of o.items ?? []) {
      const p = products.data?.items.find((x) => x.id === item.product_id)
      const m = p?.media?.[0]
      if (m?.thumbUrl || m?.url) return m.thumbUrl ?? m.url
    }
    return undefined
  }

  return (
    <div className="bg-glow min-h-dvh mx-auto max-w-3xl px-5 pt-safe">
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
        <div className="mt-4 space-y-3 pb-6">
          {orders.data.items.map((o, i) => {
            const progressIdx = ORDER_FLOW.indexOf(o.status)
            const template = (settings.data?.order_message_template as string) ?? 'Hola, {nombre}. Pedido #{numero}:\n{detalle}\nTotal: {total}'
            return (
              <Rise key={o.id} delay={Math.min(i * 0.04, 0.25)}>
                <div className="glass press relative overflow-hidden rounded-card">
                  <button
                    onClick={() => navigate(`/pedidos/${o.id}`)}
                    className="flex w-full items-stretch gap-3.5 p-3.5 text-left"
                  >
                    <Photo src={photoFor(o)} alt="" className="w-[76px] shrink-0 rounded-2xl" imgClassName="" />
                    <span className="min-w-0 flex-1 py-0.5">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] text-muted">{o.number}</span>
                        <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                      </span>
                      <span className="mt-1 block truncate text-[15px] font-semibold">{o.customer_name}</span>
                      <span className="mt-0.5 block text-[12px] text-muted">
                        {(o.items ?? []).map((x) => x.product_name).slice(0, 2).join(' · ')}
                        {(o.items ?? []).length > 2 ? '…' : ''}
                      </span>
                      <span className="mt-1.5 flex items-baseline justify-between">
                        <span className="text-[11.5px] text-muted">{shortDate(o.created_at)}</span>
                        <span className="font-display text-[17px] font-bold">{money(o.total, currency)}</span>
                      </span>
                    </span>
                  </button>
                  <div className="flex items-center gap-3 border-t border-line px-3.5 py-2.5">
                    <div className="flex flex-1 gap-1" aria-label={`Progreso: ${ORDER_STATUS_LABEL[o.status]}`}>
                      {ORDER_FLOW.map((s, j) => (
                        <span key={s} className={`h-1 flex-1 rounded-full ${progressIdx >= 0 && j <= progressIdx ? 'gradient-accent' : 'bg-paper/10'}`} />
                      ))}
                    </div>
                    {o.customer_phone && (
                      <a
                        href={waLink(o.customer_phone, buildOrderMessage(o, template, currency))}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`WhatsApp a ${o.customer_name}`}
                        className="press flex size-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-black"
                      >
                        <MessageCircle size={15} />
                      </a>
                    )}
                  </div>
                </div>
              </Rise>
            )
          })}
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
