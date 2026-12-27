import React, { useEffect, useRef } from 'react';
import { makeEval, type Edits, type Sheet } from './Sheet';
import { fields, type ReferenceEdits } from './orderFields';
import type { Order } from './supabase';
import required from './regional-data/export-review-fields.json';
const labels: Record<string,string> = { ...fields, date:'التاريخ', engineer:'المهندس المشرف / المفتش', contractorEngineer:'مهندس المقاول', weekStart:'بداية الأسبوع', weekEnd:'نهاية الأسبوع' };
const present = (value: unknown, formula = false) => {
    const text = String(value ?? '').trim();
    return !!text && !/^[-\u2013\u2014ـ]+$/.test(text) && !(formula && text === '0');
};
type Missing = [string, string[]][];
export function missingForExport(order: Order, sheets: Sheet[], edits: Edits[], refs: ReferenceEdits[]): Missing {
    const basics = [!present(order.number) && fields.number, !present(order.forms.details?.kind) && fields.kind].filter(Boolean) as string[];
    const warnings: Missing = basics.length ? [['بيانات أمر العمل', basics]] : [];
    const byTemplate = required as Record<string,string[][]>;
    for (const ix of order.forms.list) {
        const sheet = sheets[ix]; if (!sheet) continue;
        const seen = new Set<string>();
        const evaluate = makeEval(edits, sheets, refs[ix]);
        for (const [key, field] of byTemplate[sheet.orig.trim()] || []) {
            const [col,row] = key.split(',').map(Number);
            const cell = sheet.cells.find(c => c.c + sheet.c0 === col && c.r + sheet.r0 === row);
            if (!cell || (!cell.i && cell.k !== 'f')) continue;
            const label = labels[field];
            if (label && !basics.includes(label) && !present(evaluate.get(ix,col,row), cell.k === 'f')) seen.add(label);
        }
        if (seen.size) warnings.push([sheet.name,[...seen]]);
    }
    return warnings;
}
export function ExportReview({ missing, onClose, onConfirm }: { missing: Missing; onClose: () => void; onConfirm: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const before = document.activeElement;
        dialog.current?.showModal();
        return () => { if (before instanceof HTMLElement && before.isConnected) before.focus(); };
    }, []);
    return <dialog dir="rtl" ref={dialog} className="wo-library aji-review-dialog" data-kind="export" aria-labelledby="export-review-title" onCancel={e=>{e.preventDefault();onClose();}}>
        <div className="wo-library-panel"><header className="wo-library-header"><h2 id="export-review-title">مراجعة البيانات قبل التصدير</h2><button type="button" className="wo-library-close" aria-label="إغلاق" onClick={onClose}>×</button></header>
        <p>هناك بيانات غير مكتملة في النماذج. يمكنك العودة لمراجعتها أو التصدير كما هي.</p>
        <ul>{missing.map(([name,labels], index)=><li key={index}><strong>{name}</strong><div>{labels.join('، ')}</div></li>)}</ul>
        <footer><button type="button" className="xl-pill" onClick={onClose}>رجوع للمراجعة</button><button type="button" className="xl-pill" onClick={onConfirm}>صدّر رغم النقص</button></footer></div>
    </dialog>;
}
