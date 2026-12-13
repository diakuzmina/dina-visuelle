import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export const DEFAULT_LANG = 'uk';
export const LANGS = ['uk', 'en'] as const;
export type Lang = (typeof LANGS)[number];

/** Мова сторінки за адресою: /en… — англійська, решта — українська */
export const langFromUrl = (url: URL): Lang => (/^\/en(\/|$)/.test(url.pathname) ? 'en' : 'uk');

/** Шлях без мовного префікса: /en/book → /book */
export const stripLang = (path: string) => path.replace(/^\/en(?=\/|$)/, '') || '/';

/** Шлях потрібною мовою: ('/book','en') → /en/book; якорі й зовнішні адреси не змінюються */
export function localize(path: string, lang: Lang) {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const clean = stripLang(path);
  if (lang === 'uk') return clean;
  return clean === '/' ? '/en/' : `/en${clean}`;
}

/** Для [...lang]/*.astro: дві версії кожної сторінки — / і /en */
export const langPaths = () => [{ params: { lang: undefined } }, { params: { lang: 'en' } }];

async function must<T>(p: Promise<T | undefined>, what: string): Promise<T> {
  const v = await p;
  if (!v) throw new Error(`Не знайдено контент: ${what}`);
  return v;
}

export const getUi = async (lang: Lang = DEFAULT_LANG) => (await must(getEntry('ui', lang), `ui/${lang}.json`)).data;
/** Контакти потрібною мовою: англійські поля (…En) підміняють українські, якщо заповнені */
export const getContacts = async (lang: Lang = DEFAULT_LANG) => {
  const c = (await must(getEntry('contacts', 'contacts'), 'settings/contacts.json')).data;
  if (lang !== 'en') return c;
  return {
    ...c,
    fromLine: c.fromLineEn || c.fromLine,
    shootPrefix: c.shootPrefixEn || c.shootPrefix,
    telegramBookingText: c.telegramBookingTextEn || c.telegramBookingText,
    cities: c.cities.map((x) => ({ ...x, name: x.nameEn || x.name, locative: x.nameEn || x.locative })),
    items: c.items.map((x) => ({ ...x, label: x.labelEn || x.label, note: x.noteEn || x.note })),
  };
};
export const getSite = async () => (await must(getEntry('site', 'site'), 'settings/site.json')).data;
export const getGallerySettings = async () =>
  (await must(getEntry('gallerySettings', 'gallery'), 'settings/gallery.json')).data;

type PageName = 'Home' | 'Prices' | 'Photo' | 'Video' | 'About' | 'Book' | 'Thanks' | 'Privacy';
export async function getPage<N extends PageName>(name: N, lang: Lang = DEFAULT_LANG) {
  const coll = `page${name}` as `page${N}`;
  const file = `${lang}/${name.toLowerCase()}`;
  return must(getEntry(coll, file) as Promise<CollectionEntry<`page${N}`> | undefined>, `pages/${file}.md`);
}

const byOrder = (a: { data: { order: number } }, b: { data: { order: number } }) => a.data.order - b.data.order;

/** Серії для сторінки /photo: лише видимі й ті, де є хоч один кадр з фото */
export async function getSeries() {
  const all = await getCollection('series', (s) => s.data.visible);
  return all
    .map((s) => ({ ...s, frames: s.data.frames.filter((f) => f.photo) }))
    .filter((s) => s.frames.length > 0)
    .sort(byOrder);
}

export const getCases = async () => (await getCollection('cases', (c) => c.data.visible)).sort(byOrder);

/** Тексти кейсу потрібною мовою: порожні англійські поля беруться з української версії */
export function caseText(c: CollectionEntry<'cases'>, lang: Lang) {
  const uk = c.data.uk;
  if (lang !== 'en') return uk;
  const en = Object.fromEntries(
    Object.entries(c.data.en ?? {}).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(v))),
  );
  return { ...uk, ...en } as typeof uk;
}

export const getVideos = async () => (await getCollection('videos', (v) => v.data.visible)).sort(byOrder);
export const getExperience = async (lang: Lang = DEFAULT_LANG) =>
  (await getCollection('experience', (e) => e.id.startsWith(`${lang}/`))).sort(byOrder);
export const getCourses = async (lang: Lang = DEFAULT_LANG) =>
  (await getCollection('courses', (e) => e.id.startsWith(`${lang}/`))).sort(byOrder);

/** «знімаю в Києві та Івано-Франківську» — збирається з міст у налаштуваннях контактів */
export function shootLine(c: { shootPrefix: string; cities: { locative: string }[] }, and = 'та') {
  if (/^[a-z]/i.test(c.shootPrefix) && and === 'та') and = 'and';
  const l = c.cities.map((x) => x.locative);
  const list = l.length > 1 ? `${l.slice(0, -1).join(', ')} ${and} ${l.at(-1)}` : (l[0] ?? '');
  return `${c.shootPrefix} ${list}`;
}

/** Посилання на Telegram з готовим текстом повідомлення */
export function telegramLink(username: string, text?: string) {
  const base = `https://t.me/${username.replace(/^@/, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** Ціна у форматі «3 000 ₴» */
export const formatPrice = (n: number, currency = '₴') =>
  `${new Intl.NumberFormat('uk-UA').format(n).replace(/ /g, ' ')} ${currency}`;

/** Яку іконку показати біля контакту — визначається за самим посиланням. */
export function contactIcon(url: string): 'telegram' | 'instagram' | 'phone' | 'mail' | 'link' {
  if (/t\.me|telegram/i.test(url)) return 'telegram';
  if (/instagram\.com/i.test(url)) return 'instagram';
  if (url.startsWith('tel:')) return 'phone';
  if (url.startsWith('mailto:')) return 'mail';
  return 'link';
}
