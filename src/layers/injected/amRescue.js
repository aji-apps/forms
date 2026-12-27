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
