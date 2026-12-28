import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const b = await chromium.launch();
async function shot(url, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  await p.route('**/rpc/aji_maintenance_status*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ active: false, version: 5, admin: false }) }));
  try { await p.goto(url, { waitUntil: 'load', timeout: 45000 }); } catch (e) { console.log('nav warn', e.message); }
  await p.waitForTimeout(9000);
  await p.screenshot({ path: out });
  const info = await p.evaluate(() => {
    const set = new Set();
    document.querySelectorAll('*').forEach(el => el.classList.forEach(c => { if (c.startsWith('aji-')) set.add(c); }));
    return { text: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 300), ajiClasses: [...set].sort(), nodes: document.querySelectorAll('*').length };
  });
  await ctx.close();
  return info;
}
const built = await shot('http://127.0.0.1:8899/serve/index.html', '/workspace/port/parity-built.png');
const live = await shot('http://127.0.0.1:8899/live/index.html', '/workspace/port/parity-live.png');
console.log('BUILT:', JSON.stringify(built));
console.log('LIVE :', JSON.stringify(live));
await b.close();
