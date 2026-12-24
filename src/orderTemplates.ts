import SHEETS from './sheets.json';
import PRIOR_TEMPLATE_SHEETS from './sheets-legacy.json';
import DEC24_TEMPLATE_SHEETS from './sheets-20261224.json';
import type { Sheet } from './Sheet';
import type { Links } from './orderFields';

export const CURRENT_TEMPLATE_REVISION = 2026122402;
export type AddedTemplate = { revision: number; orig: string; referenceLinks: Links };
type Catalog = { templateRevision?: number; addedTemplates?: AddedTemplate[] };
const snapshots: Record<number, Sheet[]> = {
    20261224: DEC24_TEMPLATE_SHEETS as Sheet[],
    2026122402: SHEETS,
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

// The Additional Measurement form is a rename, not another copy of old work.
const identity = (orig: string) => orig === 'نموذج القياس الاضافي' ? 'نموذج القياس' : orig;
export function availableAdditions(sheets: Sheet[]): Sheet[] {
    const pinned = new Set(sheets.map(s => identity(s.orig)));
    return SHEETS.filter(s => !pinned.has(identity(s.orig)));
}
