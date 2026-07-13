-- ============================================================
-- OTHERLEVEL Control Center · 0001 — Esquema base
-- Base central multitienda: un producto existe UNA sola vez
-- y se publica por tienda vía product_store_publications.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.app_role as enum ('superadmin','admin','vendedor','editor','lectura');

create type public.product_status as enum ('draft','published','hidden','sold_out','archived');

create type public.publication_status as enum ('published','hidden','scheduled');

create type public.movement_type as enum (
  'purchase_in',        -- entrada de mercancía
  'sale',               -- venta
  'return',             -- devolución
  'damaged',            -- producto dañado
  'manual_correction',  -- corrección manual
  'reservation',        -- reserva
  'reservation_release' -- cancelación de reserva
);

create type public.order_status as enum (
  'new','pending_confirmation','confirmed','pending_payment','paid',
  'preparing','ready','shipped','delivered','cancelled','returned'
);

-- ---------- Tiendas ----------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,          -- 'blue-diamond' | 'otherlevel'
  name text not null,
  url text,
  theme jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Personas ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now()
);

-- ---------- Catálogo ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  short_description text,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  collection_id uuid references public.collections(id) on delete set null,
  tags text[] not null default '{}',
  main_color text,
  cost numeric(12,2) check (cost is null or cost >= 0),
  price numeric(12,2) not null check (price >= 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price >= 0),
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  is_new boolean not null default false,
  allow_backorder boolean not null default false,
  show_stock_public boolean not null default false,
  popular_score int not null default 50 check (popular_score between 0 and 100),
  -- id numérico del catálogo hardcodeado de Blue Diamond que este producto
  -- reemplaza u oculta (contrato {products, deletedIds} de la tienda 1)
  legacy_bd_id int unique,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index products_status_idx on public.products (status) where deleted_at is null;
create index products_category_idx on public.products (category_id);
create index products_name_trgm_idx on public.products using gin (to_tsvector('spanish', coalesce(name,'') || ' ' || coalesce(short_description,'')));

create table public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,          -- ruta en el bucket product-media
  thumb_path text,                     -- miniatura comprimida
  alt text,
  width int,
  height int,
  size_bytes int,
  sort_order int not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);
create index product_media_product_idx on public.product_media (product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color text not null default '',
  size text not null default '',
  sku text unique,
  barcode text,
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, color, size)
);
create index product_variants_product_idx on public.product_variants (product_id);
create index product_variants_low_stock_idx on public.product_variants (stock) where is_active;

create table public.product_store_publications (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  status public.publication_status not null default 'published',
  price_override numeric(12,2) check (price_override is null or price_override >= 0),
  sort_order int not null default 0,
  is_featured boolean not null default false,
  show_in_new boolean not null default true,
  published_at timestamptz default now(),
  scheduled_for timestamptz,
  slug_override text,
  sync_state text not null default 'ok' check (sync_state in ('ok','pending','error')),
  sync_error text,
  unique (product_id, store_id)
);
create index psp_store_idx on public.product_store_publications (store_id, status);

-- ---------- Inventario ----------
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  type public.movement_type not null,
  qty_before int not null,
  qty_after int not null,
  delta int not null,
  reason text not null,
  note text,
  order_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index inv_mov_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inv_mov_created_idx on public.inventory_movements (created_at desc);

-- ---------- Clientes ----------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  address jsonb not null default '{}'::jsonb,
  notes text,
  tags text[] not null default '{}',
  orders_count int not null default 0,
  total_spent numeric(12,2) not null default 0,
  last_order_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_phone_idx on public.customers (phone);

-- ---------- Pedidos ----------
create sequence public.order_number_seq;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  store_id uuid references public.stores(id),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  status public.order_status not null default 'new',
  items_subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  shipping numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  payment_method text,
  payment_registered_at timestamptz,
  address jsonb not null default '{}'::jsonb,
  notes text,
  assigned_to uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,     -- snapshot: el pedido conserva su historia
  variant_label text,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  qty int not null check (qty > 0),
  total numeric(12,2) not null
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references auth.users(id),
  note text,
  created_at timestamptz not null default now()
);
create index osh_order_idx on public.order_status_history (order_id, created_at);

-- ---------- Auditoría (inmutable) ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  actor_email text,
  action text not null,        -- INSERT | UPDATE | DELETE | acción de dominio
  entity text not null,        -- tabla o entidad afectada
  entity_id text,
  old_data jsonb,
  new_data jsonb,
  session_info jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- Notificaciones ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade, -- null = para todo el equipo
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------- Configuración ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
