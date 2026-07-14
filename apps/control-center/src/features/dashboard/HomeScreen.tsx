import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  ImageOff,
  PackageX,
  AlertTriangle,
  Tag,
  Sparkles,
  CircleCheck,
  CircleSlash,
  Layers,
  Shirt,
} from 'lucide-react'
import { useAuth } from '@/app/AuthContext'
import { useDashboard, useProducts, useSettings, useStores } from '@/hooks/queries'
import { greeting, headerDate, money } from '@/lib/format'
import { Rise, SkeletonBlock, FilterCircle } from '@/components/ui/bits'
import { Badge } from '@/components/ui/Badge'

type StoreFilter = 'all' | string

export function HomeScreen() {
  const { user } = useAuth()
  const [storeCode, setStoreCode] = useState<StoreFilter>('all')
  const stores = useStores()
  const settings = useSettings()
  const dashboard = useDashboard(storeCode === 'all' ? undefined : storeCode)
  const products = useProducts({ sort: 'newest', pageSize: 12 })
  const navigate = useNavigate()

  const currency = (settings.data?.currency as string) ?? 'RD$'
  const firstName = user?.profile?.full_name?.split(' ')[0] || user?.email.split('@')[0] || ''

  const hero = useMemo(() => {
    const items = products.data?.items ?? []
    return items.find((p) => p.is_featured && p.media?.length) ?? items.find((p) => p.media?.length) ?? items[0]
  }, [products.data])

  const d = dashboard.data

  const attention = useMemo(() => {
    if (!d) return []
    const out: { icon: typeof Bell; text: string; to: string; tone: 'warn' | 'danger' }[] = []
    if (d.pending_orders > 0)
      out.push({ icon: Bell, text: `${d.pending_orders} pedido${d.pending_orders > 1 ? 's' : ''} sin confirmar`, to: '/pedidos?estado=abiertos', tone: 'warn' })
    if (d.sold_out_visible > 0)
      out.push({ icon: PackageX, text: `${d.sold_out_visible} producto${d.sold_out_visible > 1 ? 's' : ''} agotado${d.sold_out_visible > 1 ? 's' : ''} aún visible${d.sold_out_visible > 1 ? 's' : ''}`, to: '/productos?filtro=agotados', tone: 'danger' })
    if (d.low_stock > 0)
      out.push({ icon: AlertTriangle, text: `${d.low_stock} variante${d.low_stock > 1 ? 's' : ''} con poco inventario`, to: '/productos?filtro=poco', tone: 'warn' })
    if (d.products_without_media > 0)
      out.push({ icon: ImageOff, text: `${d.products_without_media} producto${d.products_without_media > 1 ? 's' : ''} sin fotografías`, to: '/productos', tone: 'warn' })
    if (d.variants_without_sku > 0)
      out.push({ icon: Tag, text: `${d.variants_without_sku} variante${d.variants_without_sku > 1 ? 's' : ''} sin SKU`, to: '/productos', tone: 'warn' })
    return out
  }, [d])

  return (
    <div className="mx-auto max-w-2xl px-5 pt-safe">
      {/* ---------- Encabezado ---------- */}
      <header className="flex items-start justify-between pt-5">
        <div>
          <p className="text-[13px] text-muted first-letter:uppercase">{headerDate()}</p>
          <h1 className="font-display mt-1 text-[26px] font-bold leading-tight tracking-tight">
            {greeting(firstName)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/pedidos?estado=abiertos"
            aria-label="Notificaciones"
            className="touch-target press glass relative flex items-center justify-center rounded-full"
          >
            <Bell size={19} />
            {!!d?.pending_orders && (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-danger" />
            )}
          </Link>
          <Link
            to="/perfil"
            aria-label="Perfil"
            className="gradient-accent press flex size-11 items-center justify-center rounded-full text-[15px] font-bold text-white"
          >
            {(firstName[0] ?? 'O').toUpperCase()}
          </Link>
        </div>
      </header>

      {/* ---------- Selector de tienda ---------- */}
      <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5">
        {[{ code: 'all', name: 'Todas' }, ...(stores.data ?? [])].map((s) => {
          const code = 'code' in s && s.code !== 'all' ? s.code : 'all'
          const active = storeCode === code
          return (
            <button
              key={code}
              onClick={() => setStoreCode(code)}
              className={`press h-9 shrink-0 rounded-full border px-4 text-[13px] font-medium transition-colors
                ${active ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface text-muted'}`}
            >
              {s.name}
            </button>
          )
        })}
      </div>

      {/* ---------- Resumen ---------- */}
      <section aria-label="Así va el negocio hoy" className="mt-5">
        <h2 className="sr-only">Así va el negocio hoy</h2>
        {dashboard.isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
        ) : d ? (
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Ventas de hoy" value={money(d.sales_today, currency)} accent />
            <Stat label="Pedidos pendientes" value={String(d.pending_orders)} to="/pedidos?estado=abiertos" />
            <Stat label="Poco inventario" value={String(d.low_stock)} warn={d.low_stock > 0} to="/productos?filtro=poco" />
            <Stat label="Publicados" value={String(d.published_products)} to="/productos" />
            <div className="col-span-2 flex items-center justify-between rounded-card border border-line bg-surface px-5 py-3.5">
              <span className="text-[13px] text-muted">Inventario estimado</span>
              <span className="font-display text-lg font-bold">{money(d.inventory_value, currency)}</span>
            </div>
          </div>
        ) : null}
      </section>

      {/* ---------- Hero ---------- */}
      {products.isLoading ? (
        <SkeletonBlock className="mt-6 h-[380px]" />
      ) : hero ? (
        <Rise className="mt-6">
          <Link
            to={`/productos/${hero.id}`}
            className="group relative block overflow-hidden rounded-card border border-line"
            style={{ aspectRatio: '4/5', maxHeight: 440 }}
          >
            {hero.media?.[0]?.url ? (
              <img
                src={hero.media[0].url}
                alt={hero.name}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-active:scale-[1.02]"
                loading="lazy"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-surface">
                <Shirt size={64} className="text-muted/30" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent pb-5 pt-20" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {hero.is_new && <Badge tone="accent"><Sparkles size={11} /> Nuevo</Badge>}
                {(hero.publications ?? [])
                  .filter((p) => p.status === 'published')
                  .map((p) => (
                    <StoreBadge key={p.id} storeId={p.store_id} />
                  ))}
              </div>
              <h3 className="font-display text-2xl font-bold leading-tight">{hero.name}</h3>
              <div className="mt-1 flex items-center gap-3 text-[14px]">
                <span className="font-semibold">{money(hero.price, currency)}</span>
                <StockText product={hero} />
              </div>
              <span className="glass press mt-3 inline-flex h-10 items-center rounded-full px-5 text-[14px] font-medium">
                Ver producto
              </span>
            </div>
          </Link>
        </Rise>
      ) : (
        <Rise className="mt-6">
          <button
            onClick={() => navigate('/productos/nuevo')}
            className="flex w-full flex-col items-center gap-3 rounded-card border border-dashed border-line bg-surface/50 px-6 py-14 text-center"
          >
            <Shirt size={40} className="text-muted/40" />
            <span className="font-display text-lg font-semibold">Tu primer drop espera</span>
            <span className="max-w-xs text-[14px] text-muted">
              Todavía no hay productos. Toca aquí y publica el primero en minutos.
            </span>
          </button>
        </Rise>
      )}

      {/* ---------- Filtros rápidos ---------- */}
      <section className="mt-7">
        <h2 className="font-display mb-3 text-[17px] font-semibold">Tu catálogo</h2>
        <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
          <FilterCircle active={false} label="Todos" onClick={() => navigate('/productos')}>
            <Layers size={20} className="text-paper" />
          </FilterCircle>
          <FilterCircle active={false} label="Nuevos" onClick={() => navigate('/productos?filtro=nuevos')}>
            <Sparkles size={20} className="text-accent" />
          </FilterCircle>
          <FilterCircle active={false} label="Disponibles" onClick={() => navigate('/productos?filtro=disponibles')}>
            <CircleCheck size={20} className="text-ok" />
          </FilterCircle>
          <FilterCircle active={false} label="Poco stock" count={d?.low_stock} onClick={() => navigate('/productos?filtro=poco')}>
            <AlertTriangle size={20} className="text-warn" />
          </FilterCircle>
          <FilterCircle active={false} label="Agotados" onClick={() => navigate('/productos?filtro=agotados')}>
            <PackageX size={20} className="text-danger" />
          </FilterCircle>
          <FilterCircle active={false} label="Ocultos" onClick={() => navigate('/productos?filtro=ocultos')}>
            <CircleSlash size={20} className="text-muted" />
          </FilterCircle>
        </div>
      </section>

      {/* ---------- Necesitan tu atención ---------- */}
      <section className="mt-7">
        <h2 className="font-display mb-3 text-[17px] font-semibold">Necesitan tu atención</h2>
        {dashboard.isLoading ? (
          <SkeletonBlock className="h-28" />
        ) : attention.length ? (
          <div className="space-y-2">
            {attention.map(({ icon: Icon, text, to, tone }, i) => (
              <Rise key={text} delay={i * 0.04}>
                <Link
                  to={to}
                  className="press flex items-center gap-3.5 rounded-2xl border border-line bg-surface px-4 py-3.5"
                >
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full
                      ${tone === 'danger' ? 'bg-danger/12 text-danger' : 'bg-warn/12 text-warn'}`}
                  >
                    <Icon size={17} />
                  </span>
                  <span className="text-[14px] leading-snug">{text}</span>
                </Link>
              </Rise>
            ))}
          </div>
        ) : (
          <div className="rounded-card border border-line bg-surface px-5 py-6 text-center">
            <p className="text-[14px] text-muted">Todo en orden. Nada pendiente por ahora. 🤝</p>
          </div>
        )}
      </section>
    </div>
  )
}

function Stat({
  label,
  value,
  to,
  accent,
  warn,
}: {
  label: string
  value: string
  to?: string
  accent?: boolean
  warn?: boolean
}) {
  const inner = (
    <>
      <span className="block text-[12px] text-muted">{label}</span>
      <span
        className={`font-display mt-1 block truncate text-[22px] font-bold leading-tight
          ${accent ? 'text-gradient-accent' : warn ? 'text-warn' : ''}`}
      >
        {value}
      </span>
    </>
  )
  const cls = 'block rounded-card border border-line bg-surface px-5 py-4 press'
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

function StoreBadge({ storeId }: { storeId: string }) {
  const { data } = useStores()
  const store = data?.find((s) => s.id === storeId)
  if (!store) return null
  return <Badge tone="muted">{store.name}</Badge>
}

function StockText({ product }: { product: { variants?: { stock: number; reserved: number; is_active: boolean }[] } }) {
  const available = (product.variants ?? [])
    .filter((v) => v.is_active)
    .reduce((n, v) => n + v.stock - v.reserved, 0)
  if (available <= 0) return <span className="text-danger">Este producto está agotado</span>
  if (available <= 3) return <span className="text-warn">Solo quedan {available} unidades</span>
  return <span className="text-ok">{available} disponibles</span>
}
