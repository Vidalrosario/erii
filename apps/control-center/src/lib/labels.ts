import type { AppRole, MovementType, OrderStatus, ProductStatus } from '@/types/domain'

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  hidden: 'Oculto',
  sold_out: 'Agotado',
  archived: 'Archivado',
}

export const PRODUCT_STATUS_TONE: Record<ProductStatus, 'ok' | 'warn' | 'danger' | 'muted' | 'accent'> = {
  draft: 'muted',
  published: 'ok',
  hidden: 'warn',
  sold_out: 'danger',
  archived: 'muted',
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'Nuevo',
  pending_confirmation: 'Pendiente de confirmación',
  confirmed: 'Confirmado',
  pending_payment: 'Pendiente de pago',
  paid: 'Pagado',
  preparing: 'Preparando',
  ready: 'Listo',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  returned: 'Devuelto',
}

/** Orden natural del flujo para la línea de progreso del pedido */
export const ORDER_FLOW: OrderStatus[] = [
  'new',
  'pending_confirmation',
  'confirmed',
  'pending_payment',
  'paid',
  'preparing',
  'ready',
  'shipped',
  'delivered',
]

export const ORDER_STATUS_TONE: Record<OrderStatus, 'ok' | 'warn' | 'danger' | 'muted' | 'accent'> = {
  new: 'accent',
  pending_confirmation: 'warn',
  confirmed: 'accent',
  pending_payment: 'warn',
  paid: 'ok',
  preparing: 'accent',
  ready: 'ok',
  shipped: 'accent',
  delivered: 'ok',
  cancelled: 'danger',
  returned: 'danger',
}

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  purchase_in: 'Entrada de mercancía',
  sale: 'Venta',
  return: 'Devolución',
  damaged: 'Producto dañado',
  manual_correction: 'Corrección manual',
  reservation: 'Reserva',
  reservation_release: 'Cancelación de reserva',
}

export const ROLE_LABEL: Record<AppRole, string> = {
  superadmin: 'Superadmin',
  admin: 'Admin',
  vendedor: 'Vendedor',
  editor: 'Editor',
  lectura: 'Lectura',
}

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
