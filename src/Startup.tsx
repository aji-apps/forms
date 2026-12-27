import React, { useCallback, useEffect, useRef, useState } from 'react';
import assets from './introAssets.json';

export function Startup() {
    const [reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    const [mode, setMode] = useState<'still' | 'touch' | 'video'>(() => reduce ? 'still' : matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'video');
    const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in');
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const fade = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const done = useRef(false), video = useRef<HTMLVideoElement>(null);
    const finish = useCallback(() => {
        if (done.current) return;
        done.current = true; clearTimeout(timer.current); setPhase('out');
        fade.current = setTimeout(() => setPhase('gone'), 600);
    }, []);
    useEffect(() => () => { clearTimeout(timer.current); clearTimeout(fade.current); }, []);
    useEffect(() => {
        const bound = setTimeout(() => { done.current=true; clearTimeout(timer.current); clearTimeout(fade.current); setPhase('gone'); }, mode === 'touch' ? 5800 : 6800);
        const modeTimer = mode === 'still' ? setTimeout(finish, reduce ? 700 : 2200) : mode === 'video' ? setTimeout(() => {
            if (!video.current || video.current.readyState < 3) setMode('still');
        }, 2500) : undefined;
        return () => { clearTimeout(bound); clearTimeout(modeTimer); };
    }, [mode, reduce, finish]);
    if (phase === 'gone') return null;
    return <div className={`xl-splash ${phase}${mode === 'still' ? '' : ' vid'}${mode === 'touch' ? ' aji-phone-startup' : ''}`} aria-hidden="true">
        {mode === 'video' ? <video ref={video} className="xl-splash-video" src={assets.video} muted playsInline autoPlay preload="auto" onEnded={finish} onError={() => setMode('still')} onCanPlay={e => { void e.currentTarget.play().catch(() => setMode('still')); }} />
        : mode === 'touch' ? <img className="xl-splash-video" src={assets.touch} width={384} height={384} alt="" onLoad={() => { if (!done.current && !timer.current) timer.current = setTimeout(finish, 3208); }} onError={() => setMode('still')} />
        : <img className="xl-splash-video aji-splash-static" src={assets.still} width={540} height={540} alt="" />}
    </div>;
}
