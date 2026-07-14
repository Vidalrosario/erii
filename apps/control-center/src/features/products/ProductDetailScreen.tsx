import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ChevronLeft,
  Pencil,
  Copy,
  EyeOff,
  Eye,
  PackageX,
  Share2,
  ExternalLink,
  Boxes,
  Archive,
  Trash2,
  Shirt,
  History,
} from 'lucide-react'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useInvalidate, useMovements, useProduct, useSettings, useStores } from '@/hooks/queries'
import { money, shortDate, variantLabel } from '@/lib/format'
import { PRODUCT_STATUS_LABEL, PRODUCT_STATUS_TONE, MOVEMENT_LABEL } from '@/lib/labels'
import { Badge, Dot } from '@/components/ui/Badge'
import { SkeletonBlock, EmptyState } from '@/components/ui/bits'
import { ConfirmSheet, Sheet } from '@/components/ui/Sheet'
import { useToast } from '@/components/ui/Toast'
import { AdjustStockSheet } from '@/features/inventory/AdjustStockSheet'
import { availableStock } from './ProductsScreen'

export function ProductDetailScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const { can } = useAuth()
  const { data: p, isLoading, isError, refetch } = useProduct(id)
  const stores = useStores()
  const settings = useSettings()
  const movements = useMovements(id)
  const currency = (settings.data?.currency as string) ?? 'RD$'

  const [confirm, setConfirm] = useState<null | 'delete' | 'archive'>(null)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [photoIdx, setPhotoIdx] = useState(0)

  const stock = p ? availableStock(p) : 0
  const photo = p?.media?.[photoIdx]

  const storeLinks = useMemo(() => {
    if (!p || !stores.data) return []
    return (p.publications ?? [])
      .filter((x) => x.status === 'published')
      .map((x) => stores.data!.find((s) => s.id === x.store_id))
      .filter(Boolean)
  }, [p, stores.data])

  if (isLoading) {
    return (
      <div className="space-y-4 px-5 pt-safe">
        <div className="h-5" />
        <SkeletonBlock className="h-[60dvh]" />
        <SkeletonBlock className="h-24" />
      </div>
    )
  }
  if (isError || !p) {
    return (
      <EmptyState
        title="No encontramos este producto"
        message="Puede que haya sido eliminado o que no tengas conexión."
        action={
          <button onClick={() => void refetch()} className="press rounded-full border border-line px-5 py-2.5 text-[14px]">
            Reintentar
          </button>
        }
      />
    )
  }

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      invalidate.products()
      toast.success(ok)
    } catch (e) {
      toast.error('No se pudo completar la acción', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* ---------- Foto a pantalla completa con panel de cristal ---------- */}
      <div className="relative h-[74dvh] min-h-[460px] w-full overflow-hidden">
        {photo?.url ? (
          <motion.img
            key={photo.id}
            src={photo.url}
            alt={p.name}
            initial={{ opacity: 0.4, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 0.8, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{
              background:
                'radial-gradient(80% 60% at 70% 20%, rgba(156,92,255,0.16), transparent 65%), radial-gradient(70% 55% at 15% 85%, rgba(255,101,66,0.12), transparent 65%), linear-gradient(160deg, #1c1c1f 0%, #111113 60%, #0a0a0c 100%)',
            }}
          >
            <Shirt size={72} className="text-paper/15" />
          </div>
        )}
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent pb-16 pt-safe" />

        {/* volver */}
        <button
          onClick={() => navigate(-1)}
          aria-label="Volver"
          className="glass press absolute left-4 top-[calc(env(safe-area-inset-top,0px)+12px)] flex size-11 items-center justify-center rounded-full"
        >
          <ChevronLeft size={20} />
        </button>
        {can('products.write') && (
          <Link
            to={`/productos/${p.id}/editar`}
            className="glass press absolute right-4 top-[calc(env(safe-area-inset-top,0px)+12px)] flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium"
          >
            <Pencil size={15} /> Editar
          </Link>
        )}

        {/* panel de cristal sobre la foto */}
        <div className="absolute inset-x-4 bottom-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="glass-photo rounded-card p-5"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={PRODUCT_STATUS_TONE[p.status]}>{PRODUCT_STATUS_LABEL[p.status]}</Badge>
              {storeLinks.map((s) => (
                <Badge key={s!.id} tone="muted">{s!.name}</Badge>
              ))}
              <span className="ml-auto flex items-center gap-1.5 text-[11px] text-muted">
                <Dot tone={(p.publications ?? []).some((x) => x.sync_state === 'error') ? 'danger' : 'ok'} />
                {(p.publications ?? []).some((x) => x.sync_state === 'error') ? 'Error de sincronización' : 'Sincronizado'}
              </span>
            </div>
            <h1 className="font-display mt-2.5 text-[28px] font-bold leading-tight tracking-tight">{p.name}</h1>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-xl font-bold">{money(p.price, currency)}</span>
              {p.compare_at_price && <span className="text-[14px] text-muted line-through">{money(p.compare_at_price, currency)}</span>}
              <span className={`ml-auto text-[13px] font-medium ${stock <= 0 ? 'text-danger' : stock <= 3 ? 'text-warn' : 'text-ok'}`}>
                {stock <= 0 ? 'Este producto está agotado' : stock <= 3 ? `Solo quedan ${stock} unidades` : `${stock} disponibles`}
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="space-y-6 px-5 pb-8 pt-5">
        {/* ---------- Galería horizontal ---------- */}
        {(p.media?.length ?? 0) > 1 && (
          <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
            {p.media!.map((m, i) => (
              <button
                key={m.id}
                onClick={() => setPhotoIdx(i)}
                className={`relative size-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === photoIdx ? 'border-accent' : 'border-transparent'}`}
              >
                <img src={m.thumbUrl ?? m.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        {/* ---------- Estadísticas ---------- */}
        <section className="grid grid-cols-3 gap-2.5">
          <MiniStat
            label="Ventas"
            value={String(
              (movements.data?.items ?? [])
                .filter((m) => m.type === 'sale')
                .reduce((n, m) => n + Math.abs(m.delta), 0),
            )}
          />
          <MiniStat label="Existencia" value={String(stock)} tone={stock <= 0 ? 'danger' : stock <= 3 ? 'warn' : undefined} />
          <MiniStat label="Popularidad" value={`${p.popular_score}%`} />
        </section>

        {/* ---------- Acciones rápidas ---------- */}
        <section className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {can('inventory.adjust') || can('inventory.sell') ? (
            <Action icon={Boxes} label="Ajustar inventario" onClick={() => setAdjustOpen(true)} />
          ) : null}
          {can('products.write') && (
            <>
              <Action icon={Copy} label="Duplicar" onClick={() => void act(async () => {
                const newId = await backend.duplicateProduct(p.id)
                navigate(`/productos/${newId}/editar`)
              }, 'Producto duplicado como borrador')} />
              {p.status === 'hidden' ? (
                <Action icon={Eye} label="Mostrar" onClick={() => void act(() => backend.setProductStatus(p.id, 'published'), 'Producto visible de nuevo')} />
              ) : (
                <Action icon={EyeOff} label="Ocultar" onClick={() => void act(() => backend.setProductStatus(p.id, 'hidden'), 'Producto oculto temporalmente')} />
              )}
              {p.status !== 'sold_out' && (
                <Action icon={PackageX} label="Marcar agotado" onClick={() => void act(() => backend.setProductStatus(p.id, 'sold_out'), 'Marcado como agotado')} />
              )}
            </>
          )}
          <Action
            icon={Share2}
            label="Compartir"
            onClick={() => {
              const url = storeLinks[0]?.url ? `${storeLinks[0].url}/#producto-${p.slug}` : p.slug
              if (navigator.share) void navigator.share({ title: p.name, url })
              else {
                void navigator.clipboard.writeText(url)
                toast.success('Enlace copiado')
              }
            }}
          />
          {storeLinks[0]?.url && (
            <Action icon={ExternalLink} label="Ver en tienda" onClick={() => window.open(storeLinks[0]!.url!, '_blank')} />
          )}
          {can('products.write') && (
            <Action icon={Archive} label="Archivar" onClick={() => setConfirm('archive')} />
          )}
          {can('products.delete') && (
            <Action icon={Trash2} label="Eliminar" danger onClick={() => setConfirm('delete')} />
          )}
        </section>

        {/* ---------- Variantes ---------- */}
        <section>
          <h2 className="font-display mb-2.5 text-[16px] font-semibold">Variantes e inventario</h2>
          <div className="overflow-hidden rounded-card border border-line">
            {(p.variants ?? []).map((v) => (
              <div key={v.id} className={`flex items-center justify-between border-b border-line bg-surface px-4 py-3 last:border-0 ${v.is_active ? '' : 'opacity-45'}`}>
                <div>
                  <p className="text-[14px] font-medium">{variantLabel(v.color, v.size)}</p>
                  <p className="font-mono text-[11px] text-muted">{v.sku ?? 'sin SKU'}</p>
                </div>
                <div className="text-right">
                  <p className={`text-[14px] font-semibold ${v.stock - v.reserved <= 0 ? 'text-danger' : v.stock - v.reserved <= 3 ? 'text-warn' : 'text-ok'}`}>
                    {v.stock - v.reserved} disp.
                  </p>
                  {v.reserved > 0 && <p className="text-[11px] text-muted">{v.reserved} reservadas</p>}
                </div>
              </div>
            ))}
            {!(p.variants ?? []).length && (
              <p className="bg-surface px-4 py-5 text-center text-[13px] text-muted">Este producto no tiene variantes.</p>
            )}
          </div>
        </section>

        {/* ---------- Descripción ---------- */}
        {(p.short_description || p.description) && (
          <section>
            <h2 className="font-display mb-2 text-[16px] font-semibold">Descripción</h2>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-muted">
              {p.description || p.short_description}
            </p>
          </section>
        )}

        {/* ---------- Meta + historial ---------- */}
        <section className="space-y-1.5 rounded-card border border-line bg-surface p-4 text-[13px]">
          <Meta k="Última modificación" v={shortDate(p.updated_at)} />
          <Meta k="Creado" v={shortDate(p.created_at)} />
          <Meta k="Slug" v={p.slug} mono />
          <button onClick={() => setHistoryOpen(true)} className="press mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-line py-2.5 text-[13px] text-muted">
            <History size={14} /> Ver historial de cambios
          </button>
        </section>
      </div>

      {/* ---------- Sheets ---------- */}
      <ConfirmSheet
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void act(async () => {
          await backend.deleteProduct(p.id)
          navigate('/productos', { replace: true })
        }, 'Producto eliminado')}
        title="¿Seguro que deseas eliminarlo?"
        message={
          <>
            <b className="text-paper">{p.name}</b> se eliminará de la base central y desaparecerá de
            todas las tiendas. Si solo quieres retirarlo un tiempo, usa <b>Archivar</b> u <b>Ocultar</b>.
          </>
        }
        confirmLabel="Eliminar definitivamente"
        danger
        loading={busy}
      />
      <ConfirmSheet
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void act(() => backend.setProductStatus(p.id, 'archived'), 'Producto archivado')}
        title="¿Archivar este producto?"
        message="Saldrá de las tiendas y de los listados activos, pero conservará su historial y podrás restaurarlo cuando quieras."
        confirmLabel="Sí, archivar"
        loading={busy}
      />
      <AdjustStockSheet open={adjustOpen} onClose={() => setAdjustOpen(false)} product={p} />

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Historial de cambios" tall>
        {movements.data?.items.length ? (
          <ul className="space-y-2.5">
            {movements.data.items.map((m) => (
              <li key={m.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium">{MOVEMENT_LABEL[m.type]}</span>
                  <span className={m.delta > 0 ? 'text-ok' : 'text-danger'}>
                    {m.delta > 0 ? '+' : ''}
                    {m.delta}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted">
                  {m.variant_label} · {m.qty_before} → {m.qty_after} · {shortDate(m.created_at)}
                </p>
                <p className="mt-1 text-[12px] text-muted/80">“{m.reason}”</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-[14px] text-muted">Aún no hay movimientos registrados.</p>
        )}
      </Sheet>
    </div>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: 'warn' | 'danger' }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-3 text-center">
      <p className={`font-display text-lg font-bold ${tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : ''}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-muted">{label}</p>
    </div>
  )
}

function Action({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: typeof Boxes
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`press flex shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3 ${danger ? 'text-danger' : ''}`}
    >
      <Icon size={18} />
      <span className="whitespace-nowrap text-[11px]">{label}</span>
    </button>
  )
}

function Meta({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted">{k}</span>
      <span className={`text-right ${mono ? 'font-mono text-[12px]' : ''}`}>{v}</span>
    </div>
  )
}
