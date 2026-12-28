// Startup splash exactly as the live page shows it: an animated frame on touch
// devices (no native video element), the existing desktop intro otherwise.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Startup } from '../Startup';
import { ajiSplashStatic, ajiStartupFrames } from './aji-startup-assets';

export function AjiMobileIntro() {
    const [failed, setFailed] = useState(false);
    const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in');
    const finishing = useRef(false), fade = useRef<ReturnType<typeof setTimeout> | null>(null), imageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const finish = useCallback(() => {
        if (finishing.current) return;
        finishing.current = true;
        if (imageTimer.current) clearTimeout(imageTimer.current);
        setPhase('out');
        fade.current = setTimeout(() => setPhase('gone'), 600);
    }, []);
    useEffect(() => {
        const bound = setTimeout(() => {
            finishing.current = true;
            if (imageTimer.current) clearTimeout(imageTimer.current);
            if (fade.current) clearTimeout(fade.current);
            setPhase('gone');
        }, 5800);
        return () => { clearTimeout(bound); if (fade.current) clearTimeout(fade.current); if (imageTimer.current) clearTimeout(imageTimer.current); };
    }, []);
    useEffect(() => { if (!failed) return; const id = setTimeout(finish, 2200); return () => clearTimeout(id); }, [failed, finish]);
    const imageLoaded = () => { if (!finishing.current && imageTimer.current === null) imageTimer.current = setTimeout(finish, 3208); };
    if (phase === 'gone') return null;
    return <div className={`xl-splash ${phase}${failed ? '' : ' vid'} aji-phone-startup`} aria-hidden="true">
        {failed
            ? <img className="xl-splash-video aji-splash-static" src={ajiSplashStatic} width={540} height={540} alt="" />
            : <img className="xl-splash-video" src={ajiStartupFrames} width={384} height={384} alt="" onLoad={imageLoaded} onError={() => { if (!finishing.current) setFailed(true); }} />}
    </div>;
}

export function AjiStartup() {
    const touch = typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return touch && !reduce ? <AjiMobileIntro /> : <Startup />;
}
