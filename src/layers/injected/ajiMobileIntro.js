function ajiMobileIntro(){
 // Use the original frames from the first paint, without creating a native video element.
 const [failed,setFailed]=_.useState(false),[phase,setPhase]=_.useState(`in`),finishing=_.useRef(false),fade=_.useRef(null),imageTimer=_.useRef(null);
 const finish=_.useCallback(()=>{if(finishing.current)return;finishing.current=true;clearTimeout(imageTimer.current);setPhase(`out`);fade.current=setTimeout(()=>setPhase(`gone`),600)},[]);
 _.useEffect(()=>{const bound=setTimeout(()=>{finishing.current=true;clearTimeout(imageTimer.current);clearTimeout(fade.current);setPhase(`gone`)},5800);return()=>{clearTimeout(bound);clearTimeout(fade.current);clearTimeout(imageTimer.current)}},[]);
 _.useEffect(()=>{if(!failed)return;const id=setTimeout(finish,2200);return()=>clearTimeout(id)},[failed,finish]);
 const imageLoaded=()=>{if(!finishing.current&&imageTimer.current===null)imageTimer.current=setTimeout(finish,3208)};
 return phase===`gone`?null:P.jsx(`div`,{className:`xl-splash ${phase}${failed?``:` vid`} aji-phone-startup`,"aria-hidden":`true`,children:failed?P.jsx(`img`,{className:`xl-splash-video aji-splash-static`,src:ajiSplashStatic,width:540,height:540,alt:``}):P.jsx(`img`,{className:`xl-splash-video`,src:ajiStartupFrames,width:384,height:384,alt:``,onLoad:imageLoaded,onError:()=>{if(!finishing.current)setFailed(true)}})});
}
