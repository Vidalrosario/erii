-- ============================================================
-- SOLO PARA VALIDACIÓN LOCAL (no ejecutar en Supabase).
-- Simula lo mínimo del entorno Supabase (auth, storage, roles)
-- para poder correr las migraciones y probarlas en un Postgres
-- normal. En Supabase real todo esto ya existe.
-- ============================================================

create schema if not exists auth;
create schema if not exists storage;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- auth.uid() lee el "claim" del JWT igual que PostgREST
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text,
  owner uuid,
  created_at timestamptz default now()
);

-- Roles de PostgREST
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;

-- Privilegios por defecto equivalentes a los de Supabase
grant usage on schema public to anon, authenticated;
alter default privileges in schema public
  grant all on tables to authenticated;
alter default privileges in schema public
  grant all on sequences to authenticated;
alter default privileges in schema public
  grant execute on functions to authenticated;
