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
    const [factorId,setFactorId]=useState<string>(),[accessRefresh,setAccessRefresh]=useState(0),[opening,setOpening]=useState(false),[statusFor,setStatusFor]=useState<string>(),[preview,setPreview]=useState(false);
    const ready=online&&validated&&statusFor===sessionKey&&access==='ready';
    useEffect(()=>{
        if(!online){setAccess('none');setStatusFor(undefined);setFactorId(undefined);setOpening(false);setOpen(false);setSubject(null);setSelected(null);setDetail(null);setAccounts(null);setOrders(null);return;}
        if(!validated)return;
        const stop=new AbortController();
        void Promise.resolve(client.rpc('aji_admin_status').abortSignal(stop.signal)).then(({data,error})=>{
            if(!stop.signal.aborted){
                const state:AdminStatus=!error&&['setup','verify','ready'].includes(data?.state)?data.state:'none';
                setStatusFor(sessionKey);setAccess(state);setFactorId(state==='verify'&&typeof data?.factorId==='string'?data.factorId:undefined);setPreview(state==='ready'&&data?.preview===true);setOpening(false);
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
        <button ref={trigger} type="button" className="wo-library-trigger aji-admin-trigger" aria-haspopup="dialog" disabled={opening||!validated||statusFor!==sessionKey} onClick={()=>{setOpening(true);setAccessRefresh(n=>n+1);setOpen(true);}}>
            <AdminShield/><span>لوحة الإدارة</span><small>للعرض فقط</small>
        </button>
        {open&&!opening&&(access==='setup'||access==='verify')&&<AdminMfa key={`${access}:${factorId||''}`} client={client} state={access} factorId={factorId} onClose={close} onVerified={()=>setAccessRefresh(n=>n+1)}/>}
        {open&&!opening&&ready&&<dialog ref={dialog} className="wo-library aji-admin-dialog" dir="rtl" lang="ar" aria-labelledby="aji-admin-title" onCancel={e=>{e.preventDefault();close();}}>
            <div className="wo-library-panel aji-admin-panel">
                <header className="wo-library-header aji-admin-header">
                    <div className="wo-library-title">
                        <AdminShield/>
                        <div>
                            <h2 id="aji-admin-title" tabIndex={-1}>{heading}</h2>
                            {!manage&&<small>الأصل للعرض فقط · {regionNames[region]}</small>}
                        </div>
                    </div>
                    <button type="button" className="wo-library-close" aria-label="إغلاق لوحة الإدارة" disabled={busy} onClick={close}>×</button>
                </header>
                {preview&&<p className="aji-admin-preview">معاينة ببيانات تجريبية</p>}
                <AmControls client={client}/>
                <div className="aji-admin-body">
                    {manage?<div className="aji-account-confirm">
                        <p className="aji-account-confirm-label">البريد الإلكتروني للحساب</p>
                        <bdi dir="ltr">{manage.email}</bdi>
                        {action?<>
                            <p>{action==='delete'?'سيُحذف الحساب وأوامر العمل من التطبيق نهائيًا. لا يمكن التراجع عن هذا الإجراء.':'لن يتمكن صاحب الحساب من تسجيل الدخول، وستنتهي جلساته المفتوحة. ستبقى أوامر العمل داخل التطبيق.'}</p>
                            <p className="aji-account-retention">ستبقى النسخ المؤرشفة في Google Drive.</p>
                            {operationError&&<p role="alert" className="xl-err">{operationError}</p>}
                            <div className="aji-account-confirm-actions">
                                <button type="button" className="xl-pill" disabled={busy} onClick={()=>{setAction(null);setOperationError('');}}>رجوع</button>
                                <button type="button" className="xl-pill aji-account-stop" disabled={busy||!!operationError} onClick={doManage}>{busy?'جارٍ التنفيذ…':action==='delete'?'تأكيد الحذف النهائي':'تأكيد إيقاف الدخول'}</button>
                            </div>
                        </>:<>
                            <div className="aji-account-options">
                                <section>
                                    <button type="button" className="xl-pill" disabled={manage.suspended===true} onClick={()=>setAction('suspend')}>إيقاف الدخول</button>
                                    <p>{manage.suspended?'تسجيل الدخول إلى هذا الحساب موقوف بالفعل.':'يُوقَف تسجيل الدخول وتبقى أوامر العمل داخل التطبيق.'}</p>
                                </section>
                                <section>
                                    <button type="button" className="xl-pill aji-account-stop" onClick={()=>setAction('delete')}>حذف نهائي</button>
                                    <p>يُحذَف الحساب وأوامر العمل من التطبيق ولا يمكن استعادتها.</p>
                                </section>
                            </div>
                            <p className="aji-account-retention">في الحالتين، تبقى النسخ المؤرشفة في Google Drive.</p>
                            <button type="button" className="xl-pill aji-account-cancel" onClick={()=>{setManage(null);setOperationError('');}}>إلغاء</button>
                        </>}
                    </div>:<>
                        {operationError&&<p className="aji-admin-preview" role="status">{operationError}</p>}
                        {subject&&<div className="aji-admin-context">
                            <button type="button" className="xl-pill aji-admin-back" disabled={busy} onClick={()=>{if(sheet!==null)setSheet(null);else if(selected)reset();else{setSubject(null);reset();}}}>→ {sheet!==null?'تفاصيل أمر العمل':selected?'أوامر العمل':'الحسابات'}</button>
                            <bdi dir="ltr">{subject.email}</bdi>
                        </div>}
                        {!selected&&<label className="xl-sel aji-admin-filter">
                            <span>{subject?'ابحث في أوامر عمل الحساب':'الحسابات المسجّلة'}</span>
                            <input className="xl-name" type="search" dir={subject?'auto':'ltr'} autoComplete="off" maxLength={160} value={search} placeholder={subject?'رقم الأمر أو الموقع أو المقاول':'ابحث بالبريد الإلكتروني'} onChange={e=>{setSearch(e.target.value);setAfter(null);if(subject)setOrders(null);else setAccounts(null);}}/>
                        </label>}
                        {error?<div className="aji-admin-empty"><p role="alert">{error}</p><button type="button" className="xl-pill" onClick={()=>setReload(n=>n+1)}>إعادة المحاولة</button></div>
                        :selected?(detail?<>
                            {subject&&subject.id!==uid&&(!copy?<div className="aji-order-copy"><button type="button" className="xl-go" disabled={busy} onClick={()=>setCopy(true)}>نسخ إلى حساب الإدارة</button></div>
                                :<div className="aji-order-copy"><p>تُنسخ جميع النماذج والمرفقات والتوقيعات إلى حساب الإدارة. يبقى أمر المهندس كما هو.</p><button type="button" className="xl-go" disabled={busy} onClick={doCopy}>تأكيد النسخ</button>{' '}<button type="button" className="xl-pill" onClick={()=>setCopy(false)}>إلغاء</button></div>)}
                            {sheet!==null&&sheets[sheet]?<div className="aji-admin-sheet"><h3>{sheets[sheet].name}</h3><SheetView si={sheet} all={source!.all} setEdits={()=>{}} items={(detail.forms.over?.[sheet]??[]).filter(it=>it.k==='t')} signatures={source!.signatures[sheet]} sheets={sheets} referenceEdits={source!.referenceEdits[sheet]} readOnly/></div>
                            :<><dl className="aji-admin-facts">{Object.entries(fields).filter(([key])=>{const d=(detail.forms.details||{}) as Record<string,unknown>; return key!=='number'&&!/signature/i.test(key)&&typeof d[key]==='string'&&!!d[key];}).map(([key,label])=><div key={key}><dt>{label}</dt><dd><bdi>{String((detail.forms.details as Record<string,unknown>)[key])}</bdi></dd></div>)}</dl>
                            <div className="wo-library-list aji-admin-list"><ul>{detail.forms.list.filter(i=>sheets[i]).map(i=><li key={i}><button type="button" className="wo-library-order" onClick={()=>setSheet(i)}><span><b>{sheets[i].name}</b></span><span aria-hidden="true">‹</span></button></li>)}</ul></div></>}
                        </>:<p role="status" className="aji-admin-empty">جارٍ التحميل…</p>)
                        :<div className="wo-library-list aji-admin-list">
                            {subject?(orders?(orders.rows.length?<ul>{orders.rows.map(row=><li key={row.id}><button type="button" className="wo-library-order" onClick={()=>{setSelected(row);setDetail(null);}}><span><b>أمر العمل <bdi>{row.number}</bdi></b><small>{[row.location,row.contractor].filter(Boolean).join(' · ')}</small></span><span aria-hidden="true">‹</span></button></li>)}</ul>:<p role="status">{search?'لا توجد أوامر عمل مطابقة للبحث.':'لا توجد أوامر عمل محفوظة لهذا الحساب.'}</p>):<p role="status">جارٍ التحميل…</p>)
                            :(accounts?(accounts.rows.length?<ul>{accounts.rows.map(row=><li key={row.id}><button type="button" className="wo-library-order" onClick={()=>{setSubject(row);setOrders(null);reset();}}><span className="aji-admin-email"><b><bdi dir="ltr">{row.email}</bdi></b><small>عرض أوامر العمل</small></span><span aria-hidden="true">‹</span></button>{row.id!==uid&&<div className="aji-account-row-actions">{row.suspended&&<small className="aji-account-disabled">الدخول موقوف</small>}<button type="button" className="xl-pill aji-account-entry" onClick={()=>{setOperationError('');setManage(row);}}>إدارة الحساب</button></div>}</li>)}</ul>:<p role="status">لا توجد حسابات مطابقة للبحث.</p>):<p role="status">جارٍ التحميل…</p>)}
                        </div>}
                        {!selected&&!error&&<div className="aji-admin-pages">
                            {(subject?after:after)&&<button type="button" className="xl-pill" onClick={()=>setAfter(null)}>أول صفحة</button>}
                            {(subject?orders?.next:accounts?.next)&&<button type="button" className="xl-pill" onClick={()=>setAfter((subject?orders?.next:accounts?.next)??null)}>الصفحة التالية</button>}
                        </div>}
                    </>}
                </div>
            </div>
        </dialog>}
    </>;
}

function AdminShield(){
    return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22c5.5-2 8-6 8-11V5l-8-3-8 3v6c0 5 2.5 9 8 11Z"/><path d="m9 12 2 2 4-4"/></svg>;
}
