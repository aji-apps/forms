import SHEETS from './sheets.json';
import PRIOR_TEMPLATE_SHEETS from './sheets-legacy.json';
import DEC24_TEMPLATE_SHEETS from './sheets-20261224.json';
import checkboxDefaults from './checkboxDefaults.json';
import type { Edits, Sheet } from './Sheet';
import type { Links } from './orderFields';
import { catalogFor, regionalCatalogForSheet } from './regions';

export const CURRENT_TEMPLATE_REVISION = 2026122402;
export type AddedTemplate = { revision: number; orig: string; referenceLinks: Links };
type Catalog = { templateRevision?: number; addedTemplates?: AddedTemplate[] };
const snapshots: Record<number, Sheet[]> = {
    20261224: DEC24_TEMPLATE_SHEETS as Sheet[],
    2026122402: SHEETS,
    [catalogFor('riyadh').revision]: catalogFor('riyadh').sheets,
    [catalogFor('riyadh_suburbs').revision]: catalogFor('riyadh_suburbs').sheets,
};
export const baseTemplateSheets = (forms?: Catalog): Sheet[] =>
    snapshots[forms?.templateRevision] ?? PRIOR_TEMPLATE_SHEETS as Sheet[];

// Keep each original index as-is. New sheets get permanent append-only slots and
// resolve against the release they were added from, even if removed and re-added.
export function templateSheets(forms?: Catalog): Sheet[] {
    const base = baseTemplateSheets(forms);
    return base.concat((forms?.addedTemplates ?? []).map(ref => {
        const sheet = snapshots[ref.revision]?.find(s => s.orig === ref.orig);
        if (!sheet) throw new Error('Missing saved template: ' + ref.orig);
        return sheet;
    }));
}

// Only seed new selections. Existing forms store their own choices, including
// explicitly cleared boxes. Match the workbook coordinates to the pinned sheet.
export function seedCheckboxDefaults(edits: Record<string, Edits>, index: number, sheet: Sheet): Record<string, Edits> {
    const keys = (regionalCatalogForSheet(sheet)?.checkboxDefaults ?? checkboxDefaults as Record<string, string[]>)[sheet.orig];
    if (edits[index] !== undefined || !keys?.length) return edits;
    const marks = new Set(keys);
    const entries: Edits = {};
    for (const c of sheet.cells) {
        const key = `${c.c + sheet.c0},${c.r + sheet.r0}`;
        if (c.i === 'k' && marks.has(key)) entries[key] = '1';
    }
    return Object.keys(entries).length ? { ...edits, [index]: entries } : edits;
}

// The Additional Measurement form is a rename, not another copy of old work.
const identity = (orig: string) => orig === 'نموذج القياس الاضافي' ? 'نموذج القياس' : orig;
export function availableAdditions(sheets: Sheet[], current: Sheet[] = SHEETS): Sheet[] {
    const pinned = new Set(sheets.map(s => identity(s.orig)));
    return current.filter(s => !pinned.has(identity(s.orig)));
}
