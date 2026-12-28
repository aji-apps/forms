// Home and order-summary UI, ported from the live page.
// Source of truth: the built page at https://aji-apps.github.io/forms/ (functions
// jUI, jIcon, jF, jFormattedDate, jRecKey/jRecent/jRecord/jSort, jDashboard,
// jChooseOrder, jRecentOrders, jOrderFacts, jRate, jMeter, jOrderDisplayTitle,
// jOrderHead, jTopNav, jOverviewRing, jOverviewAttachments, jOrderRecord).
import React from 'react';

export const jUI = {
    user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
    check: 'm5 12 4 4L19 6',
    down: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    clip: 'M8 13l6-6a2 2 0 0 1 3 3l-7 7a4 4 0 0 1-6-6l8-8a6 6 0 0 1 8 8l-8 8',
    clock: 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0zM12 6v6l4 2',
    right: 'm9 18 6-6-6-6',
    left: 'm15 18-6-6 6-6',
    chev: 'm6 9 6 6 6-6',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    home: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
    doc: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4',
};

export const Icon = ({ d }: { d: string }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
    </svg>
);

export const jF = new Intl.NumberFormat('ar-SA-u-nu-latn');
const jDate = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Riyadh' });
export const jFormattedDate = (x: string) => (Number.isFinite(Date.parse(x)) ? jDate.format(new Date(x)) : '');

const recKey = (uid: string) => `aji-forms:recent:v1:` + uid;
const jRecent = (uid: string): Record<string, number> => {
    try { const v = JSON.parse(localStorage.getItem(recKey(uid)) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
};
export function jRecord(uid: string, id: string) {
    if (!id) return;
    try {
        const v = jRecent(uid); v[id] = Date.now();
        localStorage.setItem(recKey(uid), JSON.stringify(Object.fromEntries(Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 50))));
    } catch { /* ignore */ }
}
export function jSort<T extends { id: string }>(orders: T[], uid: string) {
    const seen = jRecent(uid);
    return orders.slice().sort((a, b) => (seen[b.id] || 0) - (seen[a.id] || 0));
}

export const jOrderDisplayTitle = (order: { number: string; forms?: { details?: { kind?: string } | null } }) => {
    const kind = String(order.forms?.details?.kind ?? '').trim();
    return kind ? `${kind} - ${order.number}` : order.number;
};

export function jDashboard({ orders, onBrowse }: { orders: unknown[]; onBrowse: () => void }) {
    return <section className="aji-dashboard aji-home-library" aria-label="أوامر العمل">
        <button className="wo-library-trigger aji-dashboard-library" type="button" aria-haspopup="dialog" onClick={onBrowse}>
            <Icon d={jUI.folder} /> كل أوامر العمل
            <span className="wo-library-trigger-count" aria-hidden="true">{orders.length}</span>
        </button>
    </section>;
}

export function jChooseOrder({ hasOrders }: { hasOrders: boolean }) {
    return <section className="xl-emptyc aji-home-order-guide">
        <div className="xl-bubble"><Icon d={jUI.folder} /></div>
        <b>{hasOrders ? 'اختر أمر عمل' : 'لا توجد أوامر عمل بعد'}</b>
        <span>{hasOrders ? 'اختر أمر عمل من القائمة لعرض نماذجه.' : 'اضغط على «أمر عمل جديد»، وأدخل رقمه، ثم اختر النماذج المطلوبة.'}</span>
    </section>;
}

type HomeOrder = { id: string; number: string; updated_at: string; forms: { list: number[]; details?: { location?: string; contractor?: string } | null } };

export function jRecentOrders({ orders, userId, onSelect, onBrowse }: { orders: HomeOrder[]; userId: string; onSelect: (id: string) => void; onBrowse: () => void }) {
    return <section className="aji-recent" aria-labelledby="aji-recent-heading">
        <div className="aji-sectionhead">
            <div><span className="aji-eyebrow">مساحة العمل</span><h2 id="aji-recent-heading">أوامر العمل الأخيرة</h2></div>
            <button className="aji-browse" type="button" onClick={onBrowse}>عرض الكل<Icon d={jUI.left} /></button>
        </div>
        <ul className="aji-recent-list">
            {jSort(orders, userId).slice(0, 4).map(o => <li key={o.id}>
                <button className="aji-recent-row" type="button" onClick={() => onSelect(o.id)}>
                    <span className="aji-row-icon"><Icon d={jUI.doc} /></span>
                    <span className="aji-row-body">
                        <strong>أمر <bdi>{o.number}</bdi></strong>
                        <small>{[o.forms.details?.location, o.forms.details?.contractor].filter(Boolean).join(' · ') || 'بيانات الموقع غير محددة'}</small>
                    </span>
                    <span className="aji-row-end">
                        <small>{jFormattedDate(o.updated_at)}</small>
                        <span>{jF.format(o.forms.list.length)} نموذج</span>
                    </span>
                    <span className="aji-row-chevron"><Icon d={jUI.left} /></span>
                </button>
            </li>)}
        </ul>
    </section>;
}

const OverviewRing = (props: { value: number | null; icon?: string | null }) => jOverviewRing(props);
const Meter = (props: { filled: number; total: number }) => jMeter(props);

export const jRate = (filled: number, total: number) => (filled === total ? 100 : Math.min(99, Math.round(filled * 100 / total)));

export function jMeter({ filled, total }: { filled: number; total: number }) {
    if (!total) return null;
    return <progress className="aji-meter" value={filled} max={total} aria-label={`الخانات المعبأة: ${jRate(filled, total)}٪`} />;
}

export function jOrderFacts({ facts, order }: { facts?: { filled: number; total: number } | null; order: HomeOrder }) {
    const details = order.forms.details || {};
    return <section className="aji-order-summary" aria-label="ملخص أمر العمل">
        <div className="aji-order-meta">
            <span className="aji-eyebrow">ملخص أمر العمل</span>
            <strong>{details.location || 'الموقع غير محدد'}</strong>
            <span className="aji-muted">{details.contractor || 'المقاول غير محدد'}</span>
        </div>
        {facts && facts.total > 0 ? <div className="aji-order-progress">
            <div><span>الخانات المعبأة</span><bdi>{jF.format(jRate(facts.filled, facts.total))}٪</bdi></div>
            <Meter filled={facts.filled} total={facts.total} />
            <small>{facts.total === facts.filled ? 'لا توجد خانات إدخال فارغة' : `${jF.format(facts.total - facts.filled)} خانة إدخال فارغة للمراجعة قبل التصدير`}</small>
        </div> : null}
    </section>;
}

export function jOrderHead({ order, titleRef, navigation }: { order: HomeOrder; titleRef?: React.Ref<HTMLHeadingElement>; navigation?: React.ReactNode }) {
    const d = order.forms.details || {};
    return <header className="xl-hero aji-mast aji-overview-head">
        <h1 tabIndex={-1} ref={titleRef}>أمر العمل <bdi dir="ltr" className="aji-order-display-title">{jOrderDisplayTitle(order)}</bdi></h1>
        <p>{[d.location, (d as { startDate?: string }).startDate ? `بدأ ${(d as { startDate?: string }).startDate}` : ''].filter(Boolean).join(' · ') || 'بيانات الموقع غير محددة'}</p>
        {navigation}
    </header>;
}

export function jTopNav({ onHome, disabled, account }: { onHome: () => void; disabled?: boolean; account?: React.ReactNode }) {
    return <nav className="aji-top-nav" aria-label="التنقل والحساب">
        <button type="button" className="aji-home-link" disabled={disabled} onClick={onHome}><Icon d={jUI.home} />الرئيسية</button>
        {account}
    </nav>;
}

export function jOverviewRing({ value, icon }: { value: number | null; icon?: string | null }) {
    return <span className={`aji-overview-ring${value == null ? ' is-neutral' : ''}`} style={{ ['--aji-ring-percent' as string]: `${value ?? 0}%` }}>
        <bdi>{icon ? <Icon d={icon} /> : value == null ? '‹' : `${jF.format(value)}٪`}</bdi>
    </span>;
}

export function jOverviewAttachments({ loaded, failed, files, onAttach }: { loaded: boolean; failed: boolean; files: { img: boolean }[]; onAttach: () => void }) {
    const photos = files.filter(x => x.img).length, docs = files.length - photos;
    const subtitle = failed ? 'تعذّر تحميل المرفقات' : !loaded ? 'جارٍ تحميل المرفقات…' : files.length ? `${jF.format(photos)} صور · ${jF.format(docs)} ملفات` : 'لا توجد مرفقات بعد';
    return <button type="button" className="xl-form att aji-overview-att" id="order-attachments" onClick={onAttach}>
        <span className="xl-fi"><Icon d={jUI.clip} /></span>
        <span className="xl-ft"><b>المرفقات</b><small>{subtitle}</small></span>
        <OverviewRing icon={files.length ? jUI.check : null} value={files.length ? 100 : null} />
    </button>;
}

const jOrderDate = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' });
export function jOrderRecord({ order, archive, stamp }: { order: { updated_at: string }; archive?: string | null; stamp?: number | null }) {
    const updated = stamp || order.updated_at;
    if (!Number.isFinite(Date.parse(updated)) && !archive) return null;
    return <section className="aji-order-record" aria-label="سجل الأمر">
        <h2>سجل الأمر</h2>
        {Number.isFinite(Date.parse(updated)) && <p>آخر تحديث مسجّل: <time dateTime={new Date(updated).toISOString()}>{jOrderDate.format(new Date(updated))}</time></p>}
        {archive && <p>{archive}</p>}
    </section>;
}

export const jStates = Object.freeze({ new: 'جديد', in_progress: 'قيد التنفيذ', executed: 'منفذ' } as const);
export type WorkState = keyof typeof jStates;

export function jWorkState(order: { forms?: { workState?: string } | null }): WorkState {
    const s = order?.forms?.workState;
    if (s && Object.hasOwn(jStates, s)) return s as WorkState;
    return s === 'complete' || s === 'delivered' ? 'executed' : 'new';
}
export const jLibraryState = (order: { aji_copy_kind?: string | null; forms?: { workState?: string } | null }) =>
    order.aji_copy_kind === 'administration' ? 'admin' : jWorkState(order);
export const jStateChip = (order: { aji_copy_kind?: string | null; forms?: { workState?: string } | null }) => {
    const s = jLibraryState(order);
    return <span className="aji-state-chip" data-state={s}>{s === 'admin' ? 'نسخة الإدارة' : jStates[s as WorkState]}</span>;
};
export const jStateOptions = () => Object.entries(jStates).map(([value, label]) => <option key={value} value={value}>{label}</option>);

export function jFormReadout({ fact, position }: { fact?: { filled: number; total: number; marks: number } | null; position: number }) {
    return <>
        <small>نموذج {jF.format(position)}</small>
        {fact && fact.total > 0 && <span className="aji-form-progress"><Meter filled={fact.filled} total={fact.total} /><bdi>{`${jF.format(jRate(fact.filled, fact.total))}٪`}</bdi></span>}
        {fact && <small className="aji-sign-note">{fact.marks ? 'توقيع مضاف' : 'لا يظهر توقيع'}</small>}
    </>;
}

export function jWorkflow({ saveText, onSave, onAttach, onExport, canExport, busy, files, attachmentRow }: {
    saveText: React.ReactNode; onSave: () => void; onAttach: () => void; onExport: () => void;
    canExport: boolean; busy?: React.ReactNode; files: number; attachmentRow?: boolean;
}) {
    return <section className="aji-workflow" aria-label="إجراءات أمر العمل">
        <button className="aji-secondary j-save" type="button" onClick={onSave} disabled={!!busy}>
            <Icon d={jUI.check} /><span className="aji-save-label">{saveText}</span>
        </button>
        {!attachmentRow && <button className="aji-secondary" id="order-attachments-shortcut" type="button" onClick={onAttach}>
            <Icon d={jUI.clip} />المرفقات{files > 0 ? <bdi className="aji-file-count">{jF.format(files)}</bdi> : null}
        </button>}
        <button className="aji-primary" title="تصدير النماذج والمرفقات بصيغة PDF" type="button" disabled={!canExport || !!busy} onClick={onExport}>
            <Icon d={jUI.down} />{busy || 'تصدير PDF'}
        </button>
    </section>;
}

const normalize = (v: string) => v.normalize('NFKC')
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776))
    .toLowerCase().replace(/\s+/g, ' ').trim();

export function jLibrary({ orders, userId, currentId, onSelect, onClose }: {
    orders: HomeOrder[]; userId: string; currentId: string; onSelect: (id: string) => void; onClose: () => void;
}) {
    const dialog = React.useRef<HTMLDialogElement>(null), search = React.useRef<HTMLInputElement>(null);
    const title = React.useId();
    const [q, Q] = React.useState(''), [state, setState] = React.useState('all');
    React.useEffect(() => { dialog.current?.showModal(); search.current?.focus(); }, []);
    const tokens = normalize(q).split(' ').filter(Boolean);
    const start = (o: HomeOrder & { forms: { details?: { startDate?: string } | null } }) =>
        typeof o.forms.details?.startDate === 'string' ? jFormattedDate(o.forms.details.startDate) : '';
    const list = jSort(orders, userId).filter(o => {
        const d = (o.forms.details || {}) as { contractor?: string; location?: string };
        const candidate = [o.number, d.contractor, d.location].filter(Boolean).map(x => normalize(String(x)));
        return (state === 'all' || jLibraryState(o) === state) && tokens.every(t => candidate.some(x => x.includes(t)));
    });
    const label = (name: string, child: React.ReactNode) => <label className="xl-sel"><span>{name}</span>{child}</label>;
    return <dialog ref={dialog} className="wo-library aji-library" dir="rtl" aria-labelledby={title}
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        onCancel={e => { e.preventDefault(); onClose(); }}>
        <div className="wo-library-panel">
            <header className="wo-library-header">
                <div className="wo-library-title"><Icon d={jUI.folder} /><h2 id={title}>كل أوامر العمل</h2></div>
                <button className="wo-library-close" type="button" aria-label="إغلاق أوامر العمل" onClick={onClose}>×</button>
            </header>
            <div className="wo-library-filter">
                {label('ابحث في أوامر العمل', <input ref={search} type="search" autoComplete="off" value={q} dir="auto" className="xl-name" placeholder="رقم أو موقع أو مقاول" onChange={e => Q(e.target.value)} />)}
                {label('الحالة', <select className="aji-state-select" aria-label="الحالة" value={state} onChange={e => setState(e.target.value)}>
                    <option value="all">كل الحالات</option>
                    {jStateOptions()}
                    {orders.some(o => jLibraryState(o) === 'admin') ? <option value="admin">نسخ الإدارة</option> : null}
                </select>)}
                <span className="wo-library-count" role="status">{`${jF.format(list.length)} من ${jF.format(orders.length)} أمر عمل`}</span>
            </div>
            <div className="wo-library-list">
                {list.length ? <ul>{list.map(o => <li key={o.id}>
                    <button type="button" className="wo-library-order" aria-current={o.id === currentId ? 'true' : undefined} onClick={() => onSelect(o.id)}>
                        <span><bdi dir="ltr">{jOrderDisplayTitle(o)}</bdi><small>{[(o.forms.details as { location?: string } | null)?.location, (o.forms.details as { contractor?: string } | null)?.contractor].filter(Boolean).join(' · ')}</small></span>
                        <span>{jStateChip(o)}<small>{start(o)}</small></span>
                        <Icon d={jUI.left} />
                    </button>
                </li>)}</ul> : <p>لا توجد أوامر عمل مطابقة.</p>}
            </div>
        </div>
    </dialog>;
}

export function jAccount({ name, controls }: { name?: string; controls?: React.ReactNode }) {
    return <details className="aji-account-menu">
        <summary aria-label="الحساب">الحساب</summary>
        <div className="aji-account-drawer">
            <b>{name || 'الحساب'}</b>
            {controls}
        </div>
    </details>;
}
