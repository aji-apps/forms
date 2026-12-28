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
  const lines = await p.evaluate(()=>{
    const root=document.querySelector('.xl-emptyc');
    const out=[];
    let el=root;
    while(el && el!==document.body){
      const r=el.getBoundingClientRect();
      out.push(el.tagName.toLowerCase()+'.'+[...el.classList].join('.')+' | '+[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)].join(','));
      let sib=el.previousElementSibling;
      if(sib){ const sr=sib.getBoundingClientRect(); out.push('  prev: '+sib.tagName.toLowerCase()+'.'+[...sib.classList].join('.')+' | '+[Math.round(sr.x),Math.round(sr.y),Math.round(sr.width),Math.round(sr.height)].join(',')); }
      el=el.parentElement;
    }
    return out;
  });
  await ctx.close();
  fs.writeFileSync(out, lines.join('\n'));
}
await run('https://aji-apps.github.io/forms/','/workspace/port/chain-live.txt');
await run('http://127.0.0.1:8899/serve/index.html','/workspace/port/chain-built.txt');
await b.close();
