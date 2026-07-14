-- ============================================================
-- OTHERLEVEL Control Center · 0002 — Funciones y triggers
-- ============================================================

-- ---------- updated_at automático ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger trg_products_updated before update on public.products
  for each row execute function public.set_updated_at();
create trigger trg_variants_updated before update on public.product_variants
  for each row execute function public.set_updated_at();
create trigger trg_categories_updated before update on public.categories
  for each row execute function public.set_updated_at();
create trigger trg_customers_updated before update on public.customers
  for each row execute function public.set_updated_at();
create trigger trg_orders_updated before update on public.orders
  for each row execute function public.set_updated_at();
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Roles ----------
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.user_roles where user_id = auth.uid();
$$;

create or replace function public.has_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = any(roles)
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid());
$$;

-- ---------- Alta de usuarios ----------
-- Crea el perfil y, si aún no existe NINGÚN rol en el sistema,
-- el primer usuario registrado se convierte en SUPERADMIN.
-- Así el correo del administrador inicial nunca se hardcodea.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;

  if not exists (select 1 from public.user_roles) then
    insert into public.user_roles (user_id, role, granted_by)
    values (new.id, 'superadmin', new.id);
    insert into public.audit_logs (actor, actor_email, action, entity, entity_id, new_data)
    values (new.id, new.email, 'BOOTSTRAP_SUPERADMIN', 'user_roles', new.id::text,
            jsonb_build_object('role','superadmin'));
  end if;
  return new;
end $$;

create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cambiar el rol de un usuario (solo superadmin)
create or replace function public.set_user_role(target_user uuid, new_role public.app_role)
returns void
language plpgsql security definer set search_path = public as $$
declare old_role public.app_role;
begin
  if not public.has_role('superadmin') then
    raise exception 'Solo un superadmin puede cambiar roles';
  end if;
  select role into old_role from public.user_roles where user_id = target_user;
  insert into public.user_roles (user_id, role, granted_by)
  values (target_user, new_role, auth.uid())
  on conflict (user_id) do update set role = excluded.role,
    granted_by = excluded.granted_by, granted_at = now();
  insert into public.audit_logs (actor, action, entity, entity_id, old_data, new_data)
  values (auth.uid(), 'ROLE_CHANGE', 'user_roles', target_user::text,
          jsonb_build_object('role', old_role), jsonb_build_object('role', new_role));
end $$;

-- ---------- Auditoría genérica ----------
create or replace function public.audit_row_change()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_id text;
begin
  if tg_op = 'DELETE' then
    v_old := to_jsonb(old); v_new := null;
  elsif tg_op = 'INSERT' then
    v_old := null; v_new := to_jsonb(new);
  else
    v_old := to_jsonb(old); v_new := to_jsonb(new);
    if v_old = v_new then return new; end if;
  end if;
  -- identificador: columna id si existe; si no, key (app_settings)
  v_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'key', v_old->>'key');
  insert into public.audit_logs (actor, actor_email, action, entity, entity_id, old_data, new_data)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    tg_op, tg_table_name, v_id, v_old, v_new
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger trg_audit_products after insert or update or delete on public.products
  for each row execute function public.audit_row_change();
create trigger trg_audit_variants after insert or update or delete on public.product_variants
  for each row execute function public.audit_row_change();
create trigger trg_audit_publications after insert or update or delete on public.product_store_publications
  for each row execute function public.audit_row_change();
create trigger trg_audit_orders after insert or update or delete on public.orders
  for each row execute function public.audit_row_change();
create trigger trg_audit_settings after insert or update or delete on public.app_settings
  for each row execute function public.audit_row_change();

-- ---------- Número de pedido ----------
create or replace function public.assign_order_number()
returns trigger language plpgsql as $$
begin
  if new.number is null or new.number = '' then
    new.number := 'OL-' || to_char(now(),'YYYY') || '-' ||
                  lpad(nextval('public.order_number_seq')::text, 4, '0');
  end if;
  return new;
end $$;

create trigger trg_order_number before insert on public.orders
  for each row execute function public.assign_order_number();

-- ---------- Historial de estados de pedido ----------
create or replace function public.track_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;

create trigger trg_order_status after insert or update of status on public.orders
  for each row execute function public.track_order_status();

-- ---------- Estadísticas del cliente ----------
create or replace function public.refresh_customer_stats()
returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := coalesce(new.customer_id, old.customer_id);
  if cid is not null then
    update public.customers c set
      orders_count = (select count(*) from public.orders o
                      where o.customer_id = cid and o.status not in ('cancelled')),
      total_spent  = (select coalesce(sum(o.total),0) from public.orders o
                      where o.customer_id = cid and o.status in ('paid','preparing','ready','shipped','delivered')),
      last_order_at = (select max(o.created_at) from public.orders o where o.customer_id = cid)
    where c.id = cid;
  end if;
  return coalesce(new, old);
end $$;

create trigger trg_customer_stats after insert or update or delete on public.orders
  for each row execute function public.refresh_customer_stats();

-- ---------- Movimientos de inventario ----------
-- ÚNICA vía para cambiar existencias. Bloquea la fila de la variante,
-- valida el resultado y registra el movimiento con motivo obligatorio.
create or replace function public.apply_inventory_movement(
  p_variant_id uuid,
  p_type public.movement_type,
  p_delta int,
  p_reason text,
  p_note text default null,
  p_order_id uuid default null
) returns public.inventory_movements
language plpgsql security definer set search_path = public as $$
declare
  v public.product_variants;
  m public.inventory_movements;
  v_before int; v_after int;
begin
  if coalesce(trim(p_reason),'') = '' then
    raise exception 'El motivo del movimiento es obligatorio';
  end if;

  -- permisos por tipo de movimiento
  if p_type in ('sale','reservation','reservation_release','return') then
    if not public.has_role('superadmin','admin','vendedor') then
      raise exception 'No tienes permiso para registrar este movimiento';
    end if;
  else
    if not public.has_role('superadmin','admin') then
      raise exception 'Solo un admin puede registrar este tipo de movimiento';
    end if;
  end if;

  select * into v from public.product_variants where id = p_variant_id for update;
  if not found then raise exception 'La variante no existe'; end if;

  if p_type = 'reservation' then
    if v.stock - v.reserved < p_delta then
      raise exception 'Stock insuficiente para reservar % unidades (disponibles: %)',
        p_delta, v.stock - v.reserved;
    end if;
    v_before := v.reserved; v_after := v.reserved + p_delta;
    update public.product_variants set reserved = v_after where id = v.id;
  elsif p_type = 'reservation_release' then
    v_before := v.reserved; v_after := greatest(v.reserved - p_delta, 0);
    update public.product_variants set reserved = v_after where id = v.id;
  else
    v_before := v.stock; v_after := v.stock + p_delta;
    if v_after < 0 then
      raise exception 'Stock insuficiente: quedarían % unidades', v_after;
    end if;
    update public.product_variants set stock = v_after,
      reserved = case when p_type = 'sale' then greatest(v.reserved + p_delta, 0) else reserved end
      where id = v.id;
  end if;

  insert into public.inventory_movements
    (variant_id, product_id, type, qty_before, qty_after, delta, reason, note, order_id, created_by)
  values
    (v.id, v.product_id, p_type, v_before, v_after, v_after - v_before, p_reason, p_note, p_order_id, auth.uid())
  returning * into m;
  return m;
end $$;

-- ---------- Catálogo público por tienda ----------
-- Endpoint único que consumen las tiendas (REST /rpc/get_store_catalog).
-- SECURITY DEFINER: el rol anon no necesita acceso a las tablas.
create or replace function public.get_store_catalog(p_store_code text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'store', p_store_code,
    'generated_at', now(),
    'products', coalesce(jsonb_agg(prod order by prod->>'sort_order', prod->>'name'), '[]'::jsonb),
    'deletedIds', coalesce((
      select jsonb_agg(distinct p2.legacy_bd_id)
      from public.products p2
      where p2.legacy_bd_id is not null
        and (
          p2.deleted_at is not null
          or p2.status in ('hidden','archived','draft')
          or not exists (
            select 1 from public.product_store_publications psp2
            join public.stores s2 on s2.id = psp2.store_id
            where psp2.product_id = p2.id and s2.code = p_store_code
              and psp2.status = 'published'
          )
        )
    ), '[]'::jsonb)
  )
  from (
    select jsonb_build_object(
      'id', p.id,
      'legacy_bd_id', p.legacy_bd_id,
      'name', p.name,
      'slug', coalesce(psp.slug_override, p.slug),
      'price', coalesce(psp.price_override, p.price),
      'compare_at_price', p.compare_at_price,
      'category', coalesce(c.slug, ''),
      'collection', col.slug,
      'desc', coalesce(p.short_description, left(coalesce(p.description,''), 320)),
      'description', p.description,
      'color', p.main_color,
      'tags', p.tags,
      'isNew', p.is_new and coalesce(psp.show_in_new, true),
      'isFeatured', coalesce(psp.is_featured, p.is_featured),
      'popular', p.popular_score,
      'sort_order', psp.sort_order,
      'stock', coalesce((
        select sum(v.stock - v.reserved) from public.product_variants v
        where v.product_id = p.id and v.is_active
      ), 0),
      'sold_out', p.status = 'sold_out' or coalesce((
        select sum(v.stock - v.reserved) from public.product_variants v
        where v.product_id = p.id and v.is_active
      ), 0) <= 0,
      'sizes', coalesce((
        select jsonb_agg(distinct v.size) from public.product_variants v
        where v.product_id = p.id and v.is_active and v.size <> ''
      ), '[]'::jsonb),
      'colors', coalesce((
        select jsonb_agg(distinct v.color) from public.product_variants v
        where v.product_id = p.id and v.is_active and v.color <> ''
      ), '[]'::jsonb),
      'variants', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', v.id, 'color', v.color, 'size', v.size, 'sku', v.sku,
          'available', greatest(v.stock - v.reserved, 0)
        ) order by v.color, v.size)
        from public.product_variants v
        where v.product_id = p.id and v.is_active
      ), '[]'::jsonb),
      'image', (
        select m.storage_path from public.product_media m
        where m.product_id = p.id
        order by m.is_cover desc, m.sort_order limit 1
      ),
      'images', coalesce((
        select jsonb_agg(jsonb_build_object('src', m.storage_path, 'thumb', m.thumb_path, 'alt', m.alt)
               order by m.is_cover desc, m.sort_order)
        from public.product_media m where m.product_id = p.id
      ), '[]'::jsonb),
      'show_stock', p.show_stock_public
    ) as prod
    from public.products p
    join public.product_store_publications psp on psp.product_id = p.id
    join public.stores s on s.id = psp.store_id
    left join public.categories c on c.id = p.category_id
    left join public.collections col on col.id = p.collection_id
    where s.code = p_store_code
      and s.is_active
      and p.deleted_at is null
      and p.status in ('published','sold_out')
      and psp.status = 'published'
      and (psp.scheduled_for is null or psp.scheduled_for <= now())
  ) products;
$$;

grant execute on function public.get_store_catalog(text) to anon, authenticated;

-- ---------- Resumen del panel de inicio ----------
create or replace function public.get_dashboard_summary(p_store_code text default null)
returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_staff() then null else jsonb_build_object(
    'sales_today', (
      select coalesce(sum(o.total),0) from public.orders o
      where o.created_at >= date_trunc('day', now())
        and o.status in ('paid','preparing','ready','shipped','delivered')
        and (p_store_code is null or o.store_id = (select id from public.stores where code = p_store_code))
    ),
    'orders_today', (
      select count(*) from public.orders o
      where o.created_at >= date_trunc('day', now())
        and (p_store_code is null or o.store_id = (select id from public.stores where code = p_store_code))
    ),
    'pending_orders', (
      select count(*) from public.orders o
      where o.status in ('new','pending_confirmation','pending_payment')
        and (p_store_code is null or o.store_id = (select id from public.stores where code = p_store_code))
    ),
    'published_products', (
      select count(distinct p.id) from public.products p
      join public.product_store_publications psp on psp.product_id = p.id
      where p.status = 'published' and p.deleted_at is null and psp.status = 'published'
        and (p_store_code is null or psp.store_id = (select id from public.stores where code = p_store_code))
    ),
    'low_stock', (
      select count(*) from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.is_active and p.deleted_at is null and p.status <> 'archived'
        and (v.stock - v.reserved) > 0
        and (v.stock - v.reserved) <= coalesce((select (value->>0)::int from public.app_settings where key = 'low_stock_threshold'), 3)
    ),
    'sold_out_visible', (
      select count(distinct p.id) from public.products p
      where p.deleted_at is null and p.status = 'published'
        and coalesce((select sum(v.stock - v.reserved) from public.product_variants v
                      where v.product_id = p.id and v.is_active),0) <= 0
    ),
    'inventory_value', (
      select coalesce(sum(v.stock * p.price),0) from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.is_active and p.deleted_at is null
    ),
    'products_without_media', (
      select count(*) from public.products p
      where p.deleted_at is null and p.status <> 'archived'
        and not exists (select 1 from public.product_media m where m.product_id = p.id)
    ),
    'variants_without_sku', (
      select count(*) from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.is_active and p.deleted_at is null and coalesce(v.sku,'') = ''
    )
  ) end;
$$;

grant execute on function public.get_dashboard_summary(text) to authenticated;

-- ---------- Equipo (usuarios + roles) ----------
-- El cliente anon no puede leer auth.users; esta función expone lo mínimo
-- necesario y solo a administradores.
create or replace function public.get_team()
returns table (
  user_id uuid,
  email text,
  full_name text,
  role public.app_role,
  created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, p.full_name, r.role, u.created_at
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.user_roles r on r.user_id = u.id
  where public.has_role('superadmin','admin')
  order by u.created_at;
$$;

grant execute on function public.get_team() to authenticated;

-- ---------- Monitor de consumo (nivel gratuito) ----------
create or replace function public.get_usage_stats()
returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_staff() then null else jsonb_build_object(
    'products', (select count(*) from public.products where deleted_at is null),
    'media_count', (select count(*) from public.product_media),
    'media_bytes', (select coalesce(sum(size_bytes),0) from public.product_media),
    'avg_image_bytes', (select coalesce(avg(size_bytes),0)::bigint from public.product_media),
    'orders_this_month', (select count(*) from public.orders where created_at >= date_trunc('month', now())),
    'movements_this_month', (select count(*) from public.inventory_movements where created_at >= date_trunc('month', now())),
    'audit_rows', (select count(*) from public.audit_logs)
  ) end;
$$;

grant execute on function public.get_usage_stats() to authenticated;
