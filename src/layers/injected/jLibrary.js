function jLibrary({orders,userId,currentId,onSelect,onClose}){
 const dialog=_.useRef(null),search=_.useRef(null),title=_.useId();
 const [q,Q]=_.useState(``),[state,setState]=_.useState(`all`);
 _.useEffect(()=>{dialog.current?.showModal();search.current?.focus()},[]);
 const tokens=E7(q).split(` `).filter(Boolean);
 const start=o=>typeof o.forms.details?.startDate===`string`?te(o.forms.details.startDate):``;
 const list=jSort(orders,userId).filter(o=>{
   const d=o.forms.details||{}, candidate=[o.number,d.contractor,d.location].filter(Boolean).map(x=>E7(x));
   return (state===`all`||jLibraryState(o)===state)&&tokens.every(t=>candidate.some(x=>x.includes(t)));
 });
 const label=(name,child)=>P.jsxs(`label`,{className:`xl-sel`,children:[P.jsx(`span`,{children:name}),child]});
 return P.jsx(`dialog`,{ref:dialog,className:`wo-library aji-library`,dir:`rtl`,"aria-labelledby":title,onClick:e=>{if(e.target===e.currentTarget)onClose()},onCancel:e=>{e.preventDefault();onClose()},children:P.jsxs(`div`,{className:`wo-library-panel`,children:[
 P.jsxs(`header`,{className:`wo-library-header`,children:[P.jsxs(`div`,{className:`wo-library-title`,children:[jIcon(jUI.folder),P.jsx(`h2`,{id:title,children:`كل أوامر العمل`})]}),P.jsx(`button`,{className:`wo-library-close`,type:`button`,"aria-label":`إغلاق أوامر العمل`,onClick:onClose,children:`×`})]}),
 P.jsxs(`div`,{className:`wo-library-filter`,children:[label(`ابحث في أوامر العمل`,P.jsx(`input`,{ref:search,type:`search`,autoComplete:`off`,value:q,dir:`auto`,className:`xl-name`,placeholder:`رقم أو موقع أو مقاول`,onChange:e=>Q(e.target.value)})),label(`الحالة`,P.jsxs(`select`,{className:`aji-state-select`,"aria-label":`الحالة`,value:state,onChange:e=>setState(e.target.value),children:[P.jsx(`option`,{value:`all`,children:`كل الحالات`}),...jStateOptions(),orders.some(o=>jLibraryState(o)===`admin`)?P.jsx(`option`,{value:`admin`,children:`نسخ الإدارة`}):null]})),P.jsx(`span`,{className:`wo-library-count`,role:`status`,children:`${jF.format(list.length)} من ${jF.format(orders.length)} أمر عمل`})]}),
 P.jsx(`div`,{className:`wo-library-list`,children:list.length?P.jsx(`ul`,{children:list.map(o=>P.jsx(`li`,{children:P.jsxs(`button`,{type:`button`,className:`wo-library-order`,"aria-current":o.id===currentId?`true`:undefined,onClick:()=>onSelect(o.id),children:[P.jsxs(`span`,{children:[P.jsx(`bdi`,{dir:`ltr`,children:jOrderDisplayTitle(o)}),P.jsx(`small`,{children:[o.forms.details?.location,o.forms.details?.contractor].filter(Boolean).join(` · `)})]}),P.jsxs(`span`,{children:[jStateChip(o),P.jsx(`small`,{children:start(o)?jFormattedDate(start(o)):``})]}),jIcon(jUI.left)]})},o.id))}):P.jsx(`p`,{children:`لا توجد أوامر عمل مطابقة.`})})
 ]})});
}
