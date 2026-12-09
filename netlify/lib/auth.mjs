// Доступ до /studio: токен входу Supabase Auth + перевірка, що це саме ADMIN_EMAIL.
export async function requireAdmin(req) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const url = process.env.PUBLIC_SUPABASE_URL;
  const anon = process.env.PUBLIC_SUPABASE_ANON_KEY;
  const admins = (process.env.ADMIN_EMAIL ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  if (!token || !url || !anon || admins.length === 0) return null;
  const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const user = await res.json();
  return admins.includes(String(user.email ?? '').toLowerCase()) ? user : null;
}
