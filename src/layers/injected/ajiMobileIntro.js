function ajiMobileIntro(){
 // Use the original frames from the first paint, without creating a native video element.
 const [failed,setFailed]=_.useState(false),[phase,setPhase]=_.useState(`in`),finishing=_.useRef(false),fade=_.useRef(null),imageTimer=_.useRef(null);
 const finish=_.useCallback(()=>{if(finishing.current)return;finishing.current=true;clearTimeout(imageTimer.current);setPhase(`out`);fade.current=setTimeout(()=>setPhase(`gone`),600)},[]);
 _.useEffect(()=>{const bound=setTimeout(()=>{finishing.current=true;clearTimeout(imageTimer.current);clearTimeout(fade.current);setPhase(`gone`)},5800);return()=>{clearTimeout(bound);clearTimeout(fade.current);clearTimeout(imageTimer.current)}},[]);
 _.useEffect(()=>{if(!failed)return;const id=setTimeout(finish,2200);return()=>clearTimeout(id)},[failed,finish]);
 const imageLoaded=()=>{if(!finishing.current&&imageTimer.current===null)imageTimer.current=setTimeout(finish,3208)};
 return phase===`gone`?null:P.jsx(`div`,{className:`xl-splash ${phase}${failed?``:` vid`} aji-phone-startup`,"aria-hidden":`true`,children:failed?P.jsx(`img`,{className:`xl-splash-video aji-splash-static`,src:ajiSplashStatic,width:540,height:540,alt:``}):P.jsx(`img`,{className:`xl-splash-video`,src:ajiStartupFrames,width:384,height:384,alt:``,onLoad:imageLoaded,onError:()=>{if(!finishing.current)setFailed(true)}})});
}
function ajiStartup(){return P.jsx(window.matchMedia(`(hover: none) and (pointer: coarse)`).matches&&!window.matchMedia(`(prefers-reduced-motion: reduce)`).matches?ajiMobileIntro:oC,{})}
// Compiled into the pinned AJi Pages module only for isolated review.
const amStatusName='aji_maintenance_status';
const amChangeName='aji_admin_set_maintenance';
let amState=null, amReadSequence=0, amAccepted=0, amMount=null;
const amListeners=new Set();
const amH=P.jsx, amHs=P.jsxs;
const amFormat=s=>s&&typeof s.active==='boolean'&&Number.isSafeInteger(s.version)&&s.version>=0;
function amPublish(s){window.__amRaw=s;if(!amFormat(s)||amState&&s.version<amState.version)return false;amState=Object.freeze({active:s.active,version:s.version,admin:s.admin===true});if(!s.active&&amMount){const mount=amMount;amMount=null;mount();}for(const fn of amListeners)fn(amState);return true;}
async function amRead(){const serial=++amReadSequence;
 try{const {data:s,error}=await hp.rpc(amStatusName).abortSignal(AbortSignal.timeout(6500));if(error)throw Error('Status not available');if(!amFormat(s))throw Error('Unexpected state');if(serial>=amAccepted){amAccepted=serial;amPublish(s);}return amState;}
 catch(e){window.__amErr=String(e&&e.message||e);if(serial>=amAccepted)for(const fn of amListeners)fn(amState);return null;}
}
function amUseStatus(){const [state,setState]=_.useState(amState);_.useEffect(()=>{amListeners.add(setState);setState(amState);return ()=>amListeners.delete(setState)},[]);return state;}
function amControls({client=hp,rescue=false}){
 const state=amUseStatus(),[pending,confirm]=_.useState(null),[busy,setBusy]=_.useState(false),[error,setError]=_.useState('');const working=_.useRef(false);
 if(!rescue&&(!state||state.admin!==true))return null;
 async function apply(){if(working.current||pending===null||!state||state.active===pending)return;working.current=true;setBusy(true);setError('');const prev=state;const action=pending;
  try{const {data,error}=await client.rpc(amChangeName,{requested_active:action,expected_version:prev.version,request_ref:crypto.randomUUID()});if(error||!amFormat(data)||data.active!==action||data.version<=prev.version)throw Error('Mutation unconfirmed');amPublish(data);confirm(null);}
  catch{const observed=await amRead();confirm(null);setError(observed?.active===action?'الحالة المطلوبة ظاهرة الآن.':'لم نتأكد من تغيير الوضع. تحقّق من الحالة قبل المحاولة مرة أخرى.');}
  finally{working.current=false;setBusy(false);}
 }
 return amHs('section',{className:'am-controls','aria-label':'صيانة البرنامج',children:[
  amHs('div',{className:'am-controls-heading',children:[amH('h3',{children:'صيانة البرنامج'}),amH('span',{className:'am-pill','data-active':state?.active===true?'true':'false',role:'status',children:state?state.active?'الصيانة مفعّلة':'البرنامج يعمل':'جارٍ التحقق من الحالة…'})]}),
  amH('p',{children:'ينطبق على البرنامج كله، وليس على الإدارة المختارة فقط.'}),
  pending===null?amHs('div',{className:'am-actions',children:[amH('button',{type:'button',className:'am-stop',disabled:!state||state.active||busy||rescue,onClick:()=>{setError('');confirm(true);},children:'تفعيل وضع الصيانة'}),amH('button',{type:'button',className:'am-start',disabled:!state||!state.active||busy,onClick:()=>{setError('');confirm(false);},children:'إعادة تشغيل البرنامج'})]}):amHs('div',{className:'am-confirm',children:[amH('p',{children:pending?'سيتوقف التسجيل والعمل على الأوامر. الحسابات وأوامر العمل المحفوظة تبقى كما هي، لكن التعديلات أو المرفقات التي لم يكتمل حفظها قد لا تصل. تأكّد أولًا أن المستخدمين أنهوا الحفظ.':'سيعود التطبيق للعمل للمستخدمين الحاليين، ويعود التسجيل حسب الإعدادات المعتادة.'}),amHs('div',{className:'am-actions',children:[amH('button',{type:'button',className:pending?'am-stop':'am-start',disabled:busy,onClick:()=>void apply(),children:busy?'جارٍ التنفيذ…':pending?'تأكيد تفعيل الصيانة':'تأكيد إعادة التشغيل'}),amH('button',{type:'button',className:'am-plain',disabled:busy,onClick:()=>confirm(null),children:'إلغاء'})]})]}),
  error&&amH('p',{className:'am-error',role:'alert',children:error})]});
}
function amRescue(){
 const [client]=_.useState(()=>tp(op,sp,{auth:{storageKey:cp+'-maintenance-admin-memory',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}));
 const [opened,setOpened]=_.useState(false),[stage,setStage]=_.useState('start'),[email,setEmail]=_.useState(''),[password,setPassword]=_.useState(''),[code,setCode]=_.useState(''),[factor,setFactor]=_.useState(''),[issue,setIssue]=_.useState(''),[busy,setBusy]=_.useState(false);const lock=_.useRef(false);
 async function step(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setIssue('');try{
  if(stage==='start'){const {error}=await client.auth.signInWithPassword({email:email.trim(),password});setPassword('');if(error)throw Error('Unavailable');}
  else if(stage==='mfa'){const {error}=await client.auth.mfa.challengeAndVerify({factorId:factor,code});setCode('');if(error)throw Error('Unavailable');}
  const gate=await client.rpc('aji_admin_status');
  if(!gate.error&&gate.data?.state==='ready'){setStage('ready');return;}
  if(!gate.error&&gate.data?.state==='verify'&&typeof gate.data.factorId==='string'&&stage==='start'){setFactor(gate.data.factorId);setStage('mfa');return;}
  throw Error('Not authorized');
 }catch{setIssue(stage==='mfa'?'تعذّر التحقق من الرمز. جرّب الرمز الحالي.':'تعذّر التحقق من حساب الإدارة.');}
 finally{lock.current=false;setBusy(false);}}
 if(!opened)return amH('button',{type:'button',className:'am-plain am-admin-entry',onClick:()=>setOpened(true),children:'دخول الإدارة'});
 if(stage==='ready')return amH(amControls,{client,rescue:true});
 return amHs('form',{className:'am-rescue-form',onSubmit:e=>void step(e),children:[
  amH('h2',{children:stage==='start'?'دخول الإدارة':'التحقق بخطوتين'}),
  stage==='start'?amHs(P.Fragment,{children:[amHs('label',{children:['البريد الإلكتروني',amH('input',{type:'email',dir:'ltr',autoComplete:'username',required:true,value:email,onChange:e=>setEmail(e.target.value),disabled:busy})]}),amHs('label',{children:['كلمة المرور',amH('input',{type:'password',dir:'ltr',autoComplete:'current-password',required:true,value:password,onChange:e=>setPassword(e.target.value),disabled:busy})]})]}):amHs('label',{children:['رمز تطبيق المصادقة',amH('input',{type:'text',dir:'ltr',inputMode:'numeric',autoComplete:'one-time-code',required:true,maxLength:6,minLength:6,value:code,onChange:e=>setCode(e.target.value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/\D/g,'').slice(0,6)),disabled:busy})]}),
  issue&&amH('p',{role:'alert',className:'am-error',children:issue}),
  amH('button',{type:'submit',className:'am-start',disabled:busy,children:busy?'جارٍ التحقق…':stage==='start'?'متابعة':'تحقق'})]});
}
function amDisplay(){const state=amUseStatus(),modal=_.useRef(null);const blocked=!state||state.active;
 _.useLayoutEffect(()=>{const node=modal.current;if(blocked&&node&&!node.open)node.showModal();if(!blocked&&node?.open)node.close();const app=document.getElementById('root');app.inert=blocked;},[blocked]);
 return amH('dialog',{ref:modal,className:'am-full','aria-labelledby':'am-heading',onCancel:e=>e.preventDefault(),children:amHs('main',{className:'am-card',children:[
  amHs('header',{children:[amH('img',{src:'./aji-180.png',alt:'AJi',width:44,height:44}),amH('span',{children:'نماذج أوامر العمل'})]}),
  amHs('section',{className:'am-pagebody',children:[amH('span',{className:'am-pill','data-active':'true',children:state?'صيانة مؤقتة':'الحالة غير مؤكدة'}),amH('h1',{id:'am-heading',children:state?'البرنامج تحت التحديث':'جارٍ التحقق من حالة البرنامج…'}),amH('p',{children:state?'الخدمة متوقفة مؤقتًا. حساباتكم وأوامر العمل المحفوظة ستبقى كما هي.':'إذا طال الانتظار، تحقّق من اتصالك وحاول مرة أخرى.'}),state&&state.active?amH(amRescue,{}):amH('button',{type:'button',className:'am-plain am-admin-entry',onClick:()=>void amRead(),children:'إعادة المحاولة'})]})]})});
}
function amBoot(mount){amMount=mount;const display=document.createElement('div');display.id='aji-maintenance-layer';document.body.append(display);v.createRoot(display).render(amH(amDisplay,{}));void amRead();const status=()=>{if(document.visibilityState==='visible')void amRead();};window.addEventListener('focus',status);window.addEventListener('online',status);document.addEventListener('visibilitychange',status);setInterval(status,30000);
 setInterval(()=>{if(document.querySelector('dialog.aji-admin-dialog[open]'))void amRead();},2500);}

amBoot(()=>v.createRoot(document.getElementById(`root`)).render(P.jsx(function(){let[e,t]=_.useState(CS);_.useLayoutEffect(()=>{document.documentElement.dataset.ajiAppearance=e},[e]);let n=e=>{t(e);try{localStorage.setItem(SS,e)}catch{}},[r,i]=_.useState(void 0),[a,o]=_.useState(ip?ap?`invalid`:`checking`:null);_.useEffect(()=>{let{data:e}=hp.auth.onAuthStateChange((e,t)=>{ip&&e===`PASSWORD_RECOVERY`&&t&&o(`valid`),i(t)});hp.auth.getSession().then(({data:e})=>i(e.session));let t=ip?window.setTimeout(()=>o(e=>e===`checking`?`invalid`:e),5e3):void 0;return()=>{e.subscription.unsubscribe(),t!==void 0&&clearTimeout(t)}},[]),_.useEffect(()=>{if(!ip&&r)try{r9(fp,r)}catch{}},[r]);let s=a?P.jsx(`div`,{className:`xl-card`,children:P.jsx(oS,{status:a,onExit:async()=>{a===`valid`&&await hp.auth.signOut({scope:`local`});let e=new URL(window.location.href);e.searchParams.delete(`recovery`),e.hash=``,window.location.replace(e.pathname+e.search)}})}):r===void 0?P.jsx(`div`,{className:`xl-app`,children:P.jsx(`p`,{className:`xl-saved`,children:`…`})}):P.jsx(`div`,{className:`xl-card`,children:r?P.jsx(aC,{session:r,appearance:e,onAppearance:n},r.user.id):P.jsx(eC,{appearance:e,onAppearance:n})});return P.jsxs(P.Fragment,{children:[!a&&P.jsx(ajiStartup,{}),s]})},{})));
