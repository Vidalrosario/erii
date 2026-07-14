import type { PublicationStatus } from '@/types/domain'

// Estado del asistente. Los campos de texto se autoguardan en
// localStorage para no perder nada si se corta la conexión o se
// cierra la app. Las fotos viven en memoria y se suben al publicar.

export interface WizardPhoto {
  id: string
  file: Blob
  previewUrl: string
  rotation: 0 | 90 | 180 | 270
  warning: string | null
  sizeLabel: string
  /** media ya existente en el servidor (modo edición) */
  remoteId?: string
}

export interface WizardVariantRow {
  color: string
  size: string
  sku: string
  barcode: string
  stock: number
  active: boolean
  /** id de variante existente (modo edición) */
  remoteId?: string
}

export interface WizardStorePub {
  store_id: string
  enabled: boolean
  status: PublicationStatus
}

export interface WizardDraft {
  step: number
  name: string
  slug: string
  slugTouched: boolean
  shortDescription: string
  description: string
  categoryId: string
  collectionId: string
  tags: string
  mainColor: string
  cost: string
  price: string
  compareAtPrice: string
  isFeatured: boolean
  isNew: boolean
  colors: string[]
  sizes: string[]
  rows: WizardVariantRow[]
  pubs: WizardStorePub[]
  showInNew: boolean
  allowBackorder: boolean
  showStockPublic: boolean
  publishMode: 'draft' | 'now' | 'scheduled'
  scheduledFor: string
  savedAt: string
}

export const EMPTY_DRAFT: WizardDraft = {
  step: 0,
  name: '',
  slug: '',
  slugTouched: false,
  shortDescription: '',
  description: '',
  categoryId: '',
  collectionId: '',
  tags: '',
  mainColor: '',
  cost: '',
  price: '',
  compareAtPrice: '',
  isFeatured: false,
  isNew: true,
  colors: [],
  sizes: [],
  rows: [],
  pubs: [],
  showInNew: true,
  allowBackorder: false,
  showStockPublic: false,
  publishMode: 'now',
  scheduledFor: '',
  savedAt: '',
}

const KEY = 'ol-wizard-draft-v1'

export function loadDraft(productId?: string): WizardDraft | null {
  try {
    const raw = localStorage.getItem(productId ? `${KEY}:${productId}` : KEY)
    return raw ? (JSON.parse(raw) as WizardDraft) : null
  } catch {
    return null
  }
}

export function saveDraft(draft: WizardDraft, productId?: string) {
  try {
    localStorage.setItem(
      productId ? `${KEY}:${productId}` : KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    )
  } catch {
    /* almacenamiento lleno: seguimos sin autosave */
  }
}

export function clearDraft(productId?: string) {
  localStorage.removeItem(productId ? `${KEY}:${productId}` : KEY)
}

/** Recalcula la matriz color×talla conservando lo ya escrito */
export function buildRows(
  colors: string[],
  sizes: string[],
  prev: WizardVariantRow[],
  skuFor: (color: string, size: string) => string,
): WizardVariantRow[] {
  const effColors = colors.length ? colors : ['']
  const effSizes = sizes.length ? sizes : ['']
  const rows: WizardVariantRow[] = []
  for (const color of effColors) {
    for (const size of effSizes) {
      const existing = prev.find((r) => r.color === color && r.size === size)
      rows.push(
        existing ?? {
          color,
          size,
          sku: skuFor(color, size),
          barcode: '',
          stock: 0,
          active: true,
        },
      )
    }
  }
  return rows
}
