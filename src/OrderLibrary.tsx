import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Order } from './supabase';

export function FolderIcon() {
    return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;
}

const searchable = (s: string) => s.normalize('NFKC')
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0))
    .toLowerCase().replace(/\s+/g, ' ').trim();

export function OrderLibrary({ orders, currentId, onSelect, onClose }: {
    orders: Order[]; currentId: string; onSelect: (id: string) => void; onClose: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const closeButton = useRef<HTMLButtonElement>(null);
    const title = useId();
    const [query, setQuery] = useState('');
    useEffect(() => {
        dialog.current?.showModal();
        closeButton.current?.focus();
    }, []);
    const index = useMemo(() => orders.slice().reverse().map(order => {
        const details = order.forms.details;
        const caption = [details?.location, details?.contractor].filter(Boolean).join(' · ');
        return { order, caption, haystack: [order.number, details?.location, details?.contractor].filter(Boolean).map(s => searchable(s!)) };
    }), [orders]);
    const terms = searchable(query).split(' ').filter(Boolean);
    const results = index.filter(({ haystack }) => terms.every(t => haystack.some(s => s.includes(t))));
    return <dialog ref={dialog} className="wo-library" aria-labelledby={title}
        onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="wo-library-panel">
            <header className="wo-library-header">
                <div className="wo-library-title"><FolderIcon /><h2 id={title}>أوامر العمل</h2></div>
                <button ref={closeButton} type="button" className="wo-library-close" aria-label="إغلاق أوامر العمل" onClick={onClose}>×</button>
            </header>
            <div className="wo-library-filter">
                <label className="xl-sel"><span>ابحث في أوامر العمل</span>
                    <input className="xl-name" type="search" dir="auto" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} placeholder="رقم الأمر أو الموقع أو المقاول" />
                </label>
                <div className="wo-library-count" role="status">{terms.length ? `${results.length} نتيجة من ${orders.length}` : `${orders.length} أمر عمل`}</div>
            </div>
            <div className="wo-library-list">
                {results.length ? <ul>{results.map(({ order, caption }) => <li key={order.id}>
                    <button type="button" className="wo-library-order" aria-current={order.id === currentId ? 'true' : undefined} onClick={() => onSelect(order.id)}>
                        <span><b dir="auto">{order.number}</b>{caption && <small>{caption}</small>}</span><span aria-hidden="true">‹</span>
                    </button>
                </li>)}</ul> : <p>{orders.length ? 'لا توجد أوامر عمل مطابقة للبحث.' : 'لا توجد أوامر عمل محفوظة بعد.'}</p>}
            </div>
        </div>
    </dialog>;
}
