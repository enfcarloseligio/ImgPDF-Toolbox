// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/layout-preview.js
// Descripción: Vista previa de las herramientas de maquetación de PDF (Páginas por hoja y
//              Márgenes y tamaño). Arma solo la hoja o página pedida del resultado del primer
//              PDF, con el mismo proceso que el lote, y la muestra con navegación entre hojas,
//              tamaño de la hoja y zoom. Se actualiza sola al cambiar las opciones (con espera)
//              y hace una petición a la vez. Usa el mismo aspecto que las demás vistas previas.
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades ───────────────────────────────────────────────────────────────

// Nombre del tamaño estándar que corresponde a unas medidas en puntos, si lo hay.
const PAPER_NAMES = [
  { name: 'A4', w: 595.28, h: 841.89 }, { name: 'Carta', w: 612, h: 792 }, { name: 'Oficio', w: 612, h: 1008 },
  { name: 'A3', w: 841.89, h: 1190.55 }, { name: 'A5', w: 419.53, h: 595.28 },
];

function paperName(widthPt, heightPt) {
  const [a, b] = [Math.min(widthPt, heightPt), Math.max(widthPt, heightPt)];
  const paper = PAPER_NAMES.find(p => Math.abs(p.w - a) < 2 && Math.abs(p.h - b) < 2);
  const mm = v => Math.round(v / 72 * 25.4);
  const orient = widthPt > heightPt ? 'horizontal' : 'vertical';
  return paper ? `${paper.name} ${orient}` : `${mm(widthPt)} × ${mm(heightPt)} mm`;
}

// ── Componente ───────────────────────────────────────────────────────────────

// tool       'nup' | 'format'
// getFile    () → ruta del primer PDF, o null
// getParams  () → parámetros del lote, o { error } con un aviso
// unit       nombre de cada página del resultado: «Hoja» o «Página»
// Devuelve { refresh() }.
function createLayoutPreview(container, { tool, getFile, getParams, unit = 'Hoja' }) {
  container.innerHTML = `<div class="apv">
    <div class="apv-nav" hidden>
      <button class="btn-toggle" type="button" data-lpv="prev" title="${unit} anterior">${icon('back', 16)}</button>
      <input type="number" class="num-input" data-lpv="page" min="1" value="1" title="${unit} de la vista previa">
      <span class="apv-pages" data-lpv="pages">/ 1</span>
      <button class="btn-toggle" type="button" data-lpv="next" title="${unit} siguiente">${icon('arrow-right', 16)}</button>
    </div>
    <div class="apv-stage is-loading" data-lpv="stage">
      <img class="apv-img lpv-img" data-lpv="img" alt="Vista previa del resultado" hidden>
      <div class="apv-status" data-lpv="status">Selecciona un PDF para ver el resultado.</div>
    </div>
    <p class="option-hint" data-lpv="caption"></p>
  </div>`;

  const part = name => container.querySelector(`[data-lpv="${name}"]`);
  const nav = container.querySelector('.apv-nav');
  attachImageZoom(part('stage'), part('img'));

  let page = 1, count = 1, lastFile = null;
  let timer = null, inFlight = false, dirty = false;

  const setStatus = (text, { loading = false, hideImage = false } = {}) => {
    part('status').textContent = text;
    part('status').hidden = !text;
    part('stage').classList.toggle('is-loading', loading);
    if (hideImage) part('img').hidden = true;
  };

  function paintNav() {
    nav.hidden = count < 2;
    part('page').value = page;
    part('page').max = count;
    part('pages').textContent = `/ ${count}`;
    part('prev').disabled = page <= 1;
    part('next').disabled = page >= count;
  }

  // ── Generación ─────────────────────────────────────────────────────────────
  async function run() {
    if (!container.isConnected) return;
    if (inFlight) { dirty = true; return; }

    const file = getFile();
    if (!file) {
      setStatus('Selecciona un PDF para ver el resultado.', { hideImage: true });
      part('caption').textContent = '';
      nav.hidden = true;
      return;
    }
    if (file !== lastFile) { page = 1; lastFile = file; }
    const params = getParams();
    if (params?.error) {
      setStatus(params.error, { hideImage: true });
      part('caption').textContent = '';
      return;
    }

    inFlight = true;
    setStatus('Actualizando vista previa…', { loading: true });
    const res = await window.api.pdfLayoutPreview({ tool, file, params, page });
    inFlight = false;
    if (!container.isConnected) return;

    if (res.ok) {
      page = res.page; count = res.count;
      part('img').src = `${toFileUrl(res.path)}?v=${Date.now()}`;
      part('img').hidden = false;
      setStatus('');
      part('caption').textContent = `${unit} ${page} de ${count} del resultado de «${basename(file)}» · ${paperName(res.widthPt, res.heightPt)}. Se genera con el mismo proceso que el lote.`;
      paintNav();
    } else {
      setStatus(res.error || 'No se pudo generar la vista previa.', { hideImage: true });
      part('caption').textContent = '';
    }
    if (dirty) { dirty = false; run(); }
  }

  const refresh = (delay = OUTPUT_PREVIEW_DELAY) => { clearTimeout(timer); timer = setTimeout(run, delay); };

  // ── Navegación entre hojas ─────────────────────────────────────────────────
  const goTo = n => {
    const next = Math.min(Math.max(1, n), count);
    if (next === page) return;
    page = next;
    paintNav();
    refresh(0);
  };
  part('prev').addEventListener('click', () => goTo(page - 1));
  part('next').addEventListener('click', () => goTo(page + 1));
  part('page').addEventListener('change', () => goTo(numInputValue(part('page'), page)));

  return { refresh: () => refresh() };
}
