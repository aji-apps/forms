import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const fx = JSON.parse(fs.readFileSync('/workspace/port/fixture-names.json', 'utf8'));
const UID = fx.userId, EMAIL = fx.email;
const order = {
  id: '11111111-1111-4111-8111-111111111111',
  number: 'FIX-1001',
  updated_at: '2026-12-27T10:00:00.000Z',
  aji_copy_kind: null,
  forms: {
    v: 2, list: [1, 4], edits: {}, over: {}, names: fx.names,
    details: { kind: 'تركيب', contractor: 'مقاول تجريبي', feederNo: 'F-77', location: 'موقع تجريبي', startDate: '2026-12-20', startTime: '08:00', permitNo: 'P-1234', description: 'عمل تجريبي للمقارنة', contractorRep: 'ممثل المقاول', consultantRep: 'ممثل الاستشاري' },
    links: {}, linkConfigVersion: fx.mappingVersion, templateRevision: fx.revision,
    archiveRegion: 'riyadh', workState: 'in_progress',
  },
};
const order2 = { ...order, id: '33333333-3333-4333-8333-333333333333', number: 'FIX-1002', updated_at: '2026-12-26T09:00:00.000Z', aji_copy_kind: 'administration' };
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: EMAIL, email_confirmed_at: '2026-12-01T00:00:00Z', user_metadata: { engineer_name: 'مهندس تجريبي' }, app_metadata: { provider: 'email', providers: ['email'] }, created_at: '2026-12-01T00:00:00Z' };
const session = { access_token: 'fixture-token', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now()/1000)+360000, refresh_token: 'fixture-refresh', user };
const files = [
  { name: 'photo-1.jpg', id: 'f1', updated_at: '2026-12-27T09:00:00.000Z', created_at: '2026-12-27T09:00:00.000Z', last_accessed_at: '2026-12-27T09:00:00.000Z', metadata: { size: 145000, mimetype: 'image/jpeg', cacheControl: 'max-age=3600' } },
  { name: 'report.pdf', id: 'f2', updated_at: '2026-12-27T09:05:00.000Z', created_at: '2026-12-27T09:05:00.000Z', last_accessed_at: '2026-12-27T09:05:00.000Z', metadata: { size: 88000, mimetype: 'application/pdf', cacheControl: 'max-age=3600' } },
];
const j = (body, status = 200, headers = {}) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', ...headers }, body: JSON.stringify(body) });

async function install(page) {
  await page.route('**/*supabase.co/**', async route => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname;
    const method = req.method();
    if (path.startsWith('/auth/v1/token')) return route.fulfill(j(session));
    if (path.startsWith('/auth/v1/user')) return route.fulfill(j(user));
    if (path.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, body: '' });
    if (path.startsWith('/auth/v1/')) return route.fulfill(j({}));
    if (path.startsWith('/rest/v1/rpc/aji_maintenance_status')) return route.fulfill(j({ active: false, version: 5, admin: false }));
    if (path.startsWith('/rest/v1/rpc/aji_admin_status')) return route.fulfill(j({ state: 'none' }));
    if (path.startsWith('/rest/v1/rpc/')) return route.fulfill(j({}));
    if (path.startsWith('/rest/v1/work_orders')) {
      if (method === 'GET') return route.fulfill(j([order, order2], 200, { 'content-range': '0-1/2' }));
      return route.fulfill(j([]));
    }
    if (path.startsWith('/rest/v1/')) return route.fulfill(j([]));
    if (path.includes('/storage/v1/object/list/')) return route.fulfill(j(files));
    if (path.includes('/storage/v1/object/')) return route.fulfill({ status: 404, body: '{}' });
    return route.fulfill(j({}));
  });
}

const b = await chromium.launch();
async function run(url, prefix) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  const p = await ctx.newPage();
  await install(p);
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(3500);
  await p.fill('input[type=email]', EMAIL);
  await p.fill('input[type=password]', 'fixture');
  await p.locator('button[type=submit]').click();
  await p.waitForTimeout(6000);
  await p.selectOption('select.aji-region-control', 'riyadh');
  await p.waitForTimeout(2500);
  await p.selectOption('select[aria-label="رقم أمر العمل"]', order.id).catch(async () => { await p.locator('button.aji-recent-row').first().click(); });
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `/workspace/port/${prefix}-order.png` });
  const attInfo = await p.evaluate(() => { const a = document.getElementById('order-attachments'); return { exists: !!a, rings: document.querySelectorAll('.aji-overview-ring').length }; });
  console.log(prefix + ' attachments:', JSON.stringify(attInfo));
  const overview = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 400);
  await p.locator('button.xl-form').first().click().catch(() => {});
  await p.waitForTimeout(4000);
  await p.screenshot({ path: `/workspace/port/${prefix}-form.png` });
  const form = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 300);
  await p.locator('button.xl-back').first().click().catch(()=>{});
  await p.waitForTimeout(2500);
  const att = p.locator('#order-attachments').first();
  await att.click().catch(async () => { await p.locator('button.aji-overview-att').first().click().catch(()=>{}); });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `/workspace/port/${prefix}-att.png` });
  const attText = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 240);
  await ctx.close();
  return { overview, form, attText, errs };
}
const B = await run('http://127.0.0.1:8899/serve/index.html', 'fx-built');
const L = await run('http://127.0.0.1:8899/live/index.html', 'fx-live');
console.log('BUILT overview:', B.overview); console.log('BUILT form:', B.form); console.log('BUILT errs:', B.errs.slice(0,3)); console.log('BUILT att:', B.attText);
console.log('LIVE  overview:', L.overview); console.log('LIVE  form:', L.form); console.log('LIVE  errs:', L.errs.slice(0,3)); console.log('LIVE  att:', L.attText);
await b.close();
