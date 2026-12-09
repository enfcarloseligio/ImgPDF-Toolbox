// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/sharpen-images.js
// Descripción: Módulo «Nitidez y ruido»: enfoca, suaviza o reduce el ruido de imágenes en
//              lote con tres intensidades y ajustes rápidos por uso. Muestra el resultado
//              de la primera imagen con un selector «Después / Antes» para compararla con
//              el original.
// ═════════════════════════════════════════════════════════════════════════════

async function renderSharpenImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { effect: 'sharpen', level: 'medium', quality: 100 };
  const cfg = await loadModuleConfig('sharpen-images', DEFAULTS);
  let effect = ['sharpen', 'soften', 'denoise'].includes(cfg.effect) ? cfg.effect : DEFAULTS.effect;
  let level  = ['low', 'medium', 'high'].includes(cfg.level) ? cfg.level : DEFAULTS.level;
  let quality = snapQuality(cfg.quality);
  let info = null;
  const save = patch => saveModuleConfig('sharpen-images', patch);

  const PRESETS = [
    { id: 'blurry',   label: 'Foto algo borrosa (recomendado)', effect: 'sharpen', level: 'medium' },
    { id: 'lowlight', label: 'Foto con poca luz (grano)',       effect: 'denoise', level: 'medium' },
    { id: 'doc',      label: 'Documento o texto',               effect: 'sharpen', level: 'low'    },
    { id: 'soft',     label: 'Suavizar textura o fondo',        effect: 'soften',  level: 'low'    },
  ];

  const EFFECT_LABELS = { sharpen: 'Enfocar', soften: 'Suavizar', denoise: 'Reducir ruido' };
  const LEVEL_LABELS  = { low: 'Baja', medium: 'Media', high: 'Alta' };
  const SUFFIX_MAP    = { sharpen: '-enfocada', soften: '-suavizada', denoise: '-sin-ruido' };
  const QUALITY_LABELS = { 100: 'Máxima (100 %)', 75: 'Alta (75 %)', 50: 'Media (50 %)', 25: 'Baja (25 %)' };

  const HINTS = {
    sharpen: 'Realza los bordes para que una foto algo borrosa o un documento se vea más definido. Úsalo con moderación: enfocar de más se nota.',
    soften:  'Difumina detalles finos: útil para suavizar texturas marcadas, piel o fondos antes de poner texto encima.',
    denoise: 'Reduce el grano de fotos tomadas con poca luz o escaneos, conservando los bordes mejor que un desenfoque.',
  };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('focus',22)} Nitidez y ruido</div>
    <p class="module-desc">Enfoca imágenes un poco borrosas, suaviza detalles o reduce el grano de fotos con poca luz. Compara con el original antes de guardar.</p>
    ${batchFilesHtml('shp')}

    <div class="option-group wide">
      <label>Ajustes rápidos por uso</label>
      <div class="option-row shp-presets" id="shp-presets"></div>
    </div>

    <div class="option-group wide">
      <label>Efecto</label>
      <div class="option-row" id="shp-effect"></div>
      <p class="option-hint" id="shp-hint"></p>
    </div>

    <div class="option-group wide">
      <label>Intensidad</label>
      <div class="field-row">
        <div class="option-row" id="shp-level"></div>
        <button class="btn-secondary btn-sm" id="shp-reset" type="button">${iconLabel('rotate', 'Restablecer', 14)}</button>
      </div>
      <div class="shp-warn" id="shp-warn" role="status" hidden>
        ${icon('alert', 16)}
        <span>Enfocar con intensidad alta puede crear halos claros u oscuros en los bordes y resaltar el grano. Compara «Después / Antes» al 100 % antes de guardar.</span>
      </div>
    </div>

    <details class="shp-more" id="shp-q-more">
      <summary class="shp-more-summary">
        <span>Calidad de salida</span>
        <span class="shp-more-value" id="shp-q-val">Máxima (100 %)</span>
      </summary>
      <div class="shp-more-body">
        <div class="option-group">
          <div class="option-row" id="shp-q"></div>
          <p class="option-hint">Solo aplica a JPG, WebP y AVIF. PNG, TIFF y BMP no pierden calidad.</p>
        </div>
      </div>
    </details>

    <div class="summary-box shp-summary" id="shp-summary" aria-live="polite"></div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="shp-preview"></div>
    </div>

    ${batchActionsHtml('shp', 'Aplicar efecto')}
  </div>`;
  organizeModule(ws);

  const $ = id => document.getElementById(id);

  // ── Utilidades y estado visual ───────────────────────────────────────────────
  function updateQualityLabel() {
    $('shp-q-val').textContent = QUALITY_LABELS[quality] || `${quality} %`;
  }

  function runLabelText() {
    const n = batch ? batch.getFiles().length : 0;
    const verb = effect === 'sharpen' ? 'Enfocar' : effect === 'soften' ? 'Suavizar' : 'Reducir ruido en';
    if (!n) return `${EFFECT_LABELS[effect]}`;
    return n === 1 ? `${verb} 1 imagen` : `${verb} ${n} imágenes`;
  }

  function syncPresets() {
    ws.querySelectorAll('#shp-presets .opt-btn').forEach(btn => {
      const p = PRESETS.find(item => item.id === btn.dataset.preset);
      const match = p && p.effect === effect && p.level === level;
      btn.classList.toggle('active', Boolean(match));
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
  }

  function syncOptionButtons() {
    const effOrder = ['sharpen', 'soften', 'denoise'];
    ws.querySelectorAll('#shp-effect .opt-btn').forEach((b, i) => b.classList.toggle('active', effOrder[i] === effect));
    const lvlOrder = ['low', 'medium', 'high'];
    ws.querySelectorAll('#shp-level .opt-btn').forEach((b, i) => b.classList.toggle('active', lvlOrder[i] === level));
  }

  function updateSummary() {
    const box = $('shp-summary');
    const files = batch ? batch.getFiles() : [];
    const btn = $('run-shp');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();

    if (!files.length) {
      box.innerHTML = '<strong>Resultado previsto:</strong><br>↳ Selecciona una o más imágenes para aplicar el efecto y comparar con el original.';
      return;
    }
    const firstName = basename(files[0]);
    const ext = firstName.includes('.') ? firstName.slice(firstName.lastIndexOf('.')) : '';
    const outExt = ext.toLowerCase() === '.svg' ? '.png' : ext;
    const stem = ext ? firstName.slice(0, -ext.length) : firstName;
    const outSample = `${stem}${SUFFIX_MAP[effect]}${outExt}`;
    const countLabel = files.length === 1 ? '1 imagen' : `${files.length} imágenes (ejemplo con la primera)`;
    const meta = info?.ok
      ? `${info.width} × ${info.height} px · ${formatBytes(info.bytes)} · ${String(info.format || '').toUpperCase()}`
      : '';
    box.innerHTML = `<strong>Resultado previsto — ${countLabel}:</strong>${meta ? ` <span class="shp-meta">${escapeHtml(meta)}</span>` : ''}<br>
      ↳ Efecto: <strong>${EFFECT_LABELS[effect]} · intensidad ${LEVEL_LABELS[level].toLowerCase()}</strong><br>
      ↳ Salida: <code>${escapeHtml(outSample)}</code> · Compara «Después / Antes» en la vista previa.`;
  }

  function paint() {
    $('shp-hint').textContent = HINTS[effect];
    $('shp-warn').hidden = !(effect === 'sharpen' && level === 'high');
    syncPresets();
    updateSummary();
  }

  // ── Ajustes rápidos por uso ──────────────────────────────────────────────────
  const presetsWrap = $('shp-presets');
  presetsWrap.innerHTML = PRESETS.map(p =>
    `<button type="button" class="opt-btn" data-preset="${p.id}" aria-pressed="false">${escapeHtml(p.label)}</button>`
  ).join('');
  presetsWrap.querySelectorAll('.opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = PRESETS.find(item => item.id === btn.dataset.preset);
      if (!p) return;
      effect = p.effect;
      level  = p.level;
      syncOptionButtons();
      save({ effect, level });
      paint();
      preview.refresh();
    });
  });

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons($('shp-effect'), [
    { icon: 'focus',   label: 'Enfocar (recomendado)', value: 'sharpen' },
    { icon: 'droplet', label: 'Suavizar',              value: 'soften'  },
    { icon: 'wand',    label: 'Reducir ruido',         value: 'denoise' },
  ], effect, v => { effect = v; paint(); }, v => save({ effect: v }));

  optButtons($('shp-level'), [
    { label: 'Baja',                value: 'low'    },
    { label: 'Media (recomendado)', value: 'medium' },
    { label: 'Alta',                value: 'high'   },
  ], level, v => { level = v; paint(); }, v => save({ level: v }));

  $('shp-reset').addEventListener('click', () => {
    effect = DEFAULTS.effect;
    level  = DEFAULTS.level;
    syncOptionButtons();
    save({ effect, level });
    paint();
    preview.refresh();
  });

  profilePicker($('shp-q'), qualityOptions(), quality, v => { quality = v; updateQualityLabel(); }, v => save({ quality: v }));
  updateQualityLabel();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('shp', {
    moduleId: 'sharpen-images',
    runLabel: runLabelText,
    busyLabel: 'Procesando...',
    doneVerb: 'procesada(s)',
    onChange: async files => {
      info = files.length ? await window.api.getImageInfo(files[0]) : null;
      updateSummary();
      preview.refresh();
    },
    run: (files, outputDir) => window.api.sharpenImages({ files, effect, level, quality, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview($('shp-preview'), {
    tool: 'sharpen',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ effect, level, quality }),
    compare: true,
  });
  refreshOnChange(ws, preview);

  paint();

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
