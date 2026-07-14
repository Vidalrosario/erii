-- ============================================================
-- OTHERLEVEL Control Center · 0003 — Row Level Security
-- Permisos reales en la base, no botones ocultos.
--   superadmin  acceso total
--   admin       productos, inventario, pedidos, clientes, reportes
--   editor      crear/editar productos (sin usuarios ni configuración)
--   vendedor    pedidos + consulta de catálogo e inventario
--   lectura     solo consulta
-- ============================================================

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_media enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_store_publications enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.app_settings enable row level security;

-- ---------- stores ----------
create policy stores_select on public.stores for select using (public.is_staff());
create policy stores_write on public.stores for all
  using (public.has_role('superadmin','admin'))
  with check (public.has_role('superadmin','admin'));

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select using (public.is_staff());
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_all on public.profiles for update
  using (public.has_role('superadmin')) with check (public.has_role('superadmin'));

-- ---------- user_roles ----------
create policy user_roles_select_self on public.user_roles for select
  using (user_id = auth.uid() or public.has_role('superadmin','admin'));
-- escritura SOLO a través de set_user_role() (security definer)

-- ---------- catálogo ----------
create policy categories_select on public.categories for select using (public.is_staff());
create policy categories_write on public.categories for all
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));

create policy collections_select on public.collections for select using (public.is_staff());
create policy collections_write on public.collections for all
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));

create policy products_select on public.products for select using (public.is_staff());
create policy products_insert on public.products for insert
  with check (public.has_role('superadmin','admin','editor'));
create policy products_update on public.products for update
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));
create policy products_delete on public.products for delete
  using (public.has_role('superadmin'));

create policy media_select on public.product_media for select using (public.is_staff());
create policy media_write on public.product_media for all
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));

create policy variants_select on public.product_variants for select using (public.is_staff());
create policy variants_insert on public.product_variants for insert
  with check (public.has_role('superadmin','admin','editor'));
create policy variants_update on public.product_variants for update
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));
create policy variants_delete on public.product_variants for delete
  using (public.has_role('superadmin','admin'));

create policy publications_select on public.product_store_publications for select using (public.is_staff());
create policy publications_write on public.product_store_publications for all
  using (public.has_role('superadmin','admin','editor'))
  with check (public.has_role('superadmin','admin','editor'));

-- ---------- inventario ----------
create policy inv_select on public.inventory_movements for select using (public.is_staff());
-- inserción SOLO a través de apply_inventory_movement() (security definer);
-- sin políticas de insert/update/delete: inmutable para clientes.

-- ---------- clientes ----------
create policy customers_select on public.customers for select using (public.is_staff());
create policy customers_write on public.customers for insert
  with check (public.has_role('superadmin','admin','vendedor'));
create policy customers_update on public.customers for update
  using (public.has_role('superadmin','admin','vendedor'))
  with check (public.has_role('superadmin','admin','vendedor'));
create policy customers_delete on public.customers for delete
  using (public.has_role('superadmin'));

-- ---------- pedidos ----------
create policy orders_select on public.orders for select using (public.is_staff());
create policy orders_insert on public.orders for insert
  with check (public.has_role('superadmin','admin','vendedor'));
create policy orders_update on public.orders for update
  using (public.has_role('superadmin','admin','vendedor'))
  with check (public.has_role('superadmin','admin','vendedor'));
create policy orders_delete on public.orders for delete
  using (public.has_role('superadmin'));

create policy order_items_select on public.order_items for select using (public.is_staff());
create policy order_items_write on public.order_items for all
  using (public.has_role('superadmin','admin','vendedor'))
  with check (public.has_role('superadmin','admin','vendedor'));

create policy osh_select on public.order_status_history for select using (public.is_staff());
-- historial: solo lo escriben los triggers

-- ---------- auditoría ----------
create policy audit_select on public.audit_logs for select
  using (public.has_role('superadmin','admin'));
-- sin insert/update/delete: solo triggers y funciones definer. Inmutable.

-- ---------- notificaciones ----------
create policy notifications_select on public.notifications for select
  using (public.is_staff() and (user_id is null or user_id = auth.uid()));
create policy notifications_update on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_insert on public.notifications for insert
  with check (public.has_role('superadmin','admin'));

-- ---------- configuración ----------
create policy settings_select on public.app_settings for select using (public.is_staff());
create policy settings_write on public.app_settings for all
  using (public.has_role('superadmin','admin'))
  with check (public.has_role('superadmin','admin'));

-- ============================================================
-- Endurecimiento: además de RLS, se revocan los privilegios de
-- escritura sobre las tablas inmutables o gestionadas solo por
-- funciones SECURITY DEFINER. Así un intento indebido falla con
-- error explícito en lugar de afectar 0 filas en silencio.
-- ============================================================
revoke insert, update, delete on public.audit_logs from authenticated, anon;
revoke insert, update, delete on public.inventory_movements from authenticated, anon;
revoke insert, update, delete on public.order_status_history from authenticated, anon;
revoke insert, update, delete on public.user_roles from authenticated, anon;
