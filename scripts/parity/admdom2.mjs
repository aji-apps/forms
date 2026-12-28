import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const sess = JSON.parse(fs.readFileSync('/tmp/prodsession.json','utf8'));
const b = await chromium.launch();
async function run(url){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA' });
  await ctx.addInitScript(([k,v]) => { try { localStorage.setItem(k,v); } catch(e){} }, [sess.key, sess.value]);
  const p = await ctx.newPage();
  await p.goto(url,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(8000);
  await p.selectOption('select.aji-region-control','riyadh').catch(()=>{});
  await p.waitForTimeout(2500);
  await p.locator('button.aji-admin-trigger').first().click();
  await p.waitForTimeout(5000);
  const rects = await p.evaluate(()=>{
    const sels=['.aji-admin-dialog','.aji-admin-panel','.aji-admin-header','.aji-admin-body','.aji-admin-mfa p','.aji-admin-mfa form','.xl-sel','.xl-name','button.xl-go','.xl-emptyc'];
    const out={};
    for(const s of sels){ const e=document.querySelector(s); if(!e){out[s]='missing';continue;} const r=e.getBoundingClientRect(); out[s]=[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)].join(','); }
    return out;
  });
  await ctx.close();
  return rects;
}
const L = await run('https://aji-apps.github.io/forms/');
const B = await run('http://127.0.0.1:8899/serve/index.html');
for (const k of Object.keys(L)) console.log(L[k]===B[k]?'SAME':'DIFF', k, 'live', L[k], '| built', B[k]);
await b.close();
