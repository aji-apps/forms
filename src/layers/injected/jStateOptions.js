function jStateOptions(){return Object.entries(jStates).map(([value,label])=>P.jsx(`option`,{value,children:label},value))}
