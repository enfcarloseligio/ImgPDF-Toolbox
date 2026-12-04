// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/output-preview.js
// Descripción: Vista previa del resultado de las herramientas de imagen que cambian el archivo
//              (Convertir, Redimensionar, Comprimir, Voltear, Ajustes de color y Nitidez).
//              Aplica a la primera imagen el mismo proceso que el lote, así que se ve la
//              compresión real, y muestra el formato, el tamaño en píxeles y el peso antes y
//              después. Se actualiza sola al cambiar las opciones (con espera), de una
//              petición a la vez, y tiene zoom. Con compare, un selector «Después / Antes»
//              alterna con la imagen original. Usa el mismo aspecto que la vista previa de
//              marcas (.apv).
// ═════════════════════════════════════════════════════════════════════════════

// ── Constantes ───────────────────────────────────────────────────────────────

const OUTPUT_PREVIEW_DELAY = 450;   // Espera tras el último cambio antes de generar (ms)

// ── Componente ───────────────────────────────────────────────────────────────

// Crea la vista previa dentro de container. Opciones:
//   tool       'convert' | 'resize' | 'compress' | 'flip' | 'adjust' | 'sharpen'
//   getFile    () → ruta de la primera imagen, o null si no hay
//   getParams  () → parámetros del proceso (los mismos que recibe el lote) o { error } con un aviso
//   compare    true para mostrar el selector «Después / Antes»
// Devuelve { refresh() }: pide una actualización (con espera).
function createOutputPreview(container, { tool, getFile, getParams, compare = false }) {
  container.innerHTML = `<div class="apv">
    ${compare ? '<div class="option-row apv-compare" data-opv="compare"></div>' : ''}
    <div class="apv-stage is-loading" data-opv="stage">
      <img class="apv-img" data-opv="img" alt="Vista previa del resultado" hidden>
      <div class="apv-status" data-opv="status">Selecciona una imagen para ver el resultado.</div>
    </div>
    <p class="option-hint" data-opv="caption"></p>
  </div>`;

  const part = name => container.querySelector(`[data-opv="${name}"]`);
  attachImageZoom(part('stage'), part('img'));

  let timer = null;
  let inFlight = false;
  let dirty = false;

  // ── Comparación con el original ───────────────────────────────────────────
  // «Antes» muestra la imagen original; «Después», el último resultado generado.
  let showing = 'after';
  let lastResult = null;     // { src, caption } del último resultado
  const originals = new Map();   // ruta → ruta que el navegador puede mostrar

  async function showBefore() {
    const file = getFile();
    if (!file) return;
    if (!originals.has(file)) {
      const res = await window.api.getImagePreview(file);
      if (!res.ok) { setStatus(res.error || 'No se pudo mostrar el original.', { hideImage: true }); return; }
      originals.set(file, res.path);
    }
    part('img').src = toFileUrl(originals.get(file));
    part('img').hidden = false;
    setStatus('');
    part('caption').textContent = `Original de «${basename(file)}», sin cambios.`;
  }

  function showAfter() {
    if (!lastResult) return;
    part('img').src = lastResult.src;
    part('img').hidden = false;
    setStatus('');
    part('caption').textContent = lastResult.caption;
  }

  if (compare) {
    optButtons(part('compare'), [
      { label: 'Después', value: 'after'  },
      { label: 'Antes',   value: 'before' },
    ], showing, v => { showing = v; if (v === 'before') showBefore(); else showAfter(); });
  }

  const setStatus = (text, { loading = false, hideImage = false } = {}) => {
    part('status').textContent = text;
    part('status').hidden = !text;
    part('stage').classList.toggle('is-loading', loading);
    if (hideImage) part('img').hidden = true;
  };

  // Una sola petición a la vez: si cambian las opciones mientras se genera, al terminar se
  // vuelve a generar con las últimas
  async function run() {
    if (!container.isConnected) return;
    if (inFlight) { dirty = true; return; }

    const file = getFile();
    if (!file) {
      setStatus('Selecciona una imagen para ver el resultado.', { hideImage: true });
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
    const res = await window.api.imageOutputPreview({ tool, file, params });
    inFlight = false;
    if (!container.isConnected) return;

    if (res.ok) {
      const delta = res.sizeBefore ? Math.round((1 - res.bytes / res.sizeBefore) * 100) : 0;
      lastResult = {
        src: `${toFileUrl(res.path)}?v=${Date.now()}`,
        caption: `Resultado de «${basename(file)}»: ${res.format.toUpperCase()} · ${res.width} × ${res.height} px · ${formatBytes(res.bytes)}` +
          (res.sizeBefore ? ` (antes ${formatBytes(res.sizeBefore)}, ${delta >= 0 ? `−${delta}` : `+${-delta}`} %)` : '') +
          '. Se genera con el mismo proceso que el lote.',
      };
      if (showing === 'before') showBefore(); else showAfter();
    } else {
      setStatus(res.error || 'No se pudo generar la vista previa.', { hideImage: true });
      part('caption').textContent = '';
    }

    if (dirty) { dirty = false; run(); }
  }

  return {
    refresh() {
      clearTimeout(timer);
      timer = setTimeout(run, OUTPUT_PREVIEW_DELAY);
    },
  };
}

// Actualiza la vista previa con cualquier cambio de opciones dentro de root (clics en botones,
// campos, deslizadores y casillas), sin tener que enlazar cada control por separado.
function refreshOnChange(root, preview) {
  ['click', 'input', 'change'].forEach(type => root.addEventListener(type, e => {
    if (e.target.closest('.file-zone, .output-row, .action-bar, .zoom-bar, .apv-nav, .apv-compare, .igal')) return;   // Archivos, salida y comparación no cambian el resultado
    preview.refresh();
  }));
}
