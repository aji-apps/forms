function amDisplay(){const state=amUseStatus(),modal=_.useRef(null);const blocked=!state||state.active;
 _.useLayoutEffect(()=>{const node=modal.current;if(blocked&&node&&!node.open)node.showModal();if(!blocked&&node?.open)node.close();const app=document.getElementById('root');app.inert=blocked;},[blocked]);
 return amH('dialog',{ref:modal,className:'am-full','aria-labelledby':'am-heading',onCancel:e=>e.preventDefault(),children:amHs('main',{className:'am-card',children:[
  amHs('header',{children:[amH('img',{src:'./aji-180.png',alt:'AJi',width:44,height:44}),amH('span',{children:'نماذج أوامر العمل'})]}),
  amHs('section',{className:'am-pagebody',children:[amH('span',{className:'am-pill','data-active':'true',children:state?'صيانة مؤقتة':'الحالة غير مؤكدة'}),amH('h1',{id:'am-heading',children:state?'البرنامج تحت التحديث':'جارٍ التحقق من حالة البرنامج…'}),amH('p',{children:state?'الخدمة متوقفة مؤقتًا. حساباتكم وأوامر العمل المحفوظة ستبقى كما هي.':'إذا طال الانتظار، تحقّق من اتصالك وحاول مرة أخرى.'}),state&&state.active?amH(amRescue,{}):amH('button',{type:'button',className:'am-plain am-admin-entry',onClick:()=>void amRead(),children:'إعادة المحاولة'})]})]})});
}
