import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const b = await chromium.launch();
async function shot(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA', hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.route('**/rpc/aji_maintenance_status*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ active: false, version: 5, admin: false }) }));
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await p.waitForTimeout(1200);
  const cls = await p.evaluate(() => { const el = document.querySelector('.xl-splash'); return el ? el.className : 'no-splash'; });
  await p.screenshot({ path: out });
  await ctx.close();
  return cls;
}
console.log('BUILT splash:', await shot('http://127.0.0.1:8899/serve/index.html', '/workspace/port/splash-built.png'));
console.log('LIVE  splash:', await shot('http://127.0.0.1:8899/live/index.html', '/workspace/port/splash-live.png'));
await b.close();
