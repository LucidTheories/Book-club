-- ============================================================================
-- Reading buddies and bookcases.
--   buddies        : the buddy you picked (Bookworm, Blob, Owl, Pup or Kitty)
--   buddy_unlocks  : the reward you picked at each level-up
--   shelf_books    : books you've read (you add them, or finish a club book)
--   shelf_notes    : your private notes on a book (only you can see these)
-- Clubmates can peek at your buddy, bookcase and reviews, never your notes.
-- ============================================================================

create table public.buddies (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('bookworm', 'blob', 'owl', 'pup', 'kitty')),
  name text not null check (char_length(btrim(name)) between 1 and 24),
  equipped text[] not null default '{}' check (cardinality(equipped) <= 8),
  created_at timestamptz not null default now()
);

create table public.buddy_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  level int not null check (level between 2 and 1000),
  cosmetic text not null check (cosmetic ~ '^[a-z_]{1,30}$'),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, level),
  unique (user_id, cosmetic)
);

create table public.shelf_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  author text check (char_length(author) <= 200),
  cover_url text check (cover_url is null or cover_url like 'https://covers.openlibrary.org/%'),
  ol_work_key text check (ol_work_key is null or ol_work_key ~ '^OL[0-9]+W$'),
  pages int check (pages is null or pages between 1 and 100000),
  -- null means "not looked up yet" (club books get their genres filled in later)
  genres text[] check (genres is null or (cardinality(genres) <= 3 and genres <@
    array['fantasy','scifi','mystery','romance','horror','history','adventure','classics'])),
  rating int check (rating is null or rating between 1 and 5),
  review text check (char_length(review) <= 2000),
  finished_on date not null default current_date,
  club_id uuid references public.clubs (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, ol_work_key),
  unique (user_id, club_id)
);
create index shelf_books_user_idx on public.shelf_books (user_id, finished_on desc);

create table public.shelf_notes (
  book_id uuid primary key references public.shelf_books (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) <= 5000),
  updated_at timestamptz not null default now()
);

-- ---------- Security rules ---------------------------------------------------

alter table public.buddies enable row level security;
alter table public.buddy_unlocks enable row level security;
alter table public.shelf_books enable row level security;
alter table public.shelf_notes enable row level security;

create policy "buddies: read self and clubmates" on public.buddies
  for select to authenticated using (user_id = (select auth.uid()) or public.shares_club(user_id));
create policy "buddies: create own" on public.buddies
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "buddies: update own" on public.buddies
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "unlocks: read self and clubmates" on public.buddy_unlocks
  for select to authenticated using (user_id = (select auth.uid()) or public.shares_club(user_id));

create policy "shelf: read self and clubmates" on public.shelf_books
  for select to authenticated using (user_id = (select auth.uid()) or public.shares_club(user_id));
create policy "shelf: add own" on public.shelf_books
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "shelf: update own" on public.shelf_books
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "shelf: remove own" on public.shelf_books
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "notes: only you" on public.shelf_notes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.shelf_books b where b.id = book_id and b.user_id = (select auth.uid()))
  );

revoke all on public.buddies, public.buddy_unlocks, public.shelf_books, public.shelf_notes from anon, authenticated;
grant select on public.buddies, public.buddy_unlocks, public.shelf_books, public.shelf_notes to authenticated;
grant insert (kind, name), update (kind, name) on public.buddies to authenticated;
grant insert (title, author, cover_url, ol_work_key, pages, genres, rating, review, finished_on),
      update (genres, rating, review, finished_on), delete
  on public.shelf_books to authenticated;
grant insert (book_id, body), update (body), delete on public.shelf_notes to authenticated;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger shelf_notes_touch before update on public.shelf_notes
  for each row execute function public.touch_updated_at();

-- ---------- Levels -----------------------------------------------------------
-- The first two books each give a level, then levels take 2, 2, 3, 3 books,
-- and after that 4 books each. (src/lib/buddy.ts has the same rule.)
create function public.buddy_level(p_books int) returns int
language plpgsql immutable set search_path = '' as $$
declare
  steps constant int[] := array[1, 1, 2, 2, 3, 3];
  lvl int := 1;
  left_over int := greatest(coalesce(p_books, 0), 0);
  step int;
begin
  loop
    step := coalesce(steps[lvl], 4);
    exit when left_over < step;
    left_over := left_over - step;
    lvl := lvl + 1;
  end loop;
  return lvl;
end;
$$;

-- Pick your reward for the next level you've reached.
create function public.claim_buddy_reward(p_level int, p_cosmetic text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  reached int;
  next_level int;
begin
  if uid is null then raise exception 'You need to be signed in.'; end if;
  if not exists (select 1 from public.buddies where user_id = uid) then
    raise exception 'Pick a buddy first.';
  end if;
  reached := public.buddy_level((select count(*)::int from public.shelf_books where user_id = uid));
  next_level := coalesce((select max(level) from public.buddy_unlocks where user_id = uid), 1) + 1;
  if p_level <> next_level or p_level > reached then
    raise exception 'That reward isn''t ready yet. Read a few more books!';
  end if;
  insert into public.buddy_unlocks (user_id, level, cosmetic) values (uid, p_level, p_cosmetic);
exception when unique_violation then
  raise exception 'You already have that one.';
end;
$$;

-- Choose what your buddy wears, from the things you've unlocked.
create function public.set_buddy_equipped(p_items text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'You need to be signed in.'; end if;
  if exists (
    select 1 from unnest(coalesce(p_items, '{}')) as i
    where i not in (select cosmetic from public.buddy_unlocks where user_id = uid)
  ) then
    raise exception 'Your buddy can only wear things you''ve unlocked.';
  end if;
  update public.buddies set equipped = coalesce(p_items, '{}') where user_id = uid;
end;
$$;

-- Not too many books added by hand in one day.
create function public.limit_shelf_adds() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.club_id is null and (
    select count(*) from public.shelf_books
    where user_id = new.user_id and club_id is null and created_at > now() - interval '1 day'
  ) >= 40 then
    raise exception 'That''s a lot of books for one day! Try again tomorrow.';
  end if;
  return new;
end;
$$;
create trigger shelf_books_limit before insert on public.shelf_books
  for each row execute function public.limit_shelf_adds();

-- When you tick the last reading of a club book, it goes on your bookcase.
create function public.shelve_finished_club_book(p_user uuid, p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.meetings m where m.club_id = p_club)
     and not exists (
       select 1 from public.meetings m
       where m.club_id = p_club
         and not exists (select 1 from public.progress pr where pr.meeting_id = m.id and pr.user_id = p_user)
     ) then
    insert into public.shelf_books (user_id, title, author, cover_url, ol_work_key, pages, club_id)
    select p_user, c.book_title, c.book_author, c.cover_url,
           case when c.ol_work_key ~ '^OL[0-9]+W$' then c.ol_work_key end,
           case when c.page_count between 1 and 100000 then c.page_count end,
           c.id
    from public.clubs c where c.id = p_club
    on conflict do nothing;
  end if;
end;
$$;

create function public.on_progress_ticked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.shelve_finished_club_book(new.user_id, (select club_id from public.meetings where id = new.meeting_id));
  return new;
end;
$$;
create trigger progress_shelve_club_book after insert on public.progress
  for each row execute function public.on_progress_ticked();

-- Club books people already finished before today go on their bookcases too.
select public.shelve_finished_club_book(cm.user_id, cm.club_id) from public.club_members cm;

revoke execute on function public.buddy_level(int), public.claim_buddy_reward(int, text),
  public.set_buddy_equipped(text[]), public.limit_shelf_adds(), public.shelve_finished_club_book(uuid, uuid),
  public.on_progress_ticked(), public.touch_updated_at()
  from public, anon;
grant execute on function public.buddy_level(int), public.claim_buddy_reward(int, text),
  public.set_buddy_equipped(text[])
  to authenticated;
