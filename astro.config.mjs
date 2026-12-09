// @ts-check
import { defineConfig } from 'astro/config';

// site — адреса сайту на Netlify; оновимо після першого деплою
export default defineConfig({
  site: 'https://dina-visuelle.netlify.app',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
