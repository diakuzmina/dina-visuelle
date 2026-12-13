// Карта сайту для Google: публічні сторінки й кейси обома мовами (з hreflang).
// /studio, /admin, /thanks не потрапляють.
import type { APIRoute } from 'astro';
import { getCases, localize } from '@/lib/content';

export const GET: APIRoute = async ({ site }) => {
  const cases = await getCases();
  const paths = ['/', '/photo/', '/video/', '/prices/', '/about/', '/book/', '/privacy/', ...cases.map((c) => `/work/${c.id}/`)];
  const urls = paths
    .flatMap((p) => {
      const alt = (['uk', 'en'] as const)
        .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${new URL(localize(p, l), site)}"/>`)
        .join('\n');
      return (['uk', 'en'] as const).map((l) => `  <url>\n    <loc>${new URL(localize(p, l), site)}</loc>\n${alt}\n  </url>`);
    })
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml; charset=utf-8' } },
  );
};
