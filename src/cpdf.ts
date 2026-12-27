// رسم صفحة النموذج على canvas مباشرة من بيانات الشيت (من غير الاعتماد على تخطيط المتصفح)
// علشان يطلع نفس الشكل على الايفون والكمبيوتر.
import { SHEETS, Edits, Item, makeEval, fontFamily, dmy } from './Sheet';
import { cellStyleForSheet, hidesInputGrey, meterCheckbox } from './Sheet';
import type { Sheet } from './Sheet';
import { signatureBox } from './orderFields';
import type { ReferenceEdits, Signatures } from './orderFields';
import { IMG } from './imgs';

const imgCache: Record<string, Promise<HTMLImageElement>> = {};
function loadImg(src: string): Promise<HTMLImageElement> {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    return imgCache[src];
}

type Ctx = CanvasRenderingContext2D;
const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function fontOf(st: any) {
    return `${st.fi ? 'italic ' : ''}${st.fb ? 700 : 400} ${(st.fs || 11) * 4 / 3}px ${fontFamily(st.ff)}`;
}

function wrapLines(g: Ctx, text: string, width: number, wrap: boolean): string[] {
    const out: string[] = [];
    for (const para of String(text).split('\n')) {
        if (!wrap) { out.push(para); continue; }
        const words = para.split(/(?<=\s)/);
        let line = '';
        const push = () => { out.push(line.replace(/\s+$/, '')); line = ''; };
        for (const w of words) {
            const t = line + w;
            if (g.measureText(t.replace(/\s+$/, '')).width <= width || !line) {
                if (!line && g.measureText(w.replace(/\s+$/, '')).width > width) {
                    // كلمة أعرض من الخلية: نقسمها حرف حرف
                    let part = '';
                    for (const ch of Array.from(w)) {
                        if (g.measureText(part + ch).width > width && part) { out.push(part); part = ch; } else part += ch;
                    }
                    line = part;
                } else line = t;
            } else { push(); line = w; if (g.measureText(w.replace(/\s+$/, '')).width > width) { let part = ''; for (const ch of Array.from(w)) { if (g.measureText(part + ch).width > width && part) { out.push(part); part = ch; } else part += ch; } line = part; } }
        }
        push();
    }
    return out;
}

export async function renderFormCanvas(si: number, all: Edits[], items: Item[], ratio = 2, signatures: Signatures = {}, sheets: Sheet[] = SHEETS, referenceEdits?: ReferenceEdits): Promise<{ canvas: HTMLCanvasElement; w: number; h: number }> {
    const sh: any = sheets[si];
    const ev = makeEval(all, sheets, referenceEdits);
    const edits = all[si];
    const rtl = !!sh.rtl;
    const nC = sh.cw.length, nR = sh.rh.length;
    const totalW = sh.cw.reduce((a: number, b: number) => a + b, 0);
    const measureCv = document.createElement('canvas'); const mg = measureCv.getContext('2d')!;

    // قيم الخلايا
    const grid: any[][] = Array.from({ length: nR }, () => []);
    sh.cells.forEach((c: any) => { grid[c.r].push(c); });
    grid.forEach(r => r.sort((a, b) => a.c - b.c));
    const info = new Map<any, any>();
    const cellStyle = cellStyleForSheet(sh);
    sh.cells.forEach((c: any) => {
        const st = cellStyle(c);
        const key = `${c.c + sh.c0},${c.r + sh.r0}`;
        let text = '', color = st.fc || '#000', tick = false, input = !!c.i;
        if (c.i === 'k') { tick = true; text = edits[key] === '1' ? '✓' : ''; color = '#2e7d32'; }
        else if (c.i) { const val = edits[key] !== undefined ? edits[key] : (c.v == null ? '' : String(c.v)); text = c.i === 'd' && edits[key] === undefined ? dmy(val) : val; color = '#1f3a8a'; }
        else { let t = ev.get(si, c.c + sh.c0, c.r + sh.r0); if (c.nf && /h:mm/.test(c.nf) && /^\d\d:\d\d/.test(t)) t = t.slice(0, 5); text = dmy(t); }
        info.set(c, { st, text, color, tick, input });
    });

    const colX: number[] = []; { let a = 0; for (let i = 0; i < nC; i++) { colX.push(a); a += sh.cw[i]; } }
    const cellW = (c: any) => sh.cw.slice(c.c, c.c + c.cs).reduce((a: number, b: number) => a + b, 0);

    // ارتفاع الصفوف: الأدنى من الإكسل، ويكبر لو النص ملفوف
    const rowH: number[] = sh.rh.slice();
    const plan = new Map<any, { lines: string[]; font: string; lh: number; spill: number }>();
    for (let r = 0; r < nR; r++) {
        const row = grid[r];
        row.forEach((c, idx) => {
            const { st, text, tick } = info.get(c);
            if (tick || !text) return;
            if (st.rot === 90) return;
            const fs = (st.fs || 11) * 4 / 3; const font = fontOf(st); mg.font = font; mg.direction = rtl ? 'rtl' : 'ltr';
            const w = cellW(c); const avail = Math.max(4, w - 4 - (st.ind ? st.ind * 8 : 0));
            const lh = fs * 1.15;
            let wrap = !!st.wr; let spill = 0;
            if (!wrap && !/\n/.test(text)) {
                const tw = mg.measureText(text).width;
                if (tw > avail + 1) {
                    // يكمل فوق الخلايا الفاضية اللي بعده (زي الإكسل) لو في
                    let extra = 0, ok = true; const rest = row.slice(idx + 1);
                    if (rest.length && rest.every(x => { const i2 = info.get(x); return !i2.text && !i2.input; })) { extra = rest.reduce((a, x) => a + cellW(x), 0); }
                    if (extra > 0 && tw <= avail + extra) spill = extra; else ok = false;
                    if (!ok) wrap = true;
                }
            }
            const lines = wrapLines(mg, text, avail, wrap);
            plan.set(c, { lines, font, lh, spill });
            if (c.rs === 1) { const need = lines.length * lh + 2; if (need > rowH[r]) rowH[r] = Math.ceil(need); }
        });
    }
    const rowY: number[] = []; { let a = 0; for (let i = 0; i < nR; i++) { rowY.push(a); a += rowH[i]; } }
    const totalH = rowH.reduce((a, b) => a + b, 0);
    const cellH = (c: any) => rowH.slice(c.r, c.r + c.rs).reduce((a, b) => a + b, 0);
    const px = (c: any) => rtl ? totalW - colX[c.c] - cellW(c) : colX[c.c];

    const cv = document.createElement('canvas');
    cv.width = Math.round(totalW * ratio); cv.height = Math.round(totalH * ratio);
    const g = cv.getContext('2d')!;
    g.scale(ratio, ratio);
    g.fillStyle = '#fff'; g.fillRect(0, 0, totalW, totalH);
    g.textBaseline = 'middle';

    await Promise.all(sh.cells.map(async (c: any) => {
        const placement = signatures[`${c.c + sh.c0},${c.r + sh.r0}`];
        if (!placement) return;
        const im = await loadImg(placement.url);
        info.get(c).signature = { im, ...placement };
    }));

    // خلفيات
    sh.cells.forEach((c: any) => { const { st } = info.get(c); if (st.bg && (c.keepTemplateFill || !hidesInputGrey(c.i, st.bg))) { g.fillStyle = st.bg; g.fillRect(px(c), rowY[c.r], cellW(c), cellH(c)); } });
    // نصوص
    sh.cells.forEach((c: any) => {
        const inf = info.get(c); const { st, text, color, tick, signature } = inf;
        if (signature) {
            return; // Draw the movable signature as an overlay, after the page artwork.
        }
        const meter = tick && meterCheckbox(sh.orig, `${c.c + sh.c0},${c.r + sh.r0}`);
        if (!text && !meter) return;
        const x0 = px(c), y0 = rowY[c.r], w = cellW(c), h = cellH(c);
        if (meter) {
            const edge = 17, x = x0 + (w - edge) / 2, y = y0 + (h - edge) / 2;
            g.save(); g.fillStyle = '#fff'; g.fillRect(x,y,edge,edge); g.strokeStyle = '#315a43';
            g.lineWidth = 1.6; g.strokeRect(x,y,edge,edge);
            if (text) { g.strokeStyle='#2e7d32'; g.lineWidth=2; g.lineCap='round'; g.lineJoin='round'; g.beginPath(); g.moveTo(x+3.5,y+8.5); g.lineTo(x+7,y+12); g.lineTo(x+13.5,y+4.5); g.stroke(); }
            g.restore(); return;
        }
        g.save();
        const p = plan.get(c);
        g.beginPath();
        if (p && p.spill) { // يمتد على الخلايا الفاضية
            const ex = p.spill; if (rtl) g.rect(x0 - ex, y0, w + ex, h); else g.rect(x0, y0, w + ex, h);
        } else g.rect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
        g.clip();
        g.fillStyle = color; g.direction = rtl ? 'rtl' : 'ltr';
        if (tick) {
            const fs = (st.fs || 11) * 4 / 3 * 1.4; g.font = `400 ${fs}px "AJ Sans", sans-serif`; g.textAlign = 'center';
            g.fillText(text, x0 + w / 2, y0 + h / 2); g.restore(); return;
        }
        if (st.rot === 90) {
            g.font = fontOf(st); g.textAlign = 'center'; g.translate(x0 + w / 2, y0 + h / 2); g.rotate(-Math.PI / 2);
            g.fillText(text.replace(/\n/g, ' '), 0, 0); g.restore(); return;
        }
        const font = p ? p.font : fontOf(st); const fs = (st.fs || 11) * 4 / 3; const lh = p ? p.lh : fs * 1.15;
        const lines = p ? p.lines : [text];
        g.font = font;
        const isNum = c.k === 'n'; const ha = st.ha;
        const al = ha === 'center' || ha === 'centerContinuous' ? 'center' : ha === 'left' ? 'left' : ha === 'right' ? 'right' : (isNum ? (rtl ? 'left' : 'right') : (rtl ? 'right' : 'left'));
        const ind = st.ind ? st.ind * 8 : 0;
        const bh = lines.length * lh;
        let top = st.va === 'center' ? y0 + (h - bh) / 2 : st.va === 'top' ? y0 + 1 : y0 + h - bh - 1;
        if (c.i && st.va !== 'center' && st.va !== 'top') top = y0 + h - bh - 1;
        lines.forEach((ln, i) => {
            const y = top + i * lh + lh / 2 + fs * 0.04;
            let x: number;
            if (al === 'center') { g.textAlign = 'center'; x = x0 + w / 2; }
            else if (al === 'right') { g.textAlign = 'right'; x = x0 + w - 2 - (rtl ? ind : 0); }
            else { g.textAlign = 'left'; x = x0 + 2 + (rtl ? 0 : ind); }
            g.direction = AR.test(ln) ? 'rtl' : 'ltr';
            g.fillText(ln, x, y);
            if (st.fu) { const tw = g.measureText(ln).width; const ux = al === 'center' ? x - tw / 2 : al === 'right' ? x - tw : x; g.fillRect(ux, y + fs * 0.45, tw, 1); }
        });
        g.restore();
    });
    // حدود
    const edge = (x1: number, y1: number, x2: number, y2: number, b: any) => {
        if (!b) return; const wd = b[0], style = b[1]; g.strokeStyle = b[2] || '#000';
        g.setLineDash(style === 'dashed' || style === 'mediumDashed' ? [4, 3] : style === 'dotted' || style === 'hair' ? [1.5, 1.5] : []);
        const horiz = y1 === y2;
        if (style === 'double') {
            g.lineWidth = 1; const o = 1.5;
            g.beginPath(); if (horiz) { g.moveTo(x1, y1 - o); g.lineTo(x2, y2 - o); g.moveTo(x1, y1 + o); g.lineTo(x2, y2 + o); } else { g.moveTo(x1 - o, y1); g.lineTo(x2 - o, y2); g.moveTo(x1 + o, y1); g.lineTo(x2 + o, y2); } g.stroke();
        } else { g.lineWidth = wd; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
        g.setLineDash([]);
    };
    const bl: [any, number][] = [];
    sh.cells.forEach((c: any) => { const { st } = info.get(c); (st.bd || []).forEach((b: any, k: number) => { if (b) bl.push([{ c, b, k }, b[0]]); }); });
    bl.sort((a, b) => a[1] - b[1]);
    bl.forEach(([o]) => {
        const { c, b, k } = o; const x0 = px(c), y0 = rowY[c.r], w = cellW(c), h = cellH(c);
        // الحدود: 0 فوق، 1 يمين، 2 تحت، 3 شمال
        if (k === 0) edge(x0, y0, x0 + w, y0, b); else if (k === 2) edge(x0, y0 + h, x0 + w, y0 + h, b);
        else if (k === 1) edge(x0 + w, y0, x0 + w, y0 + h, b); else edge(x0, y0, x0, y0 + h, b);
    });
    // الصور
    const topOf = (y: number) => { let acc = 0; for (let i = 0; i < nR; i++) { if (y < acc + sh.rh[i] || i === nR - 1) { const fr = Math.max(0, (y - acc) / sh.rh[i]); return rowY[i] + fr * rowH[i]; } acc += sh.rh[i]; } return y; };
    for (const im of sh.imgs) {
        const top = topOf(im.y); const left = rtl ? totalW - im.x - im.w : im.x;
        g.save(); g.translate(left + im.w / 2, top + im.h / 2); if (im.rot) g.rotate(im.rot * Math.PI / 180);
        if (im.k === 'r') { g.fillStyle = im.fill; g.fillRect(-im.w / 2, -im.h / 2, im.w, im.h); g.strokeStyle = '#0f2a43'; g.lineWidth = 1.5; g.strokeRect(-im.w / 2 + .75, -im.h / 2 + .75, im.w - 1.5, im.h - 1.5); }
        else {
            const el = await loadImg(IMG[im.f]); const [l, t, r, b] = im.cr || [0, 0, 0, 0];
            const sx = l * el.naturalWidth, sy = t * el.naturalHeight, sw = el.naturalWidth * (1 - l - r), sh2 = el.naturalHeight * (1 - t - b);
            g.drawImage(el, sx, sy, sw, sh2, -im.w / 2, -im.h / 2, im.w, im.h);
        }
        g.restore();
    }
    for (const c of sh.cells) {
        const signature = info.get(c).signature;
        if (!signature) continue;
        const { im } = signature;
        const { x, y, w, h } = signatureBox(signature, px(c), rowY[c.r], cellW(c), cellH(c), rtl);
        const scale = Math.min(w / im.naturalWidth, h / im.naturalHeight);
        const sw = im.naturalWidth * scale, sh = im.naturalHeight * scale;
        g.drawImage(im, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh);
    }
    // التوقيعات والنصوص الحرة
    for (const it of items) {
        if (it.k === 's') {
            const el = await loadImg(it.v); const k = Math.min(it.w / el.naturalWidth, it.h / el.naturalHeight);
            const dw = el.naturalWidth * k, dh = el.naturalHeight * k;
            g.drawImage(el, it.x + (it.w - dw) / 2, it.y + (it.h - dh) / 2, dw, dh);
        } else {
            const fs = it.fs || 16; g.save(); g.beginPath(); g.rect(it.x, it.y, it.w, it.h); g.clip();
            g.font = `400 ${fs}px "AJ Sans", "AJ Ar Sans", sans-serif`; g.fillStyle = '#0a1f7a'; g.direction = 'ltr'; g.textAlign = 'left'; g.textBaseline = 'middle';
            const lines = wrapLines(g, it.v, it.w - 8, true);
            lines.forEach((ln, i) => g.fillText(ln, it.x + 4, it.y + 2 + i * fs * 1.2 + fs * 0.6));
            g.restore();
        }
    }
    return { canvas: cv, w: totalW, h: totalH };
}
