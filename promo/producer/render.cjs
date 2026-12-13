// Рендер продюсерського рілу в MP4 зі звуком.
//   node promo/producer/render.cjs uk           → promo/out/dina-producer-uk.mp4
//   node promo/producer/render.cjs en 3 9.5 20  → лише контрольні кадри PNG (секунди)
// Трек: promo/producer/audio/track.mp3 (у git не потрапляє, бо музика чужа).
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const lang = process.argv[2] === 'en' ? 'en' : 'uk';
const only = process.argv.slice(3).map(Number);
const FPS = 30;
const out = path.resolve(__dirname, '../out');
const dir = path.join(out, `producer-frames-${lang}`);
const audio = path.join(__dirname, 'audio/track.mp3');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

// кадри відеокліпів для карток (беруться з відео сайту; у git не зберігаються)
const CLIPS = { 'choose-life': 6.0, 'french-night': 7.2, 'vulchyn-fit-reel': 6.2, 'apollon-vulchyn': 8.6 };
for (const [name, start] of Object.entries(CLIPS)) {
  const cdir = path.join(__dirname, 'clips', name);
  if (fs.existsSync(path.join(cdir, 'f096.jpg'))) continue;
  fs.mkdirSync(cdir, { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(start), '-t', '3.2', '-i', path.resolve(__dirname, '../../public/video-files', name + '.mp4'),
    '-vf', 'fps=30,scale=480:-2', '-q:v', '4', path.join(cdir, 'f%03d.jpg')]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(`file://${path.join(__dirname, 'producer.html')}?lang=${lang}&t=0`);
  await page.evaluate(() => window.ready);
  const { duration, audioStart } = await page.evaluate(() => ({ duration: window.DURATION, audioStart: window.AUDIO_START }));
  const stage = page.locator('#stage');
  const times = only.length ? only : Array.from({ length: Math.round(duration * FPS) }, (_, i) => i / FPS);
  for (let i = 0; i < times.length; i++) {
    await page.evaluate(async (t) => { window.seek(t); await Promise.all([...document.images].map((im) => im.decode().catch(() => {}))); }, times[i]);
    const file = only.length ? `t${times[i]}.png` : `f${String(i).padStart(5, '0')}.jpg`;
    await stage.screenshot({ path: path.join(dir, file), ...(only.length ? {} : { type: 'jpeg', quality: 92 }) });
    if (!only.length && i % 150 === 0) console.log(`${lang}: ${i}/${times.length}`);
  }
  await browser.close();
  if (only.length) return console.log('кадри:', dir);
  const mp4 = path.join(out, `dina-producer-${lang}.mp4`);
  const audioArgs = fs.existsSync(audio)
    ? ['-ss', String(audioStart), '-t', String(duration), '-i', audio]
    : ['-f', 'lavfi', '-t', String(duration), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), ...audioArgs,
    '-af', `afade=t=in:d=0.05,afade=t=out:st=${(duration - 1.6).toFixed(2)}:d=1.6`,
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', mp4]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('готово:', mp4);
})();
