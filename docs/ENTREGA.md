# Entrega · OTHERLEVEL Control Center

**Fecha:** 2026-07-14 · **Rama:** `claude/audit-store-pages-pm4kod`

## Qué se construyó

| Pieza | Estado | Verificación |
|---|---|---|
| Auditoría de las tiendas (FASE 0) | ✅ | Contrato de Blue Diamond documentado contra el sitio en producción |
| Esquema Supabase (17 tablas, RLS, auditoría, inventario, RPCs) | ✅ | Migraciones + **smoke test 11/11 OK** sobre PostgreSQL 16 local con shim de auth |
| Control Center PWA (React+TS+Vite+Tailwind) | ✅ | Typecheck limpio, build de producción OK, **14 pruebas unitarias**, **14/14 E2E** a 390×844 sin errores de consola |
| Tienda 2 — OTHERLEVEL (`stores/otherlevel`) | ✅ | Verificada con la salida real del RPC `get_store_catalog` (móvil + escritorio) |
| Integración Tienda 1 — Blue Diamond (`integrations/blue-diamond`) | ✅ código | Mapeador del contrato `{products, deletedIds}` probado con datos reales del RPC; **no desplegado a producción** (requiere tu confirmación) |

## Cómo se verificó (evidencia)

- `supabase/dev/smoke_test.sql`: bootstrap del primer superadmin, roles, stock
  nunca negativo, motivo obligatorio, reservas, numeración `OL-YYYY-NNNN`,
  historial de estados, catálogo por tienda, `deletedIds`, RLS (usuario sin rol
  ve 0 filas; anon solo accede al RPC), auditoría inmutable.
- `apps/control-center/e2e/verify-e2e.mjs`: en un viewport iPhone (390×844)
  crea un producto por el asistente de 5 pasos, ajusta inventario con motivo
  (5→15), registra un pedido con reserva, genera el enlace de WhatsApp,
  lo marca entregado (descuenta stock) y revisa todas las pantallas + escritorio.
- Capturas en `docs/capturas/`.

## Qué falta y por qué

1. **Claves de Supabase** — no existen aún. Crear el proyecto y pegar
   `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` según `docs/CONFIGURACION.md`.
   Sin ellas la app muestra la pantalla de configuración (nunca datos falsos).
2. **Push a GitHub bloqueado** — el proxy de git y la API devuelven 403
   ("Resource not accessible by integration") sobre `Vidalrosario/erii`.
   Todo el trabajo está commiteado localmente en la rama designada.
3. **Despliegue a Netlify** — la política de red de esta sesión bloquea
   `api.netlify.com`, así que no se pudo crear la preview desde aquí. Pasos:
   crear 2 sitios nuevos (Control Center con `apps/control-center/netlify.toml`;
   Tienda 2 con `stores/otherlevel/`) y, **solo con tu confirmación**, actualizar
   la función `catalog` de blue-diamond-rd según `integrations/blue-diamond/README.md`.
4. **Recorte (crop) de fotos** — el asistente comprime, rota, reordena y elige
   portada; el recorte manual quedó pendiente.
5. **Notificaciones push y analíticas avanzadas** — la tabla y la base están
   listas; la UI muestra los avisos en "Necesitan tu atención".

## Decisiones tomadas (confirmadas contigo)

- Tienda 2 no existía → se creó el storefront OTHERLEVEL nuevo.
- Backend: Supabase (elegiste la opción recomendada).
- Primer superadmin: la primera cuenta registrada (sin correos hardcodeados).
