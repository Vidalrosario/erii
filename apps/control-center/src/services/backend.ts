// ============================================================
// Contrato de la capa de servicios.
// Los componentes NUNCA hablan con Supabase directamente:
// consumen esta interfaz. Implementaciones:
//   - SupabaseBackend  → producción (real)
//   - DemoBackend      → SOLO desarrollo local sin credenciales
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

export interface Page<T> {
  items: T[]
  total: number
}

export interface Backend {
  // ---- sesión ----
  getSessionUser(): Promise<SessionUser | null>
  onAuthChange(cb: (u: SessionUser | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string, fullName: string): Promise<{ needsEmailConfirm: boolean }>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  updateProfile(patch: { full_name?: string; phone?: string }): Promise<void>

  // ---- tiendas ----
  listStores(): Promise<Store[]>

  // ---- panel ----
  getDashboard(storeCode?: string): Promise<DashboardSummary>

  // ---- catálogo ----
  listProducts(filters: ProductFilters): Promise<Page<Product>>
  getProduct(id: string): Promise<Product>
  createProduct(
    input: ProductInput,
    variants: VariantInput[],
    publications: PublicationInput[],
  ): Promise<string>
  updateProduct(id: string, patch: Partial<ProductInput>): Promise<void>
  setProductStatus(id: string, status: Product['status']): Promise<void>
  deleteProduct(id: string): Promise<void>
  duplicateProduct(id: string): Promise<string>
  bulkSetStatus(ids: string[], status: Product['status']): Promise<void>
  upsertVariants(productId: string, variants: VariantInput[]): Promise<void>
  upsertPublications(productId: string, pubs: PublicationInput[]): Promise<void>

  // ---- media ----
  uploadMedia(
    productId: string,
    image: ProcessedImage,
    opts: { alt?: string; isCover?: boolean; sortOrder?: number },
  ): Promise<ProductMedia>
  deleteMedia(mediaId: string): Promise<void>
  reorderMedia(productId: string, orderedIds: string[], coverId: string): Promise<void>

  // ---- taxonomías ----
  listCategories(): Promise<Category[]>
  createCategory(name: string): Promise<Category>
  listCollections(): Promise<Collection[]>
  createCollection(name: string): Promise<Collection>

  // ---- inventario ----
  applyMovement(
    variantId: string,
    type: MovementType,
    delta: number,
    reason: string,
    note?: string,
    orderId?: string,
  ): Promise<InventoryMovement>
  listMovements(opts: { productId?: string; page?: number; pageSize?: number }): Promise<Page<InventoryMovement>>

  // ---- pedidos ----
  listOrders(filters: OrderFilters): Promise<Page<Order>>
  getOrder(id: string): Promise<Order>
  createOrder(input: OrderInput, reserveStock: boolean): Promise<string>
  updateOrderStatus(id: string, to: OrderStatus, note?: string): Promise<void>
  registerPayment(id: string, method: string): Promise<void>

  // ---- clientes ----
  listCustomers(search?: string): Promise<Customer[]>
  getCustomer(id: string): Promise<Customer>
  upsertCustomer(data: Partial<Customer> & { name: string }): Promise<Customer>

  // ---- auditoría ----
  listAudit(opts: { entity?: string; page?: number; pageSize?: number }): Promise<Page<AuditEntry>>

  // ---- configuración / equipo ----
  getSettings(): Promise<Record<string, unknown>>
  setSetting(key: string, value: unknown): Promise<void>
  listTeam(): Promise<TeamMember[]>
  setUserRole(userId: string, role: AppRole): Promise<void>
  getUsage(): Promise<UsageStats>
}

export type BackendMode = 'supabase' | 'demo' | 'unconfigured'

export function detectBackendMode(): BackendMode {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (url && key) return 'supabase'
  if (import.meta.env.DEV && import.meta.env.VITE_DEMO === '1') return 'demo'
  return 'unconfigured'
}
