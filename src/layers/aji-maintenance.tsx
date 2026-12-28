// Maintenance layer, ported from the live page: the full-screen pause screen, the
// admin rescue sign-in, and the pause/resume controls inside the admin panel.
// The status comes from the app's own RPC (aji_maintenance_status) and is changed
// through aji_admin_set_maintenance with a version guard.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { PROJECT_URL, PUBLISHABLE_KEY } from '../supabase';

const statusName = 'aji_maintenance_status';
const changeName = 'aji_admin_set_maintenance';
const adminTokenKey = 'sb-lmmbnnwjzhwlvosodijb-auth-token';

export type MaintenanceState = { active: boolean; version: number; admin: boolean };
let state: MaintenanceState | null = null;
let readSequence = 0;
let accepted = 0;
let mountApp: (() => void) | null = null;
const listeners = new Set<(s: MaintenanceState | null) => void>();

const valid = (s: unknown): s is MaintenanceState => {
    const v = s as MaintenanceState | null;
    return !!v && typeof v.active === 'boolean' && Number.isSafeInteger(v.version) && v.version >= 0;
};

export function publish(next: MaintenanceState) {
    if (!valid(next) || (state && next.version < state.version)) return false;
    state = Object.freeze({ active: next.active, version: next.version, admin: next.admin === true });
    if (!next.active && mountApp) { const mount = mountApp; mountApp = null; mount(); }
    for (const fn of listeners) fn(state);
    return true;
}

export async function readStatus(): Promise<MaintenanceState | null> {
    const serial = ++readSequence;
    try {
        const { data, error } = await sb.rpc(statusName).abortSignal(AbortSignal.timeout(6500));
        if (error) throw Error('Status not available');
        if (!valid(data)) throw Error('Unexpected state');
        if (serial >= accepted) { accepted = serial; publish(data); }
        return state;
    } catch {
        if (serial >= accepted) for (const fn of listeners) fn(state);
        return null;
    }
}

export function useStatus() {
    const [value, setValue] = useState<MaintenanceState | null>(state);
    useEffect(() => { listeners.add(setValue); setValue(state); return () => { listeners.delete(setValue); }; }, []);
    return value;
}

// The app's own client is imported lazily to avoid a cycle with accountSlots.
import { sb } from '../accountSlots';

export function AmControls({ client = sb, rescue = false }: { client?: typeof sb; rescue?: boolean }) {
    const status = useStatus();
    const [pending, confirm] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const working = useRef(false);
    if (!rescue && (!status || status.admin !== true)) return null;
    async function apply() {
        if (working.current || pending === null || !status || status.active === pending) return;
        working.current = true; setBusy(true); setError('');
        const prev = status, action = pending;
        try {
            const { data, error } = await client.rpc(changeName, { requested_active: action, expected_version: prev.version, request_ref: crypto.randomUUID() });
            if (error || !valid(data) || data.active !== action || data.version <= prev.version) throw Error('Mutation unconfirmed');
            publish(data); confirm(null);
        } catch {
            const observed = await readStatus();
            confirm(null);
            setError(observed?.active === action ? 'الحالة المطلوبة ظاهرة الآن.' : 'لم نتأكد من تغيير الوضع. تحقّق من الحالة قبل المحاولة مرة أخرى.');
        } finally { working.current = false; setBusy(false); }
    }
    return <section className="am-controls" aria-label="صيانة البرنامج">
        <div className="am-controls-heading">
            <h3>صيانة البرنامج</h3>
            <span className="am-pill" data-active={status?.active === true ? 'true' : 'false'} role="status">{status ? (status.active ? 'الصيانة مفعّلة' : 'البرنامج يعمل') : 'جارٍ التحقق من الحالة…'}</span>
        </div>
        <p>ينطبق على البرنامج كله، وليس على الإدارة المختارة فقط.</p>
        {pending === null ? <div className="am-actions">
            <button type="button" className="am-stop" disabled={!status || status.active || busy || rescue} onClick={() => { setError(''); confirm(true); }}>تفعيل وضع الصيانة</button>
            <button type="button" className="am-start" disabled={!status || !status.active || busy} onClick={() => { setError(''); confirm(false); }}>إعادة تشغيل البرنامج</button>
        </div> : <div className="am-confirm">
            <p>{pending ? 'سيتوقف التسجيل والعمل على الأوامر. الحسابات وأوامر العمل المحفوظة تبقى كما هي، لكن التعديلات أو المرفقات التي لم يكتمل حفظها قد لا تصل. تأكّد أولًا أن المستخدمين أنهوا الحفظ.' : 'سيعود التطبيق للعمل للمستخدمين الحاليين، ويعود التسجيل حسب الإعدادات المعتادة.'}</p>
            <div className="am-actions">
                <button type="button" className={pending ? 'am-stop' : 'am-start'} disabled={busy} onClick={() => void apply()}>{busy ? 'جارٍ التنفيذ…' : pending ? 'تأكيد تفعيل الصيانة' : 'تأكيد إعادة التشغيل'}</button>
                <button type="button" className="am-plain" disabled={busy} onClick={() => confirm(null)}>إلغاء</button>
            </div>
        </div>}
        {error && <p className="am-error" role="alert">{error}</p>}
    </section>;
}

export function AmRescue() {
    const [client] = useState(() => createClient(PROJECT_URL, PUBLISHABLE_KEY, {
        auth: { storageKey: adminTokenKey + '-maintenance-admin-memory', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }));
    const [opened, setOpened] = useState(false);
    const [stage, setStage] = useState<'start' | 'mfa' | 'ready'>('start');
    const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState(''), [factor, setFactor] = useState(''), [issue, setIssue] = useState(''), [busy, setBusy] = useState(false);
    const lock = useRef(false);
    async function step(e: React.FormEvent) {
        e.preventDefault();
        if (lock.current) return;
        lock.current = true; setBusy(true); setIssue('');
        try {
            if (stage === 'start') {
                const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
                setPassword('');
                if (error) throw Error('Unavailable');
            } else if (stage === 'mfa') {
                const { error } = await client.auth.mfa.challengeAndVerify({ factorId: factor, code });
                setCode('');
                if (error) throw Error('Unavailable');
            }
            const gate = await client.rpc('aji_admin_status');
            if (!gate.error && gate.data?.state === 'ready') { setStage('ready'); return; }
            if (!gate.error && gate.data?.state === 'verify' && typeof gate.data.factorId === 'string' && stage === 'start') { setFactor(gate.data.factorId); setStage('mfa'); return; }
            throw Error('Not authorized');
        } catch { setIssue(stage === 'mfa' ? 'تعذّر التحقق من الرمز. جرّب الرمز الحالي.' : 'تعذّر التحقق من حساب الإدارة.'); }
        finally { lock.current = false; setBusy(false); }
    }
    if (!opened) return <button type="button" className="am-plain am-admin-entry" onClick={() => setOpened(true)}>دخول الإدارة</button>;
    if (stage === 'ready') return <AmControls client={client} rescue />;
    return <form className="am-rescue-form" onSubmit={e => void step(e)}>
        <h2>{stage === 'start' ? 'دخول الإدارة' : 'التحقق بخطوتين'}</h2>
        {stage === 'start' ? <>
            <label>البريد الإلكتروني<input type="email" dir="ltr" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></label>
            <label>كلمة المرور<input type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
        </> : <label>رمز تطبيق المصادقة<input type="text" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} minLength={6} value={code} onChange={e => setCode(e.target.value.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\D/g, '').slice(0, 6))} disabled={busy} /></label>}
        {issue && <p role="alert" className="am-error">{issue}</p>}
        <button type="submit" className="am-start" disabled={busy}>{busy ? 'جارٍ التحقق…' : stage === 'start' ? 'متابعة' : 'تحقق'}</button>
    </form>;
}

export function AmDisplay() {
    const status = useStatus();
    const modal = useRef<HTMLDialogElement>(null);
    const blocked = !status || status.active;
    useLayoutEffect(() => {
        const node = modal.current;
        if (blocked && node && !node.open) node.showModal();
        if (!blocked && node?.open) node.close();
        const app = document.getElementById('root');
        if (app) app.inert = blocked;
    }, [blocked]);
    return <dialog ref={modal} className="am-full" aria-labelledby="am-heading" onCancel={e => e.preventDefault()}>
        <main className="am-card">
            <header><img src="./aji-180.png" alt="AJi" width={44} height={44} /><span>نماذج أوامر العمل</span></header>
            <section className="am-pagebody">
                <span className="am-pill" data-active="true">{status ? 'صيانة مؤقتة' : 'الحالة غير مؤكدة'}</span>
                <h1 id="am-heading">{status ? 'البرنامج تحت التحديث' : 'جارٍ التحقق من حالة البرنامج…'}</h1>
                <p>{status ? 'الخدمة متوقفة مؤقتًا. حساباتكم وأوامر العمل المحفوظة ستبقى كما هي.' : 'إذا طال الانتظار، تحقّق من اتصالك وحاول مرة أخرى.'}</p>
                {status && status.active ? <AmRescue /> : <button type="button" className="am-plain am-admin-entry" onClick={() => void readStatus()}>إعادة المحاولة</button>}
            </section>
        </main>
    </dialog>;
}

export function AmBoot(mount: () => void) {
    mountApp = mount;
    const display = document.createElement('div');
    display.id = 'aji-maintenance-layer';
    document.body.append(display);
    createRoot(display).render(<AmDisplay />);
    void readStatus();
    const refresh = () => { if (document.visibilityState === 'visible') void readStatus(); };
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    setInterval(refresh, 30000);
    setInterval(() => { if (document.querySelector('dialog.aji-admin-dialog[open]')) void readStatus(); }, 2500);
}
