# Configuración de credenciales · OTHERLEVEL Control Center

Este proyecto **no guarda ningún secreto en el repositorio**. Todo se configura
con variables de entorno. Esta guía indica exactamente dónde colocar cada clave.

## 1. Crear el proyecto Supabase (gratis, ~5 minutos)

1. Entra en https://supabase.com y crea una cuenta (o inicia sesión).
2. **New project** → nombre `otherlevel`, región `East US (North Virginia)`
   (la más cercana a RD), y una contraseña de base de datos segura (guárdala).
3. Espera a que el proyecto termine de aprovisionarse.

## 2. Ejecutar las migraciones

En el panel de Supabase → **SQL Editor** → pega y ejecuta **en este orden**:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_functions.sql`
3. `supabase/migrations/0003_rls.sql`
4. `supabase/migrations/0004_storage.sql`
5. `supabase/seed/seed.sql`

> Alternativa con CLI: `supabase db push` con el proyecto vinculado.

## 3. Copiar las claves

En Supabase → **Settings → API**:

| Clave | Dónde está | Dónde va |
|---|---|---|
| `Project URL` | Settings → API → Project URL | `VITE_SUPABASE_URL` |
| `anon public` | Settings → API → Project API keys | `VITE_SUPABASE_ANON_KEY` |

⚠️ La clave `service_role` **no se usa en ninguna app del navegador**. Solo se
colocaría en variables de entorno del servidor (funciones de Netlify de la
integración con Blue Diamond, si se decide usarla). Nunca en `VITE_*`.

## 4. Dónde colocar las variables

### Desarrollo local
Crea `apps/control-center/.env.local` (ignorado por git):

```
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

### Netlify (producción)
En el sitio del Control Center → **Site configuration → Environment variables**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

y vuelve a desplegar.

### Tiendas (storefronts)
Las tiendas consumen el catálogo con la clave `anon` (solo lectura pública vía
la función `get_store_catalog`, protegida por SECURITY DEFINER — el rol anon no
tiene acceso directo a ninguna tabla). En `stores/otherlevel/config.js` y en la
función de integración de Blue Diamond se configuran las mismas dos variables.

## 5. Primer administrador (sin hardcodear correos)

**La primera cuenta que se registre en el Control Center se convierte
automáticamente en SUPERADMIN** (trigger `handle_new_user`: solo ocurre cuando
la tabla de roles está completamente vacía). Regístrate tú primero con tu correo
`hola27425@gmail.com` y luego invita al resto del equipo desde
**Ajustes → Usuarios**, asignando roles desde ahí.

Los usuarios que se registren después quedan **sin rol** (sin acceso) hasta que
un superadmin les asigne uno.

## 6. WhatsApp

El número de WhatsApp del negocio se configura en **Ajustes → Negocio** dentro
de la app (se guarda en `app_settings.whatsapp_number`). No está hardcodeado
en el frontend.
