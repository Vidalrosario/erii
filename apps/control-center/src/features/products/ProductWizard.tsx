import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  ImagePlus,
  Trash2,
  RotateCw,
  Star,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Plus,
  Monitor,
  Smartphone,
  CheckCircle2,
  Shirt,
} from 'lucide-react'
import { useAuth, useBackend } from '@/app/AuthContext'
import { useCategories, useCollections, useInvalidate, useProduct, useSettings, useStores } from '@/hooks/queries'
import { generateSku, humanBytes, money, slugify } from '@/lib/format'
import { SIZES } from '@/lib/labels'
import { processImage } from '@/lib/image'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select, Switch, Textarea, FieldError } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { Sheet } from '@/components/ui/Sheet'
import {
  EMPTY_DRAFT,
  buildRows,
  clearDraft,
  loadDraft,
  saveDraft,
  type WizardDraft,
  type WizardPhoto,
} from './wizardState'

const STEPS = ['Fotos', 'Información', 'Variantes', 'Publicación', 'Vista previa'] as const

export function ProductWizard() {
  const { id: editId } = useParams()
  const navigate = useNavigate()
  const backend = useBackend()
  const toast = useToast()
  const invalidate = useInvalidate()
  const { can } = useAuth()
  const stores = useStores()
  const categories = useCategories()
  const collections = useCollections()
  const settings = useSettings()
  const editing = useProduct(editId)
  const currency = (settings.data?.currency as string) ?? 'RD$'

  const [draft, setDraft] = useState<WizardDraft>(() => loadDraft(editId) ?? EMPTY_DRAFT)
  const [photos, setPhotos] = useState<WizardPhoto[]>([])
  const [coverId, setCoverId] = useState<string | null>(null)
  const [saving, setSaving] = useState<null | string>(null)
  const [published, setPublished] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const loadedRemote = useRef(false)
  const finished = useRef(false) // evita que el autosave reviva un borrador ya publicado

  const set = useCallback(<K extends keyof WizardDraft>(key: K, value: WizardDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
  }, [])

  // ---------- precargar producto en modo edición ----------
  useEffect(() => {
    const p = editing.data
    if (!p || loadedRemote.current) return
    loadedRemote.current = true
    const colors = [...new Set((p.variants ?? []).map((v) => v.color).filter(Boolean))]
    const sizes = [...new Set((p.variants ?? []).map((v) => v.size).filter(Boolean))]
    setDraft((d) => ({
      ...d,
      name: p.name,
      slug: p.slug,
      slugTouched: true,
      shortDescription: p.short_description ?? '',
      description: p.description ?? '',
      categoryId: p.category_id ?? '',
      collectionId: p.collection_id ?? '',
      tags: p.tags.join(', '),
      mainColor: p.main_color ?? '',
      cost: p.cost != null ? String(p.cost) : '',
      price: String(p.price),
      compareAtPrice: p.compare_at_price != null ? String(p.compare_at_price) : '',
      isFeatured: p.is_featured,
      isNew: p.is_new,
      colors,
      sizes,
      rows: (p.variants ?? []).map((v) => ({
        color: v.color,
        size: v.size,
        sku: v.sku ?? '',
        barcode: v.barcode ?? '',
        stock: v.stock,
        active: v.is_active,
        remoteId: v.id,
      })),
      pubs: (stores.data ?? []).map((s) => {
        const pub = (p.publications ?? []).find((x) => x.store_id === s.id)
        return { store_id: s.id, enabled: pub?.status === 'published', status: pub?.status ?? 'published' }
      }),
      allowBackorder: p.allow_backorder,
      showStockPublic: p.show_stock_public,
      publishMode: p.status === 'draft' ? 'draft' : 'now',
    }))
    setPhotos(
      (p.media ?? []).map((m) => ({
        id: m.id,
        remoteId: m.id,
        file: new Blob(),
        previewUrl: m.thumbUrl ?? m.url ?? '',
        rotation: 0,
        warning: null,
        sizeLabel: humanBytes(m.size_bytes),
      })),
    )
    setCoverId((p.media ?? []).find((m) => m.is_cover)?.id ?? (p.media ?? [])[0]?.id ?? null)
  }, [editing.data, stores.data])

  // ---------- inicializar publicaciones con las tiendas ----------
  useEffect(() => {
    if (!stores.data?.length || draft.pubs.length || editId) return
    set('pubs', stores.data.map((s) => ({ store_id: s.id, enabled: true, status: 'published' as const })))
  }, [stores.data, draft.pubs.length, set, editId])

  // ---------- autosave ----------
  useEffect(() => {
    if (finished.current) return
    const t = setTimeout(() => {
      if (!finished.current) saveDraft(draft, editId)
    }, 400)
    return () => clearTimeout(t)
  }, [draft, editId])

  // ---------- fotos ----------
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    for (const file of Array.from(files)) {
      try {
        const processed = await processImage(file)
        const id = crypto.randomUUID()
        setPhotos((ps) => [
          ...ps,
          {
            id,
            file: processed.full,
            previewUrl: URL.createObjectURL(processed.full),
            rotation: 0,
            warning: processed.warning,
            sizeLabel: `${humanBytes(processed.full.size)} · ${processed.width}×${processed.height}`,
          },
        ])
        setCoverId((c) => c ?? id)
      } catch (e) {
        toast.error('No se pudo procesar la imagen', e instanceof Error ? e.message : undefined)
      }
    }
  }

  const movePhoto = (id: string, dir: -1 | 1) => {
    setPhotos((ps) => {
      const i = ps.findIndex((p) => p.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= ps.length) return ps
      const next = [...ps]
      const a = next[i]!
      next[i] = next[j]!
      next[j] = a
      return next
    })
  }

  const rotatePhoto = (id: string) => {
    setPhotos((ps) =>
      ps.map((p) => (p.id === id ? { ...p, rotation: ((p.rotation + 90) % 360) as WizardPhoto['rotation'] } : p)),
    )
  }

  const removePhoto = async (photo: WizardPhoto) => {
    if (photo.remoteId) {
      try {
        await backend.deleteMedia(photo.remoteId)
      } catch (e) {
        toast.error('No se pudo eliminar la foto', e instanceof Error ? e.message : undefined)
        return
      }
    }
    setPhotos((ps) => ps.filter((p) => p.id !== photo.id))
    setCoverId((c) => (c === photo.id ? null : c))
  }

  // ---------- variantes ----------
  const regenRows = (colors: string[], sizes: string[]) => {
    set('rows', buildRows(colors, sizes, draft.rows, (c, s) => generateSku(draft.name || 'PROD', c, s)))
  }

  // ---------- validación por paso ----------
  const validateStep = (step: number): boolean => {
    const e: Record<string, string> = {}
    if (step === 1) {
      if (!draft.name.trim()) e.name = 'El nombre es obligatorio'
      if (!draft.price || Number(draft.price) <= 0) e.price = 'Escribe un precio válido'
      if (!draft.slug.trim()) e.slug = 'El slug es obligatorio'
    }
    if (step === 2 && !draft.rows.length) {
      e.rows = 'Agrega al menos una combinación (o continúa sin variantes con talla única)'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const goNext = () => {
    if (!validateStep(draft.step)) return
    set('step', Math.min(draft.step + 1, STEPS.length - 1))
  }

  // ---------- guardar ----------
  const save = async (mode: 'draft' | 'now' | 'scheduled') => {
    if (!validateStep(1)) {
      set('step', 1)
      return
    }
    setSaving(mode === 'draft' ? 'Guardando borrador…' : 'Publicando…')
    try {
      const status = mode === 'draft' ? 'draft' : 'published'
      const input = {
        name: draft.name.trim(),
        slug: draft.slug.trim(),
        short_description: draft.shortDescription.trim() || undefined,
        description: draft.description.trim() || undefined,
        category_id: draft.categoryId || null,
        collection_id: draft.collectionId || null,
        tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean),
        main_color: draft.mainColor || draft.colors[0] || undefined,
        cost: draft.cost ? Number(draft.cost) : null,
        price: Number(draft.price),
        compare_at_price: draft.compareAtPrice ? Number(draft.compareAtPrice) : null,
        status: status as 'draft' | 'published',
        is_featured: draft.isFeatured,
        is_new: draft.isNew,
        allow_backorder: draft.allowBackorder,
        show_stock_public: draft.showStockPublic,
      }
      const variants = (draft.rows.length ? draft.rows : buildRows([], [], [], () => generateSku(draft.name, '', 'U'))).map((r) => ({
        id: r.remoteId,
        color: r.color,
        size: r.size,
        sku: r.sku,
        barcode: r.barcode || undefined,
        stock: r.stock,
        is_active: r.active,
      }))
      const pubs = draft.pubs
        .filter((p) => p.enabled || editId)
        .map((p) => ({
          store_id: p.store_id,
          status: (mode === 'scheduled' && p.enabled
            ? 'scheduled'
            : p.enabled
              ? 'published'
              : 'hidden') as 'published' | 'hidden' | 'scheduled',
          is_featured: draft.isFeatured,
          show_in_new: draft.showInNew,
          scheduled_for: mode === 'scheduled' && draft.scheduledFor ? new Date(draft.scheduledFor).toISOString() : null,
        }))

      let productId = editId
      if (editId) {
        await backend.updateProduct(editId, input)
        await backend.upsertVariants(editId, variants)
        await backend.upsertPublications(editId, pubs)
      } else {
        productId = await backend.createProduct(input, variants, pubs)
      }

      // subir fotos nuevas
      const newPhotos = photos.filter((p) => !p.remoteId)
      for (let i = 0; i < newPhotos.length; i++) {
        const ph = newPhotos[i]!
        setSaving(`Subiendo foto ${i + 1} de ${newPhotos.length}…`)
        const blob = await applyRotation(ph)
        const thumb = await makeThumb(blob)
        await backend.uploadMedia(
          productId!,
          {
            full: blob,
            thumb,
            width: 0,
            height: 0,
            originalBytes: blob.size,
            warning: null,
          },
          { isCover: coverId === ph.id, sortOrder: photos.indexOf(ph) },
        )
      }
      // reordenar/portada de fotos existentes
      const remote = photos.filter((p) => p.remoteId)
      if (editId && remote.length) {
        await backend.reorderMedia(
          editId,
          remote.map((p) => p.remoteId!),
          photos.find((p) => p.id === coverId)?.remoteId ?? remote[0]!.remoteId!,
        )
      }

      finished.current = true
      clearDraft(editId)
      invalidate.products()
      setPublished(true)
      setTimeout(() => navigate(`/productos/${productId}`, { replace: true }), 1100)
    } catch (e) {
      toast.error(
        editId ? 'No se pudo guardar el producto' : 'No se pudo crear el producto',
        e instanceof Error ? `${e.message}. Tu borrador sigue guardado en este dispositivo.` : undefined,
      )
      setSaving(null)
    }
  }

  if (!can('products.write')) {
    return (
      <div className="px-6 py-20 text-center text-muted">
        <p>Tu rol no permite crear ni editar productos.</p>
      </div>
    )
  }

  const step = draft.step

  return (
    <div className="mx-auto max-w-2xl px-5 pt-safe">
      {/* encabezado del asistente */}
      <header className="flex items-center gap-3 pt-5">
        <button
          onClick={() => (step > 0 ? set('step', step - 1) : navigate(-1))}
          aria-label="Volver"
          className="glass press flex size-11 items-center justify-center rounded-full"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-xl font-bold">
            {editId ? 'Editar producto' : 'Agregar producto'}
          </h1>
          <p className="text-[12px] text-muted">
            Paso {step + 1} de {STEPS.length} — {STEPS[step]}
            {draft.savedAt && <span className="ml-1.5 text-muted/60">· guardado automático ✓</span>}
          </p>
        </div>
        <button onClick={() => navigate(-1)} className="text-[13px] text-muted">
          Cancelar
        </button>
      </header>

      {/* barra de progreso */}
      <div className="mt-4 flex gap-1.5">
        {STEPS.map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'gradient-accent' : 'bg-surface-2'}`} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22, ease: [0.22, 0.8, 0.36, 1] }}
          className="mt-6 pb-8"
        >
          {step === 0 && (
            <StepPhotos
              photos={photos}
              coverId={coverId}
              onAdd={addFiles}
              onMove={movePhoto}
              onRotate={rotatePhoto}
              onRemove={(p) => void removePhoto(p)}
              onCover={setCoverId}
            />
          )}
          {step === 1 && (
            <StepInfo
              draft={draft}
              set={set}
              errors={errors}
              categories={categories.data ?? []}
              collections={collections.data ?? []}
              onCreateCategory={async (name) => {
                const c = await backend.createCategory(name)
                invalidate.all()
                set('categoryId', c.id)
              }}
              currency={currency}
            />
          )}
          {step === 2 && <StepVariants draft={draft} set={set} regen={regenRows} errors={errors} />}
          {step === 3 && <StepPublish draft={draft} set={set} storeList={stores.data ?? []} />}
          {step === 4 && (
            <StepPreview draft={draft} photos={photos} coverId={coverId} currency={currency} storeList={stores.data ?? []} />
          )}
        </motion.div>
      </AnimatePresence>

      {/* acciones */}
      <div className="glass-strong fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] z-30 mx-auto flex max-w-md items-center gap-2.5 rounded-full p-2 shadow-float lg:bottom-6">
        {step < STEPS.length - 1 ? (
          <>
            <Button variant="ghost" className="flex-1" onClick={() => void save('draft')} disabled={!!saving}>
              Guardar borrador
            </Button>
            <Button variant="primary" className="flex-[1.4]" onClick={goNext}>
              Continuar <ChevronRight size={16} />
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" className="flex-1" onClick={() => void save('draft')} disabled={!!saving}>
              Borrador
            </Button>
            {draft.publishMode === 'scheduled' ? (
              <Button variant="primary" className="flex-[1.6]" loading={!!saving} onClick={() => void save('scheduled')}>
                Programar
              </Button>
            ) : (
              <Button variant="primary" className="flex-[1.6]" loading={!!saving} onClick={() => void save('now')}>
                {editId ? 'Guardar cambios' : 'Publicar ahora'}
              </Button>
            )}
          </>
        )}
      </div>

      {/* estado de guardado */}
      <Sheet open={!!saving && !published} onClose={() => {}} title="">
        <div className="flex flex-col items-center gap-4 py-6">
          <span className="size-10 animate-spin rounded-full border-[3px] border-paper/15 border-t-accent" />
          <p className="text-[15px] text-muted">{saving}</p>
        </div>
      </Sheet>

      {/* confirmación animada */}
      <AnimatePresence>
        {published && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-ink/90 backdrop-blur-md"
          >
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14, stiffness: 260 }}
              className="gradient-accent flex size-20 items-center justify-center rounded-full text-white"
            >
              <CheckCircle2 size={40} />
            </motion.span>
            <p className="font-display text-xl font-bold">
              {draft.publishMode === 'draft' ? 'Borrador guardado' : 'Cambios guardados'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ============ PASO 1: FOTOS ============
function StepPhotos({
  photos,
  coverId,
  onAdd,
  onMove,
  onRotate,
  onRemove,
  onCover,
}: {
  photos: WizardPhoto[]
  coverId: string | null
  onAdd: (files: FileList | null) => Promise<void>
  onMove: (id: string, dir: -1 | 1) => void
  onRotate: (id: string) => void
  onRemove: (p: WizardPhoto) => void
  onCover: (id: string) => void
}) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const cover = photos.find((p) => p.id === coverId) ?? photos[0]

  return (
    <div className="space-y-4">
      {/* vista previa grande de la portada */}
      {cover && (
        <div className="relative mx-auto max-w-[280px] overflow-hidden rounded-card border border-line shadow-float" style={{ aspectRatio: '3/4' }}>
          <img
            src={cover.previewUrl}
            alt="Portada del producto"
            style={{ transform: `rotate(${cover.rotation}deg)` }}
            className="absolute inset-0 h-full w-full object-cover transition-transform"
          />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pb-3 pt-12" />
          <span className="gradient-accent absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white">
            PORTADA
          </span>
        </div>
      )}

      <p className="text-[14px] leading-relaxed text-muted">
        Usa fotos claras y verticales: son las protagonistas de la tienda. Se comprimen
        automáticamente antes de subir para no gastar tus datos.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => cameraRef.current?.click()}
          className="press flex h-28 flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-surface"
        >
          <Camera size={22} className="text-accent" />
          <span className="text-[13px] font-medium">Tomar foto</span>
        </button>
        <button
          onClick={() => galleryRef.current?.click()}
          className="press flex h-28 flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-surface"
        >
          <ImagePlus size={22} className="text-accent" />
          <span className="text-[13px] font-medium">Elegir de Fotos</span>
        </button>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => void onAdd(e.target.files)}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => void onAdd(e.target.files)}
      />

      {photos.length > 0 && (
        <ul className="space-y-2.5">
          {photos.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5">
              <img
                src={p.previewUrl}
                alt=""
                style={{ transform: `rotate(${p.rotation}deg)` }}
                className="size-16 shrink-0 rounded-xl object-cover transition-transform"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {coverId === p.id && (
                    <span className="gradient-accent rounded-full px-2 py-0.5 text-[10px] font-bold text-white">
                      PORTADA
                    </span>
                  )}
                  <span className="truncate text-[12px] text-muted">{p.sizeLabel}</span>
                </div>
                {p.warning && <p className="mt-1 text-[12px] text-warn">{p.warning}</p>}
                <div className="mt-1.5 flex items-center gap-1">
                  <IconBtn label="Subir" onClick={() => onMove(p.id, -1)} disabled={i === 0}>
                    <ArrowUp size={15} />
                  </IconBtn>
                  <IconBtn label="Bajar" onClick={() => onMove(p.id, 1)} disabled={i === photos.length - 1}>
                    <ArrowDown size={15} />
                  </IconBtn>
                  <IconBtn label="Rotar" onClick={() => onRotate(p.id)} disabled={!!p.remoteId}>
                    <RotateCw size={15} />
                  </IconBtn>
                  <IconBtn label="Elegir portada" onClick={() => onCover(p.id)}>
                    <Star size={15} className={coverId === p.id ? 'text-warn' : ''} />
                  </IconBtn>
                  <IconBtn label="Eliminar" onClick={() => onRemove(p)} danger>
                    <Trash2 size={15} />
                  </IconBtn>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {photos.length === 0 && (
        <p className="text-center text-[13px] text-muted/70">
          Puedes continuar sin fotos y agregarlas después, pero el producto lucirá mejor con ellas.
        </p>
      )}
    </div>
  )
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`press flex size-9 items-center justify-center rounded-full border border-line
        ${danger ? 'text-danger' : 'text-muted'} disabled:opacity-30`}
    >
      {children}
    </button>
  )
}

// ============ PASO 2: INFORMACIÓN ============
function StepInfo({
  draft,
  set,
  errors,
  categories,
  collections,
  onCreateCategory,
  currency,
}: {
  draft: WizardDraft
  set: <K extends keyof WizardDraft>(k: K, v: WizardDraft[K]) => void
  errors: Record<string, string>
  categories: { id: string; name: string }[]
  collections: { id: string; name: string }[]
  onCreateCategory: (name: string) => Promise<void>
  currency: string
}) {
  const [newCat, setNewCat] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <label className="block">
        <Label>Nombre del producto</Label>
        <Input
          value={draft.name}
          placeholder="p. ej. Midnight Oversized Tee"
          onChange={(e) => {
            set('name', e.target.value)
            if (!draft.slugTouched) set('slug', slugify(e.target.value))
          }}
        />
        <FieldError>{errors.name}</FieldError>
      </label>

      <label className="block">
        <Label hint="dirección en la tienda">Slug</Label>
        <Input
          value={draft.slug}
          onChange={(e) => {
            set('slugTouched', true)
            set('slug', slugify(e.target.value))
          }}
        />
        <FieldError>{errors.slug}</FieldError>
      </label>

      <label className="block">
        <Label hint={`${draft.shortDescription.length}/160`}>Descripción corta</Label>
        <Input
          value={draft.shortDescription}
          maxLength={160}
          placeholder="Lo esencial en una línea"
          onChange={(e) => set('shortDescription', e.target.value)}
        />
      </label>

      <label className="block">
        <Label>Descripción completa</Label>
        <Textarea
          value={draft.description}
          placeholder="Materiales, corte, historia del diseño…"
          onChange={(e) => set('description', e.target.value)}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <Label>Categoría</Label>
          <Select
            value={draft.categoryId}
            onChange={(e) => {
              if (e.target.value === '__new__') setNewCat('')
              else set('categoryId', e.target.value)
            }}
          >
            <option value="">Sin categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="__new__">+ Nueva categoría…</option>
          </Select>
        </label>
        <label className="block">
          <Label>Colección</Label>
          <Select value={draft.collectionId} onChange={(e) => set('collectionId', e.target.value)}>
            <option value="">Sin colección</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <label className="block">
        <Label hint="separadas por coma">Etiquetas</Label>
        <Input
          value={draft.tags}
          placeholder="vintage, negro, drop 3"
          onChange={(e) => set('tags', e.target.value)}
        />
      </label>

      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <Label>Costo</Label>
          <Input type="number" inputMode="decimal" placeholder="0" value={draft.cost} onChange={(e) => set('cost', e.target.value)} />
        </label>
        <label className="block">
          <Label>Precio ({currency})</Label>
          <Input type="number" inputMode="decimal" placeholder="2450" value={draft.price} onChange={(e) => set('price', e.target.value)} />
        </label>
        <label className="block">
          <Label hint="opcional">Antes</Label>
          <Input type="number" inputMode="decimal" placeholder="2950" value={draft.compareAtPrice} onChange={(e) => set('compareAtPrice', e.target.value)} />
        </label>
      </div>
      <FieldError>{errors.price}</FieldError>

      <div className="rounded-card border border-line bg-surface px-4 py-1">
        <Switch checked={draft.isFeatured} onChange={(v) => set('isFeatured', v)} label="Producto destacado" description="Aparece en la sección principal de la tienda" />
        <Switch checked={draft.isNew} onChange={(v) => set('isNew', v)} label="Producto nuevo" description="Se muestra con la etiqueta de novedad" />
      </div>

      {/* mini-sheet nueva categoría */}
      <Sheet open={newCat !== null} onClose={() => setNewCat(null)} title="Nueva categoría">
        <div className="space-y-4">
          <Input autoFocus placeholder="Nombre de la categoría" value={newCat ?? ''} onChange={(e) => setNewCat(e.target.value)} />
          <Button
            variant="primary"
            className="w-full"
            disabled={!newCat?.trim()}
            onClick={async () => {
              await onCreateCategory(newCat!.trim())
              setNewCat(null)
            }}
          >
            Crear categoría
          </Button>
        </div>
      </Sheet>
    </div>
  )
}

// ============ PASO 3: VARIANTES ============
function StepVariants({
  draft,
  set,
  regen,
  errors,
}: {
  draft: WizardDraft
  set: <K extends keyof WizardDraft>(k: K, v: WizardDraft[K]) => void
  regen: (colors: string[], sizes: string[]) => void
  errors: Record<string, string>
}) {
  const [colorInput, setColorInput] = useState('')

  // Muestrario visual de colores comunes de la marca
  const SWATCHES: [string, string][] = [
    ['negro', '#141414'],
    ['blanco', '#f2f0ea'],
    ['crema', '#eae2d5'],
    ['gris', '#8a8a90'],
    ['azul', '#2a4a8f'],
    ['verde', '#2f5d43'],
    ['vino', '#5d2333'],
    ['rosado', '#e56b9d'],
    ['violeta', '#7a4fd1'],
    ['arena', '#c9b28c'],
  ]

  const toggleColor = (c: string) => {
    const colors = draft.colors.includes(c) ? draft.colors.filter((x) => x !== c) : [...draft.colors, c]
    set('colors', colors)
    regen(colors, draft.sizes)
  }

  const addColor = () => {
    const c = colorInput.trim().toLowerCase()
    if (!c || draft.colors.includes(c)) return
    const colors = [...draft.colors, c]
    set('colors', colors)
    setColorInput('')
    regen(colors, draft.sizes)
  }

  const toggleSize = (s: string) => {
    const sizes = draft.sizes.includes(s) ? draft.sizes.filter((x) => x !== s) : [...draft.sizes, s]
    set('sizes', sizes)
    regen(draft.colors, sizes)
  }

  const updateRow = (i: number, patch: Partial<WizardDraft['rows'][number]>) => {
    const rows = draft.rows.map((r, j) => (j === i ? { ...r, ...patch } : r))
    set('rows', rows)
  }

  return (
    <div className="space-y-5">
      <div>
        <Label>Colores</Label>
        {/* selector visual */}
        <div className="mb-2.5 flex flex-wrap gap-2.5">
          {SWATCHES.map(([name, hex]) => {
            const active = draft.colors.includes(name)
            return (
              <button
                key={name}
                onClick={() => toggleColor(name)}
                aria-label={`Color ${name}`}
                aria-pressed={active}
                className="press flex flex-col items-center gap-1"
              >
                <span
                  className="block size-11 rounded-full border-2 transition-all"
                  style={{
                    background: hex,
                    borderColor: active ? 'transparent' : 'rgba(248,247,244,0.15)',
                    boxShadow: active ? '0 0 0 2.5px #080808, 0 0 0 5px #FF3F86' : 'none',
                  }}
                />
                <span className={`text-[10px] capitalize ${active ? 'text-paper' : 'text-muted'}`}>{name}</span>
              </button>
            )
          })}
        </div>
        <div className="flex gap-2">
          <Input
            value={colorInput}
            placeholder="Otro color…"
            onChange={(e) => setColorInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addColor())}
          />
          <Button variant="surface" size="icon" onClick={addColor} aria-label="Agregar color">
            <Plus size={18} />
          </Button>
        </div>
        {draft.colors.filter((c) => !SWATCHES.some(([n]) => n === c)).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {draft.colors
              .filter((c) => !SWATCHES.some(([n]) => n === c))
              .map((c) => (
                <button
                  key={c}
                  onClick={() => toggleColor(c)}
                  className="press flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[13px] capitalize"
                >
                  {c} <span className="text-muted">×</span>
                </button>
              ))}
          </div>
        )}
      </div>

      <div>
        <Label>Tallas disponibles</Label>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button
              key={s}
              onClick={() => toggleSize(s)}
              className={`press h-11 min-w-13 rounded-full border px-3.5 text-[14px] font-medium
                ${draft.sizes.includes(s) ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface text-muted'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {draft.rows.length > 0 && (
        <div>
          <Label hint="stock y SKU por combinación">Combinaciones</Label>
          <div className="space-y-2">
            {draft.rows.map((r, i) => (
              <div
                key={`${r.color}|${r.size}`}
                className={`glass rounded-2xl p-3 ${r.active ? '' : 'opacity-45'}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[14px] font-medium capitalize">
                    {r.color || 'Único'} {r.size && `/ ${r.size}`}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className={`text-[12px] ${r.stock === 0 ? 'text-danger' : r.stock <= 3 ? 'text-warn' : 'text-ok'}`}>
                      {r.stock === 0 ? 'Agotado' : `${r.stock} u.`}
                    </span>
                    <button
                      onClick={() => updateRow(i, { active: !r.active })}
                      className={`press rounded-full px-2.5 py-1 text-[11px] font-medium ${r.active ? 'bg-ok/12 text-ok' : 'bg-paper/8 text-muted'}`}
                    >
                      {r.active ? 'Activa' : 'Inactiva'}
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-[88px_1fr] gap-2">
                  <Input
                    aria-label="Stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={r.stock}
                    onChange={(e) => updateRow(i, { stock: Math.max(0, Number(e.target.value)) })}
                    className="h-10 text-center"
                  />
                  <Input
                    aria-label="SKU"
                    value={r.sku}
                    onChange={(e) => updateRow(i, { sku: e.target.value.toUpperCase() })}
                    className="h-10 font-mono text-[13px]"
                  />
                </div>
                <Input
                  aria-label="Código de barra (opcional)"
                  placeholder="Código de barra (opcional)"
                  value={r.barcode}
                  onChange={(e) => updateRow(i, { barcode: e.target.value })}
                  className="mt-2 h-10 text-[13px]"
                />
              </div>
            ))}
          </div>
        </div>
      )}
      <FieldError>{errors.rows}</FieldError>
      {!draft.rows.length && (
        <p className="rounded-2xl border border-line bg-surface p-4 text-[13px] leading-relaxed text-muted">
          Sin colores ni tallas se creará una variante única. Agrega colores y tallas para manejar
          el stock de cada combinación, p. ej. <b className="text-paper">Negro / M / 4 unidades</b>.
        </p>
      )}
    </div>
  )
}

// ============ PASO 4: PUBLICACIÓN ============
function StepPublish({
  draft,
  set,
  storeList,
}: {
  draft: WizardDraft
  set: <K extends keyof WizardDraft>(k: K, v: WizardDraft[K]) => void
  storeList: { id: string; name: string }[]
}) {
  const togglePub = (storeId: string, enabled: boolean) => {
    set('pubs', draft.pubs.map((p) => (p.store_id === storeId ? { ...p, enabled } : p)))
  }
  const enabledCount = draft.pubs.filter((p) => p.enabled).length

  return (
    <div className="space-y-5">
      <div className="rounded-card border border-line bg-surface px-4 py-1">
        {storeList.map((s) => {
          const pub = draft.pubs.find((p) => p.store_id === s.id)
          return (
            <Switch
              key={s.id}
              checked={pub?.enabled ?? false}
              onChange={(v) => togglePub(s.id, v)}
              label={`Publicar en ${s.name}`}
              description={pub?.enabled ? 'Visible para tus clientes' : 'No aparecerá en esta tienda'}
            />
          )
        })}
      </div>
      <p className="px-1 text-[13px] text-muted">
        {enabledCount === 0
          ? 'Sin tiendas seleccionadas: quedará como borrador interno.'
          : enabledCount === storeList.length
            ? 'Se publicará en ambas tiendas con el mismo inventario.'
            : 'Se publicará solo en la tienda seleccionada.'}
      </p>

      <div className="rounded-card border border-line bg-surface px-4 py-1">
        <Switch checked={draft.showInNew} onChange={(v) => set('showInNew', v)} label="Mostrar en novedades" />
        <Switch checked={draft.isFeatured} onChange={(v) => set('isFeatured', v)} label="Mostrar como destacado" />
        <Switch
          checked={draft.allowBackorder}
          onChange={(v) => set('allowBackorder', v)}
          label="Permitir pedidos sin existencia"
          description="Los clientes podrán pedir aunque el stock llegue a 0"
        />
        <Switch
          checked={draft.showStockPublic}
          onChange={(v) => set('showStockPublic', v)}
          label="Mostrar cantidad disponible al público"
        />
      </div>

      <div>
        <Label>¿Cuándo se publica?</Label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['now', 'Ahora'],
              ['scheduled', 'Programar'],
              ['draft', 'Borrador'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => set('publishMode', mode)}
              className={`press h-11 rounded-full border text-[13px] font-medium
                ${draft.publishMode === mode ? 'gradient-accent border-transparent text-white' : 'border-line bg-surface text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {draft.publishMode === 'scheduled' && (
          <Input
            type="datetime-local"
            className="mt-3"
            value={draft.scheduledFor}
            onChange={(e) => set('scheduledFor', e.target.value)}
          />
        )}
      </div>
    </div>
  )
}

// ============ PASO 5: VISTA PREVIA ============
function StepPreview({
  draft,
  photos,
  coverId,
  currency,
  storeList,
}: {
  draft: WizardDraft
  photos: WizardPhoto[]
  coverId: string | null
  currency: string
  storeList: { id: string; name: string; code?: string }[]
}) {
  const [device, setDevice] = useState<'movil' | 'escritorio'>('movil')
  const [storeIdx, setStoreIdx] = useState(0)
  const cover = photos.find((p) => p.id === coverId) ?? photos[0]
  const store = storeList[storeIdx]
  const enabledStores = storeList.filter((s) => draft.pubs.find((p) => p.store_id === s.id)?.enabled)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex rounded-full border border-line bg-surface p-1">
          {storeList.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setStoreIdx(i)}
              className={`press h-9 rounded-full px-3.5 text-[12px] font-medium ${i === storeIdx ? 'bg-surface-2 text-paper' : 'text-muted'}`}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="flex rounded-full border border-line bg-surface p-1">
          <button
            aria-label="Vista móvil"
            onClick={() => setDevice('movil')}
            className={`press flex size-9 items-center justify-center rounded-full ${device === 'movil' ? 'bg-surface-2' : 'text-muted'}`}
          >
            <Smartphone size={15} />
          </button>
          <button
            aria-label="Vista escritorio"
            onClick={() => setDevice('escritorio')}
            className={`press flex size-9 items-center justify-center rounded-full ${device === 'escritorio' ? 'bg-surface-2' : 'text-muted'}`}
          >
            <Monitor size={15} />
          </button>
        </div>
      </div>

      {!enabledStores.find((s) => s.id === store?.id) && (
        <p className="rounded-2xl bg-warn/10 px-4 py-2.5 text-[13px] text-warn">
          Este producto no se publicará en {store?.name}. Actívalo en el paso anterior si quieres verlo aquí.
        </p>
      )}

      {/* Tarjeta como se vería en la tienda */}
      <div className={`mx-auto ${device === 'movil' ? 'max-w-56' : 'max-w-md'}`}>
        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            borderColor: store?.code === 'blue-diamond' ? '#005BFF44' : 'var(--color-line)',
            background: store?.code === 'blue-diamond' ? '#ffffff' : 'var(--color-surface)',
          }}
        >
          <div className="relative aspect-[3/4]">
            {cover ? (
              <img src={cover.previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ transform: `rotate(${cover.rotation}deg)` }} />
            ) : (
              <div className={`absolute inset-0 flex items-center justify-center ${store?.code === 'blue-diamond' ? 'bg-neutral-100' : 'bg-ink-2'}`}>
                <Shirt size={40} className="opacity-20" />
              </div>
            )}
            {draft.isNew && draft.showInNew && (
              <span
                className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ background: store?.code === 'blue-diamond' ? '#005BFF' : 'linear-gradient(135deg,#FF6A3D,#FF3D77)' }}
              >
                NUEVO
              </span>
            )}
          </div>
          <div className={`p-3 ${store?.code === 'blue-diamond' ? 'text-neutral-900' : ''}`}>
            <p className="truncate text-[14px] font-semibold">{draft.name || 'Nombre del producto'}</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[14px] font-bold">{money(Number(draft.price) || 0, currency)}</span>
              {draft.compareAtPrice && (
                <span className={`text-[12px] line-through ${store?.code === 'blue-diamond' ? 'text-neutral-400' : 'text-muted'}`}>
                  {money(Number(draft.compareAtPrice), currency)}
                </span>
              )}
            </div>
            <p className={`mt-1 line-clamp-2 text-[12px] ${store?.code === 'blue-diamond' ? 'text-neutral-500' : 'text-muted'}`}>
              {draft.shortDescription || 'Descripción corta del producto'}
            </p>
            <div className="mt-1.5 flex gap-1">
              {draft.sizes.map((s) => (
                <span
                  key={s}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${store?.code === 'blue-diamond' ? 'bg-neutral-100 text-neutral-600' : 'bg-paper/8 text-muted'}`}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* resumen */}
      <div className="space-y-1.5 rounded-card border border-line bg-surface p-4 text-[13px]">
        <SummaryRow k="Variantes" v={`${draft.rows.filter((r) => r.active).length || 1} activas`} />
        <SummaryRow k="Stock total" v={`${draft.rows.reduce((n, r) => n + (r.active ? r.stock : 0), 0)} unidades`} />
        <SummaryRow k="Tiendas" v={enabledStores.map((s) => s.name).join(' + ') || 'Ninguna (borrador)'} />
        <SummaryRow
          k="Publicación"
          v={draft.publishMode === 'now' ? 'Inmediata' : draft.publishMode === 'scheduled' ? `Programada: ${draft.scheduledFor || 'sin fecha'}` : 'Borrador'}
        />
      </div>
    </div>
  )
}

function SummaryRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  )
}

// ---------- helpers de imagen ----------
async function applyRotation(photo: WizardPhoto): Promise<Blob> {
  if (photo.rotation === 0) return photo.file
  const bitmap = await createImageBitmap(photo.file)
  const rotated = photo.rotation === 90 || photo.rotation === 270
  const canvas = document.createElement('canvas')
  canvas.width = rotated ? bitmap.height : bitmap.width
  canvas.height = rotated ? bitmap.width : bitmap.height
  const ctx = canvas.getContext('2d')!
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((photo.rotation * Math.PI) / 180)
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2)
  bitmap.close()
  return await new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('rotación fallida'))), 'image/webp', 0.82),
  )
}

async function makeThumb(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return await new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('miniatura fallida'))), 'image/webp', 0.72),
  )
}
