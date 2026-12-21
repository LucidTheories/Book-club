-- ============================================================================
-- The buddy room: your ZIP code for the weather outside the window (only you
-- can see it), and reading glasses and rosy cheeks that every buddy starts with.
-- ============================================================================

create table public.room_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  zip text check (zip is null or zip ~ '^[0-9]{5}$'),
  updated_at timestamptz not null default now()
);

alter table public.room_settings enable row level security;
create policy "room settings: only you" on public.room_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.room_settings from anon, authenticated;
grant select, insert (zip), update (zip), delete on public.room_settings to authenticated;

create trigger room_settings_touch before update on public.room_settings
  for each row execute function public.touch_updated_at();

-- Every buddy can wear the starter glasses and rosy cheeks without unlocking them first.
create or replace function public.set_buddy_equipped(p_items text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'You need to be signed in.'; end if;
  if exists (
    select 1 from unnest(coalesce(p_items, '{}')) as i
    where i not in ('glasses', 'rosy_cheeks')
      and i not in (select cosmetic from public.buddy_unlocks where user_id = uid)
  ) then
    raise exception 'Your buddy can only wear things you''ve unlocked.';
  end if;
  update public.buddies set equipped = coalesce(p_items, '{}') where user_id = uid;
end;
$$;

-- Rosy cheeks are on by default (they used to be part of every buddy), and can be taken off.
alter table public.buddies alter column equipped set default '{rosy_cheeks}';
update public.buddies set equipped = array_append(equipped, 'rosy_cheeks')
  where not ('rosy_cheeks' = any (equipped)) and cardinality(equipped) < 8;
