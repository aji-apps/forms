import riyadh from './regional-data/riyadh-catalog.json';
import suburbs from './regional-data/suburbs-catalog.json';
import zones from './regional-data/signature-zones.json';
import type { Sheet } from './Sheet';

export const regionNames = { riyadh: 'الرياض', riyadh_suburbs: 'ضواحي الرياض' } as const;
export type Region = keyof typeof regionNames;
export type Catalog = {
    revision: number;
    sheets: Sheet[];
    mapping: { version: number; destinations: { field: string; cell: string; sheet: string }[] };
    checkboxDefaults: Record<string, string[]>;
};
export const isRegion = (value: string): value is Region => Object.prototype.hasOwnProperty.call(regionNames, value);
export const regionOf = (forms?: { archiveRegion?: string }): Region =>
    forms?.archiveRegion === 'riyadh_suburbs' ? 'riyadh_suburbs' : 'riyadh';
const catalogs: Record<Region, Catalog> = {
    riyadh: riyadh as unknown as Catalog,
    riyadh_suburbs: suburbs as unknown as Catalog,
};
export const catalogFor = (region: Region): Catalog => catalogs[region];
const regionalBySheet = new WeakMap<Sheet, Catalog>();
for (const catalog of Object.values(catalogs)) {
    for (const sheet of catalog.sheets) regionalBySheet.set(sheet, catalog);
}
export const regionalCatalogForSheet = (sheet: Sheet) => regionalBySheet.get(sheet);
export const regionalSignatureZones = (sheet: Sheet) => {
    const regional = regionalCatalogForSheet(sheet);
    if (!regional) return [];
    const byRevision = zones as Record<string,Record<string,{cell:string;field:string;start:number;width:number;sameRowArtwork:boolean;formula?:string}[]>>;
    return byRevision[regional.revision]?.[sheet.orig] ?? [];
};
export const displayOrderNumber = (number: string, kind?: string) => {
    const type = String(kind || '').trim();
    return type ? `${type} - ${number}` : number;
};
