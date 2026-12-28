import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { SheetView, Edits, Item } from './Sheet';
import type { Sheet } from './Sheet';
import { availableAdditions, seedCheckboxDefaults, templateSheets } from './orderTemplates';
import { catalogFor, displayOrderNumber, regionOf, type Region } from './regions';
import { RegionGate } from './RegionGate';
import { isWorkState, workStateOf, workStates } from './workState';
import { ExportReview, missingForExport } from './ExportReview';
import { archiveStateText, queueNumberedExport } from './numberedExport';
import { attachmentLabel, isAttachmentPhoto, listOrderAttachments } from './attachmentsOnline';
import { ajiLogo } from './imgs';
import { Startup } from './Startup';
import { AjiStartup } from './layers/aji-startup';
import { Appearance } from './Appearance';
import { ChangePassword, RecoveryPage, ResetRequest, recoveryRequested } from './PasswordAccess';
import { Order, AttFile, BUCKET } from './supabase';
import { AccountPicker } from './AccountPicker';
import { approvalRevision, copyPlan, copyRendering, originalContractor, verifiedApproval, type AdministrationApproval, type ConsultantMark, type OriginalSnapshot } from './adminCopy';
import { AdminPanel } from './AdminPanel';
import { activateSlot, clientForSlot, forgetSlot, initialSlot, rememberSlot, validateSelectedSession, type AccountClient } from './accountSlots';
import { buildPdf, downloadPdf } from './pdf';
import { OrderDetails } from './OrderDetails';
import { FolderIcon, OrderLibrary } from './OrderLibrary';
import { cleanEngineerName, EngineerName, MAX_ENGINEER_NAME } from './EngineerName';
import { configuredOrderLinks, fields, resolvedOrder } from './orderFields';
import type { SignatureAdjustment } from './orderFields';
import type { Details } from './orderFields';

import { jRecentOrders as RecentOrders, jDashboard as DashboardLibrary, jWorkflow as Workflow, jOrderFacts as OrderFacts, jStateChip as StateChip, jLibrary as Library, jOverviewAttachments as OverviewAttachments, jOrderHead as OrderHead, jTopNav as TopNav, jOrderFacts as Facts, jStateChip as Chip, jAccount as AccountMenu, jOrderRecord as OrderRecord } from './layers/aji-home';
const Ico = ({ d }: { d: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const doc = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4';
const folder = 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z';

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

function Auth({sb, slot, onSelected}: {sb:AccountClient;slot:string;onSelected:(slot:string,s:Session)=>Promise<boolean>}) {
    const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
    const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
    const go = async (e: React.FormEvent) => {
        e.preventDefault(); setErr('');
        if (busy || mode === 'forgot' || !navigator.onLine) return;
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
    return <div className={mode === 'in' ? 'xl-app aji-signin' : 'xl-app'}>
        {mode === 'in' && <Appearance />}
        <header className="aji-signin-brand"><img src={ajiLogo} alt="AJi" width="100" height="100" /><h1>إقفالات الموقع</h1><p>نماذج أوامر العمل</p></header>
        {mode === 'forgot' ? <ResetRequest client={sb} online={navigator.onLine} onBack={() => setMode('in')} /> : <form className="xl-authf" onSubmit={go}>
            {mode === 'up' && <label className="xl-sel"><span>اسم المهندس</span><input className="xl-name" dir="auto" autoComplete="name" required maxLength={MAX_ENGINEER_NAME} value={name} onChange={e => setName(e.target.value)} /></label>}
            <label className="xl-sel"><span>البريد الإلكتروني</span><input className="xl-name" type="email" dir="ltr" autoComplete="email" placeholder="engineer@example.com" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="xl-sel"><span>كلمة المرور</span><input className="xl-name" type="password" dir="ltr" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={pw} onChange={e => setPw(e.target.value)} /></label>
            {err && <p className="xl-err" role="alert">{err}</p>}
            {mode === 'in' && <button type="button" className="aji-login-recovery" disabled={busy} onClick={() => { setPw(''); setErr(''); setMode('forgot'); }}>نسيت كلمة المرور؟</button>}
            <button type="submit" className={mode === 'in' ? 'xl-go wide aji-login-submit' : 'xl-go wide'} disabled={busy}>{busy ? '…' : mode === 'in' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</button>
            <button type="button" className={mode === 'in' ? 'aji-login-create' : 'xl-pill ghost'} onClick={() => { setMode(m => m === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'إنشاء حساب' : 'لديك حساب بالفعل؟ سجّل الدخول'}</button>
        </form>}
        <AccountPicker activeSlot={slot} session={null} sessionVerified={false} online={navigator.onLine} canOpen={()=>!busy} onSelected={onSelected} />
        {mode === 'in' && <footer className="aji-login-footer"><bdi dir="ltr">© 2026 Abdelrhman Wageh</bdi></footer>}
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

function Main({ session, sb, slot, onSelected }: { session:Session; sb:AccountClient; slot:string; onSelected:(slot:string,s:Session)=>Promise<boolean> }) {
    const uid = session.user.id;
    const [online, setOnline] = useState(() => navigator.onLine);
    useEffect(() => {
        const update = () => setOnline(navigator.onLine);
        window.addEventListener('online', update); window.addEventListener('offline', update);
        return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
    }, []);
    const exportFence = useRef(new AbortController());
    useEffect(() => { const controller = new AbortController(); exportFence.current = controller; return () => controller.abort(); }, [uid]);
    const exportInFlight = useRef(false);
    const storedEngineerName = cleanEngineerName(session.user.user_metadata?.engineer_name);
    const [engineerName, setEngineerName] = useState(storedEngineerName);
    useEffect(() => { setEngineerName(storedEngineerName); }, [storedEngineerName]);
    const [orders, setOrders] = useState<Order[] | null>(null);
    const [curId, setCurId] = useState('');
    const [region, setRegion] = useState<Region | ''>('');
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
    const [attachmentError, setAttachmentError] = useState(false);
    const [busy, setBusy] = useState('');
    const [note, setNote] = useState('');
    const [exportReview, setExportReview] = useState<ReturnType<typeof missingForExport> | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [copyReference, setCopyReference] = useState<(OriginalSnapshot & {id:string;token:string}) | null>(null);
    const [copyUnavailable, setCopyUnavailable] = useState(false);
    const [checkedApproval, setCheckedApproval] = useState<{order:Order;approval?:AdministrationApproval} | null>(null);
    const [showOriginal, setShowOriginal] = useState(false);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const backTo = useRef<{ id: string; top: number } | null>(null);
    const inDetail = open !== null || attOpen;
    const closeDetail = () => { setShowOriginal(false); setOpen(null); setAttOpen(false); };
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
                    .select('id,number,forms,updated_at,aji_copy_kind', offset === 0 ? { count: 'exact' } : undefined)
                    .order('created_at').order('id').range(offset, offset + pageSize - 1);
                if (error || !data) throw new Error('Work order list unavailable');
                if (offset === 0) total = count;
                for (const row of data as Order[]) loaded.push({ ...row, forms: migrateForms(row.forms) });
                if (total !== null && loaded.length >= total) break;
                if (total === null && data.length < pageSize) break;
                if (data.length === 0) throw new Error('Incomplete work order list');
            }
            setOrders(loaded); return loaded;
        } catch { setOrdersLoadFailed(true); return undefined; }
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

    const activeCatalog = region ? catalogFor(region) : null;
    const regionOrders = region ? (orders || []).filter(o => regionOf(o.forms) === region) : [];
    const cur = regionOrders.find(o => o.id === curId);
    const adminCopy = cur?.aji_copy_kind === 'administration';
    useEffect(() => {
        setCopyReference(null); setCopyUnavailable(false); setShowOriginal(false);
        if (!adminCopy || !online || !curId) return;
        const gate = new AbortController(), token = session.access_token;
        void (async () => {
            try {
                const status = await sb.rpc('aji_admin_status').abortSignal(gate.signal);
                if (gate.signal.aborted || status.error || status.data?.state !== 'ready') throw Error('Admin review unavailable');
                const {data,error} = await sb.rpc('aji_admin_copy_reference',{copy_id:curId}).abortSignal(gate.signal);
                if (gate.signal.aborted || error || typeof data?.sourceNumber!=='string' || !Array.isArray(data?.forms?.list)) throw Error('Missing source');
                setCopyReference({id:curId,token,number:data.sourceNumber,forms:migrateForms(data.forms)});
            } catch { if (!gate.signal.aborted) setCopyUnavailable(true); }
        })();
        return () => gate.abort();
    }, [sb, curId, adminCopy, online, session.access_token]);
    const source = adminCopy && online && copyReference?.id===curId && copyReference.token===session.access_token ? copyReference : undefined;
    const canEdit = !adminCopy || !!source;
    const orderCatalog = cur ? catalogFor(regionOf(cur.forms)) : activeCatalog;
    const sheets = cur ? templateSheets(cur.forms) : activeCatalog?.sheets ?? [];
    const update = (id: string, f: (o: Order) => Order) => {
        if (id === curId && !canEdit) return;
        setOrders(os => (os || []).map(o => {
            if (o.id !== id) return o;
            const n = f(o); if (n === o) return o;
            latest.current[id] = n;
            clearTimeout(timers.current[id]); timers.current[id] = setTimeout(() => flush(id), 700); setStatus('…');
            return n;
        }));
    };
    const plan = useMemo(() => cur && source ? copyPlan(cur, source, sheets) : undefined, [cur,source,sheets]);
    useEffect(() => {
        if (!cur || !source) return;
        let canceled = false;
        void verifiedApproval(cur).then(approval=>{ if (!canceled) setCheckedApproval({order:cur,approval}); }).catch(()=>{if(!canceled)setCheckedApproval({order:cur});});
        return () => { canceled=true; };
    }, [cur, source]);
    const approval = checkedApproval?.order === cur ? checkedApproval?.approval : undefined;
    const projected = useMemo(() => cur && plan ? copyRendering(cur, plan, approval, sheets) : undefined, [cur,plan,approval,sheets]);
    const { all, signatures, linked, referenceEdits } = projected ?? resolvedOrder(cur, sheets);
    const setEdits = (i: number) => (f: (p: Edits) => Edits) => cur && update(cur.id, o => ({ ...o, forms: { ...o.forms, edits: { ...o.forms.edits, [i]: f(o.forms.edits[i] || {}) } } }));
    const over: Record<string, Item[]> = projected?.items ?? cur?.forms.over ?? {};
    const setItemsFor = (i: number) => (f: (p: Item[]) => Item[]) => cur && update(cur.id, o => {
        const previous = o.forms.over?.[i] ?? [];
        const next = adminCopy ? [...previous.filter(row=>row.k==='s'), ...f(previous.filter(row=>row.k==='t')).filter(row=>row.k==='t')] : f(previous);
        return { ...o, forms: { ...o.forms, over: { ...o.forms.over, [i]: next } } };
    });
    const setAutoSignFor = (i: number) => (key: string, patch: SignatureAdjustment) => {
        if (!cur) return;
        const name = sheets[i].orig;
        update(cur.id, o => {
            const autoSign = o.forms.autoSign ?? {}, adjustments = autoSign[name] ?? {};
            return { ...o, forms: { ...o.forms, autoSign: { ...autoSign, [name]: { ...adjustments, [key]: { ...adjustments[key], ...patch } } } } };
        });
    };
    const addForm = (template: Sheet) => {
        if (!cur || !orderCatalog) return;
        const existing = sheets.findIndex(s => s.orig === template.orig);
        if (existing >= 0) {
            update(cur.id, o => o.forms.list.includes(existing) ? o : { ...o, forms: { ...o.forms,
                list: [...o.forms.list, existing],
                edits: seedCheckboxDefaults(o.forms.edits, existing, sheets[existing]),
            } });
            return;
        }
        let currentLinks;
        try { currentLinks = configuredOrderLinks(orderCatalog.sheets, orderCatalog.mapping); }
        catch { setNote('تعذّر ربط النموذج الجديد. يُرجى مراجعة مسؤول البرنامج.'); return; }
        update(cur.id, o => {
            const pinned = templateSheets(o.forms);
            if (!availableAdditions(pinned, orderCatalog.sheets).some(s => s.orig === template.orig)) return o;
            const ownLinks = currentLinks[template.orig];
            return { ...o, forms: { ...o.forms,
                list: [...o.forms.list, pinned.length],
                edits: seedCheckboxDefaults(o.forms.edits, pinned.length, template),
                names: [...pinned.map(s => s.name), template.name],
                addedTemplates: [...o.forms.addedTemplates ?? [], { revision: orderCatalog.revision, orig: template.orig, referenceLinks: currentLinks }],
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
        if (creatingLock.current || !region || !activeCatalog) return;
        creatingLock.current = true; setCreating(true); setNote('');
        let links;
        try { links = configuredOrderLinks(activeCatalog.sheets, activeCatalog.mapping); }
        catch { setNote('تعذّر ربط النماذج. يُرجى مراجعة مسؤول البرنامج.'); creatingLock.current = false; setCreating(false); return; }
        try {
            const { data, error } = await sb.from('work_orders').insert({ number, forms: { v: 2, list: [], edits: {}, over: {}, names: activeCatalog.sheets.map(x => x.name), details, links, linkConfigVersion: activeCatalog.mapping.version, templateRevision: activeCatalog.revision, archiveRegion: region, workState: 'new' } }).select('id,number,forms,updated_at').single();
            if (error || !data) { setNote('تعذر الإضافة: ' + (error?.message || 'لم تُسترجع بيانات أمر العمل بعد الحفظ.')); return; }
            setOrders(os => [...(os || []), data as Order]); setCurId((data as Order).id); setAdding(false); setEdit(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
        } catch { setNote('تعذّرت إضافة أمر العمل. تحقّق من الاتصال وحاول مرة أخرى.'); }
        finally { creatingLock.current = false; setCreating(false); }
    };
    const delOrder = async () => {
        if (!cur) return;
        const { data } = await sb.storage.from(BUCKET).list(`${uid}/${cur.id}`);
        if (data?.length) await sb.storage.from(BUCKET).remove(data.map(f => `${uid}/${cur.id}/${f.name}`));
        await sb.from('work_orders').delete().eq('id', cur.id);
        setOrders(os => (os || []).filter(o => o.id !== cur.id)); setCurId(''); setConfirmDel(false); setEdit(false);
    };

    const attachmentLoad = useRef(0);
    const loadFiles = useCallback(async () => {
        const epoch = ++attachmentLoad.current;
        if (!curId) return setFiles([]);
        try {
            const objects = await listOrderAttachments(sb, uid, curId);
            const files: AttFile[] = objects.map(o=>({name:attachmentLabel(o.name), path:`${uid}/${curId}/${o.name}`, img:isAttachmentPhoto(o.name)}));
            const urls = await Promise.all(files.map(f=>f.img ? sb.storage.from(BUCKET).createSignedUrl(f.path,3600) : Promise.resolve({data:null})));
            if (epoch !== attachmentLoad.current) return;
            files.forEach((f,i)=>{f.url=urls[i].data?.signedUrl;});
            setFiles(files); setAttachmentError(false);
        } catch { if (epoch === attachmentLoad.current) setAttachmentError(true); }
    }, [curId, uid, sb]);
    useEffect(() => { setFiles([]); setAttachmentError(false); void loadFiles(); return () => { ++attachmentLoad.current; }; }, [loadFiles]);

    const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []); e.target.value = '';
        if (!picked.length || !curId || adminCopy || busy || !online) return;
        setBusy('جارٍ رفع المرفقات…'); setNote('');
        for (const f of picked) {
            const { blob, name } = await compress(f);
            const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${curId}/${Date.now()}_${safe(name)}`, blob, { contentType: blob.type || undefined });
            if (error) setNote('تعذر رفع ' + f.name + ': ' + error.message);
        }
        setBusy(''); loadFiles();
    };
    const delFile = async (f: AttFile) => {
        if (adminCopy || busy || !online || !f.path.startsWith(`${uid}/${curId}/`)) return;
        setNote(''); setBusy('جارٍ حذف المرفق…');
        try {
            const {data,error} = await sb.storage.from(BUCKET).remove([f.path]);
            if (error || !data?.length) throw Error('No deletion acknowledgement');
            await loadFiles();
        } catch { setNote(`تعذّر حذف المرفق: ${f.name}.`); }
        finally { setBusy(''); }
    };

    const exportAll = async (confirmed = false) => {
        if (!cur || exportInFlight.current) return;
        let archiveGate: {revision?:string} | undefined;
        if (adminCopy) {
            if (!canEdit || !plan || !projected) { setNote('تعذّر التحقق من مرجع النسخة الإدارية. لم يبدأ التصدير.'); return; }
            if (plan.changed.size && !approval) { setNote('احفظ اسم ممثل الاستشاري وتوقيعه الجديد قبل التصدير.'); return; }
            if (projected.missing.length) { setNote('بعض النماذج لا تتضمن خانة توقيع متوافقة. لم يبدأ التصدير.'); return; }
        }
        if (!confirmed) {
            const missing = missingForExport(cur, sheets, all, referenceEdits);
            if (missing.length) { setExportReview(missing); return; }
        }
        exportInFlight.current = true; setNote(''); setBusy('جارٍ إعداد ملف PDF…');
        const fence = exportFence.current.signal;
        try {
            if (!(await flush(cur.id))) throw new Error('تعذّر حفظ آخر التعديلات.');
            if (adminCopy) {
                if (!(await validateSelectedSession(sb,session)) || fence.aborted) return;
                const {data,error} = await sb.rpc('aji_admin_can_archive_copy',{copy_ref:cur.id,require_approval:true,approval_revision:approval?.revision ?? null}).abortSignal(fence);
                if (error || data !== true || fence.aborted) { setNote('تحقّق من حساب الإدارة واحفظ توقيع ممثل الاستشاري الجديد قبل التصدير.'); return; }
                archiveGate={revision:approval?.revision};
            }
            const objects = await listOrderAttachments(sb, uid, cur.id);
            const files = objects.map(item => ({name:item.name,path:`${uid}/${cur.id}/${item.name}`,img:isAttachmentPhoto(item.name)}));
            const bytes = await buildPdf(sb, cur.forms.list, all, over, files, setBusy, signatures, sheets, referenceEdits, projected?.localEdits);
            if (fence.aborted) return;
            const basename = displayOrderNumber(cur.number, cur.forms.details?.kind).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120) || 'أمر عمل';
            setBusy('جارٍ إرسال ملف PDF إلى الأرشيف…');
            let state: keyof typeof archiveStateText = 'unconfirmed';
            try { state = await queueNumberedExport(sb, cur, objects, bytes, fence, archiveGate); } catch { /* Keep local download, without claiming an archive. */ }
            if (!fence.aborted) { downloadPdf(bytes, basename + '.pdf'); setNote(archiveStateText[state]); }
        } catch (e: any) { if (!fence.aborted) setNote('تعذّر إعداد ملف PDF: ' + (e?.message || e)); }
        finally { exportInFlight.current = false; if (!fence.aborted) setBusy(''); }
    };

    const shown = [...sheets.map((s, i) => ({ s, i, fresh: false })),
        ...availableAdditions(sheets, orderCatalog?.sheets || []).map(s => ({ s, i: -1, fresh: true }))].filter(({ s }) => s.name.includes(q.trim()));
    const closeLibrary = () => { setLibraryOpen(false); requestAnimationFrame(() => libraryTrigger.current?.focus({ preventScroll: true })); };
    const resetOrderView = (id: string) => { setCurId(id); setEdit(false); setConfirmDel(false); setEditingDetails(false); setAdding(false); setNote(''); setShowOriginal(false); setOpen(null); setAttOpen(false); };
    const drainSaves = async () => (await Promise.all([...new Set([...Object.keys(latest.current), ...Object.keys(saving.current)])].map(flush))).every(Boolean);
    const leaving = useRef(false);
    const leaveOverview = async (action: () => void) => {
        if (creating || busy || leaving.current) return;
        leaving.current = true;
        try { if (await drainSaves()) action(); } finally { leaving.current = false; }
    };
    const selectOrder = (id: string) => {
        if (!region || (id && !regionOrders.some(o => o.id === id))) return;
        void leaveOverview(() => resetOrderView(id));
    };
    const changeRegion = (next: Region) => {
        if (next !== region) void leaveOverview(() => { setRegion(next); setLibraryOpen(false); resetOrderView(''); });
    };
    const onCopied = async (id: string) => {
        const copied = (await load())?.find(row=>row.id===id && row.aji_copy_kind==='administration');
        if (!copied || !region || regionOf(copied.forms) !== region) return false;
        resetOrderView(copied.id); return true;
    };
    if (!orders) return <div className="xl-app">{ordersLoadFailed
        ? <div className="xl-emptyc"><b role="alert">تعذّر تحميل أوامر العمل.</b><button className="xl-pill" type="button" onClick={load}>إعادة المحاولة</button></div>
        : <p className="xl-saved" role="status">جارٍ التحميل…</p>}</div>;
    const picker = (compact=false) => <AccountPicker compact={compact} activeSlot={slot} session={session} sessionVerified={true} online={online}
        canOpen={()=>!exportInFlight.current && !creating && !busy} onSelected={async(next, selected)=>!exportInFlight.current && !creating && !busy && await drainSaves() && await onSelected(next, selected)} />;
    const overview = !!cur && !inDetail;
    const shell = cur
        ? `aji-exterior ${inDetail ? (attOpen ? 'aji-inner aji-attachments' : 'aji-inner') : (overview ? 'aji-order aji-order-overview' : 'aji-order')}`
        : adding ? 'aji-exterior aji-setup' : 'xl-compact-home aji-home-return';
    return <div className={`xl-app ${shell}`}>
        {!cur && !adding && !inDetail && <Appearance />}
        {inDetail && cur ? <>
            <header className="xl-hero aji-mast">
                <img className="xl-logo" src={ajiLogo} alt="AJi" />
                <div className="aji-mast-title">
                    <span className="aji-eyebrow">{`أمر العمل ${cur.number}`}</span>
                    <h1 ref={titleRef} tabIndex={-1}>{attOpen ? 'المرفقات' : open !== null ? sheets[open].name : ''}</h1>
                </div>
                {attOpen && <div className="aji-att-actions"><button type="button" className="xl-pill aji-original-home" disabled={!!busy} onClick={() => selectOrder('')}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z" /></svg>الرئيسية</button><AccountMenu name={engineerName} controls={picker(true)} /></div>}
            </header>
            {!attOpen && <AccountMenu name={engineerName} controls={picker(true)} />}
            <div className={`aji-live-account-line${attOpen ? ' aji-attachment-back' : ''}`}>
                <button type="button" className={`xl-pill${attOpen ? '' : ' aji-original-home'}`} disabled={!!busy} onClick={() => attOpen ? closeDetail() : selectOrder('')}>
                    {attOpen
                        ? <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                        : <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z" /></svg>}
                    {attOpen ? 'رجوع' : 'الرئيسية'}
                </button>
            </div>
        </> : overview && cur ? <OrderHead order={cur} titleRef={titleRef} navigation={<TopNav onHome={()=>selectOrder('')} disabled={!!busy} account={<AccountMenu name={engineerName} controls={picker(true)} />} />} /> : !adding ? <header className="xl-hero">
            <span className="xl-brand"><span className="xl-kicker">إقفالات الموقع</span></span>
            <img className="xl-logo" src={ajiLogo} alt="AJi" />
            <h1 ref={titleRef} tabIndex={-1}>نماذج أوامر العمل</h1>
            <p>اختر الإدارة للبدء.</p>
            <CopyrightNotice />
        </header> : <header className="xl-hero aji-mast">
            <img className="xl-logo" src={ajiLogo} alt="AJi" />
            <div className="aji-mast-title">
                <span className="aji-eyebrow">إقفالات الموقع</span>
                <h1 ref={titleRef} tabIndex={-1}>أمر عمل جديد</h1>
                <p>أدخل بيانات أمر العمل</p>
            </div>
        </header>}
        {!cur && !inDetail && !adding && <div className="xl-user xl-user-home"><div className="xl-account-engineer">
            <EngineerName client={sb} name={engineerName} onSaved={setEngineerName} accountControl={picker()} /></div>
            <div className="xl-account-actions"><ChangePassword client={sb} disabled={!!busy || creating} /><button type="button" className="xl-pill ghost xl-logout" onClick={async () => {
                if (exportInFlight.current || creating || busy || !(await drainSaves())) return;
                const result = await sb.auth.signOut({scope:'local'});
                if (!result.error) forgetSlot(slot);
            }}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M13 5H5v14h8m3-11 4 4-4 4m4-4H9"/></svg>خروج</button></div></div>}

        {open === null && !attOpen && <>
            {!cur && !adding && <RegionGate value={region} onChange={changeRegion} disabled={creating || !!busy} />}
            {<section className={overview ? 'xl-home-work aji-order-navigation' : 'xl-home-work'}><div className="xl-box2">
                <div className="xl-sel xl-order-select">
                    <select aria-label="رقم أمر العمل" disabled={creating || !activeCatalog} value={curId} onChange={e => selectOrder(e.target.value)}>
                        <option value="">اختر رقم أمر العمل</option>
                        {regionOrders.map(t => <option key={t.id} value={t.id}>{`\u2066${displayOrderNumber(t.number, t.forms.details?.kind)}\u2069${t.aji_copy_kind === 'administration' ? ' · نسخة الإدارة' : ''}`}</option>)}
                    </select>
                </div>
                {!cur && <button type="button" className="xl-add" disabled={creating || !activeCatalog} onClick={() => { setEditingDetails(false); setAdding(a => !a); setNote(''); }}>{adding ? 'إلغاء' : <><Ico d="M12 5v14m-7-7h14" />أمر عمل جديد</>}</button>}
            </div></section>}
            {!cur && !adding && !!region && <AdminPanel key={region} region={region} client={sb} uid={uid} online={online} validated={true} sessionKey={slot+':'+uid} onCopied={onCopied} />}
            {libraryOpen && <Library orders={regionOrders} userId={uid} currentId={curId} onClose={closeLibrary} onSelect={id => { selectOrder(id); closeLibrary(); }} />}
            {adding && <AccountMenu name={engineerName} controls={picker()} />}
            {adding && <OrderDetails key="new" number="" value={{}} busy={creating} editing={false} onSave={addOrder} />}
            {!cur && activeCatalog && !adding && !editingDetails && <div ref={libraryTrigger as any}><DashboardLibrary orders={regionOrders} onBrowse={() => setLibraryOpen(true)} /></div>}
            {adminCopy && <div className="xl-warn" role="status"><strong>نسخة الإدارة</strong><p>{source ? <>مرجع الأصل: <bdi>{source.number}</bdi></> : copyUnavailable ? 'تعذّر تحميل مرجع الأصل.' : 'جارٍ التحقق من مرجع الأصل…'}</p></div>}
            {cur && !adminCopy && !adding && !editingDetails && !edit && <section className="aji-state-card" aria-label="حالة أمر العمل"><label>حالة الأمر
                <select aria-label="حالة الأمر" className="aji-state-select" disabled={!!busy} value={workStateOf(cur.forms.workState)} onChange={e => {
                    const next = e.currentTarget.value; if (isWorkState(next)) update(cur.id, o => ({ ...o, forms: { ...o.forms, workState: next } }));
                }}>{Object.entries(workStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            </label></section>}
            {cur && canEdit && !adding && <section className="wo-actions aji-order-actions" aria-label="إدارة أمر العمل">
                <div className="aji-order-action-row">
                    <button type="button" className="xl-pill" onClick={() => setEditingDetails(x => !x)}>{editingDetails ? 'إلغاء تعديل البيانات' : 'تعديل البيانات'}</button>
                    <button type="button" className="xl-pill" disabled={editingDetails} aria-pressed={edit && !editingDetails} onClick={() => { setEdit(e => !e); setEditingDetails(false); }}>{edit && !editingDetails ? '✓ تم' : 'تعديل النماذج'}</button>
                    {!adminCopy && <button type="button" className="xl-pill" disabled={editingDetails} aria-expanded={confirmDel} onClick={() => setConfirmDel(true)}>حذف</button>}
                </div>
                {confirmDel && !adminCopy && <div className="aji-delete-confirm" role="group" aria-label="تأكيد حذف أمر العمل">
                    <span>حذف أمر العمل بكل بياناته ومرفقاته؟</span>
                    <button type="button" className="xl-pill danger" onClick={delOrder}>تأكيد الحذف</button>
                    <button type="button" className="xl-pill" onClick={() => setConfirmDel(false)}>رجوع</button>
                </div>}
            </section>}
            {cur && canEdit && !adding && editingDetails && <OrderDetails key={cur.id} number={cur.number} value={cur.forms.details || {}} busy={!!busy} editing admin={source?{source:originalContractor(source),saved:cur.forms.administrationApproval,valid:!!approval}:undefined} onSave={async (number, details, mark?: ConsultantMark | null) => {
                if (!adminCopy) {
                    update(cur.id, o => ({ ...o, number, forms: { ...o.forms, details } })); setEditingDetails(false); return;
                }
                if (!source || !online || busy) return;
                setBusy('جارٍ حفظ التعديلات…');
                try {
                    const snapshot = {...cur,number,forms:{...cur.forms,details,...(mark===null?{administrationApproval:undefined}:{})}};
                    if (mark) snapshot.forms.administrationApproval = {...mark,action:'apply-signature-v1',revision:await approvalRevision(snapshot,mark)};
                    if (exportFence.current.signal.aborted || !(await validateSelectedSession(sb,session))) return;
                    update(cur.id,()=>snapshot); setEditingDetails(false);
                } catch { setNote('تعذّر حفظ التوقيع. حاول مرة أخرى.'); }
                finally { setBusy(''); }
            }} />}


            {!cur && activeCatalog && !adding && <section className="xl-emptyc aji-home-order-guide">
                <div className="xl-bubble"><Ico d={folder} /></div>
                <b>{regionOrders.length ? 'اختر أمر عمل' : 'لا توجد أوامر عمل بعد'}</b>
                <span>{regionOrders.length ? 'اختر أمر عمل من القائمة لعرض نماذجه.' : 'اضغط على «أمر عمل جديد»، وأدخل رقمه، ثم اختر النماذج المطلوبة.'}</span>
            </section>}

            {cur && !adding && !editingDetails && <>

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

                {!edit && <div className="xl-bar aji-forms-heading-row"><h2 className="aji-form-heading">نماذج أمر العمل</h2></div>}
                {!edit && <div className="aji-form-list-layout"><div className="xl-cards">
                    {cur.forms.list.length === 0 && <div className="xl-emptyc"><div className="xl-bubble"><Ico d={doc} /></div><b>لم تُضف نماذج بعد</b><span>اضغط على «تعديل النماذج» وأضف النماذج المطلوبة.</span></div>}
                    {cur.forms.list.map((i, n) => <button type="button" key={i} className="xl-form" id={`order-form-${i}`} onClick={e => { backTo.current = { id: e.currentTarget.id, top: window.scrollY }; setOpen(i); }}>
                        <span className="xl-fi"><Ico d={doc} /></span>
                        <span className="xl-ft"><b>{sheets[i].name}</b><small>نموذج {n + 1}</small></span>
                    </button>)}
                    <OverviewAttachments loaded={!!curId} failed={attachmentError} files={files} onAttach={() => setAttOpen(true)} />
                </div></div>}
                {!edit && <OrderRecord order={cur} />}
                {canEdit && !edit && <Workflow
                    saveText={status === '…' || status === 'جارٍ الحفظ…' ? 'جارٍ الحفظ…' : (latest.current[cur.id] || saving.current[cur.id]) ? 'إعادة الحفظ' : status === 'تم الحفظ ✓' ? 'تم الحفظ' : 'حفظ'}
                    onSave={async ()=>{
                        const pending = latest.current[cur.id] || saving.current[cur.id];
                        if (pending) await flush(cur.id); else setStatus('لا توجد تعديلات بانتظار الحفظ');
                    }}
                    onAttach={()=>setAttOpen(true)}
                    onExport={()=>void exportAll()}
                    canExport={cur.forms.list.length > 0}
                    busy={busy}
                    files={files.length}
                    attachmentRow
                />}
            </>}
        </>}

        {open === null && attOpen && cur && <section className="xl-atts">
            <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={onPick} />
            <button type="button" className="xl-go wide" disabled={!!busy || adminCopy || !online} onClick={() => fileRef.current?.click()}>{busy || <><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l8.5-8.5a3.5 3.5 0 0 1 5 5L10.5 19a2 2 0 0 1-3-3l8-8" /></svg> إرفاق صور أو ملفات</>}</button>
            <h3>المرفقات ({files.length})</h3>
            {attachmentError && <p role="alert">تعذّر تحميل قائمة المرفقات. <button type="button" className="xl-pill" onClick={()=>void loadFiles()}>إعادة المحاولة</button></p>}
            {!attachmentError && files.length === 0 && <p>لا توجد مرفقات بعد. تُضاف المرفقات إلى نهاية ملف PDF بعد النماذج.</p>}
            {files.map(a => <figure key={a.path}>
                {a.img && a.url ? <img src={a.url} alt={a.name} /> : <div className="xl-file">{a.img ? 'صورة' : 'PDF'} · {a.name}</div>}
                <figcaption><span>{a.name}</span><button type="button" disabled={!!busy || adminCopy || !online} onClick={() => delFile(a)}>حذف</button></figcaption>
            </figure>)}
        </section>}

        {open !== null && cur && <>
            {adminCopy && <div className="xl-panel aji-copy-reference"><strong>{showOriginal?'النموذج الأصلي للرجوع إليه فقط':'نسخة الإدارة'}</strong>
                {copyUnavailable ? <p role="alert">تعذّر تحميل مرجع التوقيع الأصلي. التوقيعات مخفية في هذه النسخة.</p> : !source && <p role="status">جارٍ تحميل مرجع النموذج…</p>}
                {!showOriginal && plan?.changed.has(open) && <p role="status">عُدّل النموذج. يبقى توقيع المقاول المرتبط بخانته كما في الأصل، ويحتاج النموذج إلى توقيع الاستشاري الجديد.</p>}
                {plan?.originalIndexes.has(open) && <button type="button" className="xl-pill" onClick={()=>setShowOriginal(flag=>!flag)}>{showOriginal?'العودة إلى نسخة الإدارة':'عرض النموذج الأصلي'}</button>}
            </div>}
            {showOriginal && plan && plan.originalIndexes.has(open) ? <SheetView key={'original:'+open} si={plan.originalIndexes.get(open)!} readOnly onBack={closeDetail} all={plan.original.all} setEdits={()=>{}} items={plan.source.forms.over?.[plan.originalIndexes.get(open)!] ?? []} signatures={plan.original.signatures[plan.originalIndexes.get(open)!]} sheets={plan.sourceSheets} referenceEdits={plan.original.referenceEdits[plan.originalIndexes.get(open)!]} />
            : <SheetView key={open} si={open} readOnly={!canEdit} readOnlySignatures={adminCopy} onBack={closeDetail} all={projected?.localEdits[open] ?? all} setEdits={setEdits(open)} items={over[open] || []} setItems={setItemsFor(open)} signatures={signatures[open]} setAutoSignature={adminCopy?undefined:setAutoSignFor(open)} sheets={sheets} referenceEdits={referenceEdits[open]} targets={Object.fromEntries(Object.entries(linked[open]).map(([key, field]) => [key, fields[field!]]))} />}
        </>}

        {exportReview && <ExportReview missing={exportReview} onClose={() => setExportReview(null)} onConfirm={() => { setExportReview(null); void exportAll(true); }} />}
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
function AccountApp() {
    const [slot, setSlot] = useState(initialSlot);
    const [session, setSession] = useState<Session | null | undefined>(undefined);
    const sb = clientForSlot(slot);
    useEffect(() => {
        let alive=true, sequence=0;
        const accept = (s: Session | null) => {
            const index=++sequence;
            if (!s) { if(alive) setSession(null); return; }
            // Auth notifications run under the SDK lock. Validate outside that callback.
            setTimeout(() => { void validateSelectedSession(sb,s).then(verified=>{
                if (alive && sequence===index) {
                    if (verified) rememberSlot(slot,s);
                    setSession(verified ? s : null);
                }
            }).catch(()=>{ if (alive && sequence===index) setSession(null); }); },0);
        };
        const { data } = sb.auth.onAuthStateChange((_e, s) => accept(s));
        return () => { alive = false; data.subscription.unsubscribe(); };
    }, [sb, slot]);
    const onSelected = async (next: string, validated: Session) => {
        if (next === slot) return false;
        activateSlot(next); setSession(validated); setSlot(next); return true;
    };
    const body = session === undefined
        ? <div className="xl-app"><p className="xl-saved">…</p></div>
        : session ? <div className="xl-card"><Main key={slot + ':' + session.user.id} session={session} sb={sb} slot={slot} onSelected={onSelected} /></div> : <div className="xl-card"><Auth sb={sb} slot={slot} onSelected={onSelected} /></div>;
    return <><AjiStartup />{body}</>;
}

export function App() {
    const [recovery] = useState(recoveryRequested);
    return recovery ? <div className="xl-card"><RecoveryPage /></div> : <AccountApp />;
}
