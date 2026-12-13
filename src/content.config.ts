import { defineCollection, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/*
 * Увесь контент сайту живе в src/content і редагується через /admin (Decap CMS).
 * Конфіг адмінки: public/admin/config.yml — поля там і тут мають збігатися.
 *
 * Мови: українська (uk, адреси без префікса) і англійська (en, адреси /en/…).
 * Тексти лежать у теках/файлах з кодом мови: ui/uk.json + ui/en.json, pages/uk + pages/en,
 * experience/uk + experience/en, courses/uk + courses/en. У кейсах обидві мови — в одному файлі.
 */

/* ---------- допоміжні схеми ---------- */

const link = z.object({ label: z.string(), href: z.string() });
const text = z.string().default('');
/** Порожнє поле з адмінки ('' або null) → «фото ще немає» */
const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v);
const photo = (image: SchemaContext['image']) => z.preprocess(emptyToUndef, image().optional());
const frame = (image: SchemaContext['image']) =>
  z.object({ photo: photo(image), alt: z.preprocess(emptyToUndef, z.string().optional()) });

/** Сторінка = один файл src/content/pages/<мова>/<назва>.md */
const page = <T extends z.ZodRawShape>(name: string, shape: (c: SchemaContext) => T) =>
  defineCollection({
    loader: glob({ pattern: `*/${name}.md`, base: './src/content/pages' }),
    schema: (c) => z.object({ title: z.string(), seoTitle: text, seoDescription: text, ...shape(c) }),
  });

/* ---------- тексти інтерфейсу (меню, кнопки, підписи) ---------- */

const ui = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/ui' }),
  schema: z.object({
    lang: z.string(),
    /** title / description / og:locale цієї мовної версії сайту */
    meta: z.object({ title: z.string(), description: z.string(), ogLocale: z.string() }),
    langSwitch: z.object({ label: z.string(), uk: z.string(), en: z.string() }),
    brand: z.object({ logo: z.string(), wordmark: z.string(), name: z.string() }),
    nav: z.object({
      items: z.array(link),
      cta: link,
      menuOpen: z.string(),
      menuClose: z.string(),
      skipToContent: z.string(),
    }),
    footer: z.object({ copyright: z.string(), from: z.string(), privacy: link }),
    actions: z.object({
      book: link,
      brief: link,
      telegramHint: z.string(),
      prices: link,
      replyNote: z.string(),
    }),
    footer2: z.object({ contactsLabel: z.string() }).optional(),
    work: z.object({
      filterLabel: z.string(),
      filters: z.array(z.object({ key: z.enum(['all', 'photo', 'video', 'ai', 'smm', 'apps']), label: z.string() })),
      open: z.string(),
      empty: z.string(),
    }),
    gallery: z.object({
      more: z.string(),
      less: z.string(),
      frame: z.string(),
      lightboxClose: z.string(),
      lightboxPrev: z.string(),
      lightboxNext: z.string(),
    }),
    video: z.object({ openOriginal: z.string().default('Дивитись в Instagram'), play: z.string(), close: z.string() }),
    caseLabels: z.object({
      client: z.string(),
      task: z.string(),
      insight: z.string(),
      idea: z.string(),
      done: z.string(),
      gallery: z.string(),
      video: z.string(),
      services: z.string(),
      link: z.string(),
      back: link,
      next: z.string(),
      ctaTitle: z.string(),
      cta: link,
    }),
    placeholders: z.object({
      hero: z.string(),
      portrait: z.string(),
      model: z.string(),
      caseCover: z.string(),
      caseFrame: z.string(),
      videoCover: z.string(),
    }),
    price: z.object({
      from: z.string(),
      currency: z.string(),
      hourShort: z.string(),
      /** лише en: скільки гривень у євро — для послуг, яким ще не вписали ціну в євро */
      eurRate: z.number().optional(),
    }),
    /** лише en: назви послуг англійською і ціни в євро (ключ — slug послуги з /studio) */
    services: z
      .record(
        z.string(),
        z.object({ name: text, durationLabel: text, eur: z.number().optional(), eurNextHour: z.number().optional() }),
      )
      .default({}),
  }),
});

/* ---------- налаштування ---------- */

const contacts = defineCollection({
  loader: glob({ pattern: 'contacts.json', base: './src/content/settings' }),
  schema: z.object({
    fromLine: z.string(),
    fromLineEn: text,
    shootPrefix: z.string(),
    shootPrefixEn: text,
    cities: z.array(z.object({ name: z.string(), locative: z.string(), nameEn: text })),
    telegramUsername: z.string(),
    telegramBookingText: z.string(),
    telegramBookingTextEn: text,
    /** готовий текст повідомлення з кнопки «Обговорити застосунок» */
    telegramAppText: text,
    telegramAppTextEn: text,
    email: z.string(),
    phone: z.string(),
    instagram: link,
    /** перший контакт (Telegram) — головний: великий у блоці «Контакти»; решта — дрібно у футері */
    items: z.array(
      z.object({ label: z.string(), note: z.string(), value: z.string(), url: z.string(), labelEn: text, noteEn: text }),
    ),
  }),
});

const site = defineCollection({
  loader: glob({ pattern: 'site.json', base: './src/content/settings' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    ogImage: z.preprocess(emptyToUndef, z.string().optional()),
    ga4Id: text,
    metaPixelId: text,
  }),
});

const gallerySettings = defineCollection({
  loader: glob({ pattern: 'gallery.json', base: './src/content/settings' }),
  schema: z.object({ visibleFrames: z.number().int().min(1).default(4) }),
});

/* ---------- колекції ---------- */

const series = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/series', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      titleEn: text,
      code: z.string(),
      description: text,
      descriptionEn: text,
      visible: z.boolean().default(true),
      order: z.number().default(100),
      ctaText: text,
      ctaTextEn: text,
      ctaTarget: z.enum(['prices', 'brief', 'telegram']).default('prices'),
      frames: z.preprocess((v) => v ?? [], z.array(frame(image))),
      cover: photo(image),
    }),
});

/** Категорії портфоліо — за ними працюють фільтри в розділі «Роботи» */
export const CASE_CATEGORIES = ['photo', 'video', 'ai', 'smm', 'apps'] as const;

const list = z.preprocess((v) => v ?? [], z.array(z.string()));
const caseTexts = z.object({
  title: z.string(),
  client: z.string(),
  summary: text,
  task: text,
  insight: text,
  idea: text,
  done: list,
  services: list,
  linkLabel: text,
});

/** Кейс = тека src/content/cases/<адреса>/ з index.md і фото. Адреса теки = адреса сторінки /work/<адреса> */
const cases = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/cases', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      frame: z.string(),
      categories: z.array(z.enum(CASE_CATEGORIES)).default([]),
      cover: photo(image),
      /** відео кейсу: файл /video-files/….mp4 */
      video: z.preprocess(emptyToUndef, z.string().optional()),
      /** посилання на живий проєкт (наприклад, застосунок) */
      link: z.preprocess(emptyToUndef, z.string().optional()),
      gallery: z.preprocess((v) => v ?? [], z.array(frame(image))),
      visible: z.boolean().default(true),
      order: z.number().default(100),
      uk: caseTexts,
      /** англійська версія; порожні поля беруться з української */
      en: z.preprocess((v) => v ?? {}, caseTexts.partial()),
    }),
});

const videos = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/videos', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      titleEn: text,
      group: z.enum(['reels', 'ai', 'brands', 'apps']),
      cover: photo(image),
      file: z.preprocess(emptyToUndef, z.string().optional()),
      url: z.preprocess(emptyToUndef, z.string().optional()),
      duration: text,
      visible: z.boolean().default(true),
      order: z.number().default(100),
    }),
});

const experience = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/experience' }),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    period: z.string(),
    note: text,
    current: z.boolean().default(false),
    order: z.number().default(100),
  }),
});

const courses = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/courses' }),
  schema: z.object({
    group: z.string(),
    order: z.number().default(100),
    items: z.array(z.object({ name: z.string(), author: text })).default([]),
  }),
});

/* ---------- сторінки ---------- */

const pageHome = page('home', ({ image }) => ({
  hero: z.object({
    photo: photo(image),
    photoAlt: text,
    photoFocus: z.enum(['top', 'center', 'bottom']).default('top'),
    /** рядок над слоганом; « · » розділяє частини (на телефоні перша — окремим рядком) */
    caption: z.string(),
    titleBefore: z.string(),
    titleMarked: z.string(),
    titleAfter: z.string(),
    subtitle: z.string(),
    primaryCta: link,
    secondaryCta: link,
  }),
  entries: z.object({
    people: z.object({ label: z.string(), title: z.string(), text: z.string(), cta: link }),
    brands: z.object({ label: z.string(), title: z.string(), text: z.string(), cta: link }),
    business: z.object({
      label: z.string(),
      title: z.string(),
      text: z.string(),
      points: z.array(z.string()).default([]),
      example: z.object({ label: z.string(), name: z.string(), text: text, href: z.string(), cta: z.string() }),
      cta: z.string(),
    }),
  }),
  manifesto: z.object({
    label: z.string(),
    before: z.string(),
    struck: z.string(),
    after: z.string(),
    theses: z.array(z.object({ title: z.string(), text: z.string() })),
  }),
  cases: z.object({ label: z.string(), title: z.string(), intro: text }),
  conceptDrop: z.object({
    enabled: z.boolean().default(true),
    label: z.string(),
    title: z.string(),
    steps: z.array(z.object({ title: z.string(), text: z.string() })),
    packageTitle: z.string(),
    packageItems: z.array(z.string()),
    price: z.string(),
    priceNote: text,
    cta: link,
  }),
  brief: z.object({
    label: z.string(),
    title: z.string(),
    intro: text,
    fields: z.array(
      z.object({
        name: z.string(),
        label: z.string(),
        kind: z.enum(['text', 'textarea', 'radio', 'checkbox']),
        placeholder: text,
        required: z.boolean().default(false),
        options: z.array(z.string()).default([]),
      }),
    ),
    submit: z.string(),
    sending: z.string(),
    error: z.string(),
    consent: text,
    asideText: z.string(),
    asideLink: link,
  }),
  tools: z.object({
    label: z.string(),
    title: z.string(),
    items: z.array(z.object({ name: z.string(), text: z.string() })),
  }),
  aboutTeaser: z.object({
    label: z.string(),
    photo: photo(image),
    photoAlt: text,
    name: z.string(),
    tagline: z.string(),
    text: z.string(),
    link: link,
  }),
  faq: z.object({
    label: z.string(),
    title: z.string(),
    items: z.array(z.object({ q: z.string(), a: z.string() })),
  }),
  final: z.object({
    before: z.string(),
    marked: z.string(),
    primaryCta: link,
    secondaryCta: link,
  }),
  contactsBlock: z.object({ label: z.string(), title: z.string() }),
}));

const pagePrices = page('prices', () => ({
  subtitle: z.string(),
  durationNote: z.string(),
  included: z.object({ title: z.string(), text: z.string() }),
  conditionsTitle: z.string(),
  conditions: z.array(z.string()),
  howTo: z.object({ title: z.string(), steps: z.array(z.string()), cta: link }),
  brandsStrip: z.object({ text: z.string(), cta: link }),
}));

const pagePhoto = page('photo', () => ({ subtitle: z.string(), empty: z.string() }));

const pageVideo = page('video', () => ({
  subtitle: text,
  groups: z.array(z.object({ key: z.enum(['reels', 'ai', 'brands', 'apps']), title: z.string() })),
  empty: z.string(),
}));

const pageAbout = page('about', ({ image }) => ({
  portrait: photo(image),
  portraitAlt: text,
  firstName: z.string(),
  lastName: z.string(),
  lead: z.string(),
  /** другий абзац під першим (наприклад, про досвід Head of SMM) */
  note: text,
  roles: z.array(z.string()),
  skills: z.object({ title: z.string(), items: z.array(z.object({ title: z.string(), text: z.string() })) }),
  experience: z.object({ title: z.string(), currentLabel: z.string(), industriesLabel: z.string(), industries: z.string() }),
  education: z.object({
    title: z.string(),
    items: z.array(z.object({ school: z.string(), field: z.string(), years: z.string() })),
  }),
  courses: z.object({ title: z.string(), footer: z.string() }),
  model: z.object({ photo: photo(image), photoAlt: text, poemLine: z.string(), primaryCta: link, secondaryCta: link }),
}));

const pageBook = page('book', () => ({
  subtitle: text,
  steps: z.array(z.string()).length(3),
  labels: z.object({
    perHour: z.string(), fixed: z.string(), requestOnly: z.string(), duration: z.string(),
    less: z.string(), more: z.string(), summary: z.string(), summaryFixed: z.string(),
    hourOne: z.string(), hourFew: z.string(), hourMany: z.string(), next: z.string(), back: z.string(),
    prevMonth: z.string(), nextMonth: z.string(), weekdays: z.array(z.string()).length(7),
    loading: z.string(), noSlots: z.string(), pickDay: z.string(), times: z.string(), selected: z.string(),
  }),
  form: z.object({
    name: z.string(), phone: z.string(), telegram: z.string(), telegramPlaceholder: text, email: z.string(),
    comment: z.string(), commentPlaceholder: text, consent: z.string(), submit: z.string(),
    submitRequest: z.string(), sending: z.string(),
  }),
  errors: z.object({
    slotTaken: z.string(), contact: z.string(), email: z.string(), consent: z.string(), generic: z.string(),
    notConfigured: z.string(),
  }),
  conditions: z.array(z.string()),
  success: z.object({
    title: z.string(), text: z.string(), requestTitle: z.string(), requestText: z.string(), cta: z.string(),
    telegramText: z.string(),
  }),
}));

const pageThanks = page('thanks', () => ({ text: z.string(), telegram: z.string(), back: link }));

const pagePrivacy = page('privacy', () => ({}));

/* тексти приватної адмінки /studio (у Decap не виводяться — змінюються рідко) */
const pageStudio = page('studio', () => ({ t: z.record(z.string(), z.string()) }));

export const collections = {
  ui,
  contacts,
  site,
  gallerySettings,
  series,
  cases,
  videos,
  experience,
  courses,
  pageHome,
  pagePrices,
  pagePhoto,
  pageVideo,
  pageAbout,
  pageBook,
  pageThanks,
  pagePrivacy,
  pageStudio,
};
