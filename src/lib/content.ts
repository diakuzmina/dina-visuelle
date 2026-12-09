import { getEntry } from 'astro:content';

export const DEFAULT_LANG = 'uk';

export async function getUi(lang = DEFAULT_LANG) {
  const entry = await getEntry('ui', lang);
  if (!entry) throw new Error(`Немає файлу src/content/ui/${lang}.json`);
  return entry.data;
}

export async function getContacts() {
  const entry = await getEntry('contacts', 'contacts');
  if (!entry) throw new Error('Немає файлу src/content/settings/contacts.json');
  return entry.data;
}

export async function getSite() {
  const entry = await getEntry('site', 'site');
  if (!entry) throw new Error('Немає файлу src/content/settings/site.json');
  return entry.data;
}

/** Посилання на Telegram з готовим текстом повідомлення */
export function telegramLink(username: string, text?: string) {
  const base = `https://t.me/${username.replace(/^@/, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
