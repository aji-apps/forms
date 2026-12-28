import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const sess = JSON.parse(fs.readFileSync('/tmp/prodsession.json','utf8'));
const b = await chromium.launch();
async function run(url, prefix){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA' });
  await ctx.addInitScript(([k,v]) => { try { localStorage.setItem(k,v); } catch(e){} }, [sess.key, sess.value]);
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(8000);
  const login = await p.locator('input[type=password]').count();
  await p.selectOption('select.aji-region-control','riyadh').catch(()=>{});
  await p.waitForTimeout(3000);
  const trig = p.locator('button.aji-admin-trigger').first();
  const hasTrig = await trig.count();
  if (hasTrig) { await trig.click(); await p.waitForTimeout(6000); }
  await p.screenshot({ path:`/workspace/port/${prefix}-admin.png` });
  const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,1200);
  const dlg = await p.evaluate(()=>{ const d=document.querySelector('.aji-admin-dialog'); return d?d.className:'none'; });
  const inputs = await p.evaluate(()=>[...document.querySelectorAll('.aji-admin-dialog input, .aji-admin-dialog select, .aji-admin-dialog button')].map(e=>e.tagName+' '+(e.type||'')+' '+(e.className||'').slice(0,30)+' '+(e.innerText||'').slice(0,25)).slice(0,25));
  await ctx.close();
  return {login, hasTrig, dlg, txt, inputs, errs:errs.slice(0,3)};
}
const L = await run('https://aji-apps.github.io/forms/','ap-live');
const B = await run('http://127.0.0.1:8899/serve/index.html','ap-built');
fs.writeFileSync('/workspace/port/ap-live.json', JSON.stringify(L,null,1));
fs.writeFileSync('/workspace/port/ap-built.json', JSON.stringify(B,null,1));
console.log('LIVE login', L.login, 'trig', L.hasTrig, 'dlg', L.dlg, 'errs', L.errs);
console.log('BUILT login', B.login, 'trig', B.hasTrig, 'dlg', B.dlg, 'errs', B.errs);
console.log('LIVE inputs:', JSON.stringify(L.inputs));
console.log('BUILT inputs:', JSON.stringify(B.inputs));
await b.close();
