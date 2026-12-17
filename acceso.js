(async()=>{
const $=s=>document.querySelector(s), cfg=window.GEOLAB_CONFIG, msg=t=>{if($('#message'))$('#message').textContent=t};
const fields={'hero_lead':['.hero .lead','Subtítulo de portada'],'about_title':['#nosotros h2','Título Sobre nosotros'],'about_1':['#nosotros .split > div:first-child > p:nth-of-type(2)','Sobre nosotros – primer párrafo'],'about_2':['#nosotros .split > div:first-child > p:nth-of-type(3)','Sobre nosotros – segundo párrafo'],'projects_title':['#proyectos > h2','Título de proyectos'],'team_title':['#miembros > h2','Título de miembros'],'education_title':['#educacion > h2','Título de educación'],'docs_title':['#documentos > h2','Título de documentos']};
if(!cfg||cfg.key.startsWith('TU_')||!window.supabase){msg('Falta configurar Supabase o no se pudo cargar la conexión.');return;}
const db=window.supabase.createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true}});const run=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data};const safe=fn=>async e=>{try{await fn(e)}catch(err){msg(err.message)}};
// Portal público: comprobar permisos y abrir el destino, sin pasar por el panel.
const projectIds = ['hidraulica','alertas-desastres','incendios-seguimiento','parcelas-semilleras','casetas-vegetales','municipalidad-asuncion','observatorio-inundaciones'];
const adminOnly = new Set(['parcelas-semilleras','casetas-vegetales','municipalidad-asuncion','observatorio-inundaciones']);
const canAccess = (slug,r) => r==='admin' || (r==='member' && !adminOnly.has(slug));
async function authorizedRole(){
 const {data,error}=await db.auth.getSession();
 if(error)throw Error(error.message);
 if(!data.session)return null;
 const user=await db.auth.getUser();
 if(user.error)throw Error(user.error.message);
 if(!user.data.user)return null;
 const r=await run(db.rpc('geolab_role'));
 return ['admin','member'].includes(r)?r:null;
}
async function projectUrl(slug){
 if(!projectIds.includes(slug))return null;
 const row=await run(db.from('geolab_restricted_links').select('url').eq('slug',slug).maybeSingle());
 return validUrl(row?.url);
}
if(!$('#loginForm')){
 
 const nav=$('.access-link');
 const adminLink=document.createElement('a');
 adminLink.href='admin.html';
 adminLink.textContent='⋮';
 adminLink.title='Opciones de usuario';
 adminLink.setAttribute('aria-label','Opciones de usuario');
 adminLink.style.cssText='display:none;align-items:center;justify-content:center;font-size:26px;line-height:1;padding:6px 12px;border:1px solid #80ddea;border-radius:6px;color:#80ddea;text-decoration:none;';
 const memberLink=document.createElement('a');
 memberLink.href='admin.html';memberLink.textContent='Proyectos internos';memberLink.style.display='none';
 if(nav){nav.after(adminLink,memberLink);nav.parentElement.style.alignItems='center';}
 const analytics=window.createGeolabAnalytics?.({db,authorizedRole,run});
 if(analytics)analytics.record();
 const historyUI=window.createGeolabHistory?.({db,authorizedRole,run});
 const editor=window.createGeolabEditor({db,authorizedRole,run,adminLink,memberLink,analytics,historyUI});
 let currentRole=null;
 if(nav)nav.addEventListener('click',async e=>{
  if(!currentRole)return;
  e.preventDefault();
  try{await run(db.auth.signOut());await updatePortal();}catch(err){alert('No se pudo cerrar la sesión: '+err.message);}
 });
 async function updatePortal(){
  let r=null;
  try{r=await authorizedRole()}catch(e){console.warn('No se pudo comprobar la sesión',e)}
  currentRole=r;
  if(nav)nav.textContent=r?'Cerrar sesión':'Ingresar';
  adminLink.style.display=r?'inline-flex':'none';
 editor.setRole(r);
  memberLink.style.display=r==='member'?'block':'none';
  for(const a of document.querySelectorAll('.restricted-link'))a.textContent=canAccess(a.dataset.project,r)?'🔒 Acceder al proyecto ↗':'🔒 Iniciar sesión para acceder';
 }
 document.addEventListener('click',async e=>{
  const a=e.target.closest?.('.restricted-link');if(!a)return;
  e.preventDefault();if(a.dataset.busy)return;a.dataset.busy='1';
  const slug=a.dataset.project;
  let tab=null, opened=false;
  try{
   if(!projectIds.includes(slug))throw Error('Proyecto no reconocido.');
   // Abrir durante el clic para evitar el bloqueo de ventanas tras la consulta asíncrona.
   if(canAccess(slug,currentRole)){
    tab=window.open('about:blank','_blank');
    if(tab)tab.opener=null;
   }
   const r=await authorizedRole();
   if(!r){location.assign('admin.html?proyecto='+encodeURIComponent(slug));return;}
   if(!canAccess(slug,r)){alert('Este proyecto es exclusivo para administradores.');return;}
   const url=await projectUrl(slug);
   if(!url){alert('El enlace de este proyecto aún no está configurado.');return;}
   if(!tab || tab.closed){alert('No se pudo abrir la nueva pestaña. Permití las ventanas emergentes para este sitio e intentá nuevamente.');return;}
   tab.location.replace(url);opened=true;
  }catch(err){alert('No se pudo acceder al proyecto: '+err.message)}finally{if(tab&&!opened&&!tab.closed)tab.close();delete a.dataset.busy;}
 });
 document.addEventListener('geolab:cards-changed',()=>{for(const a of document.querySelectorAll('.restricted-link'))a.textContent=canAccess(a.dataset.project,currentRole)?'🔒 Acceder al proyecto ↗':'🔒 Iniciar sesión para acceder';});
 db.auth.onAuthStateChange(()=>{setTimeout(updatePortal,0)});
 window.addEventListener('pageshow',updatePortal);
 window.addEventListener('focus',updatePortal);
 updatePortal();
 await editor.load();
 return;
}
let role='',uid='',defaults={},values={};const panel=$('#panel');const clear=()=>{panel.hidden=true;$('#login').hidden=false;$('#restrictedList').replaceChildren();$('#draftList').replaceChildren();$('#roleList').replaceChildren();role='';uid='';};
const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=safe(fn);return b};
async function drafts(){const rows=await run(db.from('geolab_drafts').select('*').order('created_at',{ascending:false}));const list=$('#draftList');list.replaceChildren();for(const r of rows){const a=document.createElement('article');a.textContent=r.title+' — '+r.status+'\n'+r.description;if(role==='admin'){a.append(document.createElement('br'),button('Editar',()=>{const f=$('#draftForm');for(const k of ['id','title','description','status'])f.elements[k].value=r[k]}),button('Eliminar',async()=>{if(confirm('¿Eliminar este proyecto?')){await run(db.from('geolab_drafts').delete().eq('id',r.id));await drafts()}}))}list.append(a)}if(!rows.length)list.textContent='No hay proyectos registrados.';}
async function users(){const rows=await run(db.from('geolab_roles').select('*'));const list=$('#roleList');list.replaceChildren();for(const r of rows){const a=document.createElement('article');a.textContent=r.id+' — '+r.role;if(r.id!==uid)a.append(button('Cambiar permiso',()=>{const f=$('#roleForm');f.elements.id.value=r.id;f.elements.role.value=r.role}));list.append(a)}}
async function content(){values=Object.fromEntries((await run(db.from('geolab_content').select('*'))).map(r=>[r.key,r.value]));try{const html=await (await fetch('index.html')).text();const doc=new DOMParser().parseFromString(html,'text/html');for(const [k,[sel]] of Object.entries(fields))defaults[k]=doc.querySelector(sel)?.textContent.trim()||''}catch{};$('#contentKey').replaceChildren(...Object.entries(fields).map(([k,v])=>new Option(v[1],k)));showValue()}
function showValue(){const f=$('#contentForm');f.elements.value.value=values[f.elements.key.value]??defaults[f.elements.key.value]??'';}

const restrictedNames = { 'hidraulica':'Paneles de Simulación Hidráulica', 'alertas-desastres':'Panel de seguimiento de eventos', 'incendios-seguimiento':'Alerta de Incendios y Seguimiento', 'parcelas-semilleras':'Monitoreo de parcelas semilleras de soja y trigo 2024-2025 DISE SENAVE', 'casetas-vegetales':'GEOVisor de casetas vegetales del distrito de 3 de febrero, Caaguazú', 'municipalidad-asuncion':'Panel de Monitoreo y Gestión de Actividades de la Municipalidad de Asunción', 'observatorio-inundaciones':'Observatorio de Inundaciones' };
const requestedProject = new URLSearchParams(location.search).get('proyecto');
function validUrl(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:null}catch{return null}}
async function restricted(){
 const rows=await run(db.from('geolab_restricted_links').select('slug,url'));
 const list=$('#restrictedList');list.replaceChildren();
 for(const [slug,title] of Object.entries(restrictedNames)){
  if(!canAccess(slug,role))continue;
  const row=rows.find(r=>r.slug===slug); const url=validUrl(row?.url);const a=document.createElement('article');a.id='restricted-'+slug;
  const h=document.createElement('h3');h.textContent=title;a.append(h);
  if(url){const link=document.createElement('a');link.className='btn';link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Abrir proyecto ↗';a.append(link)}else{const p=document.createElement('p');p.textContent='Enlace aún no configurado.';a.append(p)}
  if(role==='admin'){
   const form=document.createElement('form');const label=document.createElement('label');label.textContent='URL privada (HTTPS)';const input=document.createElement('input');input.type='url';input.placeholder='https://...';input.value=url||'';label.append(input);form.append(label);const save=document.createElement('button');save.textContent='Guardar enlace';form.append(save);
   const feedback=document.createElement('p');feedback.setAttribute('role','status');form.append(feedback);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const value=input.value.trim();if(value&&!validUrl(value))throw Error('Ingresá una URL HTTPS válida.');const saved=await run(db.from('geolab_restricted_links').upsert({slug,url:value?validUrl(value):null}).select('slug').single());if(!saved)throw Error('No se confirmó el guardado.');await restricted();msg('Enlace actualizado.');const dest=document.getElementById('restricted-'+slug);if(dest){const p=document.createElement('p');p.textContent='Enlace actualizado.';dest.append(p)}}catch(err){feedback.textContent=err.message;msg(err.message)}finally{save.disabled=false}};a.append(form);
  }list.append(a);
 }
}

async function refresh(){clear();const {data,error}=await db.auth.getUser();if(error||!data.user)return;uid=data.user.id;role=await run(db.rpc('geolab_role'));if(!['admin','member'].includes(role)){await db.auth.signOut();clear();msg('Cuenta sin autorización institucional.');return;}$('#identity').textContent=data.user.email+' — '+(role==='admin'?'Administrador':'Miembro');const admin=role==='admin';for(const s of ['#edit','#users','#draftForm'])$(s).hidden=!admin;await drafts();await restricted();if(admin){await content();await users()}$('#login').hidden=true;panel.hidden=false;msg('');if(Object.hasOwn(restrictedNames,requestedProject)){if(!canAccess(requestedProject,role)){msg('Este proyecto es exclusivo para administradores.');return;}const url=await projectUrl(requestedProject);if(url){location.replace(url);return;}msg('El enlace solicitado aún no está configurado.');document.getElementById('restricted-'+requestedProject)?.scrollIntoView({block:'center'});}}
$('#loginForm').onsubmit=safe(async e=>{e.preventDefault();const f=e.target;await run(db.auth.signInWithPassword({email:f.elements.email.value,password:f.elements.password.value}));f.reset();const r=await authorizedRole();if(!r){await db.auth.signOut();clear();msg('Cuenta sin autorización institucional.');return;}location.replace('index.html'+(requestedProject?'#proyectos':''));});$('#logout').onclick=safe(async()=>{await run(db.auth.signOut());clear();location.replace('index.html')});$('#contentKey').onchange=showValue;
$('#contentForm').onsubmit=safe(async e=>{e.preventDefault();const f=e.target;await run(db.from('geolab_content').upsert({key:f.elements.key.value,value:f.elements.value.value}));await content();msg('Cambio publicado.')});
$('#draftForm').onsubmit=safe(async e=>{e.preventDefault();const f=e.target,r={title:f.elements.title.value,description:f.elements.description.value,status:f.elements.status.value};await run(f.elements.id.value?db.from('geolab_drafts').update(r).eq('id',f.elements.id.value):db.from('geolab_drafts').insert(r));f.reset();await drafts();msg('Proyecto guardado.')});
$('#roleForm').onsubmit=safe(async e=>{e.preventDefault();const f=e.target;if(f.elements.id.value===uid)throw Error('No se puede modificar el permiso propio.');await run(db.from('geolab_roles').upsert({id:f.elements.id.value,role:f.elements.role.value}));f.reset();await users();msg('Permiso guardado.')});
db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')clear()});await safe(refresh)();
})();
