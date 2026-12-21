-- Row-level security tests. Run with: npm run test:rls
-- Three pretend people: Hana the host, Milo the member, Sam the stranger.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

-- ---------- test helpers ----------
create schema t;
grant usage on schema t to anon, authenticated;

create function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAIL - %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- Runs a statement and passes only if it is refused with an error.
create function t.refused(stmt text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok - % (refused: %)', msg, sqlerrm;
    return;
  end;
  raise exception 'FAIL - % (it was allowed)', msg;
end $$;

-- Runs a statement and returns how many rows it changed (RLS hides rows -> 0).
create function t.changed(stmt text) returns int language plpgsql as $$
declare n int;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on all functions in schema t to anon, authenticated;

-- ---------- people ----------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'hana@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'milo@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'sam@example.com');

select t.ok((select count(*) from public.profiles) = 3, 'a profile is created for each new user');
select t.ok((select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 'hana',
            'profile name comes from the email');

-- ========== Hana creates a club ==========
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', false);
set role authenticated;

select public.create_club(
  'Cozy Readers', 'Dune', 'Frank Herbert', 'https://covers.openlibrary.org/b/id/1-M.jpg',
  'OL893415W', 'OL2M', 604, 'chapters', 30, array['One','Two'], '2027-01-06', 4, 3,
  '[{"number":1,"meet_date":"2027-01-06","reading":"Chapters 1–10"},
    {"number":2,"meet_date":"2027-01-13","reading":"Chapters 11–20"},
    {"number":3,"meet_date":"2027-01-27","reading":"Chapters 21–30"}]'::jsonb
) as club_id \gset
select join_code from public.clubs where id = :'club_id' \gset
select id as m1 from public.meetings where club_id = :'club_id' and number = 1 \gset

select t.ok(:'join_code' ~ '^[A-Z0-9]{6}$', 'club gets a 6-character join code');
select t.ok((select count(*) from public.meetings where club_id = :'club_id') = 3, 'host sees the 3 meetings');
select t.ok((select role from public.club_members where club_id = :'club_id') = 'host', 'creator is the host');
select t.refused($$insert into public.clubs (name, host_id, join_code, book_title, split_mode, unit_total, start_date, weeks, weekday)
                   values ('x', '11111111-1111-1111-1111-111111111111', 'AAAAAA', 'x', 'pages', 1, '2027-01-01', 1, 1)$$,
                 'clubs cannot be inserted directly, only via create_club');
select t.refused($$select public.create_club('x','x',null,null,null,null,null,'pages',5,'{}','2027-01-01',1,1,'[]'::jsonb)$$,
                 'create_club needs at least one meeting');
select t.refused($$select public.create_club('x','x',null,'https://evil.example/x.jpg',null,null,null,'pages',5,'{}','2027-01-01',1,1,
                   '[{"number":1,"meet_date":"2027-01-01","reading":"Pages 1–5"}]'::jsonb)$$,
                 'cover images must come from Open Library');
reset role;

-- ========== Sam, a stranger, tries to snoop ==========
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333"}', false);
set role authenticated;

select t.ok((select count(*) from public.clubs) = 0, 'stranger sees no clubs');
select t.ok((select count(*) from public.meetings) = 0, 'stranger sees no meetings');
select t.ok((select count(*) from public.club_members) = 0, 'stranger sees no members');
select t.ok((select count(*) from public.profiles) = 1, 'stranger sees only their own profile');
select t.ok(t.changed(format($$update public.meetings set is_done = true where id = %L$$, :'m1')) = 0,
            'stranger cannot mark a meeting done');
select t.ok(t.changed(format($$update public.clubs set name = 'hacked' where id = %L$$, :'club_id')) = 0,
            'stranger cannot rename the club');
select t.ok(t.changed(format($$delete from public.clubs where id = %L$$, :'club_id')) = 0,
            'stranger cannot delete the club');
select t.refused(format($$insert into public.progress (meeting_id) values (%L)$$, :'m1'),
                 'stranger cannot tick a meeting');
select t.refused(format($$insert into public.comments (meeting_id, body) values (%L, 'hi')$$, :'m1'),
                 'stranger cannot comment');
select t.refused(format($$insert into public.club_members (club_id, user_id) values (%L, '33333333-3333-3333-3333-333333333333')$$, :'club_id'),
                 'stranger cannot add themselves to club_members directly');
select t.refused($$select public.join_club('ZZZZZZ')$$, 'a wrong join code is refused');
select t.ok((select count(*) from public.club_preview('ZZZZZZ')) = 0, 'preview with a wrong code shows nothing');
select t.ok((select name from public.club_preview(:'join_code')) = 'Cozy Readers',
            'preview with the right code shows the club name (for the invite page)');
reset role;

-- ========== Milo joins with the code ==========
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', false);
set role authenticated;

select t.ok((select count(*) from public.clubs) = 0, 'before joining, Milo sees nothing');
select t.ok(public.join_club(lower(' ' || :'join_code' || ' ')) = :'club_id'::uuid, 'join_club works (case and spaces ignored)');
select t.ok(public.join_club(:'join_code') = :'club_id'::uuid, 'joining twice is harmless');
select t.ok((select count(*) from public.clubs) = 1, 'member sees the club');
select t.ok((select count(*) from public.meetings) = 3, 'member sees the same schedule');
select t.ok((select count(*) from public.club_members) = 2, 'member sees who is in the club');
select t.ok((select count(*) from public.profiles) = 2, 'member sees clubmates'' names');
select t.ok((select role from public.club_members where user_id = '22222222-2222-2222-2222-222222222222') = 'member',
            'joiner is a member, not a host');

-- ticking
select t.ok(t.changed(format($$insert into public.progress (meeting_id) values (%L)$$, :'m1')) = 1, 'member ticks their reading');
select t.ok((select user_id from public.progress) = '22222222-2222-2222-2222-222222222222', 'the tick is saved as Milo');
select t.refused(format($$insert into public.progress (meeting_id, user_id) values (%L, '11111111-1111-1111-1111-111111111111')$$, :'m1'),
                 'member cannot tick for someone else');
-- host-only things
select t.ok(t.changed(format($$update public.meetings set is_done = true where id = %L$$, :'m1')) = 0,
            'member cannot mark a meeting done');
select t.ok(t.changed(format($$update public.meetings set meet_date = '2027-02-01' where id = %L$$, :'m1')) = 0,
            'member cannot change a meeting date');
select t.ok(t.changed(format($$update public.clubs set name = 'mine now' where id = %L$$, :'club_id')) = 0,
            'member cannot rename the club');
select t.ok(t.changed(format($$delete from public.club_members where user_id = '11111111-1111-1111-1111-111111111111'$$)) = 0,
            'member cannot remove the host');
select t.refused($$update public.club_members set role = 'host' where user_id = '22222222-2222-2222-2222-222222222222'$$,
                 'member cannot promote themselves to host');
-- comments
select t.ok(t.changed(format($$insert into public.comments (meeting_id, body) values (%L, 'Loved chapter 3!')$$, :'m1')) = 1,
            'member posts a comment');
select t.refused(format($$insert into public.comments (meeting_id, body, user_id) values (%L, 'fake', '11111111-1111-1111-1111-111111111111')$$, :'m1'),
                 'member cannot post as someone else');
reset role;

-- ========== Hana, the host ==========
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', false);
set role authenticated;

select t.ok((select count(*) from public.progress) = 1, 'host sees who has ticked');
select t.ok((select count(*) from public.comments) = 1, 'host sees the discussion');
select t.ok(t.changed(format($$update public.meetings set meet_date = '2027-01-07', reading = 'Chapters 1–12', is_done = true where id = %L$$, :'m1')) = 1,
            'host edits a meeting''s date and reading and marks it done');
select t.refused(format($$update public.meetings set club_id = gen_random_uuid() where id = %L$$, :'m1'),
                 'host cannot move a meeting to another club');
select t.refused(format($$update public.clubs set host_id = '33333333-3333-3333-3333-333333333333' where id = %L$$, :'club_id'),
                 'host cannot hand the club to a stranger by editing host_id');
select t.refused(format($$update public.clubs set join_code = 'AAAAAA' where id = %L$$, :'club_id'),
                 'join codes cannot be edited');
select t.ok(t.changed(format($$delete from public.progress where meeting_id = %L$$, :'m1')) = 0,
            'host cannot untick someone else''s reading');
select t.ok(t.changed($$delete from public.comments$$) = 1, 'host can remove a comment from the discussion');
reset role;

-- ========== Sam still sees nothing, even after activity ==========
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333"}', false);
set role authenticated;
select t.ok((select count(*) from public.progress) = 0, 'stranger sees no ticks');
select t.ok((select count(*) from public.comments) = 0, 'stranger sees no comments');
reset role;

-- ========== Signed-out visitors ==========
select set_config('request.jwt.claims', '', false);
set role anon;
select t.refused($$select * from public.clubs$$, 'signed-out visitors cannot read clubs');
select t.refused($$select * from public.meetings$$, 'signed-out visitors cannot read meetings');
select t.refused(format($$select public.join_club(%L)$$, :'join_code'), 'signed-out visitors cannot join');
select t.refused(format($$select * from public.club_preview(%L)$$, :'join_code'), 'signed-out visitors cannot preview');
reset role;

-- ========== Milo leaves ==========
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', false);
set role authenticated;
select t.ok(t.changed($$delete from public.club_members where user_id = '22222222-2222-2222-2222-222222222222'$$) = 1,
            'a member can leave');
select t.ok((select count(*) from public.clubs) = 0, 'after leaving, the club is hidden again');
reset role;

-- ========== Final check of what is really stored ==========
select t.ok((select is_done from public.meetings where id = :'m1') = true, 'stored: meeting 1 done (by host)');
select t.ok((select name from public.clubs where id = :'club_id') = 'Cozy Readers', 'stored: club name unchanged');
select t.ok((select host_id from public.clubs where id = :'club_id') = '11111111-1111-1111-1111-111111111111', 'stored: host unchanged');
select t.ok((select count(*) from public.meetings where meet_date = '2027-02-01') = 0, 'stored: no date changed by a member');



-- ========== Pages per meeting ==========
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', false);
set role authenticated;
select public.create_club('Page Turners', 'Emma', null, null, null, null, 300, 'chapters', 10, '{}', '2027-01-06', 2, 3,
  '[{"number":1,"meet_date":"2027-01-06","reading":"Chapters 1–5","pages":150},
    {"number":2,"meet_date":"2027-01-13","reading":"Chapters 6–10"}]'::jsonb) as club2 \gset
select t.ok((select pages from public.meetings where club_id = :'club2' and number = 1) = 150, 'create_club saves pages per meeting');
select t.ok((select pages from public.meetings where club_id = :'club2' and number = 2) is null, 'pages can be unknown');
select t.ok(t.changed(format($$update public.meetings set pages = 140 where club_id = %L and number = 1$$, :'club2')) = 1,
            'host can correct a meeting''s pages');
reset role;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333"}', false);
set role authenticated;
select t.ok(t.changed(format($$update public.meetings set pages = 1 where club_id = %L$$, :'club2')) = 0,
            'a stranger cannot change pages');
reset role;

-- ========== "Sign-in links left this hour" counter ==========
insert into auth.audit_log_entries (payload, created_at) values
  ('{"action":"user_recovery_requested","actor_username":"hana@example.com"}', now() - interval '50 minutes'),
  ('{"action":"user_confirmation_requested","actor_username":"new@example.com"}', now() - interval '10 minutes'),
  ('{"action":"user_recovery_requested"}', now() - interval '2 hours'),   -- too old: doesn't count
  ('{"action":"login"}', now() - interval '5 minutes');                    -- not an email: doesn't count
select set_config('request.jwt.claims', '', false);
set role anon;
select t.ok((select used from public.email_slots()) = 2, 'counter sees the 2 sign-in emails from the last hour');
select t.ok((select slot_limit from public.email_slots()) = 2, 'counter knows the hourly limit');
select t.ok((select next_free_at from public.email_slots()) between now() + interval '9 minutes' and now() + interval '11 minutes',
            'next slot frees when the 50-minute-old email turns an hour old');
select t.refused($$select * from auth.audit_log_entries$$, 'signed-out visitors cannot read the email log itself');
reset role;

-- ========== Guest accounts ==========
insert into auth.users (id, email, raw_user_meta_data) values
  ('55555555-5555-5555-5555-555555555555', null, '{"display_name":"  Bookworm Bea  "}'),
  ('66666666-6666-6666-6666-666666666666', null, '{}');
select t.ok((select display_name from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'Bookworm Bea',
            'a guest gets the name they typed');
select t.ok((select display_name from public.profiles where id = '66666666-6666-6666-6666-666666666666') = 'Reader',
            'a guest with no name is called Reader');
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","is_anonymous":true}', false);
set role authenticated;
select public.create_club('Guest Club', 'Bea', null, null, null, null, 100, 'pages', 100, '{}', '2027-01-06', 1, 3,
  '[{"number":1,"meet_date":"2027-01-06","reading":"Pages 1–100"}]'::jsonb) as gclub \gset
select t.ok((select role from public.club_members where club_id = :'gclub' and user_id = auth.uid()) = 'host', 'a guest can host a club');
insert into public.comments (meeting_id, body)
  select id, 'Hi from a guest' from public.meetings where club_id = :'gclub';
select t.ok((select count(*) from public.comments c join public.meetings m on m.id = c.meeting_id where m.club_id = :'gclub') = 1,
            'a guest can comment');
reset role;

-- ========== Reading buddies and bookcases ==========
select t.ok(public.buddy_level(0) = 1 and public.buddy_level(1) = 2 and public.buddy_level(2) = 3
            and public.buddy_level(3) = 3 and public.buddy_level(4) = 4 and public.buddy_level(6) = 5
            and public.buddy_level(9) = 6 and public.buddy_level(12) = 7 and public.buddy_level(16) = 8
            and public.buddy_level(19) = 8 and public.buddy_level(20) = 9,
            'levels: 1 book, 1 book, then 2, 2, 3, 3, then 4 books each');

-- Bea (guest) finishes her one-meeting club: the book goes on her bookcase by itself.
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","is_anonymous":true}', false);
set role authenticated;
insert into public.progress (meeting_id) select id from public.meetings where club_id = :'gclub';
select t.ok((select count(*) from public.shelf_books where club_id = :'gclub' and user_id = auth.uid()) = 1,
            'finishing every reading of a club book puts it on your bookcase');
select t.ok((select genres from public.shelf_books where club_id = :'gclub') is null, 'club books wait for their genres to be looked up');
reset role;

-- Hana picks a buddy and reads two books.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', false);
set role authenticated;
select t.ok(t.changed($$insert into public.buddies (kind, name) values ('pup', 'Biscuit')$$) = 1, 'you can pick a buddy');
select t.refused($$insert into public.buddies (user_id, kind, name) values ('22222222-2222-2222-2222-222222222222', 'owl', 'x')$$,
                 'you cannot pick a buddy for someone else');
select t.refused($$update public.buddies set kind = 'dragon'$$, 'only the five buddies exist');
select t.refused($$update public.buddies set equipped = '{crown}'$$, 'you cannot dress your buddy directly (only with set_buddy_equipped)');
select t.refused($$select public.claim_buddy_reward(2, 'wizard_hat')$$, 'no reward before reading a book');
insert into public.shelf_books (title, author, ol_work_key, genres, rating, review)
  values ('The Hobbit', 'J.R.R. Tolkien', 'OL262758W', '{fantasy,adventure}', 5, 'Cozy and brave.') returning id as hobbit \gset
insert into public.shelf_books (title, genres) values ('Emma', '{romance,classics}');
select t.refused($$insert into public.shelf_books (title, ol_work_key) values ('The Hobbit again', 'OL262758W')$$,
                 'the same book cannot go on your shelf twice');
select t.refused($$insert into public.shelf_books (title, genres) values ('x', '{cooking}')$$, 'genres must be known ones');
select t.refused(format($$insert into public.shelf_books (title, club_id) values ('x', %L)$$, :'club_id'),
                 'you cannot fake a finished club book');
select t.refused($$insert into public.shelf_books (title, user_id) values ('x', '22222222-2222-2222-2222-222222222222')$$,
                 'you cannot add books to someone else''s shelf');
select t.refused($$select public.claim_buddy_reward(3, 'top_hat')$$, 'rewards are picked in order');
select public.claim_buddy_reward(2, 'wizard_hat');
select public.claim_buddy_reward(3, 'flower_crown');
select t.ok((select count(*) from public.buddy_unlocks) = 2, 'two books, two level-ups, two rewards');
select t.refused($$select public.claim_buddy_reward(4, 'top_hat')$$, 'level 4 needs 4 books');
select t.refused($$insert into public.buddy_unlocks (user_id, level, cosmetic) values (auth.uid(), 9, 'crown')$$,
                 'rewards cannot be added directly');
select public.set_buddy_equipped('{wizard_hat}');
select t.ok((select equipped from public.buddies) = '{wizard_hat}', 'your buddy wears what you unlocked');
select t.refused($$select public.set_buddy_equipped('{top_hat}')$$, 'your buddy cannot wear things you have not unlocked');
insert into public.shelf_notes (book_id, body) values (:'hobbit', 'Secret: I cried at the end.');
select t.ok((select count(*) from public.shelf_notes) = 1, 'you can write private notes');
reset role;

-- Milo rejoins Hana's club and peeks at her bookcase.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', false);
set role authenticated;
select public.join_club(:'join_code');
select t.ok((select name from public.buddies where user_id = '11111111-1111-1111-1111-111111111111') = 'Biscuit', 'clubmates see your buddy');
select t.ok((select count(*) from public.shelf_books where user_id = '11111111-1111-1111-1111-111111111111') = 2, 'clubmates see your bookcase');
select t.ok((select review from public.shelf_books where id = :'hobbit') = 'Cozy and brave.', 'clubmates see your reviews');
select t.ok((select count(*) from public.buddy_unlocks where user_id = '11111111-1111-1111-1111-111111111111') = 2, 'clubmates see your rewards');
select t.ok((select count(*) from public.shelf_notes) = 0, 'clubmates never see your notes');
select t.ok(t.changed(format($$update public.shelf_books set review = 'meh' where id = %L$$, :'hobbit')) = 0,
            'clubmates cannot change your review');
select t.ok(t.changed(format($$delete from public.shelf_books where id = %L$$, :'hobbit')) = 0, 'clubmates cannot remove your books');
select t.refused(format($$insert into public.shelf_notes (book_id, body) values (%L, 'boo')$$, :'hobbit'),
                 'clubmates cannot write notes on your books');
-- Milo ticked meeting 1 earlier; ticking 2 and 3 finishes Dune.
insert into public.progress (meeting_id) select id from public.meetings where club_id = :'club_id' and number in (2, 3);
select t.ok((select ol_work_key from public.shelf_books where user_id = auth.uid() and club_id = :'club_id') = 'OL893415W',
            'Milo''s finished club book lands on his bookcase');
delete from public.progress where user_id = auth.uid() and meeting_id = :'m1';
insert into public.progress (meeting_id) values (:'m1');
select t.ok((select count(*) from public.shelf_books where user_id = auth.uid()) = 1, 'unticking and ticking again does not add it twice');
reset role;

-- Sam the stranger sees no buddies or bookcases.
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333"}', false);
set role authenticated;
select t.ok((select count(*) from public.buddies) = 0, 'strangers see no buddies');
select t.ok((select count(*) from public.shelf_books) = 0, 'strangers see no bookcases');
select t.ok((select count(*) from public.buddy_unlocks) = 0, 'strangers see no rewards');
select t.ok((select count(*) from public.shelf_notes) = 0, 'strangers see no notes');
reset role;
select t.ok((select count(*) from public.shelf_notes) = 1 and (select review from public.shelf_books where id = :'hobbit') = 'Cozy and brave.',
            'stored: Hana''s note and review are untouched');

-- ========== The buddy room ==========
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', false);
set role authenticated;
select public.set_buddy_equipped('{wizard_hat,glasses}');
select t.ok((select equipped from public.buddies) = '{wizard_hat,glasses}', 'every buddy can wear the starter glasses');
select public.set_buddy_equipped('{rosy_cheeks,glasses}');
select t.ok((select equipped from public.buddies) = '{rosy_cheeks,glasses}', 'every buddy can wear rosy cheeks');
select t.refused($$select public.set_buddy_equipped('{crown}')$$, 'other things still need unlocking');
select t.ok(t.changed($$insert into public.room_settings (zip) values ('90210')$$) = 1, 'you can save a ZIP code for your window');
select t.refused($$update public.room_settings set zip = 'hello'$$, 'ZIP codes must be 5 digits');
select t.refused($$insert into public.room_settings (user_id, zip) values ('22222222-2222-2222-2222-222222222222', '10001')$$,
                 'you cannot set someone else''s ZIP');
reset role;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', false);
set role authenticated;
select t.ok((select count(*) from public.room_settings) = 0, 'clubmates cannot see your ZIP code');
select t.ok(t.changed($$update public.room_settings set zip = '10001'$$) = 0, 'clubmates cannot change your ZIP code');
reset role;
select t.ok((select zip from public.room_settings where user_id = '11111111-1111-1111-1111-111111111111') = '90210', 'stored: ZIP unchanged');
