import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const fx = JSON.parse(fs.readFileSync('/workspace/port/fixture-names.json', 'utf8'));
const UID = fx.userId, EMAIL = fx.email;
const order = {
  id: '11111111-1111-4111-8111-111111111111', number: 'FIX-1001', updated_at: '2026-12-27T10:00:00.000Z', aji_copy_kind: null,
  forms: { v: 2, list: [1, 4], edits: {}, over: {}, names: fx.names,
    details: { kind: 'تركيب', contractor: 'مقاول تجريبي', feederNo: 'F-77', location: 'موقع تجريبي', startDate: '2026-12-20', startTime: '08:00', permitNo: 'P-1234', description: 'عمل تجريبي للمقارنة', contractorRep: 'ممثل المقاول', consultantRep: 'ممثل الاستشاري' },
    links: {}, linkConfigVersion: fx.mappingVersion, templateRevision: fx.revision, archiveRegion: 'riyadh', workState: 'in_progress' },
};
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: EMAIL, email_confirmed_at: '2026-12-01T00:00:00Z', user_metadata: { engineer_name: 'مهندس تجريبي' }, app_metadata: { provider: 'email', providers: ['email'] }, created_at: '2026-12-01T00:00:00Z' };
const session = { access_token: 'fixture-token', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now()/1000)+360000, refresh_token: 'fixture-refresh', user };
const j = (body, status = 200, headers = {}) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', ...headers }, body: JSON.stringify(body) });
async function install(page) {
  await page.route('**/*supabase.co/**', async route => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname;
    if (path.startsWith('/auth/v1/token')) return route.fulfill(j(session));
    if (path.startsWith('/auth/v1/user')) return route.fulfill(j(user));
    if (path.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, body: '' });
    if (path.startsWith('/auth/v1/')) return route.fulfill(j({}));
    if (path.startsWith('/rest/v1/rpc/aji_maintenance_status')) return route.fulfill(j({ active: false, version: 5, admin: false }));
    if (path.startsWith('/rest/v1/rpc/aji_admin_status')) return route.fulfill(j({ state: 'none' }));
    if (path.startsWith('/rest/v1/rpc/')) return route.fulfill(j({}));
    if (path.startsWith('/rest/v1/work_orders')) return req.method() === 'GET' ? route.fulfill(j([order], 200, { 'content-range': '0-0/1' })) : route.fulfill(j([]));
    if (path.startsWith('/rest/v1/')) return route.fulfill(j([]));
    return route.fulfill(j({}));
  });
}
const b = await chromium.launch();
async function run(url, tag) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage(); await install(p);
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(3500);
  await p.fill('input[type=email]', EMAIL); await p.fill('input[type=password]', 'fixture');
  await p.locator('button[type=submit]').click(); await p.waitForTimeout(6000);
  await p.selectOption('select.aji-region-control', 'riyadh'); await p.waitForTimeout(2500);
  await p.selectOption('select[aria-label="رقم أمر العمل"]', order.id).catch(async () => { await p.locator('button.aji-recent-row').first().click(); });
  await p.waitForTimeout(3000);
  await p.locator('button.xl-form').first().click().catch(()=>{}); await p.waitForTimeout(4500);
  const info = await p.evaluate(() => {
    const q = s => document.querySelector(s);
    const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +r.top.toFixed(1), pad: cs.padding, margin: cs.margin, gap: cs.rowGap + '/' + cs.columnGap, cls: (el.className || '').toString().slice(0, 70) }; };
    const paper = q('.xl-paper');
    const tools = q('.xl-tools');
    const zoom = q('.aji-view-zoom-value');
    const chain = []; let el = paper;
    while (el && el !== document.body && chain.length < 7) { chain.push({ tag: el.tagName.toLowerCase(), ...box(el) }); el = el.parentElement; }
    return { zoom: zoom ? zoom.textContent : null, paperWidth: paper ? paper.style.width : null, paperZoom: paper ? paper.style.zoom : null, tools: box(tools), chain };
  });
  console.log(tag, JSON.stringify(info, null, 1));
  await ctx.close();
}
await run('http://127.0.0.1:8899/serve/index.html', 'BUILT');
await run('http://127.0.0.1:8899/live/index.html', 'LIVE');
await b.close();
