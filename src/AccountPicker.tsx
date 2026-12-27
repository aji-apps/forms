import React, {useEffect,useRef,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import { clientForSlot, readSavedAccounts, rememberSlot, validateSelectedSession, type SavedAccount } from './accountSlots';

export function AccountPicker({activeSlot, session, sessionVerified, online, canOpen, onSelected, compact=false}:{
    compact?:boolean; activeSlot:string; session:Session|null; sessionVerified:boolean; online:boolean; canOpen:()=>boolean; onSelected:(slot:string,session:Session)=>Promise<boolean>;
}) {
    const trigger=useRef<HTMLButtonElement>(null), dialog=useRef<HTMLDialogElement>(null), working=useRef(false), opened=useRef(false);
    const [open,setOpen]=useState(false),[rows,setRows]=useState<SavedAccount[]>([]),[form,setForm]=useState(false),[busy,setBusy]=useState(false),[problem,setProblem]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState('');
    useEffect(()=>{if(open) dialog.current?.showModal();},[open]);
    useEffect(()=>()=>{opened.current=false;},[]);
    const close=()=>{if(working.current)return;opened.current=false;setOpen(false);setPassword('');requestAnimationFrame(()=>trigger.current?.focus());};
    const run=async(operation:()=>Promise<void>)=>{
        if(working.current||!opened.current||!online)return;
        working.current=true;setBusy(true);setProblem('');
        try{await operation();}catch{setProblem('تعذّر التحقق من الحساب. لم تتغيّر الجلسة الحالية أو المسودات.');}
        finally{working.current=false;setBusy(false);}
    };
    const choose=(row:SavedAccount)=>void run(async()=>{
        const client=clientForSlot(row.slot); const {data,error}=await client.auth.getSession();
        if(error || !data.session || !await validateSelectedSession(client,data.session,row.id)) {
            setEmail(row.email);setPassword('');setForm(true);setProblem('تعذّر التحقق من الجلسة المحفوظة. سجّل الدخول لهذا الحساب من جديد.');return;
        }
        if(opened.current && !(await onSelected(row.slot,data.session))) setProblem('لم يتغيّر الحساب. احفظ التعديلات ثم حاول مجددًا.');
    });
    const add=(e:React.FormEvent)=>{
        e.preventDefault();void run(async()=>{
            const address=email.trim();
            const existing=readSavedAccounts().find(a=>a.email.toLowerCase()===address.toLowerCase());
            if(existing?.slot===activeSlot&&sessionVerified){setProblem('هذا الحساب مفتوح بالفعل.');return;}
            if(!existing&&readSavedAccounts().length>=12){setProblem('سجّل الخروج من أحد الحسابات قبل إضافة حساب آخر.');return;}
            const slot=existing?.slot??crypto.randomUUID(), client=clientForSlot(slot);
            const {data,error}=await client.auth.signInWithPassword({email:address,password});
            setPassword('');
            if(error||!data.session||!await validateSelectedSession(client,data.session,existing?.id??data.session.user.id)){
                setProblem('تعذّر تسجيل الدخول أو التحقق من الحساب. لم تتغيّر المسودات.');return;
            }
            if((data.session.user.id===session?.user.id&&slot!==activeSlot) || readSavedAccounts().some(a=>a.id===data.session!.user.id&&a.slot!==slot)){
                await client.auth.signOut({scope:'local'});setProblem('هذا الحساب محفوظ بالفعل. اختره من القائمة.');return;
            }
            rememberSlot(slot,data.session);
            if(opened.current && !(await onSelected(slot,data.session))) setProblem('لم يتغيّر الحساب. احفظ التعديلات ثم حاول مجددًا.');
        });
    };
    if (!session && readSavedAccounts().length === 0) return null;
    return <>
        <button ref={trigger} type="button" className="xl-pill ghost aji-account-slot-trigger" aria-haspopup="dialog" disabled={!online} onClick={()=>{
            if(!canOpen())return;
            opened.current=true;setRows(readSavedAccounts());setForm(false);setProblem('');setEmail('');setPassword('');setOpen(true);
        }}>{compact ? 'الحساب' : session ? <><span className="aji-account-email"><bdi>{session.user.email}</bdi><span aria-hidden="true">⌄</span></span><span className="aji-slot-hint">تبديل الحساب</span></> : 'التبديل بين الحسابات'}</button>
        {open&&<dialog ref={dialog} className="wo-library xl-accounts-dialog" aria-labelledby="aji-accounts-title" onCancel={e=>{e.preventDefault();close();}}>
            <div className="wo-library-panel">
                <header className="wo-library-header"><h2 id="aji-accounts-title">حساباتك</h2><button type="button" className="wo-library-close" aria-label="إغلاق" onClick={close} disabled={busy}>×</button></header>
                <p>تبقى الحسابات المسجّلة على هذا المتصفح إلى أن تسجّل الخروج منها.</p>
                <ul className="xl-accounts-list">{rows.map(row=><li key={row.slot}><button type="button" className="wo-library-order" aria-current={row.slot===activeSlot&&!!session?'true':undefined} disabled={busy||row.slot===activeSlot&&sessionVerified} onClick={()=>choose(row)}><bdi dir="ltr">{row.email}</bdi>{row.slot===activeSlot&&session&&<small>الحساب الحالي</small>}</button></li>)}</ul>
                {problem&&<p role="alert" className="xl-err">{problem}</p>}
                {form?<form className="aji-password-form" onSubmit={add}><label className="xl-sel">البريد الإلكتروني لحساب آخر<input className="xl-name" type="email" dir="ltr" value={email} onChange={e=>setEmail(e.target.value)} required disabled={busy}/></label><label className="xl-sel">كلمة مرور الحساب الآخر<input className="xl-name" type="password" value={password} onChange={e=>setPassword(e.target.value)} required disabled={busy}/></label><button type="submit" className="xl-go" disabled={busy}>تسجيل الدخول إلى الحساب</button></form>:<button type="button" className="xl-go" disabled={busy} onClick={()=>setForm(true)}>إضافة حساب</button>}
            </div>
        </dialog>}
    </>;
}
