-- Guest accounts: a guest picks a name on the login page, which Supabase
-- stores in the new user's metadata. Use it as their display name.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(new.email, '@', 1), ''),
    'Reader'), 40))
  on conflict (id) do nothing;
  return new;
end;
$$;
