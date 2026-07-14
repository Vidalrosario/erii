import { describe, expect, it } from 'vitest'
import { generateSku, greeting, humanBytes, money, slugify, variantLabel } from '../format'
import { buildOrderMessage, normalizePhone, waLink } from '../whatsapp'
import { buildRows } from '@/features/products/wizardState'
import { can } from '../permissions'
import type { Order } from '@/types/domain'

describe('money', () => {
  it('formatea pesos dominicanos', () => {
    expect(money(2450)).toBe('RD$2,450')
    expect(money(0)).toBe('RD$0')
    expect(money(null)).toBe('RD$0')
    expect(money(1234.5)).toBe('RD$1,234.50')
  })
})

describe('slugify', () => {
  it('genera slugs válidos con acentos y ñ', () => {
    expect(slugify('Camiseta Ñoña Édition 2026!')).toBe('camiseta-nona-edition-2026')
    expect(slugify('  Midnight   Tee ')).toBe('midnight-tee')
    expect(slugify('---')).toBe('')
  })
})

describe('generateSku', () => {
  it('construye SKU editable OL-PROD-COLOR-TALLA', () => {
    expect(generateSku('Midnight Tee', 'negro', 'M')).toBe('OL-MID-NEG-M')
    expect(generateSku('Crema Vision', 'crema', 'xl')).toBe('OL-CRE-CRE-XL')
    expect(generateSku('', '', '')).toBe('OL-X-X-U')
  })
})

describe('variantLabel', () => {
  it('etiqueta legible', () => {
    expect(variantLabel('negro', 'm')).toBe('Negro / M')
    expect(variantLabel('', '')).toBe('Única')
  })
})

describe('humanBytes', () => {
  it('convierte a unidades legibles', () => {
    expect(humanBytes(0)).toBe('0 B')
    expect(humanBytes(1536)).toBe('1.5 KB')
    expect(humanBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})

describe('greeting', () => {
  it('saluda según la hora', () => {
    expect(greeting('Biorix', new Date('2026-07-13T09:00:00'))).toBe('Buenos días, Biorix')
    expect(greeting('Biorix', new Date('2026-07-13T15:00:00'))).toBe('Buenas tardes, Biorix')
    expect(greeting('Biorix', new Date('2026-07-13T21:00:00'))).toBe('Buenas noches, Biorix')
  })
})

describe('whatsapp', () => {
  const order = {
    number: 'OL-2026-0007',
    customer_name: 'Elena',
    items: [
      { product_name: 'Midnight Tee', variant_label: 'Negro / M', qty: 2, total: 4900, unit_price: 2450 },
      { product_name: 'Cream Tee', variant_label: null, qty: 1, total: 2250, unit_price: 2250 },
    ],
    discount: 0,
    shipping: 200,
    total: 7350,
  } as unknown as Order

  it('construye el mensaje desde la plantilla configurable', () => {
    const msg = buildOrderMessage(order, 'Hola, {nombre}. Pedido #{numero}:\n{detalle}\nTotal: {total}')
    expect(msg).toContain('Hola, Elena')
    expect(msg).toContain('#OL-2026-0007')
    expect(msg).toContain('• Midnight Tee (Negro / M) ×2 — RD$4,900')
    expect(msg).toContain('Envío: RD$200')
    expect(msg).toContain('Total: RD$7,350')
  })

  it('normaliza teléfonos dominicanos a wa.me', () => {
    expect(normalizePhone('809-555-1234')).toBe('18095551234')
    expect(normalizePhone('+1 (829) 555-0000')).toBe('18295550000')
    expect(waLink('8095551234', 'hola')).toBe('https://wa.me/18095551234?text=hola')
  })
})

describe('buildRows (matriz color×talla)', () => {
  it('genera combinaciones y conserva lo escrito', () => {
    const rows1 = buildRows(['negro'], ['S', 'M'], [], (c, s) => `SKU-${c}-${s}`)
    expect(rows1).toHaveLength(2)
    expect(rows1[0]).toMatchObject({ color: 'negro', size: 'S', sku: 'SKU-negro-S', stock: 0 })

    const edited = rows1.map((r) => (r.size === 'M' ? { ...r, stock: 7, sku: 'CUSTOM' } : r))
    const rows2 = buildRows(['negro', 'crema'], ['S', 'M'], edited, (c, s) => `SKU-${c}-${s}`)
    expect(rows2).toHaveLength(4)
    expect(rows2.find((r) => r.color === 'negro' && r.size === 'M')).toMatchObject({ stock: 7, sku: 'CUSTOM' })
    expect(rows2.find((r) => r.color === 'crema' && r.size === 'S')).toMatchObject({ stock: 0 })
  })

  it('sin colores ni tallas produce variante única', () => {
    expect(buildRows([], [], [], () => 'U')).toHaveLength(1)
  })
})

describe('permisos por rol (espejo de RLS)', () => {
  it('editor no gestiona usuarios ni vende', () => {
    expect(can('editor', 'products.write')).toBe(true)
    expect(can('editor', 'users.manage')).toBe(false)
    expect(can('editor', 'inventory.sell')).toBe(false)
  })
  it('vendedor vende pero no edita productos', () => {
    expect(can('vendedor', 'orders.write')).toBe(true)
    expect(can('vendedor', 'products.write')).toBe(false)
  })
  it('lectura solo consulta', () => {
    expect(can('lectura', 'products.read')).toBe(true)
    expect(can('lectura', 'orders.write')).toBe(false)
  })
  it('sin rol no puede nada', () => {
    expect(can(null, 'products.read')).toBe(false)
  })
})
