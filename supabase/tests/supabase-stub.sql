-- A tiny stand-in for the parts of Supabase our migration relies on, so the
-- security rules can be tested in a plain local Postgres. Not used in production.
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
-- Same behaviour as Supabase's auth.uid(): the "sub" of the signed-in user's token.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;
-- Supabase's auth server logs each email it sends here.
create table auth.audit_log_entries (
  instance_id uuid, id uuid primary key default gen_random_uuid(),
  payload json, created_at timestamptz default now(), ip_address varchar(64) default ''
);
