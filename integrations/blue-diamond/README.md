# Integración · Tienda 1 — Blue Diamond RD

Esta carpeta conecta la tienda existente `blue-diamond-rd.netlify.app` a la
base central de OTHERLEVEL **sin tocar su diseño ni su frontend**.

## Cómo funciona hoy la tienda (documentado en FASE 0)

1. `catalog.js` define un catálogo base hardcodeado (`window.BD_PRODUCTS`, ids 1–13).
2. Luego llama a `/.netlify/functions/catalog`, que responde
   `{ products: [...], deletedIds: [...] }`.
3. Los productos remotos se **fusionan por id** con el catálogo base y los
   `deletedIds` ocultan productos hardcodeados. Al terminar se emite el evento
   `bd:catalog-updated` y la tienda se re-renderiza sola.

## Qué hace esta integración

`netlify/functions/catalog.mjs` re-implementa esa función leyendo de la base
central (`get_store_catalog('blue-diamond')`) y mapeando cada producto al
formato exacto que la tienda espera. Consecuencias:

- Publicar un producto en el Control Center marcando **Blue Diamond** → aparece en la tienda.
- Ocultarlo/agotarlo → desaparece o se marca agotado.
- Un producto con `legacy_bd_id` (1–13) **reemplaza u oculta** al hardcodeado equivalente.
- Si Supabase no responde, la función devuelve vacío y la tienda continúa con
  su catálogo base: **la tienda nunca se rompe**.

## Cómo desplegarla (requiere confirmación del dueño)

> ⚠️ Este paso toca el sitio en producción. No se ejecuta sin tu OK.

1. En Netlify → sitio `blue-diamond-rd` → **Environment variables**, añade
   `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
2. Despliega esta función sobre el sitio (reemplaza la función `catalog`
   actual). Con CLI: desde esta carpeta, `netlify deploy --prod --site blue-diamond-rd`
   incluyendo los archivos actuales del sitio + esta función.
3. Verifica `https://blue-diamond-rd.netlify.app/.netlify/functions/catalog`:
   debe responder los productos publicados para `blue-diamond`.
4. Abre la tienda: los productos del Control Center aparecen junto al catálogo
   base, con el diseño intacto.

## Retirar el mini-admin anterior (opcional, recomendado)

El sitio tiene un `admin.html` con funciones `admin-products`/`product-image`
que escriben en Netlify Blobs (fuente de datos distinta). Cuando OTHERLEVEL
esté operando, conviene retirarlos para que exista **una sola** fuente de
verdad. También requiere confirmación antes de tocar producción.
