import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Minus, Plus, Trash2 } from 'lucide-react'
import type { OrderItemInput } from '@/types/domain'
import { useBackend } from '@/app/AuthContext'
import { useInvalidate, useProducts, useSettings, useStores } from '@/hooks/queries'
import { money, variantLabel } from '@/lib/format'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select, Switch, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

export function NewOrderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const navigate = useNavigate()
  const stores = useStores()
  const settings = useSettings()
  const products = useProducts({ status: 'all', pageSize: 100 })
  const currency = (settings.data?.currency as string) ?? 'RD$'

  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [storeId, setStoreId] = useState('')
  const [items, setItems] = useState<OrderItemInput[]>([])
  const [discount, setDiscount] = useState('')
  const [shipping, setShipping] = useState('')
  const [notes, setNotes] = useState('')
  const [reserve, setReserve] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  const subtotal = useMemo(() => items.reduce((n, i) => n + i.unit_price * i.qty, 0), [items])
  const total = subtotal - (Number(discount) || 0) + (Number(shipping) || 0)

  const addVariant = (productName: string, price: number, productId: string, variantId: string, label: string) => {
    setItems((xs) => {
      const existing = xs.find((x) => x.variant_id === variantId)
      if (existing) {
        return xs.map((x) => (x.variant_id === variantId ? { ...x, qty: x.qty + 1 } : x))
      }
      return [...xs, { product_id: productId, variant_id: variantId, product_name: productName, variant_label: label, unit_price: price, qty: 1 }]
    })
    setPickerOpen(false)
  }

  const submit = async () => {
    if (!customerName.trim()) {
      toast.warning('Escribe el nombre del cliente')
      return
    }
    if (!items.length) {
      toast.warning('Agrega al menos un producto')
      return
    }
    setBusy(true)
    try {
      const id = await backend.createOrder(
        {
          store_id: storeId || stores.data?.[0]?.id || null,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim() || undefined,
          items,
          discount: Number(discount) || 0,
          shipping: Number(shipping) || 0,
          notes: notes.trim() || undefined,
          payment_method: 'whatsapp',
        },
        reserve,
      )
      invalidate.orders()
      toast.success('Pedido confirmado', reserve ? 'El inventario quedó reservado.' : undefined)
      onClose()
      navigate(`/pedidos/${id}`)
    } catch (e) {
      toast.error('No se pudo registrar el pedido', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Registrar pedido" tall>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 block">
            <Label>Cliente</Label>
            <Input placeholder="Nombre y apellido" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </label>
          <label className="block">
            <Label>Teléfono</Label>
            <Input placeholder="809-555-0000" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
          </label>
          <label className="block">
            <Label>Tienda</Label>
            <Select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              {stores.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </label>
        </div>

        {/* artículos */}
        <div>
          <Label>Artículos</Label>
          <div className="space-y-2">
            {items.map((i) => (
              <div key={i.variant_id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{i.product_name}</p>
                  <p className="text-[12px] text-muted">
                    {i.variant_label} · {money(i.unit_price, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <QtyBtn onClick={() => setItems((xs) => xs.map((x) => (x.variant_id === i.variant_id ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}>
                    <Minus size={14} />
                  </QtyBtn>
                  <span className="w-7 text-center text-[14px] font-semibold">{i.qty}</span>
                  <QtyBtn onClick={() => setItems((xs) => xs.map((x) => (x.variant_id === i.variant_id ? { ...x, qty: x.qty + 1 } : x)))}>
                    <Plus size={14} />
                  </QtyBtn>
                  <button
                    aria-label="Quitar"
                    onClick={() => setItems((xs) => xs.filter((x) => x.variant_id !== i.variant_id))}
                    className="press ml-1 text-danger/80"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            <Button className="w-full" onClick={() => setPickerOpen(true)}>
              <Plus size={15} /> Agregar producto
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <Label>Descuento</Label>
            <Input type="number" inputMode="decimal" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </label>
          <label className="block">
            <Label>Envío</Label>
            <Input type="number" inputMode="decimal" placeholder="0" value={shipping} onChange={(e) => setShipping(e.target.value)} />
          </label>
        </div>

        <label className="block">
          <Label hint="opcional">Notas</Label>
          <Textarea className="min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Dirección, referencias, detalles…" />
        </label>

        <div className="rounded-card border border-line bg-surface px-4 py-1">
          <Switch
            checked={reserve}
            onChange={setReserve}
            label="Reservar inventario"
            description="Aparta las unidades mientras se confirma el pago"
          />
        </div>

        <div className="space-y-1 rounded-card border border-line bg-surface p-4 text-[14px]">
          <Row k="Subtotal" v={money(subtotal, currency)} />
          {Number(discount) > 0 && <Row k="Descuento" v={`-${money(Number(discount), currency)}`} />}
          {Number(shipping) > 0 && <Row k="Envío" v={money(Number(shipping), currency)} />}
          <div className="my-1.5 border-t border-line" />
          <Row k={<b>Total</b>} v={<b className="font-display text-lg">{money(total, currency)}</b>} />
        </div>

        <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void submit()}>
          Confirmar pedido
        </Button>
      </div>

      {/* selector de variantes */}
      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Elegir producto" tall>
        <div className="space-y-3">
          {(products.data?.items ?? [])
            .filter((p) => (p.variants ?? []).some((v) => v.is_active))
            .map((p) => (
              <div key={p.id} className="rounded-2xl border border-line bg-surface p-3.5">
                <p className="text-[14px] font-medium">{p.name}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(p.variants ?? [])
                    .filter((v) => v.is_active)
                    .map((v) => {
                      const avail = v.stock - v.reserved
                      return (
                        <button
                          key={v.id}
                          disabled={avail <= 0 && !p.allow_backorder}
                          onClick={() => addVariant(p.name, p.price, p.id, v.id, variantLabel(v.color, v.size))}
                          className={`press rounded-full border px-3 py-1.5 text-[12px] font-medium
                            ${avail <= 0 && !p.allow_backorder ? 'border-line text-muted/40 line-through' : 'border-line bg-ink-2'}`}
                        >
                          {variantLabel(v.color, v.size)} · {avail}
                        </button>
                      )
                    })}
                </div>
              </div>
            ))}
        </div>
      </Sheet>
    </Sheet>
  )
}

function QtyBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press flex size-8 items-center justify-center rounded-full border border-line">
      {children}
    </button>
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
