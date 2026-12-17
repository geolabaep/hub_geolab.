/* GEOLab HUB: historial privado de cambios del contenido. */
window.createGeolabHistory = function ({ db, authorizedRole, run }) {
  const el = (tag, text, className) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (className) n.className = className;
    return n;
  };
  const button = (text, className) => {
    const n = el('button', text, className);
    n.type = 'button';
    return n;
  };
  const option = button('↶ Historial de modificaciones');
  const dialog = el('dialog', undefined, 'ge-history-dialog');
  dialog.setAttribute('aria-labelledby', 'ge-history-title');
  const header = el('header', undefined, 'ge-history-header');
  const heading = el('h2', 'Historial de modificaciones');
  heading.id = 'ge-history-title';
  const close = button('×', 'ge-history-close');
  close.setAttribute('aria-label', 'Cerrar historial');
  header.append(heading, close);

  const intro = el('p', 'Registro de cambios del contenido institucional. Consultá el valor anterior y el nuevo, o deshacé una modificación.', 'ge-history-intro');
  const toolbar = el('div', undefined, 'ge-history-toolbar');
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Buscar en registros cargados…';
  search.setAttribute('aria-label', 'Buscar en registros cargados');
  const refresh = button('Actualizar');
  toolbar.append(search, refresh);
  const status = el('p', '', 'ge-history-status');
  status.setAttribute('role', 'status');
  const list = el('div', undefined, 'ge-history-list');
  const more = button('Cargar más registros', 'ge-history-more');
  more.hidden = true;
  const detail = el('section', undefined, 'ge-history-detail');
  detail.hidden = true;
  dialog.append(header, intro, toolbar, status, list, more, detail);
  document.body.append(dialog);

  const dateFormat = new Intl.DateTimeFormat('es-PY', {
    timeZone:'America/Asuncion', dateStyle:'short', timeStyle:'short'
  });
  const date = value => {
    try { return dateFormat.format(new Date(value)); }
    catch { return String(value || ''); }
  };
  const labels = new Map();
  let role = null, request = 0, detailRequest = 0, busy = false;
  let rows = [], cursor = null, hasMore = false;
  const pageSize = 50;
  const operations = {INSERT:'Agregado', UPDATE:'Editado', DELETE:'Eliminado'};
  function actor(row) { return row.actor_email || (row.actor_id ? 'Usuario ' + row.actor_id : 'Sistema / SQL'); }
  function label(key) {
    if (labels.has(key)) return labels.get(key);
    const value = String(key || '');
    if (value.startsWith('cms_removed_')) return 'Visibilidad de tarjeta';
    if (value.startsWith('cms_card_')) return 'Tarjeta del sitio';
    if (value.startsWith('cms_year_')) return 'Año de pasantías';
    return value.replaceAll('_', ' ');
  }
  function setLabels(groups) {
    for (const group of groups || []) {
      for (const field of group.fields || []) {
        if (field.key) labels.set(field.key, (group.title || '') + ' · ' + (field.label || field.key));
      }
    }
  }
  function operation(row) {
    return row.restored_from_id ? 'Restauración' : operations[row.operation] || row.operation;
  }
  async function checkRole() {
    if (role !== 'admin' || await authorizedRole() !== 'admin') throw Error('Acceso exclusivo para administradores.');
  }
  function clearDetail() {
    detailRequest++;
    detail.replaceChildren();
    detail.hidden = true;
  }
  function clear() {
    request++;
    clearDetail();
    rows = []; cursor = null; hasMore = false; busy = false;
    list.replaceChildren();
    search.value = '';
    status.textContent = '';
    toolbar.hidden = false; list.hidden = false; more.hidden = true;
    refresh.disabled = false; more.disabled = false; close.disabled = false;
  }
  close.onclick = () => {
    if (busy) return;
    dialog.close();
    clear();
  };
  dialog.addEventListener('cancel', e => {
    if (busy) { e.preventDefault(); return; }
    clear();
  });
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  function render() {
    const term = search.value.trim().toLocaleLowerCase('es');
    const result = rows.filter(row => {
      const searchable = [label(row.content_key), row.content_key, actor(row), date(row.changed_at), operation(row)].join(' ').toLocaleLowerCase('es');
      return searchable.includes(term);
    });
    list.replaceChildren();
    if (!result.length) {
      const message = rows.length ? 'No hay coincidencias entre los registros cargados.' : 'Aún no hay modificaciones registradas.';
      list.append(el('p', message, 'ge-history-empty'));
    }
    for (const row of result) {
      const card = el('article', undefined, 'ge-history-card');
      const top = el('div', undefined, 'ge-history-card-top');
      const name = el('h3', label(row.content_key));
      const badge = el('span', operation(row), 'ge-history-badge');
      badge.dataset.operation = row.restored_from_id ? 'restore' : String(row.operation || '').toLowerCase();
      top.append(name, badge);
      const meta = el('p', actor(row) + ' · ' + date(row.changed_at), 'ge-history-meta');
      const key = el('p', row.content_key, 'ge-history-key');
      const view = button('Ver detalles');
      view.onclick = () => showDetail(row.id);
      card.append(top, meta, key, view);
      list.append(card);
    }
    more.hidden = !hasMore;
  }
  async function load(reset) {
    if (busy || role !== 'admin' || !dialog.open) return;
    if (!reset && !hasMore) return;
    const ticket = ++request;
    if (reset) { clearDetail(); rows = []; cursor = null; hasMore = false; list.replaceChildren(); more.hidden = true; }
    status.textContent = 'Cargando historial…';
    refresh.disabled = true; more.disabled = true;
    try {
      await checkRole();
      const data = await run(db.rpc('geolab_history_list', {
        p_limit: pageSize,
        p_before: reset ? null : cursor
      }));
      if (ticket !== request || !dialog.open || role !== 'admin') return;
      const page = Array.isArray(data) ? data : [];
      rows = reset ? page : rows.concat(page);
      cursor = page.length ? page[page.length - 1].id : cursor;
      hasMore = page.length === pageSize;
      render();
      status.textContent = rows.length ? rows.length + ' modificaciones cargadas.' : '';
    } catch (err) {
      if (ticket === request && dialog.open) status.textContent = 'No se pudo consultar el historial: ' + (err.message || 'Error de conexión.');
    } finally {
      if (ticket === request) { refresh.disabled = false; more.disabled = false; }
    }
  }
  function formatValue(value, exists) {
    if (!exists) return '(No existía el registro)';
    if (value === null || value === undefined) return '(Valor nulo)';
    const raw = String(value);
    try {
      const obj = JSON.parse(raw);
      if (obj !== null && typeof obj === 'object') return JSON.stringify(obj, null, 2);
    } catch {}
    return raw === '' ? '(Texto vacío)' : raw;
  }
  function showList() {
    clearDetail();
    toolbar.hidden = false;
    list.hidden = false;
    more.hidden = !hasMore;
    status.textContent = rows.length ? rows.length + ' modificaciones cargadas.' : '';
  }
  async function showDetail(id) {
    if (busy || role !== 'admin' || !dialog.open) return;
    const ticket = ++detailRequest;
    status.textContent = 'Cargando detalle…';
    try {
      await checkRole();
      const row = await run(db.rpc('geolab_history_detail', {p_id:id}));
      if (ticket !== detailRequest || !dialog.open || role !== 'admin') return;
      if (!row) throw Error('Modificación inexistente.');
      toolbar.hidden = true; list.hidden = true; more.hidden = true;
      detail.replaceChildren();
      const back = button('← Volver al historial');
      back.onclick = showList;
      const title = el('h3', label(row.content_key));
      const meta = el('p', operation(row) + ' · ' + actor(row) + ' · ' + date(row.changed_at), 'ge-history-meta');
      const key = el('p', row.content_key, 'ge-history-key');
      const values = el('div', undefined, 'ge-history-values');
      for (const [name, val, exists, css] of [
        ['Antes', row.old_value, row.operation !== 'INSERT', 'ge-history-before'],
        ['Después', row.new_value, row.operation !== 'DELETE', 'ge-history-after']
      ]) {
        const box = el('div', undefined, css);
        box.append(el('h4', name), el('pre', formatValue(val, exists)));
        values.append(box);
      }
      const explanation = el('p', 'Deshacer modifica el contenido público y añade una nueva entrada al historial. Si el contenido cambió posteriormente, la restauración se bloqueará para no sobrescribirlo.', 'ge-history-intro');
      const restore = button('Deshacer esta modificación', 'ge-history-restore');
      restore.onclick = () => restoreChange(row.id, restore, back);
      detail.append(back, title, meta, key, values, explanation, restore);
      detail.hidden = false; status.textContent = '';
    } catch (err) {
      if (ticket === detailRequest && dialog.open) status.textContent = 'No se pudo cargar el detalle: ' + (err.message || 'Error de conexión.');
    }
  }
  async function restoreChange(id, restore, back) {
    if (busy || role !== 'admin' || !dialog.open) return;
    if (!confirm('¿Deshacer esta modificación del sitio público? Se guardará un nuevo registro y se recargará la página.')) return;
    busy = true; restore.disabled = true; back.disabled = true; close.disabled = true;
    status.textContent = 'Restaurando contenido…';
    try {
      await checkRole();
      await run(db.rpc('geolab_history_restore', {p_id:id}));
      if (role !== 'admin' || !dialog.open) return;
      alert('Modificación deshecha. La restauración quedó registrada en el historial.');
      window.location.reload();
    } catch (err) {
      if (dialog.open && role === 'admin') status.textContent = 'No se pudo restaurar: ' + (err.message || 'Error de conexión.');
    } finally {
      busy = false; restore.disabled = false; back.disabled = false; close.disabled = false;
    }
  }
  search.oninput = render;
  refresh.onclick = () => load(true);
  more.onclick = () => load(false);
  option.onclick = () => {
    if (role !== 'admin') return;
    if (!dialog.open) {
      clear();
      dialog.showModal();
    }
    load(true);
  };
  function setRole(value) {
    role = value;
    option.hidden = role !== 'admin';
    if (role !== 'admin') {
      if (dialog.open) dialog.close();
      clear();
    }
  }
  setRole(null);
  return {option, setRole, setLabels};
};
