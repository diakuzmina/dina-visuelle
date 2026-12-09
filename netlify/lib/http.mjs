export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export const fail = (code, status = 400) => json({ error: code }, status);

/** Помилки з бази (raise exception 'slot_unavailable' …) → зрозумілий код */
export function dbError(e) {
  const known = ['slot_unavailable', 'service_not_found', 'contact_required'];
  const msg = String(e?.message ?? '');
  const code = known.find((k) => msg.includes(k));
  if (code) return fail(code, code === 'slot_unavailable' ? 409 : 400);
  console.error(e);
  return fail('server_error', 500);
}
