import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import SHEETS from './sheets.json';
import { IMG, ajiLogo } from './imgs';
import { fields, signatureBox } from './orderFields';
import { regionalCatalogForSheet } from './regions';
import type { ReferenceEdits, SignatureAdjustment, Signatures } from './orderFields';

export { SHEETS };
export type Sheet = (typeof SHEETS)[number];
type Cell = any;

const overheadChecks: Record<string, number[][]> = {
    'فحص الأعمال الهوائية': [[4, 5], [8, 9], [12, 13], [16, 17]],
    'نموذج فحص تفصيلي الخطوط الهوائي': [[4, 5, 6], [7, 8, 9], [10, 11, 12]],
};
export function isOverheadQuantity(sh: Sheet, c: Cell) {
    const col = c.c + sh.c0, row = c.r + sh.r0;
    return sh.orig === 'صحيفة قياس للشبكة الهوائية' && c.i === 'x' && (col === 4 || col === 9) && row >= 5 && row <= 27;
}


// The approved measurement grid uses row 12 as the text reference (B12:V20).
// Resolve it at render time so orders that already use this form get the same
// display correction without changing their saved values or pinned template data.
export function cellStyleForSheet(sh: Sheet) {
    const measurement = (c: Cell) => c.i === 'x' && c.c + sh.c0 >= 2 && c.c + sh.c0 <= 22 && c.r + sh.r0 >= 12 && c.r + sh.r0 <= 20;
    const first = sh.orig === 'نموذج القياس المعتمد' && sh.cells.find(c => c.r + sh.r0 === 12 && measurement(c));
    const text = first && sh.styles[first.s];
    return (c: Cell) => {
        const st = sh.styles[c.s];
        if (!text || !measurement(c)) return st;
        const { fc, ff, fs, fb, fi, fu, ha, va } = text;
        return { ...st, fc, ff, fs, fb, fi, fu, ha, va };
    };
}

// Hide only the template's grey input shading, not static headings or green tick cells.
// Three choices in the meter-type row need visible empty checkbox marks.
const meterLabels: Record<string, string> = { '3,4': 'عداد إلكتروني', '4,4': 'عداد ذكي', '6,4': 'عداد محول تيار' };
export const meterCheckbox = (sheet: string, key: string) => sheet === 'نموذج تركيب عداد' ? meterLabels[key] : undefined;
export const hidesInputGrey = (input?: string | null, bg?: string | null) =>
    !!input && input !== 'k' && /^#(?:d9d9d9|bfbfbf)$/i.test(bg || '');
export type Edits = Record<string, string>;

const colName = (n: number) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - m) / 26); } return s; };
const colNum = (s: string) => s.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);

export function dmy(v: string) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? `${m[3]}/${m[2]}/${m[1]}` : v; }
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function makeEval(all: Edits[], sheets: Sheet[] = SHEETS, referenceEdits: ReferenceEdits = {}) {
    const byName: Record<string, number> = {};
    sheets.forEach((s, i) => { byName[s.orig] = i; });
    const index: Record<string, Cell>[] = sheets.map(s => {
        const m: Record<string, Cell> = {};
        s.cells.forEach((c: Cell) => { m[`${c.c + s.c0},${c.r + s.r0}`] = c; });
        return m;
    });
    const get = (si: number, col: number, row: number, depth = 0): string => {
        const key = `${col},${row}`;
        const c = index[si][key];
        if (!c) return '';
        if (c.i) { const e = all[si][key]; if (e !== undefined) return e; return c.v == null ? '' : String(c.v); }
        if (c.k === 'f') return evalF(si, String(c.v), depth + 1);
        return c.v == null ? '' : String(c.v);
    };
    const evalF = (si: number, f: string, depth: number): string => {
        if (depth > 12) return '';
        const ref = /^=(?:'([^']+)'!)?\$?([A-Z]+)\$?(\d+)(?::\$?[A-Z]+\$?\d+)?$/.exec(f);
        if (ref) {
            const sj = ref[1] !== undefined ? byName[ref[1]] : si;
            if (sj === undefined) return '';
            const col = colNum(ref[2]), row = parseInt(ref[3], 10);
            const override = ref[1] !== undefined ? referenceEdits[ref[1]]?.[`${col},${row}`] : undefined;
            const rv = override ?? get(sj, col, row, depth);
            if (rv === '' && !f.includes(':')) { const tc = index[sj][`${colNum(ref[2])},${parseInt(ref[3], 10)}`]; if (!tc || !tc.nf) return '0'; }
            return rv;
        }
        const text = /^=TEXT\((\$?[A-Z]+\$?\d+),/.exec(f);
        if (text) {
            const r2 = /\$?([A-Z]+)\$?(\d+)/.exec(text[1])!;
            const v = get(si, colNum(r2[1]), parseInt(r2[2], 10), depth);
            const t = v.trim();
            let y = 0, mo = 0, dd = 0, m1: RegExpExecArray | null;
            if ((m1 = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/.exec(t))) { y = +m1[1]; mo = +m1[2]; dd = +m1[3]; }
            else if ((m1 = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(t))) { dd = +m1[1]; mo = +m1[2]; y = +m1[3]; }
            else return '';
            const d = new Date(Date.UTC(y, mo - 1, dd));
            if (isNaN(d.getTime()) || d.getUTCMonth() !== mo - 1) return '';
            return ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getUTCDay()];
        }
        const wk = /^=TODAY\(\)-MOD\(WEEKDAY\(TODAY\(\),1\),7\)(\+6)?$/.exec(f);
        if (wk) { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 1) % 7) + (wk[1] ? 6 : 0)); return iso(d); }
        return '';
    };
    return { get, index };
}

export function fontFamily(n?: string) {
    if (!n || /arial/i.test(n)) return '"AJ Sans", "AJ Ar Sans", sans-serif';
    if (/narrow|aptos/i.test(n)) return '"AJ Narrow", "AJ Ar Sans", sans-serif';
    if (/times/i.test(n)) return '"AJ Serif", "AJ Ar Naskh", serif';
    return '"AJ Narrow", "AJ Ar Naskh", sans-serif';
}

function bs(b: any) { return b ? `${b[0]}px ${b[1]} ${b[2]}` : 'none'; }

export type Item = { id: string; k: 't' | 's'; x: number; y: number; w: number; h: number; v: string; fs?: number };

function Overlay({ it, scale, print, upd, del, selected, onSel, label }: { selected?: boolean; onSel?: () => void; label?: string; it: Item; scale: number; print?: boolean; upd: (p: Partial<Item>) => void; del: () => void }) {
    const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
    const down = (e: React.PointerEvent) => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, x: it.x, y: it.y }; };
    const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; upd({ x: Math.max(0, Math.round(d.x + (e.clientX - d.px) / scale)), y: Math.max(0, Math.round(d.y + (e.clientY - d.py) / scale)) }); };
    const up = () => { drag.current = null; };
    const fs = it.fs || 16;
    const grow = (f: number) => it.k === 's' ? upd({ w: Math.round(it.w * f), h: Math.round(it.h * f) }) : upd({ fs: Math.max(8, Math.round(fs * f)), w: Math.round(it.w * f), h: Math.round(it.h * f) });
    const st: React.CSSProperties = { position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.h, direction: 'ltr', zIndex: 5 };
    if (print) return <div style={st}>{it.k === 's' ? <img src={it.v} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <div className="xl-ov-text" style={{ fontSize: fs }}>{it.v}</div>}</div>;
    return <div className={'xl-ov' + (selected ? ' sel' : '')} style={st} aria-label={label} onPointerDown={onSel}>
        {selected && <div className="xl-ov-bar" style={{ transform: `scale(${1 / Math.max(scale, 0.01)})`, transformOrigin: 'left bottom' }}>
            <button type="button" className="mv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="تحريك">✥</button>
            <button type="button" onClick={() => grow(1.15)} aria-label="تكبير">＋</button>
            <button type="button" onClick={() => grow(1 / 1.15)} aria-label="تصغير">－</button>
            <button type="button" onClick={del} aria-label="حذف">✕</button>
        </div>}
        {it.k === 's' ? <img src={it.v} alt={label || 'توقيع'} style={{ width: '100%', height: '100%', objectFit: 'contain', userSelect: 'none', WebkitUserDrag: 'none' } as any} draggable={false} />
            : <textarea className="xl-ov-text" dir="auto" style={{ fontSize: fs }} value={it.v} placeholder="اكتب هنا" onChange={e => upd({ v: e.target.value })} />}
    </div>;
}

export function SigPad({ onDone, onCancel, drawOnly=false }: { drawOnly?:boolean;onDone: (url: string, w: number, h: number) => void; onCancel: () => void }) {
    const cv = useRef<HTMLCanvasElement>(null);
    const last = useRef<{ x: number; y: number } | null>(null);
    const [has, setHas] = useState(false);
    const [rm, setRm] = useState(true);
    const pos = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.current!.width / r.width, y: (e.clientY - r.top) * cv.current!.height / r.height }; };
    const dn = (e: React.PointerEvent) => { e.preventDefault(); cv.current!.setPointerCapture(e.pointerId); last.current = pos(e); const g = cv.current!.getContext('2d')!; g.fillStyle = '#0a1f7a'; g.beginPath(); g.arc(last.current.x, last.current.y, 2, 0, 7); g.fill(); setHas(true); };
    const mv = (e: React.PointerEvent) => { if (!last.current) return; const g = cv.current!.getContext('2d')!; const p = pos(e); g.strokeStyle = '#0a1f7a'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(last.current.x, last.current.y); g.lineTo(p.x, p.y); g.stroke(); last.current = p; };
    const clear = () => { const c = cv.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setHas(false); };
    const crop = (src: HTMLCanvasElement) => {
        const g = src.getContext('2d')!; const d = g.getImageData(0, 0, src.width, src.height).data;
        let x0 = src.width, y0 = src.height, x1 = 0, y1 = 0;
        for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 <= x0 || y1 <= y0) return null;
        const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(src.width - 1, x1 + p); y1 = Math.min(src.height - 1, y1 + p);
        const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
        o.getContext('2d')!.drawImage(src, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
        return o;
    };
    const finish = (c: HTMLCanvasElement) => { const o = crop(c); if (!o) return; onDone(o.toDataURL('image/png'), o.width, o.height); };
    const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
        const url = URL.createObjectURL(f); const im = new Image(); im.src = url; await im.decode();
        const k = Math.min(1, 700 / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        const g = c.getContext('2d')!; g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        if (rm) { const id = g.getImageData(0, 0, c.width, c.height); const d = id.data; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; if (l > 215) d[i + 3] = 0; else if (l > 150) d[i + 3] = Math.round(d[i + 3] * (215 - l) / 65); } g.putImageData(id, 0, 0); }
        finish(c);
    };
    return <div className="xl-modal" role="dialog" aria-label="توقيع">
        <div className="xl-modal-box">
            <h3>{drawOnly?'التوقيع':'وقّع بإصبعك أو ارفع صورة توقيع'}</h3>
            <canvas ref={cv} width={900} height={360} className="xl-sigcv" onPointerDown={dn} onPointerMove={mv} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
            <div className="xl-modal-row">
                <button type="button" className="xl-go" disabled={!has} onClick={() => finish(cv.current!)}>استخدام التوقيع</button>
                <button type="button" className="xl-pill" onClick={clear}>مسح</button>
                <button type="button" className="xl-pill ghost" onClick={onCancel}>إلغاء</button>
            </div>
            {!drawOnly&&<div className="xl-modal-row">
                <label className="xl-pill up">🖼️ رفع صورة توقيع<input type="file" accept="image/*" hidden onChange={upload} /></label>
                <label className="xl-chk"><input type="checkbox" checked={rm} onChange={e => setRm(e.target.checked)} /> إزالة الخلفية البيضاء</label>
            </div>}
        </div>
    </div>;
}

type Att = { id: string; name: string; url: string; img: boolean };
export function SheetView({ si, onBack, all, setEdits, print, readOnly = false, readOnlySignatures = false, items = [], setItems, targets = {}, signatures = {}, setAutoSignature, sheets = SHEETS, referenceEdits }: {
    si: number; onBack?: () => void; all: Edits[]; setEdits: (f: (p: Edits) => Edits) => void; print?: boolean; readOnly?: boolean; readOnlySignatures?: boolean; items?: Item[];
    setItems?: (f: (p: Item[]) => Item[]) => void; targets?: Record<string, string>;
    signatures?: Signatures; setAutoSignature?: (key: string, patch: SignatureAdjustment) => void; sheets?: Sheet[]; referenceEdits?: ReferenceEdits;
}) {
    const sh: Sheet = sheets[si];
    const ev = makeEval(all, sheets, referenceEdits);
    const edits = all[si];
    const totalW = sh.cw.reduce((a: number, b: number) => a + b, 0);
    const totalH = sh.rh.reduce((a: number, b: number) => a + b, 0);
    const wrap = useRef<HTMLDivElement>(null);
    const paperRef = useRef<HTMLDivElement>(null);
    const [pad, setPad] = useState(false);
    const [sel, setSel] = useState<string | null>(null);
    const [tops, setTops] = useState<{ t: number; h: number }[]>([]);
    const tblRef = useRef<HTMLTableElement>(null);
    const [w, setW] = useState(360);
    const [mode, setMode] = useState<'fit' | number>('fit');
    useLayoutEffect(() => {
        const el = wrap.current; if (print || !el) return;
        const measureWidth = () => setW(el.clientWidth);
        measureWidth();
        const ro = new ResizeObserver(measureWidth);
        ro.observe(el);
        return () => ro.disconnect();
    }, [print]);
    useLayoutEffect(() => {
        const tb = tblRef.current; if (!tb) return;
        const measure = () => {
            tb.querySelectorAll('td:not(.xl-input)').forEach(td => { const e = td as HTMLElement; if (/^\s*\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\s*$/.test(e.innerText || '')) { e.classList.add('xl-date'); return; } if (e.classList.contains('xl-wf') || e.classList.contains('xl-spill') || e.classList.contains('xl-date') || e.querySelector('[data-rot]')) return; const bx = e.querySelector('.xl-box') as HTMLElement | null; const inn = bx?.firstElementChild as HTMLElement | null; if ((bx && bx.scrollWidth > bx.clientWidth + 1) || (inn && inn.scrollWidth > inn.clientWidth + 1) || e.scrollWidth > e.clientWidth + 1) {
                // like Excel: unwrapped text spills over the empty cells that follow it
                const sib: HTMLElement[] = []; let n = e.nextElementSibling as HTMLElement | null; while (n) { sib.push(n); n = n.nextElementSibling as HTMLElement | null; }
                const spill = !/pre-wrap|normal/.test(getComputedStyle(e).whiteSpace) && sib.length > 0 && sib.every(x => x.textContent!.trim() === '' && !x.querySelector('input,textarea,button'));
                e.classList.add(spill ? 'xl-spill' : 'xl-wf');
            } });
            const trs = Array.from(tb.querySelectorAll(':scope > tbody > tr')) as HTMLElement[];
            const tr0 = tb.getBoundingClientRect(); const k = tr0.width / totalW || 1;
            const n = trs.map(r => { const b = r.getBoundingClientRect(); return { t: Math.round((b.top - tr0.top) / k * 10) / 10, h: Math.round(b.height / k * 10) / 10 }; });
            setTops(o => (o.length === n.length && o.every((x, i) => x.t === n[i].t && x.h === n[i].h)) ? o : n);
        };
        measure();
        const ro = new ResizeObserver(measure); ro.observe(tb);
        const t1 = setTimeout(measure, 120), t2 = setTimeout(measure, 500), t3 = setTimeout(measure, 1200);
        (document as any).fonts?.ready?.then(measure); (document as any).fonts?.addEventListener?.('loadingdone', measure);
        return () => { (document as any).fonts?.removeEventListener?.('loadingdone', measure); ro.disconnect(); clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    });
    useEffect(() => {
        if (print) return;
        const h = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.xl-ov')) setSel(null); };
        document.addEventListener('pointerdown', h, true);
        return () => document.removeEventListener('pointerdown', h, true);
    }, [print]);
    const imgTop = (y: number) => {
        let acc = 0;
        for (let i = 0; i < sh.rh.length; i++) {
            if (y < acc + sh.rh[i] || i === sh.rh.length - 1) { const fr = Math.max(0, (y - acc) / sh.rh[i]); const m = tops[i]; return m ? m.t + fr * m.h : y; }
            acc += sh.rh[i];
        }
        return y;
    };
    const scale = print ? 1 : mode === 'fit' ? Math.min(1.6, (w - 2) / totalW) : mode / 100;

    const addItem = (k: 't' | 's', v = '', iw = 0, ih = 0) => {
        if (!setItems) return;
        const r = paperRef.current?.getBoundingClientRect();
        const w = k === 't' ? 220 : 180, h = k === 't' ? 56 : Math.max(30, Math.round(180 * ih / Math.max(iw, 1)));
        const x = r ? Math.max(0, Math.min(totalW - w, (window.innerWidth / 2 - r.left) / scale - w / 2)) : 20;
        const y = r ? Math.max(0, Math.min(totalH - h, (window.innerHeight / 2 - r.top) / scale - h / 2)) : 20;
        const nid = Math.random().toString(36).slice(2, 10); setSel(nid);
        setItems(p => [...p, { id: nid, k, x: Math.round(x), y: Math.round(y), w, h, v, fs: 16 }]);
    };

    const rowTicks: Record<number, string[]> = {};
    sh.cells.forEach((c: Cell) => { if (c.i === 'k') (rowTicks[c.r] = rowTicks[c.r] || []).push(`${c.c + sh.c0},${c.r + sh.r0}`); });

    const rows: Cell[][] = sh.rh.map(() => []);
    sh.cells.forEach((c: Cell) => rows[c.r].push(c));
    rows.forEach(r => r.sort((a, b) => a.c - b.c));

    const setCell = (key: string, v: string) => setEdits(p => ({ ...p, [key]: v }));
    const tapTick = (c: Cell) => {
        if (readOnly) return;
        const key = `${c.c + sh.c0},${c.r + sh.r0}`;
        setEdits(p => {
            const on = p[key] === '1';
            const n = { ...p };
            const group = overheadChecks[sh.orig]?.find(cols => cols.includes(c.c + sh.c0));
            const peers = group ? group.map(col => `${col},${c.r + sh.r0}`).filter(k => rowTicks[c.r]?.includes(k)) : rowTicks[c.r] || [];
            peers.forEach(k => { n[k] = ''; });
            n[key] = on ? '' : '1';
            return n;
        });
    };

    const cellStyle = cellStyleForSheet(sh);
    const render = (c: Cell) => {
        const st: any = cellStyle(c);
        const key = `${c.c + sh.c0},${c.r + sh.r0}`;
        const col = c.c + sh.c0, row = c.r + sh.r0;
        // This sheet's three quantity columns take one line, unlike its descriptions and remarks.
        const meterQty = sh.orig === 'صحيفة قياس للعدادات' && c.i === 'x' && row >= 7 && row <= 31 && (col === 3 || col === 7 || col === 9);
        const hideGrey = hidesInputGrey(c.i, st.bg) && !c.keepTemplateFill;
        const overheadQty = isOverheadQuantity(sh, c);
        const css: any = {
            background: hideGrey ? undefined : st.bg || undefined,
            color: st.fc || '#000',
            fontFamily: fontFamily(st.ff),
            fontSize: (st.fs || 11) * 4 / 3,
            fontWeight: st.fb ? 700 : 400,
            fontStyle: st.fi ? 'italic' : 'normal',
            textDecoration: st.fu ? 'underline' : 'none',
            borderTop: bs(st.bd[0]), borderRight: bs(st.bd[1]), borderBottom: bs(st.bd[2]), borderLeft: bs(st.bd[3]),
            verticalAlign: st.va === 'center' ? 'middle' : st.va === 'top' ? 'top' : 'bottom',
            whiteSpace: st.wr ? 'pre-wrap' : 'nowrap',
        };
        const isNum = c.k === 'n';
        const ha = st.ha;
        css.textAlign = ha === 'center' || ha === 'centerContinuous' ? 'center' : ha === 'left' ? 'left' : ha === 'right' ? 'right' : ha === 'justify' ? 'justify' : (isNum ? (sh.rtl ? 'left' : 'right') : (sh.rtl ? 'right' : 'left'));
        if (st.ind) css.paddingInlineStart = st.ind * 8;
        let inner: React.ReactNode;
        if (c.i === 'k') {
            const on = edits[key] === '1';
            const label = meterCheckbox(sh.orig, key);
            const mark = label ? <span className="xl-meter-box" aria-hidden="true">{on ? '✓' : ''}</span> : on ? '✓' : '';
            inner = print ? <span className="xl-tick">{mark}</span> : <button type="button" className="xl-tick" aria-label={label || 'خانة اختيار'} aria-pressed={on} disabled={readOnly} onClick={() => tapTick(c)}>{mark}</button>;
        } else if (c.i) {
            const val = edits[key] !== undefined ? edits[key] : (c.v == null ? '' : String(c.v));
            const common = { value: val, readOnly: readOnly || !!targets[key], title: targets[key] ? `من بيانات أمر العمل: ${targets[key]}` : undefined, onChange: (e: any) => { if (!readOnly && !targets[key]) setCell(key, e.target.value); }, className: 'xl-in' };
            const vv = c.i === 'd' && edits[key] === undefined ? dmy(val) : val;
            if (overheadQty) {
                const cssVars = { '--aji-lines': Math.min(Math.max(1, val.split('\n').length), 2), '--aji-row-height': `${Math.max(0, sh.rh[c.r] - 1)}px` } as React.CSSProperties;
                inner = print ? <div className="xl-in aji-oh-quantity-value">{val}</div>
                    : (col === 9 && row <= 6) || val.includes('\n')
                    ? <textarea {...common} className="xl-in aji-oh-quantity aji-oh-quantity-multiline" dir="auto" rows={2} style={cssVars} />
                    : <input type="text" inputMode="decimal" {...common} className="xl-in aji-oh-quantity" dir="auto" />;
            } else if (regionalCatalogForSheet(sh) && (targets[key] === fields.number || targets[key] === fields.kind)) {
                inner = <div className="xl-in aji-linked-numeric">{val}</div>;
            } else inner = print ? <div className={(c.i === 'd' || c.i === 'h') ? 'xl-in xl-nw' : 'xl-in'} style={{ whiteSpace: 'pre-wrap' }}>{c.i === 'd' && edits[key] === undefined ? dmy(val) : val}</div> : (c.i === 'd' || c.i === 'h') ? <input type="text" inputMode="numeric" {...common} value={vv} dir="ltr" /> :
                meterQty ? <input type="text" {...common} className="xl-in xl-meter-qty" dir="auto" /> :
                (st.wr || sh.rh.length && c.rs > 1) ? <textarea {...common} dir="auto" /> : <input type="text" {...common} dir="auto" />;
        } else {
            let t = ev.get(si, c.c + sh.c0, c.r + sh.r0);
            if (c.nf && /h:mm/.test(c.nf) && /^\d\d:\d\d/.test(t)) t = t.slice(0, 5);
            inner = dmy(t);
        }
        const spanH = sh.rh.slice(c.r, c.r + c.rs).reduce((a: number, b: number) => a + b, 0);
        const targetLabel = targets[key];
        const sign = signatures[key];
        if (sign) inner = null;
        const raw = inner;
        let content: React.ReactNode = inner;
        content = <div className="xl-box" style={{ ...(c.i || sign ? { height: Math.max(0, spanH - 1) } : { minHeight: Math.max(0, spanH - 1) }), justifyContent: signatures[key] || st.va === 'center' ? 'center' : st.va === 'top' ? 'flex-start' : 'flex-end' }}><div style={{ width: '100%', height: (meterQty || overheadQty) && !print ? '100%' : undefined }}>{inner}</div></div>;
        if (st.rot === 90) content = <div className="xl-box rot" style={{ height: Math.max(0, spanH - 1), justifyContent: 'center', alignItems: 'center' }} data-rot="1"><div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{raw}</div></div>;
        return <td key={key} rowSpan={c.rs > 1 ? c.rs : undefined} colSpan={c.cs > 1 ? c.cs : undefined} className={c.i ? 'xl-input' + (!print && hideGrey && !targetLabel ? ' xl-entry-hint' : '') : undefined} style={css}>{content}</td>;
    };

    return <>
        {!print && <div className="xl-tools">
            <div className="xl-view-tools">
                <span>العرض</span>
                <div className="xl-seg">
                    <button type="button" className={mode === 'fit' ? 'on' : ''} onClick={() => setMode('fit')}>ملاءمة</button>
                    <button type="button" className={mode === 100 ? 'on' : ''} onClick={() => setMode(100)}>100%</button>
                    <button type="button" className={mode === 150 ? 'on' : ''} onClick={() => setMode(150)}>150%</button>
                </div>
                <div className="aji-view-zoom"><input type="range" min={10} max={200} step={1} className="aji-view-zoom-slider" dir="ltr" aria-label="تكبير عرض النموذج" aria-valuetext={`${Math.round(scale*100)}%`} value={Math.max(10,Math.min(200,Math.round(scale*100)))} onChange={e=>setMode(Number(e.currentTarget.value))}/><span dir="ltr" aria-hidden="true" className="aji-view-zoom-value">{Math.round(scale*100)}%</span></div>
            </div>
            {setItems && !readOnly && <button type="button" className="xl-pill xl-tool-text" onClick={() => addItem('t')}>＋ نص</button>}
            {onBack && <button type="button" className="xl-back" onClick={onBack}><span aria-hidden="true">→</span> رجوع</button>}
            {setItems && !readOnly && !readOnlySignatures && <button type="button" className="xl-pill xl-tool-sign" onClick={() => setPad(true)}>✍ توقيع</button>}
        </div>}
        {pad && <SigPad onCancel={() => setPad(false)} onDone={(url, w, h) => { setPad(false); addItem('s', url, w, h); }} />}
        <div className="xl-scroll" ref={wrap}>
            <div className="xl-paper" ref={paperRef} style={{ width: totalW, minHeight: totalH, zoom: scale }}>
                <table ref={tblRef} dir={sh.rtl ? 'rtl' : 'ltr'} className="xl-table" style={{ width: totalW }}>
                    <colgroup>{sh.cw.map((x: number, i: number) => <col key={i} style={{ width: x }} />)}</colgroup>
                    <tbody>{rows.map((r, i) => <tr key={i} style={{ height: sh.rh[i] }}>{r.map(render)}</tr>)}</tbody>
                </table>
                {sh.imgs.map((im: any, i: number) => {
                    const pos: any = { top: imgTop(im.y), [sh.rtl ? 'right' : 'left']: im.x, width: im.w, height: im.h, transform: im.rot ? `rotate(${im.rot}deg)` : undefined, transformOrigin: 'center' };
                    if (im.k === 'r') return <div key={i} className="xl-img" style={{ ...pos, background: im.fill, border: '1.5px solid #0f2a43', boxSizing: 'border-box' }} />;
                    const [l, t, r, b] = im.cr || [0, 0, 0, 0]; const W = im.w / (1 - l - r), H = im.h / (1 - t - b);
                    return <div key={i} className="xl-img" style={{ ...pos, overflow: 'hidden' }}><img alt="" src={IMG[im.f]} style={{ position: 'absolute', width: W, height: H, left: -l * W, top: -t * H, maxWidth: 'none' }} /></div>;
                })}
                {sh.cells.map(c => {
                    const key = `${c.c + sh.c0},${c.r + sh.r0}`, placement = signatures[key];
                    if (!placement) return null;
                    const w = sh.cw.slice(c.c, c.c+c.cs).reduce((a,b)=>a+b,0);
                    const left = sh.cw.slice(0,c.c).reduce((a,b)=>a+b,0);
                    const y = sh.rh.slice(0,c.r).reduce((a,b)=>a+b,0);
                    const h = sh.rh.slice(c.r,c.r+c.rs).reduce((a,b)=>a+b,0);
                    const top = imgTop(y), boxH = Math.max(1,imgTop(y+h)-top);
                    const x = sh.rtl ? totalW-left-w : left;
                    const home = signatureBox({ ...placement, adjustment: undefined }, x, top, w, boxH, sh.rtl);
                    const rect = signatureBox(placement, x, top, w, boxH, sh.rtl);
                    const id = `auto-${key}`;
                    const it: Item = { id, k: 's', v: placement.url, ...rect };
                    return <Overlay key={id} label={placement.label} it={it} scale={scale} print={print || readOnly || readOnlySignatures} selected={sel===id} onSel={()=>setSel(id)} upd={p=>{
                        const change: SignatureAdjustment = {};
                        if (p.x !== undefined) change.dx = p.x-home.x;
                        if (p.y !== undefined) change.dy = p.y-home.y;
                        if (p.w !== undefined) change.w = p.w;
                        if (p.h !== undefined) change.h = p.h;
                        setAutoSignature?.(key,change);
                    }} del={()=>{setAutoSignature?.(key,{removed:true});setSel(null);}} />;
                })}
                {items.map(it => <Overlay key={it.id} it={it} scale={scale} print={print || readOnly || (it.k==='s' && readOnlySignatures)} selected={sel === it.id} onSel={() => setSel(it.id)} upd={p => setItems && setItems(l => l.map(x => x.id === it.id ? { ...x, ...p } : x))} del={() => setItems && setItems(l => l.filter(x => x.id !== it.id))} />)}
            </div>
        </div>
    </>;
}

