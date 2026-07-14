// ============================================================
// Implementación real contra Supabase (producción).
// ============================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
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

const BUCKET = 'product-media'

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message)
}

export class SupabaseBackend implements Backend {
  private sb: SupabaseClient

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }

  // ---------- sesión ----------
  private async buildSessionUser(): Promise<SessionUser | null> {
    const { data } = await this.sb.auth.getSession()
    const user = data.session?.user
    if (!user) return null
    const [{ data: profile }, { data: roleRow }] = await Promise.all([
      this.sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      this.sb.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
    ])
    return {
      id: user.id,
      email: user.email ?? '',
      profile: profile ?? null,
      role: (roleRow?.role as AppRole | undefined) ?? null,
    }
  }

  getSessionUser() {
    return this.buildSessionUser()
  }

  onAuthChange(cb: (u: SessionUser | null) => void): () => void {
    const { data } = this.sb.auth.onAuthStateChange(() => {
      void this.buildSessionUser().then(cb)
    })
    return () => data.subscription.unsubscribe()
  }

  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password })
    fail(error)
  }

  async signUp(email: string, password: string, fullName: string) {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    fail(error)
    return { needsEmailConfirm: !data.session }
  }

  async signOut() {
    await this.sb.auth.signOut()
  }

  async resetPassword(email: string) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/restablecer`,
    })
    fail(error)
  }

  async updateProfile(patch: { full_name?: string; phone?: string }) {
    const { data } = await this.sb.auth.getUser()
    if (!data.user) throw new Error('Sesión expirada')
    const { error } = await this.sb.from('profiles').update(patch).eq('id', data.user.id)
    fail(error)
  }

  // ---------- tiendas ----------
  async listStores(): Promise<Store[]> {
    const { data, error } = await this.sb.from('stores').select('*').order('name')
    fail(error)
    return data ?? []
  }

  // ---------- panel ----------
  async getDashboard(storeCode?: string): Promise<DashboardSummary> {
    const { data, error } = await this.sb.rpc('get_dashboard_summary', {
      p_store_code: storeCode ?? null,
    })
    fail(error)
    return data as DashboardSummary
  }

  // ---------- catálogo ----------
  private mediaUrl(path: string | null): string | undefined {
    if (!path) return undefined
    return this.sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
  }

  private hydrateProduct = (p: Record<string, unknown>): Product => {
    const prod = p as unknown as Product
    prod.media = ((prod.media ?? []) as ProductMedia[])
      .map((m) => ({ ...m, url: this.mediaUrl(m.storage_path), thumbUrl: this.mediaUrl(m.thumb_path) }))
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)
    return prod
  }

  async listProducts(f: ProductFilters): Promise<Page<Product>> {
    const page = f.page ?? 0
    const size = f.pageSize ?? 24
    let q = this.sb
      .from('products')
      .select(
        `id,name,slug,price,compare_at_price,status,is_featured,is_new,main_color,tags,
         popular_score,created_at,updated_at,category_id,legacy_bd_id,deleted_at,
         short_description,description,cost,collection_id,allow_backorder,show_stock_public,
         created_by,updated_by,
         media:product_media(id,product_id,storage_path,thumb_path,alt,width,height,size_bytes,sort_order,is_cover),
         variants:product_variants(id,product_id,color,size,sku,barcode,stock,reserved,is_active),
         publications:product_store_publications(id,product_id,store_id,status,price_override,sort_order,is_featured,show_in_new,published_at,scheduled_for,slug_override,sync_state,sync_error)`,
        { count: 'exact' },
      )
      .is('deleted_at', null)
      .range(page * size, page * size + size - 1)

    if (f.search) {
      const s = f.search.trim()
      q = q.or(`name.ilike.%${s}%,slug.ilike.%${s}%`)
    }
    if (f.category_id) q = q.eq('category_id', f.category_id)
    if (f.status && f.status !== 'all' && f.status !== 'low_stock') q = q.eq('status', f.status)
    if (f.price_min != null) q = q.gte('price', f.price_min)
    if (f.price_max != null) q = q.lte('price', f.price_max)

    switch (f.sort) {
      case 'best_selling':
        q = q.order('popular_score', { ascending: false })
        break
      case 'worst_selling':
        q = q.order('popular_score', { ascending: true })
        break
      case 'price_asc':
        q = q.order('price', { ascending: true })
        break
      case 'price_desc':
        q = q.order('price', { ascending: false })
        break
      default:
        q = q.order('created_at', { ascending: false })
    }

    const { data, error, count } = await q
    fail(error)
    let items = (data ?? []).map(this.hydrateProduct)

    // filtros que dependen de relaciones (post-consulta)
    if (f.store_id) items = items.filter((p) => p.publications?.some((x) => x.store_id === f.store_id && x.status === 'published'))
    if (f.size) items = items.filter((p) => p.variants?.some((v) => v.is_active && v.size === f.size))
    if (f.color) items = items.filter((p) => p.variants?.some((v) => v.is_active && v.color === f.color))
    if (f.status === 'low_stock') {
      items = items.filter((p) => {
        const s = (p.variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock - v.reserved, 0)
        return s > 0 && s <= 3
      })
    }

    return { items, total: count ?? items.length }
  }

  async getProduct(id: string): Promise<Product> {
    const { data, error } = await this.sb
      .from('products')
      .select(
        `*,
         media:product_media(*),
         variants:product_variants(*),
         publications:product_store_publications(*),
         category:categories(*)`,
      )
      .eq('id', id)
      .single()
    fail(error)
    return this.hydrateProduct(data)
  }

  async createProduct(
    input: ProductInput,
    variants: VariantInput[],
    publications: PublicationInput[],
  ): Promise<string> {
    const { data: me } = await this.sb.auth.getUser()
    const { data, error } = await this.sb
      .from('products')
      .insert({ ...input, created_by: me.user?.id, updated_by: me.user?.id })
      .select('id')
      .single()
    fail(error)
    const id = data.id as string
    if (variants.length) await this.upsertVariants(id, variants)
    if (publications.length) await this.upsertPublications(id, publications)
    return id
  }

  async updateProduct(id: string, patch: Partial<ProductInput>) {
    const { data: me } = await this.sb.auth.getUser()
    const { error } = await this.sb
      .from('products')
      .update({ ...patch, updated_by: me.user?.id })
      .eq('id', id)
    fail(error)
  }

  async setProductStatus(id: string, status: Product['status']) {
    await this.updateProduct(id, { status })
  }

  async deleteProduct(id: string) {
    // eliminación real (solo superadmin por RLS); la auditoría conserva el rastro
    const { error } = await this.sb.from('products').delete().eq('id', id)
    fail(error)
  }

  async duplicateProduct(id: string): Promise<string> {
    const src = await this.getProduct(id)
    const copyName = `${src.name} (copia)`
    const newId = await this.createProduct(
      {
        name: copyName,
        slug: `${src.slug}-copia-${Date.now().toString(36).slice(-4)}`,
        short_description: src.short_description ?? undefined,
        description: src.description ?? undefined,
        category_id: src.category_id,
        collection_id: src.collection_id,
        tags: src.tags,
        main_color: src.main_color ?? undefined,
        cost: src.cost,
        price: src.price,
        compare_at_price: src.compare_at_price,
        status: 'draft',
        is_featured: false,
        is_new: src.is_new,
        allow_backorder: src.allow_backorder,
        show_stock_public: src.show_stock_public,
      },
      (src.variants ?? []).map((v) => ({
        color: v.color,
        size: v.size,
        sku: '',
        stock: 0,
        is_active: v.is_active,
      })),
      [],
    )
    return newId
  }

  async bulkSetStatus(ids: string[], status: Product['status']) {
    const { error } = await this.sb.from('products').update({ status }).in('id', ids)
    fail(error)
  }

  async upsertVariants(productId: string, variants: VariantInput[]) {
    const rows = variants.map((v) => ({
      id: v.id,
      product_id: productId,
      color: v.color.toLowerCase().trim(),
      size: v.size.toUpperCase().trim(),
      sku: v.sku || null,
      barcode: v.barcode || null,
      // el stock inicial solo aplica al crear; los ajustes posteriores
      // pasan por applyMovement (movimientos con motivo)
      ...(v.id ? {} : { stock: v.stock }),
      is_active: v.is_active,
    }))
    const { error } = await this.sb
      .from('product_variants')
      .upsert(rows, { onConflict: 'product_id,color,size' })
    fail(error)
  }

  async upsertPublications(productId: string, pubs: PublicationInput[]) {
    const rows = pubs.map((p) => ({
      product_id: productId,
      store_id: p.store_id,
      status: p.status,
      price_override: p.price_override ?? null,
      is_featured: p.is_featured ?? false,
      show_in_new: p.show_in_new ?? true,
      scheduled_for: p.scheduled_for ?? null,
      published_at: p.status === 'published' ? new Date().toISOString() : null,
    }))
    const { error } = await this.sb
      .from('product_store_publications')
      .upsert(rows, { onConflict: 'product_id,store_id' })
    fail(error)
  }

  // ---------- media ----------
  async uploadMedia(
    productId: string,
    image: ProcessedImage,
    opts: { alt?: string; isCover?: boolean; sortOrder?: number },
  ): Promise<ProductMedia> {
    const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const base = `products/${productId}/${stamp}`
    const fullPath = `${base}.webp`
    const thumbPath = `${base}-thumb.webp`

    const up1 = await this.sb.storage.from(BUCKET).upload(fullPath, image.full, {
      contentType: 'image/webp',
      cacheControl: '31536000',
    })
    fail(up1.error)
    const up2 = await this.sb.storage.from(BUCKET).upload(thumbPath, image.thumb, {
      contentType: 'image/webp',
      cacheControl: '31536000',
    })
    fail(up2.error)

    const { data, error } = await this.sb
      .from('product_media')
      .insert({
        product_id: productId,
        storage_path: fullPath,
        thumb_path: thumbPath,
        alt: opts.alt ?? null,
        width: image.width,
        height: image.height,
        size_bytes: image.full.size,
        sort_order: opts.sortOrder ?? 0,
        is_cover: opts.isCover ?? false,
      })
      .select('*')
      .single()
    fail(error)
    return { ...data, url: this.mediaUrl(data.storage_path), thumbUrl: this.mediaUrl(data.thumb_path) }
  }

  async deleteMedia(mediaId: string) {
    const { data, error } = await this.sb
      .from('product_media')
      .select('storage_path,thumb_path')
      .eq('id', mediaId)
      .single()
    fail(error)
    const paths = [data.storage_path, data.thumb_path].filter(Boolean) as string[]
    if (paths.length) await this.sb.storage.from(BUCKET).remove(paths)
    const del = await this.sb.from('product_media').delete().eq('id', mediaId)
    fail(del.error)
  }

  async reorderMedia(productId: string, orderedIds: string[], coverId: string) {
    await Promise.all(
      orderedIds.map((id, i) =>
        this.sb
          .from('product_media')
          .update({ sort_order: i, is_cover: id === coverId })
          .eq('id', id)
          .eq('product_id', productId),
      ),
    )
  }

  // ---------- taxonomías ----------
  async listCategories(): Promise<Category[]> {
    const { data, error } = await this.sb.from('categories').select('*').eq('is_active', true).order('sort_order')
    fail(error)
    return data ?? []
  }

  async createCategory(name: string): Promise<Category> {
    const { data, error } = await this.sb
      .from('categories')
      .insert({ name, slug: slugify(name) })
      .select('*')
      .single()
    fail(error)
    return data
  }

  async listCollections(): Promise<Collection[]> {
    const { data, error } = await this.sb.from('collections').select('*').eq('is_active', true).order('name')
    fail(error)
    return data ?? []
  }

  async createCollection(name: string): Promise<Collection> {
    const { data, error } = await this.sb
      .from('collections')
      .insert({ name, slug: slugify(name) })
      .select('*')
      .single()
    fail(error)
    return data
  }

  // ---------- inventario ----------
  async applyMovement(
    variantId: string,
    type: MovementType,
    delta: number,
    reason: string,
    note?: string,
    orderId?: string,
  ): Promise<InventoryMovement> {
    const { data, error } = await this.sb.rpc('apply_inventory_movement', {
      p_variant_id: variantId,
      p_type: type,
      p_delta: delta,
      p_reason: reason,
      p_note: note ?? null,
      p_order_id: orderId ?? null,
    })
    fail(error)
    return data as InventoryMovement
  }

  async listMovements(opts: { productId?: string; page?: number; pageSize?: number }): Promise<Page<InventoryMovement>> {
    const page = opts.page ?? 0
    const size = opts.pageSize ?? 30
    let q = this.sb
      .from('inventory_movements')
      .select('*, product:products(name), variant:product_variants(color,size)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * size, page * size + size - 1)
    if (opts.productId) q = q.eq('product_id', opts.productId)
    const { data, error, count } = await q
    fail(error)
    const items = (data ?? []).map((m) => ({
      ...m,
      product_name: m.product?.name,
      variant_label: m.variant ? variantLabel(m.variant.color, m.variant.size) : undefined,
    }))
    return { items, total: count ?? items.length }
  }

  // ---------- pedidos ----------
  async listOrders(f: OrderFilters): Promise<Page<Order>> {
    const page = f.page ?? 0
    const size = f.pageSize ?? 25
    let q = this.sb
      .from('orders')
      .select('*, items:order_items(*), store:stores(*)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * size, page * size + size - 1)
    if (f.status === 'open') {
      q = q.in('status', ['new', 'pending_confirmation', 'confirmed', 'pending_payment', 'paid', 'preparing', 'ready'])
    } else if (f.status && f.status !== 'all') {
      q = q.eq('status', f.status)
    }
    if (f.store_id) q = q.eq('store_id', f.store_id)
    if (f.search) q = q.or(`number.ilike.%${f.search}%,customer_name.ilike.%${f.search}%,customer_phone.ilike.%${f.search}%`)
    const { data, error, count } = await q
    fail(error)
    return { items: data ?? [], total: count ?? 0 }
  }

  async getOrder(id: string): Promise<Order> {
    const { data, error } = await this.sb
      .from('orders')
      .select('*, items:order_items(*), history:order_status_history(*), store:stores(*)')
      .eq('id', id)
      .single()
    fail(error)
    data.history?.sort((a: { created_at: string }, b: { created_at: string }) =>
      a.created_at.localeCompare(b.created_at),
    )
    return data
  }

  async createOrder(input: OrderInput, reserveStock: boolean): Promise<string> {
    const { data: me } = await this.sb.auth.getUser()
    const items_subtotal = input.items.reduce((n, i) => n + i.unit_price * i.qty, 0)
    const total = items_subtotal - (input.discount ?? 0) + (input.shipping ?? 0)

    const { data, error } = await this.sb
      .from('orders')
      .insert({
        number: '', // lo asigna el trigger
        store_id: input.store_id,
        customer_id: input.customer_id ?? null,
        customer_name: input.customer_name,
        customer_phone: input.customer_phone ?? null,
        items_subtotal,
        discount: input.discount ?? 0,
        shipping: input.shipping ?? 0,
        total,
        payment_method: input.payment_method ?? null,
        address: input.address ?? {},
        notes: input.notes ?? null,
        created_by: me.user?.id,
      })
      .select('id,number')
      .single()
    fail(error)

    const { error: itemsError } = await this.sb.from('order_items').insert(
      input.items.map((i) => ({
        order_id: data.id,
        product_id: i.product_id,
        variant_id: i.variant_id,
        product_name: i.product_name,
        variant_label: i.variant_label,
        unit_price: i.unit_price,
        qty: i.qty,
        total: i.unit_price * i.qty,
      })),
    )
    fail(itemsError)

    if (reserveStock) {
      for (const i of input.items) {
        await this.applyMovement(
          i.variant_id,
          'reservation',
          i.qty,
          `Reserva del pedido ${data.number}`,
          undefined,
          data.id,
        )
      }
    }
    return data.id
  }

  async updateOrderStatus(id: string, to: OrderStatus, note?: string) {
    const order = await this.getOrder(id)
    const { error } = await this.sb.from('orders').update({ status: to }).eq('id', id)
    fail(error)

    // efectos de inventario según la transición
    const wasReserved = (order.history ?? []).some((h) => h.to_status === 'confirmed')
    if (to === 'delivered' || to === 'shipped') {
      const alreadySold = (order.history ?? []).some(
        (h) => h.to_status === 'shipped' || h.to_status === 'delivered',
      )
      if (!alreadySold) {
        for (const i of order.items ?? []) {
          if (!i.variant_id) continue
          if (wasReserved) {
            await this.applyMovement(i.variant_id, 'reservation_release', i.qty, `Salida del pedido ${order.number}`, note, id)
          }
          await this.applyMovement(i.variant_id, 'sale', -i.qty, `Venta pedido ${order.number}`, note, id)
        }
      }
    }
    if (to === 'cancelled' && wasReserved) {
      for (const i of order.items ?? []) {
        if (!i.variant_id) continue
        await this.applyMovement(i.variant_id, 'reservation_release', i.qty, `Cancelación del pedido ${order.number}`, note, id)
      }
    }
    if (to === 'returned') {
      for (const i of order.items ?? []) {
        if (!i.variant_id) continue
        await this.applyMovement(i.variant_id, 'return', i.qty, `Devolución del pedido ${order.number}`, note, id)
      }
    }
    if (note) {
      await this.sb.from('orders').update({ notes: order.notes ? `${order.notes}\n${note}` : note }).eq('id', id)
    }
  }

  async registerPayment(id: string, method: string) {
    const { error } = await this.sb
      .from('orders')
      .update({ payment_method: method, payment_registered_at: new Date().toISOString(), status: 'paid' })
      .eq('id', id)
    fail(error)
  }

  // ---------- clientes ----------
  async listCustomers(search?: string): Promise<Customer[]> {
    let q = this.sb.from('customers').select('*').order('last_order_at', { ascending: false, nullsFirst: false }).limit(100)
    if (search) q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%`)
    const { data, error } = await q
    fail(error)
    return data ?? []
  }

  async getCustomer(id: string): Promise<Customer> {
    const { data, error } = await this.sb.from('customers').select('*').eq('id', id).single()
    fail(error)
    return data
  }

  async upsertCustomer(input: Partial<Customer> & { name: string }): Promise<Customer> {
    const { data, error } = await this.sb.from('customers').upsert(input).select('*').single()
    fail(error)
    return data
  }

  // ---------- auditoría ----------
  async listAudit(opts: { entity?: string; page?: number; pageSize?: number }): Promise<Page<AuditEntry>> {
    const page = opts.page ?? 0
    const size = opts.pageSize ?? 40
    let q = this.sb
      .from('audit_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * size, page * size + size - 1)
    if (opts.entity) q = q.eq('entity', opts.entity)
    const { data, error, count } = await q
    fail(error)
    return { items: data ?? [], total: count ?? 0 }
  }

  // ---------- configuración / equipo ----------
  async getSettings(): Promise<Record<string, unknown>> {
    const { data, error } = await this.sb.from('app_settings').select('key,value')
    fail(error)
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]))
  }

  async setSetting(key: string, value: unknown) {
    const { error } = await this.sb.from('app_settings').upsert({ key, value })
    fail(error)
  }

  async listTeam(): Promise<TeamMember[]> {
    const { data, error } = await this.sb.rpc('get_team')
    fail(error)
    return (data ?? []) as TeamMember[]
  }

  async setUserRole(userId: string, role: AppRole) {
    const { error } = await this.sb.rpc('set_user_role', {
      target_user: userId,
      new_role: role,
    })
    fail(error)
  }

  async getUsage(): Promise<UsageStats> {
    const { data, error } = await this.sb.rpc('get_usage_stats')
    fail(error)
    return data as UsageStats
  }
}
