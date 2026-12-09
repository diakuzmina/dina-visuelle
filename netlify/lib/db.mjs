// Підключення до бази Supabase (Postgres). DATABASE_URL — рядок підключення
// «Transaction pooler» з Supabase → Connect. Ключ лише на сервері, не в коді сайту.
import postgres from 'postgres';

let sql;
export function db() {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL не задано');
    sql = postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10 });
  }
  return sql;
}

export const TZ = 'Europe/Kyiv';
