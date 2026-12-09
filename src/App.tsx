import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { SheetView, SHEETS, Edits, Item } from './Sheet';
import { ajiLogo } from './imgs';
import { introVideoSrc, introStingSrc } from './introVideo';
import { sb, Order, AttFile, BUCKET } from './supabase';
import { buildPdf, downloadPdf } from './pdf';

const Ico = ({ d }: { d: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const doc = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4';

const errAr = (m: string) => {
    if (/invalid login/i.test(m)) return 'الإيميل أو كلمة السر غلط';
    if (/already registered|already been registered/i.test(m)) return 'الإيميل ده مسجل قبل كده، جرّب تسجيل الدخول';
    if (/password/i.test(m) && /6/.test(m)) return 'كلمة السر لازم تكون 6 حروف أو أكتر';
    if (/valid email|invalid.*email/i.test(m)) return 'اكتب إيميل صحيح';
    if (/rate limit/i.test(m)) return 'محاولات كتير، استنى شوية وجرّب تاني';
    if (/network|fetch/i.test(m)) return 'مفيش اتصال بالإنترنت';
    return 'حصلت مشكلة: ' + m;
};

function Auth() {
    const [mode, setMode] = useState<'in' | 'up'>('in');
    const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
    const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
    const go = async (e: React.FormEvent) => {
        e.preventDefault(); setErr(''); setBusy(true);
        const r = mode === 'in' ? await sb.auth.signInWithPassword({ email: email.trim(), password: pw }) : await sb.auth.signUp({ email: email.trim(), password: pw });
        setBusy(false);
        if (r.error) setErr(errAr(r.error.message));
        else if (mode === 'up' && !r.data.session) setErr('تم إنشاء الحساب. سجّل الدخول.');
    };
    return <div className="xl-app">
        <header className="xl-hero"><span className="xl-brand"><span className="xl-kicker">نماذج الموقع</span></span><img className="xl-logo" src={ajiLogo} alt="AJi" /><h1>{mode === 'in' ? 'تسجيل الدخول' : 'إنشاء حساب'}</h1><p>كل مستخدم بيشوف شغله هو بس</p></header>
        <form className="xl-authf" onSubmit={go}>
            <label className="xl-sel"><span>الإيميل</span><input className="xl-name" type="email" dir="ltr" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="xl-sel"><span>كلمة السر</span><input className="xl-name" type="password" dir="ltr" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={pw} onChange={e => setPw(e.target.value)} /></label>
            {err && <p className="xl-err" role="alert">{err}</p>}
            <button type="submit" className="xl-go wide" disabled={busy}>{busy ? '…' : mode === 'in' ? 'دخول' : 'إنشاء الحساب'}</button>
            <button type="button" className="xl-pill ghost" onClick={() => { setMode(m => m === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'معندكش حساب؟ أنشئ حساب' : 'عندي حساب، تسجيل الدخول'}</button>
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
    const [orders, setOrders] = useState<Order[] | null>(null);
    const [curId, setCurId] = useState('');
    const [open, setOpen] = useState<number | null>(null);
    const [attOpen, setAttOpen] = useState(false);
    const [edit, setEdit] = useState(false);
    const [adding, setAdding] = useState(false);
    const [newName, setNewName] = useState('');
    const [q, setQ] = useState('');
    const [confirmDel, setConfirmDel] = useState(false);
    const [status, setStatus] = useState('');
    const [files, setFiles] = useState<AttFile[]>([]);
    const [busy, setBusy] = useState('');
    const [note, setNote] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const timers = useRef<Record<string, any>>({});
    const latest = useRef<Record<string, Order>>({});

    const load = useCallback(async () => {
        const { data, error } = await sb.from('work_orders').select('id,number,forms,updated_at').order('created_at');
        if (error) { setNote('تعذر تحميل البيانات: ' + error.message); setOrders([]); return; }
        setOrders((data as Order[]).map(o => ({ ...o, forms: migrateForms(o.forms) } as any)));
    }, []);
    useEffect(() => { load(); }, [load]);

    const flush = useCallback(async (id: string) => {
        const o = latest.current[id]; if (!o) return;
        delete latest.current[id];
        setStatus('جاري الحفظ…');
        const { error } = await sb.from('work_orders').update({ number: o.number, forms: o.forms, updated_at: new Date().toISOString() }).eq('id', id);
        setStatus(error ? 'تعذر الحفظ، تأكد من الاتصال' : 'تم الحفظ ✓');
    }, []);
    useEffect(() => {
        const h = () => { if (document.visibilityState === 'hidden') Object.keys(latest.current).forEach(flush); };
        document.addEventListener('visibilitychange', h); window.addEventListener('pagehide', h);
        return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('pagehide', h); };
    }, [flush]);

    const cur = orders?.find(o => o.id === curId);
    const update = (id: string, f: (o: Order) => Order) => {
        setOrders(os => (os || []).map(o => {
            if (o.id !== id) return o;
            const n = f(o); latest.current[id] = n;
            clearTimeout(timers.current[id]); timers.current[id] = setTimeout(() => flush(id), 700); setStatus('…');
            return n;
        }));
    };
    const all: Edits[] = SHEETS.map((_, i) => cur?.forms.edits[i] || {});
    const setEdits = (i: number) => (f: (p: Edits) => Edits) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, edits: { ...o.forms.edits, [i]: f(o.forms.edits[i] || {}) } } }));
    const over: Record<string, Item[]> = (cur?.forms as any)?.over || {};
    const setItemsFor = (i: number) => (f: (p: Item[]) => Item[]) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, over: { ...(o.forms as any).over, [i]: f(((o.forms as any).over || {})[i] || []) } } as any }));
    const patchList = (f: (l: number[]) => number[]) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, list: f(o.forms.list) } }));

    const addOrder = async () => {
        const name = newName.trim(); if (!name) return;
        const { data, error } = await sb.from('work_orders').insert({ number: name, forms: { v: 2, list: [], edits: {}, over: {}, names: SHEETS.map((x: any) => x.name) } }).select('id,number,forms,updated_at').single();
        if (error) { setNote('تعذر الإضافة: ' + error.message); return; }
        setOrders(os => [...(os || []), data as Order]); setCurId((data as Order).id); setNewName(''); setAdding(false); setEdit(true);
    };
    const delOrder = async () => {
        if (!cur) return;
        const { data } = await sb.storage.from(BUCKET).list(`${uid}/${cur.id}`);
        if (data?.length) await sb.storage.from(BUCKET).remove(data.map(f => `${uid}/${cur.id}/${f.name}`));
        await sb.from('work_orders').delete().eq('id', cur.id);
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
        setBusy('جاري رفع المرفقات…'); setNote('');
        for (const f of picked) {
            const { blob, name } = await compress(f);
            const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${curId}/${Date.now()}_${safe(name)}`, blob, { contentType: blob.type || undefined });
            if (error) setNote('تعذر رفع ' + f.name + ': ' + error.message);
        }
        setBusy(''); loadFiles();
    };
    const delFile = async (f: AttFile) => { await sb.storage.from(BUCKET).remove([f.path]); loadFiles(); };

    const exportAll = async () => {
        if (!cur) return; setNote(''); setBusy('جاري تجهيز الـ PDF…');
        try {
            if (latest.current[cur.id]) await flush(cur.id);
            const { data } = await sb.storage.from(BUCKET).list(`${uid}/${cur.id}`, { sortBy: { column: 'name', order: 'asc' } });
            const fl: AttFile[] = (data || []).filter(f => f.name !== '.emptyFolderPlaceholder').map(f => ({ name: f.name, path: `${uid}/${cur.id}/${f.name}`, img: /\.(jpe?g|png|gif|webp)$/i.test(f.name) }));
            const bytes = await buildPdf(cur.forms.list, all, over, fl, setBusy);
            { const base = String(cur.number || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120) || 'أمر عمل'; downloadPdf(bytes, base + '.pdf'); }
            setNote('تم تجهيز الـ PDF ✓ (النماذج + ' + fl.length + ' مرفق)');
        } catch (e: any) { setNote('تعذر تجهيز الـ PDF: ' + (e?.message || e)); }
        setBusy('');
    };

    const shown = SHEETS.map((s, i) => ({ s, i })).filter(({ s }) => s.name.includes(q.trim()));
    if (!orders) return <div className="xl-app"><p className="xl-saved">جاري التحميل…</p></div>;
    return <div className="xl-app">
        <header className="xl-hero">
            {open !== null || attOpen
                ? <button type="button" className="xl-back" onClick={() => { setOpen(null); setAttOpen(false); }}>→ رجوع</button>
                : <span className="xl-brand"><span className="xl-kicker">نماذج الموقع</span></span>}
            <img className="xl-logo" src={ajiLogo} alt="AJi" />
            <h1>{attOpen ? 'المرفقات' : open !== null ? SHEETS[open].name : (cur ? `أمر العمل ${cur.number}` : 'نماذج أوامر العمل')}</h1>
            {open === null && !attOpen && <p>{cur ? `${cur.forms.list.length} نموذج في هذا الأمر` : 'اختار رقم أمر العمل أو ضيف واحد جديد'}</p>}
        </header>
        <div className="xl-user"><span dir="ltr">{session.user.email}</span><button type="button" className="xl-pill ghost" onClick={async () => { await Promise.all(Object.keys(latest.current).map(flush)); await sb.auth.signOut(); }}>خروج</button></div>

        {open === null && !attOpen && <>
            <div className="xl-box2">
                <label className="xl-sel"><span>رقم أمر العمل</span>
                    <select value={curId} onChange={e => { setCurId(e.target.value); setEdit(false); setConfirmDel(false); setNote(''); }}>
                        <option value="">اختر رقم أمر العمل</option>
                        {orders.map(t => <option key={t.id} value={t.id}>{t.number}</option>)}
                    </select>
                </label>
                <button type="button" className="xl-add" onClick={() => setAdding(a => !a)}>{adding ? 'إلغاء' : '+ أمر عمل جديد'}</button>
            </div>
            {adding && <div className="xl-new">
                <input className="xl-name" placeholder="اكتب رقم أمر العمل، مثال: 802 - 261201534" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addOrder(); }} />
                <button type="button" className="xl-go" onClick={addOrder}>حفظ</button>
            </div>}

            {!cur && !adding && <div className="xl-emptyc">
                <div className="xl-bubble"><Ico d={doc} /></div>
                <b>{orders.length ? 'اختار أمر عمل' : 'لسه مفيش أوامر عمل'}</b>
                <span>{orders.length ? 'اختاره من القائمة فوق عشان تظهر نماذجه.' : 'اضغط "+ أمر عمل جديد" واكتب رقمه، وبعدها اختار النماذج اللي محتاجها.'}</span>
            </div>}

            {cur && <>
                <div className="xl-bar">
                    <button type="button" className={edit ? 'xl-pill on' : 'xl-pill'} onClick={() => setEdit(e => !e)}>{edit ? '✓ تم' : 'تعديل النماذج'}</button>
                    {confirmDel
                        ? <><span>حذف أمر العمل بكل بياناته ومرفقاته؟</span><button type="button" className="xl-pill danger" onClick={delOrder}>أيوه احذف</button><button type="button" className="xl-pill" onClick={() => setConfirmDel(false)}>رجوع</button></>
                        : <button type="button" className="xl-pill ghost" onClick={() => setConfirmDel(true)}>حذف</button>}
                </div>

                {edit && <div className="xl-panels">
                    <section className="xl-panel">
                        <h3>النماذج المتاحة</h3>
                        <input className="xl-name" placeholder="ابحث عن نموذج" value={q} onChange={e => setQ(e.target.value)} />
                        <ul>
                            {shown.map(({ s, i }) => {
                                const inT = cur.forms.list.includes(i);
                                return <li key={i}>
                                    <button type="button" className={inT ? 'xl-plus done' : 'xl-plus'} aria-label={`إضافة ${s.name}`} disabled={inT} onClick={() => patchList(l => [...l, i])}>{inT ? '✓' : '+'}</button>
                                    <span>{s.name}</span>
                                </li>;
                            })}
                            {shown.length === 0 && <li className="xl-empty">مفيش نتيجة</li>}
                        </ul>
                    </section>
                    <section className="xl-panel sel">
                        <h3>نماذج أمر العمل <em>{cur.forms.list.length}</em></h3>
                        <ul>
                            {cur.forms.list.map(i => <li key={i}>
                                <button type="button" className="xl-trash" aria-label={`حذف ${SHEETS[i].name}`} onClick={() => patchList(l => l.filter(x => x !== i))}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z" /></svg>
                                </button>
                                <span>{SHEETS[i].name}</span>
                            </li>)}
                            {cur.forms.list.length === 0 && <li className="xl-empty">اضغط + على أي نموذج عشان يتضاف هنا</li>}
                        </ul>
                    </section>
                </div>}

                {!edit && <div className="xl-cards">
                    {cur.forms.list.length === 0 && <div className="xl-emptyc"><div className="xl-bubble"><Ico d={doc} /></div><b>الأمر فاضي</b><span>اضغط "تعديل النماذج" وضيف النماذج اللي محتاجها.</span></div>}
                    {cur.forms.list.map((i, n) => <button type="button" key={i} className="xl-form" onClick={() => setOpen(i)}>
                        <span className="xl-fi"><Ico d={doc} /></span>
                        <span className="xl-ft"><b>{SHEETS[i].name}</b><small>نموذج {n + 1}</small></span>
                        <span className="xl-fc">‹</span>
                    </button>)}
                    <button type="button" className="xl-form att" onClick={() => setAttOpen(true)}>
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
            {files.length === 0 && <p>مفيش مرفقات لسه. المرفقات بتتضاف في آخر الـ PDF بعد النماذج.</p>}
            {files.map(a => <figure key={a.path}>
                {a.img && a.url ? <img src={a.url} alt={a.name} /> : <div className="xl-file">{a.img ? 'صورة' : 'PDF'} · {a.name}</div>}
                <figcaption><span>{a.name}</span><button type="button" onClick={() => delFile(a)}>حذف</button></figcaption>
            </figure>)}
        </section>}

        {open !== null && cur && <SheetView key={open} si={open} all={all} setEdits={setEdits(open)} items={over[open] || []} setItems={setItemsFor(open)} />}
        {note && <p className="xl-warn" role="status">{note}</p>}
        <p className="xl-saved" role="status">{status}</p>
    </div>;
}

const OLD_NAMES = ['تسليم  موقع', 'أعمال الحفر وتمديد الكوابل', 'نموذج متابعة مخالفات الموقع', 'نموذج لوحة التوزيع', 'نموذج وصلات اللحام و النهاية', 'قائمة فحص السلامة', 'نموذج التفتيش على موقع', 'نموذج القياس', 'برنامج العمل اليومي للاستشاري', 'برنامج العمل اليومي للمقاول', 'برنامج العمل الاسبوعي للمقاول'];
const nk = (x: string) => (x || '').replace(/\s+/g, ' ').trim();
// Never drops data: maps by form name, keeps unmatched forms (and the untouched original) under `legacy`.
export function migrateForms(raw: any): any {
    const f: any = raw || {};
    const cur = SHEETS.map((x: any) => nk(x.name));
    const src: string[] | null = f.names ? f.names : (f.v === 2 ? cur : OLD_NAMES);
    const map = (i: number) => { const n = src && src[i] != null ? cur.indexOf(nk(src[i])) : -1; return n; };
    const same = f.v === 2 && (!f.names || f.names.join('|') === SHEETS.map((x: any) => x.name).join('|'));
    if (same) { const ed: any = JSON.parse(JSON.stringify(f.edits || {})); for (const n of Object.keys(ed)) { const sh: any = SHEETS[+n]; if (!sh) continue; const tk = new Set<string>(); sh.cells.forEach((c: any) => { if (c.i === 'k') tk.add(`${c.c + sh.c0},${c.r + sh.r0}`); }); for (const k of Object.keys(ed[n])) if (tk.has(k) && ed[n][k] !== '1' && ed[n][k] !== '') delete ed[n][k]; } return { v: 2, list: f.list || [], edits: ed, over: f.over || {}, names: SHEETS.map((x: any) => x.name), legacy: f.legacy }; }
    const list: number[] = []; const edits: any = {}; const over: any = {}; const lostIdx: number[] = [];
    for (const i of f.list || []) { const n = map(i); if (n < 0) lostIdx.push(i); else if (!list.includes(n)) list.push(n); }
    for (const k of Object.keys(f.edits || {})) { const n = map(+k); if (n >= 0) edits[n] = { ...(edits[n] || {}), ...f.edits[k] }; }
    for (const k of Object.keys(f.over || {})) { const n = map(+k); if (n >= 0) over[n] = f.over[k]; }
    // checkbox cells only ever hold '1' (✓): drop anything else carried over by cell position
    const tickKeys = (n: number) => { const sh: any = SHEETS[n]; const set = new Set<string>(); sh.cells.forEach((c: any) => { if (c.i === 'k') set.add(`${c.c + sh.c0},${c.r + sh.r0}`); }); return set; };
    for (const n of Object.keys(edits)) { const tk = tickKeys(+n); for (const k of Object.keys(edits[n])) if (tk.has(k) && edits[n][k] !== '1' && edits[n][k] !== '') delete edits[n][k]; }
    const legacy = f.legacy || { v: f.v || 1, list: f.list || [], edits: f.edits || {}, over: f.over || {}, names: src, lost: lostIdx };
    return { v: 2, list, edits, over, names: SHEETS.map((x: any) => x.name), legacy };
}
// Intro splash: the AJi logo rises softly while a band of light sweeps across it,
// unveiling the letters one by one, then a gentle sheen and a smooth fade into the app.
// Shown once per app open; CSS-only motion (no libs, no video).
function Splash() {
    const [rm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const [mode, setMode] = useState<'video' | 'css'>(rm ? 'css' : 'video');
    const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in');
    const [needTap, setNeedTap] = useState(false);
    const vref = useRef<HTMLVideoElement | null>(null);
    const aref = useRef<HTMLAudioElement | null>(null);
    const videoOut = useCallback(() => { setPhase('out'); setTimeout(() => setPhase('gone'), 600); }, []);
    // Logo sting: browsers (esp. iOS Safari) block sound before a user tap.
    // Try to play; if blocked, stay silent and offer a small tap-for-sound button.
    useEffect(() => {
        if (rm) return;
        const a = new Audio(introStingSrc);
        a.preload = 'auto';
        aref.current = a;
        a.play().catch(() => setNeedTap(true));
        return () => { a.pause(); aref.current = null; };
    }, [rm]);
    const tapSound = () => {
        const a = aref.current;
        if (a) {
            const v = vref.current;
            if (v) { try { a.currentTime = Math.min(v.currentTime, 3.1); } catch { /* ignore */ } }
            a.play().catch(() => { /* stay silent */ });
        }
        setNeedTap(false);
    };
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
        {needTap && phase === 'in' && (
            <button type="button" className="xl-splash-sound" onClick={tapSound} aria-label="تشغيل الصوت">🔊</button>
        )}
    </div>;
}
// Bump on every deploy. The app fetches itself with no-store and reloads when a newer build is live,
// so phones (Safari cache / home-screen icon) pick up new versions within seconds of opening.
const BUILD = 'aji-build-20261210h';
function useSelfUpdate() {
    useEffect(() => {
        let stop = false;
        const check = async () => {
            try {
                const r = await fetch('index.html?v=' + Date.now(), { cache: 'no-store' });
                const tx = await r.text();
                const m = tx.match(/aji-build-[a-z0-9]+/);
                if (m && m[0] !== BUILD && !stop && sessionStorage.getItem('xl-sw-reloaded') !== m[0]) {
                    sessionStorage.setItem('xl-sw-reloaded', m[0]);
                    location.reload();
                }
            } catch { /* offline or blocked: keep the current build */ }
        };
        const t = setTimeout(check, 4000);
        const iv = setInterval(check, 15 * 60 * 1000);
        return () => { stop = true; clearTimeout(t); clearInterval(iv); };
    }, []);
}
export function App() {
    const [session, setSession] = useState<Session | null | undefined>(undefined);
    useSelfUpdate();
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
