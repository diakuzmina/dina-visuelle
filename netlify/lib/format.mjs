const nf = new Intl.NumberFormat('uk-UA');
export const money = (n) => `${nf.format(n).replace(/ /g, ' ')} ₴`;

export function hoursLabel(h) {
  const n = Number(h);
  if (!Number.isInteger(n)) return `${String(n).replace('.', ',')} години`;
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} година`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} години`;
  return `${n} годин`;
}

export function when(startsAt, endsAt) {
  if (!startsAt) return 'без дати (заявка)';
  const d = new Date(startsAt);
  const e = new Date(endsAt);
  const date = d.toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv', weekday: 'short', day: 'numeric', month: 'long' });
  const t = (x) => x.toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
  return `${date}, ${t(d)}–${t(e)}`;
}
