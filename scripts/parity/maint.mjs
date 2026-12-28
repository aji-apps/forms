import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const b = await chromium.launch();
async function shot(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', url, e.message));
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(12000);
  const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 400);
  await p.screenshot({ path: out });
  await ctx.close();
  return txt;
}
console.log('BUILT:', await shot('http://127.0.0.1:8899/serve/index.html', '/workspace/port/maint-built.png'));
console.log('LIVE :', await shot('http://127.0.0.1:8899/live/index.html', '/workspace/port/maint-live.png'));
await b.close();
