/* GEOLab: línea de tiempo del programa de pasantías.
   Mejora progresiva: conserva los nodos y los datos del editor institucional. */
(()=>{
'use strict';
function init(){
 const route=document.querySelector('#educacion .scroller > .route');
 if(!route||route.dataset.geTimeline==='1')return;
 const scroller=route.parentElement;
 if(!scroller)return;
 route.dataset.geTimeline='1';
 route.classList.add('ge-intern-route');
 scroller.classList.add('ge-intern-scroller');
 const style=document.createElement('style');
 style.id='ge-intern-timeline-css';
 style.textContent=`
 #educacion .ge-intern-scroller{overflow:visible!important;width:100%!important;max-width:100%!important;min-width:0!important;padding:0!important}
 #educacion .ge-intern-timeline{box-sizing:border-box;margin:10px 0 12px;max-width:100%;overflow-x:auto;padding:3px 2px 8px;overscroll-behavior-inline:contain}
 #educacion .ge-intern-track{display:flex;align-items:stretch;gap:4px;position:relative;width:max-content;min-width:100%;padding:0 2px}
 #educacion .ge-intern-track::before{content:'';position:absolute;left:30px;right:30px;top:14px;height:2px;background:#bed8de;pointer-events:none}
 #educacion .ge-intern-tab{position:relative;display:flex;flex:1;flex-direction:column;align-items:center;gap:4px;background:transparent;border:0;border-radius:8px;min-width:58px;padding:7px 6px 6px;font:inherit;line-height:1.15;color:#53677a;cursor:pointer;white-space:nowrap}
 #educacion .ge-intern-tab::before{content:'';box-sizing:border-box;display:block;width:16px;height:16px;background:#fff;border:3px solid #83b5c0;border-radius:50%;z-index:1}
 #educacion .ge-intern-tab[aria-selected="true"]{color:#0b6978;font-weight:750;background:#e5f4f6}
 #educacion .ge-intern-tab[aria-selected="true"]::before{background:#168699;border-color:#168699;box-shadow:0 0 0 3px #c4e8ee}
 #educacion .ge-intern-tab:hover{background:#edf6f8}
 #educacion .ge-intern-tab:focus-visible{outline:2px solid #168699;outline-offset:-2px}
 #educacion .ge-intern-tab-year{font-size:14px;font-weight:700}
 #educacion .ge-intern-tab-count{font-size:10px;color:#53677a;font-weight:500}
 #educacion .ge-intern-route{box-sizing:border-box;display:block!important;position:static!important;width:100%!important;min-width:0!important;max-width:100%!important;padding:0!important;margin:0!important;overflow:visible!important;background:none!important}
 #educacion .ge-intern-route::before,#educacion .ge-intern-route::after{display:none!important;content:none!important}
 #educacion .ge-intern-route>.stop[hidden]{display:none!important}
 #educacion .ge-intern-route>.stop{box-sizing:border-box;display:block!important;position:relative!important;flex:none!important;width:100%!important;min-width:0!important;max-width:100%!important;height:auto!important;min-height:0!important;margin:0!important;padding:12px!important;border:1px solid #dce8ed!important;border-radius:12px!important;background:#f6f9fa!important}
 #educacion .ge-intern-route>.stop::before,#educacion .ge-intern-route>.stop::after,#educacion .ge-intern-route>.stop>.dot{display:none!important;content:none!important}
 #educacion .ge-intern-route>.stop>.year{display:block!important;font-size:18px!important;font-weight:750!important;color:#123044!important;line-height:1.3!important;position:static!important;margin:0 0 10px!important;padding:0!important}
 #educacion .ge-intern-route .people{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,165px),1fr))!important;gap:7px!important;align-items:start!important;list-style:none!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;padding:0!important}
 #educacion .ge-intern-route .people>li{box-sizing:border-box;display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:2px!important;position:relative!important;min-width:0!important;min-height:0!important;height:auto!important;max-height:none!important;flex:none!important;margin:0!important;padding:9px 10px!important;border:1px solid #e2e9ec!important;border-radius:8px!important;background:#fff!important;overflow-wrap:anywhere!important}
 #educacion .ge-intern-route .people>li::before,#educacion .ge-intern-route .people>li::marker{content:none!important}
 #educacion .ge-intern-route .people .name{line-height:1.3!important;font-size:14px!important;font-weight:700!important;color:#132d40!important;margin:0!important}
 #educacion .ge-intern-route .people .inst{line-height:1.3!important;font-size:12px!important;font-weight:600!important;color:#137384!important;margin:0!important}
 #educacion .ge-intern-route .people .role{font-size:12px!important;line-height:1.4!important;color:#53677a!important;margin:0!important;min-height:0!important;height:auto!important}
 #educacion .ge-intern-route .people>li.ge-editor-target{padding:9px 46px 9px 10px!important;border:1px dashed #83b5c0!important}
 #educacion .ge-intern-route .people>li>.ge-editor-pencil{position:absolute!important;top:7px!important;right:6px!important;left:auto!important;bottom:auto!important;min-width:32px!important;min-height:32px!important;padding:4px!important;margin:0!important;font-size:15px!important}
 #educacion .ge-intern-route .ge-card-tools{display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:flex-end!important;position:static!important;gap:4px!important;padding:0!important;margin:6px 0 0!important;min-height:0!important;height:auto!important}
 #educacion .ge-intern-route .people>li .ge-card-tools{align-self:flex-end!important;margin:4px 0 0!important;width:auto!important}
 #educacion .ge-intern-route .ge-card-tools button{margin:0!important;padding:3px 7px!important;min-height:26px!important;font-size:11px!important;line-height:1.25!important}
 #educacion .ge-intern-route .ge-card-add,#educacion .ge-intern-scroller>.ge-card-add{margin:0 0 8px!important;padding:6px 9px!important;font-size:12px!important;min-height:32px!important}
 #educacion .ge-intern-empty{font-size:13px;color:#53677a;margin:8px 0}
 #educacion .ge-intern-empty[hidden]{display:none!important}
 @media(max-width:500px){#educacion .ge-intern-route>.stop{padding:9px!important}#educacion .ge-intern-tab{min-width:54px;padding-inline:4px}#educacion .ge-intern-route .people{grid-template-columns:1fr!important}}
 `;
 document.head.append(style);
 const nav=document.createElement('div');nav.className='ge-intern-timeline';
 const track=document.createElement('div');track.className='ge-intern-track';track.setAttribute('role','tablist');track.setAttribute('aria-label','Pasantes por año');
 nav.append(track);route.before(nav);
 const empty=document.createElement('p');empty.className='ge-intern-empty';empty.textContent='Todavía no hay años registrados.';empty.hidden=true;route.after(empty);
 const tabs=new Map();let selected=null,serial=0,signature='',ordered=[];
 const years=()=>[...route.children].filter(el=>el.classList.contains('stop')&&el.querySelector('.year')&&el.querySelector('.people'));
 const yearText=el=>el.querySelector('.year').textContent.trim();
 const count=el=>[...el.querySelector('.people').children].filter(n=>n.tagName==='LI').length;
 function select(el,focus=false){
  if(!ordered.includes(el))return;selected=el;
  for(const stop of ordered){
   const active=stop===el,tab=tabs.get(stop).button;
   stop.hidden=!active;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  }
  if(focus){const tab=tabs.get(el).button;tab.focus({preventScroll:true});tab.scrollIntoView({block:'nearest',inline:'nearest'})}
 }
 function keydown(e,el){
  const i=ordered.indexOf(el);let n;
  if(e.key==='ArrowRight')n=(i+1)%ordered.length;else if(e.key==='ArrowLeft')n=(i+ordered.length-1)%ordered.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=ordered.length-1;else return;
  e.preventDefault();select(ordered[n],true);
 }
 function refresh(){
  const next=years();const previous=ordered;ordered=next;
  for(const [el,tab] of tabs)if(!next.includes(el)){tab.button.remove();tabs.delete(el)}
  const newStops=[];
  for(const el of next){
   if(!tabs.has(el)){
    const n=++serial;const tab=document.createElement('button');tab.type='button';tab.className='ge-intern-tab';tab.id='ge-intern-tab-'+n;
    tab.setAttribute('role','tab');if(!el.id)el.id='ge-intern-panel-'+n;tab.setAttribute('aria-controls',el.id);
    el.setAttribute('role','tabpanel');el.setAttribute('aria-labelledby',tab.id);
    const y=document.createElement('span');y.className='ge-intern-tab-year';
    const c=document.createElement('span');c.className='ge-intern-tab-count';
    tab.append(y,c);tab.onclick=()=>select(el);tab.onkeydown=e=>keydown(e,el);tabs.set(el,{button:tab,y,c,id:n});newStops.push(el)
   }
  }
  const state=next.map(el=>tabs.get(el).id+':'+yearText(el)+':'+count(el)).join('|');
  if(state===signature&&next.includes(selected))return;
  signature=state;
  for(const el of next){
   const t=tabs.get(el);const y=yearText(el),c=String(count(el));
   if(t.y.textContent!==y)t.y.textContent=y;
   if(t.c.textContent!==c)t.c.textContent=c;
   t.button.setAttribute('aria-label',y+' · '+c+(c==='1'?' pasante':' pasantes'));
  }
  // Reorder only when the year sequence changes, preserving the actual panel nodes.
  if(next.length!==track.children.length||next.some((el,i)=>track.children[i]!==tabs.get(el).button)){
   for(const el of next)track.append(tabs.get(el).button);
  }
  nav.hidden=!next.length;empty.hidden=!!next.length;
  if(!next.length){selected=null;return}
  if(!next.includes(selected))selected=next[next.length-1];
  else if(previous.length&&newStops.length===1)selected=newStops[0];
  select(selected);
 }
 refresh();
 const observer=new MutationObserver(refresh);
 observer.observe(route,{childList:true,subtree:true,characterData:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
