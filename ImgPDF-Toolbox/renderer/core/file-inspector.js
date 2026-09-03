// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/file-inspector.js
// Descripción: Panel «Lo que contiene cada archivo» de las herramientas de privacidad. Consulta
//              los detalles de cada archivo de la lista (metadatos, ubicación, formularios…),
//              muestra un resumen del lote y el detalle del archivo elegido en un selector, y
//              guarda los resultados para no repetir consultas al cambiar la configuración.
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades ───────────────────────────────────────────────────────────────

// Tabla de dos columnas a partir de filas { label, value, warn }. Los valores se escapan.
function inspectorTable(rows) {
  if (!rows.length) return '';
  return `<div class="inspector-table">${rows.map(r => `
    <div class="inspector-row${r.warn ? ' is-warn' : ''}">
      <span class="inspector-label">${r.warn ? icon('alert', 13) + ' ' : ''}${escapeAttr(r.label)}</span>
      <span class="inspector-value">${escapeAttr(r.value)}</span>
    </div>`).join('')}</div>`;
}

// ── Componente ───────────────────────────────────────────────────────────────

// container: elemento donde se dibuja el panel.
// load(file)              → Promise<detalles> (lo que devuelva window.api; ok:false para errores).
// render(detalles, file)  → HTML del detalle de un archivo.
// summary(lista)          → HTML del resumen del lote, con lista = [{ file, details }] ya cargados.
// onLoaded(lista)         → se llama al terminar de consultar la lista.
// Devuelve { setFiles(files), get(file), all() }.
function createFileInspector(container, { load, render, summary = () => '', onLoaded = () => {} }) {
  const cache = new Map();
  let files = [], selected = null, token = 0;

  container.innerHTML = `
    <div class="inspector">
      <div class="inspector-summary"></div>
      <select class="font-select inspector-select" aria-label="Archivo a revisar"></select>
      <div class="inspector-body"></div>
    </div>`;
  const $summary = container.querySelector('.inspector-summary');
  const $select  = container.querySelector('.inspector-select');
  const $body    = container.querySelector('.inspector-body');

  const loaded = () => files.filter(f => cache.has(f)).map(file => ({ file, details: cache.get(file) }));

  function paint() {
    container.style.display = files.length ? '' : 'none';
    if (!files.length) return;
    $select.style.display = files.length > 1 ? '' : 'none';
    $select.innerHTML = files.map(f => `<option value="${escapeAttr(f)}"${f === selected ? ' selected' : ''}>${escapeAttr(basename(f))}</option>`).join('');
    $summary.innerHTML = files.length > 1 ? summary(loaded()) : '';
    const details = cache.get(selected);
    $body.innerHTML = !details
      ? `<p class="option-hint">${iconLabel('loader', 'Revisando el archivo...', 14)}</p>`
      : details.ok === false
        ? `<p class="inspector-error">${iconLabel('alert', details.error || 'No se pudo leer el archivo.', 14)}</p>`
        : render(details, selected);
  }

  $select.addEventListener('change', () => { selected = $select.value; paint(); });

  // Consulta en orden los archivos que aún no estén en caché. Un cambio de lista a mitad de
  // camino deja sin efecto la consulta anterior.
  async function loadMissing() {
    const my = ++token;
    for (const file of files) {
      if (cache.has(file)) continue;
      let details;
      try { details = await load(file); } catch (e) { details = { ok: false, error: String(e.message || e) }; }
      if (my !== token) return;
      cache.set(file, details);
      paint();
    }
    if (my === token) onLoaded(loaded());
  }

  return {
    setFiles(list) {
      files = [...list];
      if (!files.includes(selected)) selected = files[0] || null;
      paint();
      loadMissing();
    },
    get: file => cache.get(file),
    all: loaded,
  };
}
