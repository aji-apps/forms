// Editable reconstruction of the observed Admin browse/deny/copy surfaces. Synthetic only.
import React, {useEffect,useRef,useState} from 'react';
import type {AccountClient} from './accountSlots';
import { AdminMfa } from './AdminMfa';
import { regionNames, type Region } from './regions';
import { SheetView } from './Sheet';
import { templateSheets } from './orderTemplates';
import { fields, resolvedOrder } from './orderFields';
import type { Order } from './supabase';

import { AmControls } from './layers/aji-maintenance';
type AdminAccount={id:string;email:string;suspended?:boolean};
type Summary={id:string;number:string;location?:string;contractor?:string};
type Page<T>={rows:T[];next?:string|null};
type AdminStatus='none'|'setup'|'verify'|'ready';
const normalize=(text:string)=>text.normalize('NFKC').trim().replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)&15)).slice(0,160);
export function AdminPanel({client,uid,online,validated,sessionKey,region,onCopied}:{client:AccountClient;uid:string;online:boolean;validated:boolean;sessionKey:string;region:Region;onCopied:(id:string)=>Promise<boolean>}) {
    const trigger=useRef<HTMLButtonElement>(null), dialog=useRef<HTMLDialogElement>(null);
    const [access,setAccess]=useState<AdminStatus>('none'),[open,setOpen]=useState(false),[subject,setSubject]=useState<AdminAccount|null>(null),[selected,setSelected]=useState<Summary|null>(null),[sheet,setSheet]=useState<number|null>(null),[detail,setDetail]=useState<Order|null>(null),[accounts,setAccounts]=useState<Page<AdminAccount>|null>(null),[orders,setOrders]=useState<Page<Summary>|null>(null),[search,setSearch]=useState(''),[after,setAfter]=useState<string|null>(null),[manage,setManage]=useState<AdminAccount|null>(null),[action,setAction]=useState<'delete'|'suspend'|null>(null),[copy,setCopy]=useState(false),[error,setError]=useState(''),[operationError,setOperationError]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
    const [factorId,setFactorId]=useState<string>(),[accessRefresh,setAccessRefresh]=useState(0),[opening,setOpening]=useState(false),[statusFor,setStatusFor]=useState<string>();
    const ready=online&&validated&&statusFor===sessionKey&&access==='ready';
    useEffect(()=>{
        if(!online){setAccess('none');setStatusFor(undefined);setFactorId(undefined);setOpening(false);setOpen(false);setSubject(null);setSelected(null);setDetail(null);setAccounts(null);setOrders(null);return;}
        if(!validated)return;
        const stop=new AbortController();
        void Promise.resolve(client.rpc('aji_admin_status').abortSignal(stop.signal)).then(({data,error})=>{
            if(!stop.signal.aborted){
                const state:AdminStatus=!error&&['setup','verify','ready'].includes(data?.state)?data.state:'none';
                setStatusFor(sessionKey);setAccess(state);setFactorId(state==='verify'&&typeof data?.factorId==='string'?data.factorId:undefined);setOpening(false);
                if(state==='none')setOpen(false);
            }
        }).catch(()=>{if(!stop.signal.aborted){setAccess('none');setFactorId(undefined);setOpening(false);setOpen(false);}});
        return ()=>stop.abort();
    },[client,uid,online,validated,sessionKey,accessRefresh]);
    useEffect(()=>{if(open&&!opening&&ready)dialog.current?.showModal();},[open,opening,ready]);
    useEffect(()=>{
        if(!open||opening||!ready)return;
        const cancel=new AbortController(); setError('');
        const wait=setTimeout(async()=>{
            try{
                const result = await (subject&&selected ? client.rpc('aji_admin_order_view',{subject_id:subject.id,order_id:selected.id}) : subject ? client.rpc('aji_admin_regional_orders',{subject_id:subject.id,selected_region:region,search:normalize(search),after_id:after}) : client.rpc('aji_admin_accounts',{search:normalize(search),after_id:after})).abortSignal(cancel.signal);
                if(cancel.signal.aborted)return;
                if(result.error||!result.data)throw Error('Administration list unavailable');
                if(subject&&selected){if(result.data.id!==selected.id||!result.data.forms)throw Error('Unconfirmed source order');setDetail(result.data);}
                else if(!Array.isArray(result.data.rows))throw Error('Unconfirmed result');
                else if(subject)setOrders(result.data);else setAccounts(result.data);
            }catch{if(!cancel.signal.aborted)setError('تعذّر تحميل البيانات. تحقّق من الاتصال أو سجّل الدخول مجددًا.');}
        },selected?0:180);
        return ()=>{clearTimeout(wait);cancel.abort();};
    },[after,client,open,opening,ready,reload,search,selected,subject,region]);
    const reset=()=>{setSelected(null);setDetail(null);setSheet(null);setSearch('');setAfter(null);setCopy(false);setOperationError('');};
    const close=()=>{if(busy)return;setOpen(false);setSubject(null);setManage(null);setAction(null);reset();requestAnimationFrame(()=>trigger.current?.focus());};
    const doManage=async()=>{
        if(!manage||!action||!ready||busy||manage.id===uid)return;
        setBusy(true);setOperationError('');
        try{
            const {data,error}=await client.rpc('aji_admin_manage_account',{subject_id:manage.id,expected_email:manage.email,requested_action:action});
            if(error||data?.state!==(action==='suspend'?'suspended':'deleted'))throw Error('No verified result');
            setManage(null);setAction(null);setReload(n=>n+1);
        }catch{setOperationError('تعذّر تأكيد النتيجة. ارجع إلى القائمة وتحقّق من حالة الحساب قبل إعادة المحاولة.');}
        finally{setBusy(false);}
    };
    const doCopy=async()=>{
        if(!subject||subject.id===uid||!selected||!ready||busy)return;
        setBusy(true);setCopy(false);setOperationError('');
        try{
            for(let i=0;i<8;i++){
                const {data,error}=await client.functions.invoke('aji-admin-copy',{body:{subjectId:subject.id,orderId:selected.id}});
                if(error||!data)throw Error('Copy call not acknowledged');
                if(data.state==='ready'&&typeof data.orderId==='string'&&await onCopied(data.orderId)){setOpen(false);setSubject(null);reset();return;}
                if(data.state!=='pending')throw Error('Copy not complete');
            }
            setOperationError('لم يكتمل النسخ بعد. أعد المحاولة لاستكماله.');
        }catch{setOperationError('تعذّر تأكيد اكتمال النسخ. أعد المحاولة.');}
        finally{setBusy(false);}
    };
    if(!online||access==='none')return null;
    const listing=subject?orders:accounts;
    const sheets=detail?templateSheets(detail.forms):[];
    const source=detail?resolvedOrder(detail,sheets):undefined;
    const heading=manage?(action==='delete'?'حذف الحساب نهائيًا':action==='suspend'?'إيقاف الدخول':'إدارة الحساب'):sheet!==null?'عرض النموذج':selected?`أمر العمل ${selected.number}`:subject?'أوامر العمل':'لوحة الإدارة';
    return <>
        <button ref={trigger} type="button" className="wo-library-trigger aji-admin-trigger" aria-haspopup="dialog" disabled={opening||!validated||statusFor!==sessionKey} onClick={()=>{setOpening(true);setAccessRefresh(n=>n+1);setOpen(true);}}><span>لوحة الإدارة</span><small>للعرض فقط</small></button>
        {open&&!opening&&(access==='setup'||access==='verify')&&<AdminMfa key={`${access}:${factorId||''}`} client={client} state={access} factorId={factorId} onClose={close} onVerified={()=>setAccessRefresh(n=>n+1)}/>}
        {open&&!opening&&ready&&<dialog ref={dialog} className="wo-library aji-admin-dialog" aria-labelledby="aji-admin-title" onCancel={e=>{e.preventDefault();close();}}>
            <div className="wo-library-panel aji-admin-panel"><header className="wo-library-header"><div><h2 id="aji-admin-title">{heading}</h2>{!manage&&<small>الأصل للعرض فقط · {regionNames[region]}</small>}</div><button className="wo-library-close" aria-label="إغلاق لوحة الإدارة" disabled={busy} onClick={close}>×</button></header>
                <AmControls client={client} />
                <p>معاينة ببيانات تجريبية</p>
                {manage?<div className="aji-account-confirm"><p>البريد الإلكتروني للحساب</p><bdi dir="ltr">{manage.email}</bdi>{action?<><p>سيبقى أرشيف Google Drive كما هو. يتطلب الإجراء تحقق الخادم.</p><button type="button" className="xl-pill" disabled={busy} onClick={()=>{setAction(null);setOperationError('');}}>رجوع</button><button type="button" className="xl-pill" disabled={busy||!!operationError} onClick={doManage}>{action==='delete'?'تأكيد الحذف النهائي':'تأكيد إيقاف الدخول'}</button></>:<><button type="button" className="xl-pill" disabled={manage.suspended} onClick={()=>setAction('suspend')}>إيقاف الدخول</button><button type="button" className="xl-pill" onClick={()=>setAction('delete')}>حذف نهائي</button><button type="button" className="xl-pill" onClick={()=>{setManage(null);setOperationError('');}}>إلغاء</button></>}</div>:<>
                {subject&&<div className="aji-admin-context"><button type="button" className="xl-pill" disabled={busy} onClick={()=>{if(sheet!==null)setSheet(null);else if(selected)reset();else{setSubject(null);reset();}}}>{sheet!==null?'تفاصيل أمر العمل':selected?'أوامر العمل':'الحسابات'}</button><bdi dir="ltr">{subject.email}</bdi></div>}
                {!selected&&<label className="xl-sel">{subject?'ابحث في أوامر عمل الحساب':'الحسابات المسجّلة'}<input className="xl-name" type="search" autoComplete="off" placeholder={subject?'رقم الأمر أو الموقع أو المقاول':'ابحث بالبريد الإلكتروني'} value={search} onChange={e=>{setSearch(e.target.value);setAfter(null);if(subject)setOrders(null);else setAccounts(null);}}/></label>}
                {error?<><p role="alert" className="xl-err">{error}</p><button type="button" className="xl-pill" onClick={()=>setReload(n=>n+1)}>إعادة المحاولة</button></>:selected ? detail && source ? sheet!==null&&sheets[sheet] ? <div className="aji-admin-sheet"><SheetView si={sheet} all={source.all} setEdits={()=>{}} items={detail.forms.over?.[sheet]??[]} signatures={source.signatures[sheet]} sheets={sheets} referenceEdits={source.referenceEdits[sheet]} readOnly/></div> : <>
                    {subject?.id!==uid&&(!copy?<button type="button" className="xl-go" disabled={busy} onClick={()=>setCopy(true)}>نسخ إلى حساب الإدارة</button>:<div><p>يبقى أمر المهندس كما هو.</p><button type="button" className="xl-go" disabled={busy} onClick={doCopy}>تأكيد النسخ</button><button type="button" className="xl-pill" onClick={()=>setCopy(false)}>إلغاء</button></div>)}
                    <dl>{Object.entries(detail.forms.details||{}).filter(([key, value])=>!key.toLowerCase().includes('signature')&&value).map(([key,value])=><div key={key}><dt>{fields[key as keyof typeof fields]||key}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>
                    <h3>النماذج المحفوظة</h3><ul className="wo-library-list aji-admin-list">{detail.forms.list.filter(i=>sheets[i]).map(i=><li key={i}><button type="button" className="wo-library-order" onClick={()=>setSheet(i)}>{sheets[i].name}</button></li>)}</ul>
                </>:<p role="status">جارٍ التحميل…</p>:listing?<><ul className="wo-library-list">{subject?(orders?.rows||[]).map(row=><li key={row.id}><button type="button" className="wo-library-order" onClick={()=>{setSelected(row);setDetail(null);}}>أمر العمل {row.number}<small>{row.location}</small></button></li>):(accounts?.rows||[]).map(row=><li key={row.id}><button type="button" className="wo-library-order" onClick={()=>{setSubject(row);setOrders(null);reset();}}><bdi dir="ltr">{row.email}</bdi><small>عرض أوامر العمل</small></button>{row.id!==uid&&<button type="button" className="xl-pill" onClick={()=>setManage(row)}>إدارة الحساب</button>}</li>)}</ul>{listing.rows.length===0&&<p role="status">لا توجد نتائج مطابقة.</p>}{listing.next&&<button type="button" className="xl-pill" onClick={()=>setAfter(listing.next||null)}>الصفحة التالية</button>}{after&&<button type="button" className="xl-pill" onClick={()=>setAfter(null)}>أول صفحة</button>}</>:<p role="status">جارٍ التحميل…</p>}
                </>}
                {operationError&&<p role="alert" className="xl-err">{operationError}</p>}
            </div>
        </dialog>}
    </>;
}
