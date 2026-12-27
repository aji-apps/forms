// Rendering and revision identity for the observed Administration copy flow.
// The authorization decision stays with the existing server gate.
import { dmy, makeEval, type Item, type Sheet, type Edits } from './Sheet';
import { address, consultantPlacement, resolvedOrder, type Signatures } from './orderFields';
import { templateSheets } from './orderTemplates';
import type { Order } from './supabase';
export type ConsultantMark = {name:string;mark:string};
export type AdministrationApproval = ConsultantMark & {revision:string; action?:'apply-signature-v1'; affirmed?:boolean};
export type OriginalSnapshot = Pick<Order,'number'|'forms'>;
export const isPngSignature = (value:unknown):value is string => typeof value==='string'&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value);
export function originalContractor(source?:OriginalSnapshot){
    const text=(f:'contractor'|'contractorRep'|'contractorSignature')=>typeof source?.forms.details?.[f]==='string'?source.forms.details[f]!:'';
    const mark=text('contractorSignature');
    return {contractor:text('contractor'),contractorRep:text('contractorRep'),contractorSignature:isPngSignature(mark)?mark:''};
}
export function copyView(copy:Order,source:OriginalSnapshot|undefined,sheets=templateSheets(copy.forms)){
    const sourceSheets=source?templateSheets(source.forms):[];
    const original=source?resolvedOrder(source,sourceSheets):undefined;
    const copyOrder={...copy,forms:{...copy.forms,details:{...copy.forms.details,...originalContractor(source)}}};
    const view=resolvedOrder(copyOrder,sheets);
    if(original&&source){
        const indexes=new Map(sourceSheets.map((sheet,index)=>[sheet,index]));
        for(const [index,sheet] of sheets.entries()){
            const prior=indexes.get(sheet);
            if(prior===undefined||!source.forms.list.includes(prior))continue;
            for(const [cell,field] of Object.entries(original.linked[prior])){
                if(field!=='contractor'&&field!=='contractorRep')continue;
                view.all[index]={...view.all[index]};
                if(Object.prototype.hasOwnProperty.call(original.all[prior],cell))view.all[index][cell]=original.all[prior][cell];
                else delete view.all[index][cell];
                view.linked[index][cell]=field;
            }
        }
    }
    return {view,original,sourceSheets};
}
function renderedRecords(order:OriginalSnapshot,sheets:Sheet[],view:ReturnType<typeof resolvedOrder>){
    return sheets.map((sheet,i)=>{
        if(!order.forms.list.includes(i))return null;
        const ev=makeEval(view.all,sheets,view.referenceEdits[i]);
        const cells=sheet.cells.map(c=>{
            const key=`${c.c+sheet.c0},${c.r+sheet.r0}`,v=view.all[i][key];
            if(c.i==='k')return v==='1'?'1':'';
            if(c.i)return v===undefined?(c.i==='d'?dmy(String(c.v??'')):String(c.v??'')):v;
            const printed=ev.get(i,c.c+sheet.c0,c.r+sheet.r0);
            return dmy(c.nf&&/h:mm/.test(c.nf)&&/^\d\d:\d\d/.test(printed)?printed.slice(0,5):printed);
        });
        const text=(order.forms.over?.[i]||[]).filter(it=>it.k==='t').map(it=>[it.id,it.x,it.y,it.w,it.h,it.fs??null,it.v]);
        return JSON.stringify([sheet.orig,order.number,cells,text]);
    });
}
export function copyPlan(copy:Order,source:OriginalSnapshot,sheets=templateSheets(copy.forms)){
    const {view,original,sourceSheets}=copyView(copy,source,sheets);
    const current=renderedRecords(copy,sheets,view), baseline=renderedRecords(source,sourceSheets,original!);
    const priorIndexes=new Map(sourceSheets.map((sheet,i)=>[sheet.orig,i]));
    const changed=new Set<number>(),retained=new Set<number>(),originalIndexes=new Map<number,number>();
    for(const [i,sheet] of sheets.entries()){
        const prior=priorIndexes.get(sheet.orig);
        if(prior!==undefined&&source.forms.list.includes(prior))originalIndexes.set(i,prior);
        if(!current[i])continue;
        if(prior===undefined||!baseline[prior]||current[i]!==baseline[prior]){changed.add(i);continue;}
        if(Object.keys(original!.signatures[prior]).length||(source.forms.over?.[prior]||[]).some(it=>it.k==='s'))retained.add(i);
    }
    return {view,original:original!,source,sourceSheets,changed,retained,originalIndexes};
}
export const orderedJson=(value:unknown):unknown=>Array.isArray(value)?value.map(orderedJson):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,orderedJson(v)])):value;
export async function sha256Text(text:string){
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
    return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
}
export async function approvalRevision(order:Order,mark:ConsultantMark){
    const {administrationApproval:_,...forms}=order.forms;
    const content=JSON.stringify(orderedJson([order.id,order.number,forms]));
    return sha256Text(JSON.stringify([content,mark.name,mark.mark]));
}
export async function verifiedApproval(order:Order){
    const saved=order.forms.administrationApproval;
    if(!saved||saved.action!=='apply-signature-v1'&&saved.affirmed!==true||!saved.name?.trim()||!isPngSignature(saved.mark))return undefined;
    return await approvalRevision(order,saved)===saved.revision?saved:undefined;
}
export function copyRendering(copy:Order,plan:ReturnType<typeof copyPlan>,approved:AdministrationApproval|undefined,sheets=templateSheets(copy.forms)){
    const refs=plan.view.referenceEdits.map(x=>({...x}));
    const signatures:Signatures[]=sheets.map(()=>({}));
    const localEdits:Record<number,Edits[]>={};
    const items:Record<number,Item[]>={};
    const missing:number[]=[];
    const sourceForm=sheets.find(sheet=>sheet.orig==='تسليم  موقع');
    const sourceNameCell=sourceForm?.cells.find(c=>address(`${c.c+sourceForm.c0},${c.r+sourceForm.r0}`)==='A23');
    const nameKey=sourceForm&&sourceNameCell?`${sourceNameCell.c+sourceForm.c0},${sourceNameCell.r+sourceForm.r0}`:undefined;
    for(const i of copy.forms.list){
        const sheet=sheets[i],p=plan.originalIndexes.get(i),retained=plan.retained.has(i);
        const prior=p!==undefined&&plan.sourceSheets[p]===sheet?plan.original.signatures[p]||{}:{};
        signatures[i]=retained?prior:Object.fromEntries(Object.entries(prior).filter(([key])=>p!==undefined&&plan.original.linked[p][key]==='contractorSignature'));
        items[i]=[...(copy.forms.over?.[i]||[]).filter(it=>it.k==='t'),...(retained&&p!==undefined?(plan.source.forms.over?.[p]||[]).filter(it=>it.k==='s'):[])];
        if(!approved||!plan.changed.has(i))continue;
        const fresh=consultantPlacement(sheet,approved.mark);
        if(!fresh){missing.push(i);continue;}
        signatures[i]={...signatures[i],[fresh.key]:fresh.placement};
        if(sourceForm&&nameKey){
            refs[i]={...refs[i],[sourceForm.orig]:{...refs[i]?.[sourceForm.orig],[nameKey]:approved.name}};
            if(sheet.orig===sourceForm.orig)localEdits[i]=plan.view.all.map((edits,j)=>j===i?{...edits,[nameKey]:approved.name}:edits);
        }
    }
    return {...plan.view,referenceEdits:refs,signatures,localEdits,items,missing};
}
