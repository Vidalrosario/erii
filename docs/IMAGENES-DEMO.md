# Imágenes de demostración · OTHERLEVEL Control Center

Todas las imágenes de `apps/control-center/public/demo/` son **contenido
demostrativo generado localmente** (composiciones abstractas de tela y luz,
marcadas con la palabra “DEMO” en la esquina). No provienen de internet, así
que son 100 % legales y no dependen de enlaces externos.

**Tú las sustituyes** colocando tu fotografía con el MISMO nombre de archivo
en la misma carpeta (formato `.jpg`). No hay que tocar código. Si eliminas
una imagen, la app muestra automáticamente un fondo elegante de respaldo
(nunca un icono roto).

## Productos — `public/demo/products/`

| Archivo | Dónde se usa | Tamaño recomendado | Proporción | Qué foto colocar |
|---|---|---|---|---|
| `p1.jpg` | Producto demo “Midnight Tee” (Inicio destacados, galería, detalle) | 900×1200 px | 3:4 vertical | Polo negro sobre modelo o colgado, fondo oscuro, luz dramática |
| `p2.jpg` | “Cream Knit” | 900×1200 px | 3:4 | Suéter de punto crema, primer plano de la textura |
| `p3.jpg` | “Blue Wash Tee” | 900×1200 px | 3:4 | Polo azul lavado tipo tie-dye |
| `p4.jpg` | “Burgundy Oversized” | 900×1200 px | 3:4 | Polo oversized color vino en modelo urbano |
| `p5.jpg` | “Forest Hoodie” | 900×1200 px | 3:4 | Hoodie verde bosque, sesión nocturna |
| `p6.jpg` | “Violet Dusk Tee” (agotado) | 900×1200 px | 3:4 | Polo con luz violeta de atardecer |
| `p7.jpg` | “Slate Longsleeve” (oculto) | 900×1200 px | 3:4 | Manga larga gris pizarra |
| `p8.jpg` | “Sand Cargo” | 900×1200 px | 3:4 | Pantalón cargo arena, detalle de bolsillos |

## Colecciones (círculos tipo historias) — `public/demo/collections/`

| Archivo | Dónde se usa | Tamaño | Proporción | Qué foto colocar |
|---|---|---|---|---|
| `c-todos.jpg` | Círculo “Todos” en Inicio | 500×500 px | 1:1 | Bodegón con varias piezas de la marca |
| `c-nuevos.jpg` | Círculo “Nuevos” | 500×500 px | 1:1 | La pieza más nueva del drop |
| `c-bluediamond.jpg` | Círculo “Blue Diamond” | 500×500 px | 1:1 | Producto insignia de Blue Diamond RD (azul) |
| `c-otherlevel.jpg` | Círculo “OTHERLEVEL” | 500×500 px | 1:1 | Producto insignia de OTHERLEVEL |
| `c-populares.jpg` | Círculo “Más vendidos” | 500×500 px | 1:1 | El best-seller actual |
| `c-agotados.jpg` | Círculo “Agotados” | 500×500 px | 1:1 | Pieza agotada icónica |

## Avatares — `public/demo/avatars/`

| Archivo | Dónde se usa | Tamaño | Proporción | Qué foto colocar |
|---|---|---|---|---|
| `a1.jpg` | Avatar del usuario demo (Inicio y Perfil) | 300×300 px | 1:1 | Tu retrato o el logo del negocio |
| `a2.jpg` | Reserva para segundo usuario | 300×300 px | 1:1 | Retrato del segundo miembro del equipo |

## Editoriales — `public/demo/editorial/`

| Archivo | Dónde se usa | Tamaño | Proporción | Qué foto colocar |
|---|---|---|---|---|
| `e-hero.jpg` | Tarjeta “Tu primer drop espera” (Inicio sin productos) | 1280×1700 px | 3:4 | Foto editorial de campaña: modelo, ropa, actitud |
| `e-cover.jpg` | Fondo del resumen del negocio (Inicio) y portada del Perfil | 1600×900 px | 16:9 | Sesión urbana panorámica u oscura con textura |
| `e-empty.jpg` | Estado vacío del catálogo | 1200×900 px | 4:3 | Backstage del próximo drop |

## Notas

- En **producción con Supabase**, las fotos de productos reales se suben desde
  la app (asistente de creación) y viven en Supabase Storage; estas imágenes
  demo solo alimentan el **modo demo local** y los fondos editoriales.
- Los fondos editoriales (`e-*.jpg`) sí se usan siempre; sustitúyelos por
  fotos reales de tu marca cuando las tengas.
- Recomendación: exporta en JPG calidad 80 y menos de 300 KB por imagen para
  mantener la app rápida en datos móviles.
