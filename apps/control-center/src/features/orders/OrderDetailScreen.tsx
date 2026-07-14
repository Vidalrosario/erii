import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ChevronLeft,
  MessageCircle,
  Copy,
  Printer,
  CircleDollarSign,
  PackageCheck,
  XCircle,
} from 'lucide-react'
import type { OrderStatus } from '@/types/domain'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useInvalidate, useOrder, useProduct, useSettings } from '@/hooks/queries'
import { Photo } from '@/components/ui/Photo'
import { money, shortDate } from '@/lib/format'
import { buildOrderMessage, waLink } from '@/lib/whatsapp'
import { ORDER_FLOW, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/lib/labels'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, SkeletonBlock } from '@/components/ui/bits'
import { ConfirmSheet, Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Select, Label, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

export function OrderDetailScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const { can } = useAuth()
  const { data: o, isLoading, isError, refetch } = useOrder(id)
  const settings = useSettings()
  const currency = (settings.data?.currency as string) ?? 'RD$'

  const [statusOpen, setStatusOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const progressIdx = useMemo(() => (o ? ORDER_FLOW.indexOf(o.status) : -1), [o])

  if (isLoading) {
    return (
      <div className="space-y-4 px-5 pt-safe">
        <div className="h-6" />
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-56" />
      </div>
    )
  }
  if (isError || !o) {
    return (
      <EmptyState
        title="No encontramos este pedido"
        action={<Button onClick={() => void refetch()}>Reintentar</Button>}
      />
    )
  }

  const whatsappTemplate =
    (settings.data?.order_message_template as string) ??
    'Hola, {nombre}. Recibimos tu pedido #{numero} de OTHERLEVEL. Estos son los detalles:\n\n{detalle}\n\nTotal: {total}'
  const message = buildOrderMessage(o, whatsappTemplate, currency)

  const changeStatus = async (to: OrderStatus, note?: string) => {
    setBusy(true)
    try {
      await backend.updateOrderStatus(o.id, to, note)
      invalidate.orders()
      toast.success(`Pedido → ${ORDER_STATUS_LABEL[to]}`)
      setStatusOpen(false)
      setCancelOpen(false)
    } catch (e) {
      toast.error('No se pudo cambiar el estado', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const copySummary = () => {
    void navigator.clipboard.writeText(message)
    toast.success('Resumen copiado')
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* encabezado con fotografía de fondo */}
      <div className="relative overflow-hidden pb-5">
        <OrderBackdrop productId={o.items?.[0]?.product_id} />
        <div className="relative px-5 pt-safe">
          <header className="flex items-center gap-3 pt-5">
            <button onClick={() => navigate(-1)} aria-label="Volver" className="glass press flex size-11 items-center justify-center rounded-full">
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="font-display font-mono text-lg font-bold">{o.number}</h1>
              <p className="text-[12px] text-muted">
                {shortDate(o.created_at)} {o.store?.name ? `· ${o.store.name}` : ''}
              </p>
            </div>
            <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          </header>

          {/* línea de progreso */}
          {progressIdx >= 0 && (
            <div className="mt-5">
              <div className="flex gap-1">
                {ORDER_FLOW.map((s, i) => (
                  <div key={s} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= progressIdx ? 'gradient-accent' : 'bg-paper/12'}`} />
                ))}
              </div>
              <p className="mt-1.5 text-right text-[12px] text-muted">
                {progressIdx + 1} de {ORDER_FLOW.length} · {ORDER_STATUS_LABEL[o.status]}
              </p>
            </div>
          )}

          {/* cliente */}
          <section className="glass-photo mt-4 rounded-card p-4">
            <p className="text-[15px] font-medium">{o.customer_name}</p>
            {o.customer_phone && <p className="mt-0.5 text-[13px] text-muted">{o.customer_phone}</p>}
            {o.notes && <p className="mt-2 whitespace-pre-wrap text-[13px] text-muted">{o.notes}</p>}
          </section>
        </div>
      </div>

      <div className="px-5">

      {/* artículos */}
      <section className="mt-4 overflow-hidden rounded-card border border-line">
        {(o.items ?? []).map((i) => (
          <div key={i.id} className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 last:border-0">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium">{i.product_name}</p>
              <p className="text-[12px] text-muted">
                {i.variant_label} · {money(i.unit_price, currency)} × {i.qty}
              </p>
            </div>
            <span className="text-[14px] font-semibold">{money(i.total, currency)}</span>
          </div>
        ))}
        <div className="space-y-1 bg-ink-2 px-4 py-3 text-[13px]">
          <Row k="Subtotal" v={money(o.items_subtotal, currency)} />
          {o.discount > 0 && <Row k="Descuento" v={`-${money(o.discount, currency)}`} />}
          {o.shipping > 0 && <Row k="Envío" v={money(o.shipping, currency)} />}
          <Row k={<b>Total</b>} v={<b className="font-display text-base">{money(o.total, currency)}</b>} />
          {o.payment_registered_at && (
            <p className="pt-1 text-[12px] text-ok">
              Pago registrado ({o.payment_method}) · {shortDate(o.payment_registered_at)}
            </p>
          )}
        </div>
      </section>

      {/* acciones */}
      {can('orders.write') && (
        <section className="mt-4 grid grid-cols-2 gap-2.5">
          {o.customer_phone && (
            <a
              href={waLink(o.customer_phone, message)}
              target="_blank"
              rel="noreferrer"
              className="press col-span-2 flex h-12 items-center justify-center gap-2 rounded-full bg-[#25D366] text-[15px] font-semibold text-black"
            >
              <MessageCircle size={18} /> Contactar por WhatsApp
            </a>
          )}
          <Button onClick={copySummary}>
            <Copy size={15} /> Copiar resumen
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={15} /> Comprobante
          </Button>
          {!o.payment_registered_at && (
            <Button onClick={() => setPayOpen(true)}>
              <CircleDollarSign size={15} /> Registrar pago
            </Button>
          )}
          <Button onClick={() => setStatusOpen(true)}>
            <PackageCheck size={15} /> Cambiar estado
          </Button>
          {!['cancelled', 'delivered', 'returned'].includes(o.status) && (
            <Button variant="danger" className="col-span-2" onClick={() => setCancelOpen(true)}>
              <XCircle size={15} /> Cancelar pedido
            </Button>
          )}
        </section>
      )}

      {/* historial */}
      <section className="mt-6 pb-8">
        <h2 className="font-display mb-2.5 text-[16px] font-semibold">Historial</h2>
        <ol className="space-y-0">
          {(o.history ?? [])
            .slice()
            .reverse()
            .map((h, i, arr) => (
              <li key={h.id} className="relative flex gap-3 pb-4">
                {i < arr.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-line" />}
                <span className={`mt-1 size-3.5 shrink-0 rounded-full ${i === 0 ? 'gradient-accent' : 'bg-surface-2 border border-line'}`} />
                <div>
                  <p className="text-[13px] font-medium">{ORDER_STATUS_LABEL[h.to_status]}</p>
                  <p className="text-[12px] text-muted">{shortDate(h.created_at)}</p>
                  {h.note && <p className="mt-0.5 text-[12px] text-muted/80">“{h.note}”</p>}
                </div>
              </li>
            ))}
        </ol>
      </section>

      </div>

      {/* sheets */}
      <StatusSheet open={statusOpen} onClose={() => setStatusOpen(false)} current={o.status} onChange={changeStatus} busy={busy} />
      <ConfirmSheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => void changeStatus('cancelled', 'Cancelado desde el panel')}
        title="¿Cancelar este pedido?"
        message="Se liberará el inventario reservado y el pedido quedará marcado como cancelado."
        confirmLabel="Sí, cancelar pedido"
        danger
        loading={busy}
      />
      <PaySheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        onRegister={async (method) => {
          setBusy(true)
          try {
            await backend.registerPayment(o.id, method)
            invalidate.orders()
            toast.success('Pago registrado')
            setPayOpen(false)
          } catch (e) {
            toast.error('No se pudo registrar el pago', e instanceof Error ? e.message : undefined)
          } finally {
            setBusy(false)
          }
        }}
        busy={busy}
      />
    </div>
  )
}

/** Fotografía del primer producto como telón de fondo, siempre legible */
function OrderBackdrop({ productId }: { productId?: string | null }) {
  const { data: product } = useProduct(productId ?? undefined)
  const src = product?.media?.[0]?.url
  return (
    <>
      <Photo src={src} alt="" className="absolute inset-0" imgClassName="scale-110 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/55 via-ink/75 to-ink" />
    </>
  )
}

function StatusSheet({
  open,
  onClose,
  current,
  onChange,
  busy,
}: {
  open: boolean
  onClose: () => void
  current: OrderStatus
  onChange: (to: OrderStatus, note?: string) => Promise<void>
  busy: boolean
}) {
  const [to, setTo] = useState<OrderStatus>(current)
  const [note, setNote] = useState('')
  const ALL: OrderStatus[] = [...ORDER_FLOW, 'cancelled', 'returned']

  return (
    <Sheet open={open} onClose={onClose} title="Cambiar estado">
      <div className="space-y-4">
        <label className="block">
          <Label>Nuevo estado</Label>
          <Select value={to} onChange={(e) => setTo(e.target.value as OrderStatus)}>
            {ALL.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </label>
        {(to === 'shipped' || to === 'delivered') && (
          <p className="rounded-2xl bg-accent/10 px-4 py-2.5 text-[13px] text-accent">
            Al marcar como {ORDER_STATUS_LABEL[to].toLowerCase()} se descuenta el inventario vendido.
          </p>
        )}
        <label className="block">
          <Label hint="opcional">Nota</Label>
          <Textarea className="min-h-16" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void onChange(to, note.trim() || undefined)}>
          Aplicar cambio
        </Button>
      </div>
    </Sheet>
  )
}

function PaySheet({
  open,
  onClose,
  onRegister,
  busy,
}: {
  open: boolean
  onClose: () => void
  onRegister: (method: string) => Promise<void>
  busy: boolean
}) {
  const [method, setMethod] = useState('efectivo')
  return (
    <Sheet open={open} onClose={onClose} title="Registrar pago manual">
      <div className="space-y-4">
        <label className="block">
          <Label>Método</Label>
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="whatsapp">Acordado por WhatsApp</option>
            <option value="otro">Otro</option>
          </Select>
        </label>
        <p className="text-[13px] text-muted">
          La arquitectura ya está preparada para integrar AZUL o CardNET más adelante; por ahora el
          cobro se completa por WhatsApp o en persona y se registra aquí.
        </p>
        <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void onRegister(method)}>
          Registrar pago
        </Button>
      </div>
    </Sheet>
  )
}

function Row({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{k}</span>
      <span>{v}</span>
    </div>
  )
}
