/* Estadísticas privadas del HUB GEOLab. Usa la conexión Supabase existente. */
window.createGeolabAnalytics = function ({ db, authorizedRole, run }) {
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const permitted = role => role === 'admin' || role === 'member';
  const option = el('button', '▥ Visualizaciones');
  option.type = 'button';

  const dialog = el('dialog', undefined, 'ge-visits-dialog');
  dialog.setAttribute('aria-labelledby', 'ge-visits-title');
  const header = el('header', undefined, 'ge-visits-header');
  const title = el('h2', 'Visualizaciones del sitio');
  title.id = 'ge-visits-title';
  const close = el('button', '×', 'ge-visits-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Cerrar visualizaciones');
  header.append(title, close);
  const status = el('p', '', 'ge-visits-status');
  status.setAttribute('role', 'status');
  const content = el('div');
  const refresh = el('button', 'Actualizar estadísticas', 'ge-visits-refresh');
  refresh.type = 'button';
  dialog.append(header, status, content, refresh);
  document.body.append(dialog);

  let role = null;
  let generation = 0;
  let recording;
  const count = value => new Intl.NumberFormat('es-PY').format(Number(value) || 0);
  const niceDate = value => String(value || '').split('-').reverse().join('/');

  function clear() {
    generation++;
    refresh.disabled = false;
    content.replaceChildren();
    status.textContent = '';
  }
  close.onclick = () => { dialog.close(); clear(); };
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  dialog.addEventListener('cancel', clear);

  function render(data) {
    const cards = el('div', undefined, 'ge-visits-grid');
    [
      ['Visitas acumuladas', data.total],
      ['Navegadores únicos', data.unique_browsers],
      ['Visitas de hoy', data.today],
      ['Últimos 7 días', data.last_7_days]
    ].forEach(([label, value]) => {
      const card = el('div', undefined, 'ge-visits-card');
      card.append(el('span', label), el('strong', count(value)));
      cards.append(card);
    });
    const chart = el('div', undefined, 'ge-visits-chart');
    chart.append(el('h3', 'Visitas por día · últimos 7 días'));
    const days = Array.isArray(data.daily) ? data.daily : [];
    const max = Math.max(1, ...days.map(d => Number(d.visits) || 0));
    for (const day of days) {
      const row = el('div', undefined, 'ge-visits-bar-row');
      const label = el('span', niceDate(day.day).slice(0, 5));
      const track = el('div', undefined, 'ge-visits-track');
      const fill = el('div', undefined, 'ge-visits-fill');
      fill.style.width = Math.max(0, Math.min(100, Number(day.visits) / max * 100)) + '%';
      track.append(fill);
      row.append(label, track, el('strong', count(day.visits)));
      chart.append(row);
    }
    const since = data.first_day ? 'Registro desde el ' + niceDate(data.first_day) + '. ' : 'Todavía no hay visitas registradas. ';
    const note = el('p', since + 'Hora de Paraguay. Se registra como máximo una visita por navegador en cada intervalo fijo de 30 minutos. Los navegadores únicos son una aproximación, no personas identificadas.', 'ge-visits-note');
    content.replaceChildren(cards, chart, note);
  }

  async function load() {
    if (!dialog.open || !permitted(role)) return;
    const version = ++generation;
    refresh.disabled = true;
    status.textContent = 'Cargando estadísticas…';
    content.replaceChildren();
    try {
      if (!permitted(await authorizedRole())) throw Error('Acceso no autorizado.');
      if (recording) await recording;
      const data = await run(db.rpc('geolab_visit_stats'));
      if (version !== generation || !dialog.open || !permitted(role)) return;
      render(data);
      status.textContent = '';
    } catch (err) {
      if (version === generation && dialog.open) status.textContent = 'No se pudieron cargar las estadísticas. Verificá la conexión y la configuración de Supabase.';
      console.warn('GEOLab: estadísticas', err.message);
    } finally {
      if (version === generation) refresh.disabled = false;
    }
  }
  option.onclick = () => {
    if (!permitted(role)) return;
    if (!dialog.open) dialog.showModal();
    load();
  };
  refresh.onclick = load;

  function setRole(newRole) {
    role = newRole;
    option.hidden = !permitted(role);
    if (!permitted(role)) {
      if (dialog.open) dialog.close();
      clear();
    }
  }
  function record() {
    if (recording) return recording;
    recording = (async () => {
      try {
        if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return;
        const key = 'geolab.hub.analytics.browser.v1';
        let id = localStorage.getItem(key);
        if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id || '')) {
          id = crypto.randomUUID();
          localStorage.setItem(key, id);
        }
        await run(db.rpc('geolab_record_visit', { p_visitor_id: id }));
      } catch (err) { console.warn('GEOLab: visita no registrada', err.message); }
    })();
    return recording;
  }
  setRole(null);
  return { option, setRole, record };
};
