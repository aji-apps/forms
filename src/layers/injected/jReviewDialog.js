function jReviewDialog({title,kind,onClose,busy=false,children}){
 const node=_.useRef(null),id=_.useId();
 _.useEffect(()=>{const el=node.current,origin=document.activeElement;el.showModal();return()=>{if(origin?.isConnected)origin.focus({preventScroll:true})}},[]);
 return P.jsx(`dialog`,{ref:node,dir:`rtl`,className:`wo-library aji-library aji-review-dialog`,"data-kind":kind,"aria-labelledby":id,onCancel:e=>{e.preventDefault();if(!busy)onClose()},children:P.jsxs(`div`,{className:`wo-library-panel`,children:[
  P.jsxs(`header`,{className:`wo-library-header`,children:[P.jsx(`div`,{className:`wo-library-title`,children:P.jsx(`h2`,{id,children:title})}),P.jsx(`button`,{type:`button`,className:`wo-library-close`,"aria-label":`إغلاق`,disabled:busy,onClick:onClose,children:`×`})]}),children]})});
}
