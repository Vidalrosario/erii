import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bell,
  ImageOff,
  PackageX,
  AlertTriangle,
  Tag,
  Sparkles,
  ChevronRight,
} from 'lucide-react'
import type { Product } from '@/types/domain'
import { useAuth } from '@/app/AuthContext'
import { useDashboard, useProducts, useSettings, useStores } from '@/hooks/queries'
import { greeting, headerDate, money } from '@/lib/format'
import { Rise, SkeletonBlock } from '@/components/ui/bits'
import { Photo } from '@/components/ui/Photo'

export function HomeScreen() {
  const { user } = useAuth()
  const stores = useStores()
  const settings = useSettings()
  const dashboard = useDashboard()
  const products = useProducts({ sort: 'best_selling', pageSize: 20 })
  const navigate = useNavigate()

  const currency = (settings.data?.currency as string) ?? 'RD$'
  const firstName = user?.profile?.full_name?.split(' ')[0] || user?.email.split('@')[0] || ''
  const d = dashboard.data

  const featured = useMemo(() => {
    const items = (products.data?.items ?? []).filter((p) => p.status === 'published')
    const withPhoto = items.filter((p) => p.media?.length)
    const rest = items.filter((p) => !p.media?.length)
    return [...withPhoto, ...rest].slice(0, 6)
  }, [products.data])

  const attention = useMemo(() => {
    if (!d) return []
    const items = products.data?.items ?? []
    const out: { key: string; icon: typeof Bell; title: string; sub: string; to: string; tone: 'warn' | 'danger' | 'accent'; photo?: string | null }[] = []
    if (d.pending_orders > 0)
      out.push({ key: 'orders', icon: Bell, title: `${d.pending_orders} pedido${d.pending_orders > 1 ? 's' : ''} sin confirmar`, sub: 'Respóndeles antes de que se enfríen', to: '/pedidos?estado=abiertos', tone: 'accent' })
    const soldOutVisible = items.find((p) => p.status === 'published' && stockOf(p) <= 0)
    if (d.sold_out_visible > 0)
      out.push({ key: 'soldout', icon: PackageX, title: `${d.sold_out_visible} agotado${d.sold_out_visible > 1 ? 's' : ''} aún visible${d.sold_out_visible > 1 ? 's' : ''}`, sub: soldOutVisible?.name ?? 'Ocúltalos o repón inventario', to: '/productos?filtro=agotados', tone: 'danger', photo: soldOutVisible?.media?.[0]?.thumbUrl ?? soldOutVisible?.media?.[0]?.url })
    const lowProduct = items.find((p) => { const s = stockOf(p); return s > 0 && s <= 3 })
    if (d.low_stock > 0)
      out.push({ key: 'low', icon: AlertTriangle, title: `${d.low_stock} variante${d.low_stock > 1 ? 's' : ''} con poco inventario`, sub: lowProduct ? `${lowProduct.name}: solo quedan ${stockOf(lowProduct)}` : 'Revisa el inventario', to: '/productos?filtro=poco', tone: 'warn', photo: lowProduct?.media?.[0]?.thumbUrl ?? lowProduct?.media?.[0]?.url })
    const noPhoto = items.find((p) => !(p.media ?? []).length && p.status !== 'archived')
    if (d.products_without_media > 0)
      out.push({ key: 'nophoto', icon: ImageOff, title: `${d.products_without_media} producto${d.products_without_media > 1 ? 's' : ''} sin fotografías`, sub: noPhoto?.name ?? 'La foto vende: súbela hoy', to: noPhoto ? `/productos/${noPhoto.id}` : '/productos', tone: 'warn' })
    if (d.variants_without_sku > 0)
      out.push({ key: 'sku', icon: Tag, title: `${d.variants_without_sku} variante${d.variants_without_sku > 1 ? 's' : ''} sin SKU`, sub: 'Complétalos para escanear más rápido', to: '/productos', tone: 'warn' })
    return out
  }, [d, products.data])

  const collections = [
    { key: 'all', label: 'Todos', img: '/demo/collections/c-todos.jpg', to: '/productos' },
    { key: 'nuevos', label: 'Nuevos', img: '/demo/collections/c-nuevos.jpg', to: '/productos?filtro=nuevos' },
    { key: 'blue-diamond', label: 'Blue Diamond', img: '/demo/collections/c-bluediamond.jpg', to: '/productos', store: 'blue-diamond' },
    { key: 'otherlevel', label: 'OTHERLEVEL', img: '/demo/collections/c-otherlevel.jpg', to: '/productos', store: 'otherlevel' },
    { key: 'populares', label: 'Más vendidos', img: '/demo/collections/c-populares.jpg', to: '/productos?filtro=populares' },
    { key: 'agotados', label: 'Agotados', img: '/demo/collections/c-agotados.jpg', to: '/productos?filtro=agotados' },
  ]

  return (
    <div className="bg-glow min-h-dvh">
      <div className="mx-auto max-w-2xl px-5 pt-safe lg:max-w-5xl">
        {/* ---------- Encabezado ---------- */}
        <header className="flex items-center justify-between pt-5">
          <div className="flex items-center gap-3">
            <span className="gradient-accent flex size-10 items-center justify-center rounded-2xl text-[17px] font-black text-white shadow-[0_6px_24px_rgba(255,63,134,0.35)]">
              O
            </span>
            <div>
              <p className="text-[12px] text-muted first-letter:uppercase">{headerDate()}</p>
              <h1 className="font-display text-[22px] font-bold leading-tight tracking-tight">
                {greeting(firstName)}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/pedidos?estado=abiertos"
              aria-label="Notificaciones"
              className="touch-target press glass relative flex items-center justify-center rounded-full"
            >
              <Bell size={18} />
              {!!d?.pending_orders && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger shadow-[0_0_8px_rgba(255,77,85,0.8)]" />}
            </Link>
            <Link to="/perfil" aria-label="Perfil" className="press relative">
              <Photo
                src={user?.profile?.avatar_url}
                alt="Tu avatar"
                className="size-11 rounded-full border border-line"
                fallbackIcon={<span className="text-[15px] font-bold text-paper/70">{(firstName[0] ?? 'O').toUpperCase()}</span>}
              />
            </Link>
          </div>
        </header>

        {/* ---------- Historias de colecciones ---------- */}
        <section aria-label="Colecciones" className="mt-6">
          <div className="no-scrollbar -mx-5 flex gap-4 overflow-x-auto px-5 pb-1">
            {collections.map((c, i) => (
              <Rise key={c.key} delay={i * 0.04}>
                <button
                  onClick={() => {
                    if (c.store) {
                      const s = stores.data?.find((x) => x.code === c.store)
                      navigate(s ? `/productos?tienda=${s.id}` : c.to)
                    } else navigate(c.to)
                  }}
                  className="press flex w-[68px] shrink-0 flex-col items-center gap-1.5"
                >
                  <span
                    className="rounded-full p-[2.5px]"
                    style={{ background: 'linear-gradient(135deg, #FF6542, #FF3F86, #9C5CFF)' }}
                  >
                    <span className="block rounded-full border-[3px] border-ink">
                      <Photo src={c.img} alt="" className="size-[58px] rounded-full" />
                    </span>
                  </span>
                  <span className="max-w-[70px] truncate text-[11px] leading-none text-muted">{c.label}</span>
                </button>
              </Rise>
            ))}
          </div>
        </section>

        {/* ---------- Destacados: tarjetas fotográficas ---------- */}
        <section className="mt-6" aria-label="Productos destacados">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-[19px] font-bold tracking-tight">Destacados</h2>
            <Link to="/productos" className="flex items-center gap-0.5 text-[13px] text-muted">
              Ver todo <ChevronRight size={14} />
            </Link>
          </div>
          {products.isLoading ? (
            <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5">
              {[0, 1].map((i) => (
                <SkeletonBlock key={i} className="aspect-[3/4.2] w-[75%] shrink-0" />
              ))}
            </div>
          ) : featured.length ? (
            <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pb-2">
              {featured.map((p, i) => (
                <HeroCard key={p.id} product={p} currency={currency} index={i} storesData={stores.data} />
              ))}
            </div>
          ) : (
            <button
              onClick={() => navigate('/productos/nuevo')}
              className="relative block w-full overflow-hidden rounded-card border border-line"
              style={{ aspectRatio: '4/5' }}
            >
              <Photo src="/demo/editorial/e-hero.jpg" alt="" className="absolute inset-0" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent pb-6 pt-24" />
              <span className="absolute inset-x-0 bottom-0 p-6 text-left">
                <span className="font-display block text-2xl font-bold">Tu primer drop espera</span>
                <span className="mt-1 block text-[14px] text-muted">Toca aquí y publícalo en minutos, sin tocar código.</span>
              </span>
            </button>
          )}
        </section>

        {/* ---------- Resumen editorial ---------- */}
        <section className="mt-7" aria-label="Así va el negocio hoy">
          {dashboard.isLoading || !d ? (
            <SkeletonBlock className="h-44" />
          ) : (
            <Rise>
              <div className="relative overflow-hidden rounded-card border border-line">
                <Photo src="/demo/editorial/e-cover.jpg" alt="" className="absolute inset-0" />
                <div className="glass-photo relative p-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[13px] text-muted">Así va el negocio hoy</p>
                    <span className="gradient-accent h-1 w-8 rounded-full" />
                  </div>
                  <p className="font-display text-gradient-accent mt-1 text-[34px] font-black leading-tight tracking-tight">
                    {money(d.sales_today, currency)}
                  </p>
                  <p className="text-[12px] text-muted">
                    {d.orders_today} pedido{d.orders_today === 1 ? '' : 's'} hoy · inventario {money(d.inventory_value, currency)}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <MiniMetric label="Pendientes" value={String(d.pending_orders)} to="/pedidos?estado=abiertos" alert={d.pending_orders > 0} />
                    <MiniMetric label="Publicados" value={String(d.published_products)} to="/productos" />
                    <MiniMetric label="Poco stock" value={String(d.low_stock)} to="/productos?filtro=poco" warn={d.low_stock > 0} />
                  </div>
                </div>
              </div>
            </Rise>
          )}
        </section>

        {/* ---------- Necesitan atención ---------- */}
        <section className="mt-7 pb-4">
          <h2 className="font-display mb-3 text-[19px] font-bold tracking-tight">Necesitan tu atención</h2>
          {dashboard.isLoading ? (
            <SkeletonBlock className="h-24" />
          ) : attention.length ? (
            <div className="space-y-2.5">
              {attention.map(({ key, icon: Icon, title, sub, to, tone, photo }, i) => (
                <Rise key={key} delay={i * 0.05}>
                  <Link to={to} className="glass press flex items-center gap-3.5 rounded-2xl p-3">
                    {photo ? (
                      <Photo src={photo} alt="" className="size-14 shrink-0 rounded-xl" />
                    ) : (
                      <span
                        className={`flex size-14 shrink-0 items-center justify-center rounded-xl
                          ${tone === 'danger' ? 'bg-danger/12 text-danger' : tone === 'accent' ? 'bg-accent-pink/12 text-accent-pink' : 'bg-warn/12 text-warn'}`}
                      >
                        <Icon size={20} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium leading-snug">{title}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted">{sub}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-muted/50" />
                  </Link>
                </Rise>
              ))}
            </div>
          ) : (
            <div className="glass rounded-card px-5 py-6 text-center">
              <p className="text-[14px] text-muted">Todo en orden. Nada pendiente por ahora. 🤝</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function stockOf(p: Product): number {
  return (p.variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock - v.reserved, 0)
}

/** Tarjeta fotográfica vertical del carrusel de destacados */
function HeroCard({
  product: p,
  currency,
  index,
  storesData,
}: {
  product: Product
  currency: string
  index: number
  storesData?: { id: string; name: string }[]
}) {
  const navigate = useNavigate()
  const stock = stockOf(p)
  const cover = p.media?.[0]
  const pubs = (p.publications ?? []).filter((x) => x.status === 'published')
  const storeNames = pubs.map((x) => storesData?.find((s) => s.id === x.store_id)?.name).filter(Boolean)
  const label =
    stock <= 0 ? { text: 'Agotado', cls: 'bg-danger text-white' }
    : stock <= 3 ? { text: 'Pocas unidades', cls: 'bg-warn text-black' }
    : p.is_new ? { text: 'Nuevo', cls: 'gradient-accent text-white' }
    : p.popular_score >= 85 ? { text: 'Popular', cls: 'bg-paper text-ink' }
    : null

  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.06, 0.3), duration: 0.4, ease: [0.22, 0.8, 0.36, 1] }}
      onClick={() => navigate(`/productos/${p.id}`)}
      className="press relative w-[75%] max-w-[300px] shrink-0 snap-center overflow-hidden rounded-card border border-line text-left shadow-float"
      style={{ aspectRatio: '3/4.2' }}
    >
      <Photo src={cover?.url} alt={p.name} className="absolute inset-0" loading={index < 2 ? 'eager' : 'lazy'} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent pb-4 pt-28" />
      {label && (
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide ${label.cls}`}>
          {label.text.toUpperCase()}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 p-4">
        <span className="flex flex-wrap gap-1">
          {storeNames.map((n) => (
            <span key={n} className="glass rounded-full px-2 py-0.5 text-[10px] text-paper/90">{n}</span>
          ))}
        </span>
        <span className="font-display mt-1.5 block text-[21px] font-bold leading-tight">{p.name}</span>
        <span className="mt-0.5 flex items-center justify-between">
          <span className="text-[15px] font-semibold text-cream">{money(p.price, currency)}</span>
          <span className={`text-[12px] ${stock <= 0 ? 'text-danger' : stock <= 3 ? 'text-warn' : 'text-ok'}`}>
            {stock <= 0 ? 'Agotado' : stock <= 3 ? `Solo ${stock}` : `${stock} disp.`}
          </span>
        </span>
        <span className="glass mt-2.5 inline-flex h-9 items-center rounded-full px-4 text-[13px] font-medium">
          Ver producto <Sparkles size={12} className="ml-1.5 text-accent-pink" />
        </span>
      </span>
    </motion.button>
  )
}

function MiniMetric({ label, value, to, warn, alert }: { label: string; value: string; to: string; warn?: boolean; alert?: boolean }) {
  return (
    <Link to={to} className="press rounded-2xl border border-line bg-ink/45 px-3 py-2.5 backdrop-blur-sm">
      <span className={`font-display block text-[20px] font-bold leading-tight ${alert ? 'text-accent-pink' : warn ? 'text-warn' : ''}`}>{value}</span>
      <span className="block text-[11px] text-muted">{label}</span>
    </Link>
  )
}
