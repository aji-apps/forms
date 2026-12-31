import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { SheetView, SHEETS, Edits, Item } from './Sheet';
import type { Sheet } from './Sheet';
import { availableAdditions, CURRENT_TEMPLATE_REVISION, seedCheckboxDefaults, templateSheets } from './orderTemplates';
import { ajiLogo } from './imgs';
import { introVideoSrc } from './introVideo';
import { sb, Order, AttFile, BUCKET } from './supabase';
import { buildPdf, downloadPdf } from './pdf';
import { OrderDetails } from './OrderDetails';
import { FolderIcon, OrderLibrary } from './OrderLibrary';
import { cleanEngineerName, EngineerName, MAX_ENGINEER_NAME } from './EngineerName';
import { configuredOrderLinks, fields, linkConfigVersion, resolvedOrder } from './orderFields';
import type { SignatureAdjustment } from './orderFields';
import type { Details } from './orderFields';

const Ico = ({ d }: { d: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const doc = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4';

const errAr = (m: string) => {
    if (/invalid login/i.test(m)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    if (/already registered|already been registered/i.test(m)) return 'هذا البريد الإلكتروني مسجّل بالفعل. حاول تسجيل الدخول.';
    if (/password/i.test(m) && /6/.test(m)) return 'يجب ألا تقل كلمة المرور عن 6 أحرف.';
    if (/valid email|invalid.*email/i.test(m)) return 'أدخل عنوان بريد إلكتروني صحيحًا.';
    if (/rate limit/i.test(m)) return 'تجاوزت عدد المحاولات المسموح به. انتظر قليلًا ثم أعد المحاولة.';
    if (/network|fetch/i.test(m)) return 'لا يوجد اتصال بالإنترنت.';
    return 'تعذّر إكمال الطلب. يُرجى إعادة المحاولة.';
};

function CopyrightNotice() {
    return <p className="xl-copyright" style={{position:"relative",zIndex:1,marginBlockStart:8,textAlign:"left",color:"#f5df87",fontSize:10,lineHeight:1.4}}><bdi dir="ltr" style={{display:"inline-block"}}>© 2026 Abdelrhman Wageh</bdi></p>;
}

function Auth() {
    const [mode, setMode] = useState<'in' | 'up'>('in');
    const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
    const go = async (e: React.FormEvent) => {
        e.preventDefault(); setErr('');
        if (busy) return;
        const engineerName = cleanEngineerName(name);
        if (mode === 'up' && !engineerName) { setErr('أدخل اسم المهندس.'); return; }
        setBusy(true);
        try {
            const login = { email: email.trim(), password: pw };
            const r = mode === 'in' ? await sb.auth.signInWithPassword(login) : await sb.auth.signUp({ ...login, options: { data: { engineer_name: engineerName } } });
            if (r.error) setErr(errAr(r.error.message));
            else if (mode === 'up' && !r.data.session) setErr('تم إنشاء الحساب. سجّل الدخول.');
        } catch { setErr('تعذّر الاتصال. يُرجى إعادة المحاولة.'); }
        finally { setBusy(false); }
    };
    return <div className="xl-app">
        <header className="xl-hero"><span className="xl-brand"><span className="xl-kicker">نماذج الموقع</span></span><img className="xl-logo" src={ajiLogo} alt="AJi" /><h1>{mode === 'in' ? 'تسجيل الدخول' : 'إنشاء حساب'}</h1><p>سجّل الدخول للوصول إلى أوامر العمل الخاصة بحسابك.</p><CopyrightNotice /></header>
        <form className="xl-authf" onSubmit={go}>
            {mode === 'up' && <label className="xl-sel"><span>اسم المهندس</span><input className="xl-name" dir="auto" autoComplete="name" required maxLength={MAX_ENGINEER_NAME} value={name} onChange={e => setName(e.target.value)} /></label>}
            <label className="xl-sel"><span>البريد الإلكتروني</span><input className="xl-name" type="email" dir="ltr" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="xl-sel"><span>كلمة المرور</span><input className="xl-name" type="password" dir="ltr" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={pw} onChange={e => setPw(e.target.value)} /></label>
            {err && <p className="xl-err" role="alert">{err}</p>}
            <button type="submit" className="xl-go wide" disabled={busy}>{busy ? '…' : mode === 'in' ? 'دخول' : 'إنشاء الحساب'}</button>
            <button type="button" className="xl-pill ghost" onClick={() => { setMode(m => m === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'ليس لديك حساب؟ أنشئ حسابًا' : 'لديك حساب بالفعل؟ سجّل الدخول'}</button>
        </form>
    </div>;
}

async function compress(f: File): Promise<{ blob: Blob; name: string }> {
    if (!f.type.startsWith('image/')) return { blob: f, name: f.name };
    try {
        const url = URL.createObjectURL(f); const im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
        const s = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
        const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        const blob: Blob = await new Promise(r => c.toBlob(x => r(x!), 'image/jpeg', 0.85));
        return { blob, name: f.name.replace(/\.[^.]+$/, '') + '.jpg' };
    } catch { return { blob: f, name: f.name }; }
}
const safe = (n: string) => n.replace(/[^\w.\-\u0600-\u06FF]+/g, '_');

function Main({ session }: { session: Session }) {
    const uid = session.user.id;
    const storedEngineerName = cleanEngineerName(session.user.user_metadata?.engineer_name);
    const [engineerName, setEngineerName] = useState(storedEngineerName);
    useEffect(() => { setEngineerName(storedEngineerName); }, [storedEngineerName]);
    const [orders, setOrders] = useState<Order[] | null>(null);
    const [curId, setCurId] = useState('');
    const [libraryOpen, setLibraryOpen] = useState(false);
    const [ordersLoadFailed, setOrdersLoadFailed] = useState(false);
    const libraryTrigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState<number | null>(null);
    const [attOpen, setAttOpen] = useState(false);
    const [edit, setEdit] = useState(false);
    const [adding, setAdding] = useState(false);
    const [editingDetails, setEditingDetails] = useState(false);
    const [creating, setCreating] = useState(false);
    const creatingLock = useRef(false);
    const [q, setQ] = useState('');
    const [confirmDel, setConfirmDel] = useState(false);
    const [status, setStatus] = useState('');
    const [saveFailures, setSaveFailures] = useState<Record<string, boolean>>({});
    const [files, setFiles] = useState<AttFile[]>([]);
    const [busy, setBusy] = useState('');
    const [note, setNote] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const backTo = useRef<{ id: string; top: number } | null>(null);
    const inDetail = open !== null || attOpen;
    const closeDetail = () => { setOpen(null); setAttOpen(false); };
    useLayoutEffect(() => {
        if (inDetail) {
            window.scrollTo({ top: 0, behavior: 'instant' });
            titleRef.current?.focus({ preventScroll: true });
        } else if (backTo.current) {
            const { id, top } = backTo.current;
            backTo.current = null;
            window.scrollTo({ top, behavior: 'instant' });
            document.getElementById(id)?.focus({ preventScroll: true });
        }
    }, [inDetail]);
    const timers = useRef<Record<string, any>>({});
    const latest = useRef<Record<string, Order>>({});
    const saving = useRef<Record<string, Promise<boolean>>>({});

    const load = useCallback(async () => {
        setOrdersLoadFailed(false);
        try {
            const loaded: Order[] = [];
            let total: number | null = null;
            const pageSize = 200;
            // Page only over rows accessible under the signed-in user's existing rules.
            for (;;) {
                const offset = loaded.length;
                const { data, error, count } = await sb.from('work_orders')
                    .select('id,number,forms,updated_at', offset === 0 ? { count: 'exact' } : undefined)
                    .order('created_at').order('id').range(offset, offset + pageSize - 1);
                if (error || !data) throw new Error('Work order list unavailable');
                if (offset === 0) total = count;
                for (const row of data as Order[]) loaded.push({ ...row, forms: migrateForms(row.forms) });
                if (total !== null && loaded.length >= total) break;
                if (total === null && data.length < pageSize) break;
                if (data.length === 0) throw new Error('Incomplete work order list');
            }
            setOrders(loaded);
        } catch { setOrdersLoadFailed(true); }
    }, []);
    useEffect(() => { load(); }, [load]);

    const flush = useCallback((id: string): Promise<boolean> => {
        const o = latest.current[id];
        if (!o) return saving.current[id] ?? Promise.resolve(true);
        delete latest.current[id];
        setStatus('جارٍ الحفظ…');
        // The row contains the whole form set. Send writes in order so an earlier
        // save cannot arrive after a newer form addition or a details edit.
        const task = (saving.current[id] ?? Promise.resolve(true)).then(async () => {
            let ok = false;
            try {
                const { data, error } = await sb.from('work_orders').update({ number: o.number, forms: o.forms, updated_at: new Date().toISOString() }).eq('id', id).select('id').maybeSingle();
                ok = !error && data?.id === id;
            } catch { /* A failed save is kept in memory for retry. */ }
            if (saving.current[id] !== task) return ok;
            delete saving.current[id];
            if (!ok && !latest.current[id]) latest.current[id] = o;
            setSaveFailures(f => ({ ...f, [id]: !ok }));
            setStatus(ok ? (latest.current[id] ? '…' : 'تم الحفظ ✓') : 'تعذر الحفظ، تأكد من الاتصال');
            return ok;
        });
        saving.current[id] = task;
        return task;
    }, []);
    useEffect(() => {
        const h = () => { if (document.visibilityState === 'hidden') Object.keys(latest.current).forEach(flush); };
        document.addEventListener('visibilitychange', h); window.addEventListener('pagehide', h);
        return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('pagehide', h); };
    }, [flush]);

    const cur = orders?.find(o => o.id === curId);
    const sheets = cur ? templateSheets(cur.forms) : SHEETS;
    const update = (id: string, f: (o: Order) => Order) => {
        setOrders(os => (os || []).map(o => {
            if (o.id !== id) return o;
            const n = f(o); if (n === o) return o;
            latest.current[id] = n;
            clearTimeout(timers.current[id]); timers.current[id] = setTimeout(() => flush(id), 700); setStatus('…');
            return n;
        }));
    };
    const { all, signatures, linked, referenceEdits } = resolvedOrder(cur, sheets);
    const setEdits = (i: number) => (f: (p: Edits) => Edits) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, edits: { ...o.forms.edits, [i]: f(o.forms.edits[i] || {}) } } }));
    const over: Record<string, Item[]> = (cur?.forms as any)?.over || {};
    const setItemsFor = (i: number) => (f: (p: Item[]) => Item[]) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, over: { ...(o.forms as any).over, [i]: f(((o.forms as any).over || {})[i] || []) } } as any }));
    const setAutoSignFor = (i: number) => (key: string, patch: SignatureAdjustment) => {
        if (!cur) return;
        const name = sheets[i].orig;
        update(cur.id, o => {
            const autoSign = o.forms.autoSign ?? {}, adjustments = autoSign[name] ?? {};
            return { ...o, forms: { ...o.forms, autoSign: { ...autoSign, [name]: { ...adjustments, [key]: { ...adjustments[key], ...patch } } } } };
        });
    };
    const addForm = (template: Sheet) => {
        if (!cur) return;
        const existing = sheets.findIndex(s => s.orig === template.orig);
        if (existing >= 0) {
            update(cur.id, o => o.forms.list.includes(existing) ? o : { ...o, forms: { ...o.forms,
                list: [...o.forms.list, existing],
                edits: seedCheckboxDefaults(o.forms.edits, existing, sheets[existing]),
            } });
            return;
        }
        let currentLinks;
        try { currentLinks = configuredOrderLinks(); }
        catch { setNote('تعذّر ربط النموذج الجديد. يُرجى مراجعة مسؤول البرنامج.'); return; }
        update(cur.id, o => {
            const pinned = templateSheets(o.forms);
            if (!availableAdditions(pinned).some(s => s.orig === template.orig)) return o;
            const ownLinks = currentLinks[template.orig];
            return { ...o, forms: { ...o.forms,
                list: [...o.forms.list, pinned.length],
                edits: seedCheckboxDefaults(o.forms.edits, pinned.length, template),
                names: [...pinned.map(s => s.name), template.name],
                addedTemplates: [...o.forms.addedTemplates ?? [], { revision: CURRENT_TEMPLATE_REVISION, orig: template.orig, referenceLinks: currentLinks }],
                ...(ownLinks ? { links: { ...o.forms.links, [template.orig]: ownLinks } } : {}),
            } };
        });
    };
    const removeForm = (index: number) => cur && update(cur.id, o => {
        if (!o.forms.list.includes(index)) return o;
        const edits = o.forms.edits;
        // A selected form with no edits is still a previously selected form.
        // Keep that state when removing it so re-adding never fills empty choices.
        return { ...o, forms: { ...o.forms,
            list: o.forms.list.filter(i => i !== index),
            edits: edits[index] === undefined ? { ...edits, [index]: {} } : edits,
        } };
    });

    const addOrder = async (number: string, details: Details) => {
        if (creatingLock.current) return;
        creatingLock.current = true; setCreating(true); setNote('');
        let links;
        try { links = configuredOrderLinks(); }
        catch { setNote('تعذّر ربط النماذج. يُرجى مراجعة مسؤول البرنامج.'); creatingLock.current = false; setCreating(false); return; }
        try {
            const { data, error } = await sb.from('work_orders').insert({ number, forms: { v: 2, list: [], edits: {}, over: {}, names: SHEETS.map(x => x.name), details, links, linkConfigVersion, templateRevision: CURRENT_TEMPLATE_REVISION } }).select('id,number,forms,updated_at').single();
            if (error || !data) { setNote('تعذر الإضافة: ' + (error?.message || 'لم تُسترجع بيانات أمر العمل بعد الحفظ.')); return; }
            setOrders(os => [...(os || []), data as Order]); setCurId((data as Order).id); setAdding(false); setEdit(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
        } catch { setNote('تعذّرت إضافة أمر العمل. تحقّق من الاتصال وحاول مرة أخرى.'); }
        finally { creatingLock.current = false; setCreating(false); }
    };
    const delOrder = async () => {
        if (!cur) return;
        // حماية من الحذف القديم: لو الأمر اتغيّر في الحساب بعد ما فتحناه (جهاز تاني)،
        // مانحذفش نسخة أحدث من غير ما المستخدم يشوف.
        const { data: fresh, error: readError } = await sb.from('work_orders').select('updated_at').eq('id', cur.id).maybeSingle();
        if (readError) { setNote('تعذّر التحقق من أمر العمل قبل الحذف. لم يُحذف شيء، والمرفقات كما هي. تحقّق من الاتصال وأعد المحاولة.'); return; }
        if (!fresh) { setNote('أمر العمل لم يعد موجودًا في الحساب. حدّث القائمة.'); return; }
        if (fresh.updated_at !== cur.updated_at) { setNote('تغيّر أمر العمل في الحساب. لم يُحذف الأمر أو مرفقاته.'); return; }
        // الأمر بيتحذف الأول: لو الحذف فشل ما نلمسش المرفقات ولا نظهر الأمر كأنه اتحذف.
        const { error } = await sb.from('work_orders').delete().eq('id', cur.id);
        if (error) { setNote('تعذّر تأكيد حذف أمر العمل. لم يُحذف شيء، والمرفقات كما هي. تحقّق من الاتصال وأعد المحاولة.'); return; }
        // الأمر اتحذف خلاص؛ تنظيف المرفقات بعده. فشل التنظيف مايرجعش الأمر ولا يضيّع بيانات.
        try {
            const { data } = await sb.storage.from(BUCKET).list(`${uid}/${cur.id}`);
            if (data?.length) await sb.storage.from(BUCKET).remove(data.map(f => `${uid}/${cur.id}/${f.name}`));
        } catch { /* المرفقات بتتنضف لاحقًا؛ الأمر نفسه اتحذف. */ }
        setOrders(os => (os || []).filter(o => o.id !== cur.id)); setCurId(''); setConfirmDel(false); setEdit(false);
    };

    const loadFiles = useCallback(async () => {
        if (!curId) return setFiles([]);
        const { data } = await sb.storage.from(BUCKET).list(`${uid}/${curId}`, { sortBy: { column: 'name', order: 'asc' } });
        const list: AttFile[] = (data || []).filter(f => f.name !== '.emptyFolderPlaceholder').map(f => ({ name: f.name.replace(/^\d+_/, ''), path: `${uid}/${curId}/${f.name}`, img: /\.(jpe?g|png|gif|webp|heic)$/i.test(f.name) }));
        const urls = await Promise.all(list.map(f => f.img ? sb.storage.from(BUCKET).createSignedUrl(f.path, 3600) : Promise.resolve({ data: null } as any)));
        list.forEach((f, i) => { f.url = urls[i].data?.signedUrl; });
        setFiles(list);
    }, [curId, uid]);
    useEffect(() => { loadFiles(); }, [loadFiles]);

    const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []); e.target.value = '';
        if (!picked.length || !curId) return;
        setBusy('جارٍ رفع المرفقات…'); setNote('');
        for (const f of picked) {
            const { blob, name } = await compress(f);
            const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${curId}/${Date.now()}_${safe(name)}`, blob, { contentType: blob.type || undefined });
            if (error) setNote('تعذر رفع ' + f.name + ': ' + error.message);
        }
        setBusy(''); loadFiles();
    };
    const delFile = async (f: AttFile) => { await sb.storage.from(BUCKET).remove([f.path]); loadFiles(); };

    const exportAll = async () => {
        if (!cur) return; setNote(''); setBusy('جارٍ إعداد ملف PDF…');
        try {
            if (latest.current[cur.id] || saving.current[cur.id]) await flush(cur.id);
            const { data } = await sb.storage.from(BUCKET).list(`${uid}/${cur.id}`, { sortBy: { column: 'name', order: 'asc' } });
            const fl: AttFile[] = (data || []).filter(f => f.name !== '.emptyFolderPlaceholder').map(f => ({ name: f.name, path: `${uid}/${cur.id}/${f.name}`, img: /\.(jpe?g|png|gif|webp)$/i.test(f.name) }));
            const bytes = await buildPdf(cur.forms.list, all, over, fl, setBusy, signatures, sheets, referenceEdits);
            { const base = String(cur.number || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120) || 'أمر عمل'; downloadPdf(bytes, base + '.pdf'); }
            setNote('تم إعداد ملف PDF ✓ (النماذج + ' + fl.length + ' مرفق)');
        } catch (e: any) { setNote('تعذّر إعداد ملف PDF: ' + (e?.message || e)); }
        setBusy('');
    };

    const shown = [...sheets.map((s, i) => ({ s, i, fresh: false })),
        ...availableAdditions(sheets).map(s => ({ s, i: -1, fresh: true }))].filter(({ s }) => s.name.includes(q.trim()));
    const closeLibrary = () => { setLibraryOpen(false); requestAnimationFrame(() => libraryTrigger.current?.focus({ preventScroll: true })); };
    const selectOrder = (id: string) => { setCurId(id); setEdit(false); setConfirmDel(false); setEditingDetails(false); setAdding(false); setNote(''); };
    if (!orders) return <div className="xl-app">{ordersLoadFailed
        ? <div className="xl-emptyc"><b role="alert">تعذّر تحميل أوامر العمل.</b><button className="xl-pill" type="button" onClick={load}>إعادة المحاولة</button></div>
        : <p className="xl-saved" role="status">جارٍ التحميل…</p>}</div>;
    return <div className="xl-app">
        <header className="xl-hero">
            {!inDetail && <span className="xl-brand"><span className="xl-kicker">نماذج الموقع</span></span>}
            <img className="xl-logo" src={ajiLogo} alt="AJi" />
            <h1 ref={titleRef} tabIndex={inDetail ? -1 : undefined}>{attOpen ? 'المرفقات' : open !== null ? sheets[open].name : (cur ? `أمر العمل ${cur.number}` : 'نماذج أوامر العمل')}</h1>
            {inDetail && <button type="button" className="xl-back" onClick={closeDetail}><span aria-hidden="true">→</span> رجوع</button>}
            {open === null && !attOpen && <p>{cur ? `${cur.forms.list.length} نموذج في هذا الأمر` : 'اختر رقم أمر العمل أو أضف أمر عمل جديدًا.'}</p>}
            {open === null && !attOpen && !cur && <CopyrightNotice />}
        </header>
        <div className="xl-user"><span dir="ltr">{session.user.email}</span><button type="button" className="xl-pill ghost" onClick={async () => { const ids = new Set([...Object.keys(latest.current), ...Object.keys(saving.current)]); if ((await Promise.all([...ids].map(flush))).every(Boolean)) await sb.auth.signOut(); }}>خروج</button></div>

        <div hidden={!!cur || inDetail}><EngineerName name={engineerName} onSaved={setEngineerName} /></div>
        {open === null && !attOpen && <>
            <div className="xl-box2">
                <label className="xl-sel"><span>رقم أمر العمل</span>
                    <select aria-label="رقم أمر العمل" disabled={creating} value={curId} onChange={e => selectOrder(e.target.value)}>
                        <option value="">اختر رقم أمر العمل</option>
                        {orders.map(t => <option key={t.id} value={t.id}>{t.number}</option>)}
                    </select>
                </label>
                <button type="button" className="xl-add" disabled={creating} onClick={() => { setEditingDetails(false); setAdding(a => !a); setNote(''); }}>{adding ? 'إلغاء' : '+ أمر عمل جديد'}</button>
            </div>
            {!adding && !editingDetails && <button type="button" ref={libraryTrigger} className="wo-library-trigger" aria-haspopup="dialog" onClick={() => setLibraryOpen(true)}>
                <FolderIcon /><span>كل أوامر العمل</span><span className="wo-library-trigger-count" aria-hidden="true">{orders.length}</span>
            </button>}
            {libraryOpen && <OrderLibrary orders={orders} currentId={curId} onClose={closeLibrary} onSelect={id => { selectOrder(id); closeLibrary(); }} />}
            {adding && <OrderDetails key="new" number="" value={{}} busy={creating} editing={false} onSave={addOrder} />}
            {cur && !adding && <div className="wo-actions">
                <button type="button" className="xl-pill" onClick={() => setEditingDetails(x => !x)}>{editingDetails ? 'إلغاء تعديل البيانات' : 'تعديل بيانات أمر العمل'}</button>
                <span>{cur.forms.linkConfigVersion ? 'تتحدّث الحقول المرتبطة فقط.' : 'البيانات اليدوية في النماذج القديمة لا تتغيّر.'}</span>
            </div>}
            {cur && !adding && editingDetails && <OrderDetails key={cur.id} number={cur.number} value={cur.forms.details || {}} busy={false} editing onSave={(number, details) => {
                update(cur.id, o => ({ ...o, number, forms: { ...o.forms, details } })); setEditingDetails(false);
            }} />}

            {!cur && !adding && <div className="xl-emptyc">
                <div className="xl-bubble"><Ico d={doc} /></div>
                <b>{orders.length ? 'اختر أمر عمل' : 'لا توجد أوامر عمل بعد'}</b>
                <span>{orders.length ? 'اختر أمر عمل من القائمة لعرض نماذجه.' : 'اضغط على «أمر عمل جديد»، وأدخل رقمه، ثم اختر النماذج المطلوبة.'}</span>
            </div>}

            {cur && !adding && !editingDetails && <>
                <div className="xl-bar">
                    <button type="button" className={edit ? 'xl-pill on' : 'xl-pill'} onClick={() => setEdit(e => !e)}>{edit ? '✓ تم' : 'تعديل النماذج'}</button>
                    {confirmDel
                        ? <><span>حذف أمر العمل بكل بياناته ومرفقاته؟</span><button type="button" className="xl-pill danger" onClick={delOrder}>تأكيد الحذف</button><button type="button" className="xl-pill" onClick={() => setConfirmDel(false)}>رجوع</button></>
                        : <button type="button" className="xl-pill ghost" onClick={() => setConfirmDel(true)}>حذف</button>}
                </div>

                {edit && <div className="xl-panels">
                    <section className="xl-panel">
                        <h3>النماذج المتاحة</h3>
                        <input className="xl-name" placeholder="ابحث عن نموذج" value={q} onChange={e => setQ(e.target.value)} />
                        <ul>
                            {shown.map(({ s, i, fresh }) => {
                                const inT = !fresh && cur.forms.list.includes(i);
                                return <li key={s.orig}>
                                    <button type="button" className="xl-pick-row" aria-label={s.name} aria-pressed={inT} onClick={() => inT ? removeForm(i) : addForm(s)}>
                                        <span className={inT ? 'xl-plus done' : 'xl-plus'} aria-hidden="true">{inT ? '✓' : '+'}</span>
                                        <span className="xl-pick-name">{s.name}{fresh && <small className="wo-new-template">جديد</small>}</span>
                                    </button>
                                </li>;
                            })}
                            {shown.length === 0 && <li className="xl-empty">لا توجد نتائج.</li>}
                        </ul>
                    </section>
                    <section className="xl-panel sel">
                        <h3>نماذج أمر العمل <em>{cur.forms.list.length}</em></h3>
                        <ul>
                            {cur.forms.list.map(i => <li key={i}>
                                <button type="button" className="xl-pick-row" aria-label={`إزالة ${sheets[i].name} من أمر العمل`} onClick={() => removeForm(i)}>
                                    <span className="xl-trash" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z" /></svg></span>
                                    <span className="xl-pick-name">{sheets[i].name}</span>
                                </button>
                            </li>)}
                            {cur.forms.list.length === 0 && <li className="xl-empty">اضغط على أي نموذج من القائمة لإضافته.</li>}
                        </ul>
                    </section>
                </div>}

                {!edit && <div className="xl-cards">
                    {cur.forms.list.length === 0 && <div className="xl-emptyc"><div className="xl-bubble"><Ico d={doc} /></div><b>لم تُضف نماذج بعد</b><span>اضغط على «تعديل النماذج» وأضف النماذج المطلوبة.</span></div>}
                    {cur.forms.list.map((i, n) => <button type="button" key={i} className="xl-form" id={`order-form-${i}`} onClick={e => { backTo.current = { id: e.currentTarget.id, top: window.scrollY }; setOpen(i); }}>
                        <span className="xl-fi"><Ico d={doc} /></span>
                        <span className="xl-ft"><b>{sheets[i].name}</b><small>نموذج {n + 1}</small></span>
                        <span className="xl-fc">‹</span>
                    </button>)}
                    <button type="button" className="xl-form att" id="order-attachments" onClick={e => { backTo.current = { id: e.currentTarget.id, top: window.scrollY }; setAttOpen(true); }}>
                        <span className="xl-fi">📂</span>
                        <span className="xl-ft"><b>المرفقات</b><small>{files.length} ملف</small></span>
                        <span className="xl-fc">‹</span>
                    </button>
                </div>}
                {!edit && cur.forms.list.length > 0 && <div className="xl-export">
                    <button type="button" className="xl-go wide" disabled={!!busy} onClick={exportAll}>{busy || '📄 تصدير النماذج والمرفقات PDF'}</button>
                </div>}
            </>}
        </>}

        {open === null && attOpen && cur && <section className="xl-atts">
            <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={onPick} />
            <button type="button" className="xl-go wide" disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy || '📂 إرفاق صور أو ملفات'}</button>
            <h3>المرفقات ({files.length})</h3>
            {files.length === 0 && <p>لا توجد مرفقات بعد. تُضاف المرفقات إلى نهاية ملف PDF بعد النماذج.</p>}
            {files.map(a => <figure key={a.path}>
                {a.img && a.url ? <img src={a.url} alt={a.name} /> : <div className="xl-file">{a.img ? 'صورة' : 'PDF'} · {a.name}</div>}
                <figcaption><span>{a.name}</span><button type="button" onClick={() => delFile(a)}>حذف</button></figcaption>
            </figure>)}
        </section>}

        {open !== null && cur && <SheetView key={open} si={open} onBack={closeDetail} all={all} setEdits={setEdits(open)} items={over[open] || []} setItems={setItemsFor(open)} signatures={signatures[open]} setAutoSignature={setAutoSignFor(open)} sheets={sheets} referenceEdits={referenceEdits[open]} targets={Object.fromEntries(Object.entries(linked[open]).map(([key, field]) => [key, fields[field!]]))} />}
        {note && <p className="xl-warn" role="status">{note}</p>}
        {cur && saveFailures[cur.id] && <button type="button" className="xl-pill" onClick={() => flush(cur.id)}>إعادة محاولة الحفظ</button>}
        <p className="xl-saved" role="status">{status}</p>
    </div>;
}

const OLD_NAMES = ['تسليم  موقع', 'أعمال الحفر وتمديد الكوابل', 'نموذج متابعة مخالفات الموقع', 'نموذج لوحة التوزيع', 'نموذج وصلات اللحام و النهاية', 'قائمة فحص السلامة', 'نموذج التفتيش على موقع', 'نموذج القياس', 'برنامج العمل اليومي للاستشاري', 'برنامج العمل اليومي للمقاول', 'برنامج العمل الاسبوعي للمقاول'];
const nk = (x: string) => (x || '').replace(/\s+/g, ' ').trim();
// Never drops data: maps by form name, keeps unmatched forms (and the untouched original) under `legacy`.
export function migrateForms(raw: any): any {
    const f: any = raw || {};
    const sheets = templateSheets(f);
    const cur = sheets.map((x: any) => nk(x.name));
    const src: string[] | null = f.names ? f.names : (f.v === 2 ? cur : OLD_NAMES);
    const map = (i: number) => { const n = src && src[i] != null ? cur.indexOf(nk(src[i])) : -1; return n; };
    const same = f.v === 2 && (!f.names || f.names.join('|') === sheets.map((x: any) => x.name).join('|'));
    // Already indexed v2 data requires no cell cleanup on save. Old checkbox
    // strings are invisible unless they are '1', and must remain stored as-is.
    if (same) return { ...f, v: 2, list: f.list || [], edits: f.edits || {}, over: f.over || {}, names: sheets.map(s => s.name) };
    const list: number[] = []; const edits: any = {}; const over: any = {}; const lostIdx: number[] = [];
    for (const i of f.list || []) { const n = map(i); if (n < 0) lostIdx.push(i); else if (!list.includes(n)) list.push(n); }
    for (const k of Object.keys(f.edits || {})) { const n = map(+k); if (n >= 0) edits[n] = { ...(edits[n] || {}), ...f.edits[k] }; }
    for (const k of Object.keys(f.over || {})) { const n = map(+k); if (n >= 0) over[n] = f.over[k]; }
    // checkbox cells only ever hold '1' (✓): drop anything else carried over by cell position
    const tickKeys = (n: number) => { const sh: any = sheets[n]; const set = new Set<string>(); sh.cells.forEach((c: any) => { if (c.i === 'k') set.add(`${c.c + sh.c0},${c.r + sh.r0}`); }); return set; };
    for (const n of Object.keys(edits)) { const tk = tickKeys(+n); for (const k of Object.keys(edits[n])) if (tk.has(k) && edits[n][k] !== '1' && edits[n][k] !== '') delete edits[n][k]; }
    const legacy = f.legacy || { v: f.v || 1, list: f.list || [], edits: f.edits || {}, over: f.over || {}, names: src, lost: lostIdx };
    return { ...f, v: 2, list, edits, over, names: sheets.map((x: any) => x.name), legacy };
}
// Intro splash: the AJi logo rises softly while a band of light sweeps across it,
// unveiling the letters one by one, then a gentle sheen and a smooth fade into the app.
// Shown once per app open; CSS-only motion (no libs, no video).
function Splash() {
    const [rm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const [mode, setMode] = useState<'video' | 'css'>(rm ? 'css' : 'video');
    const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in');
    const vref = useRef<HTMLVideoElement | null>(null);
    const videoOut = useCallback(() => { setPhase('out'); setTimeout(() => setPhase('gone'), 600); }, []);
    useEffect(() => {
        if (mode === 'css') {
            const t1 = setTimeout(() => setPhase('out'), rm ? 700 : 2200);
            const t2 = setTimeout(() => setPhase('gone'), rm ? 1100 : 2850);
            return () => { clearTimeout(t1); clearTimeout(t2); };
        }
        // video mode: fall back to the CSS reveal if the clip can't play, and never stay stuck
        const wd = setTimeout(() => { const v = vref.current; if (!v || v.readyState < 3) setMode('css'); }, 2500);
        const mx = setTimeout(videoOut, 6000);
        return () => { clearTimeout(wd); clearTimeout(mx); };
    }, [mode, rm, videoOut]);
    if (phase === 'gone') return null;
    return <div className={`xl-splash ${phase} ${mode === 'video' ? 'vid' : ''}`} aria-hidden="true">
        {mode === 'video' ? (
            <video ref={vref} className="xl-splash-video" src={introVideoSrc} muted playsInline autoPlay preload="auto"
                onEnded={videoOut}
                onError={() => setMode('css')}
                onCanPlay={e => { e.currentTarget.play().catch(() => setMode('css')); }} />
        ) : (<>
            <div className="xl-splash-glow" />
            <div className="xl-splash-mark">
                <img className="xl-splash-logo" src={ajiLogo} alt="" />
                <div className="xl-splash-beam" />
            </div>
        </>)}
    </div>;
}
// Bump on every deploy. The app fetches itself with no-store and reloads when a newer build is live,
// so phones (Safari cache / home-screen icon) pick up new versions within seconds of opening.
// Self-update/auto-reload removed: it could reload the page under the user on iOS.
// The app updates on normal opens; GitHub Pages caches index.html for at most 10 minutes.
export function App() {
    const [session, setSession] = useState<Session | null | undefined>(undefined);
    useEffect(() => {
        sb.auth.getSession().then(({ data }) => setSession(data.session));
        const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
        return () => data.subscription.unsubscribe();
    }, []);
    const body = session === undefined
        ? <div className="xl-app"><p className="xl-saved">…</p></div>
        : <div className="xl-card">{session ? <Main key={session.user.id} session={session} /> : <Auth />}</div>;
    return <><Splash />{body}</>;
}
