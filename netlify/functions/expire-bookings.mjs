// Щогодини: бронювання без передоплати понад 24 години → «скасовано», слот звільняється.
// (Вільні слоти рахуються з урахуванням цього правила навіть між запусками.)
import { db } from '../lib/db.mjs';

export default async () => {
  const [{ n }] = await db()`select expire_stale_bookings() as n`;
  console.log(`[expire] скасовано: ${n}`);
  return new Response('ok');
};

export const config = { schedule: '@hourly' };
