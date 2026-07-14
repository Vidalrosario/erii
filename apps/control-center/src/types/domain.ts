// ============================================================
// Tipos de dominio · reflejan el esquema de supabase/migrations
// ============================================================

export type AppRole = 'superadmin' | 'admin' | 'vendedor' | 'editor' | 'lectura'

export type ProductStatus = 'draft' | 'published' | 'hidden' | 'sold_out' | 'archived'

export type PublicationStatus = 'published' | 'hidden' | 'scheduled'

export type MovementType =
  | 'purchase_in'
  | 'sale'
  | 'return'
  | 'damaged'
  | 'manual_correction'
  | 'reservation'
  | 'reservation_release'

export type OrderStatus =
  | 'new'
  | 'pending_confirmation'
  | 'confirmed'
  | 'pending_payment'
  | 'paid'
  | 'preparing'
  | 'ready'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned'

export interface Store {
  id: string
  code: string
  name: string
  url: string | null
  theme: Record<string, unknown>
  is_active: boolean
}

export interface Profile {
  id: string
  full_name: string | null
  avatar_url: string | null
  phone: string | null
}

export interface SessionUser {
  id: string
  email: string
  profile: Profile | null
  role: AppRole | null
}

export interface Category {
  id: string
  name: string
  slug: string
  description?: string | null
  sort_order: number
  is_active: boolean
}

export interface Collection {
  id: string
  name: string
  slug: string
  is_active: boolean
}

export interface ProductMedia {
  id: string
  product_id: string
  storage_path: string
  thumb_path: string | null
  alt: string | null
  width: number | null
  height: number | null
  size_bytes: number | null
  sort_order: number
  is_cover: boolean
  /** URL pública resuelta (no viene de la base) */
  url?: string
  thumbUrl?: string
}

export interface ProductVariant {
  id: string
  product_id: string
  color: string
  size: string
  sku: string | null
  barcode: string | null
  stock: number
  reserved: number
  is_active: boolean
}

export interface StorePublication {
  id: string
  product_id: string
  store_id: string
  status: PublicationStatus
  price_override: number | null
  sort_order: number
  is_featured: boolean
  show_in_new: boolean
  published_at: string | null
  scheduled_for: string | null
  slug_override: string | null
  sync_state: 'ok' | 'pending' | 'error'
  sync_error: string | null
}

export interface Product {
  id: string
  name: string
  slug: string
  short_description: string | null
  description: string | null
  category_id: string | null
  collection_id: string | null
  tags: string[]
  main_color: string | null
  cost: number | null
  price: number
  compare_at_price: number | null
  status: ProductStatus
  is_featured: boolean
  is_new: boolean
  allow_backorder: boolean
  show_stock_public: boolean
  popular_score: number
  legacy_bd_id: number | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  // relaciones cargadas
  media?: ProductMedia[]
  variants?: ProductVariant[]
  publications?: StorePublication[]
  category?: Category | null
}

export interface InventoryMovement {
  id: string
  variant_id: string
  product_id: string
  type: MovementType
  qty_before: number
  qty_after: number
  delta: number
  reason: string
  note: string | null
  order_id: string | null
  created_by: string | null
  created_at: string
  // enriquecido
  product_name?: string
  variant_label?: string
  actor_name?: string
}

export interface Customer {
  id: string
  name: string
  phone: string | null
  email: string | null
  address: Record<string, string>
  notes: string | null
  tags: string[]
  orders_count: number
  total_spent: number
  last_order_at: string | null
  created_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  variant_id: string | null
  product_name: string
  variant_label: string | null
  unit_price: number
  qty: number
  total: number
}

export interface Order {
  id: string
  number: string
  store_id: string | null
  customer_id: string | null
  customer_name: string
  customer_phone: string | null
  status: OrderStatus
  items_subtotal: number
  discount: number
  shipping: number
  total: number
  payment_method: string | null
  payment_registered_at: string | null
  address: Record<string, string>
  notes: string | null
  assigned_to: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  items?: OrderItem[]
  history?: OrderStatusChange[]
  store?: Store | null
}

export interface OrderStatusChange {
  id: string
  order_id: string
  from_status: OrderStatus | null
  to_status: OrderStatus
  changed_by: string | null
  note: string | null
  created_at: string
  actor_name?: string
}

export interface AuditEntry {
  id: number
  actor: string | null
  actor_email: string | null
  action: string
  entity: string
  entity_id: string | null
  old_data: Record<string, unknown> | null
  new_data: Record<string, unknown> | null
  created_at: string
}

export interface AppNotification {
  id: string
  user_id: string | null
  type: string
  title: string
  body: string | null
  data: Record<string, unknown>
  read_at: string | null
  created_at: string
}

export interface DashboardSummary {
  sales_today: number
  orders_today: number
  pending_orders: number
  published_products: number
  low_stock: number
  sold_out_visible: number
  inventory_value: number
  products_without_media: number
  variants_without_sku: number
}

export interface TeamMember {
  user_id: string
  email: string
  full_name: string | null
  role: AppRole | null
  created_at?: string
}

export interface UsageStats {
  products: number
  media_count: number
  media_bytes: number
  avg_image_bytes: number
  orders_this_month: number
  movements_this_month: number
  audit_rows: number
}

// ---------- Entradas de formularios ----------

export interface VariantInput {
  id?: string
  color: string
  size: string
  sku: string
  barcode?: string
  stock: number
  is_active: boolean
}

export interface PublicationInput {
  store_id: string
  status: PublicationStatus
  price_override?: number | null
  is_featured?: boolean
  show_in_new?: boolean
  scheduled_for?: string | null
}

export interface ProductInput {
  name: string
  slug: string
  short_description?: string
  description?: string
  category_id?: string | null
  collection_id?: string | null
  tags?: string[]
  main_color?: string
  cost?: number | null
  price: number
  compare_at_price?: number | null
  status: ProductStatus
  is_featured?: boolean
  is_new?: boolean
  allow_backorder?: boolean
  show_stock_public?: boolean
}

export interface OrderItemInput {
  product_id: string
  variant_id: string
  product_name: string
  variant_label: string
  unit_price: number
  qty: number
}

export interface OrderInput {
  store_id: string | null
  customer_id?: string | null
  customer_name: string
  customer_phone?: string
  items: OrderItemInput[]
  discount?: number
  shipping?: number
  payment_method?: string
  address?: Record<string, string>
  notes?: string
}

export interface ProductFilters {
  search?: string
  store_id?: string
  category_id?: string
  status?: ProductStatus | 'low_stock' | 'all'
  size?: string
  color?: string
  price_min?: number
  price_max?: number
  sort?: 'newest' | 'best_selling' | 'worst_selling' | 'price_asc' | 'price_desc'
  page?: number
  pageSize?: number
}

export interface OrderFilters {
  search?: string
  status?: OrderStatus | 'open' | 'all'
  store_id?: string
  page?: number
  pageSize?: number
}
