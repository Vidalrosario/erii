# FASE 0 — Auditoría inicial · OTHERLEVEL Control Center

**Fecha:** 2026-07-13
**Repositorio:** `Vidalrosario/erii` (rama `claude/audit-store-pages-pm4kod`)

---

## 1. Estado del repositorio

El repositorio `erii` estaba **completamente vacío** al iniciar (sin commits ni ramas,
ni locales ni remotas). Las tiendas **no viven en git**: están desplegadas en Netlify
mediante subidas por API, sin repositorio detrás. Este es el primer riesgo detectado
y este repo pasa a ser la fuente de verdad del proyecto.

## 2. Inventario de sitios y proyectos

### Netlify (equipo `vidalsantanarosario`, plan Free)

| Sitio | URL | Qué es |
|---|---|---|
| `blue-diamond-rd` | https://blue-diamond-rd.netlify.app | **Tienda 1 — Blue Diamond RD.** Streetwear dominicano, en español, identidad azul `#005BFF`. |
| `bucolic-lollipop-3f2aa4` | https://bucolic-lollipop-3f2aa4.netlify.app | CV editorial personal de Vidal S. Rosario. **No es tienda.** |
| `classy-dieffenbachia-cd9172` | https://classy-dieffenbachia-cd9172.netlify.app | Plantilla genérica "Product Company" con 1 producto de prueba en inglés. Parece un experimento descartable. |

### Vercel
Cero proyectos.

### GitHub
- `Vidalrosario/erii` — este repo (vacío al iniciar).
- `Vidalrosario/Vinska` — último push 2023; fuera del alcance de esta sesión.

### Decisión del propietario (2026-07-13)
- **Tienda 2 no existe todavía** → se creará la tienda propia **OTHERLEVEL** dentro
  de este repo, conectada a la base central desde el día 1.
- **Backend elegido: Supabase** (PostgreSQL + Auth + RLS + Storage).

## 3. Cómo carga productos la Tienda 1 (Blue Diamond RD) — documentación del contrato

La tienda es un sitio estático de una sola página con capa dinámica por funciones
de Netlify. El pipeline de productos, verificado contra el sitio en producción:

1. **`/catalog.js`** define `window.BD_PRODUCTS`: un catálogo base **hardcodeado de
   13 productos** con esta forma exacta:

   ```js
   {
     id: 1,                    // número
     name: 'Skull Roses Tee',
     price: 2250,              // RD$, número plano
     category: 'graphic',      // 'graphic' | 'oversized'
     image: 'assets/products/p01.jpg',
     sizes: ['S','M','L','XL'],
     color: 'blanco',
     tags: ['skull','rosas','vintage'],
     isNew: true,
     isFeatured: true,
     popular: 88,              // puntaje 0-100
     stock: 12,
     desc: 'Descripción corta…'
   }
   ```

   También define `window.BD_CATEGORIES` (Nuevos Lanzamientos / Graphic Tees /
   Oversized Collection).

2. **El mismo `catalog.js`** hace `fetch('/.netlify/functions/catalog')`, que
   responde `{ "products": [...], "deletedIds": [...] }` (hoy vacío). Los productos
   remotos **se fusionan por `id`** con el catálogo base; `deletedIds` oculta
   productos base. Al terminar emite `window.dispatchEvent(new CustomEvent('bd:catalog-updated'))`.

3. **El HTML inline** escucha `bd:catalog-updated`, relee `window.BD_PRODUCTS`
   y re-renderiza (`renderCatalogPresentation()`, `applyShop()`).

4. **Funciones desplegadas** (deploy `6a553c5e…`, 2026-07-13 19:28, "Deploy
   triggered by upload", `deploy_source: api`):
   - `catalog` — lectura pública del catálogo dinámico.
   - `admin-products` — CRUD del mini-panel.
   - `product-image` — sirve imágenes subidas (Netlify Blobs, región us-east-2).
   - `emails` — función interna de correos.
   - Además: 5 reglas de redirect, 7 reglas de headers, página `admin.html`.

5. **`/admin.html`** es un mini-panel ya existente ("Panel privado", noindex):
   login por correo autorizado + formulario de 1 producto (1 foto máx 4.5 MB,
   nombre, precio RD$, cantidad, colección Graphic Tee/Oversized, color,
   descripción ≤320, tallas S–XXL, destacado). Limitaciones: una sola tienda,
   una sola foto, sin variantes color×talla reales, sin pedidos, sin inventario
   con motivos, sin roles, sin auditoría.

### Contrato de integración (clave para FASE 3)

> Mientras el endpoint `/.netlify/functions/catalog` siga respondiendo
> `{ products: BDProduct[], deletedIds: number[] }` con los campos de arriba,
> **el diseño y el código de la tienda pública no se tocan**. La integración
> consiste en re-implementar esa función para leer del catálogo central
> (Supabase) y mapear al formato `BDProduct`.

## 4. Riesgos

| # | Riesgo | Mitigación |
|---|---|---|
| R1 | El código fuente de Blue Diamond solo existe en Netlify (sin git). | Documentado aquí; el contrato JSON está capturado. No se despliega nada sobre el sitio en producción sin confirmación explícita del dueño. |
| R2 | No hay credenciales de Supabase en esta sesión (y Docker no está operativo para Supabase local). | Se construye todo contra migraciones SQL versionadas + capa de servicios tipada. Lugar exacto de las claves documentado en `docs/CONFIGURACION.md`. |
| R3 | El mini-admin existente escribe en Netlify Blobs; al migrar a Supabase quedarán dos fuentes de datos. | La función `catalog` integrada leerá solo de Supabase; el mini-admin se retira cuando OTHERLEVEL esté operando (con confirmación). |
| R4 | Plan Free de Netlify/Supabase con límites. | Compresión de imágenes en el cliente, miniaturas, paginación, monitor de consumo en Ajustes. |

## 5. Arquitectura seleccionada

```
erii/
  apps/control-center/     ← PWA OTHERLEVEL Control Center (React+Vite+TS+Tailwind+Supabase)
  stores/otherlevel/       ← Tienda 2 (storefront estático OTHERLEVEL)
  integrations/blue-diamond/ ← función catalog compatible con el contrato BD (lee Supabase)
  supabase/                ← migrations/ · seed/ · functions/
  docs/                    ← esta auditoría, configuración, decisiones
```

- Un producto existe **una sola vez**; `product_store_publications` decide en qué
  tienda aparece, con precio especial, orden, destacado y fecha por tienda.
- Roles: SUPERADMIN, ADMIN, VENDEDOR, EDITOR, LECTURA con RLS real en Postgres.
- Auditoría inmutable por triggers.
- Inventario solo cambia mediante movimientos con motivo.

## 6. Plan por fases

- **FASE 0** — esta auditoría + checkpoint git. ✅
- **FASE 1** — scaffold, esquema Supabase, sistema visual, auth, navegación, PWA.
- **FASE 2** — catálogo: inicio, productos, asistente de creación, detalle.
- **FASE 3** — Tienda 2 OTHERLEVEL + integración Blue Diamond (contrato BD).
- **FASE 4** — inventario con movimientos, pedidos, clientes, WhatsApp.
- **FASE 5** — auditoría, ajustes, usuarios, monitor de consumo.
- **FASE 6** — pruebas, verificación móvil 390×844, build, reporte.

## 7. Archivos que se modificarán

El repo estaba vacío: **todo es creación nueva** dentro de la estructura de arriba.
Los únicos artefactos externos que se tocarían en el futuro son las funciones del
sitio `blue-diamond-rd` en Netlify (FASE 3), y **solo con confirmación previa**.
