-- ============================================================
-- DINA VISUELLE — онлайн-бронювання (Supabase / PostgreSQL)
-- Як застосувати: Supabase → SQL Editor → New query → встав увесь файл → Run.
-- Файл можна запускати повторно: він нічого не видаляє і не дублює.
-- Часовий пояс розкладу: Europe/Kyiv.
-- ============================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------- Послуги і ціни (джерело цін і для /prices, і для /book) ----------
create table if not exists public.services (
  id               bigint generated always as identity primary key,
  slug             text unique not null,
  name             text not null,
  duration_label   text not null default '',          -- підпис на сторінці цін: «1 година», «до 1 хв»
  price_first_hour integer not null check (price_first_hour >= 0),
  price_next_hour  integer not null default 0 check (price_next_hour >= 0),
  min_hours        numeric(3,1) not null default 1,
  max_hours        numeric(3,1) not null default 1,
  step_hours       numeric(2,1) not null default 1 check (step_hours in (0.5, 1)),
  is_from          boolean not null default false,     -- показувати «від»
  hourly           boolean not null default true,      -- ціна залежить від годин
  bookable         boolean not null default true,      -- false = без вибору часу, лише заявка
  active           boolean not null default true,
  sort_order       integer not null default 100,
  updated_at       timestamptz not null default now(),
  check (max_hours >= min_hours)
);

-- ---------- Тижневий розклад ----------
create table if not exists public.availability (
  id         bigint generated always as identity primary key,
  weekday    smallint not null check (weekday between 1 and 7),  -- 1 = понеділок … 7 = неділя
  start_time time not null,
  end_time   time not null,
  check (end_time > start_time)
);

-- ---------- Заблоковані дати (вихідні, відпустки, зайняті дні) ----------
create table if not exists public.blocked_dates (
  id     bigint generated always as identity primary key,
  day    date unique not null,
  reason text not null default ''
);

-- ---------- Налаштування бронювання (один рядок) ----------
create table if not exists public.booking_settings (
  id              boolean primary key default true check (id),
  deposit_percent integer not null default 50,
  lead_hours      integer not null default 24,   -- мінімум за скільки годин до зйомки
  hold_hours      integer not null default 24,   -- скільки тримати слот без передоплати
  timezone        text not null default 'Europe/Kyiv'
);
insert into public.booking_settings (id) values (true) on conflict do nothing;

-- ---------- Бронювання ----------
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  number        bigint generated always as identity unique,
  service_id    bigint references public.services(id),
  service_name  text not null,
  hours         numeric(3,1),
  total_price   integer not null,
  deposit       integer not null,
  starts_at     timestamptz,
  ends_at       timestamptz,
  client_name   text not null,
  phone         text not null,
  telegram      text not null default '',
  email         text not null default '',
  comment       text not null default '',
  status        text not null default 'pending'
                check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  -- pending = очікує передоплати · confirmed = підтверджено · completed = завершено · cancelled = скасовано
  created_at    timestamptz not null default now(),
  confirmed_at  timestamptz,
  cancelled_at  timestamptz,
  cancel_reason text not null default '',
  -- на майбутнє: онлайн-оплата передоплати (Monobank / WayForPay)
  payment_provider text,
  payment_ref      text,
  paid_at          timestamptz,
  slot tstzrange generated always as (
    case when starts_at is null then null else tstzrange(starts_at, ends_at, '[)') end
  ) stored,
  check (ends_at is null or ends_at > starts_at)
);

-- Подвійне бронювання неможливе на рівні бази: активні слоти не можуть перетинатися.
do $$ begin
  alter table public.bookings add constraint bookings_no_overlap
    exclude using gist (slot with &&) where (status in ('pending', 'confirmed') and slot is not null);
exception when duplicate_object or duplicate_table then null; end $$;

create index if not exists bookings_starts_idx on public.bookings (starts_at);
create index if not exists bookings_status_idx on public.bookings (status);

-- ============================================================
-- Row Level Security: відвідувачі не бачать нічиїх даних.
-- Публічно читаються лише активні послуги (ціни). Слоти — лише через
-- серверну функцію, яка повертає час без персональних даних.
-- Серверні функції Netlify працюють з ключем бази і обходять RLS.
-- ============================================================
alter table public.services         enable row level security;
alter table public.availability     enable row level security;
alter table public.blocked_dates    enable row level security;
alter table public.booking_settings enable row level security;
alter table public.bookings         enable row level security;

drop policy if exists "services: публічне читання активних" on public.services;
create policy "services: публічне читання активних" on public.services
  for select to anon, authenticated using (active);

-- ============================================================
-- Логіка бронювання
-- ============================================================

-- Бронювання без передоплати довше hold_hours → «скасовано», слот звільняється.
create or replace function public.expire_stale_bookings()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update bookings b
     set status = 'cancelled', cancelled_at = now(), cancel_reason = 'auto: без передоплати'
    from booking_settings s
   where b.status = 'pending' and b.starts_at is not null
     and b.created_at < now() - make_interval(hours => s.hold_hours);
  get diagnostics n = row_count;
  return n;
end $$;

-- Вільні години початку: з урахуванням розкладу, заблокованих дат, уже існуючих
-- бронювань, мінімального запасу часу і того, що вся тривалість має бути вільна.
create or replace function public.available_slots(
  p_service text, p_from date, p_to date, p_hours numeric
) returns table (day date, start_time time)
language sql stable security definer set search_path = public as $$
  with s as (select * from booking_settings limit 1),
  svc as (
    select * from services
     where slug = p_service and active and bookable
       and p_hours between min_hours and max_hours
       and mod(p_hours * 10, step_hours * 10) = 0
  ),
  days as (
    select d::date as day from generate_series(p_from, least(p_to, p_from + 62), interval '1 day') d
     where d::date not in (select b.day from blocked_dates b)
  ),
  candidates as (
    select dd.day,
           gs::time as start_time,
           (gs at time zone s.timezone) as starts_at,
           ((gs + make_interval(mins => (p_hours * 60)::int)) at time zone s.timezone) as ends_at
      from days dd
      join availability a on a.weekday = extract(isodow from dd.day)
      cross join s
      cross join svc
      cross join lateral generate_series(
        dd.day + a.start_time,
        dd.day + a.end_time - make_interval(mins => (p_hours * 60)::int),
        make_interval(mins => (svc.step_hours * 60)::int)
      ) gs
  )
  select distinct c.day, c.start_time
    from candidates c, s
   where c.starts_at >= now() + make_interval(hours => s.lead_hours)
     and not exists (
       select 1 from bookings b
        where b.slot && tstzrange(c.starts_at, c.ends_at, '[)')
          and (b.status = 'confirmed'
               or (b.status = 'pending' and b.created_at >= now() - make_interval(hours => s.hold_hours)))
     )
   order by 1, 2;
$$;

-- Створення бронювання. Перевіряє слот і рахує ціну на сервері.
create or replace function public.create_booking(
  p_service text, p_hours numeric, p_day date, p_start time,
  p_name text, p_phone text, p_telegram text, p_email text, p_comment text
) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  svc services;
  s booking_settings;
  v_hours numeric;
  v_total integer;
  v_start timestamptz;
  v_end timestamptz;
  r bookings;
begin
  perform expire_stale_bookings();
  select * into s from booking_settings limit 1;
  select * into svc from services where slug = p_service and active;
  if not found then raise exception 'service_not_found' using errcode = 'P0001'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'contact_required' using errcode = 'P0001';
  end if;

  if svc.bookable then
    v_hours := case when svc.hourly then p_hours else svc.min_hours end;
    if not exists (select 1 from available_slots(p_service, p_day, p_day, v_hours) a where a.start_time = p_start) then
      raise exception 'slot_unavailable' using errcode = 'P0001';
    end if;
    v_start := (p_day + p_start) at time zone s.timezone;
    v_end := v_start + make_interval(mins => (v_hours * 60)::int);
  else
    v_hours := null;
  end if;

  v_total := case when svc.hourly and v_hours is not null
                  then svc.price_first_hour + ((v_hours - 1) * svc.price_next_hour)::int
                  else svc.price_first_hour end;

  begin
    insert into bookings (service_id, service_name, hours, total_price, deposit, starts_at, ends_at,
                          client_name, phone, telegram, email, comment)
    values (svc.id, svc.name, v_hours, v_total, ceil(v_total * s.deposit_percent / 100.0)::int, v_start, v_end,
            left(trim(p_name), 120), left(trim(p_phone), 40), left(trim(coalesce(p_telegram, '')), 60),
            left(trim(coalesce(p_email, '')), 120), left(trim(coalesce(p_comment, '')), 2000))
    returning * into r;
  exception when exclusion_violation then
    raise exception 'slot_unavailable' using errcode = 'P0001';
  end;
  return r;
end $$;

-- Ці функції викликають лише серверні функції Netlify, не браузер.
revoke all on function public.create_booking(text, numeric, date, time, text, text, text, text, text) from public;
revoke all on function public.expire_stale_bookings() from public;
revoke all on function public.available_slots(text, date, date, numeric) from public;
do $$ begin
  execute 'revoke all on function public.create_booking(text, numeric, date, time, text, text, text, text, text) from anon, authenticated';
  execute 'revoke all on function public.expire_stale_bookings() from anon, authenticated';
  execute 'revoke all on function public.available_slots(text, date, date, numeric) from anon, authenticated';
exception when undefined_object then null; end $$;

-- ============================================================
-- Стартові дані (лише якщо таблиці порожні)
-- ============================================================
insert into public.services (slug, name, duration_label, price_first_hour, price_next_hour, min_hours, max_hours, step_hours, is_from, hourly, bookable, sort_order)
select * from (values
  ('individual', 'Індивідуальна', '1 година', 3000, 3000, 1.0, 4.0, 1.0, false, true,  true,  1),
  ('couple',     'Парна',         '1 година', 3500, 3500, 1.0, 4.0, 1.0, false, true,  true,  2),
  ('event',      'Event',         '1 година', 3000, 3000, 1.0, 8.0, 1.0, true,  true,  true,  3),
  ('reels',      'Reels',         'до 1 хв',  2000, 0,    1.0, 1.0, 1.0, false, false, true,  4),
  ('ai-video',   'AI-відео',      'до 1 хв',  2000, 0,    1.0, 1.0, 1.0, true,  false, false, 5)
) v where not exists (select 1 from public.services);

-- Розклад за замовчуванням: пн–сб 10:00–20:00 (змінюється в /studio)
insert into public.availability (weekday, start_time, end_time)
select d, '10:00', '20:00' from generate_series(1, 6) d
where not exists (select 1 from public.availability);
