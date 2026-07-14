// ============================================================
// Blue Diamond RD · función `catalog` conectada a la base central
//
// Reemplaza la función actual del sitio blue-diamond-rd.netlify.app
// CONSERVANDO EXACTAMENTE su contrato:
//   GET /.netlify/functions/catalog
//   → { "products": [BDProduct...], "deletedIds": [number...] }
//
// El frontend de la tienda NO se toca: su catalog.js ya fusiona esta
// respuesta con el catálogo base hardcodeado y re-renderiza.
//
// Variables de entorno del sitio (Site configuration → Environment):
//   SUPABASE_URL       = https://TU-PROYECTO.supabase.co
//   SUPABASE_ANON_KEY  = clave anon (solo lectura pública vía RPC)
// ============================================================

const STORE_CODE = 'blue-diamond'

export default async function handler() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY

  // Sin credenciales: la tienda sigue funcionando con su catálogo base.
  if (!url || !key) {
    return json({ products: [], deletedIds: [] })
  }

  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_store_catalog`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ p_store_code: STORE_CODE }),
    })
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`)
    const catalog = await res.json()

    const products = (catalog.products ?? []).map((p) => toBdProduct(p, url))
    const deletedIds = (catalog.deletedIds ?? []).map(Number).filter(Number.isFinite)

    return json({ products, deletedIds })
  } catch (err) {
    console.error('[catalog] error consultando la base central:', err)
    // Nunca romper la tienda: respuesta vacía = catálogo base intacto.
    return json({ products: [], deletedIds: [] })
  }
}

/** Mapea un producto central al formato BDProduct del sitio */
export function toBdProduct(p, supabaseUrl) {
  return {
    // id numérico estable: usa legacy_bd_id si el producto reemplaza uno
    // hardcodeado; si no, deriva uno de su uuid (fuera del rango 1-999)
    id: p.legacy_bd_id ?? numericId(p.id),
    name: p.name,
    price: Number(p.price),
    category: p.category === 'oversized' ? 'oversized' : 'graphic',
    image: p.image ? absoluteImage(p.image, supabaseUrl) : 'assets/products/p01.jpg',
    sizes: (p.sizes ?? []).length ? p.sizes : ['S', 'M', 'L', 'XL'],
    color: p.color ?? '',
    tags: p.tags ?? [],
    isNew: !!p.isNew,
    isFeatured: !!p.isFeatured,
    popular: Number(p.popular ?? 50),
    stock: p.sold_out ? 0 : Number(p.stock ?? 0),
    desc: p.desc ?? '',
  }
}

/** uuid → entero estable (≥1000 para no chocar con los ids base 1-13) */
export function numericId(uuid) {
  return 1000 + (parseInt(String(uuid).replaceAll('-', '').slice(0, 10), 16) % 900000000)
}

function absoluteImage(path, supabaseUrl) {
  if (/^https?:\/\//.test(path)) return path
  return `${supabaseUrl}/storage/v1/object/public/product-media/${path}`
}

function json(body) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      'Access-Control-Allow-Origin': '*',
    },
  })
}

export const config = { path: '/.netlify/functions/catalog' }
