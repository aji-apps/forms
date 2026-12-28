import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const sess = JSON.parse(fs.readFileSync('/tmp/prodsession.json','utf8'));
const b = await chromium.launch();
async function run(url, out){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA' });
  await ctx.addInitScript(([k,v]) => { try { localStorage.setItem(k,v); } catch(e){} }, [sess.key, sess.value]);
  const p = await ctx.newPage();
  await p.goto(url,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(8000);
  await p.selectOption('select.aji-region-control','riyadh').catch(()=>{});
  await p.waitForTimeout(2500);
  await p.locator('button.aji-admin-trigger').first().click();
  await p.waitForTimeout(6000);
  const info = await p.evaluate(()=>{
    const q=s=>{const e=document.querySelector(s); if(!e) return 'missing'; const r=e.getBoundingClientRect(); return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)].join(',');};
    return { dialog:q('.aji-admin-dialog'), panel:q('.aji-admin-panel'), header:q('.aji-admin-header'),
      banner:q('.aji-admin-preview'), body:q('.aji-admin-body'), firstRow:q('.wo-library-order'), search:q('input.xl-name'),
      previewText:(document.querySelector('.aji-admin-preview')||{}).textContent||'none',
      bodyScroll:(()=>{const e=document.querySelector('.aji-admin-body'); return e? e.scrollHeight+'/'+e.clientHeight:'na';})(),
      cs:(()=>{const d=document.querySelector('.aji-admin-dialog'), pn=document.querySelector('.aji-admin-panel'); const a=getComputedStyle(d), c=getComputedStyle(pn); return {dlg:a.maxHeight+'|'+a.height, pnl:c.maxHeight+'|'+c.height+'|'+c.overflow};})() };
  });
  await ctx.close();
  fs.writeFileSync(out, JSON.stringify(info,null,1));
}
await run('https://aji-apps.github.io/forms/','/workspace/port/adm4-live.json');
await run('http://127.0.0.1:8899/serve/index.html','/workspace/port/adm4-built.json');
await b.close();
