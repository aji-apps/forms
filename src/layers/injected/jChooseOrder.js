function jChooseOrder({hasOrders}){
 return P.jsxs(`section`,{className:`xl-emptyc aji-home-order-guide`,children:[P.jsx(`div`,{className:`xl-bubble`,children:P.jsx(T7,{})}),P.jsx(`b`,{children:hasOrders?`اختر أمر عمل`:`لا توجد أوامر عمل بعد`}),P.jsx(`span`,{children:hasOrders?`اختر أمر عمل من القائمة لعرض نماذجه.`:`اضغط على «أمر عمل جديد»، وأدخل رقمه، ثم اختر النماذج المطلوبة.`})]});
}
