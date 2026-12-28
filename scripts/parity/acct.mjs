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
  const trig = p.locator('button.aji-account-slot-trigger').first();
  if (await trig.count()) await trig.click();
  await p.waitForTimeout(2000);
  const dlg = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.className : 'none'; });
  await p.screenshot({ path: out });
  const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,300);
  await ctx.close();
  return { dlg, txt };
}
const B = await run('http://127.0.0.1:8899/serve/index.html', '/workspace/port/acct-built.png');
const L = await run('http://127.0.0.1:8899/live/index.html', '/workspace/port/acct-live.png');
console.log('BUILT', JSON.stringify(B));
console.log('LIVE ', JSON.stringify(L));
await b.close();
