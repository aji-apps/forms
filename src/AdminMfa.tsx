import React, {useEffect,useRef,useState} from 'react';
import type {AccountClient} from './accountSlots';
const digits = (s: string) => s.replace(/[٠-٩۰-۹]/g, ch => String(ch.charCodeAt(0) & 15));
type Enrollment = {id:string; qr:string; setupKey:string};
export function AdminMfa({client,state,factorId,onClose,onVerified}:{client:AccountClient;state:'setup'|'verify';factorId?:string;onClose:()=>void;onVerified:()=>void}) {
    const dialog=useRef<HTMLDialogElement>(null), heading=useRef<HTMLHeadingElement>(null);
    const live=useRef(false), pending=useRef(false), confirmed=useRef(false);
    const [checking,setChecking]=useState(state==='setup'), [busy,setBusy]=useState(false), [alreadyVerified,setAlreadyVerified]=useState(false);
    const [enrollment,setEnrollment]=useState<Enrollment|null>(null), [reveal,setReveal]=useState(false), [code,setCode]=useState(''), [error,setError]=useState('');
    useEffect(()=>{live.current=true;dialog.current?.showModal();heading.current?.focus();return()=>{live.current=false;};},[]);
    useEffect(()=>{
        if(state!=='setup')return;
        let cancelled=false;
        void (async()=>{try{
            const {data,error}=await client.auth.mfa.listFactors();
            if(error||!data)throw Error('Factors unavailable');
            if(!cancelled)setAlreadyVerified(data.totp.some(f=>f.status==='verified'));
        }catch{if(!cancelled)setError('تعذّر التحقق من إعدادات المصادقة. أغلق النافذة وحاول مجددًا.');}
        finally{if(!cancelled)setChecking(false);}})();
        return()=>{cancelled=true;};
    },[client,state]);
    const setup=async()=>{
        if(pending.current||checking||state!=='setup'||alreadyVerified||enrollment||error)return;
        pending.current=true;setBusy(true);
        try{
            const {data,error}=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'AJi Forms Admin'});
            if(error||!data?.id||typeof data.totp?.secret!=='string'||!/^data:image\/svg\+xml(?:;base64|;utf-8)?,/i.test(data.totp?.qr_code||''))throw Error('Enrollment unavailable');
            if(live.current)setEnrollment({id:data.id,qr:data.totp.qr_code,setupKey:data.totp.secret});
        }catch{if(live.current)setError('تعذّر إعداد المصادقة. أغلق النافذة وحاول مجددًا.');}
        finally{pending.current=false;if(live.current)setBusy(false);}
    };
    const verify=async(e:React.FormEvent)=>{
        e.preventDefault();const id=state==='setup'?enrollment?.id:factorId;
        if(pending.current||confirmed.current||!id||!/^\d{6}$/.test(code))return;
        pending.current=true;setBusy(true);setError('');
        try{
            const {error}=await client.auth.mfa.challengeAndVerify({factorId:id,code});
            if(error)throw Error('Challenge rejected');
            confirmed.current=true;
            if(live.current){setCode('');setEnrollment(null);setReveal(false);setAlreadyVerified(true);onVerified();}
        }catch{if(live.current)setError('تعذّر التحقق من الرمز. أدخل الرمز الحالي من تطبيق المصادقة.');}
        finally{pending.current=false;if(live.current)setBusy(false);}
    };
    const close=async()=>{
        if(pending.current)return;
        if(enrollment&&!confirmed.current){
            pending.current=true;setBusy(true);
            try{
                // Do not remove an active factor after an ambiguous verification response.
                const {data,error}=await client.auth.mfa.listFactors();
                if(!error&&data?.all.some(f=>f.id===enrollment.id&&f.status==='unverified'))await client.auth.mfa.unenroll({factorId:enrollment.id});
            }catch{/* No reset or removal when the factor state cannot be proved. */}
            finally{pending.current=false;}
        }
        if(live.current)onClose();
    };
    return <dialog ref={dialog} className="wo-library aji-admin-dialog" aria-labelledby="aji-admin-mfa-title" onCancel={e=>{e.preventDefault();void close();}} dir="rtl" lang="ar">
        <div className="wo-library-panel aji-admin-panel">
            <header className="wo-library-header aji-admin-header"><div className="wo-library-title"><div><h2 ref={heading} tabIndex={-1} id="aji-admin-mfa-title">التحقق بخطوتين</h2><small>لوحة الإدارة</small></div></div><button type="button" className="wo-library-close" aria-label="إغلاق نافذة التحقق" disabled={busy} onClick={()=>void close()}>×</button></header>
            <div className="aji-admin-body aji-admin-mfa">
                {checking&&<p role="status">جارٍ التحقق من إعدادات المصادقة…</p>}
                {!checking&&!alreadyVerified&&state==='setup'&&!enrollment&&<><p>فعّل التحقق بخطوتين باستخدام تطبيق المصادقة على هاتفك قبل تفعيل صلاحية الاطّلاع.</p><button type="button" className="xl-pill" disabled={busy||!!error} onClick={()=>void setup()}>إعداد تطبيق المصادقة</button></>}
                {enrollment&&<><p>امسح الرمز بتطبيق المصادقة على هاتفك، ثم أدخل رمز التحقق. لا تشارك رمز الإعداد مع أحد.</p><img className="aji-admin-mfa-qr" src={enrollment.qr} alt="رمز إعداد تطبيق المصادقة"/><button type="button" className="xl-pill" aria-expanded={reveal} onClick={()=>setReveal(x=>!x)}>{reveal?'إخفاء مفتاح الإعداد':'إظهار مفتاح الإعداد'}</button>{reveal&&<p><bdi dir="ltr">{enrollment.setupKey}</bdi></p>}</>}
                {!alreadyVerified&&(enrollment||state==='verify'&&factorId)&&<form onSubmit={verify}>
                    {state==='verify'&&<p>أدخل الرمز الحالي من تطبيق المصادقة للدخول إلى لوحة الإدارة.</p>}
                    <label className="xl-sel"><span>رمز التحقق</span><input className="xl-name" dir="ltr" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(digits(e.target.value).replace(/\D/g,'').slice(0,6))}/></label>
                    <button type="submit" className="xl-go wide" disabled={busy||code.length!==6}>تحقّق</button>
                </form>}
                {alreadyVerified&&<p role="status">{state==='setup'?'تم إعداد تطبيق المصادقة. صلاحية الاطّلاع بانتظار التفعيل.':'جارٍ التحقق من صلاحية الاطّلاع…'}</p>}
                {!alreadyVerified&&state==='verify'&&!factorId&&<p role="alert">تعذّر تحديد تطبيق المصادقة المرتبط بالحساب.</p>}
                {error&&<p className="xl-err" role="alert">{error}</p>}
            </div>
        </div>
    </dialog>;
}
