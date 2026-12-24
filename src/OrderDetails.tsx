import React, { useEffect, useId, useRef, useState } from 'react';
import { asIso, fields, normalDate, normalWorkType } from './orderFields';
import type { Details, SignatureField } from './orderFields';
import { SigPad } from './Sheet';

export function OrderDetails({ number, value, busy, editing, onSave }: {
    number: string; value: Details; busy: boolean; editing: boolean; onSave: (number: string, details: Details) => void;
}) {
    const dateId = useId();
    const workTypeErrorId = useId();
    const typeInput = useRef<HTMLInputElement>(null);
    const [name, setName] = useState(number);
    const [draft, setDraft] = useState(value);
    const [error, setError] = useState('');
    const [typeError, setTypeError] = useState(false);
    const [sign, setSign] = useState<SignatureField | null>(null);
    const section = useRef<HTMLFormElement>(null);
    useEffect(() => { section.current?.scrollIntoView({ block: 'nearest' }); }, []);
    const patch = (f: keyof Details, v: string) => setDraft(d => ({ ...d, [f]: v }));
    const field = (f: keyof Details, placeholder: string, numeric = false) => <label className="xl-sel"><span>{fields[f]}</span><input
        className={'xl-name' + (numeric ? ' wo-ltr' : '')} dir={numeric ? 'ltr' : 'auto'} inputMode="text" value={draft[f] || ''} placeholder={placeholder} onChange={e => patch(f, e.target.value)} /></label>;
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
        onSave(name.trim(), { ...saved, startDate: date, kind });
    }}>
        <div className="wo-title"><h2>{editing ? 'بيانات أمر العمل' : 'أمر عمل جديد'}</h2><p>أدخل البيانات مرة واحدة. ستُملأ الحقول المرتبطة في النماذج تلقائيًا.</p></div>
        <div className="wo-pair"><label className="xl-sel"><span>{fields.number} <i className="wo-required" aria-hidden="true">*</i></span><input className="xl-name wo-ltr" dir="ltr" value={name} placeholder="261201534" required onChange={e => setName(e.target.value)} /></label><label className="xl-sel"><span>{fields.kind}</span><input ref={typeInput} className="xl-name wo-ltr" dir="ltr" inputMode="numeric" autoComplete="off" placeholder="007" value={draft.kind || ''}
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
        {error && <p className="xl-err" role="alert">{error}</p>}
        {field('permit', 'اختياري', true)}
        <label className="xl-sel"><span>{fields.description}</span><textarea className="xl-name wo-description" dir="auto" rows={2} value={draft.description || ''} placeholder="أدخل وصفًا مختصرًا للعمل" onChange={e => patch('description', e.target.value)} /></label>
        <div className="wo-reps"><div className="wo-pair">{field('contractorRep', 'الاسم')}{signature('contractorSignature')}</div>
        <div className="wo-pair">{field('consultantRep', 'الاسم')}{signature('consultantSignature')}</div></div>
        <button type="submit" className="xl-go wide" disabled={busy}>{busy ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'حفظ أمر العمل'}</button>
        {sign && <SigPad onCancel={() => setSign(null)} onDone={url => { patch(sign, url); setSign(null); }} />}
    </form>;
}
