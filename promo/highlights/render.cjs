const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  for (const v of ['dark', 'light']) {
    await p.goto(`file://${path.join(__dirname, 'highlight.html')}?v=${v}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, `highlight_lightlab_${v}.png`) });
  }
  await b.close();
})();
