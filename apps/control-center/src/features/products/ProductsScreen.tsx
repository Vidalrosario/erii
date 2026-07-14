import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  Rows3,
  Shirt,
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react'
import type { Product, ProductFilters, ProductStatus } from '@/types/domain'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useCategories, useInvalidate, useProducts, useSettings, useStores } from '@/hooks/queries'
import { money, variantLabel } from '@/lib/format'
import { PRODUCT_STATUS_LABEL, PRODUCT_STATUS_TONE, SIZES } from '@/lib/labels'
import { Badge, Dot } from '@/components/ui/Badge'
import { EmptyState, SegmentedControl } from '@/components/ui/bits'
import { Photo } from '@/components/ui/Photo'
import { Sheet, ConfirmSheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

type View = 'cards' | 'list'

const URL_FILTER_MAP: Record<string, Partial<ProductFilters>> = {
  nuevos: { sort: 'newest' },
  disponibles: { status: 'published' },
  poco: { status: 'low_stock' },
  agotados: { status: 'sold_out' },
  ocultos: { status: 'hidden' },
  populares: { sort: 'best_selling' },
}

const CHIPS: { label: string; patch: Partial<ProductFilters> }[] = [
  { label: 'Todos', patch: { status: 'all' } },
  { label: 'Publicados', patch: { status: 'published' } },
  { label: 'Poco stock', patch: { status: 'low_stock' } },
  { label: 'Agotados', patch: { status: 'sold_out' } },
  { label: 'Borradores', patch: { status: 'draft' } },
  { label: 'Ocultos', patch: { status: 'hidden' } },
]

export function ProductsScreen() {
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<View>('cards')
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filters, setFilters] = useState<ProductFilters>(() => ({
    ...(URL_FILTER_MAP[params.get('filtro') ?? ''] ?? {}),
    ...(params.get('tienda') ? { store_id: params.get('tienda')! } : {}),
  }))
  const { can } = useAuth()

  const query = useProducts({ ...filters, search: search || undefined, pageSize: 60 })
  const settings = useSettings()
  const currency = (settings.data?.currency as string) ?? 'RD$'
  const selectionMode = selected.size > 0

  const toggle = (id: string) => {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const activeFilterCount = useMemo(
    () =>
      [filters.store_id, filters.category_id, filters.size, filters.color, filters.price_min != null, filters.price_max != null, filters.sort && filters.sort !== 'newest'].filter(Boolean).length,
    [filters],
  )
  const activeChip = CHIPS.findIndex((c) => (c.patch.status ?? 'all') === (filters.status ?? 'all'))

  return (
    <div className="bg-glow min-h-dvh">
      <div className="mx-auto max-w-3xl px-5 pt-safe lg:max-w-6xl">
        <header className="flex items-center justify-between pt-5">
          <h1 className="font-display text-[26px] font-bold tracking-tight">Productos</h1>
          {can('products.write') && (
            <Link
              to="/productos/nuevo"
              className="gradient-accent press flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-white shadow-[0_6px_20px_rgba(255,63,134,0.35)]"
            >
              <Plus size={16} /> Agregar
            </Link>
          )}
        </header>

        {/* búsqueda flotante + filtros */}
        <div className="glass sticky top-2 z-30 mt-4 flex items-center gap-2 rounded-full p-1.5">
          <label className="relative flex-1">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nombre, SKU, código o categoría"
              aria-label="Buscar productos"
              className="h-10 w-full rounded-full bg-transparent pl-10 pr-3 text-[15px] text-paper placeholder:text-muted/60 focus:outline-none"
            />
          </label>
          <button
            onClick={() => setFiltersOpen(true)}
            aria-label="Filtros"
            className="press relative flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2"
          >
            <SlidersHorizontal size={16} />
            {activeFilterCount > 0 && (
              <span className="gradient-accent absolute -right-0.5 -top-0.5 flex size-4.5 items-center justify-center rounded-full text-[9px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* chips de estado */}
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          {CHIPS.map((c, i) => (
            <button
              key={c.label}
              onClick={() => setFilters({ ...filters, ...c.patch })}
              className={`press h-9 shrink-0 rounded-full border px-4 text-[13px] font-medium transition-colors
                ${i === activeChip ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface-2/70 text-muted'}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between">
          <SegmentedControl
            value={view}
            onChange={setView}
            options={[
              { value: 'cards', label: <span className="flex items-center gap-1.5"><LayoutGrid size={14} /> Galería</span> },
              { value: 'list', label: <span className="flex items-center gap-1.5"><Rows3 size={14} /> Lista</span> },
            ]}
          />
          <p className="text-[13px] text-muted">{query.data?.total ?? '…'} productos</p>
        </div>

        {/* contenido */}
        {query.isLoading ? (
          <div className={view === 'cards' ? 'mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4' : 'mt-4 space-y-2'}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={view === 'cards' ? 'skeleton aspect-[3/4] !rounded-card' : 'skeleton h-20'} />
            ))}
          </div>
        ) : query.isError ? (
          <EmptyState
            title="No pudimos cargar el catálogo"
            message="Revisa tu conexión. Los datos guardados siguen disponibles y nada se perdió."
            action={<Button onClick={() => void query.refetch()}>Reintentar</Button>}
          />
        ) : !query.data?.items.length ? (
          <div className="relative mt-5 overflow-hidden rounded-card border border-line" style={{ minHeight: 340 }}>
            <Photo src="/demo/editorial/e-empty.jpg" alt="" className="absolute inset-0" />
            <div className="glass-photo absolute inset-x-0 bottom-0 p-6 text-center">
              <h3 className="font-display text-xl font-bold">
                {search || activeFilterCount ? 'Sin resultados' : 'El próximo drop empieza aquí'}
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-[13px] text-muted">
                {search || activeFilterCount
                  ? 'Prueba con otra búsqueda o limpia los filtros.'
                  : 'Agrega tu primer producto y publícalo en tus tiendas sin tocar código.'}
              </p>
              {can('products.write') && !search && !activeFilterCount && (
                <Link to="/productos/nuevo" className="mt-4 inline-block">
                  <Button variant="primary">Agregar producto</Button>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <AnimatePresence mode="popLayout" initial={false}>
            {view === 'cards' ? (
              <motion.div
                key="cards"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 grid grid-cols-2 gap-3 pb-6 sm:grid-cols-3 lg:grid-cols-4"
              >
                {query.data.items.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    currency={currency}
                    index={i}
                    selected={selected.has(p.id)}
                    selectionMode={selectionMode}
                    onToggle={() => toggle(p.id)}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="list"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 space-y-2 pb-6"
              >
                {query.data.items.map((p) => (
                  <ProductRow
                    key={p.id}
                    product={p}
                    currency={currency}
                    selected={selected.has(p.id)}
                    selectionMode={selectionMode}
                    onToggle={() => toggle(p.id)}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        <FiltersSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          filters={filters}
          onApply={(f) => {
            setFilters(f)
            setFiltersOpen(false)
            params.delete('filtro')
            params.delete('tienda')
            setParams(params, { replace: true })
          }}
        />

        <BulkBar selected={selected} clear={() => setSelected(new Set())} />
      </div>
    </div>
  )
}

// ---------- helpers ----------
export function availableStock(p: Product): number {
  return (p.variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock - v.reserved, 0)
}

function statusFor(p: Product): ProductStatus {
  if (p.status === 'published' && availableStock(p) <= 0) return 'sold_out'
  return p.status
}

function SelectDot({ selected }: { selected: boolean }) {
  return (
    <span
      className={`absolute left-2.5 top-2.5 z-10 flex size-6 items-center justify-center rounded-full border-2
        ${selected ? 'gradient-accent border-transparent text-white' : 'border-white/60 bg-black/30'}`}
    >
      {selected && <CheckCircle2 size={14} />}
    </span>
  )
}

/** Tarjeta fotográfica inmersiva: la foto ES la tarjeta */
function ProductCard({
  product: p,
  currency,
  index,
  selected,
  selectionMode,
  onToggle,
}: {
  product: Product
  currency: string
  index: number
  selected: boolean
  selectionMode: boolean
  onToggle: () => void
}) {
  const navigate = useNavigate()
  const stock = availableStock(p)
  const status = statusFor(p)
  const cover = p.media?.[0]
  const stores = useStores()
  const pubs = (p.publications ?? []).filter((x) => x.status === 'published')
  const colors = [...new Set((p.variants ?? []).filter((v) => v.is_active && v.color).map((v) => v.color))]
  const sizes = [...new Set((p.variants ?? []).filter((v) => v.is_active && v.size).map((v) => v.size))]

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.25), duration: 0.35, ease: [0.22, 0.8, 0.36, 1] }}
      onClick={() => (selectionMode ? onToggle() : navigate(`/productos/${p.id}`))}
      onContextMenu={(e) => {
        e.preventDefault()
        onToggle()
      }}
      className="press relative block w-full overflow-hidden rounded-card border border-line text-left"
      style={{ aspectRatio: '3/4' }}
    >
      {selectionMode && <SelectDot selected={selected} />}
      <Photo src={cover?.thumbUrl ?? cover?.url} alt={p.name} className="absolute inset-0" />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent pb-2.5 pt-16" />
      <span className="absolute right-2 top-2">
        <Badge tone={PRODUCT_STATUS_TONE[status]}>{PRODUCT_STATUS_LABEL[status]}</Badge>
      </span>
      <span className="absolute inset-x-0 bottom-0 p-3">
        <span className="block truncate text-[14px] font-semibold leading-tight">{p.name}</span>
        <span className="mt-0.5 flex items-baseline justify-between">
          <span className="text-[13px] font-semibold text-cream">{money(p.price, currency)}</span>
          <span className={`text-[11px] ${stock <= 0 ? 'text-danger' : stock <= 3 ? 'text-warn' : 'text-ok'}`}>
            {stock <= 0 ? 'Agotado' : `${stock} disp.`}
          </span>
        </span>
        <span className="mt-1 flex items-center justify-between text-[10.5px] text-white/60">
          <span className="truncate capitalize">{colors.slice(0, 2).join(' · ') || '—'}</span>
          <span>{sizes.join(' ')}</span>
        </span>
        <span className="mt-1 flex items-center gap-1 text-[10.5px] text-white/60">
          <Dot tone={p.publications?.some((x) => x.sync_state === 'error') ? 'danger' : 'ok'} />
          {pubs.length === 0 ? 'Sin publicar' : pubs.length === (stores.data?.length ?? 2) ? 'Ambas tiendas' : stores.data?.find((s) => s.id === pubs[0]?.store_id)?.name ?? '1 tienda'}
        </span>
      </span>
    </motion.button>
  )
}

function ProductRow({
  product: p,
  currency,
  selected,
  selectionMode,
  onToggle,
}: {
  product: Product
  currency: string
  selected: boolean
  selectionMode: boolean
  onToggle: () => void
}) {
  const navigate = useNavigate()
  const stock = availableStock(p)
  const status = statusFor(p)
  const cover = p.media?.[0]
  return (
    <button
      onClick={() => (selectionMode ? onToggle() : navigate(`/productos/${p.id}`))}
      onContextMenu={(e) => {
        e.preventDefault()
        onToggle()
      }}
      className="glass press relative flex w-full items-center gap-3 rounded-2xl p-2.5 text-left"
    >
      {selectionMode && <SelectDot selected={selected} />}
      <Photo src={cover?.thumbUrl ?? cover?.url} alt="" className="size-14 shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{p.name}</span>
        <span className="mt-0.5 flex items-center gap-2 text-[12px] text-muted">
          {money(p.price, currency)}
          <span className={stock <= 0 ? 'text-danger' : stock <= 3 ? 'text-warn' : 'text-ok'}>
            {stock <= 0 ? 'Agotado' : `${stock} disp.`}
          </span>
        </span>
      </span>
      <Badge tone={PRODUCT_STATUS_TONE[status]}>{PRODUCT_STATUS_LABEL[status]}</Badge>
    </button>
  )
}

// ---------- Filtros ----------
function FiltersSheet({
  open,
  onClose,
  filters,
  onApply,
}: {
  open: boolean
  onClose: () => void
  filters: ProductFilters
  onApply: (f: ProductFilters) => void
}) {
  const [draft, setDraft] = useState<ProductFilters>(filters)
  const stores = useStores()
  const categories = useCategories()

  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) {
    setDraft(filters)
    setWasOpen(true)
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Filtros" tall>
      <div className="space-y-5">
        <label className="block">
          <Label>Tienda</Label>
          <Select
            value={draft.store_id ?? ''}
            onChange={(e) => setDraft({ ...draft, store_id: e.target.value || undefined })}
          >
            <option value="">Todas</option>
            {stores.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <Label>Categoría</Label>
          <Select
            value={draft.category_id ?? ''}
            onChange={(e) => setDraft({ ...draft, category_id: e.target.value || undefined })}
          >
            <option value="">Todas</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <Label>Estado</Label>
          <Select
            value={draft.status ?? 'all'}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as ProductFilters['status'] })}
          >
            <option value="all">Todos</option>
            <option value="published">Publicado</option>
            <option value="draft">Borrador</option>
            <option value="hidden">Oculto</option>
            <option value="sold_out">Agotado</option>
            <option value="archived">Archivado</option>
            <option value="low_stock">Poco inventario</option>
          </Select>
        </label>

        <div>
          <Label>Talla</Label>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <button
                key={s}
                onClick={() => setDraft({ ...draft, size: draft.size === s ? undefined : s })}
                className={`press h-10 min-w-12 rounded-full border px-3 text-[13px] font-medium
                  ${draft.size === s ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface-2 text-muted'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <Label>Precio desde</Label>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={draft.price_min ?? ''}
              onChange={(e) => setDraft({ ...draft, price_min: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>
          <label className="block">
            <Label>Precio hasta</Label>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="10000"
              value={draft.price_max ?? ''}
              onChange={(e) => setDraft({ ...draft, price_max: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>
        </div>

        <label className="block">
          <Label>Ordenar por</Label>
          <Select
            value={draft.sort ?? 'newest'}
            onChange={(e) => setDraft({ ...draft, sort: e.target.value as ProductFilters['sort'] })}
          >
            <option value="newest">Más nuevos</option>
            <option value="best_selling">Más vendidos</option>
            <option value="worst_selling">Menos vendidos</option>
            <option value="price_asc">Precio: menor a mayor</option>
            <option value="price_desc">Precio: mayor a menor</option>
          </Select>
        </label>

        <div className="flex gap-3 pt-1">
          <Button className="flex-1" onClick={() => onApply({})}>
            Limpiar
          </Button>
          <Button variant="primary" className="flex-1" onClick={() => onApply(draft)}>
            Aplicar filtros
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

// ---------- Acciones en lote ----------
function BulkBar({ selected, clear }: { selected: Set<string>; clear: () => void }) {
  const backend = useBackend()
  const invalidate = useInvalidate()
  const toast = useToast()
  const { can } = useAuth()
  const [confirm, setConfirm] = useState<null | { action: string; status?: ProductStatus }>(null)
  const [busy, setBusy] = useState(false)

  if (selected.size === 0) return null
  const ids = [...selected]

  const run = async (status: ProductStatus, label: string) => {
    setBusy(true)
    try {
      await backend.bulkSetStatus(ids, status)
      invalidate.products()
      toast.success('Cambios guardados', `${ids.length} producto${ids.length > 1 ? 's' : ''} → ${label}`)
      clear()
    } catch (e) {
      toast.error('No se pudo aplicar el cambio', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  return (
    <>
      <div className="glass-strong fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] z-40 mx-auto flex max-w-md items-center gap-2 rounded-full px-4 py-2.5 shadow-float">
        <span className="text-[13px] font-medium">{selected.size} seleccionados</span>
        <span className="flex-1" />
        {can('products.write') && (
          <>
            <button onClick={() => void run('published', 'Publicado')} className="press rounded-full bg-ok/15 px-3 py-1.5 text-[12px] font-medium text-ok">
              Publicar
            </button>
            <button onClick={() => void run('hidden', 'Oculto')} className="press rounded-full bg-warn/15 px-3 py-1.5 text-[12px] font-medium text-warn">
              Ocultar
            </button>
            <button
              onClick={() => setConfirm({ action: 'archivar', status: 'archived' })}
              className="press rounded-full bg-paper/10 px-3 py-1.5 text-[12px] font-medium"
            >
              Archivar
            </button>
          </>
        )}
        <button onClick={clear} aria-label="Cancelar selección" className="press text-muted">
          <X size={18} />
        </button>
      </div>

      <ConfirmSheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm?.status && void run(confirm.status, 'Archivado')}
        title={`¿Seguro que deseas ${confirm?.action}?`}
        message={`Se van a ${confirm?.action} ${selected.size} producto${selected.size > 1 ? 's' : ''}. Podrás revertirlo desde el detalle de cada producto.`}
        confirmLabel={`Sí, ${confirm?.action}`}
        loading={busy}
      />
    </>
  )
}

export { variantLabel, Shirt }
