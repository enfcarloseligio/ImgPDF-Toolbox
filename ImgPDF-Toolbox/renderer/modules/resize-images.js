// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/resize-images.js
// Descripción: Módulo «Redimensionar imágenes»: cambia el tamaño por píxeles exactos, por
//              porcentaje o limitando el lado mayor, manteniendo la proporción o libremente
//              (puede deformar). Muestra el resultado previsto para la primera imagen.
// ═════════════════════════════════════════════════════════════════════════════

async function renderResizeImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('resize-images', {
    mode: 'pixels', percent: 50, maxSide: 1920, keepRatio: true, noEnlarge: true, quality: 100,
  });
  let { mode, percent, maxSide, keepRatio, noEnlarge } = cfg;
  let quality = snapQuality(cfg.quality);
  let width = '', height = '';   // Se rellenan con el tamaño de la primera imagen cargada
  let info = null;   // Información de la primera imagen (para el resumen)

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('resize',22)} Redimensionar imágenes</div>
    <p class="module-desc">Cambia el tamaño de tus imágenes por uso, por píxeles exactos, por porcentaje o limitando su lado mayor.</p>
    ${batchFilesHtml('rsz')}

    <div class="option-group wide">
      <label>Tamaños por uso (lado mayor, sin ampliar)</label>
      <div class="option-row rsz-presets" id="rsz-presets"></div>
    </div>

    <div class="option-group wide">
      <label>Modo</label>
      <div class="option-row" id="rsz-mode"></div>
    </div>

    <div class="option-group wide" id="rsz-px-panel">
      <label>Tamaño en píxeles</label>
      <div class="field-row">
        <span class="field">Ancho <input type="number" class="num-input" id="rsz-w" min="1" max="30000" placeholder="auto" aria-label="Ancho en píxeles"> px</span>
        <button class="btn-toggle" id="rsz-lock" type="button" aria-pressed="true"></button>
        <span class="field">Alto <input type="number" class="num-input" id="rsz-h" min="1" max="30000" placeholder="auto" aria-label="Alto en píxeles"> px</span>
        <button class="btn-secondary btn-sm" id="rsz-reset" type="button" disabled>${iconLabel('rotate', 'Tamaño original')}</button>
      </div>
      <label class="check-row"><input type="checkbox" id="rsz-noenlarge"> No ampliar (las imágenes más pequeñas se conservan sin pixelar)</label>
      <p class="option-hint" id="rsz-px-hint"></p>
    </div>

    <div class="option-group wide" id="rsz-pct-panel">
      <label>Porcentaje del tamaño original</label>
      <div class="field-row">
        <span class="field"><input type="number" class="num-input" id="rsz-pct" min="1" max="1000" aria-label="Porcentaje"> %</span>
        <div class="option-row" id="rsz-pct-quick"></div>
      </div>
    </div>

    <div class="option-group wide" id="rsz-max-panel">
      <label>Lado mayor máximo</label>
      <div class="field-row">
        <span class="field"><input type="number" class="num-input" id="rsz-max" min="1" max="30000" aria-label="Lado mayor máximo en píxeles"> px</span>
        <div class="option-row" id="rsz-max-quick"></div>
      </div>
      <p class="option-hint">Reduce las imágenes cuyo ancho o alto supere el límite, sin deformarlas. Las más pequeñas no se amplían.</p>
    </div>

    <details class="rsz-more" id="rsz-q-more">
      <summary class="rsz-more-summary">
        <span>Calidad de salida</span>
        <span class="rsz-more-value" id="rsz-q-val">Máxima (100 %)</span>
      </summary>
      <div class="rsz-more-body">
        <div class="option-group">
          <div class="option-row" id="rsz-q"></div>
          <p class="option-hint">Solo aplica a JPG, WebP y AVIF. PNG, TIFF y BMP no pierden calidad. En JPG, 75 % suele reducir mucho el peso sin pérdida notable.</p>
        </div>
      </div>
    </details>

    <div class="summary-box rsz-summary" id="rsz-summary" aria-live="polite"></div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="rsz-preview"></div>
    </div>

    ${batchActionsHtml('rsz', 'Redimensionar imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades ───────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const save = patch => saveModuleConfig('resize-images', patch);
  const num = v => Math.max(0, parseInt(v, 10) || 0);

  const QUALITY_LABELS = { 100: 'Máxima (100 %)', 75: 'Alta (75 %)', 50: 'Media (50 %)', 25: 'Baja (25 %)' };
  function updateQualityLabel() {
    $('rsz-q-val').textContent = QUALITY_LABELS[quality] || `${quality} %`;
  }

  // Rellena ancho y alto con las dimensiones originales de la primera imagen
  function fillOriginalSize() {
    width  = info?.ok ? String(info.width)  : '';
    height = info?.ok ? String(info.height) : '';
    $('rsz-w').value = width;
    $('rsz-h').value = height;
    $('rsz-reset').disabled = !info?.ok;
  }

  // Con la proporción bloqueada, al editar un lado se recalcula el otro según la primera imagen
  function syncRatio(changed) {
    if (!keepRatio || !info?.ok) return;
    if (changed === 'w') {
      height = num(width) ? String(Math.round(num(width) * info.height / info.width)) : '';
      $('rsz-h').value = height;
    } else {
      width = num(height) ? String(Math.round(num(height) * info.width / info.height)) : '';
      $('rsz-w').value = width;
    }
  }

  // Tamaño resultante para una imagen (replica la lógica del proceso principal)
  function predictSize(iw, ih) {
    if (mode === 'percent') return { w: Math.round(iw * percent / 100), h: Math.round(ih * percent / 100) };
    if (mode === 'max') {
      const s = Math.min(1, maxSide / Math.max(iw, ih));
      return { w: Math.round(iw * s), h: Math.round(ih * s) };
    }
    const w = num(width), h = num(height);
    if (!keepRatio) {
      if (noEnlarge && iw <= w && ih <= h) return { w: iw, h: ih };
      return { w, h };
    }
    let s = w && h ? Math.min(w / iw, h / ih) : w ? w / iw : h ? h / ih : 1;
    if (noEnlarge) s = Math.min(s, 1);
    return { w: Math.round(iw * s), h: Math.round(ih * s) };
  }

  function runLabelText() {
    const n = batch ? batch.getFiles().length : 0;
    if (!n) return 'Redimensionar imágenes';
    return n === 1 ? 'Redimensionar 1 imagen' : `Redimensionar ${n} imágenes`;
  }

  // ── Resumen y validación ─────────────────────────────────────────────────────
  function updateSummary() {
    const box = $('rsz-summary');
    const files = batch ? batch.getFiles() : [];
    const btn = $('run-rsz');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();

    if (!info || !info.ok || !files.length) {
      box.innerHTML = '<strong>Resultado previsto:</strong><br>↳ Selecciona una o más imágenes para calcular el tamaño final.';
      return;
    }
    const { w, h } = predictSize(info.width, info.height);
    const sameSize = w === info.width && h === info.height;
    const noEnlargeNote = sameSize && (mode === 'max' || (mode === 'pixels' && noEnlarge))
      ? ' · <em>sin ampliar (se conserva el tamaño original)</em>'
      : '';
    const firstName = basename(files[0]);
    const ext = firstName.includes('.') ? firstName.slice(firstName.lastIndexOf('.')) : '';
    const stem = ext ? firstName.slice(0, -ext.length) : firstName;
    const outSample = `${stem}-redim${ext}`;
    const countLabel = files.length === 1 ? '1 imagen' : `${files.length} imágenes (ejemplo con la primera)`;
    box.innerHTML = `<strong>Resultado previsto — ${countLabel}:</strong><br>
      ↳ ${info.width} × ${info.height} px → <strong>${w || '?'} × ${h || '?'} px</strong>${noEnlargeNote}<br>
      ↳ Salida: <code>${escapeHtml(outSample)}</code> · Revisa la vista previa para ver el peso estimado.`;
  }

  const isValid = () => {
    if (mode === 'percent') return percent > 0 && percent <= 1000;
    if (mode === 'max')     return maxSide > 0;
    return keepRatio ? (num(width) > 0 || num(height) > 0) : (num(width) > 0 && num(height) > 0);
  };

  // ── Visibilidad según el modo y estado del candado ───────────────────────────
  function renderModeButtons() {
    optButtons($('rsz-mode'), [
      { label: 'Por píxeles',     value: 'pixels'  },
      { label: 'Por porcentaje',  value: 'percent' },
      { label: 'Lado mayor',      value: 'max'     },
    ], mode, v => { mode = v; updateMode(); }, v => save({ mode: v }));
  }

  function updateMode() {
    $('rsz-px-panel').style.display  = mode === 'pixels'  ? '' : 'none';
    $('rsz-pct-panel').style.display = mode === 'percent' ? '' : 'none';
    $('rsz-max-panel').style.display = mode === 'max'     ? '' : 'none';
    updateSummary();
    batch.sync();
  }

  function updateLock() {
    const lock = $('rsz-lock');
    lock.classList.toggle('active', keepRatio);
    lock.setAttribute('aria-pressed', String(keepRatio));
    lock.innerHTML = keepRatio ? iconLabel('link', 'Mantener proporción', 16) : iconLabel('unlink', 'Proporción libre', 16);
    lock.title = keepRatio ? 'La proporción se mantiene' : 'Puede deformar la imagen';
    $('rsz-px-hint').textContent = keepRatio
      ? 'Al cambiar el ancho o el alto, el otro se ajusta para mantener la proporción; con varias imágenes, cada una se ajusta dentro de esa caja.'
      : 'Tamaño exacto: ancho y alto son obligatorios y la imagen puede deformarse.';
    updateSummary();
    batch.sync();
  }

  // ── Atajos por uso ───────────────────────────────────────────────────────────
  const USE_PRESETS = [
    { label: 'Redes sociales (1080 px)', value: 1080 },
    { label: 'Correo (1200 px)',         value: 1200 },
    { label: 'Web (1920 px, recomendado)', value: 1920 },
    { label: 'Imprimir (3000 px)',       value: 3000 },
  ];
  optButtons($('rsz-presets'), USE_PRESETS, mode === 'max' ? maxSide : null, v => {
    mode = 'max';
    maxSide = v;
    $('rsz-max').value = v;
    save({ mode, maxSide });
    renderModeButtons();
    updateMode();
    preview.refresh();
  });

  // ── Opciones de configuración ────────────────────────────────────────────────
  renderModeButtons();

  $('rsz-pct').value = percent;
  $('rsz-max').value = maxSide;
  $('rsz-noenlarge').checked = noEnlarge;

  $('rsz-w').addEventListener('input', e => { width = e.target.value; syncRatio('w'); updateSummary(); batch.sync(); });
  $('rsz-h').addEventListener('input', e => { height = e.target.value; syncRatio('h'); updateSummary(); batch.sync(); });
  $('rsz-reset').addEventListener('click', () => { fillOriginalSize(); updateSummary(); batch.sync(); });
  $('rsz-lock').addEventListener('click', () => {
    keepRatio = !keepRatio;
    save({ keepRatio });
    if (keepRatio) syncRatio('w');
    updateLock();
  });
  $('rsz-noenlarge').addEventListener('change', e => { noEnlarge = e.target.checked; save({ noEnlarge }); updateSummary(); batch.sync(); });

  // Entradas con valores rápidos (porcentaje y lado mayor)
  function quickValues(rowId, inputId, values, suffix, onSet) {
    optButtons($(rowId), values.map(v => ({ label: `${v}${suffix}`, value: v })), null, v => {
      $(inputId).value = v;
      onSet(v);
    });
  }
  quickValues('rsz-pct-quick', 'rsz-pct', [25, 50, 75, 150, 200], ' %', v => { percent = v; save({ percent }); updateSummary(); batch.sync(); });
  quickValues('rsz-max-quick', 'rsz-max', [1080, 1280, 1920, 2560, 4096], ' px', v => { maxSide = v; save({ maxSide }); updateSummary(); batch.sync(); });
  $('rsz-pct').addEventListener('input', e => { percent = num(e.target.value); save({ percent }); updateSummary(); batch.sync(); });
  $('rsz-max').addEventListener('input', e => { maxSide = num(e.target.value); save({ maxSide }); updateSummary(); batch.sync(); });

  profilePicker($('rsz-q'), qualityOptions(), quality, v => { quality = v; updateQualityLabel(); }, v => save({ quality: v }));
  updateQualityLabel();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('rsz', {
    // Tamaño final de cada imagen, visible en su miniatura
    target: info => { const { w, h } = predictSize(info.width, info.height); return w && h ? { width: w, height: h } : null; },
    moduleId: 'resize-images',
    runLabel: runLabelText,
    busyLabel: 'Redimensionando...',
    doneVerb: 'redimensionada(s)',
    canRun: isValid,
    // Al cambiar la lista se consulta el tamaño de la primera imagen para el resumen
    onChange: async files => {
      info = files.length ? await window.api.getImageInfo(files[0]) : null;
      fillOriginalSize();
      updateSummary();
      batch.sync();
      preview.refresh();
    },
    run: (files, outputDir) => window.api.resizeImages({
      files, mode, width: num(width), height: num(height), percent, keepRatio, noEnlarge, maxSide, quality, outputDir,
    }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview($('rsz-preview'), {
    tool: 'resize',
    getFile: () => batch.getFiles()[0],
    getParams: () => isValid()
      ? { mode, width: num(width), height: num(height), percent, keepRatio, noEnlarge, maxSide, quality }
      : { error: 'Completa las medidas para ver el resultado.' },
  });
  refreshOnChange(ws, preview);

  updateLock();
  updateMode();

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
