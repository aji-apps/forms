import React, {useEffect,useRef,useState} from 'react';
import {createRecoveryClient, type AccountClient} from './accountSlots';

export const recoveryRequested=()=>{
    const url=new URL(location.href), fragment=new URLSearchParams(url.hash.slice(1));
    return url.searchParams.get('recovery')==='1'||fragment.get('type')==='recovery';
};
const invalid='رابط إعادة التعيين غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.';
const updateFailed='تعذّر تحديث كلمة المرور. تحقق من الاتصال وحاول مجددًا.';
function passwordError(error:{code?:string;status?:number}) {
    if(['current_password_invalid','current_password_mismatch','current_password_required'].includes(error.code||''))return 'كلمة المرور الحالية غير صحيحة.';
    if(error.code==='same_password')return 'يجب أن تختلف كلمة المرور الجديدة عن الحالية.';
    if(error.code==='weak_password')return 'كلمة المرور الجديدة ضعيفة. اختر كلمة مرور أقوى.';
    if(error.code==='otp_expired')return 'رمز التحقق غير صالح أو انتهت صلاحيته.';
    if(error.code==='session_not_found'||error.status===401)return 'انتهت صلاحية الجلسة. سجّل الدخول مجددًا.';
    if(error.status===429)return 'يرجى الانتظار قبل المحاولة مجددًا.';
    return updateFailed;
}
export function ResetRequest({client, online, onBack}: {client:AccountClient;online:boolean;onBack:()=>void}) {
    const [email,setEmail]=useState(''), [busy,setBusy]=useState(false), [sent,setSent]=useState(false), [error,setError]=useState('');
    const lock=useRef(false);
    return <form className="xl-authf aji-password-form" onSubmit={async e=>{
        e.preventDefault(); if(lock.current||sent||!online)return;
        lock.current=true;setBusy(true);setError('');
        try{
            const redirect=new URL('./',location.href); redirect.search='?recovery=1';
            const {error}=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirect.href});
            if(error?.status===429)setError('يرجى الانتظار قبل طلب رابط جديد.');
            else if(error&&(!error.status||error.status>=500))setError('تعذّر إرسال الطلب الآن. حاول مجددًا لاحقًا.');
            else setSent(true);
        }catch{setError('تعذّر إرسال الطلب الآن. حاول مجددًا لاحقًا.');}
        finally{lock.current=false;setBusy(false);}
    }}>
        {sent?<p role="status">إذا كان البريد مسجّلًا، فستصلك رسالة تحتوي على رابط إعادة تعيين كلمة المرور. تحقّق أيضًا من مجلد البريد غير المرغوب فيه.</p>:<><p>أدخل البريد الإلكتروني المسجّل في التطبيق.</p><label className="xl-sel"><span>البريد الإلكتروني</span><input className="xl-name" dir="ltr" type="email" autoComplete="email" required value={email} disabled={busy} onChange={e=>setEmail(e.target.value)}/></label><button className="xl-go wide" type="submit" disabled={busy||!online}>{busy?'جارٍ الإرسال…':'إرسال رابط إعادة التعيين'}</button></>}
        {error&&<p role="alert" className="xl-err">{error}</p>}
        <button type="button" className="xl-pill ghost" onClick={onBack} disabled={busy}>العودة إلى تسجيل الدخول</button>
    </form>;
}
function PasswordForm({client,mode,onDone,onCancel,lock}: {client:AccountClient;mode:'change'|'recover';onDone:()=>void;onCancel:()=>void;lock:React.MutableRefObject<boolean>}) {
    const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState('');
    const [verification,setVerification]=useState<'nonce'|'totp'|null>(null),[factor,setFactor]=useState(''),[sent,setSent]=useState(false),[code,setCode]=useState('');
    const run=async(operation:()=>Promise<void>)=>{
        if(lock.current||!navigator.onLine)return;
        lock.current=true;setBusy(true);setError('');
        try{await operation();}catch{setError(updateFailed);}finally{lock.current=false;setBusy(false);}
    };
    if(saved)return <div className="aji-password-form"><p role="status">تم تحديث كلمة المرور.</p><button type="button" className="xl-pill" onClick={onDone}>{mode==='recover'?'العودة إلى تسجيل الدخول':'تم'}</button></div>;
    return <form className="aji-password-form" onSubmit={e=>{
        e.preventDefault();
        if(password!==confirm){setError('كلمتا المرور غير متطابقتين.');return;}
        if(new TextEncoder().encode(password).length>72){setError('كلمة المرور طويلة جدًا. اختر كلمة مرور أقصر.');return;}
        if((verification==='nonce'&&(!sent||!code))||(verification==='totp'&&code.length!==6))return;
        void run(async()=>{
            if(verification==='totp'){
                const {error}=await client.auth.mfa.challengeAndVerify({factorId:factor,code});
                if(error){setError('تعذّر التحقق من الرمز. أدخل الرمز الحالي من تطبيق المصادقة.');return;}
                setVerification(null);setCode('');
            }
            const {error}=await client.auth.updateUser({password,...(mode==='change'?{current_password:current}:{}),...(verification==='nonce'?{nonce:code}:{})});
            if(error?.code==='insufficient_aal'){
                const {data}=await client.auth.mfa.listFactors();
                const available=data?.totp.find(x=>x.status==='verified');
                if(available){setFactor(available.id);setVerification('totp');setCode('');}
                else setError('يلزم التحقق بخطوتين. سجّل الدخول مجددًا وأكمل التحقق أولًا.');
                return;
            }
            if(error?.code==='reauthentication_needed'){setVerification('nonce');setCode('');setSent(false);return;}
            if(error){setError(passwordError(error));return;}
            setCurrent('');setPassword('');setConfirm('');setCode('');setSaved(true);
        });
    }}>
        {mode==='change'&&<label className="xl-sel"><span>كلمة المرور الحالية</span><input className="xl-name" dir="ltr" type="password" autoComplete="current-password" required value={current} disabled={busy} onChange={e=>setCurrent(e.target.value)}/></label>}
        <label className="xl-sel"><span>كلمة المرور الجديدة</span><input className="xl-name" dir="ltr" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label>
        <label className="xl-sel"><span>تأكيد كلمة المرور الجديدة</span><input className="xl-name" dir="ltr" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value)}/></label>
        {verification==='nonce'&&<><p>يرجى إثبات هويتك باستخدام رمز يُرسل إلى بريدك الإلكتروني.</p><button className="xl-pill" type="button" disabled={busy||sent} onClick={()=>void run(async()=>{
            const {error}=await client.auth.reauthenticate();
            if(error)setError('تعذّر إرسال رمز التحقق. حاول مجددًا لاحقًا.');else setSent(true);
        })}>{sent?'تم طلب رمز التحقق':'إرسال رمز التحقق'}</button></>}
        {verification==='totp'&&<p>أدخل رمز التحقق الحالي من تطبيق المصادقة.</p>}
        {(verification==='totp'||verification==='nonce'&&sent)&&<label className="xl-sel"><span>رمز التحقق</span><input className="xl-name" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required value={code} maxLength={8} onChange={e=>setCode(e.target.value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16)).replace(/\D/g,'').slice(0,8))}/></label>}
        {error&&<p role="alert" className="xl-err">{error}</p>}
        <div className="aji-password-actions"><button type="submit" className="xl-go" disabled={busy||verification==='nonce'&&!sent}>{busy?'جارٍ الحفظ…':'حفظ كلمة المرور'}</button><button type="button" className="xl-pill" disabled={busy} onClick={onCancel}>{mode==='recover'?'العودة إلى تسجيل الدخول':'إلغاء'}</button></div>
    </form>;
}
export function ChangePassword({client,disabled}:{client:AccountClient;disabled:boolean}){
    const [open,setOpen]=useState(false), dialog=useRef<HTMLDialogElement>(null), trigger=useRef<HTMLButtonElement>(null), lock=useRef(false);
    useEffect(()=>{if(open)dialog.current?.showModal();},[open]);
    const close=()=>{if(!lock.current){setOpen(false);requestAnimationFrame(()=>trigger.current?.focus());}};
    return <><button ref={trigger} type="button" className="xl-pill ghost aji-password-trigger" aria-haspopup="dialog" disabled={disabled} onClick={()=>setOpen(true)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 8v-3"/></svg>تغيير كلمة المرور</button>{open&&<dialog ref={dialog} className="wo-library aji-password-dialog" aria-labelledby="aji-password-title" onCancel={e=>{e.preventDefault();close();}}><div className="wo-library-panel"><h2 id="aji-password-title">تغيير كلمة المرور</h2><PasswordForm client={client} mode="change" onDone={close} onCancel={close} lock={lock}/></div></dialog>}</>;
}
export function RecoveryPage(){
    const [client]=useState(()=>{
        const url=new URL(location.href), hash=new URLSearchParams(url.hash.slice(1));
        if(hash.get('type')!=='recovery'||!hash.has('access_token')||!hash.has('refresh_token')||hash.has('error')||hash.has('error_code')||url.searchParams.has('error_code'))return null;
        return createRecoveryClient();
    });
    const [state,setState]=useState<'checking'|'valid'|'invalid'>(client?'checking':'invalid'), lock=useRef(false);
    const exit=()=>{
        if(lock.current)return;
        // Discard this isolated, in-memory session without replacing any saved account.
        const url=new URL(location.href);url.searchParams.delete('recovery');url.searchParams.delete('error_code');url.searchParams.delete('error_description');url.searchParams.delete('error');url.hash='';
        location.replace(url.pathname+url.search);
    };
    useEffect(()=>{
        if(!client)return;
        let live=true;
        const {data}=client.auth.onAuthStateChange((event,session)=>{
            if(live&&event==='PASSWORD_RECOVERY'&&session)setState(s=>s==='checking'?'valid':s);
        });
        const timeout=window.setTimeout(()=>setState(s=>s==='checking'?'invalid':s),6000);
        return()=>{live=false;data.subscription.unsubscribe();clearTimeout(timeout);};
    },[client]);
    return <div className="xl-app aji-password-recovery">
        <header className="xl-hero"><h1>إعادة تعيين كلمة المرور</h1></header>
        {state==='valid'&&client?<PasswordForm client={client} mode="recover" onDone={exit} onCancel={exit} lock={lock}/>:<><p role={state==='invalid'?'alert':'status'}>{state==='checking'?'جارٍ التحقق من الرابط…':invalid}</p>{state==='invalid'&&<button type="button" className="xl-pill" onClick={exit}>العودة إلى تسجيل الدخول</button>}</>}
    </div>;
}
