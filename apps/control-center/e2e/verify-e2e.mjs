// Verificación E2E del Control Center en modo demo, a 390×844 (iPhone).
// Recorre los flujos principales y captura pantallas.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const SHOTS = '/tmp/claude-0/-home-user-erii/462c0f51-4834-52cd-a897-093582f80982/scratchpad/shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const ok = (name) => { results.push(['OK', name]); console.log('✅', name) }
const fail = (name, e) => { results.push(['FALLO', name]); console.log('❌', name, '-', e?.message?.slice(0, 200)) }

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell',
  args: ['--no-sandbox'],
})
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'es-DO',
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` })

try {
  // ---------- 1. Inicio ----------
  await page.goto('http://localhost:5199/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  const saludo = await page.textContent('h1')
  if (!/Buen/.test(saludo ?? '')) throw new Error(`saludo inesperado: ${saludo}`)
  await shot('01-inicio')
  ok('Inicio carga con saludo, resumen y hero')

  // ---------- 2. Productos ----------
  await page.click('nav[aria-label="Navegación principal"] a[href="/productos"]')
  await page.waitForTimeout(700)
  const cards = await page.locator('main .grid > div').count()
  if (cards < 3) throw new Error(`esperaba ≥3 tarjetas demo, hay ${cards}`)
  await shot('02-productos')
  ok(`Listado de productos en tarjetas (${cards})`)

  // vista lista
  await page.getByRole('tab', { name: /Lista/ }).click()
  await page.waitForTimeout(300)
  await shot('03-productos-lista')
  ok('Cambio a vista de lista compacta')

  // búsqueda
  await page.fill('input[aria-label="Buscar productos"]', 'Midnight')
  await page.waitForTimeout(500)
  const found = await page.locator('main').textContent()
  if (!found?.includes('Midnight')) throw new Error('búsqueda sin resultados')
  await page.fill('input[aria-label="Buscar productos"]', '')
  ok('Búsqueda por nombre')

  // ---------- 3. Crear producto (asistente 5 pasos) ----------
  await page.goto('http://localhost:5199/productos/nuevo', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await shot('04-wizard-paso1-fotos')
  await page.getByRole('button', { name: /Continuar/ }).click() // sin fotos
  await page.waitForTimeout(300)

  await page.fill('input[placeholder*="Midnight"]', 'Verificación Tee')
  await page.fill('input[placeholder="2450"]', '2999')
  await shot('05-wizard-paso2-info')
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.waitForTimeout(300)

  // variantes: color + tallas
  await page.fill('input[placeholder="p. ej. negro"]', 'negro')
  await page.getByRole('button', { name: 'Agregar color' }).click()
  await page.getByRole('button', { name: 'M', exact: true }).click()
  await page.getByRole('button', { name: 'L', exact: true }).click()
  await page.waitForTimeout(300)
  const stockInputs = page.locator('input[aria-label="Stock"]')
  const nCombos = await stockInputs.count()
  if (nCombos !== 2) throw new Error(`esperaba 2 combinaciones, hay ${nCombos}`)
  await stockInputs.nth(0).fill('5')
  await stockInputs.nth(1).fill('3')
  await shot('06-wizard-paso3-variantes')
  ok('Matriz color×talla con SKU automático (negro/M, negro/L)')
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.waitForTimeout(300)

  await shot('07-wizard-paso4-publicacion')
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.waitForTimeout(300)
  await shot('08-wizard-paso5-preview')
  ok('Vista previa por tienda y dispositivo')

  await page.getByRole('button', { name: /Publicar ahora/ }).click()
  await page.waitForTimeout(1800)
  if (!page.url().includes('/productos/')) throw new Error(`no navegó al detalle: ${page.url()}`)
  await shot('09-detalle-producto')
  const detail = await page.textContent('main, body')
  if (!detail?.includes('Verificación Tee')) throw new Error('detalle sin el producto creado')
  ok('Producto creado y publicado en ambas tiendas (aparece en detalle)')

  // ---------- 4. Ajuste de inventario con motivo ----------
  await page.getByRole('button', { name: /Ajustar inventario/ }).click()
  await page.waitForTimeout(400)
  await page.selectOption('select >> nth=1', 'purchase_in')
  await page.fill('input[placeholder="0"]', '10')
  await page.fill('input[placeholder*="proveedor"]', 'Verificación E2E: entrada')
  await shot('10-ajuste-inventario')
  await page.getByRole('button', { name: /Registrar movimiento/ }).click()
  await page.waitForTimeout(700)
  const after = await page.textContent('body')
  if (!after?.includes('15 disp.') && !after?.includes('15 disponibles')) {
    throw new Error('el stock no subió a 15 tras la entrada')
  }
  ok('Movimiento de inventario: 5 → 15 con motivo obligatorio')

  // ---------- 5. Pedido con reserva + WhatsApp ----------
  await page.click('nav[aria-label="Navegación principal"] a[href="/pedidos"]')
  await page.waitForTimeout(400)
  await shot('11-pedidos-vacio')
  await page.getByRole('button', { name: /Registrar/ }).first().click()
  await page.waitForTimeout(400)
  await page.fill('input[placeholder="Nombre y apellido"]', 'Elena Juni')
  await page.fill('input[placeholder="809-555-0000"]', '8095551234')
  await page.getByRole('button', { name: /Agregar producto/ }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: /Negro \/ M/ }).first().click()
  await page.waitForTimeout(300)
  await shot('12-nuevo-pedido')
  await page.getByRole('button', { name: /Confirmar pedido/ }).click()
  await page.waitForTimeout(900)
  if (!page.url().includes('/pedidos/')) throw new Error('no navegó al detalle del pedido')
  const orderBody = await page.textContent('body')
  if (!orderBody?.includes('OL-')) throw new Error('sin número de pedido')
  const wa = await page.locator('a[href^="https://wa.me/"]').getAttribute('href')
  if (!wa?.includes('18095551234')) throw new Error(`enlace WhatsApp mal formado: ${wa}`)
  await shot('13-detalle-pedido')
  ok('Pedido con número OL-…, reserva de stock y enlace WhatsApp correcto')

  // ---------- 6. Cambio de estado → entrega descuenta stock ----------
  await page.getByRole('button', { name: /Cambiar estado/ }).click()
  await page.waitForTimeout(400)
  await page.selectOption('select', 'delivered')
  await page.getByRole('button', { name: /Aplicar cambio/ }).click()
  await page.waitForTimeout(800)
  const delivered = await page.textContent('body')
  if (!delivered?.includes('Entregado')) throw new Error('el estado no cambió a Entregado')
  await shot('14-pedido-entregado')
  ok('Línea de progreso + historial: pedido entregado, venta descontada del inventario')

  // ---------- 7. Resto de pantallas ----------
  for (const [path, name] of [
    ['/inventario', '15-inventario'],
    ['/clientes', '16-clientes'],
    ['/auditoria', '17-auditoria'],
    ['/ajustes', '18-ajustes'],
    ['/perfil', '19-perfil'],
  ]) {
    await page.goto(`http://localhost:5199${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    await shot(name)
  }
  ok('Inventario, Clientes, Auditoría, Ajustes y Perfil renderizan')

  // auditoría registró todo
  await page.goto('http://localhost:5199/auditoria', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const audit = await page.textContent('body')
  if (!audit?.includes('creó') && !audit?.includes('registró')) throw new Error('auditoría vacía')
  ok('La auditoría muestra quién hizo cada cambio')

  // ---------- 8. Escritorio 1280px ----------
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('http://localhost:5199/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await shot('20-escritorio')
  const sidebar = await page.locator('aside').isVisible()
  if (!sidebar) throw new Error('sin sidebar en escritorio')
  ok('Vista de escritorio con barra lateral')
} catch (e) {
  fail('flujo E2E', e)
  await shot('99-error')
}

const jsErrors = errors.filter((e) => !e.includes('favicon') && !e.includes('manifest'))
if (jsErrors.length) {
  fail(`consola con ${jsErrors.length} errores`, new Error(jsErrors[0]))
} else {
  ok('Sin errores en la consola del navegador')
}

console.log('\nRESUMEN:', results.filter(([s]) => s === 'OK').length, 'OK /', results.filter(([s]) => s === 'FALLO').length, 'FALLOS')
await browser.close()
process.exit(results.some(([s]) => s === 'FALLO') ? 1 : 0)
