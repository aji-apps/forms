import SHEETS from './sheets.json';
import setup from './orderMappings.json';
import type { Sheet } from './Sheet';
import type { AddedTemplate } from './orderTemplates';
import { regionalSignatureZones } from './regions';

export const fields = {
    contractor: 'اسم المقاول', feeder: 'رقم المغذي', location: 'الموقع', startDate: 'تاريخ البدء', startTime: 'الوقت',
    number: 'رقم أمر العمل', kind: 'نوع أمر العمل', permit: 'رقم التصريح', description: 'وصف العمل',
    contractorRep: 'اسم ممثل المقاول', contractorSignature: 'توقيع ممثل المقاول',
    consultantRep: 'اسم ممثل الاستشاري', consultantSignature: 'توقيع ممثل الاستشاري',
} as const;
export type Field = keyof typeof fields;
export type SignatureField = 'contractorSignature' | 'consultantSignature';
export type SignatureAdjustment = { dx?: number; dy?: number; w?: number; h?: number; removed?: boolean };
export type SignatureAdjustments = Record<string, Record<string, SignatureAdjustment>>;
export type SignaturePlacement = { url: string; start: number; width: number; label: string; adjustment?: SignatureAdjustment };
export function signatureBox(p: SignaturePlacement, left: number, top: number, w: number, h: number, rtl: boolean) {
    const a = p.adjustment;
    const width = a?.w ?? w * p.width, height = a?.h ?? h * .66;
    return { x: Math.max(0, left + w * (rtl ? 1 - p.start - p.width : p.start) + (a?.dx ?? 0)), y: Math.max(0, top + h * .17 + (a?.dy ?? 0)), w: width, h: height };
}
export type Signatures = Record<string, SignaturePlacement>;
export type Details = Partial<Record<Exclude<Field, 'number'>, string>>;
export type ReferenceEdits = Record<string, Record<string, string>>;
export type Links = Record<string, Partial<Record<string, Field>>>;
export const isSignature = (f: Field) => f === 'contractorSignature' || f === 'consultantSignature';
export const targetOK = (f: Field, c: { k?: unknown; i?: unknown; v?: unknown }) => {
    if (c.k === 'f' || c.i === 'k') return false;
    if (isSignature(f)) return c.i === 'x' && (c.v == null || String(c.v).trim() === '' || String(c.v).trim() === '-');
    if (f === 'startDate') return c.i === 'd' || c.i === 'x';
    if (f === 'startTime') return c.i === 'h' || c.i === 'x';
    return c.i === 'x';
};
// In explicitly reviewed boxes, use the unobstructed portion of the actual signature cell.
// Fractions run from the logical start of the sheet, including right-to-left sheets.
const reviewedImageCells: { sheet: string; cell: string; field: SignatureField; start?: number; width?: number; formula?: string; sameRowArtwork?: boolean }[] = [
    { sheet: 'نموذج متابعة مخالفات الموقع', cell: 'E23', field: 'consultantSignature', start: .06, width: .38 },
    { sheet: 'صحيفة قياس للعدادات', cell: 'E35', field: 'consultantSignature', start: .06, width: .25 },
    { sheet: 'نموذج التفتيش على موقع', cell: 'D42', field: 'consultantSignature', start: .06, width: .28 },
    { sheet: 'LV Pre-commissioning', cell: 'G27', field: 'contractorSignature', formula: "='تسليم  موقع'!F21" },
    { sheet: 'تسليم  موقع', cell: 'F23', field: 'consultantSignature', start: .06, width: 0.3 },
    { sheet: 'أعمال الحفر وتمديد الكوابل', cell: 'B39', field: 'consultantSignature', start: .06, width: 0.46 },
    { sheet: 'نموذج لوحة التوزيع', cell: 'E27', field: 'consultantSignature', start: .06, width: 0.48 },
    { sheet: 'نموذج وصلات اللحام و النهاية', cell: 'A42', field: 'consultantSignature', start: .06, width: 0.46 },
    { sheet: 'نموذج تركيب عداد', cell: 'F21', field: 'consultantSignature', start: .06, width: 0.26 },
    { sheet: 'نموذج إجراء رقم ( 190 )', cell: 'F19', field: 'contractorSignature', start: .06, width: 0.42, formula: "='تسليم  موقع'!F21" },
    { sheet: 'نموذج إجراء رقم ( 190 )', cell: 'F21', field: 'consultantSignature', start: .06, width: 0.42 },
    { sheet: 'قائمة فحص السلامة ', cell: 'E32', field: 'consultantSignature', start: .06, width: 0.22 },
    { sheet: 'قائمة فحص السلامة ', cell: 'E34', field: 'contractorSignature', start: .06, width: 0.22, formula: "='تسليم  موقع'!F21" },
    { sheet: 'قواعد المحطات', cell: 'E19', field: 'consultantSignature', start: .06, width: 0.39 },
    { sheet: 'نموذج فحص محطة التوزيع', cell: 'F45', field: 'consultantSignature', start: .06, width: 0.36 },
    { sheet: 'نموذج تأريض المحطات', cell: 'E22', field: 'consultantSignature', start: .06, width: 0.32 },
    { sheet: 'نموذج القياس', cell: 'F44', field: 'contractorSignature', start: .06, width: 0.34, formula: "='تسليم  موقع'!F21" },
    { sheet: 'نموذج القياس', cell: 'F46', field: 'consultantSignature', start: .06, width: 0.34 },
    { sheet: 'نموذج القياس الاضافي', cell: 'F44', field: 'contractorSignature', start: .06, width: 0.34, formula: "='تسليم  موقع'!F21" },
    { sheet: 'نموذج القياس الاضافي', cell: 'F46', field: 'consultantSignature', start: .06, width: 0.34 },
    { sheet: 'نموذج القياس المعتمد', cell: 'O23', field: 'contractorSignature', start: .06, width: 0.30, sameRowArtwork: true, formula: "='تسليم  موقع'!F21" },
    { sheet: 'نموذج القياس المعتمد', cell: 'O25', field: 'consultantSignature', start: .06, width: 0.30, sameRowArtwork: true },
    { sheet: 'برنامج العمل اليومي للاستشاري', cell: 'I35', field: 'consultantSignature', start: .06, width: 0.28 },
    { sheet: 'برنامج العمل اليومي للمقاول', cell: 'I24', field: 'consultantSignature', start: .06, width: 0.32 },
    { sheet: 'برنامج العمل الاسبوعي للمقاول', cell: 'G31', field: 'consultantSignature', start: .06, width: 0.37, formula: "='تسليم  موقع'!F23" },
    { sheet: 'Termination Quality Checklist', cell: 'C39', field: 'consultantSignature', start: .06, width: 0.37 },
    { sheet: 'LV Pre-commissioning', cell: 'C27', field: 'consultantSignature', start: .06, width: 0.41 },
];
function signatureZone(sheet: Sheet, c: Sheet['cells'][number], field: SignatureField) {
    const addr = address(`${c.c + sheet.c0},${c.r + sheet.r0}`);
    const specific = regionalSignatureZones(sheet).find(t => t.cell === addr && t.field === field) ?? reviewedImageCells.find(t => t.sheet === sheet.orig && t.cell === addr && t.field === field);
    const valid = specific ? (specific.formula ? c.k === 'f' && c.v === specific.formula : c.k !== 'f' && c.i !== 'k' && (c.v == null || c.v === '' || c.v === '-')) : targetOK(field, c);
    if (!valid) return;
    const start = specific?.start ?? .04, width = specific?.width ?? .92;
    const sum = (sizes: number[], from: number, to: number) => sizes.slice(from, to).reduce((a, b) => a + b, 0);
    const x = sum(sheet.cw, 0, c.c), y = sum(sheet.rh, 0, c.r);
    const w = sum(sheet.cw, c.c, c.c + c.cs), h = sum(sheet.rh, c.r, c.r + c.rs);
    const blocked = sheet.imgs.some(appearance => {
        const im = appearance as { k: string; x: number; y: number; w: number; h: number; rot?: number };
        if (im.k === 'r' || !im.w || !im.h) return false;
        const angle = (im.rot || 0) * Math.PI / 180;
        const bw = Math.abs(Math.cos(angle) * im.w) + Math.abs(Math.sin(angle) * im.h);
        const bh = Math.abs(Math.sin(angle) * im.w) + Math.abs(Math.cos(angle) * im.h);
        const bx = im.x + (im.w - bw) / 2, by = im.y + (im.h - bh) / 2;
        const gap = specific?.width ? 8 : 0;
        return x + w * start - gap < bx + bw && x + w * (start + width) + gap > bx &&
            ((specific?.width !== undefined && !specific?.sameRowArtwork) || (y + h * .17 < by + bh && y + h * .83 > by));
    });
    if (!blocked) return { start, width };
}
export function consultantPlacement(sheet:Sheet, mark:string) {
    const reviewed=regionalSignatureZones(sheet).find(t=>t.field==='consultantSignature') ?? reviewedImageCells.find(t=>t.sheet===sheet.orig&&t.field==='consultantSignature');
    if(!reviewed)return;
    const cell=sheet.cells.find(c=>address(`${c.c+sheet.c0},${c.r+sheet.r0}`)===reviewed.cell);
    if(!cell)return;
    const zone=signatureZone(sheet,cell,'consultantSignature');
    if(zone)return {key:`${cell.c+sheet.c0},${cell.r+sheet.r0}`,placement:{...zone,url:mark,label:fields.consultantSignature}};
}
export function address(key: string) {
    const [col, row] = key.split(',').map(Number); let out = '';
    for (let n = col; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + (n - 1) % 26) + out;
    return out + row;
}
// New orders and individually added templates take a mapping snapshot. Existing
// forms keep their previous mapping.
export function configuredOrderLinks(usingSheets: Sheet[] = SHEETS, mapping: {destinations:{sheet:string;cell:string;field:string}[]} = setup): Links {
    const result: Links = {};
    for (const link of mapping.destinations) {
        if (!Object.prototype.hasOwnProperty.call(fields, link.field)) throw new Error(`Unknown order field: ${link.field}`);
        const field = link.field as Field;
        const sheet = usingSheets.find(s => s.orig === link.sheet);
        if (!sheet) throw new Error(`Unknown template: ${link.sheet}`);
        const c = sheet.cells.find(c => address(`${c.c + sheet.c0},${c.r + sheet.r0}`) === link.cell);
        if (!c || (isSignature(field) ? !signatureZone(sheet, c, field as SignatureField) : !targetOK(field, c))) throw new Error(`Incompatible order mapping: ${link.sheet} ! ${link.cell}`);
        const key = `${c.c + sheet.c0},${c.r + sheet.r0}`;
        const map = result[sheet.orig] ?? (result[sheet.orig] = {});
        if (map[key]) throw new Error(`Duplicate order mapping: ${link.sheet} ! ${link.cell}`);
        map[key] = field;
    }
    return result;
}
export const linkConfigVersion = setup.version;
const latinDigits = (v: string) => v.replace(/[٠-٩۰-۹]/g, c => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(c) % 10));
// Keep the code as text, so codes such as 007 do not become 7.
export function normalWorkType(input: string): string | null {
    const v = latinDigits(input.trim());
    return !v || /^[0-9]{3}$/.test(v) ? v : null;
}
export function normalDate(input: string): string | null {
    const v = latinDigits(input.trim());
    if (!v) return '';
    const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(v);
    const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(v);
    const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : dmy ? [+dmy[3], +dmy[2], +dmy[1]] : [0, 0, 0];
    const date = new Date(Date.UTC(y, m - 1, d));
    return y >= 1000 && date.getUTCFullYear() === y && date.getUTCMonth() + 1 === m && date.getUTCDate() === d
        ? `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}` : null;
}
export const asIso = (date: string) => normalDate(date)?.split('/').reverse().join('-') || '';
export function resolvedOrder(order?: { number: string; forms: { edits: Record<string, Record<string, string>>; details?: Details; links?: Links; autoSign?: SignatureAdjustments; addedTemplates?: AddedTemplate[] } }, sheets: Sheet[] = SHEETS) {
    const all: Record<string, string>[] = [];
    const signatures: Signatures[] = [];
    const linked: Partial<Record<string, Field>>[] = [];
    const referenceEdits: ReferenceEdits[] = [];
    const appended = order?.forms.addedTemplates ?? [];
    const baseLength = sheets.length - appended.length;
    for (const [i, sheet] of sheets.entries()) {
        const raw = order?.forms.edits[i] || {};
        const stored = order?.forms.links?.[sheet.orig];
        const edits: Record<string, string> = stored ? { ...raw } : raw;
        const sigs: Signatures = {};
        const valid: Partial<Record<string, Field>> = {};
        if (order && stored) for (const c of sheet.cells) {
            const key = `${c.c + sheet.c0},${c.r + sheet.r0}`;
            const field = stored[key];
            if (!field || !Object.prototype.hasOwnProperty.call(fields, field)) continue;
            const zone = isSignature(field) ? signatureZone(sheet, c, field as SignatureField) : undefined;
            if (isSignature(field) ? !zone : !targetOK(field, c)) continue;
            const value = field === 'number' ? order.number : order.forms.details?.[field];
            valid[key] = field;
            if (isSignature(field)) {
                const adjustment = order.forms.autoSign?.[sheet.orig]?.[key];
                if (zone && !adjustment?.removed && value?.startsWith('data:image/png;base64,') && (raw[key] == null || !raw[key].trim() || raw[key].trim() === '-')) sigs[key] = { url: value, ...zone, label: fields[field], adjustment };
            } else if (value !== undefined && (field !== 'permit' || value !== '')) edits[key] = value;
        }
        all.push(edits); signatures.push(sigs); linked.push(valid);

        // Workbook formulas in new forms may reference an older, manually filled
        // template. Use the add-time central mapping in this rendering only. No
        // original cell, formula, or link is modified; unset details fall back
        // to the original form or its workbook default.
        const overrides: ReferenceEdits = {};
        const refs = appended[i - baseLength]?.referenceLinks;
        if (order && refs) for (const source of sheets) {
            if (!refs[source.orig]) continue;
            for (const c of source.cells) {
                const key = `${c.c + source.c0},${c.r + source.r0}`;
                const field = refs[source.orig][key];
                if (!field || isSignature(field) || !targetOK(field, c)) continue;
                const value = field === 'number' ? order.number : order.forms.details?.[field];
                if (value !== undefined && (field !== 'permit' || value !== '')) (overrides[source.orig] ??= {})[key] = value;
            }
        }
        referenceEdits.push(overrides);
    }
    return { all, signatures, linked, referenceEdits };
}
