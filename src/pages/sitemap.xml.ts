// Карта сайту для Google: публічні сторінки + кейси. /studio, /admin, /thanks не потрапляють.
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ site }) => {
  const paths = ['/', '/photo', '/video', '/prices', '/about', '/book', '/privacy'];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
};
