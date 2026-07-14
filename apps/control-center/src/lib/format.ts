// Utilidades de formato y dominio puro (probadas con Vitest)

/** Formatea un monto en pesos dominicanos: RD$2,450 */
export function money(amount: number | null | undefined, currency = 'RD$'): string {
  if (amount == null || Number.isNaN(amount)) return `${currency}0`
  const formatted = new Intl.NumberFormat('es-DO', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)
  return `${currency}${formatted}`
}

/** Genera un slug URL-safe a partir de un nombre */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos (combining marks tras NFD)
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * SKU automático editable: OL-<PROD>-<COLOR>-<TALLA>
 * p. ej. generateSku('Midnight Tee', 'negro', 'M') → 'OL-MID-NEG-M'
 */
export function generateSku(productName: string, color: string, size: string): string {
  const part = (s: string, n: number) =>
    slugify(s).replace(/-/g, '').toUpperCase().slice(0, n) || 'X'
  return ['OL', part(productName, 3), part(color, 3), size.toUpperCase() || 'U'].join('-')
}

/** Fecha corta legible: "13 jul, 9:41 p. m." */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return new Intl.DateTimeFormat('es-DO', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d)
}

/** Fecha del encabezado del inicio: "domingo, 13 de julio" */
export function headerDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('es-DO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)
}

/** Saludo según la hora */
export function greeting(name: string, now: Date = new Date()): string {
  const h = now.getHours()
  const salutation = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
  return name ? `${salutation}, ${name}` : salutation
}

/** Bytes legibles: 1536 → "1.5 KB" */
export function humanBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / 1024 ** i
  return `${val >= 10 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`
}

/** Etiqueta de variante: "Negro / M" */
export function variantLabel(color: string, size: string): string {
  const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')
  return [cap(color), size.toUpperCase()].filter(Boolean).join(' / ') || 'Única'
}
