-- ============================================================
-- OTHERLEVEL Control Center · Seed inicial
-- Datos de arranque del sistema (NO productos simulados).
-- ============================================================

-- Las dos tiendas
insert into public.stores (code, name, url, theme) values
  ('blue-diamond', 'Blue Diamond RD', 'https://blue-diamond-rd.netlify.app',
   '{"accent":"#005BFF","style":"street-blue"}'),
  ('otherlevel', 'OTHERLEVEL', null,
   '{"accent":"#FF6A3D","style":"dark-premium"}')
on conflict (code) do nothing;

-- Categorías base (coinciden con las de Blue Diamond para el mapeo del contrato)
insert into public.categories (name, slug, sort_order) values
  ('Graphic Tees', 'graphic', 1),
  ('Oversized Collection', 'oversized', 2),
  ('Nuevos Lanzamientos', 'nuevos', 0)
on conflict (slug) do nothing;

-- Configuración inicial del sistema
insert into public.app_settings (key, value) values
  ('business_name', '"OTHERLEVEL"'),
  ('whatsapp_number', '""'),          -- se configura desde Ajustes, nunca en el código
  ('low_stock_threshold', '3'),
  ('currency', '"RD$"'),
  ('order_message_template',
   '"Hola, {nombre}. Recibimos tu pedido #{numero} de OTHERLEVEL. Estos son los detalles:\n\n{detalle}\n\nTotal: {total}\n\nGracias por tu compra."')
on conflict (key) do nothing;
