// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/adjust-images.js
// Descripción: Módulo «Ajustes de color»: cambia brillo, contraste y saturación de imágenes en
//              lote, o las pasa a escala de grises o sepia. Muestra el resultado de la primera
//              imagen con un selector «Después / Antes» para compararla con el original.
// ═════════════════════════════════════════════════════════════════════════════

async function renderAdjustImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { brightness: 0, contrast: 0, saturation: 100, tone: 'color' };
  const cfg = await loadModuleConfig('adjust-images', { ...DEFAULTS, quality: 100 });
  const values = {
    brightness: cfg.brightness, contrast: cfg.contrast, saturation: cfg.saturation,
    tone: ['color', 'gray', 'sepia'].includes(cfg.tone) ? cfg.tone : 'color',
  };
  let quality = snapQuality(cfg.quality);

  // Deslizadores: id, etiqueta, rango y valor neutro
  const SLIDERS = [
    { key: 'brightness', label: 'Brillo',     min: -100, max: 100, neutral: 0,   unit: '' },
    { key: 'contrast',   label: 'Contraste',  min: -100, max: 100, neutral: 0,   unit: '' },
    { key: 'saturation', label: 'Saturación', min: 0,    max: 200, neutral: 100, unit: '%' },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('sliders',22)} Ajustes de color</div>
    <p class="module-desc">Corrige el brillo, el contraste y la saturación de tus imágenes, o pásalas a escala de grises o sepia. Compara con el original antes de guardar.</p>
    ${batchFilesHtml('adj')}

    <div class="option-group wide">
      <label>Tono</label>
      <div class="option-row" id="adj-tone"></div>
    </div>

    <div class="option-group wide">
      <label>Ajustes</label>
      ${SLIDERS.map(s => `
        <div class="field-row adj-slider" data-key="${s.key}">
          <span class="field adj-label">${s.label}</span>
          <input type="range" id="adj-${s.key}" min="${s.min}" max="${s.max}" step="1" aria-label="${s.label}">
          <span class="field"><input type="number" class="num-input" id="adj-${s.key}-n" min="${s.min}" max="${s.max}" style="width:72px" aria-label="${s.label} (valor)">${s.unit}</span>
        </div>`).join('')}
      <div class="field-row">
        <button class="btn-secondary btn-sm" id="adj-reset" type="button">${iconLabel('rotate', 'Restablecer', 14)}</button>
        <span class="option-hint" id="adj-hint"></span>
      </div>
    </div>

    <div class="option-group">
      <label>Calidad de salida</label>
      <div class="option-row" id="adj-q"></div>
      <p class="option-hint">Solo aplica a JPG, WebP y AVIF. PNG, TIFF y BMP no pierden calidad.</p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="adj-preview"></div>
    </div>

    ${batchActionsHtml('adj', 'Aplicar ajustes')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades ───────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const save = () => saveModuleConfig('adjust-images', { ...values });
  const isNeutral = () => values.tone === 'color'
    && SLIDERS.every(s => values[s.key] === s.neutral);

  function paint() {
    SLIDERS.forEach(s => {
      $(`adj-${s.key}`).value = values[s.key];
      $(`adj-${s.key}-n`).value = values[s.key];
    });
    // La saturación no aplica a gris ni sepia
    const satRow = ws.querySelector('.adj-slider[data-key="saturation"]');
    satRow.classList.toggle('is-disabled', values.tone !== 'color');
    $('adj-saturation').disabled = $('adj-saturation-n').disabled = values.tone !== 'color';
    $('adj-hint').textContent = isNeutral()
      ? 'Sin cambios: mueve algún ajuste o elige otro tono.'
      : values.tone !== 'color' ? 'La saturación no aplica a escala de grises ni a sepia.' : '';
    batch?.sync();
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons($('adj-tone'), [
    { icon: 'droplet',  label: 'Color',            value: 'color' },
    { icon: 'contrast', label: 'Escala de grises', value: 'gray'  },
    { icon: 'image-file', label: 'Sepia',          value: 'sepia' },
  ], values.tone, v => { values.tone = v; save(); paint(); });

  SLIDERS.forEach(s => {
    $(`adj-${s.key}`).addEventListener('input', e => { values[s.key] = Number(e.target.value); save(); paint(); });
    $(`adj-${s.key}-n`).addEventListener('input', e => {
      values[s.key] = numInputValue(e.target, s.neutral);
      $(`adj-${s.key}`).value = values[s.key];
      save();
      paint();
    });
  });

  $('adj-reset').addEventListener('click', () => {
    Object.assign(values, DEFAULTS);
    ws.querySelectorAll('#adj-tone .opt-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
    save();
    paint();
  });

  profilePicker($('adj-q'), qualityOptions(), quality, v => { quality = v; }, v => saveModuleConfig('adjust-images', { quality: v }));

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('adj', {
    moduleId: 'adjust-images',
    runLabel: 'Aplicar ajustes',
    busyLabel: 'Ajustando...',
    doneVerb: 'ajustada(s)',
    canRun: () => !isNeutral(),
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.adjustImages({ files, ...values, quality, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview($('adj-preview'), {
    tool: 'adjust',
    getFile: () => batch.getFiles()[0],
    getParams: () => isNeutral() ? { error: 'Sin cambios: mueve algún ajuste para ver el resultado.' } : { ...values, quality },
    compare: true,
  });
  refreshOnChange(ws, preview);

  paint();
}
