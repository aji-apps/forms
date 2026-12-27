import React, { useEffect, useId, useRef, useState } from 'react';
import { asIso, fields, normalDate, normalWorkType } from './orderFields';
import type { Details, SignatureField } from './orderFields';
import { type ConsultantMark } from './adminCopy';
import { SigPad } from './Sheet';

export function OrderDetails({ number, value, busy, editing, onSave, admin }: {
    number: string; value: Details; busy: boolean; editing: boolean; onSave: (number: string, details: Details, approval?:ConsultantMark|null) => void;
    admin?:{source:{contractor:string;contractorRep:string;contractorSignature:string};saved?:ConsultantMark;valid:boolean};
}) {
    const dateId = useId();
    const workTypeErrorId = useId();
    const typeInput = useRef<HTMLInputElement>(null);
    const [name, setName] = useState(number);
    const [draft, setDraft] = useState(value);
    const [error, setError] = useState('');
    const [limitNote, setLimitNote] = useState('');
    const [typeError, setTypeError] = useState(false);
    const [sign, setSign] = useState<SignatureField | null>(null);
    const [adminName,setAdminName]=useState(admin?.saved?.name||'');
    const [adminMark,setAdminMark]=useState(admin?.valid?admin.saved?.mark||'':'');
    const [adminDirty,setAdminDirty]=useState(false),[adminSigned,setAdminSigned]=useState(false),[adminPad,setAdminPad]=useState(false);
    const invalidate=()=>{if(admin){setAdminMark('');setAdminDirty(true);setAdminSigned(false);}};
    const section = useRef<HTMLFormElement>(null);
    useEffect(() => { section.current?.scrollIntoView({ block: 'nearest' }); }, []);
    const checkLength = (_f: string, _previous: string, _value: string) => { setLimitNote(''); return true; };
    const patch = (f: keyof Details, v: string) => { if (checkLength(f, draft[f] || '', v)) {if(draft[f]!==v)invalidate();setDraft(d => ({ ...d, [f]: v }));} };
    const field = (f: keyof Details, placeholder: string, numeric = false) => {
        const locked=!!admin&&(f==='contractor'||f==='contractorRep');
        return <label className="xl-sel"><span>{fields[f]}</span><input
        className={'xl-name' + (numeric ? ' wo-ltr' : '')} dir={numeric ? 'ltr' : 'auto'} inputMode="text" value={locked?admin!.source[f as 'contractor'|'contractorRep']:draft[f]||''} placeholder={locked?undefined:placeholder} readOnly={locked} onChange={locked?undefined:e=>patch(f,e.target.value)} /></label>;
    };
    const signature = (f: SignatureField) => <div className="xl-sel wo-sign">
        <span>التوقيع</span>
        <div className="wo-sign-control">
            <button type="button" className="wo-sign-btn" aria-label={fields[f]} onClick={() => setSign(f)}>
                {draft[f] ? <img src={draft[f]} alt="توقيع محفوظ" /> : <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20H4m12-15 3 3M7 17l3-.7L20 6.4 17.6 4 7.7 14 7 17Z"/></svg><span>أضف التوقيع</span></>}
            </button>
            {draft[f] && <button className="wo-unlink wo-sign-clear" type="button" aria-label={`مسح ${fields[f]}`} onClick={() => patch(f, '')}>مسح</button>}
        </div>
    </div>;
    return <form ref={section} className="wo-details" onSubmit={e => {
        e.preventDefault(); if (busy || !name.trim()) return;
        const date = editing && draft.startDate === value.startDate ? value.startDate : normalDate(draft.startDate || '');
        if (date === null) { setError('أدخل تاريخًا صحيحًا بصيغة اليوم/الشهر/السنة، أو اختره من التقويم.'); return; }
        setError('');
        const kind = editing && draft.kind === value.kind ? value.kind : normalWorkType(draft.kind || '');
        if (kind === null) { setTypeError(true); typeInput.current?.focus(); return; }
        setTypeError(false);
        const saved = Object.fromEntries(Object.entries(draft).map(([f, v]) => [f, editing && v === value[f as keyof Details] ? v : v.trim()])) as Details;
        onSave(name.trim(), { ...saved, startDate: date, kind }, admin&&adminSigned&&adminName.trim()&&adminMark?{name:adminName.trim(),mark:adminMark}:adminDirty?null:undefined);
    }}>
        <div className="wo-title"><h2>{editing ? 'بيانات أمر العمل' : 'أمر عمل جديد'}</h2><p>{admin?'اسم المقاول واسم ممثله وتوقيعه من الأصل، ولا تتغيّر في هذه النسخة.':'أدخل البيانات مرة واحدة. ستُملأ الحقول المرتبطة في النماذج تلقائيًا.'}</p></div>
        <div className="wo-pair"><label className="xl-sel"><span>{fields.number} <i className="wo-required" aria-hidden="true">*</i></span><input className="xl-name wo-ltr" dir="ltr" value={name} placeholder="261201534" required onChange={e => { if (checkLength('number', name, e.target.value)) {if(name!==e.target.value)invalidate();setName(e.target.value);} }} /></label><label className="xl-sel"><span>{fields.kind}</span><input ref={typeInput} className="xl-name wo-ltr" dir="ltr" inputMode="numeric" autoComplete="off" placeholder="007" value={draft.kind || ''}
            aria-invalid={typeError || undefined} aria-describedby={typeError ? workTypeErrorId : undefined} onChange={e => { patch('kind', e.target.value); setTypeError(false); }} /></label></div>
        {typeError && <p className="xl-err wo-type-error" role="alert" id={workTypeErrorId}>يجب أن يتكوّن نوع أمر العمل من ثلاثة أرقام، مثل: <bdi>007</bdi>.</p>}
        {field('contractor', 'اسم الشركة أو المقاول')}
        <div className="wo-pair">{field('feeder', 'F-12', true)}{field('location', 'اسم الموقع')}</div>
        <div className="wo-pair">
            <div className="xl-sel"><label htmlFor={dateId}>{fields.startDate}</label><div className="wo-date-entry">
                <input id={dateId} className="xl-name wo-ltr" dir="ltr" value={draft.startDate || ''} placeholder="DD/MM/YYYY" autoComplete="off" onChange={e => { patch('startDate', e.target.value); setError(''); }} />
                <span className="wo-calendar"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>
                    <input type="date" aria-label="اختيار تاريخ البدء من التقويم" value={asIso(draft.startDate || '')} onChange={e => { patch('startDate', normalDate(e.target.value) || ''); setError(''); }} /></span>
            </div></div>
            <label className="xl-sel"><span>{fields.startTime}</span><input className="xl-name wo-time wo-ltr" type="time" aria-label={fields.startTime} dir="ltr" value={draft.startTime || ''} onChange={e => patch('startTime', e.target.value)} /></label>
        </div>
        {limitNote && <p className="xl-err" role="status">{limitNote}</p>}
        {error && <p className="xl-err" role="alert">{error}</p>}
        {field('permit', 'اختياري', true)}
        <label className="xl-sel"><span>{fields.description}</span><textarea className="xl-name wo-description" dir="auto" rows={2} value={draft.description || ''} placeholder="أدخل وصفًا مختصرًا للعمل" onChange={e => patch('description', e.target.value)} /></label>
        <div className="wo-reps"><div className="wo-pair">{field('contractorRep', 'الاسم')}{admin?<div className="xl-sel wo-sign"><span>{fields.contractorSignature}</span>{admin.source.contractorSignature?<div className="wo-sign-control"><div className="wo-sign-btn"><img src={admin.source.contractorSignature} alt="توقيع المقاول الأصلي"/></div></div>:<small>لا يوجد توقيع مرتبط في الأصل</small>}</div>:signature('contractorSignature')}</div>
        <div className="wo-pair">{admin?<><label className="xl-sel"><span>{fields.consultantRep}</span><input className="xl-name" dir="auto" value={adminName} maxLength={80} onChange={e=>{invalidate();setAdminName(e.target.value);}}/></label>
            <div className="xl-sel wo-sign"><span>التوقيع</span><div className="wo-sign-control"><button type="button" className="wo-sign-btn" aria-label={fields.consultantSignature} disabled={!adminName.trim()||busy} onClick={()=>setAdminPad(true)}>{adminMark?<img src={adminMark} alt="توقيع محفوظ"/>:'أضف التوقيع'}</button>{adminMark&&<button type="button" className="wo-unlink" aria-label="مسح توقيع ممثل الاستشاري" onClick={invalidate}>مسح</button>}</div></div></>:<>{field('consultantRep','الاسم')}{signature('consultantSignature')}</>}</div></div>
        <button type="submit" className="xl-go wide" disabled={busy}>{busy ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'حفظ أمر العمل'}</button>
        {adminPad&&<SigPad drawOnly onCancel={()=>setAdminPad(false)} onDone={mark=>{setAdminMark(mark);setAdminSigned(true);setAdminDirty(false);setAdminPad(false);}}/>}
        {sign && <SigPad onCancel={() => setSign(null)} onDone={url => { patch(sign, url); setSign(null); }} />}
    </form>;
}
