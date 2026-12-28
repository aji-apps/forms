import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const stub = r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ active: false, version: 5, admin: false }) });
async function run(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  await p.route('**/rpc/aji_maintenance_status*', stub);
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(6000);
  const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,300);
  await p.screenshot({ path: out });
  await ctx.close();
  return txt;
}
console.log('BUILT:', await run('http://127.0.0.1:8899/serve/index.html?recovery=1', '/workspace/port/recov-built.png'));
console.log('LIVE :', await run('http://127.0.0.1:8899/live/index.html?recovery=1', '/workspace/port/recov-live.png'));
await b.close();
