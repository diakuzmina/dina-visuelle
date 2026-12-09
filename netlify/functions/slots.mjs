// GET /api/slots?service=individual&hours=2&month=2026-12
// Повертає лише вільні години початку по днях — ніяких даних про інших клієнтів.
import { db } from '../lib/db.mjs';
import { json, fail, dbError } from '../lib/http.mjs';

export default async (req) => {
  const u = new URL(req.url);
  const service = u.searchParams.get('service') ?? '';
  const hours = Number(u.searchParams.get('hours') ?? '1');
  const month = u.searchParams.get('month') ?? '';
  if (!/^[a-z0-9-]{1,40}$/.test(service) || !/^\d{4}-\d{2}$/.test(month) || !(hours > 0 && hours <= 12)) {
    return fail('bad_request');
  }
  const from = `${month}-01`;
  try {
    const rows = await db()`
      select to_char(day, 'YYYY-MM-DD') as day, to_char(start_time, 'HH24:MI') as time
        from available_slots(${service}, ${from}::date,
                             (${from}::date + interval '1 month' - interval '1 day')::date, ${hours})`;
    const days = {};
    for (const r of rows) (days[r.day] ??= []).push(r.time);
    return json({ month, days });
  } catch (e) {
    return dbError(e);
  }
};

export const config = { path: '/api/slots' };
