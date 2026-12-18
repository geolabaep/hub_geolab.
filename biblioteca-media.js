/* GEOLab: Biblioteca de archivos públicos. Cargar después de editor-visual.js
   y registro-accesos.js, antes de acceso.js. RLS de Supabase aplica los permisos. */
(()=>{
'use strict';
const original=window.createGeolabEditor;
if(typeof original!=='function'||original.geolabMedia)return;
const BUCKET='geolab-media', LIMIT=10*1024*1024, PAGE=24;
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const btn=(text,action,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b};
const errorText=e=>e?.message||String(e);
const safeName=name=>name.replace(/\.[^.]+$/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,75)||'archivo';
const extType=n=>({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'})[n.split('.').pop().toLowerCase()];
const showName=n=>n.replace(/^\d{13}-[a-f0-9]{8}-/,'');
async function signature(file){
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const ascii=(start,end)=>String.fromCharCode(...b.slice(start,end));
 return file.type==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:
 file.type==='image/png'?b.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':
 file.type==='image/webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':
 file.type==='application/pdf'?ascii(0,5)==='%PDF-':false;
}
async function prepare(file,compress){
 if(!file||!Object.hasOwn(types,file.type))throw Error('Seleccioná un JPG, PNG, WEBP o PDF válido.');
 if(!file.size||file.size>LIMIT)throw Error('El archivo debe pesar entre 1 byte y 10 MB.');
 if(!await signature(file))throw Error('El contenido del archivo no coincide con su formato.');
 if(!compress||!file.type.startsWith('image/')||file.size<1024*1024)return {blob:file,type:file.type};
 // Downsize heavy images. No compression of PDFs, no processing of unknown formats.
 try{
  const bitmap=await createImageBitmap(file);
  try{
   const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx)return {blob:file,type:file.type};
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.86));
   if(blob?.type==='image/webp'&&blob.size>0&&blob.size<file.size)return {blob,type:blob.type};
  }finally{bitmap.close()}
 }catch(e){/* Keep the original if conversion is unavailable. */}
 return {blob:file,type:file.type};
}
function style(){
 if(document.getElementById('ge-media-style'))return;
 const s=el('style');s.id='ge-media-style';s.textContent=`
 .ge-media-menu[hidden]{display:none!important}
 .ge-media-dialog{box-sizing:border-box;width:min(920px,calc(100% - 24px));max-width:none;max-height:90dvh;max-height:90vh;border:1px solid #dce5e9;border-radius:16px;padding:0;color:#122b40;background:white;overflow:auto;box-shadow:0 20px 80px #0005}
 .ge-media-dialog::backdrop{background:#071727b5}
 .ge-media-head{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#0c1b27;color:white;padding:18px 22px}
 .ge-media-head h2{font-size:clamp(21px,4vw,28px);line-height:1.15;letter-spacing:-.025em;margin:0;color:white}
 .ge-media-head button{color:white;background:transparent;border-color:#8baabb;flex:none}
 .ge-media-head button:hover{background:#243e4d}
 .ge-media-body{padding:20px 22px}
 .ge-media-warning{background:#f3f8fa;border:1px solid #d8e6ea;padding:12px;border-radius:8px;font-size:13px;line-height:1.5;color:#324d5b}
 .ge-media-upload{border:1px dashed #8bb9c3;border-radius:12px;padding:14px;display:grid;gap:10px;margin:16px 0}
 .ge-media-upload input[type=file]{max-width:100%;font:inherit}
 .ge-media-upload label{font-size:13px;display:flex;align-items:center;gap:7px}
 .ge-media-tools,.ge-media-pager{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:14px 0}
 .ge-media-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}
 .ge-media-item{display:flex;flex-direction:column;border:1px solid #dce5e9;border-radius:10px;overflow:hidden;min-width:0;background:#fff;padding:0 0 10px}
 .ge-media-thumb{height:108px;width:100%;object-fit:contain;background:#edf4f6}
 .ge-media-fileicon{height:108px;display:grid;place-items:center;font-size:25px;font-weight:750;color:#24808b;background:#edf4f6}
 .ge-media-name{font-size:12px;font-weight:650;overflow-wrap:anywhere;margin:8px 10px}
 .ge-media-item button{margin:4px 10px;min-height:34px;font-size:12px;padding:6px 8px}
 .ge-media-item a{margin:5px 10px;font-size:12px}
 .ge-media-status{font-size:13px;overflow-wrap:anywhere;min-height:22px}
 .ge-media-field{display:flex;flex-wrap:wrap;gap:7px;margin:-4px 0 12px}
 .ge-media-field button{font-size:12px;padding:7px 10px}
 .ge-media-dialog button:disabled{opacity:.55;cursor:not-allowed}
 @media(max-width:540px){.ge-media-body{padding:12px}.ge-media-head{padding:14px}.ge-media-results{grid-template-columns:repeat(2,minmax(0,1fr))}.ge-media-item button{margin:4px 6px}.ge-media-name{margin:8px 6px}.ge-media-upload{padding:10px}.ge-media-upload input{width:100%}}
 `;document.head.append(s);
}
function extended(options){
 const editor=original.apply(this,arguments);
 const {db,authorizedRole,adminLink}=options;
 const menu=adminLink?.closest('.ge-editor-wrap')?.querySelector('.ge-editor-menu');
 const editDialog=document.querySelector('.ge-editor-dialog');
 if(!menu||!editDialog||!editor?.setRole||!db?.storage)return editor;
 style();
 const store=db.storage.from(BUCKET);
 let role=null,offset=0,filter='all',target=null,version=0,busy=false,hasNext=false;
 const modal=el('dialog',undefined,'ge-media-dialog');
 modal.setAttribute('aria-labelledby','ge-media-title');
 const head=el('div',undefined,'ge-media-head');
 const title=el('h2','Biblioteca multimedia');title.id='ge-media-title';
 const close=btn('Cerrar',()=>{if(!busy)modal.close()});head.append(title,close);
 const body=el('div',undefined,'ge-media-body');
 const warning=el('p','Los archivos que subas serán públicos desde su URL, incluso antes de publicar una tarjeta. No subas información confidencial ni archivos sin autorización.','ge-media-warning');
 const uploadBox=el('div',undefined,'ge-media-upload');
 const input=el('input');input.type='file';input.setAttribute('aria-label','Seleccionar archivo público');input.accept=Object.keys(types).join(',');
 const compress=el('input');compress.type='checkbox';compress.checked=true;
 const label=el('label');label.append(compress,document.createTextNode('Optimizar imágenes de más de 1 MB (si es posible)'));
 const up=btn('Subir archivo público',upload);
 uploadBox.append(input,label,el('small','JPG, PNG, WEBP o PDF · hasta 10 MB'),up);
 const tools=el('div',undefined,'ge-media-tools');
 const kind=el('select');kind.setAttribute('aria-label','Tipo de archivo');
 for(const [v,t] of [['all','Todos los archivos'],['image','Imágenes'],['pdf','Documentos PDF']]){const o=el('option',t);o.value=v;kind.append(o)}
 kind.value='all';
 const refresh=btn('Actualizar',()=>{offset=0;load()});
 tools.append(kind,refresh);
 const results=el('div',undefined,'ge-media-results');
 const status=el('p','', 'ge-media-status');status.setAttribute('role','status');
 const pager=el('div',undefined,'ge-media-pager');
 const prev=btn('← Anterior',()=>{if(offset>=PAGE){offset-=PAGE;load()}});
 const next=btn('Siguiente →',()=>{if(hasNext){offset+=PAGE;load()}});
 pager.append(prev,next);
 body.append(warning,uploadBox,tools,status,results,pager);modal.append(head,body);document.body.append(modal);
 const option=btn('Biblioteca multimedia',()=>{menu.hidden=true;adminLink.setAttribute('aria-expanded','false');open('all',null)},'ge-media-menu');
 option.hidden=true;menu.append(option);
 async function requireAdmin(){if(role!=='admin'||await authorizedRole()!=='admin')throw Error('Acceso exclusivo para administradores.')}
 function matches(type){return filter==='all'||(filter==='image'&&type?.startsWith('image/'))||(filter==='pdf'&&type==='application/pdf')}
 function publicURL(path){
  const url=store.getPublicUrl(path)?.data?.publicUrl;
  if(!url||new URL(url).protocol!=='https:')throw Error('No se obtuvo una URL pública válida.');
  return url;
 }
 function setBusy(v){
  busy=v;input.disabled=up.disabled=refresh.disabled=kind.disabled=close.disabled=v;
  prev.disabled=v||offset===0;next.disabled=v||!hasNext;
  for(const b of results.querySelectorAll('button'))b.disabled=v;
 }
 function acceptsTarget(){return !target||target.isConnected&&editDialog.open}
 async function choose(url){
  try{
   await requireAdmin();
   if(!acceptsTarget())throw Error('El formulario de edición fue cerrado.');
   if(target){target.value=url;target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));modal.close();target?.focus();return}
   if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(url);status.textContent='Enlace copiado.';return}catch{}}
   const field=el('input');field.type='text';field.readOnly=true;field.value=url;status.textContent='Copiá este enlace:';status.append(field);field.focus();field.select();
  }catch(e){status.textContent=errorText(e)}
 }
 function render(item){
  const type=extType(item.name);if(!type||!matches(type))return;
  const url=publicURL(item.name);
  const card=el('article',undefined,'ge-media-item');
  if(type.startsWith('image/')){const img=el('img',undefined,'ge-media-thumb');img.src=url;img.alt=showName(item.name);img.loading='lazy';card.append(img)}
  else card.append(el('div','PDF','ge-media-fileicon'));
  const n=el('p',showName(item.name),'ge-media-name');n.title=item.name;card.append(n);
  const a=el('a','Ver archivo ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);
  card.append(btn(target?'Usar archivo':'Copiar enlace',()=>choose(url)));
  results.append(card);
 }
 async function load(message=''){
  const token=++version;setBusy(true);results.replaceChildren();status.textContent='Cargando archivos…';
  try{
   await requireAdmin();
   // Flat names, page size bounded. Filter locally and explain if page has no matches.
   const {data,error}=await store.list('',{limit:PAGE+1,offset,sortBy:{column:'name',order:'desc'}});
   if(error)throw error;
   if(token!==version||!modal.open)return;
   hasNext=data.length>PAGE;
   const items=data.slice(0,PAGE).filter(item=>item.id&&extType(item.name));
   for(const item of items)render(item);
   const summary=results.childElementCount?('Página '+(Math.floor(offset/PAGE)+1)+' · '+results.childElementCount+' archivos'):(hasNext?'Sin coincidencias en esta página. Podés avanzar a la siguiente.':'No hay archivos de este tipo en esta página.');
   status.textContent=message?message+' '+summary:summary;
  }catch(e){if(token===version){hasNext=false;status.textContent='No se pudo consultar la biblioteca: '+errorText(e)}}
  finally{if(token===version)setBusy(false)}
 }
 async function upload(){
  if(busy)return;
  const file=input.files?.[0];if(!file){status.textContent='Seleccioná un archivo antes de subirlo.';return}
  const token=++version;setBusy(true);status.textContent='Preparando archivo…';
  try{
   await requireAdmin();
   if(!matches(file.type))throw Error('El formato no corresponde a este campo.');
   const prepared=await prepare(file,compress.checked);
   await requireAdmin();
   if(token!==version||!modal.open)return;
   const name=Date.now()+'-'+crypto.randomUUID().slice(0,8)+'-'+safeName(file.name)+'.'+types[prepared.type];
   status.textContent='Subiendo archivo público…';
   const {data,error}=await store.upload(name,prepared.blob,{contentType:prepared.type,cacheControl:'3600',upsert:false});
   if(error)throw error;
   if(token!==version||!modal.open)return;
   input.value='';
   if(target){
    await requireAdmin();
    if(!acceptsTarget())throw Error('Archivo subido; el formulario fue cerrado. Podés reutilizarlo desde la biblioteca.');
    const url=publicURL(data.path||name);
    target.value=url;target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));
    modal.close();
   }else{offset=0;await load('Archivo subido correctamente.')}
  }catch(e){if(token===version)status.textContent='No se pudo completar la operación: '+errorText(e)}
  finally{if(token===version)setBusy(false)}
 }
 async function open(type,field){
  try{
   await requireAdmin();
   if(field&&(!field.isConnected||!editDialog.open))return;
   if(modal.open)return;
   target=field;filter=type;offset=0;hasNext=false;kind.value=type;kind.hidden=!!field;
   input.accept=type==='image'?'image/jpeg,image/png,image/webp':type==='pdf'?'application/pdf':Object.keys(types).join(',');
   input.value='';modal.showModal();await load();
  }catch(e){alert(errorText(e))}
 }
 kind.addEventListener('change',()=>{filter=kind.value;offset=0;load()});
 modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 modal.addEventListener('close',()=>{version++;target=null;input.value='';results.replaceChildren();status.textContent='';setBusy(false)});
 const decorated=new WeakSet();
 function decorate(){
  if(role!=='admin'||!editDialog.open)return;
  for(const label of editDialog.querySelectorAll('label')){
   const field=label.querySelector('input[type=text]');
   if(!field||decorated.has(field))continue;
   const name=[...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
   const type=/^(Imagen|Fotografía|Portada|Icono|Ícono|Logo)\b/i.test(name)?'image':/^URL pública(?: del CV)?$/i.test(name)?'pdf':null;
   if(!type)continue;
   decorated.add(field);
   const row=el('div',undefined,'ge-media-field');
   row.append(btn(type==='image'?'📷 Subir o elegir imagen':'📄 Subir o elegir PDF',()=>open(type,field)));
   label.after(row);
  }
 }
 const observer=new MutationObserver(decorate);
 observer.observe(editDialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 const baseSetRole=editor.setRole;
 editor.setRole=function(r){
  const result=baseSetRole.apply(this,arguments);role=r;
  option.hidden=r!=='admin';
  if(r!=='admin'){
   version++;
   if(modal.open)modal.close();
   for(const b of editDialog.querySelectorAll('.ge-media-field'))b.remove();
  }else decorate();
  return result;
 };
 return editor;
}
extended.geolabMedia=true;
window.createGeolabEditor=extended;
})();
