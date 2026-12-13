// POST /api/book — створення бронювання. Перевірка слоту і ціна рахуються в базі.
import { db } from '../lib/db.mjs';
import { json, fail, dbError } from '../lib/http.mjs';
import { notifyTelegram, notifyClientEmail } from '../lib/notify.mjs';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async (req) => {
  if (req.method !== 'POST') return fail('method_not_allowed', 405);
  let b;
  try {
    b = await req.json();
  } catch {
    return fail('bad_request');
  }
  if (b.website) return json({ ok: true }); // пастка для ботів
  if (!b.consent) return fail('consent_required');
  const service = str(b.service, 40);
  const hours = Number(b.hours ?? 1);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day ?? '') ? b.day : null;
  const time = /^\d{2}:\d{2}$/.test(b.time ?? '') ? b.time : null;
  const name = str(b.name, 120);
  const phone = str(b.phone, 40);
  if (!name || phone.replace(/\D/g, '').length < 9) return fail('contact_required');
  const email = str(b.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('bad_email');
  // запис з англійської версії: у коментарі (його видно в /studio і в Telegram) — мітка EN
  // і сума в євро, яку бачив клієнт. Ціна в базі лишається в гривнях.
  const lang = b.lang === 'en' ? 'en' : 'uk';
  const shown = str(b.display, 40);
  let comment = str(b.comment, 2000);
  if (lang === 'en') comment = `[EN${shown ? ` · клієнт бачив ${shown}` : ''}]${comment ? ` ${comment}` : ''}`.slice(0, 2000);

  try {
    const [row] = await db()`
      select * from create_booking(${service}, ${hours}, ${day}::date, ${time}::time,
                                   ${name}, ${phone}, ${str(b.telegram, 60)}, ${email}, ${comment})`;
    await Promise.allSettled([notifyTelegram(row, { lang, shown }), notifyClientEmail(row, { lang, shown })]);
    return json({
      ok: true,
      number: Number(row.number),
      service: row.service_name,
      hours: row.hours === null ? null : Number(row.hours),
      total: row.total_price,
      deposit: row.deposit,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
    });
  } catch (e) {
    return dbError(e);
  }
};

export const config = { path: '/api/book' };
