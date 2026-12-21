/* GEOLab · Agenda pública y gestión exclusiva de administradores.
   Cargar después de los complementos del editor y antes de acceso.js. */
(()=>{
'use strict';
const initial=window.createGeolabEditor;
if(typeof initial!=='function'||initial.geolabAgenda)return;
const TABLE='geolab_eventos',CONFIG='geolab_agenda_config',BUCKET='geolab-media',MAX=20,MAX_BYTES=10*1024*1024;
const cats=['Actividad','Capacitación','Reunión institucional','Trabajo de campo','Convenio','Conferencia','Taller','Demostración tecnológica','Otro'];
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const B=(text,func,cls)=>{const e=E('button',text,cls);e.type='button';e.onclick=func;return e};
const fmt=new Intl.DateTimeFormat('es-PY',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const fmtMonth=new Intl.DateTimeFormat('es-PY',{month:'long',year:'numeric',timeZone:'UTC'});
const parse=s=>new Date(s+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const monthStart=s=>s.slice(0,7)+'-01';
const shift=(s,n)=>{const d=parse(monthStart(s));d.setUTCMonth(d.getUTCMonth()+n);return iso(d)};
const monthEnd=s=>{const d=parse(shift(s,1));d.setUTCDate(0);return iso(d)};
const today=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Asuncion',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')};
const dateLabel=e=>fmt.format(parse(e.fecha_inicio))+(e.fecha_fin&&e.fecha_fin!==e.fecha_inicio?' – '+fmt.format(parse(e.fecha_fin)):'');
const onDay=(e,d)=>e.fecha_inicio<=d&&(e.fecha_fin||e.fecha_inicio)>=d;
const error=e=>e?.message||String(e);
function extended(options){
 const editor=initial.apply(this,arguments);
 const docs=document.getElementById('documentos'),nav=document.querySelector('header.top nav#nav');
 const {db,authorizedRole,adminLink}=options;
 if(!docs||!nav||!db||document.getElementById('agenda-geolab'))return editor;
 const store=db.storage.from(BUCKET);
 const ref=new URL(store.getPublicUrl('geolab-placeholder.png').data.publicUrl);
 const prefix=ref.pathname.slice(0,ref.pathname.lastIndexOf('/')+1);
 function validPhoto(url){try{const u=new URL(url);return u.origin===ref.origin&&u.protocol==='https:'&&u.pathname.startsWith(prefix)&&/\.(png|jpe?g|webp)$/i.test(u.pathname)&&!u.username&&!u.password}catch{return false}}
 const photos=e=>Array.isArray(e.fotos)?e.fotos.filter(validPhoto).slice(0,MAX):[];
 const safeName=name=>name.replace(/\.[^.]+$/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,65)||'foto';
 let publicVisible=false,visibilityKnown=false,visibilityBusy=false,visibilitySeq=0;
 let role=null,month=monthStart(today()),selected=null,events=[],loadSeq=0;
 const link=E('a','Agenda','ge-agenda-nav');link.href='#agenda-geolab';link.hidden=true;
 const contact=nav.querySelector('a[href="#contacto"]');
 if(contact)contact.after(link);else nav.insertBefore(link,nav.querySelector('.access-link'));
 link.addEventListener('click',()=>{nav.classList.remove('open');document.getElementById('menu')?.setAttribute('aria-expanded','false')});
 const css=E('style');
 css.textContent=`
 #agenda-geolab[hidden],.ge-agenda-nav[hidden]{display:none!important}
 .ge-agenda-visibility{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;background:#edf4f6;border:1px solid #d3e2e8;border-radius:9px;padding:12px;margin-bottom:15px}
 .ge-agenda-visibility p{margin:0;font-size:13px}
 #agenda-geolab{background:#f2f6f8;scroll-margin-top:105px}
 .ge-agenda-header{display:flex;align-items:end;justify-content:space-between;gap:15px;flex-wrap:wrap}
 .ge-agenda-header h2{margin:4px 0 15px}
 .ge-agenda-calendar{border:1px solid #d3e2e8;background:white;padding:24px;border-radius:14px;max-width:100%;box-shadow:0 5px 20px #102c400b}
 .ge-agenda-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 18px}
 .ge-agenda-bar h3{margin:0;font-size:clamp(19px,3vw,25px);text-transform:capitalize}
 .ge-agenda-bar button{min-height:42px}
 .ge-agenda-month{font:inherit;border:1px solid #b8cbd4;border-radius:7px;padding:7px 9px;max-width:100%;color:#122b40}
 .ge-agenda-week,.ge-agenda-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px}
 .ge-agenda-week span{text-align:center;font-size:12px;color:#53677a;font-weight:700}
 .ge-agenda-day,.ge-agenda-emptyday{min-height:96px;min-width:0}
 .ge-agenda-day{display:flex;flex-direction:column;gap:5px;align-items:stretch;padding:6px;border:1px solid #e0e8ec;border-radius:8px;background:#f4f7f9;color:#254152;min-width:0}
 .ge-agenda-day.has-events{background:#edf8f9;border-color:#a6d7df}
 .ge-agenda-day.is-selected{box-shadow:inset 0 0 0 2px #168699}
 .ge-agenda-day.is-today .ge-agenda-day-number{background:#126f80;color:white}
 .ge-agenda-day-number{display:grid;place-items:center;align-self:flex-start;width:27px;height:27px;padding:0;border:0;border-radius:50%;font-size:13px;font-weight:700;line-height:1;color:#254152;background:transparent}
 button.ge-agenda-day-number:hover{background:#d8f1f4;color:#126775}
 .ge-agenda-day-events{display:flex;flex-direction:column;gap:5px;min-width:0}
 button.ge-agenda-day-event{display:flex;flex-direction:column;gap:4px;align-items:stretch;text-align:left;min-width:0;width:100%;padding:5px;border-radius:6px;background:white;border:1px solid #b1d9df;border-left:3px solid #168699;color:#163b48;font-size:12px;font-weight:650;line-height:1.25;overflow-wrap:anywhere}
 button.ge-agenda-day-event:hover{background:#d8f1f4}
 button.ge-agenda-day-event:focus-visible,button.ge-agenda-day-number:focus-visible{outline:2px solid #0a7485;outline-offset:2px}
 .ge-agenda-day-event img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:3px;background:#dbe9ee}
 .ge-agenda-day-event span{display:block;min-width:0;overflow-wrap:anywhere}
 .ge-agenda-legend{display:flex;align-items:center;gap:7px;font-size:13px;color:#53677a;margin:12px 0 0}
 .ge-agenda-dot{width:10px;height:10px;border-radius:50%;background:#168699;display:inline-block;flex:none}
 .ge-agenda-date{color:#53677a;font-size:13px;font-weight:650}
 .ge-agenda-calendar>.ge-agenda-status{margin:8px 0 0}
 .ge-agenda-calendar>.ge-agenda-status[hidden]{display:none!important}
 .ge-agenda-status{font-size:14px;color:#53677a}
 .ge-agenda-dialog{box-sizing:border-box;width:min(900px,calc(100% - 24px));max-width:none;max-height:90vh;max-height:90dvh;overflow:auto;padding:0;border:1px solid #cbdbe2;border-radius:16px;color:#122b40;background:white}
 .ge-agenda-dialog::backdrop{background:#071727b8}
 .ge-agenda-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#0c1b27;color:white;padding:18px 22px}
 .ge-agenda-dialog-head h2{margin:0;font-size:clamp(20px,4vw,27px);color:white;line-height:1.3}
 .ge-agenda-dialog-head button{color:white;background:transparent;border-color:#8baabb;flex:none}
 .ge-agenda-dialog-head button:hover{background:#254457}
 .ge-agenda-dialog-body{padding:20px 22px}
 .ge-agenda-description{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}
 .ge-agenda-detail-cover{width:100%;max-height:370px;object-fit:contain;background:#edf4f6;border-radius:10px}
 .ge-agenda-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
 .ge-agenda-gallery img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px}
 .ge-agenda-admin-menu[hidden],.ge-agenda-admin[hidden]{display:none!important}
 .ge-agenda-form{display:grid;gap:10px}
 .ge-agenda-form label{display:grid;gap:3px;font-weight:600;font-size:13px}
 .ge-agenda-form input:not([type=checkbox]),.ge-agenda-form textarea,.ge-agenda-form select{font:inherit;border:1px solid #b8cbd4;border-radius:7px;padding:9px;box-sizing:border-box;width:100%;color:#122b40}
 .ge-agenda-form textarea{min-height:100px;resize:vertical}
 .ge-agenda-form .check{display:flex;align-items:center;gap:8px}
 .ge-agenda-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .ge-agenda-admin-list{display:grid;gap:8px;margin:10px 0}
 .ge-agenda-admin-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px;border:1px solid #dce5e9;border-radius:8px}
 .ge-agenda-admin-row b{font-size:14px;overflow-wrap:anywhere}
 .ge-agenda-admin-row-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex-shrink:0}
 button.ge-agenda-delete{color:#a12626;border-color:#e5b5b5;background:#fff}
 button.ge-agenda-delete:hover{background:#fce8e8;color:#8e1d1d}
 button.ge-agenda-delete:disabled{opacity:.55;cursor:wait}
 .ge-agenda-admin-row small{display:block;color:#53677a}
 .ge-agenda-photo-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px}
 .ge-agenda-photo-row>div{min-width:0;padding:7px;border:1px solid #dce5e9;border-radius:8px}
 .ge-agenda-photo-row img{width:100%;height:84px;object-fit:cover;border-radius:5px}
 .ge-agenda-photo-row button{padding:5px 6px;font-size:11px;margin:3px 2px}
 .ge-agenda-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin:12px 0}
 .ge-agenda-public-note{background:#eef5f7;border-radius:7px;padding:8px;font-size:12px;margin:0}
 .ge-agenda-nav{white-space:nowrap}
 @media(min-width:951px){.top nav:has(.ge-agenda-nav){column-gap:clamp(8px,1vw,15px)}}
 @media(max-width:550px){.ge-agenda-calendar{padding:10px}.ge-agenda-week,.ge-agenda-days{gap:4px}.ge-agenda-day,.ge-agenda-emptyday{min-height:55px}.ge-agenda-day{padding:3px;gap:3px}.ge-agenda-day-number{width:20px;height:20px;font-size:11px}.ge-agenda-day-events{gap:3px}button.ge-agenda-day-event{padding:3px 2px;border-left-width:2px;font-size:10px;line-height:1.2}.ge-agenda-day-event img{aspect-ratio:4/3}.ge-agenda-week span{font-size:10px}.ge-agenda-dialog-body{padding:12px}.ge-agenda-dialog-head{padding:13px}.ge-agenda-cols{grid-template-columns:1fr}.ge-agenda-admin-row{align-items:start;flex-wrap:wrap}.ge-agenda-admin-row-actions{width:100%;justify-content:flex-end}.ge-agenda-gallery{grid-template-columns:repeat(2,minmax(0,1fr))}}
 `;
 document.head.append(css);
 const section=E('section',undefined,'section');section.id='agenda-geolab';section.hidden=true;
 const top=E('div',undefined,'ge-agenda-header'),intro=E('div');intro.append(E('p','AGENDA INSTITUCIONAL','eyebrow'),E('h2','Agenda GEOLab'),E('p','Actividades, encuentros y acontecimientos del laboratorio.'));
 const manage=B('Gestionar agenda',()=>openManage(),'ge-agenda-admin');manage.hidden=true;const preview=E('p','','ge-agenda-status');preview.hidden=true;intro.append(preview);top.append(intro,manage);
 const calendar=E('div',undefined,'ge-agenda-calendar');
 const bar=E('div',undefined,'ge-agenda-bar'),prev=B('←',()=>setMonth(shift(month,-1))),next=B('→',()=>setMonth(shift(month,1))),heading=E('h3');
 prev.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente');
 const picker=E('input',undefined,'ge-agenda-month');picker.type='month';picker.setAttribute('aria-label','Seleccionar mes y año');picker.onchange=()=>{if(/^\d{4}-\d{2}$/.test(picker.value))setMonth(picker.value+'-01')};
 const back=B('Hoy',()=>setMonth(monthStart(today())));
 bar.append(prev,heading,next,picker,back);
 const week=E('div',undefined,'ge-agenda-week');for(const d of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])week.append(E('span',d));
 const days=E('div',undefined,'ge-agenda-days');
 const legend=E('p',undefined,'ge-agenda-legend');legend.append(E('span',undefined,'ge-agenda-dot'),document.createTextNode(' Fechas con acontecimientos'));
 const status=E('p','Cargando agenda…','ge-agenda-status');status.setAttribute('role','status');
 calendar.append(bar,week,days,legend,status);section.append(top,calendar);docs.after(section);
 function buildDialog(title){
  const dialog=E('dialog',undefined,'ge-agenda-dialog'),head=E('div',undefined,'ge-agenda-dialog-head'),h=E('h2',title),close=B('Cerrar',()=>dialog.close()),body=E('div',undefined,'ge-agenda-dialog-body');head.append(h,close);dialog.append(head,body);document.body.append(dialog);return {dialog,h,body,close};
 }
 const detail=buildDialog('Acontecimiento');
 function showEvent(e){
  detail.h.textContent=e.titulo;detail.body.replaceChildren();
  const info=E('p',dateLabel(e)+(e.lugar?' · '+e.lugar:''),'ge-agenda-date');
  detail.body.append(E('p',e.categoria,'tag'),info);
  const pics=photos(e);
  if(pics.length){const img=E('img',undefined,'ge-agenda-detail-cover');img.src=pics[0];img.alt=e.titulo;detail.body.append(img)}
  if(e.descripcion)detail.body.append(E('h3','Sobre la actividad'),E('p',e.descripcion,'ge-agenda-description'));
  if(pics.length){detail.body.append(E('h3','Galería fotográfica'));const g=E('div',undefined,'ge-agenda-gallery');for(const [i,url] of pics.entries()){const a=E('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';const im=E('img');im.src=url;im.alt=e.titulo+' · Foto '+(i+1);im.loading='lazy';a.append(im);g.append(a)}detail.body.append(g)}
  if(!detail.dialog.open)detail.dialog.showModal();
 }
 function eventInDay(e,d){
  const b=B('',()=>{selected=d;showEvent(e)},'ge-agenda-day-event');
  b.setAttribute('aria-label',e.titulo+' · '+dateLabel(e)+' · Ver acontecimiento');
  b.title=e.titulo;
  const pics=photos(e);
  if(pics.length){const img=E('img');img.src=pics[0];img.alt='';img.loading='lazy';img.onerror=()=>img.remove();b.append(img)}
  b.append(E('span',e.titulo));return b;
 }
 function drawCalendar(){
  heading.textContent=fmtMonth.format(parse(month));picker.value=month.slice(0,7);days.replaceChildren();
  const lead=(parse(month).getUTCDay()+6)%7;for(let i=0;i<lead;i++)days.append(E('span',undefined,'ge-agenda-emptyday'));
  const n=Number(monthEnd(month).slice(-2)),now=today();
  for(let i=1;i<=n;i++){
   const d=month.slice(0,8)+String(i).padStart(2,'0'),list=events.filter(e=>onDay(e,d));
   const cell=E('div',undefined,'ge-agenda-day'+(list.length?' has-events':'')+(selected===d?' is-selected':'')+(now===d?' is-today':''));
   cell.setAttribute('data-date',d);cell.setAttribute('role','group');cell.setAttribute('aria-label',fmt.format(parse(d))+(list.length?' · '+list.length+' acontecimientos':''));
   const num=role==='admin'?B(String(i),()=>{selected=d;drawCalendar()},'ge-agenda-day-number'):E('span',String(i),'ge-agenda-day-number');
   if(role==='admin')num.setAttribute('aria-label','Seleccionar '+fmt.format(parse(d)));
   if(now===d)num.setAttribute('aria-current','date');
   cell.append(num);
   if(list.length){const contents=E('div',undefined,'ge-agenda-day-events');for(const e of list)contents.append(eventInDay(e,d));cell.append(contents)}
   days.append(cell);
  }
 }
 function render(){
  drawCalendar();status.hidden=events.length>0;status.textContent=events.length?'':'No hay acontecimientos publicados este mes.';
 }
 async function queryMonth(m,admin=false){
  const result=[];const end=monthEnd(m);
  for(let i=0;i<100;i++){
   let q=db.from(TABLE).select('id,titulo,descripcion,categoria,fecha_inicio,fecha_fin,lugar,fotos,publicado').lte('fecha_inicio',end).or('fecha_fin.gte.'+m+',and(fecha_fin.is.null,fecha_inicio.gte.'+m+')');
   if(!admin)q=q.eq('publicado',true);
   const {data,error:err}=await q.order('fecha_inicio',{ascending:true}).order('id',{ascending:true}).range(i*200,i*200+199);
   if(err)throw err;result.push(...data);if(data.length<200)break;
  }return result;
 }
 async function load(){
  if(!publicVisible&&role!=='admin'){++loadSeq;events=[];drawCalendar();return}
  const token=++loadSeq,m=month;status.hidden=false;status.textContent='Cargando agenda…';
  try{const list=await queryMonth(m);if(token===loadSeq){events=list;render()}}
  catch(e){if(token===loadSeq){events=[];drawCalendar();status.hidden=false;status.textContent='No se pudo cargar la agenda. '+error(e)}}
 }
 function setMonth(m){month=m;selected=null;events=[];drawCalendar();load()}
 const panel=buildDialog('Gestionar agenda');
 const menu=adminLink?.closest('.ge-editor-wrap')?.querySelector('.ge-editor-menu');
 const menuItem=B('Gestionar agenda',()=>{if(menu)menu.hidden=true;adminLink?.setAttribute('aria-expanded','false');openManage()},'ge-agenda-admin-menu');menuItem.hidden=true;menu?.append(menuItem);
 let activeMonth=month,adminSeq=0,saving=false;
 function applyVisibility(){
  const show=publicVisible||role==='admin';section.hidden=!show;link.hidden=!show;preview.hidden=role!=='admin'||publicVisible;preview.textContent=visibilityKnown?'Agenda oculta para visitantes y miembros. Vista previa de administrador.':'No se pudo confirmar la visibilidad pública de Agenda.';
  if(show)load();else {++loadSeq;events=[];drawCalendar();if(detail.dialog.open)detail.dialog.close()}
 }
 async function readVisibility(){
  const token=++visibilitySeq;visibilityKnown=false;
  try{const {data,error:err}=await db.from(CONFIG).select('visible').eq('id',true).single();if(err||!data||typeof data.visible!=='boolean')throw err||Error('Configuración no disponible.');if(token!==visibilitySeq)return;publicVisible=data.visible;visibilityKnown=true}
  catch(e){if(token!==visibilitySeq)return;publicVisible=false;visibilityKnown=false;console.warn('Agenda: configuración de visibilidad',e)}
  applyVisibility();
 }
 async function requireAdmin(){if(role!=='admin'||await authorizedRole()!=='admin')throw Error('Acceso exclusivo para administradores.')}
 panel.dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()});
 panel.dialog.addEventListener('close',()=>{adminSeq++;panel.body.replaceChildren();saving=false;panel.close.disabled=false});
 async function openManage(){try{await requireAdmin();if(panel.dialog.open)return;activeMonth=month;panel.dialog.showModal();listAdmin()}catch(e){alert(error(e))}}
 async function listAdmin(notice=''){
  const token=++adminSeq;panel.h.textContent='Gestionar agenda';panel.body.replaceChildren();
  const controls=E('div',undefined,'ge-agenda-bar'),m=E('input');m.type='month';m.className='ge-agenda-month';m.value=activeMonth.slice(0,7);m.setAttribute('aria-label','Mes de los eventos');m.onchange=()=>{if(/^\d{4}-\d{2}$/.test(m.value)){activeMonth=m.value+'-01';listAdmin()}};
  controls.append(m,B('＋ Nuevo acontecimiento',()=>eventForm(null),'primary'));
  const list=E('div',undefined,'ge-agenda-admin-list'),msg=E('p','Cargando…','ge-agenda-status');
  const visBox=E('div',undefined,'ge-agenda-visibility'),visText=E('p','Consultando visibilidad…'),visButton=B('Cargando…',toggleVisibility,'primary');visButton.disabled=true;visBox.append(visText,visButton);
  panel.body.append(visBox,controls,msg,list);
  msg.setAttribute('role','status');
  async function removeEvent(e){
   if(saving||visibilityBusy||token!==adminSeq||role!=='admin'||!e.id)return;
   if(!window.confirm('¿Eliminar definitivamente el acontecimiento «'+e.titulo+'»? Esta acción no se puede deshacer. Las fotografías de la biblioteca se conservarán.'))return;
   saving=true;panel.close.disabled=true;const inputs=[...panel.body.querySelectorAll('button,input')],states=inputs.map(i=>i.disabled);inputs.forEach(i=>i.disabled=true);
   msg.textContent='Eliminando acontecimiento…';
   try{await requireAdmin();if(token!==adminSeq||!panel.dialog.open)return;const {data,error:err}=await db.from(TABLE).delete().eq('id',e.id).select('id').single();if(err||!data||data.id!==e.id)throw err||Error('No se confirmó la eliminación.');events=events.filter(x=>x.id!==e.id);drawCalendar();load();if(token===adminSeq)listAdmin('Acontecimiento eliminado. ')}
   catch(err){if(token===adminSeq){msg.textContent='No se pudo eliminar: '+error(err);inputs.forEach((i,n)=>i.disabled=states[n]);}}
   finally{if(token===adminSeq){saving=false;panel.close.disabled=false;paintVisibility()}else if(role==='admin'&&panel.dialog.open){saving=false;panel.close.disabled=false}}
  }
  function paintVisibility(){visText.textContent=!visibilityKnown?'No se pudo consultar la visibilidad.':publicVisible?'Agenda visible para todo el público.':'Agenda oculta para visitantes y miembros.';visButton.textContent=!visibilityKnown?'Reintentar':publicVisible?'Ocultar agenda':'Mostrar agenda';visButton.disabled=saving||visibilityBusy||role!=='admin'}
  async function toggleVisibility(){
   if(saving||visibilityBusy||token!==adminSeq)return;try{await requireAdmin()}catch(e){visText.textContent=error(e);return}if(saving||visibilityBusy||role!=='admin'||token!==adminSeq)return;
   if(!visibilityKnown){await readVisibility();if(token===adminSeq)paintVisibility();return}
   visibilityBusy=true;visButton.disabled=true;const target=!publicVisible;++visibilitySeq;
   try{await requireAdmin();const {data,error:err}=await db.from(CONFIG).update({visible:target}).eq('id',true).select('visible').single();if(err||!data||data.visible!==target)throw err||Error('No se confirmó el cambio.');publicVisible=data.visible;visibilityKnown=true;applyVisibility();if(token===adminSeq)paintVisibility()}
   catch(e){await readVisibility();if(token===adminSeq){paintVisibility();visText.textContent+=' '+error(e)}}finally{visibilityBusy=false;if(token===adminSeq)visButton.disabled=role!=='admin'}
  }
  readVisibility().then(()=>{if(token===adminSeq)paintVisibility()});
  try{await requireAdmin();const rows=await queryMonth(activeMonth,true);if(token!==adminSeq||!panel.dialog.open)return;msg.textContent=notice+(rows.length?rows.length+' acontecimientos, incluidos borradores.':'No hay acontecimientos en este mes.');for(const e of rows){const row=E('div',undefined,'ge-agenda-admin-row'),left=E('div');left.append(E('b',e.titulo),E('small',dateLabel(e)+' · '+(e.publicado?'Publicado':'Oculto / borrador')));const buttons=E('div',undefined,'ge-agenda-admin-row-actions');buttons.append(B('Editar',()=>eventForm(e)),B('Eliminar',()=>removeEvent(e),'ge-agenda-delete'));row.append(left,buttons);list.append(row)}}catch(e){if(token===adminSeq)msg.textContent=error(e)}
 }
 async function eventForm(event){
  try{await requireAdmin()}catch(e){alert(error(e));return}
  if(!panel.dialog.open)return;
  const token=++adminSeq;panel.h.textContent=event?'Editar acontecimiento':'Nuevo acontecimiento';panel.body.replaceChildren();
  const form=E('form',undefined,'ge-agenda-form');
  function field(label,name,type,value,required=false){const l=E('label',label),i=E(type==='textarea'?'textarea':type==='select'?'select':'input');i.name=name;if(i.tagName==='INPUT')i.type=type;if(type==='select')for(const c of cats){const opt=E('option',c);opt.value=c;i.append(opt)}i.value=value??'';i.required=required;l.append(i);return [l,i]}
  const [tl,t]=field('Título','titulo','text',event?.titulo,true);t.maxLength=200;
  const [dl,d]=field('Descripción breve','descripcion','textarea',event?.descripcion);d.maxLength=6000;
  const [cl,c]=field('Categoría','categoria','select',event?.categoria||'Actividad',true);
  const [fl,f]=field('Fecha de inicio','fecha_inicio','date',event?.fecha_inicio||(selected?.startsWith(activeMonth.slice(0,7))?selected:today().startsWith(activeMonth.slice(0,7))?today():activeMonth),true);
  const [el2,end]=field('Fecha de fin (opcional)','fecha_fin','date',event?.fecha_fin);
  const [ll,l]=field('Lugar (opcional)','lugar','text',event?.lugar);l.maxLength=200;
  const dates=E('div',undefined,'ge-agenda-cols');dates.append(fl,el2);
  let urls=photos(event||{});const row=E('div',undefined,'ge-agenda-photo-row');
  const note=E('p','Hasta 20 fotografías. La primera es la portada. Todo archivo subido será público por URL, incluso si el acontecimiento queda oculto.','ge-agenda-public-note');
  const upload=E('input');upload.type='file';upload.accept='image/jpeg,image/png,image/webp';upload.multiple=true;upload.setAttribute('aria-label','Seleccionar fotografías');
  const uploadBtn=B('Subir fotografías',uploadFiles);
  const library=E('select');library.setAttribute('aria-label','Elegir una fotografía de la biblioteca');
  const libraryHint=E('p','Seleccioná una foto ya cargada o subí nuevas.','ge-agenda-status');
  const add=B('Añadir de biblioteca',()=>{if(library.value&&!urls.includes(library.value)&&urls.length<MAX&&validPhoto(library.value)){urls.push(library.value);drawPhotos()}});
  const fetchMore=B('Cargar más imágenes',()=>listPhotos(false));let libraryOffset=0;
  const published=E('input');published.type='checkbox';published.checked=event?.publicado??false;
  const label=E('label','', 'check');label.append(published,document.createTextNode(' Visible en la agenda pública'));
  const msg=E('p','','ge-agenda-status');msg.setAttribute('role','status');
  const actions=E('div',undefined,'ge-agenda-actions'),cancel=B('Volver sin guardar',()=>{if(!saving)listAdmin()}),save=E('button','Guardar acontecimiento','primary');save.type='submit';actions.append(cancel,save);
  form.append(tl,cl,dates,ll,dl,E('h3','Fotografías'),note,row,upload,uploadBtn,libraryHint,library,add,fetchMore,label,msg,actions);panel.body.append(form);
  function locked(v){saving=v;panel.close.disabled=v;for(const b of form.querySelectorAll('button,input,textarea,select'))b.disabled=v}
  function drawPhotos(){
   row.replaceChildren();urls.forEach((url,i)=>{const item=E('div'),img=E('img');img.src=url;img.alt='Fotografía '+(i+1);item.append(img,E('small',i?'Foto '+(i+1):'Portada'));if(i)item.append(B('Hacer portada',()=>{if(saving)return;urls.splice(i,1);urls.unshift(url);drawPhotos()}));item.append(B('Quitar',()=>{if(saving)return;urls.splice(i,1);drawPhotos()}));row.append(item)})
  }
  async function listPhotos(reset){
   if(reset){libraryOffset=0;library.replaceChildren(E('option','Seleccionar archivo'));library.options[0].value=''}
   try{await requireAdmin();const {data,error:err}=await store.list('',{limit:100,offset:libraryOffset,sortBy:{column:'name',order:'desc'}});if(err)throw err;if(token!==adminSeq)return;for(const item of data){if(!item.id)continue;const url=store.getPublicUrl(item.name).data.publicUrl;if(!validPhoto(url))continue;const opt=E('option',item.name.replace(/^\d{13}-[a-f0-9]{8}-/,''));opt.value=url;library.append(opt)}libraryOffset+=data.length;fetchMore.hidden=data.length<100}catch(e){if(token===adminSeq)libraryHint.textContent='No se pudo listar la biblioteca: '+error(e)}
  }
  async function uploadFiles(){
   if(saving)return;const files=[...upload.files];if(!files.length){msg.textContent='Seleccioná una o varias imágenes.';return}if(urls.length+files.length>MAX){msg.textContent='Máximo '+MAX+' fotografías por evento.';return}
   locked(true);let completed=0;
   try{await requireAdmin();for(const file of files){if(token!==adminSeq)break;const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[file.type];if(!ext||file.size>MAX_BYTES||file.size===0)throw Error('Formato o tamaño no permitido: '+file.name);const b=new Uint8Array(await file.slice(0,12).arrayBuffer());const ascii=(a,z)=>String.fromCharCode(...b.slice(a,z));const valid=ext==='jpg'?b[0]===255&&b[1]===216&&b[2]===255:ext==='png'?b.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';if(!valid)throw Error('Formato de archivo inválido: '+file.name);
    await requireAdmin();msg.textContent='Subiendo '+(completed+1)+' de '+files.length+'…';const name=Date.now()+'-'+crypto.randomUUID().slice(0,8)+'-agenda-'+safeName(file.name)+'.'+ext;const {data,error:err}=await store.upload(name,file,{contentType:file.type,cacheControl:'3600',upsert:false});if(err)throw err;if(token!==adminSeq)break;urls.push(store.getPublicUrl(data.path||name).data.publicUrl);completed++;drawPhotos();
   }if(token===adminSeq){upload.value='';msg.textContent=completed+' fotos cargadas. Guardá el acontecimiento para publicarlas en la agenda.';await listPhotos(true)}}catch(e){if(token===adminSeq)msg.textContent=completed+' cargadas. '+error(e)}finally{if(token===adminSeq)locked(false)}
  }
  form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;msg.textContent='';if(!t.value.trim()){msg.textContent='Ingresá un título.';return}if(end.value&&end.value<f.value){msg.textContent='La fecha final no puede ser anterior al inicio.';return}
   locked(true);try{await requireAdmin();const record={titulo:t.value.trim(),descripcion:d.value.trim(),categoria:c.value,fecha_inicio:f.value,fecha_fin:end.value||null,lugar:l.value.trim(),fotos:urls.filter(validPhoto),publicado:published.checked};let q=event?db.from(TABLE).update(record).eq('id',event.id):db.from(TABLE).insert(record);const {data,error:err}=await q.select('id').single();if(err||!data)throw err||Error('No se confirmó el guardado.');if(token!==adminSeq)return;activeMonth=monthStart(record.fecha_inicio);setMonth(activeMonth);locked(false);listAdmin()}catch(e){if(token===adminSeq){msg.textContent=error(e);locked(false)}}
  };
  drawPhotos();listPhotos(true);
 }
 const baseRole=editor.setRole;
 editor.setRole=function(r){const result=baseRole.apply(this,arguments);role=r;manage.hidden=r!=='admin';menuItem.hidden=r!=='admin';if(r!=='admin'&&panel.dialog.open)panel.dialog.close();applyVisibility();return result};
 drawCalendar();readVisibility();
 return editor;
}
extended.geolabAgenda=true;window.createGeolabEditor=extended;
})();
