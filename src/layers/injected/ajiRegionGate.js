function ajiRegionGate({value,onChange,disabled}){
 return P.jsxs(`section`,{className:`aji-region-gate`,"aria-label":`اختيار الإدارة`,children:[
  P.jsxs(`label`,{children:[P.jsx(`span`,{children:`الإدارة`}),P.jsxs(`select`,{className:`aji-state-select aji-region-control`,"aria-label":`الإدارة`,value,disabled,onChange:e=>onChange(e.target.value),children:[P.jsx(`option`,{value:``,disabled:!0,children:`اختر الإدارة`}),...Object.entries(ajiArchiveRegions).map(([id,name])=>P.jsx(`option`,{value:id,children:name},id))]})]}),

 ]});
}
