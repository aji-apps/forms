import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const email='qa-img-1798386843527@example.com', pass='Qa-Image-1227x';
const b = await chromium.launch();
const stub = r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ active: false, version: 5, admin: false }) });
async function open(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  await p.route('**/rpc/aji_maintenance_status*', stub);
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(4000);
  await p.fill('input[type=email]', email); await p.fill('input[type=password]', pass);
  await p.locator('button[type=submit]').click();
  await p.waitForTimeout(9000);
  await p.selectOption('select.aji-region-control', 'riyadh');
  await p.waitForTimeout(2500);
  console.log(url.includes('live') ? 'LIVE' : 'BUILT', 'trigger count', await p.locator('.wo-library-trigger').count());
  await p.locator('.wo-library-trigger').first().click();
  await p.waitForTimeout(2000);
  const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 500);
  const cls = await p.evaluate(() => { const d=document.querySelector('dialog'); return d ? d.className : 'none'; });
  await p.screenshot({ path: out });
  await ctx.close();
  return { txt, cls };
}
const built = await open('http://127.0.0.1:8899/serve/index.html', '/workspace/port/lib-built.png');
const live = await open('http://127.0.0.1:8899/live/index.html', '/workspace/port/lib-live.png');
console.log('BUILT dialog:', built.cls, '\n  ', built.txt);
console.log('LIVE  dialog:', live.cls, '\n  ', live.txt);
await b.close();
