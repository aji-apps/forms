import React, { useRef, useState } from 'react';
import type { AccountClient } from './accountSlots';

export const MAX_ENGINEER_NAME = 80;
export const cleanEngineerName = (value: unknown): string => typeof value === 'string'
    ? value.normalize('NFC').replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_ENGINEER_NAME).trim()
    : '';

export function EngineerName({ name, onSaved, client, accountControl }: { name: string; onSaved: (name: string) => void; client: AccountClient; accountControl?: React.ReactNode }) {
    const [edit, setEdit] = useState(!name);
    const [focusOnEdit, setFocusOnEdit] = useState(false);
    const [draft, setDraft] = useState('');
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    const close = () => { setEdit(false); setError(''); requestAnimationFrame(() => button.current?.focus()); };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy) return;
        setError(''); setStatus('');
        const next = cleanEngineerName(draft);
        if (!next) { setError('أدخل اسم المهندس.'); return; }
        setBusy(true);
        try {
            const { data, error } = await client.auth.updateUser({ data: { engineer_name: next } });
            if (error || cleanEngineerName(data.user?.user_metadata?.engineer_name) !== next) throw new Error('profile update failed');
            onSaved(next);
            setStatus('تم حفظ اسم المهندس.');
            close();
        } catch {
            setError('تعذّر حفظ الاسم. تحقّق من الاتصال ثم أعد المحاولة.');
        } finally { setBusy(false); }
    };
    return <section className="xl-engineer" aria-label="اسم المهندس في الحساب">
        {accountControl && <div className="xl-home-email-row">{accountControl}<span aria-hidden="true">تبديل الحساب</span></div>}
        <div className="xl-engineer-row">
            <div className="xl-engineer-label"><span>اسم المهندس</span><strong><bdi dir="auto">{name || 'لم يُسجّل الاسم بعد'}</bdi></strong></div>
            <button type="button" className="xl-pill ghost" ref={button} aria-expanded={edit} aria-controls="xl-engineer-edit" disabled={busy} onClick={() => { if (edit) close(); else { setDraft(name); setStatus(''); setFocusOnEdit(true); setEdit(true); } }}>{edit ? 'إغلاق' : name ? 'تعديل الاسم' : 'إضافة الاسم'}</button>
        </div>
        {edit && !name && <p className="xl-engineer-hint">أدخل اسمك مرة واحدة. يمكنك تعديله من هنا في أي وقت.</p>}
        {edit && <form id="xl-engineer-edit" className="xl-engineer-edit" onSubmit={submit}>
            <label className="xl-sel"><span>أدخل اسم المهندس</span><input className="xl-name" autoFocus={focusOnEdit} autoComplete="name" dir="auto" required maxLength={MAX_ENGINEER_NAME} value={draft} onChange={e => setDraft(e.target.value)} disabled={busy} /></label>
            {error && <p className="xl-err" role="alert">{error}</p>}
            <button type="submit" className="xl-go wide" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الاسم'}</button>
        </form>}
        {status && <p className="xl-engineer-status" role="status">{status}</p>}
    </section>;
}
