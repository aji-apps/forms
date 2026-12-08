import React from 'react';
import { createRoot } from 'react-dom/client';
import { PDFDocument } from 'pdf-lib';
import { toJpeg } from 'html-to-image';
import { SheetView, SHEETS, Edits, Item } from './Sheet';
import { sb, BUCKET, AttFile } from './supabase';

const A4W = 595.28, A4H = 841.89;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

async function renderForm(si: number, all: Edits[], items: Item[]): Promise<{ data: string; w: number; h: number }> {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1400px;background:#fff;';
    host.className = 'xl-app xl-print';
    document.body.appendChild(host);
    const root = createRoot(host);
    root.render(React.createElement(SheetView, { si, all, setEdits: () => {}, print: true, items }));
    await wait(150);
    try { const F = (document as any).fonts; await Promise.all(['AJ Sans', 'AJ Narrow', 'AJ Serif', 'AJ Ar Sans', 'AJ Ar Naskh'].flatMap(n => [`400 14px "${n}"`, `700 14px "${n}"`].map(f => F.load(f, 'Aa \u0623\u0628')))); await F.ready; } catch {}
    await wait(1500);
    const paper = host.querySelector('.xl-paper') as HTMLElement;
    const w = paper.offsetWidth, h = paper.offsetHeight;
    try { await toJpeg(paper, { pixelRatio: 1, width: w, height: h, style: { zoom: '1', transform: 'none' } }); } catch {}
    await wait(300);
    const data = await toJpeg(paper, { pixelRatio: 2, quality: 0.85, backgroundColor: '#ffffff', width: w, height: h, style: { zoom: '1', transform: 'none' } });
    root.unmount(); host.remove();
    return { data, w, h };
}

async function imgToJpeg(blob: Blob): Promise<{ bytes: Uint8Array; w: number; h: number }> {
    const url = URL.createObjectURL(blob);
    const im = new Image(); im.src = url; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
    URL.revokeObjectURL(url);
    const b: Blob = await new Promise(r => c.toBlob(x => r(x!), 'image/jpeg', 0.9));
    return { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
}

export async function buildPdf(list: number[], all: Edits[], over: Record<string, Item[]>, files: AttFile[], progress: (m: string) => void): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    for (let n = 0; n < list.length; n++) {
        progress(`تجهيز النموذج ${n + 1} من ${list.length}…`);
        const f = await renderForm(list[n], all, over[list[n]] || []);
        const jpg = await pdf.embedJpg(await (await fetch(f.data)).arrayBuffer());
        const pm: number[] = (SHEETS[list[n]] as any).pm || [0.25, 0.25, 0.25, 0.25];
        const aw = A4W - (pm[0] + pm[1]) * 72, ah = A4H - (pm[2] + pm[3]) * 72;
        const s = Math.min(aw / f.w, ah / f.h);
        const iw = f.w * s, ih = f.h * s;
        const page = pdf.addPage([A4W, A4H]);
        page.drawImage(jpg, { x: pm[0] * 72 + (aw - iw) / 2, y: A4H - pm[2] * 72 - ih, width: iw, height: ih });
    }
    for (let n = 0; n < files.length; n++) {
        progress(`إضافة المرفق ${n + 1} من ${files.length}…`);
        const { data, error } = await sb.storage.from(BUCKET).download(files[n].path);
        if (error || !data) throw new Error('تعذر تحميل المرفق ' + files[n].name);
        if (files[n].img) {
            const j = await imgToJpeg(data);
            const img = await pdf.embedJpg(j.bytes);
            const s = Math.min((A4W - 40) / j.w, (A4H - 40) / j.h);
            const page = pdf.addPage([A4W, A4H]);
            page.drawImage(img, { x: (A4W - j.w * s) / 2, y: (A4H - j.h * s) / 2, width: j.w * s, height: j.h * s });
        } else {
            const src = await PDFDocument.load(await data.arrayBuffer(), { ignoreEncryption: true });
            (await pdf.copyPages(src, src.getPageIndices())).forEach(p => pdf.addPage(p));
        }
    }
    return await pdf.save();
}

export function downloadPdf(bytes: Uint8Array, name: string) {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
