function jExportReview({missing,onClose,onConfirm}){return P.jsx(jReviewDialog,{title:`بيانات ناقصة قبل التصدير`,kind:`export`,onClose,children:P.jsxs(P.Fragment,{children:[
 P.jsx(`p`,{className:`aji-review-note`,children:`راجع الحقول التالية، أو تابع التصدير بدونها. لم يُنشأ ملف بعد.`}),
 P.jsx(`ul`,{className:`aji-review-missing`,children:missing.map(([name,labels],i)=>P.jsxs(`li`,{children:[P.jsx(`strong`,{children:name}),P.jsx(`span`,{children:labels.join(`، `)})]},i))}),
 P.jsxs(`div`,{className:`aji-review-buttons`,children:[P.jsx(`button`,{type:`button`,className:`aji-primary`,autoFocus:true,onClick:onClose,children:`رجوع للمراجعة`}),P.jsx(`button`,{type:`button`,className:`aji-secondary`,onClick:onConfirm,children:`صدّر رغم النقص`})]})]})})}
