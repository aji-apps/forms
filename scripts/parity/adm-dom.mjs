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
    if (path.startsWith('/rest/v1/rpc/aji_admin_status')) return route.fulfill(j({ state: 'ready', preview: true }));
    if (path.startsWith('/rest/v1/rpc/aji_admin_accounts')) return route.fulfill(j([]));
    if (path.startsWith('/rest/v1/rpc/aji_admin_regional_orders')) return route.fulfill(j([]));
    if (path.startsWith('/rest/v1/rpc/aji_admin_order_view')) return route.fulfill(j({}));
    if (path.startsWith('/rest/v1/rpc/aji_admin_manage_account')) return route.fulfill(j({}));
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
async function dump(url){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA'});
  const p = await ctx.newPage();
  await install(p);
  await p.goto(url,{waitUntil:'load',timeout:45000});
  await p.waitForTimeout(3500);
  await p.fill('input[type=email]', EMAIL);
  await p.fill('input[type=password]','fixture');
  await p.locator('button[type=submit]').click();
  await p.waitForTimeout(6000);
  await p.selectOption('select.aji-region-control','riyadh');
  await p.waitForTimeout(2500);
  await p.locator('button.aji-admin-trigger').first().click();
  await p.waitForTimeout(3500);
  const out = await p.evaluate(()=>{
    const d=document.querySelector('.aji-admin-dialog');
    const walk=(el,depth)=>{
      const cls=[...el.classList].join('.');
      const r=el.getBoundingClientRect();
      const lines=[' '.repeat(depth)+el.tagName.toLowerCase()+(cls?'.'+cls:'')+' | '+Math.round(r.x)+','+Math.round(r.y)+' '+Math.round(r.width)+'x'+Math.round(r.height)];
      for(const c of el.children) lines.push(...walk(c,depth+1));
      return lines;
    };
    return walk(d,0).join('\n');
  });
  await ctx.close();
  return out;
}
fs.writeFileSync('/workspace/port/adm-built-dom.txt', await dump('http://127.0.0.1:8899/serve/index.html'));
fs.writeFileSync('/workspace/port/adm-live-dom.txt', await dump('http://127.0.0.1:8899/live/index.html'));
await b.close();
