-- Festival Survivor: leaderboard + cloud save + tester feedback.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run. Safe to run again.
--
-- Nobody can read or write the tables directly. The game only talks to the functions at the bottom,
-- and those functions do the checking (nickname filter, score sanity, size limits, rate limit).

create table if not exists public.scores (
  player     text not null,           -- random player code from the device; never returned to anyone
  venue      text not null,
  nickname   text not null,
  heady      int  not null,
  steps      int  not null,
  updated_at timestamptz not null default now(),
  primary key (player, venue)
);

create table if not exists public.saves (
  code       text primary key,        -- the sync code
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists scores_venue_heady on public.scores (venue, heady desc);

-- Tester feedback: bug reports and ideas sent from inside the game. Read them in Table Editor > feedback.
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  player     text not null,           -- the device's player code (tells two reports from one person apart)
  kind       text not null,           -- bug / idea / other
  message    text not null,
  contact    text,                    -- optional: how to reach them
  context    jsonb not null default '{}'::jsonb   -- where they were: venue, screen, stats, device, version
);
create index if not exists feedback_created on public.feedback (created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

-- Lock the tables down: row level security on, and no policies, so the public key can't touch them.
alter table public.scores enable row level security;
alter table public.saves  enable row level security;
revoke all on public.scores from anon, authenticated;
revoke all on public.saves  from anon, authenticated;

-- Is this nickname OK? (mirrors the filter in the game, as a second line of defense)
create or replace function public.fs_nick_ok(n text) returns boolean
language sql immutable as $$
  select
    n ~ '^[A-Z0-9 _.-]{2,10}$'
    and n ~ '[A-Z0-9]'
    and regexp_replace(translate(lower(n), '013457@$!', 'oieastaasi'), '[^a-z]', '', 'g')
        !~ '(fuck|shit|cunt|nigg|fagg|bitch|whore|slut|rape|nazi|hitler|kike|spic|chink|retard|tranny|pussy|penis|vagina|dildo|boob|blowjob|cock|dick|porn|molest|pedo|kkk|jizz|twat|wank|bastard|asshole)'
    and not exists (
      select 1 from regexp_split_to_table(translate(lower(n), '013457@$!', 'oieastaasi'), '[^a-z]+') as t(w)
      where w in ('ass','cum','fag','tit','tits','sex','anal','dyke','coon','gook','paki','homo','nig','piss','damn','crap','fu','wtf','stfu','kys')
    );
$$;

-- Post a score. One row per player per venue: it keeps your best, and you can change your nickname.
create or replace function public.submit_score(p_player text, p_venue text, p_nick text, p_heady int, p_steps int)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  min_steps int;
  prev      public.scores;
  best      int;
  rnk       int;
begin
  if p_player is null or p_player !~ '^[A-HJ-NP-Z2-9]{12}$' then raise exception 'Bad player code.'; end if;

  -- The show clock a night has to reach before it can end (matches the game's schedules).
  min_steps := case p_venue
    when 'diveBar' then 110 when 'theater' then 150 when 'amphitheater' then 170 when 'smallFest' then 150
    when 'bonnaroo' then 180 when 'dicks' then 235 when 'roskilde' then 190 else null end;
  if min_steps is null then raise exception 'Unknown venue.'; end if;

  p_nick := upper(trim(coalesce(p_nick, '')));
  if not public.fs_nick_ok(p_nick) then raise exception 'That nickname is not allowed.'; end if;

  -- Sanity: Heady is 0-100, and you can't finish a night faster than the show lasts.
  if p_heady is null or p_heady < 1 or p_heady > 100 then raise exception 'That score is not possible.'; end if;
  if p_steps is null or p_steps < min_steps or p_steps > 5000 then raise exception 'That score is not possible.'; end if;

  select * into prev from public.scores where player = p_player and venue = p_venue;
  if found and prev.updated_at > now() - interval '20 seconds' then raise exception 'Slow down a little.'; end if;

  -- Rough cap on how many scores one player can post per hour across all venues.
  if (select count(*) from public.scores where player = p_player and updated_at > now() - interval '1 hour') >= 12 then
    raise exception 'Slow down a little.';
  end if;

  insert into public.scores as s (player, venue, nickname, heady, steps, updated_at)
  values (p_player, p_venue, p_nick, p_heady, p_steps, now())
  on conflict (player, venue) do update
    set nickname = excluded.nickname,
        heady = greatest(s.heady, excluded.heady),
        steps = case when excluded.heady > s.heady then excluded.steps else s.steps end,
        updated_at = now();

  select heady into best from public.scores where player = p_player and venue = p_venue;
  select count(*) + 1 into rnk from public.scores where venue = p_venue and heady > best;
  return jsonb_build_object('rank', rnk, 'best', best);
end $$;

-- The leaderboard for one venue. Returns nicknames and scores only.
create or replace function public.top_scores(p_venue text, p_limit int default 20)
returns table (nickname text, heady int)
language sql security definer set search_path = public stable as $$
  select nickname, heady from public.scores
  where venue = p_venue
  order by heady desc, updated_at asc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- Cloud save: whoever has the code can read and write that save.
create or replace function public.put_save(p_code text, p_data jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_code is null or p_code !~ '^[A-HJ-NP-Z2-9]{12}$' then raise exception 'Bad sync code.'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 40000 then raise exception 'Save is too big.'; end if;
  insert into public.saves (code, data, updated_at) values (p_code, p_data, now())
  on conflict (code) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.get_save(p_code text)
returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare d jsonb;
begin
  if p_code is null or p_code !~ '^[A-HJ-NP-Z2-9]{12}$' then raise exception 'Bad sync code.'; end if;
  select data into d from public.saves where code = p_code;
  return d;
end $$;

-- Feedback: validated and rate limited (a report every 20s, 8 an hour per player), size capped.
create or replace function public.submit_feedback(p_player text, p_kind text, p_message text, p_contact text, p_context jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  recent int;
  last_at timestamptz;
begin
  if p_player is null or p_player !~ '^[A-HJ-NP-Z2-9]{12}$' then raise exception 'Bad player code.'; end if;
  if p_kind is null or p_kind not in ('bug', 'idea', 'other') then raise exception 'Pick bug, idea or other.'; end if;
  p_message := trim(coalesce(p_message, ''));
  if char_length(p_message) < 3 then raise exception 'Write a little more first.'; end if;
  if char_length(p_message) > 1500 then raise exception 'That message is too long.'; end if;
  p_contact := left(trim(coalesce(p_contact, '')), 120);
  if p_context is null or jsonb_typeof(p_context) <> 'object' or octet_length(p_context::text) > 6000 then p_context := '{}'::jsonb; end if;

  select max(created_at), count(*) filter (where created_at > now() - interval '1 hour') into last_at, recent
    from public.feedback where player = p_player;
  if last_at is not null and last_at > now() - interval '20 seconds' then raise exception 'Hang on a moment before sending another.'; end if;
  if recent >= 8 then raise exception 'That is plenty for now. Thanks!'; end if;

  insert into public.feedback (player, kind, message, contact, context) values (p_player, p_kind, p_message, nullif(p_contact, ''), p_context);
end $$;

revoke all on function public.submit_score(text, text, text, int, int) from public;
revoke all on function public.top_scores(text, int) from public;
revoke all on function public.put_save(text, jsonb) from public;
revoke all on function public.get_save(text) from public;
revoke all on function public.submit_feedback(text, text, text, text, jsonb) from public;
grant execute on function public.submit_score(text, text, text, int, int) to anon, authenticated;
grant execute on function public.top_scores(text, int) to anon, authenticated;
grant execute on function public.put_save(text, jsonb) to anon, authenticated;
grant execute on function public.get_save(text) to anon, authenticated;
grant execute on function public.submit_feedback(text, text, text, text, jsonb) to anon, authenticated;
