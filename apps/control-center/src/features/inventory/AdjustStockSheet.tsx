import { useState } from 'react'
import type { MovementType, Product } from '@/types/domain'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useInvalidate } from '@/hooks/queries'
import { variantLabel } from '@/lib/format'
import { MOVEMENT_LABEL } from '@/lib/labels'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

/**
 * Ajuste de inventario SIEMPRE como movimiento con motivo.
 * No existe "editar la cantidad a secas": cada cambio queda registrado.
 */
export function AdjustStockSheet({
  open,
  onClose,
  product,
}: {
  open: boolean
  onClose: () => void
  product: Product
}) {
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const { can } = useAuth()

  const variants = (product.variants ?? []).filter((v) => v.is_active)
  const [variantId, setVariantId] = useState<string>('')
  const [type, setType] = useState<MovementType>('purchase_in')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const allowedTypes: MovementType[] = [
    ...(can('inventory.adjust') ? (['purchase_in', 'damaged', 'manual_correction'] as MovementType[]) : []),
    ...(can('inventory.sell') ? (['sale', 'return', 'reservation', 'reservation_release'] as MovementType[]) : []),
  ]

  const selected = variants.find((v) => v.id === (variantId || variants[0]?.id))
  const negativeTypes: MovementType[] = ['sale', 'damaged']

  const submit = async () => {
    const v = selected
    const n = Math.abs(Number(qty))
    if (!v || !n) {
      toast.warning('Indica la variante y la cantidad')
      return
    }
    if (!reason.trim()) {
      toast.warning('El motivo es obligatorio', 'Cada movimiento queda registrado con su porqué.')
      return
    }
    setBusy(true)
    try {
      const delta =
        type === 'manual_correction'
          ? n - v.stock // corrección: la cantidad escrita es el stock final
          : negativeTypes.includes(type)
            ? -n
            : n
      const m = await backend.applyMovement(v.id, type, delta, reason.trim(), note.trim() || undefined)
      invalidate.inventory()
      toast.success('Cambios guardados', `${variantLabel(v.color, v.size)}: ${m.qty_before} → ${m.qty_after}`)
      setQty('')
      setReason('')
      setNote('')
      onClose()
    } catch (e) {
      toast.error('No se pudo ajustar el inventario', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ajustar inventario" tall>
      <div className="space-y-4">
        <p className="-mt-1 text-[13px] text-muted">{product.name}</p>

        <label className="block">
          <Label>Variante</Label>
          <Select value={variantId || variants[0]?.id || ''} onChange={(e) => setVariantId(e.target.value)}>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {variantLabel(v.color, v.size)} — {v.stock - v.reserved} disp.
                {v.reserved > 0 ? ` (${v.reserved} res.)` : ''}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <Label>Tipo de movimiento</Label>
          <Select value={type} onChange={(e) => setType(e.target.value as MovementType)}>
            {allowedTypes.map((t) => (
              <option key={t} value={t}>
                {MOVEMENT_LABEL[t]}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <Label>
            {type === 'manual_correction' ? 'Cantidad final (stock real contado)' : 'Cantidad'}
          </Label>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="0"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          {selected && qty && (
            <p className="mt-1.5 text-[12px] text-muted">
              {selected.stock} actual →{' '}
              <b className="text-paper">
                {type === 'manual_correction'
                  ? Number(qty)
                  : negativeTypes.includes(type)
                    ? selected.stock - Number(qty)
                    : type.startsWith('reservation')
                      ? selected.stock
                      : selected.stock + Number(qty)}
              </b>{' '}
              después del movimiento
            </p>
          )}
        </label>

        <label className="block">
          <Label>Motivo (obligatorio)</Label>
          <Input
            placeholder="p. ej. Llegó mercancía del proveedor"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>

        <label className="block">
          <Label hint="opcional">Nota</Label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
        </label>

        <p className="text-[12px] text-muted/70">Esta acción quedará registrada con tu usuario, fecha y motivo.</p>
        <Button variant="primary" size="lg" className="w-full" loading={busy} onClick={() => void submit()}>
          Registrar movimiento
        </Button>
      </div>
    </Sheet>
  )
}
