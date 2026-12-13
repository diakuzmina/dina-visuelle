// Рендер рілу в MP4: кожен кадр — знімок reel.html у потрібний момент часу.
//   node promo/reel/render.cjs uk            → promo/out/dina-visuelle-reel-uk.mp4
//   node promo/reel/render.cjs en            → promo/out/dina-visuelle-reel-en.mp4
//   node promo/reel/render.cjs uk 1.5 9 20   → лише контрольні кадри PNG (секунди) у promo/out/frames-uk/
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const lang = process.argv[2] === 'en' ? 'en' : 'uk';
const only = process.argv.slice(3).map(Number);
const FPS = 30;
const out = path.resolve(__dirname, '../out');
const dir = path.join(out, `frames-${lang}`);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(`file://${path.join(__dirname, 'reel.html')}?lang=${lang}&t=0`);
  await page.evaluate(() => window.ready);
  const stage = page.locator('#stage');
  const duration = await page.evaluate(() => window.DURATION);
  const times = only.length ? only : Array.from({ length: Math.round(duration * FPS) }, (_, i) => i / FPS);
  for (let i = 0; i < times.length; i++) {
    await page.evaluate((t) => window.seek(t), times[i]);
    const file = only.length ? `t${times[i]}.png` : `f${String(i).padStart(5, '0')}.jpg`;
    await stage.screenshot({ path: path.join(dir, file), ...(only.length ? {} : { type: 'jpeg', quality: 92 }) });
    if (!only.length && i % 150 === 0) console.log(`${lang}: ${i}/${times.length}`);
  }
  await browser.close();
  if (only.length) return console.log('кадри:', dir);
  const mp4 = path.join(out, `dina-visuelle-reel-${lang}.mp4`);
  // H.264 + тиха доріжка AAC: Instagram і Meta Ads приймають без перекодування; музику додаєш у застосунку
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'),
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-shortest',
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', mp4]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('готово:', mp4);
})();
