function ajiOriginalContractor(source){
    const details=source?.forms.details;
    const text=field=>typeof details?.[field]===`string`?details[field]:``;
    const mark=text(`contractorSignature`);
    return {contractor:text(`contractor`),contractorRep:text(`contractorRep`),contractorSignature:mark.startsWith(`data:image/png;base64,`)?mark:``};
}
