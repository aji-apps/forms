function ajiCopyView(copy,source,sheets){
    const sourceSheets=source?be(source.forms):[];
    const sourceView=source?ne(source,sourceSheets):null;
    const view=ne({...copy,forms:{...copy.forms,details:{...copy.forms.details,...ajiOriginalContractor(source)}}},sheets);
    if(!sourceView)return view;
    const sourceIndexes=new Map(sourceSheets.map((sheet,index)=>[sheet,index]));
    for(const [index,sheet] of sheets.entries()){
        const prior=sourceIndexes.get(sheet);
        if(prior===void 0||!source.forms.list.includes(prior))continue;
        for(const [cell,field] of Object.entries(sourceView.linked[prior])){
            if(!ajiContractorNameField(field))continue;
            // Preserve the exact resolved source cell, including a blank or a pre-link saved value.
            view.all[index]={...view.all[index]};
            if(Object.hasOwn(sourceView.all[prior],cell))view.all[index][cell]=sourceView.all[prior][cell];
            else delete view.all[index][cell];
            view.linked[index][cell]=field;
        }
    }
    return view;
}
