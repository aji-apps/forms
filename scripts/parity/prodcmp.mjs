import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b = await chromium.launch();
const state = JSON.parse(fs.readFileSync('/workspace/port/qa-state.json','utf8'));
const origin = (state.origins||[]).find(o=>o.origin.includes('aji-apps.github.io'));
const ls = (origin && origin.localStorage) || [];
async function run(url, prefix){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA', storageState:'/workspace/port/qa-state.json' });
  if (!url.startsWith('https://aji-apps.github.io')) {
    await ctx.addInitScript((items) => { try { for (const {name, value} of items) localStorage.setItem(name, value); } catch(e){} }, ls);
  }
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(8000);
  await p.selectOption('select.aji-region-control','riyadh').catch(()=>{});
  await p.waitForTimeout(3000);
  const val = await p.evaluate(()=>{ const s=document.querySelector('select[aria-label="رقم أمر العمل"]'); if(!s) return null; const o=[...s.options].find(o=>o.textContent.includes('QA-PARITY-1')); return o?o.value:null; });
  if (val) await p.selectOption('select[aria-label="رقم أمر العمل"]', val).catch(e=>console.log(prefix,'select err',e.message));
  else console.log(prefix,'order option not found');
  await p.waitForTimeout(5000);
  await p.screenshot({ path:`/workspace/port/${prefix}-order.png` });
  const att = p.locator('#order-attachments');
  if (await att.count()) { await att.scrollIntoViewIfNeeded().catch(()=>{}); await p.waitForTimeout(1500); await att.screenshot({ path:`/workspace/port/${prefix}-att.png` }).catch(e=>console.log(prefix,'att shot err',e.message)); }
  const overview=(await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,700);
  const ringInfo = await p.evaluate(()=>({rings:document.querySelectorAll('.aji-overview-ring').length, imgs:document.querySelectorAll('#order-attachments img').length}));
  await p.locator('button.xl-form').first().click().catch(e=>console.log(prefix,'form err',e.message));
  await p.waitForTimeout(6000);
  await p.screenshot({ path:`/workspace/port/${prefix}-form.png` });
  const form=(await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,600);
  await ctx.close();
  return {val, overview, ringInfo, form, errs:errs.slice(0,3)};
}
const L = await run('https://aji-apps.github.io/forms/','pc-live');
const B = await run('http://127.0.0.1:8899/serve/index.html','pc-built');
fs.writeFileSync('/workspace/port/pc-live.json', JSON.stringify(L,null,1));
fs.writeFileSync('/workspace/port/pc-built.json', JSON.stringify(B,null,1));
console.log('LIVE  ringInfo:', JSON.stringify(L.ringInfo), 'errs', L.errs);
console.log('BUILT ringInfo:', JSON.stringify(B.ringInfo), 'errs', B.errs);
await b.close();
