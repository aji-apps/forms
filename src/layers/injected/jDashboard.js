function jDashboard({orders,onBrowse}){
 return P.jsx(`section`,{className:`aji-dashboard aji-home-library`,"aria-label":`أوامر العمل`,children:P.jsxs(`button`,{className:`wo-library-trigger aji-dashboard-library`,type:`button`,"aria-haspopup":`dialog`,onClick:onBrowse,children:[jIcon(jUI.folder),` كل أوامر العمل`,P.jsx(`span`,{className:`wo-library-trigger-count`,"aria-hidden":`true`,children:orders.length})]})});
}
