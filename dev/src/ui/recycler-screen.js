// R5: real inventory + verified writer, no prototype data.
import { S, view, set_view } from '../core/state.js';
import { loadSave, persist } from '../core/save.js';
import { MEM_MATS, SCRAP, scrapPoint, scrapAvailable, protectedStock, scrapQuote, scrapCommit, scrapAutoPick } from '../logic/recycler.js';
import { ITEMS, FRAG_NEED, TIER_COL } from '../logic/gear.js';
import { gearRecipe } from '../data/gear-recipes.js';
import { CH } from '../data/chars.js';
import { ROMAN } from '../logic/economy.js';
import { assetUrl } from '../assets/models.js';
import { fmt, ic } from '../core/format.js';
import { $ } from '../core/dom.js';
import { toast } from './common.js';

const kinds = Object.keys(SCRAP);
let kind = 'ix_plate', basket = [], selected = null;
let ixGoal = 1, ixFilter = false, ixSort = 'safe', ixParts = false, ixPriority = [], ixBack = null;
let ixDraft = null, ixConfirmation = null, ixScroll = 0, ixBasketScroll = 0;
// Cache only the presentation of a currently mounted page. Detached pages
// can be collected; no inventory or quote is cached by this guard.
const ixRenderedMarkup = new WeakMap();
const ixEsc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keyOf = x => x.partId || x.id;
const qtyName = k => MEM_MATS[k]?.n || k;
const ixAsset = p => ixEsc(assetUrl(p) || '');
const ixArt = (p, fallback='') => assetUrl(p) ? '<span class="ixr-glyph"><img draggable="false" alt="" src="'+ixAsset(p)+'"></span>' : '<span class="ixr-glyph">'+fallback+'</span>';
const ixOutputArt = k => ixArt(k==='tleilax_matrix'?'ui/ix/matrix.webp':k==='null_cell'?'ui/ix/null.webp':'ui/shop/postrelease/'+k+'.webp',ic(k));
const ixItemArt = it => ixArt(it.part ? 'ui/shop/postrelease/part-'+it.part.id.split(':')[2]+'.webp' : 'ui/find/'+it.item.kind+'.webp',ic('frag'));
const ixStyle = '<style>' + 
'#view:has(>.ixr){margin:0!important;padding:0!important;max-width:none!important;width:100%;height:100dvh;overflow:hidden}'+
'body:has(#view>.ixr){overflow:hidden;margin:0}body:has(#view>.ixr) .toast,body:has(#view>.ixr) .toast *, .ixr-receipt,.ixr-receipt *{pointer-events:none!important}body:has(#view>.ixr)>header.top,body:has(#view>.ixr)>.appver,body:has(#view>.ixr) #notes{display:none!important}'+
'#view[data-gfx-view="recycler"]>.ixr,#view>.ixr{box-sizing:border-box;position:relative;display:flex;flex-direction:column;gap:4px;width:100%;height:100dvh;max-height:100dvh;min-height:0;overflow:hidden;padding:env(safe-area-inset-top,0px) max(8px,env(safe-area-inset-right,0px)) max(7px,env(safe-area-inset-bottom,0px)) max(8px,env(safe-area-inset-left,0px));font:13px/1.2 var(--f-body),Inter,Arial,sans-serif;color:#f3eade;background:linear-gradient(180deg,#100f0ecc 0%,#11101036 27%,#11100f08 61%,#0e0e0edb 100%),linear-gradient(90deg,#12121269 0%,#12121235 53%,transparent 66%),var(--ix-bg) right center/cover no-repeat,#151312;user-select:none;-webkit-touch-callout:none}'+
'.ixr *,.ixrmodal *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}.ixr button,.ixr select,.ixr input,.ixrmodal button,.ixrmodal input{font:inherit;touch-action:manipulation}.ixr button,.ixr select,.ixrmodal button{background:linear-gradient(180deg,#34302bdc,#1c1b19ed);color:#f1e7d8;border:1px solid #8a795f;border-radius:4px;box-shadow:inset 0 1px #fff1,0 2px 3px #0005;padding:4px 7px;min-height:40px;cursor:pointer}.ixr button:disabled,.ixrmodal button:disabled{opacity:.55;cursor:default}.ixr button:focus-visible,.ixrmodal button:focus-visible,.ixr input:focus-visible,.ixrmodal input:focus-visible,.ixr select:focus-visible{outline:2px solid #ebc786;outline-offset:-3px}.ixr .ixr-primary,.ixrmodal .ixr-primary{background:var(--ix-cta) center/100% 100% no-repeat,#c49b60;border:0;color:#18130e;font-weight:750;min-height:44px;text-shadow:0 1px #eedbb980}.ixr .ixr-primary:disabled,.ixrmodal .ixr-primary:disabled{background:var(--ix-off) center/100% 100% no-repeat,#302c26;color:#c7bcaa;opacity:.8;text-shadow:none}.ixr small,.ixrmodal small,.ixr-muted{color:#d1c5b4;font-size:11px}.ixr h1,.ixr h2,.ixrmodal h3{margin:0;color:#f3debc;font-weight:600}.ixr-head{display:flex;align-items:center;gap:9px;min-height:44px;flex:none;border-bottom:1px solid #b29a6d70;background:linear-gradient(90deg,#161412e8,#16141235 65%,#16141260)}.ixr-head h1{font-size:25px;font-family:Georgia,var(--f-body),serif;font-weight:400}.ixr-head>button{min-width:44px}.ixr-head>small{margin-left:auto;text-align:right}.ixr-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));min-height:48px;flex:none;background:#141312d9;border-bottom:1px solid #ad8e5766;box-shadow:0 3px 8px #0005}.ixr .ixr-nav button{display:flex;align-items:center;text-align:left;gap:6px;min-width:0;background:transparent;border:0;border-radius:0;box-shadow:none;padding:3px 7px}.ixr .ixr-nav button[aria-pressed=true]{background:linear-gradient(0deg,#9d713b49,#231e17a1);box-shadow:inset 0 -3px #e6ba71}.ixr-nav b{font-size:11px;display:block;line-height:1.13;overflow-wrap:anywhere}.ixr-nav .ixr-bal{display:block;color:#dfc18d;font-weight:650;font-size:12px;margin-top:3px}.ixr-glyph{display:inline-grid;place-items:center;width:34px;height:34px;flex:none}.ixr-glyph img,.ixr-glyph svg{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 3px #0009);pointer-events:none}.ixr-nav .ixr-glyph{width:37px;height:37px}'+
'.ixr-body{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr);gap:8px;flex:1;min-height:0}.ixr-left,.ixr-right{min-width:0;min-height:0;display:flex;flex-direction:column;gap:4px;padding:3px 5px 3px 4px}.ixr-left{background:linear-gradient(90deg,#151413b0,#15141365);border-right:1px solid #9a806442;padding-right:7px}.ixr-toolbar{display:flex;align-items:center;gap:5px;flex:none;min-height:44px}.ixr-toolbar b{margin-right:auto;font-size:14px;color:#ebd5b5}.ixr-toolbar button,.ixr-toolbar select{min-height:40px;font-size:11px;max-width:48%}.ixr-toolbar button[aria-pressed=true]{border-color:#e4ba78;color:#ffe4ae}.ixr-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:max(80px,calc((100% - 6px)/2));align-content:start;gap:6px;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:1px}.ixr .ixr-tile{min-width:0;min-height:0;position:relative;text-align:center;padding:3px 3px 5px;background:radial-gradient(ellipse at 50% 40%,#4a4031c9 0%,#252321e8 63%,#171715f5);border:1px solid #72644f;border-radius:5px;box-shadow:inset 0 1px #dbbd8c24,0 2px 6px #0008;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.08;overflow:hidden;touch-action:pan-y}.ixr .ixr-tile[aria-pressed=true]{border:1.5px solid #f5cc84;background:radial-gradient(ellipse at 50% 37%,#695034e3,#2d251df0 70%);box-shadow:inset 0 0 9px #db9f473b,0 0 6px #e3b15b55}.ixr .ixr-tile[data-reserve=yes]:not([aria-pressed=true]){border-bottom:2px solid #b69155}.ixr .ixr-tile[data-lock=yes]{background:#242322df;border-color:#6a655b}.ixr-tile[data-lock=yes] .ixr-glyph{filter:saturate(.25) brightness(.78)}.ixr-tile .ixr-glyph{width:57px;height:50px}.ixr-tile[data-part=yes] .ixr-glyph{width:45px;height:36px}.ixr-tier,.ixr-pts,.ixr-picked{position:absolute;font-size:10px;font-weight:650}.ixr-tier{top:3px;left:3px;background:#1a1815d6;padding:2px 4px;border-radius:2px;color:var(--ix-tier)}.ixr-pts{top:5px;right:5px;color:#d6c3a6}.ixr-picked{right:4px;top:21px;background:#e8c180;color:#211912;border-radius:2px;padding:2px 3px}.ixr-name{width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:550;color:#f8efdf}.ixr-parttag{font-size:9px;color:#d1c7b9}.ixr-stock{font-size:11px;color:#f0d7b1;font-weight:600}.ixr-tile[data-lock=yes] .ixr-stock{color:#c3b9ab}.ixr-foot{display:flex;align-items:center;justify-content:space-between;gap:5px;min-height:40px;flex:none;background:#161411bb;border-top:1px solid #88745566;padding:0 3px}.ixr-foot button{font-size:11px;flex:none}.ixr-foot small{min-width:0;margin-right:auto}.ixr-foot small{line-height:1.15}'+
'.ixr-out{position:relative;display:block;min-height:86px;flex:none;isolation:isolate;background:linear-gradient(0deg,#100e0cd9,transparent 42%)}.ixr-out>.ixr-glyph{position:absolute;width:96px;height:82px;left:54%;top:0;transform:translateX(-50%);z-index:1}.ixr-out>.ixr-glyph img{filter:drop-shadow(0 6px 6px #000b) drop-shadow(0 0 8px #a5e3ec42)}.ixr-out>div{position:absolute;bottom:2px;left:5px;max-width:65%;z-index:2}.ixr-out h2{color:#fff1d9;font-size:16px;text-shadow:0 2px 4px #000;line-height:1.1}.ixr-out small{color:#f3e0c3;text-shadow:0 1px 3px #000}.ixr-out>.ixr-output{position:absolute;bottom:0;right:5px;color:#ffe1a6;font-size:34px;line-height:1;text-shadow:0 2px 5px #000,0 0 13px #d5984444}.ixr-target{display:flex;align-items:center;gap:4px;min-height:40px;flex:none;background:#171512e6;padding:0 3px;box-shadow:0 1px 0 #c6a67440}.ixr-target>b{margin-right:auto;font-size:12px}.ixr-target button{min-width:31px}.ixr-target input{width:54px;height:40px;color:#f4e7cf;background:#1c1b19;border:1px solid #8a795f;text-align:center;border-radius:4px;font-weight:650;appearance:textfield}.ixr-target input::-webkit-inner-spin-button{appearance:none}.ixr-progress{height:6px;flex:none;background:#171513;border:1px solid #a28b6466;border-radius:2px;overflow:hidden}.ixr-progress i{height:100%;display:block;background:linear-gradient(90deg,#8a6c45,#e0bd79)}.ixr-status{min-height:17px;font-size:11px;background:#161411db;padding:2px 4px;color:#e8dfd1;flex:none}.ixr-basket{flex:1;min-height:41px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;background:#171513eb;border-top:1px solid #a68b616e;padding:3px 4px}.ixr-line{display:flex;align-items:center;gap:5px;min-height:35px;font-size:11px;border-bottom:1px solid #8e765438;padding:2px 0}.ixr-line>.ixr-glyph{width:31px;height:31px}.ixr-line>span:not(.ixr-glyph){flex:1;min-width:0;overflow-wrap:anywhere}.ixr-line button{min-height:34px;min-width:36px}.ixr-actions{display:grid;grid-template-columns:1fr 1.15fr;gap:5px;flex:none;background:#15130f88;padding-top:1px}.ixr-actions button{min-height:44px;font-size:12px;line-height:1.15}.ixr-empty{padding:6px;font-size:12px;color:#c3b9ab}'+
'#overlay2 .ixrmodal{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-right,0px)) 8px max(8px,env(safe-area-inset-left,0px));background:#090908c7;font:13px/1.3 var(--f-body),Inter,Arial,sans-serif;color:#f5ead9}#overlay2 .ixr-dialog{width:min(500px,92vw);max-height:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at 75% 5%,#65503a44,transparent 50%),linear-gradient(145deg,#2c2823,#181716 64%);border:1px solid #b99a67;box-shadow:0 24px 80px #000d,inset 0 1px #f4d49b44;border-radius:7px;padding:10px 12px}#overlay2 .ixr-dialog.ixr-quantity{width:min(596px,94vw)}.ixr-dialog h3{font-size:19px;line-height:1.15;margin:0 0 4px}.ixr-dialog p{margin:5px 0}.ixr-buttons{display:flex;justify-content:flex-end;align-items:center;gap:6px;border-top:1px solid #a68a5f55;margin-top:6px;padding-top:6px;flex-wrap:wrap}.ixr-buttons button{min-height:40px}.ixr-itemhead{display:flex;align-items:center;gap:9px;border-bottom:1px solid #a68a5f55;padding-bottom:5px}.ixr-itemhead .ixr-glyph{width:44px;height:44px}.ixr-qbalance{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:linear-gradient(90deg,#1716149c,#31291e88);border-bottom:1px solid #8c76534d;padding:4px 8px;margin:4px 0}.ixr-qbalance b{display:block;font-size:19px;color:#f1d09a}.ixr-qbalance>div:not(:first-child){border-left:1px solid #9c83514d;padding-left:9px}.ixr-qbalance>div:last-child b{color:#bed5bf}.ixr-explain{font-size:11px;color:#e8dccb;max-height:39px;overflow:auto;margin:4px 0}.ixr-qsplit{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:start}.ixr-qctl{display:flex;align-items:center;gap:4px;margin:3px 0}.ixr-qctl button{min-width:33px;padding:4px}.ixr-qctl input[type=range]{appearance:none;-webkit-appearance:none;background:transparent;min-width:0;flex:1;height:36px;accent-color:#caa873;cursor:pointer}.ixr-qctl input::-webkit-slider-runnable-track{height:7px;background:#181512;border:1px solid #8b7654}.ixr-qctl input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;height:22px;width:15px;margin-top:-8px;background:linear-gradient(90deg,#8c704a,#efcf95 50%,#8d7653);border:1px solid #e8cf9f;border-radius:2px;box-shadow:0 2px 4px #0009}.ixr-reserveopt{display:flex;align-items:center;gap:5px;background:#43352070;border-left:2px solid #b18b52;min-height:35px;padding:3px 5px;margin:4px 0;font-size:11px}.ixr-reserveopt input{appearance:none;-webkit-appearance:none;width:21px;height:21px;flex:none;background:#191714;border:1px solid #b49a6d;border-radius:2px;display:grid;place-items:center;margin:0}.ixr-reserveopt input:checked{background:#d6b67b;color:#1b1712}.ixr-reserveopt input:checked:after{content:"✓";font-size:16px;font-weight:bold}.ixr-qwarn{font-size:11px;margin:4px 0;color:#c2d2bd}.ixr-qwarn.warn{background:#69401e55;border-left:2px solid #d5a36d;color:#ffe0b6;padding:3px 5px}.ixr-qpreview{background:radial-gradient(ellipse at 50% 25%,#8c6b3f36,#161513 70%);border:1px solid #ac8b5a77;border-radius:4px;padding:6px}.ixr-qoutput{display:flex;align-items:center;gap:7px}.ixr-qoutput .ixr-glyph{width:54px;height:54px}.ixr-qoutput strong{display:block;font-size:29px;line-height:1.1;color:#ffdc9b}.ixr-qoutput b{display:block;font-size:12px}.ixr-qpreview #ixr-added{font-size:12px;margin:4px 0}.ixr-review{max-height:105px;overflow:auto;background:#191713;border:1px solid #9c80574d;padding:3px 6px}.ixr-detailrow{display:flex;justify-content:space-between;gap:9px;border-bottom:1px solid #8e765438;padding:4px 0}.ixr-receipt{position:absolute;inset:0;z-index:12;display:grid;place-items:center;pointer-events:none;background:#0b100d80;animation:ixr-in .24s ease-out both}.ixr-receipt-panel{background:radial-gradient(ellipse at 50% 24%,#7f633b7d,transparent 56%),linear-gradient(145deg,#352c22,#171615);border:1px solid #d6b67b;border-radius:6px;box-shadow:0 15px 55px #000c;min-width:240px;text-align:center;padding:12px 22px}.ixr-receipt .ixr-glyph{display:block;width:98px;height:98px;margin:auto;animation:ixr-part .48s ease-out both}.ixr-receipt strong{display:block;font-size:32px;color:#ffdc9b}.ixr-receipt b{display:block}.ixr-receipt small{color:#e8dccb}@keyframes ixr-in{from{opacity:0}to{opacity:1}}@keyframes ixr-part{from{transform:translateY(7px) scale(.8);opacity:0}to{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){.ixr-receipt,.ixr-receipt .ixr-glyph{animation:none}}'+
'@media(max-width:740px){.ixr-head h1{font-size:22px}.ixr-head>small{font-size:10px}.ixr-nav .ixr-glyph{width:30px;height:30px}.ixr .ixr-nav button{gap:4px;padding:3px 4px}.ixr-nav b{font-size:10px}.ixr-body{gap:5px;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}.ixr-tiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;grid-auto-rows:max(76px,calc((100% - 5px)/2))}.ixr-tile .ixr-glyph{width:50px;height:45px}.ixr-tile[data-part=yes] .ixr-glyph{width:41px;height:31px}.ixr-out{min-height:76px}.ixr-out>.ixr-glyph{left:52%;width:82px;height:72px}.ixr-out h2{font-size:14px}.ixr-out>.ixr-output{font-size:30px}.ixr-actions button{font-size:11px;padding:4px}.ixr-status{font-size:10px}.ixr-toolbar b{font-size:12px}.ixr-toolbar button,.ixr-toolbar select{font-size:10px;padding:3px}.ixr-target input{width:45px}.ixr-target button{min-width:28px}.ixr-foot small{font-size:10px}.ixr-qoutput .ixr-glyph{width:48px;height:48px}.ixr-itemhead .ixr-glyph{width:40px;height:40px}}'+
'</style>';
const ixVars = ()=>'--ix-bg:url('+ixAsset('ui/ix/workshop.webp')+');--ix-cta:url('+ixAsset('ui/shop/button-primary.png')+');--ix-off:url('+ixAsset('ui/shop/button-disabled.png')+')';
function itemPool() {
  const allocations={}, reserve=protectedStock(S,allocations,ixPriority);
  const rows=[];
  for(const item of Object.values(ITEMS)){
    if(!scrapPoint(kind,item.id))continue;
    const recipe=gearRecipe(item,FRAG_NEED,()=>({sol:0,pl:0}));
    const refs=[{key:item.id,part:null,ready:false}];
    for(const part of recipe.parts||[]){
      refs.push({key:part.materials[0].id,part,ready:false},{key:part.id,part,ready:true});
    }
    for(const {key,part,ready} of refs){
      const total=Number((ready?S.gearParts:S.inv)?.[key]||0);
      if(!Number.isSafeInteger(total)||total<=0)continue;
      const partId=key===item.id?null:key;
      const held=Math.min(total,reserve[key]||0);
      rows.push({id:item.id,item,partId,part,ready,total,held,heroes:allocations[key]||{},
        p:scrapPoint(kind,item.id,partId),safe:scrapAvailable(S,item.id,partId,reserve),
        locked:!!(S.scrapLocks?.[key]||S.scrapLocks?.[item.id]),
        lockKey:S.scrapLocks?.[item.id]?item.id:key,
        label:item.n+(part?' · '+part.name+(ready?' (деталь)':' (фрагмент)'):recipe.parts?' · старый фрагмент':'')});
    }
  }
  return rows;
}
function ixRememberScroll(){
  const grid=$('#view .ixr-tiles'), list=$('#view .ixr-basket');
  if(grid)ixScroll=grid.scrollTop;if(list)ixBasketScroll=list.scrollTop;
}
function ixFindItem(key){return itemPool().find(x=>keyOf(x)===key);}
function ixCount(it){return basket.find(x=>keyOf(x)===keyOf(it))?.count||0;}
function ixCapacity(pool=itemPool()){
  return Math.floor(((S.scrapCarry?.[kind]||0)+pool.filter(x=>ixParts||!x.ready).reduce((n,x)=>n+x.safe*x.p,0))/SCRAP[kind].threshold);
}
function ixQuote(entries=basket){return scrapQuote(S,kind,entries,ixPriority);}
function ixEntry(it,count,allow){return {id:it.id,...(it.partId?{partId:it.partId}:{}),count,reserveQty:allow?Math.max(0,count-it.safe):0};}
function ixWith(it,count,allow){return [...basket.filter(x=>keyOf(x)!==keyOf(it)),...(count?[ixEntry(it,count,allow)]:[])];}
function ixPreview(q){return Number.isSafeInteger(q.output)?q.output:0;}
function ixModal(html,quantity=false){
  const host=$('#overlay2');if(!host)return;
  host.innerHTML='<div class="ixrmodal" style="'+ixVars()+'"><section class="ixr-dialog '+(quantity?'ixr-quantity':'')+'" role="dialog" aria-modal="true" aria-label="Утилизатор Икса">'+html+'</section></div>';
  $('#view>.ixr')?.setAttribute?.('inert','');
}
function ixClose(){
  ixConfirmation=null;ixDraft=null;selected=null;
  const host=$('#overlay2');if(host)host.innerHTML='';
  $('#view>.ixr')?.removeAttribute?.('inert');
}
function ixButton(attr,label,primary=false,disabled=false){return '<button type="button" '+attr+(primary?' class="ixr-primary"':'')+(disabled?' disabled':'')+'>'+label+'</button>';}
const ixCancel=()=>ixButton('data-ixcancel="1"','Отмена');
const ixBar=n=>'<div class="ixr-progress"><i style="width:'+Math.min(100,Math.max(0,n))+'%"></i></div>';
function ixTile(it){
  const key=keyOf(it),count=ixCount(it),status=it.locked?'▣ ':it.held?'◇ ':'';
  return '<button class="ixr-tile" data-ixselect="'+ixEsc(key)+'" data-reserve="'+(it.held?'yes':'no')+'" data-lock="'+(it.locked?'yes':'no')+'" data-part="'+(it.part?'yes':'no')+'" aria-pressed="'+!!count+'" title="'+ixEsc(it.label)+'" aria-label="'+ixEsc(it.label+', на складе '+it.total+', свободно '+it.safe+', резерв '+it.held+(it.locked?', заблокировано':''))+'" style="--ix-tier:'+TIER_COL[it.item.t]+'"><span class="ixr-tier">'+ROMAN[it.item.t]+'</span><span class="ixr-pts">'+it.p+' оч.</span>'+ixItemArt(it)+'<span class="ixr-name">'+ixEsc(it.part?it.part.name:it.item.n.replace(/ мк\..*$/,''))+'</span>'+(it.part?'<small class="ixr-parttag">'+ixEsc(it.item.n.replace(/ мк\..*$/,''))+' · '+(it.ready?'деталь':'фрагм.')+'</small>':'')+'<span class="ixr-stock">'+status+fmt(it.safe)+' / '+fmt(it.total)+'</span>'+(count?'<span class="ixr-picked">×'+fmt(count)+'</span>':'')+'</button>';
}
function ixBindGesture(grid){
  if(!grid)return;
  let press=null,suppress=null;
  const tile=e=>e.target.closest?.('[data-ixselect]');
  const begin=(t,x,y,id,source)=>{press={key:t.dataset.ixselect,x,y,time:performance.now(),id,source,scrollTop:grid.scrollTop,scrollLeft:grid.scrollLeft};suppress=null;};
  const moved=(p,x,y)=>Math.hypot(x-p.x,y-p.y)>10;
  const scrolled=p=>Math.abs(grid.scrollTop-p.scrollTop)>1||Math.abs(grid.scrollLeft-p.scrollLeft)>1;
  const finish=(e,x,y,id,source)=>{
    if(!press||press.source!==source||press.id!==id)return;
    const p=press;press=null;
    const hit=document.elementFromPoint(x,y)?.closest?.('[data-ixselect]');
    if(performance.now()-p.time<500||scrolled(p)||moved(p,x,y)||!hit||!grid.contains(hit)||hit.dataset.ixselect!==p.key)return;
    suppress={key:p.key,time:performance.now()};
    if(e.cancelable)e.preventDefault();
    ixOpenFinder(p.key,false);
  };
  // Touch has its own lifecycle. A browser can cancel the parallel pointer
  // stream while recognizing a native long press, before releasing the finger.
  grid.addEventListener('touchstart',e=>{
    const t=tile(e),finger=e.changedTouches[0];
    if(e.touches.length!==1||!t||!finger){press=null;return;}
    begin(t,finger.clientX,finger.clientY,finger.identifier,'touch');
  },{passive:true});
  grid.addEventListener('touchmove',e=>{
    if(press?.source!=='touch')return;
    const finger=Array.from(e.touches).find(f=>f.identifier===press.id);
    if(e.touches.length!==1||!finger||moved(press,finger.clientX,finger.clientY))press=null;
  },{passive:true});
  grid.addEventListener('touchend',e=>{
    if(press?.source!=='touch')return;
    const finger=Array.from(e.changedTouches).find(f=>f.identifier===press.id);
    if(finger)finish(e,finger.clientX,finger.clientY,finger.identifier,'touch');
  },{passive:false});
  grid.addEventListener('touchcancel',()=>{if(press?.source==='touch')press=null;},{passive:true});
  grid.addEventListener('pointerdown',e=>{const t=tile(e);if(e.pointerType!=='touch'&&t&&e.isPrimary&&e.button===0)begin(t,e.clientX,e.clientY,e.pointerId,'pointer');});
  grid.addEventListener('pointermove',e=>{if(press?.source==='pointer'&&e.pointerId===press.id&&moved(press,e.clientX,e.clientY))press=null;});
  grid.addEventListener('pointercancel',e=>{if(press?.source==='pointer'&&e.pointerId===press.id)press=null;});
  grid.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')finish(e,e.clientX,e.clientY,e.pointerId,'pointer');});
  grid.addEventListener('scroll',()=>{if(press&&scrolled(press))press=null;},{passive:true});
  grid.addEventListener('contextmenu',e=>{if(tile(e))e.preventDefault();});
  grid.addEventListener('click',e=>{if(suppress&&tile(e)?.dataset.ixselect===suppress.key&&performance.now()-suppress.time<1000){e.stopImmediatePropagation();e.preventDefault();suppress=null;}},true);
}
function renderRecycler(){
  const root=$('#view');if(!root)return;
  ixRememberScroll();
  const pool=itemPool(),q=ixQuote(),output=ixPreview(q),threshold=SCRAP[kind].threshold;
  let shown=pool.filter(it=>!ixFilter||it.safe>0);
  shown.sort((a,b)=>ixSort==='pts'?b.p-a.p||a.item.t-b.item.t:ixSort==='tier'?a.item.t-b.item.t||b.safe-a.safe:b.safe-a.safe||a.item.t-b.item.t);
  const nav=kinds.map(k=>ixButton('data-ixkind="'+k+'" aria-pressed="'+(k===kind)+'"',ixOutputArt(k)+'<span><b>'+qtyName(k)+'</b><span class="ixr-bal">'+fmt(S[k]||0)+'</span></span>')).join('');
  const lines=basket.map(x=>{
    const it=pool.find(p=>keyOf(p)===keyOf(x));
    return '<div class="ixr-line">'+(it?ixItemArt(it):'')+'<span>'+ixEsc(it?.label||ITEMS[x.id]?.n||x.id)+' <b>×'+fmt(x.count)+'</b></span>'+ixButton('data-ixselect="'+ixEsc(keyOf(x))+'" aria-label="Изменить количество"','±')+ixButton('data-ixremove="'+ixEsc(keyOf(x))+'" aria-label="Убрать из корзины"','×')+'</div>';
  }).join('');
  const carry=S.scrapCarry?.[kind]||0,status=q.ok||q.reason==='points'?'Цель '+fmt(Math.min(output,ixGoal))+'/'+fmt(ixGoal)+' · остаток '+fmt(q.remainder??carry)+'/'+threshold+' оч.':'Состав корзины изменился · проверьте выбор';
  const markup=ixStyle+'<section class="ixpage ixr" style="'+ixVars()+'"><header class="ixr-head">'+ixButton('data-ixback="1" aria-label="Назад"','‹')+'<h1>Утилизатор Икса</h1><small>Производственная мастерская</small></header><nav class="ixr-nav" aria-label="Артефакты наследия">'+nav+'</nav><div class="ixr-body"><section class="ixr-left"><div class="ixr-toolbar"><b>Сырьё</b>'+ixButton('data-ixfilter="1" aria-pressed="'+ixFilter+'"','Излишки')+'<select id="ixr-sort" aria-label="Сортировка"><option value="safe" '+(ixSort==='safe'?'selected':'')+'>По излишкам</option><option value="pts" '+(ixSort==='pts'?'selected':'')+'>По ценности</option><option value="tier" '+(ixSort==='tier'?'selected':'')+'>По тиру</option></select></div><div class="ixr-tiles">'+(shown.map(ixTile).join('')||'<div class="ixr-empty">Нет подходящего сырья. '+(ixFilter?'Покажите весь запас.':'Добывайте снаряжение в кампании и рейде.')+'</div>')+'</div><div class="ixr-foot"><small>Свободно / на складе · удерживайте для поиска</small>'+ixButton('data-ixclear="1"','Очистить',false,!basket.length)+ixButton('data-ixrules="1"','Защита')+'</div></section><section class="ixr-right"><div class="ixr-out">'+ixOutputArt(kind)+'<div><small>Результат переработки</small><h2>'+qtyName(kind)+'</h2></div><strong class="ixr-output" aria-live="polite">+'+fmt(output)+'</strong></div><div class="ixr-target"><b>Цель, шт.</b>'+ixButton('data-ixdelta="-1" aria-label="Уменьшить цель"','−')+'<input id="ixr-goal" type="number" inputmode="numeric" min="1" aria-label="Целевое количество" value="'+ixGoal+'">'+ixButton('data-ixdelta="1" aria-label="Увеличить цель"','+')+ixButton('data-ixmax="1"','Макс.')+'</div>'+ixBar(output/ixGoal*100)+'<div class="ixr-status">'+status+'</div><div class="ixr-basket">'+(lines||'<div class="ixr-empty">Нет выбранных материалов</div>')+'</div><div class="ixr-actions">'+ixButton('data-ixauto="1"','Подобрать сырьё')+ixButton('data-ixconfirm="1"','Переработать '+fmt(output),true,!q.ok)+'</div></section></div></section>';
  // A refresh with identical visible data must not replace the live CTA,
  // focus, scroll, or grid-owned touch lifecycle during a user's gesture.
  const mounted=$('#view>.ixr');
  const inert=!!(mounted?.hasAttribute?.('inert')&&$('#overlay2')?.innerHTML);
  if(mounted&&ixRenderedMarkup.get(mounted)===markup){
    if(!inert)mounted.removeAttribute?.('inert');
    return;
  }
  root.innerHTML=markup;
  const page=$('#view>.ixr');
  if(page){ixRenderedMarkup.set(page,markup);if(inert)page.setAttribute?.('inert','');}
  const grid=$('#view .ixr-tiles'),list=$('#view .ixr-basket');
  if(grid){grid.scrollTop=ixScroll;ixBindGesture(grid);}if(list)list.scrollTop=ixBasketScroll;
  const sort=$('#ixr-sort'),goal=$('#ixr-goal');
  if(sort)sort.onchange=()=>{ixSort=sort.value;renderRecycler();};
  if(goal)goal.onchange=()=>{ixSetGoal(goal.value);goal.value=String(ixGoal);renderRecycler();};
}
function ixSetGoal(value){const n=Math.floor(Number(value));ixGoal=Number.isSafeInteger(n)?Math.max(1,Math.min(n,Math.floor(Number.MAX_SAFE_INTEGER/SCRAP[kind].threshold))):1;}
function ixUpdateQuantity(){
  const it=selected,slider=$('#ixr-qty');if(!it||!slider)return;
  const count=Number(slider.value),allow=!!$('#ixr-allow')?.checked;
  const total=ixPreview(ixQuote(ixWith(it,count,allow))),before=ixPreview(ixQuote(basket.filter(x=>keyOf(x)!==keyOf(it))));
  const q=ixQuote(ixWith(it,count,allow)),used=Math.max(0,count-it.safe);
  $('#ixr-qval').textContent=fmt(count);$('#ixr-qtotal').textContent='+'+fmt(total);
  $('#ixr-added').textContent='От этой позиции: +'+fmt(Math.max(0,total-before))+' шт.';
  $('#ixr-after').textContent='На складе после: '+fmt(S[kind]||0)+' → '+fmt((S[kind]||0)+total)+' · остаток '+fmt(q.remainder??(S.scrapCarry?.[kind]||0))+'/'+SCRAP[kind].threshold+' оч.';
  $('#ixr-leftstock').textContent=fmt(it.total-count);
  const warn=$('#ixr-qwarn');warn.textContent=used?'Будет израсходовано '+fmt(used)+' шт. из резерва развития.':'Резерв не затронут.';warn.classList.toggle('warn',used>0);
  $('#ixr-qapply').textContent=count?'Применить · '+fmt(count)+' шт.':'Убрать из выбора';
}
function ixEdit(key,draft=null){
  const it=ixFindItem(key);if(!it){ixClose();renderRecycler();return;}
  selected=it;ixConfirmation=null;
  const existing=ixCount(it),allow=!it.locked&&(draft?!!draft.allow:existing>it.safe),max=it.locked?0:allow?it.total:it.safe;
  const count=Math.max(0,Math.min(max,draft?draft.qty:existing||Math.min(1,max)));
  const heroes=Object.entries(it.heroes).map(([id,n])=>ixEsc(CH[id]?.sn||CH[id]?.n||id)+' · '+fmt(n)).join(', ');
  const explain=it.locked?'Ручной замок: снимите его для переработки.':it.held?'Резерв развития: '+heroes+'. Автоподбор его не расходует.':'Снаряжение не зарезервировано.';
  ixModal('<div class="ixr-itemhead">'+ixItemArt(it)+'<div><h3>'+ixEsc(it.label)+'</h3><small>'+it.p+' оч./шт.</small></div></div><div class="ixr-qbalance"><div><small>На складе</small><b>'+fmt(it.total)+'</b></div><div><small>Резерв развития</small><b>'+fmt(it.held)+'</b></div><div><small>Свободно</small><b>'+fmt(it.safe)+'</b></div></div><div class="ixr-explain">'+explain+'</div><div class="ixr-qsplit"><div><label for="ixr-qty">Выбрать: <b id="ixr-qval">'+count+'</b> шт.</label><div class="ixr-qctl">'+ixButton('data-ixqdelta="-1" aria-label="Уменьшить количество"','−',false,it.locked)+'<input id="ixr-qty" type="range" min="0" max="'+max+'" value="'+count+'" '+(it.locked?'disabled':'')+'>'+ixButton('data-ixqdelta="1" aria-label="Увеличить количество"','+',false,it.locked)+ixButton('data-ixqmax="1"','Макс.',false,it.locked)+'</div>'+(!it.locked&&it.held?'<label class="ixr-reserveopt"><input id="ixr-allow" type="checkbox" '+(allow?'checked':'')+'>Разрешить расход резерва вручную</label>':'')+'<small>Останется снаряжения: <b id="ixr-leftstock"></b></small><div class="ixr-qwarn" id="ixr-qwarn" role="status"></div></div><div class="ixr-qpreview"><div class="ixr-qoutput">'+ixOutputArt(kind)+'<div><small>Итого из корзины</small><strong id="ixr-qtotal">+0</strong><b>'+qtyName(kind)+'</b></div></div><div id="ixr-added"></div><small id="ixr-after"></small></div></div><div class="ixr-buttons">'+ixButton('data-ixfind="'+ixEsc(key)+'"','⌕ Поиск')+ixButton('data-ixlock="'+ixEsc(key)+'"',it.locked?'Снять замок':'Замок')+ixCancel()+ixButton('data-ixapply="1" id="ixr-qapply"','Применить',true,it.locked)+'</div>',true);
  const slider=$('#ixr-qty'),check=$('#ixr-allow');
  if(slider)slider.oninput=ixUpdateQuantity;
  if(check)check.onchange=()=>{slider.max=check.checked?it.total:it.safe;if(+slider.value>+slider.max)slider.value=slider.max;ixUpdateQuantity();};
  ixUpdateQuantity();
}
function ixOpenFinder(key,fromEdit){
  const it=ixFindItem(key);if(!it||!recyclerClick.openSearch)return;
  ixRememberScroll();
  ixDraft=fromEdit?{key,qty:Number($('#ixr-qty')?.value||0),allow:!!$('#ixr-allow')?.checked}:null;
  const draft=ixDraft,ref=it.ready?'gepart:'+it.partId:'gefrag:'+key;
  $('#view>.ixr')?.setAttribute?.('inert','');
  recyclerClick.openSearch(ref,()=>{
    const host=$('#overlay2');if(host)host.innerHTML='';
    ixDraft=null;$('#view>.ixr')?.removeAttribute?.('inert');renderRecycler();
    if(draft)ixEdit(draft.key,draft);
  });
}
function ixAuto(){basket=scrapAutoPick(S,kind,ixGoal,ixParts,ixPriority);ixClose();renderRecycler();}
function ixSwitch(k){kind=k;basket=[];ixGoal=1;ixClose();const g=$('#view .ixr-tiles'),b=$('#view .ixr-basket');if(g)g.scrollTop=0;if(b)b.scrollTop=0;ixScroll=0;ixBasketScroll=0;renderRecycler();}
function ixQuoteSignature(q){return JSON.stringify([q.kind,q.carry,q.output,q.remainder,q.rows,S[q.kind]||0]);}
function ixConfirm(){
  const q=ixQuote();if(!q.ok)return;
  ixConfirmation={kind,entries:basket.map(x=>({...x})),priority:[...ixPriority],signature:ixQuoteSignature(q)};
  const used=q.rows.reduce((n,x)=>n+x.reserved,0);
  ixModal('<h3>Подтвердите переработку</h3><p>Получите <b>+'+fmt(q.output)+' · '+qtyName(kind)+'</b>. Операция необратима.</p><div class="ixr-review">'+q.rows.map(x=>'<div class="ixr-detailrow"><span>'+ixEsc(ixFindItem(x.key)?.label||ITEMS[x.id].n)+' ×'+fmt(x.count)+'</span><b>'+fmt(x.owned)+' → '+fmt(x.owned-x.count)+'</b></div>').join('')+'</div><p class="ixr-qwarn '+(used?'warn':'')+'">'+(used?'Внимание: расходуется резерв развития ('+fmt(used)+' шт.).':'Резерв сохранён.')+' Остаток: '+fmt(q.remainder)+' оч.</p><div class="ixr-buttons">'+ixCancel()+ixButton('data-ixdo="1"','Подтвердить',true)+'</div>');
}
function ixReceipt(q){
  const root=$('#view>.ixr');if(!root?.insertAdjacentHTML)return;
  root.querySelector('.ixr-receipt')?.remove();
  root.insertAdjacentHTML('beforeend','<div class="ixr-receipt" role="status" aria-live="polite"><div class="ixr-receipt-panel">'+ixOutputArt(q.kind)+'<small>ПЕРЕРАБОТКА ЗАВЕРШЕНА</small><strong>+'+fmt(q.output)+'</strong><b>'+qtyName(q.kind)+'</b></div></div>');
  const receipt=root.querySelector('.ixr-receipt');setTimeout(()=>receipt?.remove(),1050);
}
function ixDo(){
  const intent=ixConfirmation;if(!intent||intent.kind!==kind)return;
  const commit=()=>{
    const fresh=scrapQuote(S,intent.kind,intent.entries,intent.priority);
    if(!fresh.ok||ixQuoteSignature(fresh)!==intent.signature)return {commit:false,value:'changed'};
    return scrapCommit(S,intent.kind,intent.entries,intent.priority);
  };
  let q;
  if(loadSave.writer.state().gated){
    const tx=loadSave.writer.transact(commit);
    if(!tx.ok){
      if(tx.status==='cancelled'&&tx.value==='changed'){ixClose();toast('Материалы изменились. Проверьте корзину.');renderRecycler();}
      return;
    }
    q=tx.value;
  }else{
    q=commit();if(!q.ok){ixClose();toast('Материалы изменились. Проверьте корзину.');renderRecycler();return;}persist();
  }
  ixClose();basket=[];renderRecycler();ixReceipt(q);
}
function recyclerClick(d){
  if(view!=='recycler')return false;
  if(d.ixback){const back=ixBack;ixClose();basket=[];ixPriority=[];ixBack=null;if(back)back();else{set_view('shop');recyclerClick.render?.();}return true;}
  if(d.ixkind&&Object.hasOwn(SCRAP,d.ixkind)){if(d.ixkind!==kind){if(basket.length)ixModal('<h3>Сменить рецепт?</h3><p>Выбранные предметы будут сняты. Ничего не списано.</p><div class="ixr-buttons">'+ixCancel()+ixButton('data-ixswitch="'+d.ixkind+'"','Сменить',true)+'</div>');else ixSwitch(d.ixkind);}return true;}
  if(d.ixswitch&&Object.hasOwn(SCRAP,d.ixswitch)){ixSwitch(d.ixswitch);return true;}
  if(d.ixfilter){ixFilter=!ixFilter;renderRecycler();return true;}
  if(d.ixdelta){ixSetGoal(ixGoal+Number(d.ixdelta));renderRecycler();return true;}
  if(d.ixmax){ixSetGoal(ixCapacity());renderRecycler();return true;}
  if(d.ixauto){if(basket.length)ixModal('<h3>Заменить подбор?</h3><p>Будет создан новый подбор под цель '+fmt(ixGoal)+'. Текущая корзина пока не списана.</p><div class="ixr-buttons">'+ixCancel()+ixButton('data-ixrepick="1"','Подобрать',true)+'</div>');else ixAuto();return true;}
  if(d.ixrepick){ixAuto();return true;}
  if(d.ixrules){
    ixModal('<h3>Резерв снаряжения</h3><p><b>Резерв развития</b> — снаряжение для текущих потребностей активных отрядов и выбранного героя. Автоподбор берёт только излишки. Вручную можно разрешить расход резерва для позиции.</p><p><b>Ручной замок</b> запрещает любую переработку до снятия. Готовые детали не подбираются без разрешения. 1 '+qtyName(kind)+' = '+SCRAP[kind].threshold+' оч.; остаток сохраняется.</p><label class="ixr-reserveopt"><input type="checkbox" id="ixr-parts" '+(ixParts?'checked':'')+'>Разрешить готовые детали в автоподборе</label><div class="ixr-buttons">'+ixCancel()+ixButton('data-ixpolicy="1"','Применить',true)+'</div>');return true;
  }
  if(d.ixpolicy){ixParts=!!$('#ixr-parts')?.checked;ixClose();renderRecycler();return true;}
  if(d.ixclear){basket=[];ixClose();renderRecycler();return true;}
  if(d.ixremove){basket=basket.filter(x=>keyOf(x)!==d.ixremove);renderRecycler();return true;}
  if(d.ixselect){ixEdit(d.ixselect);return true;}
  if(d.ixfind){ixOpenFinder(d.ixfind,true);return true;}
  if(d.ixqdelta||d.ixqmax){const slider=$('#ixr-qty');if(slider&&!slider.disabled){slider.value=d.ixqmax?slider.max:Math.max(0,Math.min(+slider.max,+slider.value+Number(d.ixqdelta)));ixUpdateQuantity();}return true;}
  if(d.ixapply){
    const count=Number($('#ixr-qty')?.value),allow=!!$('#ixr-allow')?.checked,it=selected&&ixFindItem(keyOf(selected));
    if(it&&!it.locked&&Number.isSafeInteger(count)&&count>=0&&count<=it.total&&(count<=it.safe||allow)){basket=ixWith(it,count,allow);ixClose();renderRecycler();}
    return true;
  }
  if(d.ixlock){
    const it=ixFindItem(d.ixlock);if(!it)return true;
    const lockKey=it.lockKey,locked=!!S.scrapLocks?.[lockKey];
    const change=()=>{S.scrapLocks??={};S.scrapLocks[lockKey]=!locked;};
    if(loadSave.writer.state().gated){if(!loadSave.writer.transact(change).ok)return true;}else{change();persist();}
    basket=basket.filter(x=>keyOf(x)!==lockKey&&x.id!==lockKey);ixClose();renderRecycler();return true;
  }
  if(d.ixcancel){ixClose();return true;}
  if(d.ixconfirm){ixConfirm();return true;}
  if(d.ixdo){ixDo();return true;}
  return false;
}
recyclerClick.start=(k=null,goal=1,priority=[],back=null)=>{
  const old=$('#view>.ixr');if(old)ixRenderedMarkup.delete(old);
  kind=Object.hasOwn(SCRAP,k)?k:'ix_plate';basket=[];ixFilter=false;ixSort='safe';ixParts=false;
  ixPriority=priority;ixBack=back;ixScroll=0;ixBasketScroll=0;ixDraft=null;ixConfirmation=null;selected=null;
  ixSetGoal(goal);set_view('recycler');
};
export { renderRecycler, recyclerClick };
