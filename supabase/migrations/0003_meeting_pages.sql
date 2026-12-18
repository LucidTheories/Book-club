-- ============================================================================
-- Book Club: pages per meeting (for "about 45 pages · about 1 h 10 min")
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- ============================================================================

alter table public.meetings
  add column if not exists pages int check (pages is null or pages between 1 and 100000);

-- The host may correct the page count when editing a meeting.
grant update (pages) on public.meetings to authenticated;

-- Same as before, but also saves each meeting's page count.
create or replace function public.create_club(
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
    insert into public.meetings (club_id, number, meet_date, reading, detail, pages)
    values (new_id, (m ->> 'number')::int, (m ->> 'meet_date')::date, m ->> 'reading',
            m ->> 'detail', nullif(m ->> 'pages', '')::int);
  end loop;

  return new_id;
end;
$$;

revoke execute on function public.create_club(text, text, text, text, text, text, int, text, int, text[], date, int, int, jsonb) from public, anon;
grant execute on function public.create_club(text, text, text, text, text, text, int, text, int, text[], date, int, int, jsonb) to authenticated;
