# Reference slice: UI icon set, number/date formatters, recent-order bookkeeping, sort.
# Offsets in the live module: jUI 5847444, jIcon 5847886, jF 5847918, jDate 5847969,
# jFormattedDate 5848104, jRecKey/jRecent/jRecord/jSort from 5848170.

const jUI={user:`M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z`,check:`m5 12 4 4L19 6`,down:`M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4`,clip:`M8 13l6-6a2 2 0 0 1 3 3l-7 7a4 4 0 0 1-6-6l8-8a6 6 0 0 1 8 8l-8 8`,clock:`M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0zM12 6v6l4 2`,right:`m9 18 6-6-6-6`,left:`m15 18-6-6 6-6`,chev:`m6 9 6 6 6-6`,folder:`M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z`};
const jIcon=(d)=>P.jsx(gS,{d});
const jF=new Intl.NumberFormat(`ar-SA-u-nu-latn`);
const jDate=new Intl.DateTimeFormat(`ar-SA-u-ca-gregory-nu-latn`,{day:`numeric`,month:`short`,year:`numeric`,timeZone:`Asia/Riyadh`});
const jFormattedDate=(x)=>Number.isFinite(Date.parse(x))?jDate.format(new Date(x)):``;
const jRecKey=(u)=>`aji-forms:recent:v1:`+u;
function jRecent(u){try{const v=JSON.parse(localStorage.getItem(jRecKey(u))||`{}`);return v&&typeof v===`object`&&!Array.isArray(v)?v:{}}catch{return {}}}
function jRecord(u,id){if(!id)return;try{const v=jRecent(u);v[id]=Date.now();localStorage.setItem(jRecKey(u),JSON.stringify(Object.fromEntries(Object.entries(v).sort((a,b)=>b[1]-a[1]).slice(0,50))))}catch{}}
function jSort(orders,u){const seen=jRecent(u);return orders.slice().sort((a,b)=>(seen[b.id]||0)-(seen[a.id]||0)||(Date.parse(b.updated_at)||0)-(Date.parse(a.updated_at)||0))}
function jFacts(order,sheets,edits,links,signatures){if(!order)return null;const by={};let total=0,filled=0;for(const id of order.forms.list){const sheet=sheets[id];if(!sheet)continue;let count=0,done=0;for(const cell of sheet.cells){if(!cell.i||cell.i===`k`)continue;const key=`${cell.c+sheet.c0},${cell.r+sheet.r0}`;if(T(links[id]?.[key]))continue;count++;const value=edits[id]?.[key]===undefined?cell.v:edits[id][key];if(String(value??``).trim()!==``&&String(value??``).trim()!==`-`)done++}const marks=Object.keys(signatures[id]||{}).length+(order.forms.over?.[id]||[]).filter(x=>x.k===`s`&&x.v).length;total+=count;filled+=done;by[id]={total:count,filled:done,marks}}return {by,total,filled}}
function jRate(filled,total){return filled===total?100:Math.min(99,Math.round(filled*100/total))}
function jMeter({filled,total}
