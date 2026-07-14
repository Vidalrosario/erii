import type { Order } from '@/types/domain'
import { money } from './format'

/**
 * Construye el mensaje de WhatsApp para un pedido a partir de la
 * plantilla configurable en Ajustes. El número del negocio NUNCA
 * se hardcodea: viene de app_settings.whatsapp_number.
 */
export function buildOrderMessage(
  order: Order,
  template: string,
  currency = 'RD$',
): string {
  const detalle = (order.items ?? [])
    .map(
      (i) =>
        `• ${i.product_name}${i.variant_label ? ` (${i.variant_label})` : ''} ×${i.qty} — ${money(i.total, currency)}`,
    )
    .join('\n')

  const extras: string[] = []
  if (order.discount > 0) extras.push(`Descuento: -${money(order.discount, currency)}`)
  if (order.shipping > 0) extras.push(`Envío: ${money(order.shipping, currency)}`)
  const detalleCompleto = [detalle, ...extras].filter(Boolean).join('\n')

  return template
    .replaceAll('{nombre}', order.customer_name)
    .replaceAll('{numero}', order.number)
    .replaceAll('{detalle}', detalleCompleto)
    .replaceAll('{total}', money(order.total, currency))
}

/** Normaliza un teléfono a dígitos para wa.me (RD por defecto) */
export function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10 && (digits.startsWith('809') || digits.startsWith('829') || digits.startsWith('849'))) {
    digits = `1${digits}`
  }
  return digits
}

/** Enlace wa.me listo para abrir */
export function waLink(phone: string, message: string): string {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`
}
