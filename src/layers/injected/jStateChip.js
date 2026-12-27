function jStateChip(order){const s=jLibraryState(order);return P.jsx(`span`,{className:`aji-state-chip`,"data-state":s,children:s===`admin`?`نسخة الإدارة`:jStates[s]})}
