// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/adjust-images.js
// Descripción: Módulo «Ajustes de color»: cambia brillo, contraste y saturación de imágenes en
//              lote, o las pasa a escala de grises o sepia, con ajustes rápidos por uso.
//              Muestra el resultado de la primera imagen con un selector «Después / Antes»
//              para compararla con el original.
// ═════════════════════════════════════════════════════════════════════════════

async function renderAdjustImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { brightness: 0, contrast: 0, saturation: 100, tone: 'color' };
  const cfg = await loadModuleConfig('adjust-images', { ...DEFAULTS, quality: 100 });
  const values = {
    brightness: cfg.brightness, contrast: cfg.contrast, saturation: cfg.saturation,
    tone: ['color', 'gray', 'sepia'].includes(cfg.tone) ? cfg.tone : 'color',
  };
  let quality = snapQuality(cfg.quality);
  let info = null;

  // Deslizadores: id, etiqueta, rango y valor neutro
  const SLIDERS = [
    { key: 'brightness', label: 'Brillo',     min: -100, max: 100, neutral: 0,   unit: '' },
    { key: 'contrast',   label: 'Contraste',  min: -100, max: 100, neutral: 0,   unit: '' },
    { key: 'saturation', label: 'Saturación', min: 0,    max: 200, neutral: 100, unit: '%' },
  ];

  // Ajustes rápidos por uso
  const PRESETS = [
    { id: 'dark',     label: 'Foto oscura',         values: { brightness: 20, contrast: 10, saturation: 105, tone: 'color' } },
    { id: 'scan',     label: 'Documento escaneado', values: { brightness: 15, contrast: 30, saturation: 100, tone: 'gray'  } },
    { id: 'washed',   label: 'Foto deslavada',      values: { brightness: 0,  contrast: 18, saturation: 125, tone: 'color' } },
    { id: 'bw',       label: 'Blanco y negro',      values: { brightness: 0,  contrast: 15, saturation: 100, tone: 'gray'  } },
    { id: 'sepia',    label: 'Tono sepia',          values: { brightness: 0,  contrast: 5,  saturation: 100, tone: 'sepia' } },
  ];

  const QUALITY_LABELS = { 100: 'Máxima (100 %)', 75: 'Alta (75 %)', 50: 'Media (50 %)', 25: 'Baja (25 %)' };
  const TONE_LABELS = { color: 'Color', gray: 'Escala de grises', sepia: 'Sepia' };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('sliders',22)} Ajustes de color</div>
    <p class="module-desc">Corrige el brillo, el contraste y la saturación de tus imágenes, o pásalas a escala de grises o sepia. Compara con el original antes de guardar.</p>
    ${batchFilesHtml('adj')}

    <div class="option-group wide">
      <label>Ajustes rápidos por uso</label>
      <div class="option-row adj-presets" id="adj-presets"></div>
    </div>

    <div class="option-group wide">
      <label>Tono</label>
      <div class="option-row" id="adj-tone"></div>
    </div>

    <div class="option-group wide">
      <label>Ajustes manuales</label>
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

    <details class="adj-more" id="adj-q-more">
      <summary class="adj-more-summary">
        <span>Calidad de salida</span>
        <span class="adj-more-value" id="adj-q-val">Máxima (100 %)</span>
      </summary>
      <div class="adj-more-body">
        <div class="option-group">
          <div class="option-row" id="adj-q"></div>
          <p class="option-hint">Solo aplica a JPG, WebP y AVIF. PNG, TIFF y BMP no pierden calidad.</p>
        </div>
      </div>
    </details>

    <div class="summary-box adj-summary" id="adj-summary" aria-live="polite"></div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="adj-preview"></div>
    </div>

    ${batchActionsHtml('adj', 'Aplicar ajustes')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades ───────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const save = patch => saveModuleConfig('adjust-images', patch || { ...values });
  const isNeutral = () => values.tone === 'color'
    && SLIDERS.every(s => values[s.key] === s.neutral);

  function updateQualityLabel() {
    $('adj-q-val').textContent = QUALITY_LABELS[quality] || `${quality} %`;
  }

  function runLabelText() {
    const n = batch ? batch.getFiles().length : 0;
    if (!n) return 'Aplicar ajustes';
    return n === 1 ? 'Ajustar 1 imagen' : `Ajustar ${n} imágenes`;
  }

  function syncPresets() {
    ws.querySelectorAll('#adj-presets .opt-btn').forEach(btn => {
      const p = PRESETS.find(item => item.id === btn.dataset.preset);
      const match = p
        && values.tone === p.values.tone
        && values.brightness === p.values.brightness
        && values.contrast === p.values.contrast
        && (values.tone !== 'color' || values.saturation === p.values.saturation);
      btn.classList.toggle('active', Boolean(match));
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
  }

  function syncToneButtons() {
    const order = ['color', 'gray', 'sepia'];
    ws.querySelectorAll('#adj-tone .opt-btn').forEach((b, i) => {
      b.classList.toggle('active', order[i] === values.tone);
    });
  }

  function describeChanges() {
    const parts = [];
    if (values.tone !== 'color') parts.push(`Tono ${TONE_LABELS[values.tone].toLowerCase()}`);
    if (values.brightness) parts.push(`Brillo ${values.brightness > 0 ? '+' : ''}${values.brightness}`);
    if (values.contrast)   parts.push(`Contraste ${values.contrast > 0 ? '+' : ''}${values.contrast}`);
    if (values.tone === 'color' && values.saturation !== 100) parts.push(`Saturación ${values.saturation} %`);
    return parts.length ? parts.join(' · ') : 'Sin cambios';
  }

  function updateSummary() {
    const box = $('adj-summary');
    const files = batch ? batch.getFiles() : [];
    const btn = $('run-adj');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();

    if (!files.length) {
      box.innerHTML = '<strong>Resultado previsto:</strong><br>↳ Selecciona una o más imágenes y elige un ajuste rápido o mueve los deslizadores.';
      return;
    }
    const firstName = basename(files[0]);
    const ext = firstName.includes('.') ? firstName.slice(firstName.lastIndexOf('.')) : '';
    const outExt = ext.toLowerCase() === '.svg' ? '.png' : ext;
    const stem = ext ? firstName.slice(0, -ext.length) : firstName;
    const outSample = `${stem}-ajustada${outExt}`;
    const countLabel = files.length === 1 ? '1 imagen' : `${files.length} imágenes (ejemplo con la primera)`;
    const meta = info?.ok
      ? `${info.width} × ${info.height} px · ${formatBytes(info.bytes)} · ${String(info.format || '').toUpperCase()}`
      : '';
    box.innerHTML = `<strong>Resultado previsto — ${countLabel}:</strong>${meta ? ` <span class="adj-meta">${escapeHtml(meta)}</span>` : ''}<br>
      ↳ Ajustes: <strong>${escapeHtml(describeChanges())}</strong><br>
      ↳ Salida: <code>${escapeHtml(outSample)}</code> · Compara «Después / Antes» en la vista previa.`;
  }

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
      ? 'Sin cambios: elige un ajuste rápido, mueve un deslizador o cambia el tono.'
      : values.tone !== 'color' ? 'La saturación no aplica a escala de grises ni a sepia.' : '';
    syncPresets();
    updateSummary();
    batch?.sync();
  }

  // ── Ajustes rápidos por uso ──────────────────────────────────────────────────
  const presetsWrap = $('adj-presets');
  presetsWrap.innerHTML = PRESETS.map(p =>
    `<button type="button" class="opt-btn" data-preset="${p.id}" aria-pressed="false">${escapeHtml(p.label)}</button>`
  ).join('');
  presetsWrap.querySelectorAll('.opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = PRESETS.find(p => p.id === btn.dataset.preset);
      if (!preset) return;
      Object.assign(values, preset.values);
      syncToneButtons();
      save();
      paint();
      preview.refresh();
    });
  });

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons($('adj-tone'), [
    { icon: 'droplet',    label: 'Color (recomendado)', value: 'color' },
    { icon: 'contrast',   label: 'Escala de grises',    value: 'gray'  },
    { icon: 'image-file', label: 'Sepia',               value: 'sepia' },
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
    syncToneButtons();
    save();
    paint();
    preview.refresh();
  });

  profilePicker($('adj-q'), qualityOptions(), quality, v => { quality = v; updateQualityLabel(); }, v => save({ quality: v }));
  updateQualityLabel();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('adj', {
    moduleId: 'adjust-images',
    runLabel: runLabelText,
    busyLabel: 'Ajustando...',
    doneVerb: 'ajustada(s)',
    canRun: () => !isNeutral(),
    onChange: async files => {
      info = files.length ? await window.api.getImageInfo(files[0]) : null;
      updateSummary();
      preview.refresh();
    },
    run: (files, outputDir) => window.api.adjustImages({ files, ...values, quality, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview($('adj-preview'), {
    tool: 'adjust',
    getFile: () => batch.getFiles()[0],
    getParams: () => isNeutral() ? { error: 'Sin cambios: elige un ajuste rápido o mueve algún control para ver el resultado.' } : { ...values, quality },
    compare: true,
  });
  refreshOnChange(ws, preview);

  paint();

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
