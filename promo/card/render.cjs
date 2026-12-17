// Візитка 50×50 (+2 мм виліт): растр ефектів 600 dpi + векторний текст → PDF (RGB) → CMYK FOGRA39 через Ghostscript.
// Запуск: node promo/card/render.cjs   (потрібні playwright, ghostscript; профіль: promo/card/icc/FOGRA39L.icc)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const dir = __dirname;
const out = path.join(dir, 'out');
fs.mkdirSync(out, { recursive: true });
const url = (q) => 'file://' + path.join(dir, 'card.html') + '?' + q;

(async () => {
  const browser = await chromium.launch();
  const shot = async (q, file, dsf) => {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: dsf });
    await page.goto(url(q));
    await page.evaluate(() => window.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, file), omitBackground: q.includes('layer=bg') ? false : false });
    await page.close();
  };
  const DPI600 = 1275.6 / 1080; // 54 мм при 600 dpi
  for (const side of ['front', 'back']) {
    await shot(`side=${side}&layer=bg`, `bg-${side}.png`, DPI600);
    await shot(`side=${side}&layer=full`, `preview-${side}.png`, 1);
    await shot(`side=${side}&layer=full&guides=1`, `guides-${side}.png`, 1);
  }
  const page = await browser.newPage();
  await page.goto(url('layer=print'));
  await page.evaluate(() => window.ready);
  await page.waitForTimeout(300);
  await page.pdf({ path: path.join(out, 'card-rgb.pdf'), width: '54mm', height: '54mm', printBackground: true, preferCSSPageSize: true });
  await browser.close();

  const py = (a, b) => execFileSync('python3', [path.join(dir, 'boxes.py'), a, b], { stdio: 'inherit' });
  py(path.join(out, 'card-rgb.pdf'), path.join(out, 'card-rgb-boxed.pdf'));
  const icc = path.join(dir, 'icc', 'FOGRA39L.icc');
  execFileSync('gs', [
    '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.6',
    '-sColorConversionStrategy=CMYK', '-sProcessColorModel=DeviceCMYK',
    `-sOutputICCProfile=${icc}`,
    '-dRenderIntent=1',
    '-dDownsampleColorImages=false', '-dAutoFilterColorImages=false', '-dColorImageFilter=/FlateEncode',
    '-dEmbedAllFonts=true', '-dSubsetFonts=true',
    `-sOutputFile=${path.join(out, 'cmyk-tmp.pdf')}`,
    path.join(out, 'card-rgb-boxed.pdf'),
  ], { stdio: 'inherit' });
  py(path.join(out, 'cmyk-tmp.pdf'), path.join(out, 'DINA_VISUELLE_card_50x50_bleed2mm_CMYK.pdf'));
  fs.rmSync(path.join(out, 'cmyk-tmp.pdf'));
  fs.rmSync(path.join(out, 'card-rgb-boxed.pdf'));
  console.log('done');
})();
