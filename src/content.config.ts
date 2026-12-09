import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/*
 * Увесь текст сайту живе в src/content і редагується через /admin (Decap CMS).
 * Мовна структура: тексти інтерфейсу лежать у src/content/ui/<мова>.json
 * (зараз лише uk.json; en.json додамо разом із перемикачем UA/EN).
 */

const link = z.object({ label: z.string(), href: z.string() });

const ui = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/ui' }),
  schema: z.object({
    lang: z.string(),
    brand: z.object({ logo: z.string(), wordmark: z.string(), name: z.string() }),
    nav: z.object({
      items: z.array(link),
      cta: link,
      menuOpen: z.string(),
      menuClose: z.string(),
      skipToContent: z.string(),
    }),
    footer: z.object({
      copyright: z.string(),
      from: z.string(),
      privacy: link,
    }),
  }),
});

const contacts = defineCollection({
  loader: glob({ pattern: 'contacts.json', base: './src/content/settings' }),
  schema: z.object({
    homeCity: z.string(),
    fromLine: z.string(),
    cities: z.array(z.string()),
    telegramUsername: z.string(),
    telegramBookingText: z.string(),
    email: z.string(),
    phone: z.string(),
    items: z.array(
      z.object({
        label: z.string(),
        note: z.string(),
        value: z.string(),
        url: z.string(),
      }),
    ),
  }),
});

const site = defineCollection({
  loader: glob({ pattern: 'site.json', base: './src/content/settings' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    ga4Id: z.string().optional().default(''),
    metaPixelId: z.string().optional().default(''),
  }),
});

export const collections = { ui, contacts, site };
