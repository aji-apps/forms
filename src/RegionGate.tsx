import React from 'react';
import { isRegion, regionNames, type Region } from './regions';

export function RegionGate({ value, onChange, disabled }: { value: Region | ''; onChange: (region: Region) => void; disabled: boolean }) {
    return <section className="aji-region-gate" aria-label="اختيار الإدارة">
        <label><span>الإدارة</span><select aria-label="الإدارة" className="aji-state-select aji-region-control" value={value} disabled={disabled}
            onChange={event => { const next = event.currentTarget.value; if (isRegion(next)) onChange(next); }}>
            <option value="" disabled>اختر الإدارة</option>
            {Object.entries(regionNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
    </section>;
}
