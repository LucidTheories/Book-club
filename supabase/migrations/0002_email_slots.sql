-- ============================================================================
-- Book Club: "sign-in links left this hour" counter
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
--
-- Supabase's free email sender allows a few sign-in emails per hour. Supabase
-- doesn't publish how many are left, so this counts the emails its auth server
-- logged in the last hour. It returns only numbers and a time: no names or emails.
--
-- If you change the limit in Authentication → Rate Limits (or add your own email
-- service), change the 2 below to match.
-- ============================================================================

create or replace function public.email_slots()
returns table (used int, slot_limit int, next_free_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with settings as (select 2 as hourly_limit),
  recent as (
    select created_at
    from auth.audit_log_entries
    where created_at > now() - interval '1 hour'
      and payload ->> 'action' in (
        'user_confirmation_requested',  -- link for a new person
        'user_recovery_requested',      -- link for someone who already has an account
        'user_invited',
        'user_reauthenticate_requested'
      )
  ),
  counted as (select count(*)::int as used from recent)
  select
    counted.used,
    settings.hourly_limit,
    -- When the next slot opens: the email whose hour runs out first and would
    -- bring us back under the limit.
    (select r.created_at + interval '1 hour'
       from recent r
       order by r.created_at
       offset greatest(counted.used - settings.hourly_limit, 0)
       limit 1)
  from counted, settings;
$$;

revoke execute on function public.email_slots() from public;
grant execute on function public.email_slots() to anon, authenticated;
