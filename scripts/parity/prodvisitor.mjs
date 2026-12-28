import { chromium } from '/workspace/aji/maintenance/node_modules/playwright/index.mjs';
const b = await chromium.launch();
async function shot(url, out){
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-SA' });
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url,{waitUntil:'load',timeout:60000});
  await p.waitForTimeout(6000);
  const txt=(await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,400);
  const hasLogin = await p.locator('input[type=email]').count();
  await p.screenshot({path:out});
  await ctx.close();
  return {txt, hasLogin, errs:errs.slice(0,3)};
}
const live = await shot('https://aji-apps.github.io/forms/', '/workspace/port/prod-live-visitor.png');
const built = await shot('http://127.0.0.1:8899/serve/index.html', '/workspace/port/prod-built-visitor.png');
console.log('LIVE  login inputs:', live.hasLogin, '| text:', live.txt, '| errs:', live.errs);
console.log('BUILT login inputs:', built.hasLogin, '| text:', built.txt, '| errs:', built.errs);
await b.close();
