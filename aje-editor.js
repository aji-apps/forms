/* AJi attachment image editor (muse-editor branch).
   Icon-only professional editor for attachment images.
   Wiring: <script src="./aje-editor.js"></script> before </body> in index.html.
   Saving REPLACES the original attachment in Supabase Storage: the first
   original is backed up to <user>/_aji_backups/<order>/, the edited copy is
   uploaded as <ts>_edited_<name>, and only then is the original deleted.
   A restore button on edited attachments brings the true original back.
   No external requests, libraries or keys: storage calls go to the same
   Supabase origin parsed from the image URL, with the session token read
   from localStorage at runtime. */
(function(){var s=document.createElement('style');s.textContent=`
.xl-atts figure{position:relative}
.aje-editbtn{position:absolute;top:8px;left:8px;z-index:5;width:40px;height:40px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:#e0ad3b;color:#171204;display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.35);padding:0}
.aje-editbtn svg{width:20px;height:20px}
.aje-editbtn:active{transform:scale(.92)}
.aje-capbtn{margin-inline-start:6px;padding:4px 12px;border-radius:999px;border:1px solid #e0ad3b;background:#e0ad3b;color:#171204;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.aje-capbtn.aje-restore{background:transparent;color:#8a6a14}
.aje-capbtn:disabled{opacity:.5;cursor:wait}
#aje-root{position:fixed;inset:0;z-index:99999;background:#0a0a0c;color:#f5f5f7;display:none;flex-direction:column;font-family:-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",sans-serif;direction:ltr}
#aje-root.open{display:flex}
#aje-top{height:58px;flex:0 0 58px;display:flex;align-items:center;gap:4px;padding:6px 10px;background:linear-gradient(#17171b,#101013);border-bottom:1px solid #2a2a30}
.aje-ibtn{width:42px;height:42px;border:0;border-radius:12px;background:transparent;color:#f5f5f7;display:grid;place-items:center;cursor:pointer}
.aje-ibtn svg{width:23px;height:23px}
.aje-ibtn.on{background:#2a2a30;color:#f4c95d}
.aje-ibtn:disabled{opacity:.28}
.aje-sp{flex:1}
#aje-save{width:44px;height:44px;border-radius:50%;background:#e0ad3b;color:#141005;border:0;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 16px rgba(224,173,59,.35)}
#aje-save svg{width:24px;height:24px}
#aje-stage{flex:1;position:relative;overflow:hidden;background:radial-gradient(120% 90% at 50% 30%,#1b1b1f 0,#0a0a0c 70%);touch-action:none}
#aje-wrap{position:absolute;left:50%;top:50%;transform-origin:center}
#aje-photo{display:block;width:100%;height:100%;user-select:none;-webkit-user-drag:none}
#aje-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.85) 100%);opacity:0}
#aje-draw{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#aje-crop{position:absolute;inset:0;display:none}
#aje-crop .aje-dim{position:absolute;background:rgba(0,0,0,.62);pointer-events:none}
#aje-frame{position:absolute;border:1.5px solid rgba(255,255,255,.95);box-shadow:0 0 0 1px rgba(0,0,0,.4);cursor:move;touch-action:none}
#aje-frame .aje-g{position:absolute;background:rgba(255,255,255,.45);pointer-events:none}
#aje-frame .aje-h{position:absolute;width:30px;height:30px;border:0 solid #fff;touch-action:none}
.aje-h.tl{top:-3px;left:-3px;border-top-width:4px;border-left-width:4px;border-top-left-radius:6px;cursor:nwse-resize}
.aje-h.tr{top:-3px;right:-3px;border-top-width:4px;border-right-width:4px;border-top-right-radius:6px;cursor:nesw-resize}
.aje-h.bl{bottom:-3px;left:-3px;border-bottom-width:4px;border-left-width:4px;border-bottom-left-radius:6px;cursor:nesw-resize}
.aje-h.br{bottom:-3px;right:-3px;border-bottom-width:4px;border-right-width:4px;border-bottom-right-radius:6px;cursor:nwse-resize}
#aje-zoom{position:absolute;left:12px;bottom:12px;z-index:20;display:flex;gap:6px}
.aje-chip{height:34px;min-width:34px;padding:0 9px;border-radius:17px;border:1px solid #2a2a30;background:rgba(20,20,23,.85);color:#f5f5f7;display:grid;place-items:center;cursor:pointer;font-size:12.5px;font-weight:600}
.aje-chip svg{width:18px;height:18px}
.aje-chip.on{color:#f4c95d;border-color:#e0ad3b}
#aje-panel{flex:0 0 auto;background:#141417;border-top:1px solid #2a2a30;padding:10px 12px 8px;min-height:150px}
.aje-pane{display:flex;flex-direction:column;gap:10px}
.aje-row{display:flex;align-items:center;gap:6px}
.aje-row.aje-scroll{overflow-x:auto;scrollbar-width:none;padding:5px 3px}
.aje-row.aje-scroll::-webkit-scrollbar{display:none}
.aje-tool{flex:0 0 auto;width:52px;height:52px;border-radius:16px;border:1px solid transparent;background:#1d1d21;color:#d8d8de;display:grid;place-items:center;cursor:pointer;padding:0}
.aje-tool svg{width:25px;height:25px}
.aje-tool.on{background:#e0ad3b;color:#171204}
.aje-ratio{flex:0 0 auto;height:52px;min-width:56px;padding:0 10px;border-radius:16px;border:1px solid transparent;background:#1d1d21;color:#d8d8de;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;font-size:12px;font-weight:700}
.aje-ratio svg{width:22px;height:22px}
.aje-ratio .aje-box{border:1.8px solid currentColor;border-radius:2px}
.aje-ratio.on{background:#e0ad3b;color:#171204}
.aje-sliderow{display:flex;align-items:center;gap:10px;padding:2px}
.aje-sliderow .aje-sic{color:#9a9aa3;display:grid;place-items:center;width:26px}
.aje-sliderow .aje-sic svg{width:21px;height:21px}
.aje-sliderow .aje-val{min-width:44px;text-align:center;font-size:13px;font-weight:700;color:#f4c95d}
#aje-root input[type=range]{flex:1;-webkit-appearance:none;appearance:none;height:30px;background:transparent;cursor:pointer}
#aje-root input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,#e0ad3b var(--p,50%),#33333a var(--p,50%))}
#aje-root input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-10px;border-radius:50%;background:#fff;border:2px solid #e0ad3b}
#aje-root input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:#33333a}
#aje-root input[type=range]::-moz-range-progress{height:4px;border-radius:2px;background:#e0ad3b}
#aje-root input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid #e0ad3b}
.aje-sw{flex:0 0 auto;width:34px;height:34px;border-radius:50%;border:2px solid rgba(255,255,255,.25);cursor:pointer;padding:0}
.aje-sw.on{border-color:#fff;transform:scale(1.14);box-shadow:0 0 0 2px #0a0a0c,0 0 0 4px #e0ad3b}
.aje-sw.aje-custom{background:conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);position:relative;overflow:hidden}
.aje-sw.aje-custom input{position:absolute;inset:-10px;opacity:0;cursor:pointer}
.aje-dotprev{flex:0 0 auto;display:grid;place-items:center;width:34px;height:34px}
.aje-dotprev i{display:block;border-radius:50%}
.aje-fthumb{flex:0 0 auto;width:62px;cursor:pointer}
.aje-fthumb img{width:62px;height:62px;object-fit:cover;border-radius:14px;border:2px solid transparent;display:block}
.aje-fthumb.on img{border-color:#e0ad3b}
#aje-nav{flex:0 0 76px;background:#101013;border-top:1px solid #2a2a30;display:flex;align-items:flex-start;justify-content:space-around;padding:9px 8px calc(8px + env(safe-area-inset-bottom))}
.aje-navb{width:62px;height:56px;border:0;border-radius:18px;background:transparent;color:#9a9aa3;display:grid;place-items:center;cursor:pointer;padding:0}
.aje-navb svg{width:27px;height:27px}
.aje-navb.on{color:#171204;background:#e0ad3b}

/* grid / list switch (added in review) */
.aje-layoutbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0 6px}
.aje-layoutbar .aje-layoutlabel{font-size:13px;color:#6b6648}
.aje-layoutbar .aje-seg{width:40px;height:32px;border:1px solid #e0ad3b;background:#fff;color:#8a6412;border-radius:9px;font-size:15px;line-height:1;cursor:pointer}
.aje-layoutbar .aje-seg.on{background:#e0ad3b;color:#171204}
/* grid thumbnails + enlarged view */
.aje-lightbox{position:fixed;inset:0;background:rgba(10,10,12,.94);display:none;place-items:center;z-index:99999;cursor:zoom-out}
.aje-lightbox.open{display:grid}
.aje-lightbox img{max-width:96vw;max-height:92vh;object-fit:contain;border-radius:8px}
.aje-lightbox .aje-lbhint{position:absolute;bottom:18px;left:0;right:0;text-align:center;color:#d9d2bd;font-size:12px}
.xl-atts[data-aje-layout="list"]{grid-template-columns:1fr}
.xl-atts[data-aje-layout="grid"]{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.xl-atts[data-aje-layout="grid"]>h3,.xl-atts[data-aje-layout="grid"]>.aje-layoutbar,
.xl-atts[data-aje-layout="grid"]>p,.xl-atts[data-aje-layout="grid"]>button,
.xl-atts[data-aje-layout="grid"]>label,.xl-atts[data-aje-layout="grid"]>input{grid-column:1/-1}
.xl-atts[data-aje-layout="grid"] figure img{width:100%;height:104px;object-fit:cover;border-radius:10px;border:1px solid #e6dfae}
.xl-atts[data-aje-layout="grid"] figure{display:block}
.xl-atts[data-aje-layout="grid"] figcaption{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;font-size:11px;min-width:0}
.xl-atts[data-aje-layout="grid"] figcaption span{flex:1 1 100%;font-size:11px;line-height:1.35;white-space:normal;word-break:break-word;overflow-wrap:anywhere;text-align:right}
.xl-atts[data-aje-layout="grid"] figcaption button,.xl-atts[data-aje-layout="grid"] .aje-capbtn{width:auto;min-width:0;white-space:nowrap;padding:3px 9px;font-size:11px}
.xl-atts[data-aje-layout="grid"] .aje-editbtn{width:30px;height:30px;top:6px;left:6px}
.xl-atts[data-aje-layout="list"] figure{grid-template-columns:104px 1fr;align-items:center;gap:12px}
.xl-atts[data-aje-layout="list"] figure img{width:104px;height:78px;object-fit:cover}
.xl-atts[data-aje-layout="list"] .aje-editbtn{display:none}
.xl-atts[data-aje-layout="list"] figcaption{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:flex-start}
.xl-atts[data-aje-layout="list"] figcaption span{flex:1 1 100%;font-size:13px}
.xl-atts[data-aje-layout="list"] .aje-capbtn,.xl-atts[data-aje-layout="list"] figcaption button{width:auto;padding:4px 12px;font-size:12px}
`;document.head.append(s);})();

(function(){
"use strict";
var P={
x:'<path d="M6 6l12 12M18 6L6 18"/>',undo:'<path d="M8 5L4 9l4 4"/><path d="M4 9h9a7 7 0 0 1 0 14h-3"/>',
redo:'<path d="M16 5l4 4-4 4"/><path d="M20 9h-9a7 7 0 0 0 0 14h3"/>',
eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
reset:'<path d="M4.5 8.5A8.5 8.5 0 1 1 3.6 14"/><path d="M3.5 3.8v5h5"/>',check:'<path d="M4.5 12.5l5 5L20 6.5"/>',
crop:'<path d="M6 2.5v15h15"/><path d="M2.5 6h15v15"/>',
sliders:'<path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="12" r="2.2"/><circle cx="18" cy="17" r="2.2"/>',
wand:'<path d="M5 19L15.5 8.5"/><path d="M17.5 3.5v3M16 5h3M20.5 9v2.4M19.3 10.2h2.4M14 3v2M13 4h2"/>',
pen:'<path d="M16.5 4.5l3 3L8 19l-4.2 1.2L5 16Z"/><path d="M14.5 6.5l3 3"/>',
type:'<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
rotL:'<path d="M4.5 9A8.5 8.5 0 1 1 3.6 15"/><path d="M3.8 3.8v5.4h5.4"/>',
rotR:'<path d="M19.5 9A8.5 8.5 0 1 0 20.4 15"/><path d="M20.2 3.8v5.4h-5.4"/>',
flipH:'<path d="M12 3.5v17" stroke-dasharray="3 3"/><path d="M9.5 7L4.5 12l5 5Z"/><path d="M14.5 7l5 5-5 5Z"/>',
flipV:'<path d="M3.5 12h17" stroke-dasharray="3 3"/><path d="M7 9.5L12 4.5l5 5Z"/><path d="M7 14.5l5 5 5-5Z"/>',
fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
grid:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>',
lock:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
angle:'<path d="M3.5 20.5h17"/><path d="M3.5 20.5L18 8"/><path d="M8.5 20.5a5.5 5.5 0 0 0-1-3.6"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/>',
contrast:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/>',
grayic:'<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3"/><path d="M6 6h6v12H6z" fill="currentColor" stroke="none"/><path d="M15 8.5h3M15 12h3M15 15.5h3"/>',
drop:'<path d="M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z"/>',
exposure:'<circle cx="12" cy="12" r="4.5"/><path d="M12 10v4M10 12h4M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2"/>',
temp:'<path d="M10 4a2 2 0 0 1 4 0v9.3a4.5 4.5 0 1 1-4 0Z"/><circle cx="12" cy="17.5" r="1.8" fill="currentColor" stroke="none"/>',
high:'<path d="M12 20V7M7 11l5-5 5 5"/><path d="M4.5 3.5h15"/>',shad:'<path d="M12 4v13M7 13l5 5 5-5"/><path d="M4.5 20.5h15"/>',
sharp:'<path d="M12 3.5L20 20H4Z"/><path d="M12 3.5V20"/>',
vig:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><ellipse cx="12" cy="12" rx="5" ry="3.6"/>',
marker:'<path d="M14 4l6 6-8.5 8.5H5.5V12Z"/><path d="M12 6l6 6M4 21.5h16"/>',
eraser:'<path d="M15.5 4.5l4 4L11 17H6.5L3.8 14.3a1.8 1.8 0 0 1 0-2.5Z"/><path d="M8 20.5h12.5"/>',
arrow:'<path d="M4.5 19.5L18 6"/><path d="M9.5 5.5H18.5v9"/>',line:'<path d="M5 19L19 5"/>',
rect:'<rect x="4" y="6" width="16" height="12" rx="1.5"/>',circle:'<circle cx="12" cy="12" r="8"/>',
pin:'<path d="M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 12 3.5 6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
blur:'<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1" opacity=".45"/><rect x="4" y="13" width="7" height="7" rx="1" opacity=".45"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
hand:'<path d="M8.5 12V6a1.6 1.6 0 0 1 3.2 0v5V4.8a1.6 1.6 0 0 1 3.2 0V11V6a1.6 1.6 0 0 1 3.2 0v7.5c0 4-2.6 7-6.3 7S6 17.8 4.9 14.6L3.6 11c-.3-1 .8-1.9 1.7-1.3l1.5 1V7.5a1.6 1.6 0 0 1 1.7-1.5Z"/>',
bold:'<path d="M7 4.5h6.5a4 4 0 0 1 0 8H7Z"/><path d="M7 12.5h7.5a4 4 0 0 1 0 8H7Z"/>',
bgfill:'<rect x="3.5" y="6" width="17" height="12" rx="6"/><path d="M8 12h8"/>',
align:'<path d="M4 6h16M7 10.5h10M4 15h16M7 19.5h10"/>',
minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',
chevL:'<path d="M14.5 5.5L8 12l6.5 6.5"/>',chevR:'<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
layers:'<path d="M12 3.5L21 8l-9 4.5L3 8Z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"/>'};
function ic(n,w){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round">'+P[n]+'</svg>';}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;}
var COLORS=['#ff3b30','#ff9500','#ffcc00','#34c759','#0a84ff','#bf5af2','#ffffff','#000000'];
var root,stage,wrap,photo,vigEl,cv,ctx,cropEl,panel,nav,bUndo,bRedo,bEye,bZoom,bGrid,bPrev,bNext,bSaveBtn;
var S,srcImg=null,srcName='',targetInput=null,undoStack=[],redoStack=[];
var curFig=null,curInfo=null,curBlobUrl=null,baseline='',saving=false;
function freshState(){return{mode:'crop',tool:'pen',color:'#ff3b30',width:5,pin:1,rot:0,flipX:1,flipY:1,straight:0,
 ratio:null,ratioLock:false,grid:true,zoom:1,offX:0,offY:0,frame:null,
 adj:{bright:0,contrast:0,sat:0,gray:0,expo:0,temp:0,high:0,shad:0,sharp:0,vig:0},
 preset:{b:100,c:100,s:100,sep:0,hue:0,gray:0},intensity:100,adjKey:'bright',font:30,bold:true,textBg:true};}
function build(){
 if(root)return;
 root=el('div');root.id='aje-root';
 var top=el('div');top.id='aje-top';
 var bX=el('button','aje-ibtn',ic('x'));bX.title='إغلاق';
 bUndo=el('button','aje-ibtn',ic('undo'));bUndo.title='تراجع';
 bRedo=el('button','aje-ibtn',ic('redo'));bRedo.title='إعادة';
 bEye=el('button','aje-ibtn',ic('eye'));bEye.title='مقارنة بالأصل — اضغط مطوّلًا';
 var bReset=el('button','aje-ibtn',ic('reset'));bReset.title='إعادة تعيين';
 var bSave=el('button','',ic('check',2.4));bSave.id='aje-save';bSave.title='حفظ واستبدال الأصل';bSaveBtn=bSave;
 bPrev=el('button','aje-ibtn',ic('chevR'));bPrev.title='الصورة السابقة';
 bNext=el('button','aje-ibtn',ic('chevL'));bNext.title='الصورة التالية';
 top.append(bX,bPrev,bNext,el('div','aje-sp'),bUndo,bRedo,bEye,bReset,bSave);
 stage=el('div');stage.id='aje-stage';
 wrap=el('div');wrap.id='aje-wrap';
 photo=el('img');photo.id='aje-photo';photo.alt='';
 vigEl=el('div');vigEl.id='aje-vig';
 cv=el('canvas');cv.id='aje-draw';ctx=cv.getContext('2d');
 wrap.append(photo,vigEl,cv);
 cropEl=el('div');cropEl.id='aje-crop';
 var zc=el('div');zc.id='aje-zoom';
 var bMinus=el('button','aje-chip',ic('minus'));bZoom=el('button','aje-chip','100%');
 var bPlus=el('button','aje-chip',ic('plus'));bGrid=el('button','aje-chip on',ic('grid'));
 zc.append(bMinus,bZoom,bPlus,bGrid);
 stage.append(wrap,cropEl,zc);
 panel=el('div');panel.id='aje-panel';
 nav=el('div');nav.id='aje-nav';
 root.append(top,stage,panel,nav);
 document.body.append(root);
 bX.onclick=function(){if(!isDirty()||confirm('إغلاق المحرّر دون حفظ التعديلات؟'))close();};
 bPrev.onclick=function(){navigate(-1);};
 bNext.onclick=function(){navigate(1);};
 bReset.onclick=function(){var keep=S.mode;S=freshState();S.mode=keep;undoStack=[];redoStack=[];syncUndo();layout(true);buildPanel();markBaseline();};
 bSave.onclick=save;
 bUndo.onclick=function(){if(!undoStack.length)return;redoStack.push(cv.toDataURL());restore(undoStack.pop());syncUndo();};
 bRedo.onclick=function(){if(!redoStack.length)return;undoStack.push(cv.toDataURL());restore(redoStack.pop());syncUndo();};
 function hold(on){photo.style.filter=on?'none':'';cv.style.opacity=on?0:1;vigEl.style.opacity=on?0:Math.max(0,S.adj.vig)/100;if(!on)applyFilter();bEye.classList.toggle('on',on);}
 bEye.onpointerdown=function(){hold(true);};bEye.onpointerup=bEye.onpointerleave=function(){hold(false);};
 bMinus.onclick=function(){setZoom(S.zoom-.25);};bPlus.onclick=function(){setZoom(S.zoom+.25);};
 bZoom.onclick=function(){setZoom(1);};
 bGrid.onclick=function(){S.grid=!S.grid;bGrid.classList.toggle('on',S.grid);drawCrop();};
 var MODES=[['crop','crop','قص وتدوير'],['adjust','sliders','ضبط'],['filters','wand','فلاتر'],['markup','pen','رسم وتعليم'],['text','type','نص']];
 MODES.forEach(function(m){var b=el('button','aje-navb',ic(m[1]));b.title=m[2];b.dataset.mode=m[0];
  b.onclick=function(){S.mode=m[0];syncNav();buildPanel();drawCrop();};nav.append(b);});
 bindDraw();bindFrameDrag();
 addEventListener('resize',function(){if(root.classList.contains('open'))layout(false);});
}
function syncNav(){Array.prototype.forEach.call(nav.children,function(b){b.classList.toggle('on',b.dataset.mode===S.mode);});}
function dispSize(){var W=stage.clientWidth,H=stage.clientHeight,ar=srcImg.naturalWidth/srcImg.naturalHeight;
 var w=Math.min(W-28,(H-28)*ar),h=w/ar;return{w:w*S.zoom,h:h*S.zoom};}
function center(){return{x:stage.clientWidth/2+S.offX,y:stage.clientHeight/2+S.offY};}
function layout(resetFrame){
 if(!srcImg)return;
 var d=dispSize();
 wrap.style.width=d.w+'px';wrap.style.height=d.h+'px';
 var c=center();
 wrap.style.left=c.x+'px';wrap.style.top=c.y+'px';
 wrap.style.transform='translate(-50%,-50%) rotate('+(S.rot+S.straight)+'deg) scale('+S.flipX+','+S.flipY+')';
 var bw=Math.max(2,Math.round(d.w*2)),bh=Math.max(2,Math.round(d.h*2));
 if(cv.width!==bw||cv.height!==bh){
  var old=null;
  if(cv.dataset.init&&cv.width>2){old=el('canvas');old.width=cv.width;old.height=cv.height;old.getContext('2d').drawImage(cv,0,0);}
  cv.dataset.init=1;cv.width=bw;cv.height=bh;ctx.setTransform(2,0,0,2,0,0);
  if(old)ctx.drawImage(old,0,0,d.w,d.h);
 }
 if(resetFrame||!S.frame)S.frame={x:c.x-d.w/2,y:c.y-d.h/2,w:d.w,h:d.h};
 applyFilter();drawCrop();
}
function setZoom(z){S.zoom=Math.min(3,Math.max(.4,z));bZoom.textContent=Math.round(S.zoom*100)+'%';layout(false);}
function filterStr(){var a=S.adj,p=S.preset,k=S.intensity/100;
 var b=(100+(p.b-100)*k)+a.bright+a.expo*0.7+a.high*0.25+a.shad*0.15;
 var c=(100+(p.c-100)*k)+a.contrast+a.sharp*0.35;
 var s=Math.max(0,(100+(p.s-100)*k)+a.sat);
 var sep=Math.min(100,p.sep*k+Math.max(0,a.temp)*0.6);
 var hue=p.hue*k-Math.min(0,a.temp)*0.35;
 var gray=Math.max(0,Math.min(100,p.gray*k+(a.gray||0)));
 return 'brightness('+b+'%) contrast('+c+'%) saturate('+s+'%) sepia('+sep+'%) hue-rotate('+hue+'deg) grayscale('+gray+'%)';}
function applyFilter(){photo.style.filter=filterStr();vigEl.style.opacity=Math.max(0,S.adj.vig)/100;}
function drawCrop(){
 cropEl.innerHTML='';
 cropEl.style.display=S.mode==='crop'?'block':'none';
 if(S.mode!=='crop'||!S.frame)return;
 var W=stage.clientWidth,H=stage.clientHeight,f=S.frame;
 [[0,0,W,f.y],[0,f.y+f.h,W,H-f.y-f.h],[0,f.y,f.x,f.h],[f.x+f.w,f.y,W-f.x-f.w,f.h]].forEach(function(d){
  var e=el('div','aje-dim');e.style.cssText='left:'+d[0]+'px;top:'+d[1]+'px;width:'+Math.max(0,d[2])+'px;height:'+Math.max(0,d[3])+'px';cropEl.append(e);});
 var fr=el('div');fr.id='aje-frame';
 fr.style.cssText='left:'+f.x+'px;top:'+f.y+'px;width:'+f.w+'px;height:'+f.h+'px';
 if(S.grid)[1,2].forEach(function(i){
  var v=el('div','aje-g');v.style.cssText='left:'+(f.w*i/3)+'px;top:0;width:1px;height:100%';fr.append(v);
  var hz=el('div','aje-g');hz.style.cssText='top:'+(f.h*i/3)+'px;left:0;height:1px;width:100%';fr.append(hz);});
 ['tl','tr','bl','br'].forEach(function(k){var h=el('div','aje-h '+k);h.dataset.corner=k;fr.append(h);});
 cropEl.append(fr);
}
function bindFrameDrag(){
 var drag=null;
 cropEl.addEventListener('pointerdown',function(e){
  if(S.mode!=='crop')return;
  var corner=e.target.dataset&&e.target.dataset.corner;
  drag={corner:corner||'move',sx:e.clientX,sy:e.clientY,f:Object.assign({},S.frame)};
  cropEl.setPointerCapture(e.pointerId);e.preventDefault();
 });
 cropEl.addEventListener('pointermove',function(e){
  if(!drag)return;
  var dx=e.clientX-drag.sx,dy=e.clientY-drag.sy,f=Object.assign({},drag.f),W=stage.clientWidth,H=stage.clientHeight;
  if(drag.corner==='move'){f.x+=dx;f.y+=dy;}
  else{
   if(drag.corner.indexOf('l')>-1){f.x+=dx;f.w-=dx;}
   if(drag.corner.indexOf('r')>-1){f.w+=dx;}
   if(drag.corner.indexOf('t')>-1){f.y+=dy;f.h-=dy;}
   if(drag.corner.indexOf('b')>-1){f.h+=dy;}
   if(S.ratioLock&&S.ratio){f.h=f.w/S.ratio;if(drag.corner.indexOf('t')>-1)f.y=drag.f.y+drag.f.h-f.h;}
  }
  f.w=Math.max(50,f.w);f.h=Math.max(50,f.h);
  f.x=Math.min(Math.max(0,f.x),W-50);f.y=Math.min(Math.max(0,f.y),H-50);
  f.w=Math.min(f.w,W-f.x);f.h=Math.min(f.h,H-f.y);
  S.frame=f;drawCrop();
 });
 cropEl.addEventListener('pointerup',function(){drag=null;});
}
function sliderRow(icon,min,max,val,fmt,on){
 var r=el('div','aje-sliderow');r.append(el('div','aje-sic',ic(icon)));
 var inp=el('input');inp.type='range';inp.min=min;inp.max=max;inp.value=val;
 var v=el('div','aje-val',fmt(val));
 function paint(){inp.style.setProperty('--p',((inp.value-min)/(max-min)*100)+'%');}
 paint();inp.oninput=function(){paint();v.textContent=fmt(+inp.value);on(+inp.value);};
 r.append(inp,v);return r;
}
function toolBtn(icon,title,on){var b=el('button','aje-tool',ic(icon));b.title=title;b.onclick=function(){on(b);};return b;}
function colorRow(){
 var r=el('div','aje-row aje-scroll');
 COLORS.forEach(function(c){var b=el('button','aje-sw'+(S.color===c?' on':''));b.style.background=c;b.title=c;
  b.onclick=function(){S.color=c;buildPanel();};r.append(b);});
 var cust=el('label','aje-sw aje-custom');cust.title='لون مخصص';
 var inp=el('input');inp.type='color';inp.value='#e0ad3b';
 inp.oninput=function(){S.color=inp.value;};inp.onchange=function(){buildPanel();};
 cust.append(inp);r.append(cust);return r;
}
function buildPanel(){
 panel.innerHTML='';var pane=el('div','aje-pane');
 if(S.mode==='crop'){
  var r1=el('div','aje-row aje-scroll');
  [[null,'حر'],[1,'1:1'],[4/5,'4:5'],[3/4,'3:4'],[16/9,'16:9'],[9/16,'9:16'],[3/2,'3:2']].forEach(function(it){
   var ratio=it[0],label=it[1];
   var b=el('button','aje-ratio'+(S.ratio===ratio?' on':''));
   if(ratio===null)b.innerHTML=ic('fit');
   else{var w=ratio>=1?26:Math.round(20*ratio),h=ratio>=1?Math.round(26/ratio):20;
    b.innerHTML='<span class="aje-box" style="width:'+w+'px;height:'+h+'px"></span>'+label;}
   b.title=ratio===null?'قص حر':'نسبة '+label;
   b.onclick=function(){S.ratio=ratio;S.ratioLock=!!ratio;
    if(ratio){var d=dispSize(),c=center(),fw=Math.min(d.w,d.h*ratio),fh=fw/ratio;
     S.frame={x:c.x-fw/2,y:c.y-fh/2,w:fw,h:fh};}
    buildPanel();drawCrop();};
   r1.append(b);});
  var r2=el('div','aje-row');
  var lock=toolBtn('lock','قفل النسبة',function(b){S.ratioLock=!S.ratioLock;b.classList.toggle('on',S.ratioLock);});
  if(S.ratioLock)lock.classList.add('on');
  r2.append(toolBtn('rotL','تدوير يسار',function(){S.rot-=90;layout(false);}),
   toolBtn('rotR','تدوير يمين',function(){S.rot+=90;layout(false);}),
   toolBtn('flipH','قلب أفقي',function(){S.flipX*=-1;layout(false);}),
   toolBtn('flipV','قلب عمودي',function(){S.flipY*=-1;layout(false);}),
   toolBtn('fit','ملاءمة',function(){S.offX=0;S.offY=0;setZoom(1);layout(true);}),lock);
  pane.append(r1,r2,sliderRow('angle',-45,45,S.straight,function(v){return (v>0?'+':'')+v+'°';},
   function(v){S.straight=v;layout(false);inscribedFrame();drawCrop();}));
 }
 if(S.mode==='adjust'){
  var items=[['bright','sun','السطوع'],['contrast','contrast','التباين'],['sat','drop','تشبّع اللون'],
   ['gray','grayic','تدرج رمادي'],['expo','exposure','التعرّض'],['temp','temp','حرارة اللون'],
   ['high','high','الإضاءات'],['shad','shad','الظلال'],['sharp','sharp','الحدّة'],['vig','vig','التظليل الجانبي']];
  var r=el('div','aje-row aje-scroll');
  items.forEach(function(it){var b=toolBtn(it[1],it[2],function(){S.adjKey=it[0];buildPanel();});
   if(S.adjKey===it[0])b.classList.add('on');r.append(b);});
  var cur=items.filter(function(i){return i[0]===S.adjKey;})[0];
  var r2=el('div','aje-row');
  r2.append(toolBtn('wand','تحسين تلقائي',function(){autoEnhance();buildPanel();applyFilter();}),
   toolBtn('reset','تصفير الضبط',function(){
    Object.keys(S.adj).forEach(function(k){S.adj[k]=0;});buildPanel();applyFilter();}));
  pane.append(r,sliderRow(cur[1],-100,100,S.adj[S.adjKey],
   function(v){return (v>0?'+':'')+v;},function(v){S.adj[S.adjKey]=v;applyFilter();}),r2);
 }
 if(S.mode==='filters'){
  var presets=[['أصلي',{b:100,c:100,s:100,sep:0,hue:0,gray:0}],['حيوي',{b:104,c:118,s:140,sep:0,hue:0,gray:0}],
   ['دافئ',{b:105,c:108,s:118,sep:38,hue:-6,gray:0}],['بارد',{b:102,c:110,s:105,sep:0,hue:10,gray:0}],
   ['ميداني',{b:108,c:124,s:92,sep:10,hue:0,gray:0}],['باهت',{b:112,c:82,s:70,sep:14,hue:0,gray:0}],
   ['أبيض وأسود',{b:103,c:122,s:100,sep:0,hue:0,gray:100}],['قديم',{b:104,c:92,s:78,sep:62,hue:0,gray:0}]];
  var r=el('div','aje-row aje-scroll');
  presets.forEach(function(it){
   var t=el('div','aje-fthumb'+(JSON.stringify(S.preset)===JSON.stringify(it[1])?' on':''));t.title=it[0];
   var im=el('img');im.src=photo.src;var p=it[1];
   im.style.filter='brightness('+p.b+'%) contrast('+p.c+'%) saturate('+p.s+'%) sepia('+p.sep+'%) hue-rotate('+p.hue+'deg) grayscale('+p.gray+'%)';
   t.append(im);t.onclick=function(){S.preset=Object.assign({},p);buildPanel();applyFilter();};r.append(t);});
  pane.append(r,sliderRow('layers',0,100,S.intensity,function(v){return v+'%';},
   function(v){S.intensity=v;applyFilter();}));
 }
 if(S.mode==='markup'){
  var tools=[['pen','pen','قلم'],['marker','marker','قلم تحديد'],['eraser','eraser','ممحاة'],
   ['arrow','arrow','سهم'],['line','line','خط'],['rect','rect','مستطيل'],['circle','circle','دائرة'],
   ['pin','pin','دبوس مرقّم'],['blur','blur','تمويه / إخفاء'],['hand','hand','تحريك']];
  var r=el('div','aje-row aje-scroll');
  tools.forEach(function(it){var b=toolBtn(it[1],it[2],function(){S.tool=it[0];buildPanel();});
   if(S.tool===it[0])b.classList.add('on');r.append(b);});
  var dot=el('div','aje-dotprev'),di=el('i'),ds=Math.max(4,S.width*1.6);
  di.style.cssText='width:'+ds+'px;height:'+ds+'px;background:'+S.color;dot.append(di);
  var srow=sliderRow('pen',1,16,S.width,function(v){return v;},function(v){S.width=v;buildPanel();});
  srow.prepend(dot);
  pane.append(r,colorRow(),srow);
 }
 if(S.mode==='text'){
  var r=el('div','aje-row');
  var bold=toolBtn('bold','عريض',function(b){S.bold=!S.bold;b.classList.toggle('on',S.bold);});
  if(S.bold)bold.classList.add('on');
  var bg=toolBtn('bgfill','خلفية النص',function(b){S.textBg=!S.textBg;b.classList.toggle('on',S.textBg);});
  if(S.textBg)bg.classList.add('on');
  r.append(toolBtn('type','إضافة نص',function(){addText(null);}),bold,bg,
   toolBtn('align','محاذاة',function(b){b.classList.toggle('on');}),
   toolBtn('pin','دبوس مرقّم',function(){S.mode='markup';S.tool='pin';syncNav();buildPanel();drawCrop();}));
  pane.append(r,colorRow(),sliderRow('type',14,64,S.font,function(v){return v;},function(v){S.font=v;}));
 }
 panel.append(pane);
}
function pushUndo(){undoStack.push(cv.toDataURL());if(undoStack.length>40)undoStack.shift();redoStack=[];syncUndo();}
function restore(u){var i=new Image();i.onload=function(){var d=dispSize();
 ctx.clearRect(0,0,d.w,d.h);ctx.drawImage(i,0,0,d.w,d.h);};i.src=u;}
function syncUndo(){bUndo.disabled=!undoStack.length;bRedo.disabled=!redoStack.length;}
function toLocal(e){
 var r=stage.getBoundingClientRect(),c=center(),d=dispSize();
 var vx=e.clientX-r.left-c.x,vy=e.clientY-r.top-c.y;
 vx*=S.flipX;vy*=S.flipY;
 var a=-(S.rot+S.straight)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
 return{x:vx*cos-vy*sin+d.w/2,y:vx*sin+vy*cos+d.h/2};
}
function styleCtx(){ctx.strokeStyle=S.color;ctx.fillStyle=S.color;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.lineWidth=S.tool==='marker'?S.width*3.2:S.width;
 ctx.globalAlpha=S.tool==='marker'?.38:1;
 ctx.globalCompositeOperation=S.tool==='eraser'?'destination-out':'source-over';}
function arrowHead(a,b){var ang=Math.atan2(b.y-a.y,b.x-a.x),L=13+S.width*2.2;
 [2.65,-2.65].forEach(function(dd){ctx.beginPath();ctx.moveTo(b.x,b.y);
  ctx.lineTo(b.x+L*Math.cos(ang+dd),b.y+L*Math.sin(ang+dd));ctx.stroke();});}
function drawShape(a,b){
 styleCtx();ctx.beginPath();
 if(S.tool==='line'||S.tool==='arrow'){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();if(S.tool==='arrow')arrowHead(a,b);}
 else if(S.tool==='rect'){ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);}
 else if(S.tool==='circle'){ctx.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,7);ctx.stroke();}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
function drawPin(p){
 pushUndo();var r=15;
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.beginPath();ctx.moveTo(p.x-r*.62,p.y-r*.25);ctx.lineTo(p.x,p.y+8);ctx.lineTo(p.x+r*.62,p.y-r*.25);ctx.closePath();
 ctx.fillStyle=S.color;ctx.fill();
 ctx.beginPath();ctx.arc(p.x,p.y-r,r,0,7);ctx.fill();
 ctx.lineWidth=2.5;ctx.strokeStyle='#fff';ctx.stroke();
 ctx.save();ctx.translate(p.x,p.y-r+1);ctx.scale(S.flipX,S.flipY);
 ctx.fillStyle='#fff';ctx.font='700 16px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(S.pin++,0,0);ctx.restore();
}
function addText(at){
 var t=prompt('النص:');if(!t)return;pushUndo();
 var d=dispSize(),p=at||{x:d.w/2,y:d.h/2};
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.font=(S.bold?800:500)+' '+S.font+'px "Noto Sans Arabic",sans-serif';
 ctx.textAlign='center';ctx.textBaseline='middle';
 var w=ctx.measureText(t).width;
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(S.flipX,S.flipY);
 if(S.textBg){ctx.fillStyle='rgba(0,0,0,.62)';var h=S.font*1.5;
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(-w/2-14,-h/2,w+28,h,h/2);else ctx.rect(-w/2-14,-h/2,w+28,h);
  ctx.fill();}
 ctx.fillStyle=S.color==='#000000'?'#ffffff':S.color;ctx.fillText(t,0,1);ctx.restore();
}
function bindDraw(){
 var drawing=false,start=null,before=null,pan=null;
 cv.addEventListener('pointerdown',function(e){
  if(S.mode==='crop'||S.mode==='adjust'||S.mode==='filters')return;
  var p=toLocal(e);
  if(S.mode==='text'){addText(p);return;}
  if(S.tool==='hand'){pan={sx:e.clientX,sy:e.clientY,ox:S.offX,oy:S.offY};cv.setPointerCapture(e.pointerId);return;}
  if(S.tool==='pin'){drawPin(p);return;}
  drawing=true;start=p;before=cv.toDataURL();pushUndo();cv.setPointerCapture(e.pointerId);
  if(['pen','marker','eraser'].indexOf(S.tool)>-1){styleCtx();ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+.1,p.y+.1);ctx.stroke();}
  else if(S.tool==='blur'){stampMosaic(p);}
 });
 cv.addEventListener('pointermove',function(e){
  if(pan){S.offX=pan.ox+(e.clientX-pan.sx);S.offY=pan.oy+(e.clientY-pan.sy);layout(false);return;}
  if(!drawing)return;var p=toLocal(e),d=dispSize();
  if(['pen','marker','eraser'].indexOf(S.tool)>-1){styleCtx();ctx.lineTo(p.x,p.y);ctx.stroke();}
  else if(S.tool==='blur'){stampMosaic(p);}
  else{
   var img=new Image();
   img.onload=function(){ctx.clearRect(0,0,d.w,d.h);ctx.drawImage(img,0,0,d.w,d.h);drawShape(start,p);};
   img.src=before;
  }
 });
 cv.addEventListener('pointerup',function(){drawing=false;pan=null;ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';});
}
function renderBlob(cb){
 var d=dispSize(),f=S.frame||{x:center().x-d.w/2,y:center().y-d.h/2,w:d.w,h:d.h};
 var k=Math.min(srcImg.naturalWidth/d.w,2560/Math.max(f.w,f.h));
 k=Math.max(k,0.2);
 var out=el('canvas');out.width=Math.max(1,Math.round(f.w*k));out.height=Math.max(1,Math.round(f.h*k));
 var o=out.getContext('2d'),c=center();
 o.fillStyle='#000';o.fillRect(0,0,out.width,out.height);
 o.scale(k,k);o.translate(-f.x,-f.y);o.translate(c.x,c.y);
 o.rotate((S.rot+S.straight)*Math.PI/180);o.scale(S.flipX,S.flipY);
 try{o.filter=filterStr();}catch(e){}
 o.drawImage(srcImg,-d.w/2,-d.h/2,d.w,d.h);
 try{o.filter='none';}catch(e){}
 if(S.adj.vig>0){
  var g=o.createRadialGradient(0,0,Math.min(d.w,d.h)*.35,0,0,Math.max(d.w,d.h)*.72);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+(0.85*S.adj.vig/100)+')');
  o.fillStyle=g;o.fillRect(-d.w/2,-d.h/2,d.w,d.h);
 }
 o.drawImage(cv,-d.w/2,-d.h/2,d.w,d.h);
 sharpenCanvas(out,S.adj.sharp);
 out.toBlob(cb,'image/jpeg',0.92);
}
/* ---------- helpers: dirty state, straighten crop, auto enhance, mosaic ---------- */
function snapshotState(){
 var c=JSON.parse(JSON.stringify(S));delete c.mode;delete c.tool;delete c.color;delete c.width;
 delete c.adjKey;delete c.font;delete c.bold;delete c.textBg;delete c.grid;delete c.zoom;
 delete c.offX;delete c.offY;delete c.ratioLock;
 return JSON.stringify(c)+'|'+undoStack.length;
}
function markBaseline(){baseline=snapshotState();}
function isDirty(){return !!S&&snapshotState()!==baseline;}
function inscribedFrame(){
 /* Largest centered axis-aligned rectangle (same aspect as the photo) that
    fits inside the straightened photo, so no empty corners show. */
 if(!srcImg)return;
 var d=dispSize(),a=Math.abs(S.straight)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
 var k=d.w/d.h;
 var h=Math.min(d.w/(k*cos+sin),d.h/(k*sin+cos)),w=k*h,c=center();
 S.frame={x:c.x-w/2,y:c.y-h/2,w:w,h:h};
}
function autoEnhance(){
 /* Histogram levels: stretch luminance between the 2nd and 98th percentile. */
 try{
  var t=el('canvas');t.width=160;t.height=Math.max(1,Math.round(160*srcImg.naturalHeight/srcImg.naturalWidth));
  var g=t.getContext('2d');g.drawImage(srcImg,0,0,t.width,t.height);
  var d=g.getImageData(0,0,t.width,t.height).data,hist=new Array(256).fill(0),n=0,satSum=0;
  for(var i=0;i<d.length;i+=4){
   var lum=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);hist[lum]++;n++;
   var mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);
   satSum+=mx? (mx-mn)/mx:0;
  }
  function pct(q){var acc=0;for(var v=0;v<256;v++){acc+=hist[v];if(acc>=n*q)return v;}return 255;}
  var lo=pct(.02),hi=pct(.98),mean=0;
  for(var v2=0;v2<256;v2++)mean+=v2*hist[v2];mean/=n;
  var range=Math.max(40,hi-lo);
  S.adj.contrast=Math.max(-40,Math.min(60,Math.round((255/range-1)*70)));
  S.adj.bright=Math.max(-40,Math.min(40,Math.round((128-mean)*.35)));
  S.adj.high=hi>245?-18:0;S.adj.shad=lo<12?14:0;
  S.adj.sat=Math.max(0,Math.min(35,Math.round((.32-satSum/n)*70)));
  S.adj.sharp=Math.max(S.adj.sharp,18);
 }catch(e){
  Object.assign(S.adj,{bright:8,contrast:14,sat:16,sharp:20,high:-10,shad:12});
 }
}
function stampMosaic(p){
 var d=dispSize(),size=20+S.width*5,blocks=5;
 var sx=(p.x-size/2)/d.w*srcImg.naturalWidth,sy=(p.y-size/2)/d.h*srcImg.naturalHeight;
 var sw=size/d.w*srcImg.naturalWidth,sh=size/d.h*srcImg.naturalHeight;
 var t=el('canvas');t.width=blocks;t.height=blocks;
 var g=t.getContext('2d');g.imageSmoothingEnabled=true;
 try{g.drawImage(srcImg,sx,sy,sw,sh,0,0,blocks,blocks);}catch(e){return;}
 ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(t,p.x-size/2,p.y-size/2,size,size);
 ctx.restore();ctx.imageSmoothingEnabled=true;
}
function sharpenCanvas(out,amount){
 if(amount<=0)return;
 var w=out.width,h=out.height;if(w<3||h<3||w*h>9000000)return;
 var g=out.getContext('2d'),src=g.getImageData(0,0,w,h),dst=g.createImageData(w,h);
 var a=Math.min(1,amount/100)*.9,sd=src.data,dd=dst.data;
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var i=(y*w+x)*4;
  if(x===0||y===0||x===w-1||y===h-1){dd[i]=sd[i];dd[i+1]=sd[i+1];dd[i+2]=sd[i+2];dd[i+3]=sd[i+3];continue;}
  for(var ch=0;ch<3;ch++){
   var v=sd[i+ch]*(1+4*a)-a*(sd[i-4+ch]+sd[i+4+ch]+sd[i-w*4+ch]+sd[i+w*4+ch]);
   dd[i+ch]=v<0?0:v>255?255:v;
  }
  dd[i+3]=sd[i+3];
 }
 g.putImageData(dst,0,0);
}

/* ---------- Supabase storage (same origin, runtime session token) ---------- */
function parseStorageUrl(src){
 if(!src)return null;
 var m=String(src).match(/^(https?:\/\/[^/]+)\/storage\/v1\/object\/(?:public|sign|authenticated)\/attachments\/(.+?)(?:\?|#|$)/);
 if(!m)return null;
 var path;
 try{path=m[2].split('/').map(decodeURIComponent).join('/');}catch(e){path=m[2];}
 return infoFromPath(m[1],path);
}
function infoFromPath(origin,path){
 var parts=String(path).split('/').filter(Boolean);
 if(parts.length<3)return null;
 var name=parts[parts.length-1];
 var em=name.match(/^\d+_edited_(.+)$/);
 return{origin:origin,path:parts.join('/'),user:parts[0],order:parts[1],name:name,
  edited:!!em,displayed:name.replace(/^\d+_/,''),originalDisplayed:em?em[1]:name.replace(/^\d+_/,'')};
}
function figInfo(fig){
 var img=fig.querySelector('img');if(!img)return null;
 if(fig.dataset.ajeStorage&&fig.dataset.ajeOrigin)
  return infoFromPath(fig.dataset.ajeOrigin,fig.dataset.ajeStorage);
 return parseStorageUrl(img.src);
}
function sessionToken(userId){
 var found=[];
 try{
  for(var i=0;i<localStorage.length;i++){
   var k=localStorage.key(i);
   if(!k||k.indexOf('auth-token')<0)continue;
   try{
    var v=JSON.parse(localStorage.getItem(k));
    var sess=v&&(v.access_token?v:(v.currentSession||v.session||null));
    if(sess&&sess.access_token)found.push({token:sess.access_token,uid:sess.user&&sess.user.id});
   }catch(e){}
  }
 }catch(e){}
 for(var j=0;j<found.length;j++)if(userId&&found[j].uid===userId)return found[j].token;
 return found.length?found[0].token:null;
}
function runtimeApiKey(){
 /* Reuse the app's own publishable key already present in the page; no new key. */
 try{
  var m=document.documentElement.innerHTML.match(/sb_publishable_[A-Za-z0-9_-]+/);
  return m?m[0]:null;
 }catch(e){return null;}
}
function storageHeaders(info,extra){
 var token=sessionToken(info.user);
 if(!token)throw new Error('لا توجد جلسة مسجّلة. سجّل الدخول ثم حاول مرة أخرى.');
 var h={Authorization:'Bearer '+token};
 var key=runtimeApiKey();if(key)h.apikey=key;
 if(extra)Object.assign(h,extra);
 return h;
}
function encPath(path){return path.split('/').map(encodeURIComponent).join('/');}
function storageUrl(info,path){return info.origin+'/storage/v1/object/attachments/'+encPath(path);}
async function storageDownload(info,path){
 var r=await fetch(storageUrl(info,path),{headers:storageHeaders(info)});
 if(!r.ok)throw new Error('تعذّر تنزيل الصورة من التخزين ('+r.status+').');
 return r.blob();
}
async function storageUpload(info,path,blob){
 var r=await fetch(storageUrl(info,path),{method:'POST',
  headers:storageHeaders(info,{'Content-Type':blob.type||'image/jpeg','x-upsert':'false'}),
  body:blob});
 return r;
}
async function storageDelete(info,paths){
 var r=await fetch(info.origin+'/storage/v1/object/attachments',{method:'DELETE',
  headers:storageHeaders(info,{'Content-Type':'application/json'}),
  body:JSON.stringify({prefixes:paths})});
 if(!r.ok)throw new Error('تعذّر حذف الملف من التخزين ('+r.status+').');
 return r;
}
async function storageList(info,prefix){
 var r=await fetch(info.origin+'/storage/v1/object/list/attachments',{method:'POST',
  headers:storageHeaders(info,{'Content-Type':'application/json'}),
  body:JSON.stringify({prefix:prefix,limit:100,offset:0,sortBy:{column:'name',order:'asc'}})});
 if(!r.ok)throw new Error('تعذّر قراءة قائمة النسخ الاحتياطية ('+r.status+').');
 var rows=await r.json();
 return Array.isArray(rows)?rows:[];
}
function backupPrefix(info){return info.user+'/_aji_backups/'+info.order;}
async function findBackup(info){
 /* Backup keeps the first original's exact storage name; find it by the
    displayed original name so restore works after a page refresh. */
 var rows=await storageList(info,backupPrefix(info));
 var matches=rows.filter(function(r){
  return r&&r.name&&r.name.replace(/^\d+_/,'')===info.originalDisplayed;
 }).sort(function(a,b){return a.name<b.name?-1:1;});
 return matches.length?backupPrefix(info)+'/'+matches[0].name:null;
}

/* ---------- save: replace original, keep first-original backup ---------- */
function save(){
 if(saving)return;
 var info=curInfo||(curFig?figInfo(curFig):null);
 if(!info){alert('تعذّر تحديد مسار هذه الصورة في التخزين، فلم يتم الحفظ حتى لا تتكرر الصورة.');return;}
 saving=true;if(bSaveBtn)bSaveBtn.disabled=true;
 renderBlob(function(blob){
  if(!blob){saving=false;if(bSaveBtn)bSaveBtn.disabled=false;
   alert('تعذّر تجهيز الصورة المعدّلة. جرّب مرة أخرى.');return;}
  replaceOriginal(info,blob).then(function(newPath){
   saving=false;if(bSaveBtn)bSaveBtn.disabled=false;
   updateFigure(curFig,info,newPath,blob);
   close();
   alert('تم حفظ الصورة المعدّلة واستبدال الأصل. تقدر ترجّع الأصل بزر «استعادة الأصل».');
  }).catch(function(err){
   saving=false;if(bSaveBtn)bSaveBtn.disabled=false;
   alert('لم يتم الحفظ، والصورة الأصلية زي ما هي. '+(err&&err.message?err.message:''));
  });
 });
}
async function replaceOriginal(info,editedBlob){
 var editedName=Date.now()+'_edited_'+info.originalDisplayed;
 var editedPath=info.user+'/'+info.order+'/'+editedName;
 if(info.edited){
  /* Already edited: the first original must already be backed up.
     Never back up the edited version over it. */
  var existing=await findBackup(info);
  if(!existing)throw new Error('النسخة الاحتياطية للأصل غير موجودة، فتوقّف الحفظ حتى لا يضيع الأصل.');
 }else{
  var originalBlob=await storageDownload(info,info.path);
  var backupPath=backupPrefix(info)+'/'+info.name;
  var br=await storageUpload(info,backupPath,originalBlob);
  /* 400/409 = backup already exists (bucket rejects overwrite): continue. */
  if(!br.ok&&br.status!==400&&br.status!==409)
   throw new Error('تعذّر حفظ نسخة الأصل الاحتياطية ('+br.status+').');
 }
 var ur=await storageUpload(info,editedPath,editedBlob);
 if(!ur.ok)throw new Error('تعذّر رفع الصورة المعدّلة ('+ur.status+').');
 try{
  await storageDelete(info,[info.path]);
 }catch(e){
  try{await storageDelete(info,[editedPath]);}catch(e2){}
  throw new Error('رُفعت المعدّلة لكن تعذّر حذف الأصل، فحُذفت المعدّلة وبقي الأصل.');
 }
 return editedPath;
}
function updateFigure(fig,info,newPath,blob){
 if(!fig)return;
 var ni=infoFromPath(info.origin,newPath);
 fig.dataset.ajeStorage=newPath;fig.dataset.ajeOrigin=info.origin;delete fig.dataset.ajeSig;
 var img=fig.querySelector('img');
 if(img&&blob)img.src=URL.createObjectURL(blob);
 var nameEl=fig.querySelector('figcaption span');
 if(nameEl&&ni)nameEl.textContent=ni.displayed;
 scan();
}

/* ---------- restore original ---------- */
async function restoreOriginal(fig,btn){
 var info=figInfo(fig);
 if(!info||!info.edited)return;
 if(!confirm('استعادة الصورة الأصلية وحذف النسخة المعدّلة؟'))return;
 if(btn)btn.disabled=true;
 try{
  var backupPath=await findBackup(info);
  if(!backupPath)throw new Error('النسخة الاحتياطية للأصل غير موجودة.');
  var blob=await storageDownload(info,backupPath);
  var originalName=backupPath.split('/').pop();
  var originalPath=info.user+'/'+info.order+'/'+originalName;
  var ur=await storageUpload(info,originalPath,blob);
  if(!ur.ok&&ur.status!==400&&ur.status!==409)
   throw new Error('تعذّر رفع الأصل المستعاد ('+ur.status+').');
  await storageDelete(info,[info.path,backupPath]);
  updateFigure(fig,info,originalPath,blob);
  alert('تمت استعادة الصورة الأصلية.');
 }catch(err){
  alert('لم تتم الاستعادة، والصورة المعدّلة زي ما هي. '+(err&&err.message?err.message:''));
 }finally{if(btn)btn.disabled=false;}
}

/* ---------- open / navigate ---------- */
function close(){root.classList.remove('open');document.body.style.overflow='';}
function siblingFigures(fig){
 var sec=fig?fig.closest('.xl-atts'):null;
 if(!sec)return fig?[fig]:[];
 return Array.prototype.filter.call(sec.querySelectorAll('figure'),function(f){
  return !!f.querySelector('img');
 });
}
function syncPrevNext(){
 var list=siblingFigures(curFig),i=list.indexOf(curFig);
 if(bPrev)bPrev.disabled=i<=0;
 if(bNext)bNext.disabled=i<0||i>=list.length-1;
}
function navigate(dir){
 var list=siblingFigures(curFig),i=list.indexOf(curFig),next=list[i+dir];
 if(!next)return;
 if(isDirty()&&!confirm('فيه تعديلات غير محفوظة. الانتقال لصورة تانية من غير حفظ؟'))return;
 openFigure(next);
}
async function loadFigureBlob(fig,info){
 /* Token-authenticated download -> blob URL: canvas stays untainted and
    crossOrigin/CORS never blocks the load. */
 if(info){
  try{return await storageDownload(info,info.path);}catch(e){/* fall through to signed URL */}
 }
 var img=fig.querySelector('img');
 var r=await fetch(img.src);
 if(!r.ok)throw new Error('تعذّر تحميل الصورة ('+r.status+').');
 return r.blob();
}
function openFigure(fig){
 build();
 var img=fig.querySelector('img');if(!img)return;
 var info=figInfo(fig);
 var nameEl=fig.querySelector('figcaption span');
 curFig=fig;curInfo=info;srcName=info?info.displayed:(nameEl?nameEl.textContent:'');
 loadFigureBlob(fig,info).then(function(blob){
  if(curBlobUrl)URL.revokeObjectURL(curBlobUrl);
  curBlobUrl=URL.createObjectURL(blob);
  var im=new Image();
  im.onload=function(){
   srcImg=im;photo.src=curBlobUrl;
   S=freshState();undoStack=[];redoStack=[];
   root.classList.add('open');document.body.style.overflow='hidden';
   syncNav();syncUndo();syncPrevNext();bZoom.textContent='100%';bGrid.classList.add('on');
   layout(true);buildPanel();markBaseline();
   requestAnimationFrame(function(){layout(false);drawCrop();});
  };
  im.onerror=function(){alert('تعذّر فتح هذه الصورة في المحرّر.');};
  im.src=curBlobUrl;
 }).catch(function(err){
  alert('تعذّر فتح هذه الصورة في المحرّر. '+(err&&err.message?err.message:''));
 });
}
function open(img,name,input){
 /* Back-compat entry: find the figure owning this img. */
 var fig=img&&img.closest?img.closest('figure'):null;
 if(fig){openFigure(fig);return;}
 alert('تعذّر فتح هذه الصورة في المحرّر.');
}

/* ---------- attachment buttons: edit / restore / delete-cleanup ---------- */
function watchDeleteCleanup(fig,info,sec){
 /* Delete the backup only after the app's own deletion visibly succeeds
    (figure gone while its section is still on screen). */
 var started=Date.now();
 var timer=setInterval(function(){
  if(!document.contains(fig)){
   clearInterval(timer);
   if(sec&&document.contains(sec)){
    findBackup(info).then(function(bp){
     if(bp)return storageDelete(info,[bp]);
    }).catch(function(){});
   }
   return;
  }
  if(Date.now()-started>20000)clearInterval(timer);
 },300);
}
var lbEl=null;
function showLightbox(src){
 if(!lbEl){
  lbEl=el('div','aje-lightbox');
  var im=el('img');im.alt='';
  var hint=el('div','aje-lbhint','اضغط للإغلاق');
  lbEl.append(im,hint);
  lbEl.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();lbEl.classList.remove('open');});
  document.body.append(lbEl);
 }
 lbEl.querySelector('img').src=src;
 lbEl.classList.add('open');
}
var LAYOUT_KEY='ajeAttLayout';
function applyLayout(){
 var v=localStorage.getItem(LAYOUT_KEY)||'grid';
 Array.prototype.forEach.call(document.querySelectorAll('.xl-atts'),function(sec){
  sec.dataset.ajeLayout=v;
  Array.prototype.forEach.call(sec.querySelectorAll('.aje-layoutbar .aje-seg'),function(b){
   b.classList.toggle('on',b.dataset.layout===v);
   b.setAttribute('aria-pressed',b.dataset.layout===v?'true':'false');
  });
 });
}
function ensureLayoutBar(){
 Array.prototype.forEach.call(document.querySelectorAll('.xl-atts'),function(sec){
  if(sec.querySelector('.aje-layoutbar'))return;
  var bar=el('div','aje-layoutbar');
  var t=el('span','aje-layoutlabel','طريقة العرض');
  var g=el('button','aje-seg','▦');g.type='button';g.dataset.layout='grid';g.title='عرض شبكي';
  var l=el('button','aje-seg','☰');l.type='button';l.dataset.layout='list';l.title='عرض قائمة';
  bar.append(t,g,l);
  bar.addEventListener('click',function(ev){
   var b=ev.target.closest('button[data-layout]');if(!b)return;
   ev.preventDefault();ev.stopPropagation();
   localStorage.setItem(LAYOUT_KEY,b.dataset.layout);applyLayout();
  });
  var h3=sec.querySelector('h3');
  if(h3&&h3.parentNode===sec)sec.insertBefore(bar,h3.nextSibling);else sec.insertBefore(bar,sec.firstChild);
 });
}
function scan(){
 ensureLayoutBar();applyLayout();
 var figs=document.querySelectorAll('.xl-atts figure');
 Array.prototype.forEach.call(figs,function(fig){
  var img=fig.querySelector('img');if(!img||!img.src)return;
  var info=figInfo(fig);
  var sig=(info?info.path:img.src)+'|'+(info&&info.edited?'e':'o');
  if(fig.dataset.ajeSig===sig)return;
  fig.dataset.ajeSig=sig;
  Array.prototype.forEach.call(fig.querySelectorAll('.aje-editbtn,.aje-capbtn'),function(b){b.remove();});
  var cap=fig.querySelector('figcaption');
  var delBtn=null;
  if(cap)Array.prototype.forEach.call(cap.querySelectorAll('button'),function(b){
   if(!b.classList.contains('aje-capbtn')&&b.textContent.trim()==='حذف')delBtn=b;
  });
  var overlay=el('button','aje-editbtn',ic('pen'));overlay.type='button';overlay.title='تعديل الصورة';
  overlay.onclick=function(ev){ev.preventDefault();ev.stopPropagation();openFigure(fig);};
  fig.append(overlay);
  if(cap){
   var editBtn=el('button','aje-capbtn','تعديل');editBtn.type='button';
   editBtn.onclick=function(ev){ev.preventDefault();ev.stopPropagation();openFigure(fig);};
   if(delBtn)cap.insertBefore(editBtn,delBtn);else cap.append(editBtn);
   if(info&&info.edited){
    var restoreBtn=el('button','aje-capbtn aje-restore','استعادة الأصل');restoreBtn.type='button';
    restoreBtn.onclick=function(ev){ev.preventDefault();ev.stopPropagation();restoreOriginal(fig,restoreBtn);};
    if(delBtn)cap.insertBefore(restoreBtn,delBtn);else cap.append(restoreBtn);
   }
  }
  if(!img.dataset.ajeTap){
   img.dataset.ajeTap='1';
   img.addEventListener('click',function(ev){
    if(ev.detail>1)return;
    var im=ev.currentTarget;
    clearTimeout(im._ajeTapT);
    im._ajeTapT=setTimeout(function(){showLightbox(im.src);},260);
   });
  }
  img.ondblclick=function(ev){ev.preventDefault();ev.stopPropagation();clearTimeout(img._ajeTapT);openFigure(fig);};
  if(delBtn&&info&&info.edited&&!delBtn.dataset.ajeWatch){
   delBtn.dataset.ajeWatch='1';
   var sec=fig.closest('.xl-atts'); /* capture now: after the app deletes the
      figure it is detached and closest() can no longer find the section */
   delBtn.addEventListener('click',function(){
    var current=figInfo(fig);
    if(current&&current.edited)watchDeleteCleanup(fig,current,sec);
   });
  }
 });
}
new MutationObserver(function(){scan();}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
})();
