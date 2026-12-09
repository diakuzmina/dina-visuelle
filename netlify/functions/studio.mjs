// /api/studio/* — моя адмінка бронювань. Доступ лише з токеном Supabase Auth для ADMIN_EMAIL.
import { db } from '../lib/db.mjs';
import { json, fail, dbError } from '../lib/http.mjs';
import { requireAdmin } from '../lib/auth.mjs';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
const ACTIONS = {
  confirm: { from: ['pending'], to: 'confirmed' },
  complete: { from: ['confirmed'], to: 'completed' },
  cancel: { from: ['pending', 'confirmed'], to: 'cancelled' },
};

// Публікація сайту. Збереження в /admin мають у коміті [skip netlify] і деплой не запускають
// (кожен деплой на Netlify коштує кредити), тому сайт оновлюється лише цією кнопкою в /studio.
async function rebuildSite() {
  const hook = process.env.NETLIFY_BUILD_HOOK;
  if (!hook) return false;
  const res = await fetch(hook, { method: 'POST' }).catch(() => null);
  return !!res?.ok;
}

export default async (req) => {
  const user = await requireAdmin(req);
  if (!user) return fail('unauthorized', 401);
  const sql = db();
  const path = new URL(req.url).pathname.replace(/^\/api\/studio\/?/, '');
  const method = req.method;

  try {
    // ---- бронювання ----
    if (path === 'bookings' && method === 'GET') {
      await sql`select expire_stale_bookings()`;
      const status = new URL(req.url).searchParams.get('status');
      const filter = STATUSES.includes(status) ? sql`where status = ${status}` : sql``;
      const rows = await sql`
        select id, number, service_name, hours::float, total_price, deposit, starts_at, ends_at, client_name, phone,
               telegram, email, comment, status, created_at, cancel_reason
          from bookings ${filter}
         order by starts_at is null, starts_at, created_at desc
         limit 500`;
      return json({ bookings: rows });
    }
    if (path === 'bookings' && method === 'POST') {
      const { id, action } = await req.json();
      const a = ACTIONS[action];
      if (!a || typeof id !== 'string') return fail('bad_request');
      const rows = await sql`
        update bookings
           set status = ${a.to},
               confirmed_at = case when ${a.to} = 'confirmed' then now() else confirmed_at end,
               cancelled_at = case when ${a.to} = 'cancelled' then now() else cancelled_at end,
               cancel_reason = case when ${a.to} = 'cancelled' then 'вручну' else cancel_reason end
         where id = ${id} and status = any(${a.from})
         returning id, status`;
      if (!rows.length) return fail('wrong_status', 409);
      return json({ ok: true, booking: rows[0] });
    }

    // ---- розклад і заблоковані дати ----
    if (path === 'schedule' && method === 'GET') {
      const availability = await sql`
        select weekday, to_char(start_time, 'HH24:MI') as start, to_char(end_time, 'HH24:MI') as "end"
          from availability order by weekday, start_time`;
      const blocked = await sql`
        select to_char(day, 'YYYY-MM-DD') as day, reason from blocked_dates
         where day >= current_date - 1 order by day`;
      return json({ availability, blocked });
    }
    if (path === 'schedule' && method === 'PUT') {
      const { availability = [], blocked = [] } = await req.json();
      const okTime = (t) => /^\d{2}:\d{2}$/.test(t);
      for (const r of availability) {
        if (!(r.weekday >= 1 && r.weekday <= 7) || !okTime(r.start) || !okTime(r.end) || r.end <= r.start) {
          return fail('bad_schedule');
        }
      }
      for (const b of blocked) if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day)) return fail('bad_date');
      await sql.begin(async (tx) => {
        await tx`delete from availability`;
        for (const r of availability) {
          await tx`insert into availability (weekday, start_time, end_time) values (${r.weekday}, ${r.start}, ${r.end})`;
        }
        await tx`delete from blocked_dates where day >= current_date - 1`;
        for (const b of blocked) {
          await tx`insert into blocked_dates (day, reason) values (${b.day}, ${String(b.reason ?? '').slice(0, 120)})
                   on conflict (day) do update set reason = excluded.reason`;
        }
      });
      return json({ ok: true });
    }

    // ---- послуги, тривалість і ціни ----
    if (path === 'services' && method === 'GET') {
      const rows = await sql`
        select id, slug, name, duration_label, price_first_hour, price_next_hour, min_hours::float, max_hours::float,
               step_hours::float, is_from, hourly, bookable, active, sort_order
          from services order by sort_order`;
      return json({ services: rows });
    }
    if (path === 'services' && method === 'PUT') {
      const { services = [] } = await req.json();
      await sql.begin(async (tx) => {
        for (const s of services) {
          await tx`
            update services set
              name = ${String(s.name).slice(0, 80)},
              duration_label = ${String(s.duration_label ?? '').slice(0, 40)},
              price_first_hour = ${Math.max(0, Math.round(s.price_first_hour))},
              price_next_hour = ${Math.max(0, Math.round(s.price_next_hour))},
              min_hours = ${s.min_hours}, max_hours = ${Math.max(s.min_hours, s.max_hours)},
              step_hours = ${s.step_hours === 0.5 ? 0.5 : 1},
              is_from = ${!!s.is_from}, hourly = ${!!s.hourly}, bookable = ${!!s.bookable},
              active = ${!!s.active}, sort_order = ${Math.round(s.sort_order ?? 100)}, updated_at = now()
            where id = ${s.id}`;
        }
      });
      return json({ ok: true });
    }

    // ---- опублікувати сайт (один деплой) ----
    if (path === 'publish' && method === 'POST') {
      if (!process.env.NETLIFY_BUILD_HOOK) return fail('no_build_hook', 500);
      return (await rebuildSite()) ? json({ ok: true }) : fail('build_hook_failed', 502);
    }

    return fail('not_found', 404);
  } catch (e) {
    return dbError(e);
  }
};

export const config = { path: '/api/studio/*' };
