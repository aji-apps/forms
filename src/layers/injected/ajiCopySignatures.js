function ajiCopySignatures(original,sourceSheet,copySheet,sourceIndex,retained,fresh){
    if(sourceIndex===void 0||!original||sourceSheet!==copySheet)return fresh||{};
    const prior=original.signatures[sourceIndex]||{};
    const isContractor=cell=>original.linked[sourceIndex]?.[cell]===`contractorSignature`;
    if(retained)return prior;
    const contractor=Object.fromEntries(Object.entries(prior).filter(([cell])=>isContractor(cell)));
    return {...contractor,...fresh};
}
