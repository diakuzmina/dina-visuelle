// GET /api/services — активні послуги і ціни (без персональних даних)
import { db } from '../lib/db.mjs';
import { json, dbError } from '../lib/http.mjs';

export default async () => {
  try {
    const sql = db();
    const rows = await sql`
      select slug, name, duration_label, price_first_hour, price_next_hour, min_hours::float, max_hours::float,
             step_hours::float, is_from, hourly, bookable, sort_order
        from services where active order by sort_order`;
    const [cfg] = await sql`select deposit_percent from booking_settings limit 1`;
    return json({ services: rows, depositPercent: cfg?.deposit_percent ?? 50 }, 200, { 'cache-control': 'public, max-age=60' });
  } catch (e) {
    return dbError(e);
  }
};

export const config = { path: '/api/services' };
