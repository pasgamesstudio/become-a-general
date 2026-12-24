-- =====================================================================
-- Become a General — schema PostgreSQL pentru Supabase (schema „bag”)
-- Rulează tot fișierul o singură dată în Supabase → SQL Editor → Run.
-- Poate fi rulat din nou fără să piardă date (create if not exists / create or replace).
--
-- Fiecare joc al studioului are schema lui (bag = Become A General).
-- Conturile (auth.users) sunt comune tuturor jocurilor.
-- După rulare: Project Settings → Data API → Exposed schemas → adaugă „bag”.
--
-- Principiu: jocul NU scrie direct în tabele. Totul trece prin funcții
-- SECURITY DEFINER, iar XP-ul se recalculează pe server din rezumatul meciului.
-- =====================================================================

create schema if not exists bag;
grant usage on schema bag to anon, authenticated;

-- ---------- tabele ----------
create table if not exists bag.players (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (name ~ '^[A-Za-z0-9_.-]{3,16}$'),
  xp          integer not null default 0 check (xp >= 0),
  matches     integer not null default 0,
  wins        integer not null default 0,
  kills       integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists players_name_uq on bag.players (lower(name));
create index if not exists players_xp_idx on bag.players (xp desc);

create table if not exists bag.matches (
  id           bigint generated always as identity primary key,
  player_id    uuid not null references bag.players(id) on delete cascade,
  played_at    timestamptz not null default now(),
  mode         text not null default 'solo' check (mode in ('solo', 'multi')),
  map_size     text,
  win          boolean not null default false,
  placement    integer not null,
  total        integer not null,
  kills        integer not null default 0,
  survived_sec integer not null default 0,
  quit         boolean not null default false,
  gain         integer not null,
  penalty      integer not null,
  xp_before    integer not null,
  xp_after     integer not null,
  details      jsonb
);
-- campania salvează și ea un rând în matches (pentru clasamentul săptămânal)
alter table bag.matches drop constraint if exists matches_mode_check;
alter table bag.matches add constraint matches_mode_check check (mode in ('solo', 'multi', 'campaign'));

-- campania: nivelul la care a ajuns jucătorul, banii și ce a cumpărat în cartierul general (items: {"land":1,"fitness":3,...})
create table if not exists bag.campaign (
  player_id   uuid primary key references bag.players(id) on delete cascade,
  level       integer not null default 1 check (level >= 1),
  money       integer not null default 0 check (money >= 0),
  items       jsonb not null default '{}'::jsonb,
  missions    integer not null default 0,
  last_at     timestamptz,
  updated_at  timestamptz not null default now()
);
alter table bag.campaign enable row level security;
drop policy if exists campaign_read on bag.campaign;
create policy campaign_read on bag.campaign for select using (player_id = auth.uid());

create index if not exists matches_player_idx on bag.matches (player_id, played_at desc);
create index if not exists matches_week_idx   on bag.matches (played_at, player_id);

-- ---------- securitate la nivel de rând ----------
alter table bag.players enable row level security;
alter table bag.matches enable row level security;

drop policy if exists players_read on bag.players;
create policy players_read on bag.players for select using (true);          -- numele și XP-ul sunt publice (clasament)
drop policy if exists matches_own on bag.matches;
create policy matches_own on bag.matches for select using (auth.uid() = player_id);  -- fiecare își vede doar meciurile
-- Nu există politici de insert/update/delete: scrierile se fac doar prin funcțiile de mai jos.

-- ---------- grade ----------
create or replace function bag.bag_rank_thresholds() returns int[]
language sql immutable as $$
  select array[0,500,1500,3500,6500,11000,17000,25000,35000,47500,62500,80000,100000,125000,155000,187500,220000,250000]
$$;

-- indexul gradului, de la 0 (Soldat) la 17 (General)
create or replace function bag.bag_rank_index(p_xp int) returns int
language sql immutable as $$
  select coalesce(max(i)::int - 1, 0)
  from unnest(bag.bag_rank_thresholds()) with ordinality as t(x, i)
  where p_xp >= x
$$;

-- ---------- filtru de nume: cuvinte jignitoare sau nume care imită echipa (EN/RO, inclusiv 0/1/3/4/5/7 în loc de litere) ----------
create or replace function bag.name_ok(p_name text) returns boolean
language sql immutable as $$
  select not exists (
    select 1 from unnest(array[translate(lower(coalesce(p_name, '')), '013457@$', 'oieastas'),
                               translate(lower(coalesce(p_name, '')), '013457@$', 'oleastas')]) v
    where v ~ '(fuck|shit|bitch|cunt|nigg|fag|whore|slut|dick|pussy|rape|nazi|hitler|porn|pula|pizd|muie|futu|cacat|curv|labagi|coaie|jidan|tigan|admin|moderator|support|official|staff)')
$$;

-- ---------- jucător: creare automată (invitat) și schimbare nume ----------
create or replace function bag.ensure_player(p_name text default null)
returns bag.players
language plpgsql security definer set search_path = bag, pg_temp as $$
declare
  v_uid  uuid := auth.uid();
  v_row  players;
  v_name text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_row from players where id = v_uid;
  if found then return v_row; end if;

  v_name := case when p_name ~ '^[A-Za-z0-9_.-]{3,16}$' and bag.name_ok(p_name) then p_name
                 else 'Soldier-' || (1000 + floor(random() * 9000))::int end;
  for i in 1..20 loop
    begin
      insert into players (id, name) values (v_uid, v_name) returning * into v_row;
      return v_row;
    exception when unique_violation then
      select * into v_row from players where id = v_uid;          -- creat între timp de alt tab
      if found then return v_row; end if;
      v_name := 'Soldier-' || (1000 + floor(random() * 9000))::int; -- nume ocupat: încearcă altul
    end;
  end loop;
  raise exception 'could_not_create_player';
end $$;

create or replace function bag.set_player_name(p_name text)
returns bag.players
language plpgsql security definer set search_path = bag, pg_temp as $$
declare v_row players;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_name is null or p_name !~ '^[A-Za-z0-9_.-]{3,16}$' then raise exception 'bad_name'; end if;
  if not bag.name_ok(p_name) then raise exception 'name_blocked'; end if;
  begin
    update players set name = p_name, updated_at = now() where id = auth.uid() returning * into v_row;
  exception when unique_violation then
    raise exception 'name_taken';
  end;
  if v_row.id is null then raise exception 'no_player'; end if;
  return v_row;
end $$;

-- ---------- ștergerea contului (dreptul la ștergere, GDPR) ----------
-- Șterge profilul și meciurile (on delete cascade), apoi contul de login și emailul din auth.users.
create or replace function bag.delete_my_account()
returns text
language plpgsql security definer set search_path = bag, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  delete from bag.players where id = v_uid;
  begin
    delete from auth.users where id = v_uid;
    return 'deleted';
  exception when insufficient_privilege then
    return 'profile_deleted';   -- profilul e șters; contul de login se poate șterge manual din Authentication → Users
  end;
end $$;

-- ---------- meci: calculul XP pe server ----------
-- Aceleași reguli ca în src/progression.js. Valorile primite sunt plafonate (anti-trișare de bază).
create or replace function bag.submit_match(p jsonb)
returns jsonb
language plpgsql security definer set search_path = bag, pg_temp as $$
declare
  v_uid     uuid := auth.uid();
  v_p       players;
  v_win     boolean := coalesce((p->>'win')::boolean, false);
  v_quit    boolean := coalesce((p->>'quit')::boolean, false);
  v_total   int := least(greatest(coalesce((p->>'total')::int, 2), 2), 40);
  v_place   int;
  v_kills   int := least(greatest(coalesce((p->>'kills')::int, 0), 0), 40);
  v_heads   int := least(greatest(coalesce((p->>'headshots')::int, 0), 0), least(greatest(coalesce((p->>'kills')::int, 0), 0), 40));
  v_real    int := 0;   -- eliminări de jucători reali: le va trimite serverul de multiplayer (Faza 2)
  v_surv    int := least(greatest(coalesce((p->>'survived')::int, 0), 0), 1800);
  v_turrets int := least(greatest(coalesce((p->>'turrets')::int, 0), 0), 4);
  v_map     boolean := coalesce((p->>'map')::boolean, false);
  v_cache   boolean := coalesce((p->>'cache')::boolean, false);
  v_tank    boolean := coalesce((p->>'tank')::boolean, false);
  v_half    int;
  v_idx     int;
  v_before  int;
  v_gain    int := 0;
  v_base    int := 0;
  v_pen     int := 0;
  v_after   int;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_p from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if exists (select 1 from matches where player_id = v_uid and mode <> 'campaign' and played_at > now() - interval '45 seconds') then
    raise exception 'too_fast';
  end if;

  v_place := case when v_win then 1 else least(greatest(coalesce((p->>'place')::int, v_total), 1), v_total) end;
  v_half  := ceil(v_total / 2.0);
  v_before := v_p.xp;
  v_idx := bag_rank_index(v_before);

  if not v_quit then
    v_gain := 20 + v_surv / 10 + v_kills * 50 + v_heads * 25 + v_real * 100
            + case when v_win then 300
                   when v_place <= 3 then 100
                   when (case when v_total >= 20 then v_place <= 10 else v_place <= v_half end) then 50
                   else 0 end
            + case when v_map then 25 else 0 end
            + case when v_cache then 50 else 0 end
            + v_turrets * 40
            + case when v_tank then 30 else 0 end;
    v_gain := least(v_gain, 1000);
  end if;

  -- penalizare: dezertare 90; mort în prima jumătate a meciului (loc în a doua jumătate a clasamentului): <2 min 60, <4 min 30
  if v_quit then v_base := 90;
  elsif not v_win and v_place > v_half then
    v_base := case when v_surv < 120 then 60 when v_surv < 240 then 30 else 0 end;
  end if;
  -- recruți 0%, subofițeri 50%, ofițeri 100%, generali 150%
  v_pen := round(v_base * case when v_idx <= 2 then 0 when v_idx <= 7 then 0.5 when v_idx <= 13 then 1 else 1.5 end);

  -- protecția gradului: nu cobori sub pragul gradului avut înainte de meci (generalii pot pierde doar stele)
  v_after := greatest((bag_rank_thresholds())[v_idx + 1], v_before + v_gain - v_pen);

  insert into matches (player_id, mode, map_size, win, placement, total, kills, survived_sec, quit, gain, penalty, xp_before, xp_after, details)
  values (v_uid, 'solo', left(p->>'size', 10), v_win, v_place, v_total, v_kills, v_surv, v_quit, v_gain, v_pen, v_before, v_after,
          jsonb_build_object('map', v_map, 'cache', v_cache, 'turrets', v_turrets, 'tank', v_tank));

  update players
     set xp = v_after, matches = matches + 1, wins = wins + (case when v_win then 1 else 0 end), kills = kills + v_kills, updated_at = now()
   where id = v_uid
  returning * into v_p;

  return jsonb_build_object('gain', v_gain, 'penalty', v_pen, 'delta', v_gain - v_pen,
                            'xp_before', v_before, 'xp_after', v_after, 'player', to_jsonb(v_p));
end $$;

-- ---------- clasament ----------
-- p_kind: all (XP total) | week (XP net de luni 00:00 UTC) | wins | kills
create or replace function bag.bag_ranking(p_kind text)
returns table (pos bigint, player_id uuid, name text, xp int, value bigint)
language sql stable security definer set search_path = bag, pg_temp as $$
  with wk as (
    select m.player_id, sum(m.xp_after - m.xp_before)::bigint as d
    from matches m
    where p_kind = 'week' and m.played_at >= date_trunc('week', now())
    group by m.player_id
  ), base as (
    select p.id, p.name, p.xp,
           case p_kind when 'wins'  then p.wins::bigint
                       when 'kills' then p.kills::bigint
                       when 'week'  then wk.d
                       else p.xp::bigint end as value
    from players p
    left join wk on wk.player_id = p.id
    where p_kind <> 'week' or wk.player_id is not null
  )
  select rank() over (order by value desc, xp desc), id, name, xp, value
  from base
$$;

create or replace function bag.get_leaderboard(p_kind text default 'all', p_limit int default 50)
returns table (pos bigint, player_id uuid, name text, xp int, value bigint)
language sql stable security definer set search_path = bag, pg_temp as $$
  select * from bag_ranking(p_kind) order by pos, name limit least(greatest(p_limit, 1), 100)
$$;

create or replace function bag.get_my_position(p_kind text default 'all')
returns table (pos bigint, value bigint)
language sql stable security definer set search_path = bag, pg_temp as $$
  select r.pos, r.value from bag_ranking(p_kind) r where r.player_id = auth.uid()
$$;

-- ---------- campanie ----------
-- Aceleași reguli ca în src/campaign.js (recompense, XP, magazin). Banii și XP-ul se calculează aici, nu în browser.
create or replace function bag.camp_reward(p_level int)
returns int language sql immutable as $$ select 200 + 150 * greatest(p_level, 1) $$;

create or replace function bag.camp_catalog()
returns table (id text, cost int, req text[], rep boolean)
language sql immutable as $$
  values ('land', 300, '{}'::text[], false), ('jeep', 800, '{land}', false), ('barracks', 1500, '{jeep}', false),
         ('radio', 1200, '{barracks}', false), ('infirmary', 1600, '{barracks}', false), ('armory', 2200, '{barracks}', false),
         ('mg', 2800, '{armory}', false), ('range', 3000, '{armory}', false), ('sniper', 2400, '{range}', false), ('air', 3500, '{radio}', false),
         ('bunker', 4500, '{infirmary}', false), ('depot', 5000, '{range}', false), ('heliport', 7000, '{air}', false),
         ('fitness', 2000, '{bunker}', true), ('marks', 2500, '{range}', true)
$$;

create or replace function bag.camp_row()
returns bag.campaign
language plpgsql security definer set search_path = bag, pg_temp as $$
declare v_uid uuid := auth.uid(); v_c campaign;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from players where id = v_uid) then raise exception 'no_player'; end if;
  insert into campaign (player_id) values (v_uid) on conflict (player_id) do nothing;
  select * into v_c from campaign where player_id = v_uid for update;
  return v_c;
end $$;

create or replace function bag.get_campaign()
returns jsonb
language plpgsql security definer set search_path = bag, pg_temp as $$
declare v_c campaign;
begin
  v_c := camp_row();
  return jsonb_build_object('level', v_c.level, 'money', v_c.money, 'items', v_c.items);
end $$;

-- p: {level, win, kills, secs}. Câștig: doar nivelul curent, minim 25 s de joc; între două misiuni minim 30 s.
create or replace function bag.complete_mission(p jsonb)
returns jsonb
language plpgsql security definer set search_path = bag, pg_temp as $$
declare
  v_uid    uuid := auth.uid();
  v_c      campaign;
  v_p      players;
  v_level  int := coalesce((p->>'level')::int, 0);
  v_win    boolean := coalesce((p->>'win')::boolean, false);
  v_kills  int := least(greatest(coalesce((p->>'kills')::int, 0), 0), 40);
  v_heads  int := least(greatest(coalesce((p->>'headshots')::int, 0), 0), least(greatest(coalesce((p->>'kills')::int, 0), 0), 40));
  v_secs   int := greatest(coalesce((p->>'secs')::int, 0), 0);
  v_gain   int;
  v_money  int := 0;
  v_before int;
begin
  v_c := camp_row();
  if v_c.last_at is not null and v_c.last_at > now() - interval '30 seconds' then raise exception 'too_fast'; end if;
  if v_win and v_secs < 25 then raise exception 'too_fast'; end if;
  if v_level < 1 or v_level > v_c.level or (v_win and v_level <> v_c.level) then raise exception 'wrong_level'; end if;

  v_gain := case when v_win then least(1000, 150 + 25 * v_level + 25 * v_kills + 20 * v_heads) else least(300, 20 + 15 * v_kills + 10 * v_heads) end;
  if v_win then v_money := camp_reward(v_level); end if;

  update campaign
     set level = level + (case when v_win then 1 else 0 end), money = money + v_money, missions = missions + 1, last_at = now(), updated_at = now()
   where player_id = v_uid
  returning * into v_c;

  select * into v_p from players where id = v_uid for update;
  v_before := v_p.xp;
  update players set xp = xp + v_gain, matches = matches + 1, kills = kills + v_kills, updated_at = now()
   where id = v_uid returning * into v_p;

  insert into matches (player_id, mode, map_size, win, placement, total, kills, survived_sec, quit, gain, penalty, xp_before, xp_after, details)
  values (v_uid, 'campaign', null, v_win, v_level, v_level, v_kills, least(v_secs, 7200), false, v_gain, 0, v_before, v_p.xp,
          jsonb_build_object('level', v_level, 'money', v_money));

  return jsonb_build_object('gain', v_gain, 'money', v_money, 'xp_before', v_before, 'xp_after', v_p.xp, 'player', to_jsonb(v_p),
                            'campaign', jsonb_build_object('level', v_c.level, 'money', v_c.money, 'items', v_c.items));
end $$;

-- cumpără un obiect din cartierul general; prețul obiectelor repetabile crește de 1,5 ori la fiecare nivel
create or replace function bag.buy_item(p_item text)
returns jsonb
language plpgsql security definer set search_path = bag, pg_temp as $$
declare
  v_c     campaign;
  v_cat   record;
  v_have  int;
  v_price int;
begin
  v_c := camp_row();
  select * into v_cat from camp_catalog() c where c.id = p_item;
  if not found then raise exception 'unknown_item'; end if;
  v_have := coalesce((v_c.items->>p_item)::int, 0);
  if not v_cat.rep and v_have > 0 then raise exception 'already_owned'; end if;
  if exists (select 1 from unnest(v_cat.req) r where coalesce((v_c.items->>r)::int, 0) < 1) then raise exception 'locked'; end if;
  v_price := case when v_cat.rep then round(v_cat.cost * power(1.5, v_have))::int else v_cat.cost end;
  if v_c.money < v_price then raise exception 'no_money'; end if;
  update campaign
     set money = money - v_price, items = jsonb_set(items, array[p_item], to_jsonb(v_have + 1)), updated_at = now()
   where player_id = v_c.player_id
  returning * into v_c;
  return jsonb_build_object('level', v_c.level, 'money', v_c.money, 'items', v_c.items);
end $$;

-- ---------- drepturi ----------
revoke all on function bag.ensure_player(text)            from public, anon;
revoke all on function bag.set_player_name(text)          from public, anon;
revoke all on function bag.submit_match(jsonb)            from public, anon;
revoke all on function bag.get_my_position(text)          from public, anon;
revoke all on function bag.bag_ranking(text)              from public, anon, authenticated;
revoke all on function bag.get_leaderboard(text, int)     from public;

revoke all on function bag.camp_row()                    from public, anon, authenticated;
revoke all on function bag.camp_catalog()                from public, anon, authenticated;
revoke all on function bag.camp_reward(int)              from public, anon, authenticated;
revoke all on function bag.get_campaign()                from public, anon;
revoke all on function bag.complete_mission(jsonb)       from public, anon;
revoke all on function bag.buy_item(text)                from public, anon;
grant execute on function bag.get_campaign()             to authenticated;
grant execute on function bag.complete_mission(jsonb)    to authenticated;
grant execute on function bag.buy_item(text)             to authenticated;

revoke all on function bag.delete_my_account()           from public, anon;
grant execute on function bag.delete_my_account()         to authenticated;
grant execute on function bag.ensure_player(text)         to authenticated;
grant execute on function bag.set_player_name(text)       to authenticated;
grant execute on function bag.submit_match(jsonb)         to authenticated;
grant execute on function bag.get_my_position(text)       to authenticated;
grant execute on function bag.get_leaderboard(text, int)  to anon, authenticated;

-- Utilizatorii logați anonim (invitați) au rolul "authenticated" în Supabase, deci pot juca și salva fără email.
