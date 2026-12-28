import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const email='qa-img-1798386843527@example.com', pass='Qa-Image-1227x';
const b = await chromium.launch();
const stub = r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ active: false, version: 5, admin: false }) });
async function run(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  await p.route('**/rpc/aji_maintenance_status*', stub);
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(4000);
  await p.fill('input[type=email]', email); await p.fill('input[type=password]', pass);
  await p.locator('button[type=submit]').click();
  await p.waitForTimeout(9000);
  const dark = p.getByRole('button', { name: /داكن/ }).first();
  if (await dark.count()) await dark.click();
  await p.waitForTimeout(2000);
  const attr = await p.evaluate(() => document.documentElement.getAttribute('data-aji-appearance'));
  await p.screenshot({ path: out });
  await ctx.close();
  return attr;
}
console.log('BUILT appearance:', await run('http://127.0.0.1:8899/serve/index.html', '/workspace/port/dark-built.png'));
console.log('LIVE  appearance:', await run('http://127.0.0.1:8899/live/index.html', '/workspace/port/dark-live.png'));
await b.close();
