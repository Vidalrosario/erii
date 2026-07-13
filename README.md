# OTHERLEVEL Control Center

Centro de operaciones móvil para administrar productos, inventario, pedidos y
publicaciones de **dos tiendas de ropa** desde un único lugar — principalmente
desde un iPhone, sin editar HTML.

## Estructura

| Carpeta | Qué contiene |
|---|---|
| `apps/control-center/` | La PWA administrativa (React + TypeScript + Vite + Tailwind + Supabase) |
| `stores/otherlevel/` | Tienda 2 — storefront público OTHERLEVEL |
| `integrations/blue-diamond/` | Capa de integración con la Tienda 1 (Blue Diamond RD) sin tocar su diseño |
| `supabase/` | Migraciones SQL, seed y funciones de la base central |
| `docs/` | Auditoría, configuración y decisiones técnicas |

## Tiendas

1. **Tienda 1 — Blue Diamond RD** · https://blue-diamond-rd.netlify.app (existente; se integra respetando su contrato `catalog`)
2. **Tienda 2 — OTHERLEVEL** · nueva, en `stores/otherlevel/`

## Empezar

```bash
cd apps/control-center
npm install
npm run dev
```

Las credenciales de Supabase se configuran según `docs/CONFIGURACION.md`.
**Nunca** se guardan secretos en este repositorio.
