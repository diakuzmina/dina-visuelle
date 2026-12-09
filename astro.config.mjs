// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig, fontProviders } from 'astro/config';

// Шрифти беруться з npm-пакетів @fontsource і віддаються з самого сайту:
// без запитів до Google, з preload і підібраним запасним шрифтом — текст не «стрибає» під час завантаження.
const SUBSETS = ['latin', 'cyrillic'];
function font(pkg, name, cssVariable, weights, fallbacks, subsets = SUBSETS) {
  const variants = weights.flatMap((weight) => {
    const css = readFileSync(`./node_modules/@fontsource/${pkg}/${weight}.css`, 'utf8');
    return subsets.map((subset) => {
      const block = css.split('@font-face').find((b) => b.includes(`${pkg}-${subset}-${weight}-normal.woff2`)) ?? '';
      const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
      return {
        weight,
        style: /** @type {const} */ ('normal'),
        display: /** @type {const} */ ('swap'),
        src: [`./node_modules/@fontsource/${pkg}/files/${pkg}-${subset}-${weight}-normal.woff2`],
        ...(range ? { unicodeRange: /** @type {[string]} */ ([range.trim()]) } : {}),
      };
    });
  });
  return { provider: fontProviders.local(), name, cssVariable, fallbacks, options: { variants } };
}

// site — адреса сайту на Netlify; оновимо після першого деплою
export default defineConfig({
  site: 'https://dina-visuelle.netlify.app',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  fonts: [
    font('inter', 'Inter', '--font-inter', [400, 500, 600], ['sans-serif']),
    font('oswald', 'Oswald', '--font-oswald', [500, 700], ['sans-serif']),
    font('jetbrains-mono', 'JetBrains Mono', '--font-mono', [400, 500], ['monospace']),
    font('unbounded', 'Unbounded', '--font-unbounded', [800], ['sans-serif'], ['latin']), // лише логотип
  ],
});
