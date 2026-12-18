/* GEOLab | Registro institucional de accesos | 2026-12-18
 * Cargar después de editor-visual.js y antes de acceso.js.
 * La autorización real reside en la RPC geolab_access_logs de Supabase.
 */
(() => {
  'use strict';
  const original = window.createGeolabEditor;
  if (typeof original !== 'function' || original.geolabAccessLogs) return;

  const PAGE = 50;
  const dateFormat = new Intl.DateTimeFormat('es-PY', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Asuncion'
  });

  function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function button(text, cls) {
    const el = element('button', text, cls);
    el.type = 'button';
    return el;
  }
  function style() {
    if (document.getElementById('ge-access-log-style')) return;
    const css = element('style');
    css.id = 'ge-access-log-style';
    css.textContent = `
      .ge-editor-menu .ge-access-log-option[hidden]{display:none!important}
      .ge-access-log-dialog{box-sizing:border-box;width:min(880px,calc(100% - 24px));max-width:none;max-height:90vh;max-height:90dvh;border:1px solid #d7e4ea;border-radius:16px;padding:0;color:#122b40;background:#fff;box-shadow:0 22px 80px #0005;overflow:auto}
      .ge-access-log-dialog::backdrop{background:#071727b5}
      .ge-access-log-head{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#071727;color:white;padding:20px 24px}
      .ge-access-log-head h2{font-size:clamp(21px,4vw,29px);margin:0;color:white;letter-spacing:-.025em;line-height:1.2}
      .ge-access-log-head button{color:white;background:transparent;border-color:#8baabb;padding:7px 12px;flex:none}
      .ge-access-log-head button:hover{background:#254457}
      .ge-access-log-body{padding:20px 24px}
      .ge-access-log-body p{margin:0 0 14px;font-size:14px;color:#53677a}
      .ge-access-log-toolbar,.ge-access-log-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .ge-access-log-toolbar{margin-bottom:12px}
      .ge-access-log-pager{margin-top:16px}
      .ge-access-log-status{font-size:14px;color:#53677a;overflow-wrap:anywhere}
      .ge-access-log-table-wrap{overflow:auto;max-width:100%;border:1px solid #dce5e9;border-radius:10px}
      .ge-access-log-table{width:100%;border-collapse:collapse;text-align:left;font-size:14px;table-layout:auto}
      .ge-access-log-table th,.ge-access-log-table td{padding:12px 14px;vertical-align:top;border-bottom:1px solid #e5edf0}
      .ge-access-log-table th{background:#eef5f7;color:#122b40;white-space:nowrap}
      .ge-access-log-table tbody tr:last-child td{border-bottom:0}
      .ge-access-log-table td:nth-child(2){overflow-wrap:anywhere;min-width:125px}
      .ge-access-log-table td:first-child{white-space:nowrap}
      .ge-access-log-pill{display:inline-block;padding:4px 9px;border-radius:20px;background:#e8edf2;color:#344b60;font-size:12px;font-weight:650}
      .ge-access-log-pill.login{background:#dff5eb;color:#126044}
      .ge-access-log-dialog button:disabled{opacity:.5;cursor:default}
      @media(max-width:600px){.ge-access-log-head,.ge-access-log-body{padding:14px}.ge-access-log-table th,.ge-access-log-table td{padding:9px 8px;font-size:12px}.ge-access-log-table td:first-child{white-space:normal;min-width:83px}.ge-access-log-table td:nth-child(2){min-width:90px}.ge-access-log-pill{white-space:normal;line-height:1.2}.ge-access-log-pager button{flex:1}}
    `;
    document.head.append(css);
  }

  function extended(options) {
    const editor = original.call(this, options);
    const { db, authorizedRole, run, adminLink } = options;
    const menu = adminLink.closest('.ge-editor-wrap')?.querySelector('.ge-editor-menu');
    if (!menu || typeof editor.setRole !== 'function') return editor;

    const item = button('Registro de accesos', 'ge-access-log-option');
    item.hidden = true;
    menu.append(item);
    style();

    let role = null, dialog = null, tbody, status, prev, next, reload, page = 0;
    let generation = 0;
    let hasMore = false;

    function reset() {
      generation++;
      if (tbody) tbody.replaceChildren();
      if (status) status.textContent = '';
      if (dialog?.open) dialog.close();
    }
    function makeDialog() {
      if (dialog) return;
      dialog = element('dialog', undefined, 'ge-access-log-dialog');
      dialog.setAttribute('aria-labelledby','ge-access-log-title');
      const head = element('div',undefined,'ge-access-log-head');
      const heading = element('h2','Registro de accesos');
      heading.id = 'ge-access-log-title';
      const close = button('Cerrar');
      close.setAttribute('aria-label','Cerrar registro de accesos');
      head.append(heading,close);

      const body = element('div',undefined,'ge-access-log-body');
      const description = element('p','Eventos de autenticación registrados por Supabase. Horario de Paraguay.');
      const tools = element('div',undefined,'ge-access-log-toolbar');
      status = element('span','','ge-access-log-status');
      status.setAttribute('role','status');
      status.setAttribute('aria-live','polite');
      reload = button('Actualizar');
      tools.append(status,reload);

      const wrap = element('div',undefined,'ge-access-log-table-wrap');
      const table = element('table',undefined,'ge-access-log-table');
      const thead = element('thead');
      const header = element('tr');
      for (const title of ['Fecha y hora','Usuario','Actividad']) {
        const th = element('th',title); th.scope = 'col'; header.append(th);
      }
      thead.append(header);
      tbody = element('tbody');
      table.append(thead,tbody);
      wrap.append(table);

      const pager = element('div',undefined,'ge-access-log-pager');
      prev = button('← Anterior'); next = button('Siguiente →');
      pager.append(prev,next);
      body.append(description,tools,wrap,pager);
      dialog.append(head,body);
      document.body.append(dialog);

      close.addEventListener('click',reset);
      dialog.addEventListener('cancel',e=>{e.preventDefault();reset();});
      dialog.addEventListener('close',()=>{if(!dialog.open){generation++;tbody.replaceChildren();status.textContent='';}});
      reload.addEventListener('click',()=>load(0));
      prev.addEventListener('click',()=>load(Math.max(0,page-1)));
      next.addEventListener('click',()=>{if(hasMore)load(page+1);});
    }

    function rowMessage(text) {
      const tr=element('tr'), td=element('td',text);
      td.colSpan=3; tr.append(td); tbody.append(tr);
    }
    async function load(target) {
      if(role!=='admin'||!dialog?.open) return;
      const mine=++generation;
      tbody.replaceChildren();
      status.textContent='Cargando registros…';
      prev.disabled=next.disabled=reload.disabled=true;
      try {
        if(await authorizedRole()!=='admin') throw new Error('Acceso no autorizado.');
        if(mine!==generation||role!=='admin'||!dialog.open) return;
        const result=await run(db.rpc('geolab_access_logs',{p_limit:PAGE+1,p_offset:target*PAGE}));
        if(mine!==generation||role!=='admin'||!dialog.open) return;
        const rows=Array.isArray(result)?result:[];
        page=target; hasMore=rows.length>PAGE;
        const shown=rows.slice(0,PAGE);
        for(const record of shown) {
          const tr=element('tr');
          const d=record.fecha?new Date(record.fecha):null;
          const date=d&&Number.isFinite(d.getTime())?dateFormat.format(d):'—';
          tr.append(element('td',date),element('td',record.usuario||'Usuario no identificado'));
          const td=element('td');
          td.append(element('span',record.actividad||'—','ge-access-log-pill'+(record.actividad==='Inicio de sesión'?' login':'')));
          tr.append(td); tbody.append(tr);
        }
        if(!shown.length) rowMessage('No hay registros en esta página.');
        status.textContent='Página '+(page+1)+' · '+shown.length+' registros'+(hasMore?' · Hay más registros':'');
        prev.disabled=page===0; next.disabled=!hasMore;
      } catch(e) {
        if(mine!==generation||!dialog.open) return;
        status.textContent='No se pudo consultar el registro: '+(e?.message||'Error de conexión.');
        rowMessage('Volvé a intentar con Actualizar.');
        prev.disabled=next.disabled=true;
      } finally {
        if(mine===generation&&dialog.open) reload.disabled=false;
      }
    }

    item.addEventListener('click',async()=>{
      if(role!=='admin')return;
      menu.hidden=true;
      adminLink.setAttribute('aria-expanded','false');
      makeDialog();
      if(!dialog.open) dialog.showModal();
      load(0);
    });

    const baseSetRole=editor.setRole;
    editor.setRole=function(r){
      const result=baseSetRole.call(this,r);
      role=r;
      item.hidden=r!=='admin';
      if(r!=='admin') reset();
      return result;
    };
    // Limpiar inmediatamente al cerrar sesión, incluso antes del próximo render del menú.
    db.auth.onAuthStateChange((event)=>{
      if(event==='SIGNED_OUT'){
        role=null;item.hidden=true;reset();
      }
    });
    return editor;
  }
  extended.geolabAccessLogs=true;
  window.createGeolabEditor=extended;
})();
