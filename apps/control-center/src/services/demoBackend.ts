// ============================================================
// MODO DEMO · SOLO DESARROLLO LOCAL (VITE_DEMO=1 + npm run dev)
// Simula el backend en memoria/localStorage para poder probar la
// interfaz sin credenciales de Supabase. NO es la solución final:
// en producción la app usa SupabaseBackend y, si faltan claves,
// muestra la pantalla de configuración (nunca datos falsos).
// ============================================================

import type {
  AppRole,
  AuditEntry,
  Category,
  Collection,
  Customer,
  DashboardSummary,
  InventoryMovement,
  MovementType,
  Order,
  OrderFilters,
  OrderInput,
  OrderStatus,
  Product,
  ProductFilters,
  ProductInput,
  ProductMedia,
  PublicationInput,
  SessionUser,
  Store,
  TeamMember,
  UsageStats,
  VariantInput,
} from '@/types/domain'
import type { ProcessedImage } from '@/lib/image'
import type { Backend, Page } from './backend'
import { slugify, variantLabel } from '@/lib/format'

interface DB {
  products: Product[]
  categories: Category[]
  collections: Collection[]
  stores: Store[]
  movements: InventoryMovement[]
  orders: Order[]
  customers: Customer[]
  audit: AuditEntry[]
  settings: Record<string, unknown>
  team: TeamMember[]
  orderSeq: number
  auditSeq: number
}

const LS_KEY = 'ol-demo-db-v2'
const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()

const DEMO_USER: SessionUser = {
  id: 'demo-user-1',
  email: 'demo@otherlevel.local',
  profile: { id: 'demo-user-1', full_name: 'Biorix (DEMO)', avatar_url: '/demo/avatars/a1.jpg', phone: null },
  role: 'superadmin',
}

function seed(): DB {
  const stores: Store[] = [
    { id: 'st-bd', code: 'blue-diamond', name: 'Blue Diamond RD', url: 'https://blue-diamond-rd.netlify.app', theme: {}, is_active: true },
    { id: 'st-ol', code: 'otherlevel', name: 'OTHERLEVEL', url: null, theme: {}, is_active: true },
  ]
  const categories: Category[] = [
    { id: 'cat-g', name: 'Graphic Tees', slug: 'graphic', sort_order: 1, is_active: true },
    { id: 'cat-o', name: 'Oversized Collection', slug: 'oversized', sort_order: 2, is_active: true },
  ]
  interface MkOpts {
    status?: Product['status']
    featured?: boolean
    fresh?: boolean
    photo?: string | null
    stores?: ('st-bd' | 'st-ol')[]
    compareAt?: number
    popular?: number
    desc?: string
  }
  const mk = (
    n: number,
    name: string,
    price: number,
    cat: string,
    color: string,
    stocks: [number, number],
    o: MkOpts = {},
  ): Product => {
    const id = `demo-p${n}`
    const photo = o.photo === null ? null : (o.photo ?? `/demo/products/p${n}.jpg`)
    const variants = [
      { id: `${id}-m`, product_id: id, color, size: 'M', sku: `OL-DEMO${n}-M`, barcode: null, stock: stocks[0], reserved: 0, is_active: true },
      { id: `${id}-l`, product_id: id, color, size: 'L', sku: `OL-DEMO${n}-L`, barcode: null, stock: stocks[1], reserved: 0, is_active: true },
    ]
    return {
      id,
      name,
      slug: slugify(name),
      short_description: o.desc ?? 'Pieza de demostración · sustituye la foto con la tuya.',
      description:
        (o.desc ?? 'Contenido demostrativo del modo local.') +
        ' Algodón peinado 240 g, corte premium y acabado lavado. Producción limitada.',
      category_id: cat,
      collection_id: null,
      tags: ['demo', color],
      main_color: color,
      cost: Math.round(price * 0.45),
      price,
      compare_at_price: o.compareAt ?? null,
      status: o.status ?? 'published',
      is_featured: o.featured ?? false,
      is_new: o.fresh ?? false,
      allow_backorder: false,
      show_stock_public: false,
      popular_score: o.popular ?? 55 + n * 4,
      legacy_bd_id: null,
      created_by: DEMO_USER.id,
      updated_by: null,
      created_at: new Date(Date.now() - n * 86_400_000).toISOString(),
      updated_at: now(),
      deleted_at: null,
      media: photo
        ? [{
            id: `${id}-m1`,
            product_id: id,
            storage_path: photo,
            thumb_path: photo,
            alt: name,
            width: 900,
            height: 1200,
            size_bytes: 45_000,
            sort_order: 0,
            is_cover: true,
            url: photo,
            thumbUrl: photo,
          }]
        : [],
      variants,
      publications: (o.stores ?? ['st-bd', 'st-ol']).map((sid) => ({
        id: `${id}-${sid}`,
        product_id: id,
        store_id: sid,
        status: 'published' as const,
        price_override: null,
        sort_order: n,
        is_featured: o.featured ?? false,
        show_in_new: true,
        published_at: now(),
        scheduled_for: null,
        slug_override: null,
        sync_state: 'ok' as const,
        sync_error: null,
      })),
    }
  }

  const products = [
    mk(1, 'Midnight Tee', 2450, 'cat-o', 'negro', [8, 5], { featured: true, fresh: true, popular: 94, desc: 'Negro profundo con acento violeta. La firma de la casa.' }),
    mk(2, 'Cream Knit', 3250, 'cat-o', 'crema', [2, 1], { featured: true, popular: 88, compareAt: 3900, desc: 'Punto grueso color hueso. Suavidad de otra categoría.' }),
    mk(3, 'Blue Wash Tee', 2350, 'cat-g', 'azul', [6, 9], { fresh: true, popular: 81, stores: ['st-bd'], desc: 'Lavado índigo artesanal, ninguna pieza se repite.' }),
    mk(4, 'Burgundy Oversized', 2750, 'cat-o', 'vino', [4, 2], { featured: true, popular: 90, desc: 'Vino profundo, caída amplia, presencia total.' }),
    mk(5, 'Forest Hoodie', 3950, 'cat-o', 'verde', [7, 6], { popular: 76, stores: ['st-ol'], desc: 'Verde bosque con felpa premium para las noches frías.' }),
    mk(6, 'Violet Dusk Tee', 2450, 'cat-g', 'violeta', [0, 0], { status: 'sold_out', popular: 97, desc: 'El drop que voló en 48 horas.' }),
    mk(7, 'Slate Longsleeve', 2650, 'cat-g', 'gris', [5, 3], { status: 'hidden', popular: 60, desc: 'Manga larga gris pizarra, en pausa por reestock.' }),
    mk(8, 'Sand Cargo', 3450, 'cat-o', 'arena', [3, 4], { popular: 72, desc: 'Cargo arena de corte técnico.' }),
    mk(9, 'Acid Wash Tee', 2250, 'cat-g', 'blanco', [10, 8], { status: 'draft', photo: null, desc: 'Borrador sin fotografías todavía.' }),
  ]

  const customers = [
    {
      id: 'demo-c1', name: 'Elena Juni', phone: '+18095551234', email: 'elena@ejemplo.do',
      address: {}, notes: null, tags: ['frecuente'], orders_count: 1, total_spent: 2650,
      last_order_at: now(), created_at: now(),
    },
    {
      id: 'demo-c2', name: 'Darío Guzmán', phone: '+18295550000', email: null,
      address: {}, notes: null, tags: [], orders_count: 1, total_spent: 0,
      last_order_at: now(), created_at: now(),
    },
  ]

  const mkOrder = (
    n: number, customer: (typeof customers)[number], product: Product,
    status: Order['status'], hoursAgo: number,
  ): Order => {
    const id = `demo-o${n}`
    const created = new Date(Date.now() - hoursAgo * 3_600_000).toISOString()
    const v = product.variants![0]!
    return {
      id, number: `OL-2026-000${n}`, store_id: product.publications?.[0]?.store_id ?? 'st-ol',
      customer_id: customer.id, customer_name: customer.name, customer_phone: customer.phone,
      status, items_subtotal: product.price, discount: 0, shipping: 200, total: product.price + 200,
      payment_method: status === 'paid' ? 'whatsapp' : null,
      payment_registered_at: status === 'paid' ? created : null,
      address: {}, notes: null, assigned_to: null, created_by: DEMO_USER.id,
      created_at: created, updated_at: created,
      items: [{
        id: `${id}-i1`, order_id: id, product_id: product.id, variant_id: v.id,
        product_name: product.name, variant_label: variantLabel(v.color, v.size),
        unit_price: product.price, qty: 1, total: product.price,
      }],
      history: [{ id: `${id}-h1`, order_id: id, from_status: null, to_status: status, changed_by: DEMO_USER.id, note: null, created_at: created }],
    }
  }

  return {
    stores,
    categories,
    collections: [],
    products,
    movements: [],
    orders: [
      mkOrder(1, customers[0]!, products[0]!, 'new', 2),
      mkOrder(2, customers[1]!, products[3]!, 'paid', 26),
    ],
    customers,
    audit: [],
    settings: {
      business_name: 'OTHERLEVEL',
      whatsapp_number: '18095550000',
      low_stock_threshold: 3,
      currency: 'RD$',
      order_message_template:
        'Hola, {nombre}. Recibimos tu pedido #{numero} de OTHERLEVEL. Estos son los detalles:\n\n{detalle}\n\nTotal: {total}\n\nGracias por tu compra.',
    },
    team: [
      { user_id: DEMO_USER.id, email: DEMO_USER.email, full_name: 'Biorix (DEMO)', role: 'superadmin' },
    ],
    orderSeq: 2,
    auditSeq: 0,
  }
}

export class DemoBackend implements Backend {
  private db: DB
  private session: SessionUser | null = DEMO_USER
  private listeners = new Set<(u: SessionUser | null) => void>()

  constructor() {
    const raw = localStorage.getItem(LS_KEY)
    this.db = raw ? (JSON.parse(raw) as DB) : seed()
    this.persist()
  }

  private persist() {
    localStorage.setItem(LS_KEY, JSON.stringify(this.db))
  }

  private log(action: string, entity: string, entityId: string, oldData?: unknown, newData?: unknown) {
    this.db.audit.unshift({
      id: ++this.db.auditSeq,
      actor: this.session?.id ?? null,
      actor_email: this.session?.email ?? null,
      action,
      entity,
      entity_id: entityId,
      old_data: (oldData as Record<string, unknown>) ?? null,
      new_data: (newData as Record<string, unknown>) ?? null,
      created_at: now(),
    })
  }

  // ---------- sesión ----------
  async getSessionUser() {
    return this.session
  }
  onAuthChange(cb: (u: SessionUser | null) => void) {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }
  async signIn() {
    this.session = DEMO_USER
    this.listeners.forEach((l) => l(this.session))
  }
  async signUp() {
    return { needsEmailConfirm: false }
  }
  async signOut() {
    this.session = null
    this.listeners.forEach((l) => l(null))
  }
  async resetPassword() {}
  async updateProfile(patch: { full_name?: string; phone?: string }) {
    if (this.session?.profile) Object.assign(this.session.profile, patch)
  }

  // ---------- tiendas ----------
  async listStores() {
    return this.db.stores
  }

  // ---------- panel ----------
  async getDashboard(storeCode?: string): Promise<DashboardSummary> {
    const products = this.db.products.filter((p) => !p.deleted_at)
    const storeId = storeCode ? this.db.stores.find((s) => s.code === storeCode)?.id : undefined
    const inStore = (p: Product) =>
      !storeId || p.publications?.some((x) => x.store_id === storeId && x.status === 'published')
    const today = new Date().toDateString()
    const threshold = Number(this.db.settings.low_stock_threshold ?? 3)
    const avail = (p: Product) =>
      (p.variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock - v.reserved, 0)
    return {
      sales_today: this.db.orders
        .filter((o) => new Date(o.created_at).toDateString() === today && ['paid', 'preparing', 'ready', 'shipped', 'delivered'].includes(o.status))
        .reduce((n, o) => n + o.total, 0),
      orders_today: this.db.orders.filter((o) => new Date(o.created_at).toDateString() === today).length,
      pending_orders: this.db.orders.filter((o) => ['new', 'pending_confirmation', 'pending_payment'].includes(o.status)).length,
      published_products: products.filter((p) => p.status === 'published' && inStore(p)).length,
      low_stock: products.flatMap((p) => p.variants ?? []).filter((v) => v.is_active && v.stock - v.reserved > 0 && v.stock - v.reserved <= threshold).length,
      sold_out_visible: products.filter((p) => p.status === 'published' && avail(p) <= 0).length,
      inventory_value: products.reduce((n, p) => n + avail(p) * p.price, 0),
      products_without_media: products.filter((p) => !(p.media ?? []).length && p.status !== 'archived').length,
      variants_without_sku: products.flatMap((p) => p.variants ?? []).filter((v) => v.is_active && !v.sku).length,
    }
  }

  // ---------- catálogo ----------
  async listProducts(f: ProductFilters): Promise<Page<Product>> {
    let items = this.db.products.filter((p) => !p.deleted_at)
    if (f.search) {
      const s = f.search.toLowerCase()
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          p.slug.includes(s) ||
          p.variants?.some((v) => v.sku?.toLowerCase().includes(s) || v.barcode?.includes(s)),
      )
    }
    if (f.category_id) items = items.filter((p) => p.category_id === f.category_id)
    if (f.status && f.status !== 'all' && f.status !== 'low_stock') items = items.filter((p) => p.status === f.status)
    if (f.status === 'low_stock')
      items = items.filter((p) => {
        const s = (p.variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock - v.reserved, 0)
        return s > 0 && s <= 3
      })
    if (f.store_id) items = items.filter((p) => p.publications?.some((x) => x.store_id === f.store_id && x.status === 'published'))
    if (f.size) items = items.filter((p) => p.variants?.some((v) => v.size === f.size))
    if (f.color) items = items.filter((p) => p.variants?.some((v) => v.color === f.color))
    if (f.price_min != null) items = items.filter((p) => p.price >= f.price_min!)
    if (f.price_max != null) items = items.filter((p) => p.price <= f.price_max!)
    switch (f.sort) {
      case 'best_selling':
        items = [...items].sort((a, b) => b.popular_score - a.popular_score)
        break
      case 'worst_selling':
        items = [...items].sort((a, b) => a.popular_score - b.popular_score)
        break
      case 'price_asc':
        items = [...items].sort((a, b) => a.price - b.price)
        break
      case 'price_desc':
        items = [...items].sort((a, b) => b.price - a.price)
        break
      default:
        items = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))
    }
    return { items, total: items.length }
  }

  async getProduct(id: string): Promise<Product> {
    const p = this.db.products.find((x) => x.id === id)
    if (!p) throw new Error('El producto no existe')
    p.category = this.db.categories.find((c) => c.id === p.category_id) ?? null
    return p
  }

  async createProduct(input: ProductInput, variants: VariantInput[], pubs: PublicationInput[]): Promise<string> {
    const id = uid()
    const product: Product = {
      id,
      name: input.name,
      slug: input.slug,
      short_description: input.short_description ?? null,
      description: input.description ?? null,
      category_id: input.category_id ?? null,
      collection_id: input.collection_id ?? null,
      tags: input.tags ?? [],
      main_color: input.main_color ?? null,
      cost: input.cost ?? null,
      price: input.price,
      compare_at_price: input.compare_at_price ?? null,
      status: input.status,
      is_featured: input.is_featured ?? false,
      is_new: input.is_new ?? false,
      allow_backorder: input.allow_backorder ?? false,
      show_stock_public: input.show_stock_public ?? false,
      popular_score: 50,
      legacy_bd_id: null,
      created_by: this.session?.id ?? null,
      updated_by: null,
      created_at: now(),
      updated_at: now(),
      deleted_at: null,
      media: [],
      variants: [],
      publications: [],
    }
    this.db.products.unshift(product)
    this.log('INSERT', 'products', id, undefined, { name: input.name, price: input.price })
    await this.upsertVariants(id, variants)
    await this.upsertPublications(id, pubs)
    this.persist()
    return id
  }

  async updateProduct(id: string, patch: Partial<ProductInput>) {
    const p = await this.getProduct(id)
    const old = { ...p }
    Object.assign(p, patch, { updated_at: now(), updated_by: this.session?.id ?? null })
    this.log('UPDATE', 'products', id, { name: old.name, price: old.price, status: old.status }, patch)
    this.persist()
  }

  async setProductStatus(id: string, status: Product['status']) {
    await this.updateProduct(id, { status })
  }

  async deleteProduct(id: string) {
    const i = this.db.products.findIndex((p) => p.id === id)
    if (i >= 0) {
      this.log('DELETE', 'products', id, { name: this.db.products[i]!.name }, undefined)
      this.db.products.splice(i, 1)
      this.persist()
    }
  }

  async duplicateProduct(id: string): Promise<string> {
    const src = await this.getProduct(id)
    return this.createProduct(
      {
        name: `${src.name} (copia)`,
        slug: `${src.slug}-copia`,
        short_description: src.short_description ?? undefined,
        price: src.price,
        status: 'draft',
        category_id: src.category_id,
        tags: src.tags,
      },
      (src.variants ?? []).map((v) => ({ color: v.color, size: v.size, sku: '', stock: 0, is_active: true })),
      [],
    )
  }

  async bulkSetStatus(ids: string[], status: Product['status']) {
    for (const id of ids) await this.setProductStatus(id, status)
  }

  async upsertVariants(productId: string, variants: VariantInput[]) {
    const p = await this.getProduct(productId)
    p.variants = p.variants ?? []
    for (const v of variants) {
      const existing = p.variants.find((x) => (v.id && x.id === v.id) || (x.color === v.color && x.size === v.size))
      if (existing) {
        Object.assign(existing, { sku: v.sku || existing.sku, is_active: v.is_active })
      } else {
        p.variants.push({
          id: uid(),
          product_id: productId,
          color: v.color,
          size: v.size,
          sku: v.sku || null,
          barcode: v.barcode ?? null,
          stock: v.stock,
          reserved: 0,
          is_active: v.is_active,
        })
      }
    }
    this.persist()
  }

  async upsertPublications(productId: string, pubs: PublicationInput[]) {
    const p = await this.getProduct(productId)
    p.publications = p.publications ?? []
    for (const pub of pubs) {
      const existing = p.publications.find((x) => x.store_id === pub.store_id)
      if (existing) {
        Object.assign(existing, pub)
      } else {
        p.publications.push({
          id: uid(),
          product_id: productId,
          store_id: pub.store_id,
          status: pub.status,
          price_override: pub.price_override ?? null,
          sort_order: 0,
          is_featured: pub.is_featured ?? false,
          show_in_new: pub.show_in_new ?? true,
          published_at: pub.status === 'published' ? now() : null,
          scheduled_for: pub.scheduled_for ?? null,
          slug_override: null,
          sync_state: 'ok',
          sync_error: null,
        })
      }
    }
    this.log('UPDATE', 'product_store_publications', productId, undefined, { pubs })
    this.persist()
  }

  // ---------- media ----------
  async uploadMedia(productId: string, image: ProcessedImage, opts: { alt?: string; isCover?: boolean; sortOrder?: number }): Promise<ProductMedia> {
    const p = await this.getProduct(productId)
    const url = URL.createObjectURL(image.full)
    const thumbUrl = URL.createObjectURL(image.thumb)
    const media: ProductMedia = {
      id: uid(),
      product_id: productId,
      storage_path: url,
      thumb_path: thumbUrl,
      alt: opts.alt ?? null,
      width: image.width,
      height: image.height,
      size_bytes: image.full.size,
      sort_order: opts.sortOrder ?? 0,
      is_cover: opts.isCover ?? !(p.media ?? []).length,
      url,
      thumbUrl,
    }
    p.media = [...(p.media ?? []), media]
    this.persist()
    return media
  }

  async deleteMedia(mediaId: string) {
    for (const p of this.db.products) {
      p.media = (p.media ?? []).filter((m) => m.id !== mediaId)
    }
    this.persist()
  }

  async reorderMedia(productId: string, orderedIds: string[], coverId: string) {
    const p = await this.getProduct(productId)
    p.media = (p.media ?? [])
      .map((m) => ({ ...m, sort_order: orderedIds.indexOf(m.id), is_cover: m.id === coverId }))
      .sort((a, b) => a.sort_order - b.sort_order)
    this.persist()
  }

  // ---------- taxonomías ----------
  async listCategories() {
    return this.db.categories
  }
  async createCategory(name: string): Promise<Category> {
    const c: Category = { id: uid(), name, slug: slugify(name), sort_order: 99, is_active: true }
    this.db.categories.push(c)
    this.persist()
    return c
  }
  async listCollections() {
    return this.db.collections
  }
  async createCollection(name: string): Promise<Collection> {
    const c: Collection = { id: uid(), name, slug: slugify(name), is_active: true }
    this.db.collections.push(c)
    this.persist()
    return c
  }

  // ---------- inventario ----------
  async applyMovement(variantId: string, type: MovementType, delta: number, reason: string, note?: string, orderId?: string): Promise<InventoryMovement> {
    if (!reason.trim()) throw new Error('El motivo del movimiento es obligatorio')
    const product = this.db.products.find((p) => p.variants?.some((v) => v.id === variantId))
    const variant = product?.variants?.find((v) => v.id === variantId)
    if (!product || !variant) throw new Error('La variante no existe')

    let before: number, after: number
    if (type === 'reservation') {
      if (variant.stock - variant.reserved < delta) throw new Error(`Stock insuficiente para reservar ${delta} unidades`)
      before = variant.reserved
      variant.reserved += delta
      after = variant.reserved
    } else if (type === 'reservation_release') {
      before = variant.reserved
      variant.reserved = Math.max(variant.reserved - delta, 0)
      after = variant.reserved
    } else {
      before = variant.stock
      after = variant.stock + delta
      if (after < 0) throw new Error(`Stock insuficiente: quedarían ${after} unidades`)
      variant.stock = after
      if (type === 'sale') variant.reserved = Math.max(variant.reserved + delta, 0)
    }

    const m: InventoryMovement = {
      id: uid(),
      variant_id: variantId,
      product_id: product.id,
      type,
      qty_before: before,
      qty_after: after,
      delta: after - before,
      reason,
      note: note ?? null,
      order_id: orderId ?? null,
      created_by: this.session?.id ?? null,
      created_at: now(),
      product_name: product.name,
      variant_label: variantLabel(variant.color, variant.size),
    }
    this.db.movements.unshift(m)
    this.log('MOVEMENT', 'inventory_movements', m.id, { before }, { after, type, reason })
    this.persist()
    return m
  }

  async listMovements(opts: { productId?: string; page?: number; pageSize?: number }): Promise<Page<InventoryMovement>> {
    let items = this.db.movements
    if (opts.productId) items = items.filter((m) => m.product_id === opts.productId)
    return { items, total: items.length }
  }

  // ---------- pedidos ----------
  async listOrders(f: OrderFilters): Promise<Page<Order>> {
    let items = this.db.orders
    if (f.status === 'open') items = items.filter((o) => !['delivered', 'cancelled', 'returned'].includes(o.status))
    else if (f.status && f.status !== 'all') items = items.filter((o) => o.status === f.status)
    if (f.store_id) items = items.filter((o) => o.store_id === f.store_id)
    if (f.search) {
      const s = f.search.toLowerCase()
      items = items.filter((o) => o.number.toLowerCase().includes(s) || o.customer_name.toLowerCase().includes(s))
    }
    return { items, total: items.length }
  }

  async getOrder(id: string): Promise<Order> {
    const o = this.db.orders.find((x) => x.id === id)
    if (!o) throw new Error('El pedido no existe')
    o.store = this.db.stores.find((s) => s.id === o.store_id) ?? null
    return o
  }

  async createOrder(input: OrderInput, reserveStock: boolean): Promise<string> {
    const id = uid()
    const number = `OL-${new Date().getFullYear()}-${String(++this.db.orderSeq).padStart(4, '0')}`
    const items_subtotal = input.items.reduce((n, i) => n + i.unit_price * i.qty, 0)
    const total = items_subtotal - (input.discount ?? 0) + (input.shipping ?? 0)
    const order: Order = {
      id,
      number,
      store_id: input.store_id,
      customer_id: input.customer_id ?? null,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone ?? null,
      status: 'new',
      items_subtotal,
      discount: input.discount ?? 0,
      shipping: input.shipping ?? 0,
      total,
      payment_method: input.payment_method ?? null,
      payment_registered_at: null,
      address: input.address ?? {},
      notes: input.notes ?? null,
      assigned_to: null,
      created_by: this.session?.id ?? null,
      created_at: now(),
      updated_at: now(),
      items: input.items.map((i) => ({
        id: uid(),
        order_id: id,
        product_id: i.product_id,
        variant_id: i.variant_id,
        product_name: i.product_name,
        variant_label: i.variant_label,
        unit_price: i.unit_price,
        qty: i.qty,
        total: i.unit_price * i.qty,
      })),
      history: [
        { id: uid(), order_id: id, from_status: null, to_status: 'new', changed_by: this.session?.id ?? null, note: null, created_at: now() },
      ],
    }
    this.db.orders.unshift(order)
    this.log('INSERT', 'orders', id, undefined, { number, total })
    if (reserveStock) {
      for (const i of input.items) {
        await this.applyMovement(i.variant_id, 'reservation', i.qty, `Reserva del pedido ${number}`, undefined, id)
      }
    }
    this.persist()
    return id
  }

  async updateOrderStatus(id: string, to: OrderStatus, note?: string) {
    const o = await this.getOrder(id)
    const from = o.status
    o.status = to
    o.updated_at = now()
    o.history = [
      ...(o.history ?? []),
      { id: uid(), order_id: id, from_status: from, to_status: to, changed_by: this.session?.id ?? null, note: note ?? null, created_at: now() },
    ]
    const wasReserved = (o.history ?? []).some((h) => h.to_status === 'confirmed')
    if ((to === 'delivered' || to === 'shipped') && !['delivered', 'shipped'].includes(from)) {
      for (const i of o.items ?? []) {
        if (wasReserved) await this.applyMovement(i.variant_id!, 'reservation_release', i.qty, `Salida del pedido ${o.number}`, note, id)
        await this.applyMovement(i.variant_id!, 'sale', -i.qty, `Venta pedido ${o.number}`, note, id)
      }
    }
    if (to === 'cancelled' && wasReserved) {
      for (const i of o.items ?? []) {
        await this.applyMovement(i.variant_id!, 'reservation_release', i.qty, `Cancelación del pedido ${o.number}`, note, id)
      }
    }
    if (to === 'returned') {
      for (const i of o.items ?? []) {
        await this.applyMovement(i.variant_id!, 'return', i.qty, `Devolución del pedido ${o.number}`, note, id)
      }
    }
    this.log('UPDATE', 'orders', id, { status: from }, { status: to })
    this.persist()
  }

  async registerPayment(id: string, method: string) {
    const o = await this.getOrder(id)
    o.payment_method = method
    o.payment_registered_at = now()
    await this.updateOrderStatus(id, 'paid')
  }

  // ---------- clientes ----------
  async listCustomers(search?: string) {
    let items = this.db.customers
    if (search) {
      const s = search.toLowerCase()
      items = items.filter((c) => c.name.toLowerCase().includes(s) || c.phone?.includes(s))
    }
    return items
  }
  async getCustomer(id: string): Promise<Customer> {
    const c = this.db.customers.find((x) => x.id === id)
    if (!c) throw new Error('El cliente no existe')
    return c
  }
  async upsertCustomer(input: Partial<Customer> & { name: string }): Promise<Customer> {
    if (input.id) {
      const c = await this.getCustomer(input.id)
      Object.assign(c, input)
      this.persist()
      return c
    }
    const c: Customer = {
      id: uid(),
      name: input.name,
      phone: input.phone ?? null,
      email: input.email ?? null,
      address: input.address ?? {},
      notes: input.notes ?? null,
      tags: input.tags ?? [],
      orders_count: 0,
      total_spent: 0,
      last_order_at: null,
      created_at: now(),
    }
    this.db.customers.push(c)
    this.persist()
    return c
  }

  // ---------- auditoría ----------
  async listAudit(opts: { entity?: string }) {
    let items = this.db.audit
    if (opts.entity) items = items.filter((a) => a.entity === opts.entity)
    return { items, total: items.length }
  }

  // ---------- configuración / equipo ----------
  async getSettings() {
    return this.db.settings
  }
  async setSetting(key: string, value: unknown) {
    this.db.settings[key] = value
    this.log('UPDATE', 'app_settings', key, undefined, { value })
    this.persist()
  }
  async listTeam() {
    return this.db.team
  }
  async setUserRole(userId: string, role: AppRole) {
    const m = this.db.team.find((t) => t.user_id === userId)
    if (m) m.role = role
    this.log('ROLE_CHANGE', 'user_roles', userId, undefined, { role })
    this.persist()
  }
  async getUsage(): Promise<UsageStats> {
    const media = this.db.products.flatMap((p) => p.media ?? [])
    return {
      products: this.db.products.length,
      media_count: media.length,
      media_bytes: media.reduce((n, m) => n + (m.size_bytes ?? 0), 0),
      avg_image_bytes: media.length ? Math.round(media.reduce((n, m) => n + (m.size_bytes ?? 0), 0) / media.length) : 0,
      orders_this_month: this.db.orders.length,
      movements_this_month: this.db.movements.length,
      audit_rows: this.db.audit.length,
    }
  }
}
