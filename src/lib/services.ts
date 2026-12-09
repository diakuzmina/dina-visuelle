/**
 * Послуги і ціни. Головне джерело — таблиця `services` у Supabase (редагується в /studio).
 * Під час збірки сайт читає її (якщо задані SUPABASE_URL і SUPABASE_ANON_KEY),
 * інакше бере резервний src/data/services.json.
 */
import fallback from '@/data/services.json';

export interface Service {
  slug: string;
  name: string;
  durationLabel: string;
  priceFirstHour: number;
  priceNextHour: number;
  minHours: number;
  maxHours: number;
  step: number;
  isFrom: boolean;
  hourly: boolean;
  bookable: boolean;
  active: boolean;
  order: number;
}

type Row = Record<string, unknown>;
const fromRow = (r: Row): Service => ({
  slug: String(r.slug),
  name: String(r.name),
  durationLabel: String(r.duration_label ?? ''),
  priceFirstHour: Number(r.price_first_hour),
  priceNextHour: Number(r.price_next_hour ?? 0),
  minHours: Number(r.min_hours ?? 1),
  maxHours: Number(r.max_hours ?? 1),
  step: Number(r.step_hours ?? 1),
  isFrom: Boolean(r.is_from),
  hourly: Boolean(r.hourly),
  bookable: Boolean(r.bookable),
  active: Boolean(r.active),
  order: Number(r.sort_order ?? 100),
});

let cache: Service[] | null = null;

export async function getServices(): Promise<Service[]> {
  if (cache) return cache;
  const url = import.meta.env.PUBLIC_SUPABASE_URL ?? process.env.PUBLIC_SUPABASE_URL;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? process.env.PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const res = await fetch(`${url}/rest/v1/services?select=*&active=eq.true&order=sort_order`, {
        headers: { apikey: key }, // publishable-ключ іде лише в apikey
      });
      const rows = res.ok ? await res.json() : null;
      if (Array.isArray(rows) && rows.length) {
        cache = (rows as Row[]).map(fromRow);
        return cache;
      }
      console.warn(`[services] Supabase відповів ${res.status}, беру резервний прайс`);
    } catch (e) {
      console.warn('[services] Supabase недоступний, беру резервний прайс', e);
    }
  }
  cache = (fallback.services as Service[]).filter((s) => s.active).sort((a, b) => a.order - b.order);
  return cache;
}

/** Ціна за N годин: перша година + наступні */
export const priceFor = (s: Service, hours: number) =>
  s.hourly ? s.priceFirstHour + Math.max(0, hours - 1) * s.priceNextHour : s.priceFirstHour;

/** Відсоток передоплати (у базі — booking_settings; тут — резервне значення для збірки) */
export const fallbackDepositPercent = Number((fallback as { depositPercent?: number }).depositPercent ?? 50);
