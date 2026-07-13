-- ============================================================
-- Prueba de humo del dominio (local, sobre el shim).
-- Cada bloque lanza EXCEPTION si algo no se cumple.
-- ============================================================
\set ON_ERROR_STOP on

-- ---------- 1. Bootstrap: el PRIMER usuario se vuelve superadmin ----------
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000001', 'duena@otherlevel.do', '{"full_name":"Biorix"}');

insert into auth.users (id, email)
values ('00000000-0000-0000-0000-000000000002', 'empleado@otherlevel.do');

do $$
begin
  if (select role from public.user_roles where user_id = '00000000-0000-0000-0000-000000000001') is distinct from 'superadmin' then
    raise exception 'FALLO: el primer usuario no fue promovido a superadmin';
  end if;
  if exists (select 1 from public.user_roles where user_id = '00000000-0000-0000-0000-000000000002') then
    raise exception 'FALLO: el segundo usuario no debería tener rol';
  end if;
  if not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-000000000001' and full_name = 'Biorix') then
    raise exception 'FALLO: no se creó el perfil del primer usuario';
  end if;
  raise notice 'OK 1: bootstrap de superadmin y perfiles';
end $$;

-- ---------- 2. set_user_role: solo superadmin ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
do $$
begin
  begin
    perform public.set_user_role('00000000-0000-0000-0000-000000000002', 'admin');
    raise exception 'FALLO: un usuario sin rol pudo cambiar roles';
  exception when others then
    if sqlerrm not like '%superadmin%' then raise; end if;
  end;
  raise notice 'OK 2a: usuario sin rol no puede asignar roles';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
select public.set_user_role('00000000-0000-0000-0000-000000000002', 'vendedor');
do $$
begin
  if (select role from public.user_roles where user_id = '00000000-0000-0000-0000-000000000002') is distinct from 'vendedor' then
    raise exception 'FALLO: superadmin no pudo asignar rol vendedor';
  end if;
  raise notice 'OK 2b: superadmin asigna roles y queda auditado';
end $$;

-- ---------- 3. Producto + variantes + publicación en ambas tiendas ----------
insert into public.products (id, name, slug, short_description, price, status, main_color, legacy_bd_id,
                             category_id, is_new, is_featured, popular_score, created_by)
values ('10000000-0000-0000-0000-000000000001', 'Midnight Tee', 'midnight-tee',
        'Negro profundo con acento OTHERLEVEL.', 2450, 'published', 'negro', 12,
        (select id from public.categories where slug = 'oversized'), true, true, 90,
        '00000000-0000-0000-0000-000000000001');

insert into public.product_variants (id, product_id, color, size, sku, stock) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'negro', 'M', 'OL-MID-NEG-M', 0),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'negro', 'L', 'OL-MID-NEG-L', 0);

insert into public.product_store_publications (product_id, store_id, status)
select '10000000-0000-0000-0000-000000000001', id, 'published' from public.stores;

-- ---------- 4. Inventario: entrada, venta, insuficiencia, reserva ----------
select public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'purchase_in', 10, 'Entrada de mercancía inicial');
select public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'sale', -3, 'Venta directa');

do $$
declare v record;
begin
  select stock, reserved into v from public.product_variants where id = '20000000-0000-0000-0000-000000000001';
  if v.stock <> 7 then raise exception 'FALLO: stock esperado 7, hay %', v.stock; end if;

  begin
    perform public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'sale', -100, 'Venta imposible');
    raise exception 'FALLO: se permitió vender más stock del disponible';
  exception when others then
    if sqlerrm not like '%insuficiente%' then raise; end if;
  end;

  begin
    perform public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'purchase_in', 5, '');
    raise exception 'FALLO: se permitió un movimiento sin motivo';
  exception when others then
    if sqlerrm not like '%obligatorio%' then raise; end if;
  end;

  raise notice 'OK 4a: entrada/venta correctas, sin stock negativo, motivo obligatorio';
end $$;

select public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'reservation', 2, 'Reserva pedido WhatsApp');
do $$
declare v record;
begin
  select stock, reserved into v from public.product_variants where id = '20000000-0000-0000-0000-000000000001';
  if v.reserved <> 2 or v.stock <> 7 then
    raise exception 'FALLO: reserva esperada 2/stock 7, hay %/%', v.reserved, v.stock;
  end if;
  begin
    perform public.apply_inventory_movement('20000000-0000-0000-0000-000000000001', 'reservation', 10, 'Reserva imposible');
    raise exception 'FALLO: se permitió reservar más de lo disponible';
  exception when others then
    if sqlerrm not like '%insuficiente%' then raise; end if;
  end;
  raise notice 'OK 4b: reservas respetan el disponible';
end $$;

-- ---------- 5. Pedido: número automático + historial de estados ----------
insert into public.customers (id, name, phone) values
  ('30000000-0000-0000-0000-000000000001', 'Elena Juni', '+18095551234');

insert into public.orders (id, store_id, customer_id, customer_name, customer_phone,
                           items_subtotal, shipping, total, created_by)
values ('40000000-0000-0000-0000-000000000001',
        (select id from public.stores where code = 'otherlevel'),
        '30000000-0000-0000-0000-000000000001', 'Elena Juni', '+18095551234',
        2450, 200, 2650, '00000000-0000-0000-0000-000000000001');

insert into public.order_items (order_id, product_id, variant_id, product_name, variant_label, unit_price, qty, total)
values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001', 'Midnight Tee', 'Negro / M', 2450, 1, 2450);

update public.orders set status = 'confirmed' where id = '40000000-0000-0000-0000-000000000001';
update public.orders set status = 'paid', payment_method = 'whatsapp', payment_registered_at = now()
  where id = '40000000-0000-0000-0000-000000000001';

do $$
declare o record; h int;
begin
  select * into o from public.orders where id = '40000000-0000-0000-0000-000000000001';
  if o.number !~ '^OL-\d{4}-\d{4}$' then
    raise exception 'FALLO: número de pedido inválido: %', o.number;
  end if;
  select count(*) into h from public.order_status_history where order_id = o.id;
  if h <> 3 then raise exception 'FALLO: historial esperado 3 estados, hay %', h; end if;
  if (select total_spent from public.customers where id = o.customer_id) <> 2650 then
    raise exception 'FALLO: total_spent del cliente no se actualizó';
  end if;
  raise notice 'OK 5: pedido % con historial y estadísticas de cliente', o.number;
end $$;

-- ---------- 6. Catálogo por tienda + deletedIds del contrato BD ----------
do $$
declare cat jsonb; prod jsonb;
begin
  cat := public.get_store_catalog('blue-diamond');
  if jsonb_array_length(cat->'products') <> 1 then
    raise exception 'FALLO: catálogo BD esperaba 1 producto, hay %', jsonb_array_length(cat->'products');
  end if;
  prod := cat->'products'->0;
  if (prod->>'name') <> 'Midnight Tee' or (prod->>'price')::numeric <> 2450
     or (prod->>'category') <> 'oversized' or (prod->>'stock')::int <> 5 then
    raise exception 'FALLO: forma del producto incorrecta: %', prod;
  end if;
  if (cat->'deletedIds') <> '[]'::jsonb then
    raise exception 'FALLO: deletedIds debía ser [], es %', cat->'deletedIds';
  end if;
  raise notice 'OK 6a: catálogo por tienda con forma del contrato BD';

  -- ocultar la publicación en blue-diamond → producto desaparece y su
  -- legacy_bd_id (12) pasa a deletedIds para ocultar el hardcodeado
  update public.product_store_publications set status = 'hidden'
   where product_id = '10000000-0000-0000-0000-000000000001'
     and store_id = (select id from public.stores where code = 'blue-diamond');

  cat := public.get_store_catalog('blue-diamond');
  if jsonb_array_length(cat->'products') <> 0 then
    raise exception 'FALLO: producto oculto sigue en catálogo';
  end if;
  if cat->'deletedIds' <> '[12]'::jsonb then
    raise exception 'FALLO: deletedIds esperaba [12], es %', cat->'deletedIds';
  end if;

  cat := public.get_store_catalog('otherlevel');
  if jsonb_array_length(cat->'products') <> 1 then
    raise exception 'FALLO: el producto debía seguir publicado en otherlevel';
  end if;
  raise notice 'OK 6b: ocultar por tienda funciona y emite deletedIds';
end $$;

-- ---------- 7. RLS: usuario sin rol no ve nada; anon solo el RPC ----------
do $$
declare n int;
begin
  -- usuario 3: registrado pero sin rol asignado
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000003', 'extranio@x.do');
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
  set local role authenticated;
  select count(*) into n from public.products;
  if n <> 0 then raise exception 'FALLO: usuario sin rol puede ver % productos', n; end if;
  begin
    insert into public.products (name, slug, price) values ('Hack', 'hack', 1);
    raise exception 'FALLO: usuario sin rol pudo crear un producto';
  exception when sqlstate '42501' then null;
  end;
  reset role;
  raise notice 'OK 7a: RLS bloquea a usuarios sin rol';
end $$;

do $$
declare cat jsonb; n int;
begin
  perform set_config('request.jwt.claim.sub', '', false);
  set local role anon;
  cat := public.get_store_catalog('otherlevel');
  if jsonb_array_length(cat->'products') <> 1 then
    raise exception 'FALLO: anon no pudo leer el catálogo público';
  end if;
  begin
    select count(*) into n from public.products;
    raise exception 'FALLO: anon puede leer la tabla products directamente';
  exception when sqlstate '42501' then null;
  end;
  reset role;
  raise notice 'OK 7b: anon consume el catálogo sin acceso a tablas';
end $$;

-- ---------- 8. Auditoría inmutable y completa ----------
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
  select count(*) into n from public.audit_logs
   where entity in ('products','product_variants','product_store_publications','orders','user_roles');
  if n < 8 then raise exception 'FALLO: auditoría incompleta (% filas)', n; end if;

  set local role authenticated;
  begin
    delete from public.audit_logs;
    raise exception 'FALLO: se pudo borrar la auditoría';
  exception when sqlstate '42501' then null;
  end;
  begin
    update public.audit_logs set action = 'X' where true;
    raise exception 'FALLO: se pudo alterar la auditoría';
  exception when sqlstate '42501' then null;
  end;
  reset role;
  raise notice 'OK 8: auditoría poblada e inmutable';
end $$;

select 'SMOKE TEST COMPLETO: TODO OK' as resultado;
