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
