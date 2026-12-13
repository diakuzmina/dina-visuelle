// Сповіщення: Telegram мені (обов'язково) і лист клієнту (якщо є RESEND_API_KEY і email).
import { money, hoursLabel, when } from './format.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export async function notifyTelegram(b, opts = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return console.warn('[telegram] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID не задані');
  const site = process.env.URL ?? '';
  const tg = b.telegram ? (b.telegram.startsWith('@') ? b.telegram : `@${b.telegram}`) : '—';
  const text = [
    `📸 <b>Нове бронювання №${b.number}</b>${opts.lang === 'en' ? ' · 🇬🇧 EN' : ''}`,
    `${esc(b.service_name)}${b.hours ? ` · ${hoursLabel(b.hours)}` : ''}`,
    `🗓 ${esc(when(b.starts_at, b.ends_at))}`,
    `💰 ${money(b.total_price)} · передоплата ${money(b.deposit)}`,
    opts.lang === 'en' && opts.shown ? `💶 клієнт бачив: ${esc(opts.shown)} (англійська версія сайту)` : '',
    '',
    `👤 ${esc(b.client_name)}`,
    `📞 ${esc(b.phone)}`,
    `✈️ ${esc(tg)}`,
    b.email ? `✉️ ${esc(b.email)}` : '',
    b.comment ? `💬 ${esc(b.comment)}` : '',
    '',
    site ? `Підтвердити: ${site}/studio` : '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!res.ok) console.error('[telegram]', res.status, await res.text());
}

export async function notifyClientEmail(b, opts = {}) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !b.email) return;
  if (opts.lang === 'en') return sendEmail(key, from, b.email, `Booking #${b.number} — DINA VISUELLE`, englishEmail(b, opts.shown));
  const html = `
    <div style="font-family:Arial,sans-serif;background:#05070B;color:#E8EEF5;padding:32px">
      <p style="font-size:12px;letter-spacing:.1em;color:#BFD3EE">DINA VISUELLE · БРОНЮВАННЯ №${b.number}</p>
      <h1 style="font-size:24px;margin:8px 0 16px">Бронювання прийняте</h1>
      <p>${esc(b.service_name)}${b.hours ? ` · ${hoursLabel(b.hours)}` : ''}<br>${esc(when(b.starts_at, b.ends_at))}</p>
      <p>Вартість: ${money(b.total_price)}<br>Передоплата 50%: <b>${money(b.deposit)}</b></p>
      <p>Слот тримаю 24 години. Реквізити для передоплати надішлю в Telegram.</p>
      <p style="color:#8E9BAE;font-size:13px">Студія оплачується окремо. 40 фото з кольорокорекцією + відео в подарунок.</p>
    </div>`;
  return sendEmail(key, from, b.email, `Бронювання №${b.number} — DINA VISUELLE`, html);
}

async function sendEmail(key, from, to, subject, html) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) console.error('[email]', res.status, await res.text());
}

/** Лист англомовному клієнту: дата англійською, сума — у євро, як на сайті */
function englishEmail(b, shown) {
  const date = b.starts_at
    ? new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }).format(new Date(b.starts_at)) + ' (Kyiv time)'
    : '';
  return `
    <div style="font-family:Arial,sans-serif;background:#05070B;color:#E8EEF5;padding:32px">
      <p style="font-size:12px;letter-spacing:.1em;color:#BFD3EE">DINA VISUELLE · BOOKING #${b.number}</p>
      <h1 style="font-size:24px;margin:8px 0 16px">Booking received</h1>
      <p>${date}</p>
      ${shown ? `<p>Price: ${esc(shown)}<br>50% deposit confirms the date.</p>` : ''}
      <p>I'm holding the slot for 24 hours. I'll send payment details in Telegram.</p>
      <p style="color:#8E9BAE;font-size:13px">Studio rental is paid separately. 40 colour-graded photos + a video as a bonus.</p>
    </div>`;
}
