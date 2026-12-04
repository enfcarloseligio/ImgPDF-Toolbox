// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/compose-preview.js
// Descripción: Vista previa de las herramientas de composición (Collage, Mosaicos y GIF
//              animado) y de las utilidades (Comparar y Juego de iconos). Genera una versión
//              reducida del resultado con las imágenes de la lista y una línea que describe el
//              resultado real. Se actualiza sola al cambiar las opciones o la lista (con
//              espera), de una petición a la vez, y tiene zoom. Usa el mismo aspecto que las
//              demás vistas previas (.apv).
// ═════════════════════════════════════════════════════════════════════════════

// tool       'collage' | 'tiles' | 'animation' (composición) o 'compare' | 'icons' (utilidades)
// getFiles   () → lista de imágenes en su orden
// getParams  () → parámetros del proceso, o { error } con un aviso
// describe   (res) → texto bajo la vista previa (res.info trae los datos del resultado real)
// minFiles   número mínimo de imágenes para generar la vista previa
// request    (opts) → Promise con la vista previa; por omisión window.api.composePreview
// Devuelve { refresh() }.
function createComposePreview(container, { tool, getFiles, getParams, describe, minFiles = 1, request = opts => window.api.composePreview(opts) }) {
  container.innerHTML = `<div class="apv">
    <div class="apv-stage is-loading" data-cpv="stage">
      <img class="apv-img" data-cpv="img" alt="Vista previa del resultado" hidden>
      <div class="apv-status" data-cpv="status" role="status" aria-live="polite"></div>
    </div>
    <p class="option-hint" data-cpv="caption"></p>
  </div>`;

  const part = name => container.querySelector(`[data-cpv="${name}"]`);
  attachImageZoom(part('stage'), part('img'));
  let timer = null, inFlight = false, dirty = false;

  const setStatus = (text, { loading = false, hideImage = false } = {}) => {
    part('status').textContent = text;
    part('status').hidden = !text;
    part('stage').classList.toggle('is-loading', loading);
    if (hideImage) part('img').hidden = true;
  };
  const emptyText = () => (minFiles > 1 ? `Agrega al menos ${minFiles} imágenes para ver el resultado.` : 'Selecciona una imagen para ver el resultado.');

  async function run() {
    if (!container.isConnected) return;
    if (inFlight) { dirty = true; return; }

    const files = getFiles();
    if (files.length < minFiles) {
      setStatus(emptyText(), { hideImage: true });
      part('caption').textContent = '';
      return;
    }
    const params = getParams();
    if (params?.error) {
      setStatus(params.error, { hideImage: true });
      part('caption').textContent = '';
      return;
    }

    inFlight = true;
    setStatus('Actualizando vista previa…', { loading: true });
    let res;
    try {
      res = await request({ tool, files, params });
    } catch (e) {
      res = { ok: false, error: errorText(e) };
    } finally {
      inFlight = false;
    }
    if (!container.isConnected) return;

    if (res.ok) {
      part('img').src = `${toFileUrl(res.path)}?v=${Date.now()}`;
      part('img').hidden = false;
      setStatus('');
      part('caption').textContent = describe(res);
    } else {
      setStatus(res.error || 'No se pudo generar la vista previa.', { hideImage: true });
      part('caption').textContent = '';
    }
    if (dirty) { dirty = false; run(); }
  }

  setStatus(emptyText(), { hideImage: true });
  return {
    refresh() {
      clearTimeout(timer);
      timer = setTimeout(run, OUTPUT_PREVIEW_DELAY);
    },
  };
}
