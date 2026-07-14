/* ============================================================
   OTHERLEVEL · Tienda 2
   Consume el catálogo central (Supabase RPC get_store_catalog).
   Sin frameworks: HTML + CSS + este archivo.
   ============================================================ */
;(function () {
  'use strict'
  const cfg = window.OL_CONFIG || {}
  const grid = document.getElementById('grid')
  const chipsEl = document.getElementById('chips')
  const emptyEl = document.getElementById('empty')
  const errorEl = document.getElementById('error')

  let products = []
  let filter = 'todos'
  let selectedSize = null
  let currentProduct = null

  const money = (n) =>
    'RD$' + Number(n || 0).toLocaleString('es-DO', { maximumFractionDigits: 2 })

  // ---------- carga ----------
  function skeletons() {
    grid.innerHTML = Array.from({ length: 6 })
      .map(() => '<div class="skel" aria-hidden="true"></div>')
      .join('')
  }

  async function load() {
    errorEl.hidden = true
    emptyEl.hidden = true
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      // Aún sin conectar a la base central: estado elegante, sin datos falsos.
      grid.innerHTML = ''
      emptyEl.hidden = false
      return
    }
    skeletons()
    try {
      const res = await fetch(
        cfg.SUPABASE_URL + '/rest/v1/rpc/get_store_catalog',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: cfg.SUPABASE_ANON_KEY,
            Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ p_store_code: cfg.STORE_CODE || 'otherlevel' }),
        },
      )
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const payload = await res.json()
      products = Array.isArray(payload.products) ? payload.products : []
      render()
    } catch (e) {
      console.error('[otherlevel] catálogo:', e)
      grid.innerHTML = ''
      errorEl.hidden = false
    }
  }

  // ---------- filtros ----------
  function renderChips() {
    const cats = ['todos', 'nuevos'].concat(
      Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    )
    chipsEl.innerHTML = cats
      .map(
        (c) =>
          `<button class="chip" role="tab" data-f="${c}" aria-selected="${c === filter}">` +
          c.charAt(0).toUpperCase() +
          c.slice(1) +
          '</button>',
      )
      .join('')
  }

  chipsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.chip')
    if (!b) return
    filter = b.dataset.f
    render()
  })

  // ---------- catálogo ----------
  function visibleProducts() {
    if (filter === 'todos') return products
    if (filter === 'nuevos') return products.filter((p) => p.isNew)
    return products.filter((p) => p.category === filter)
  }

  function render() {
    renderChips()
    const items = visibleProducts()
    emptyEl.hidden = products.length > 0
    grid.innerHTML = items
      .map((p, i) => {
        const img = p.image
          ? `<img src="${esc(imageUrl(p.image))}" alt="${esc(p.name)}" loading="lazy" />`
          : '<span class="noimg">◇</span>'
        const badge = p.sold_out
          ? '<span class="card-badge out">AGOTADO</span>'
          : p.isNew
            ? '<span class="card-badge">NUEVO</span>'
            : ''
        const compare = p.compare_at_price
          ? `<s>${money(p.compare_at_price)}</s>`
          : ''
        const sizes = (p.sizes || [])
          .slice(0, 5)
          .map((s) => `<span>${esc(s)}</span>`)
          .join('')
        return (
          `<button class="card" style="animation-delay:${Math.min(i * 40, 320)}ms" data-slug="${esc(p.slug)}" aria-label="Ver ${esc(p.name)}">` +
          `<div class="card-media">${img}${badge}</div>` +
          `<div class="card-info"><p class="card-name">${esc(p.name)}</p>` +
          `<p class="card-price">${money(p.price)}${compare}</p>` +
          `<div class="card-sizes">${sizes}</div></div></button>`
        )
      })
      .join('')
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.card')
    if (!card) return
    const p = products.find((x) => x.slug === card.dataset.slug)
    if (p) openSheet(p)
  })

  // ---------- modal ----------
  const backdrop = document.getElementById('backdrop')
  const sheet = document.getElementById('sheet')

  function openSheet(p) {
    currentProduct = p
    selectedSize = null
    document.getElementById('sheetName').textContent = p.name
    document.getElementById('sheetPrice').textContent = money(p.price)
    document.getElementById('sheetDesc').textContent = p.desc || ''
    const img = document.getElementById('sheetImg')
    if (p.image) {
      img.src = imageUrl(p.image)
      img.alt = p.name
      img.style.display = ''
    } else {
      img.removeAttribute('src')
      img.style.display = 'none'
    }
    document.getElementById('sheetTags').innerHTML = []
      .concat(p.isNew ? ['Nuevo'] : [], p.category ? [p.category] : [], p.colors || [])
      .slice(0, 5)
      .map((t) => `<span>${esc(String(t))}</span>`)
      .join('')

    const sizesEl = document.getElementById('sheetSizes')
    const variants = p.variants || []
    sizesEl.innerHTML = (p.sizes || [])
      .map((s) => {
        const available = variants.some((v) => v.size === s && v.available > 0)
        return `<button data-size="${esc(s)}" ${available ? '' : 'disabled'} aria-pressed="false">${esc(s)}</button>`
      })
      .join('')
    updateWa()

    backdrop.hidden = false
    sheet.hidden = false
    document.body.style.overflow = 'hidden'
  }

  function closeSheet() {
    backdrop.hidden = true
    sheet.hidden = true
    document.body.style.overflow = ''
  }

  document.getElementById('sheetSizes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-size]')
    if (!b || b.disabled) return
    selectedSize = b.dataset.size
    document
      .querySelectorAll('#sheetSizes button')
      .forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    updateWa()
  })

  function updateWa() {
    const wa = document.getElementById('sheetWa')
    const p = currentProduct
    if (!p) return
    if (p.sold_out) {
      wa.textContent = 'Agotado — pregunta por el próximo drop'
    } else {
      wa.textContent = selectedSize
        ? `Pedir talla ${selectedSize} por WhatsApp`
        : 'Pedir por WhatsApp'
    }
    if (!cfg.WHATSAPP_NUMBER) {
      wa.classList.add('disabled')
      wa.removeAttribute('href')
      wa.textContent = 'WhatsApp disponible pronto'
      return
    }
    wa.classList.remove('disabled')
    const msg = p.sold_out
      ? `Hola, OTHERLEVEL. Me interesa "${p.name}" para el próximo drop.`
      : `Hola, OTHERLEVEL. Quiero pedir "${p.name}"${selectedSize ? ' en talla ' + selectedSize : ''} (${money(p.price)}).`
    wa.href = 'https://wa.me/' + cfg.WHATSAPP_NUMBER + '?text=' + encodeURIComponent(msg)
  }

  document.getElementById('sheetClose').addEventListener('click', closeSheet)
  backdrop.addEventListener('click', closeSheet)
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeSheet())
  document.getElementById('retry').addEventListener('click', load)

  // footer WhatsApp
  const footWa = document.getElementById('footWa')
  if (cfg.WHATSAPP_NUMBER) {
    footWa.hidden = false
    footWa.href = 'https://wa.me/' + cfg.WHATSAPP_NUMBER
  }

  // ---------- utilidades ----------
  function imageUrl(path) {
    if (/^https?:\/\//.test(path)) return path
    return (
      cfg.SUPABASE_URL + '/storage/v1/object/public/product-media/' + path
    )
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c])
  }

  load()
})()
