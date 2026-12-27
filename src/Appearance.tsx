import React,{useLayoutEffect,useState} from 'react';
const key='aji-forms:appearance:v1';
const sun='M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z';
const moon='M20.7 15.6A9 9 0 0 1 8.4 3.3a9 9 0 1 0 12.3 12.3z';
export function Appearance(){
    const [mode,setMode]=useState<'light'|'dark'>(()=>{try{return localStorage.getItem(key)==='dark'?'dark':'light';}catch{return 'light';}});
    useLayoutEffect(()=>{document.documentElement.dataset.ajiAppearance=mode;const meta=document.querySelector('meta[name="theme-color"]');meta?.setAttribute('content',mode==='dark'?'#171610':'#f7f4e9');},[mode]);
    return <div className="xl-appearance"><div role="group" aria-label="المظهر">{(['light','dark'] as const).map(value=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>{setMode(value);try{localStorage.setItem(key,value);}catch{}}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={value==='light'?sun:moon}/></svg> {value==='light'?'فاتح':'داكن'}</button>)}</div></div>;
}
