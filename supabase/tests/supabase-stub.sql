-- A tiny stand-in for the parts of Supabase our migration relies on, so the
-- security rules can be tested in a plain local Postgres. Not used in production.
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text);
-- Same behaviour as Supabase's auth.uid(): the "sub" of the signed-in user's token.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;
