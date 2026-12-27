function jExportMissing(order,sheets,edits,refs,local){
 const d=order.forms.details||{},base=[];
 if(!jPresent(order.number))base.push(C.number);
 if(!jPresent(d.kind))base.push(C.kind);
 const result=base.length?[[`بيانات أمر العمل`,base]]:[];
 const evaluated=new Map();
 for(const i of order.forms.list){
  const sh=sheets[i];if(!sh)continue;
  const names=new Set();
  for(const [key,field] of jExportFields[sh.orig.trim()]||[]){
   const [col,row]=key.split(`,`).map(Number),cell=sh.cells.find(c=>c.c+sh.c0===col&&c.r+sh.r0===row);
   if(!cell||(!cell.i&&cell.k!==`f`))continue;
   if(!evaluated.has(i))evaluated.set(i,de(local?.[i]||edits,sheets,refs?.[i]));
   const value=evaluated.get(i).get(i,col,row);
   const label=C[field]||jExtraFieldLabel[field];
   if(!base.includes(label)&&!jPresent(value,cell.k===`f`))names.add(label);
  }
  if(names.size)result.push([sh.name,[...names]]);
 }
 return result;
}
