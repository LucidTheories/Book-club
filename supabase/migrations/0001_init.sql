-- ============================================================================
-- Book Club: database tables + row-level security (RLS)
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run on a fresh project once.
-- ============================================================================

-- ---------- Tables ----------------------------------------------------------

-- One row per signed-in person: the name other members see.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  host_id uuid not null references auth.users (id) on delete cascade,
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  book_title text not null check (char_length(book_title) between 1 and 300),
  book_author text check (char_length(book_author) <= 200),
  cover_url text check (cover_url is null or cover_url like 'https://covers.openlibrary.org/%'),
  ol_work_key text,
  ol_edition_key text,
  page_count int check (page_count is null or page_count > 0),
  split_mode text not null check (split_mode in ('chapters', 'pages')),
  unit_total int not null check (unit_total between 1 and 100000),
  chapter_names text[] not null default '{}',
  start_date date not null,
  weeks int not null check (weeks between 1 and 104),
  weekday int not null check (weekday between 0 and 6),
  created_at timestamptz not null default now()
);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_members_user_idx on public.club_members (user_id);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  number int not null check (number >= 1),
  meet_date date not null,
  reading text not null check (char_length(btrim(reading)) between 1 and 200),
  detail text check (char_length(detail) <= 400),
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (club_id, number)
);

-- A row here means "this person finished this meeting's reading".
create table public.progress (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  done_at timestamptz not null default now(),
  primary key (meeting_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_meeting_idx on public.comments (meeting_id, created_at);

-- ---------- Helper functions used by the security rules ---------------------
-- "security definer" lets them look at club_members without tripping over the
-- very rules they help enforce. They only ever answer yes/no about the caller.

create function public.is_member(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club and user_id = (select auth.uid())
  );
$$;

create function public.is_host(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club and user_id = (select auth.uid()) and role = 'host'
  );
$$;

create function public.is_meeting_member(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
    join public.club_members cm on cm.club_id = m.club_id
    where m.id = p_meeting and cm.user_id = (select auth.uid())
  );
$$;

create function public.is_meeting_host(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
    join public.club_members cm on cm.club_id = m.club_id
    where m.id = p_meeting and cm.user_id = (select auth.uid()) and cm.role = 'host'
  );
$$;

create function public.shares_club(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_members a
    join public.club_members b on a.club_id = b.club_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

-- ---------- Row-level security ---------------------------------------------

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.meetings enable row level security;
alter table public.progress enable row level security;
alter table public.comments enable row level security;

-- Profiles: see yourself and people in your clubs; edit only yourself.
create policy "profiles: read self and clubmates" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.shares_club(id));
create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Clubs: members read; host renames or deletes. Creating goes through create_club().
create policy "clubs: members read" on public.clubs
  for select to authenticated using (public.is_member(id));
create policy "clubs: host updates" on public.clubs
  for update to authenticated using (public.is_host(id)) with check (public.is_host(id));
create policy "clubs: host deletes" on public.clubs
  for delete to authenticated using (public.is_host(id));

-- Members: members see each other. You may leave; the host may remove members.
-- Joining goes through join_club().
create policy "members: members read" on public.club_members
  for select to authenticated using (public.is_member(club_id));
create policy "members: leave or host removes" on public.club_members
  for delete to authenticated
  using (role = 'member' and (user_id = (select auth.uid()) or public.is_host(club_id)));

-- Meetings: members read; only the host edits dates, reading and "done".
create policy "meetings: members read" on public.meetings
  for select to authenticated using (public.is_member(club_id));
create policy "meetings: host updates" on public.meetings
  for update to authenticated using (public.is_host(club_id)) with check (public.is_host(club_id));

-- Progress: members see everyone's ticks; you tick and untick only your own.
create policy "progress: members read" on public.progress
  for select to authenticated using (public.is_meeting_member(meeting_id));
create policy "progress: tick own" on public.progress
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_meeting_member(meeting_id));
create policy "progress: untick own" on public.progress
  for delete to authenticated using (user_id = (select auth.uid()));

-- Comments: members read and post as themselves; delete your own (host can tidy up).
create policy "comments: members read" on public.comments
  for select to authenticated using (public.is_meeting_member(meeting_id));
create policy "comments: post as self" on public.comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_meeting_member(meeting_id));
create policy "comments: delete own or host" on public.comments
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_meeting_host(meeting_id));

-- ---------- Table permissions (which columns can change at all) -------------
-- Signed-out visitors ("anon") get nothing. Signed-in users get only what the
-- app needs; RLS above then decides which rows.

revoke all on public.profiles, public.clubs, public.club_members,
              public.meetings, public.progress, public.comments
  from anon, authenticated;

grant select on public.profiles, public.clubs, public.club_members,
                public.meetings, public.progress, public.comments
  to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (name) on public.clubs to authenticated;
grant delete on public.clubs to authenticated;
grant delete on public.club_members to authenticated;
grant update (meet_date, reading, detail, is_done) on public.meetings to authenticated;
grant insert (meeting_id), delete on public.progress to authenticated;
grant insert (meeting_id, body), delete on public.comments to authenticated;

-- ---------- Actions that need several steps at once -------------------------

-- New sign-ups get a profile named after the start of their email.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(split_part(new.email, '@', 1), ''), 'Reader'), 40))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- A random 6-character code without look-alike characters (no 0/O, 1/I/L).
create function public.new_join_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  code text;
begin
  loop
    bytes := uuid_send(gen_random_uuid());
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.clubs where join_code = code);
  end loop;
  return code;
end;
$$;

-- Create a club, make the caller its host, and add all meetings in one go.
-- p_meetings looks like: [{"number":1,"meet_date":"2027-01-06","reading":"Chapters 1–15","detail":null}, …]
create function public.create_club(
  p_name text,
  p_book_title text,
  p_book_author text,
  p_cover_url text,
  p_ol_work_key text,
  p_ol_edition_key text,
  p_page_count int,
  p_split_mode text,
  p_unit_total int,
  p_chapter_names text[],
  p_start_date date,
  p_weeks int,
  p_weekday int,
  p_meetings jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  new_id uuid;
  m jsonb;
begin
  if uid is null then
    raise exception 'You need to be signed in.';
  end if;
  if jsonb_typeof(p_meetings) <> 'array'
     or jsonb_array_length(p_meetings) < 1
     or jsonb_array_length(p_meetings) > 100 then
    raise exception 'A club needs between 1 and 100 meetings.';
  end if;
  if (select count(*) from public.clubs where host_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'That is a lot of clubs for one day. Try again tomorrow.';
  end if;

  insert into public.clubs (
    name, host_id, join_code, book_title, book_author, cover_url, ol_work_key,
    ol_edition_key, page_count, split_mode, unit_total, chapter_names,
    start_date, weeks, weekday
  ) values (
    btrim(p_name), uid, public.new_join_code(), p_book_title, p_book_author, p_cover_url,
    p_ol_work_key, p_ol_edition_key, p_page_count, p_split_mode, p_unit_total,
    coalesce(p_chapter_names[1:2000], '{}'), p_start_date, p_weeks, p_weekday
  ) returning id into new_id;

  insert into public.club_members (club_id, user_id, role) values (new_id, uid, 'host');

  for m in select * from jsonb_array_elements(p_meetings) loop
    insert into public.meetings (club_id, number, meet_date, reading, detail)
    values (new_id, (m ->> 'number')::int, (m ->> 'meet_date')::date, m ->> 'reading', m ->> 'detail');
  end loop;

  return new_id;
end;
$$;

-- Join a club with its code. Returns the club id (or an error for a wrong code).
create function public.join_club(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  target uuid;
begin
  if uid is null then
    raise exception 'You need to be signed in.';
  end if;
  select id into target from public.clubs where join_code = upper(btrim(p_code));
  if target is null then
    raise exception 'No club has that code. Check it and try again.';
  end if;
  insert into public.club_members (club_id, user_id, role)
  values (target, uid, 'member')
  on conflict (club_id, user_id) do nothing;
  return target;
end;
$$;

-- Lets someone holding an invite link see what they're joining, before joining.
create function public.club_preview(p_code text)
returns table (name text, book_title text, book_author text, cover_url text, member_count int)
language sql stable security definer set search_path = '' as $$
  select c.name, c.book_title, c.book_author, c.cover_url,
         (select count(*)::int from public.club_members cm where cm.club_id = c.id)
  from public.clubs c
  where c.join_code = upper(btrim(p_code))
    and (select auth.uid()) is not null;
$$;

-- Only signed-in users may call our functions.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_member(uuid), public.is_host(uuid), public.is_meeting_member(uuid),
  public.is_meeting_host(uuid), public.shares_club(uuid),
  public.create_club(text, text, text, text, text, text, int, text, int, text[], date, int, int, jsonb),
  public.join_club(text), public.club_preview(text)
  to authenticated;
