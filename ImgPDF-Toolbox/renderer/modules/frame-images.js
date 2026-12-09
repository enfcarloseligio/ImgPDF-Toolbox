// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/frame-images.js
// Descripción: Módulo «Marco y esquinas»: agrega a cada imagen un borde del color elegido,
//              redondea sus esquinas y, si se quiere, una sombra suave. Incluye estilos por
//              uso, opciones de fondo y calidad plegadas, resumen previo con el nombre real
//              de salida y vista previa con selector «Después / Antes».
// ═════════════════════════════════════════════════════════════════════════════

async function renderFrameImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { border: 20, color: '#FFFFFF', radius: 0, shadow: false, background: 'none', quality: 100 };
  const PRESETS = [
    { id: 'presentacion', label: 'Captura para presentación (recomendado)', border: 0,  color: '#FFFFFF', radius: 16, shadow: true,  background: 'none' },
    { id: 'redes',        label: 'Foto para redes (marco blanco)',          border: 20, color: '#FFFFFF', radius: 0,  shadow: false, background: 'none' },
    { id: 'tarjeta',      label: 'Tarjeta redondeada',                      border: 10, color: '#FFFFFF', radius: 32, shadow: true,  background: 'none' },
    { id: 'galeria',      label: 'Marco ancho',                             border: 40, color: '#FFFFFF', radius: 0,  shadow: false, background: 'none' },
  ];
  const ALPHA_FORMATS = new Set(['png', 'webp', 'avif', 'gif', 'tiff', 'ico', 'jxl']);

  const cfg = await loadModuleConfig('frame-images', DEFAULTS);
  let border     = [0, 10, 20, 40].includes(cfg.border) ? cfg.border : DEFAULTS.border;
  let color      = normalizeHex(cfg.color) || DEFAULTS.color;
  let radius     = [0, 16, 32, 64].includes(cfg.radius) ? cfg.radius : DEFAULTS.radius;
  let shadow     = !!cfg.shadow;
  let background = cfg.background === '#FFFFFF' ? '#FFFFFF' : 'none';
  let quality    = snapQuality(cfg.quality);
  const save = patch => saveModuleConfig('frame-images', patch);

  const infoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('frame', 22)} Marco y esquinas</div>
    <p class="module-desc">Agrega un borde de color, redondea las esquinas o pon una sombra suave a tus imágenes, en lote. El archivo original no se modifica.</p>
    ${batchFilesHtml('frm')}

    <div class="option-group wide">
      <div class="frm-header-row">
        <label>Estilo rápido</label>
        <button class="btn-ghost btn-sm" id="frm-reset" type="button">${iconLabel('rotate-left', 'Restablecer', 14)}</button>
      </div>
      <div class="option-row" id="frm-presets"></div>
    </div>

    <div class="option-group">
      <label>Grosor del borde</label>
      <div class="option-row" id="frm-border"></div>
    </div>

    <div class="option-group" id="frm-color-group">
      <label>Color del borde</label>
      <div id="frm-color"></div>
    </div>

    <div class="option-group">
      <label>Esquinas y sombra</label>
      <div class="option-row" id="frm-radius"></div>
      <label class="check-row"><input type="checkbox" id="frm-shadow"${shadow ? ' checked' : ''}> Sombra suave</label>
    </div>

    <div class="option-group wide">
      <details class="frm-more" id="frm-more">
        <summary class="frm-more-summary">
          <span>Fondo y calidad de salida</span>
          <span class="frm-more-value" id="frm-more-val"></span>
        </summary>
        <div class="frm-more-body">
          <div>
            <label>Fondo de esquinas y sombra</label>
            <div class="option-row" id="frm-bg"></div>
            <p class="option-hint">Con fondo transparente, las imágenes JPG o BMP con esquinas redondeadas o sombra se guardan en PNG para conservar la transparencia.</p>
          </div>
          <div>
            <label>Calidad de salida</label>
            <div class="option-row" id="frm-q"></div>
          </div>
        </div>
      </details>
      <div class="frm-note" id="frm-alpha-note" hidden></div>
      <p class="option-hint frm-summary" id="frm-summary" aria-live="polite"></p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="frm-preview"></div>
    </div>

    ${batchActionsHtml('frm', 'Aplicar marco')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades de formato y resumen ──────────────────────────────────────────
  const extOf = file => {
    const m = file.toLowerCase().match(/\.([a-z0-9]+)$/);
    const e = m ? m[1] : 'png';
    return e === 'jpeg' ? 'jpg' : e === 'tif' ? 'tiff' : e;
  };
  const baseOf = file => basename(file).replace(/\.[^.]+$/, '');
  const needsAlpha = () => (radius > 0 || shadow) && background === 'none';
  const outExtFor = file => {
    const base = { svg: 'png', heic: 'jpg', heif: 'jpg' }[extOf(file)] || extOf(file);
    return needsAlpha() && !ALPHA_FORMATS.has(base) ? 'png' : base;
  };

  const runLabel = () => {
    const n = batch.getFiles().length;
    if (!n) return 'Aplicar marco';
    return n === 1 ? 'Aplicar marco a 1 imagen' : `Aplicar marco a ${n} imágenes`;
  };

  function updateMoreSummary() {
    const bgText = background === 'none' ? 'Fondo transparente' : 'Fondo blanco';
    const qOpt = qualityOptions().find(o => o.value === quality);
    const qText = qOpt ? `${qOpt.label} (${quality} %)` : `${quality} %`;
    document.getElementById('frm-more-val').textContent = `${bgText} · Calidad ${qText}`;
  }

  function updateSummary() {
    updateMoreSummary();
    const files = batch.getFiles();
    const runBtn = document.getElementById('run-frm');
    if (runBtn && !state.isProcessing) runBtn.textContent = runLabel();

    const noteEl = document.getElementById('frm-alpha-note');
    const hasOpaqueToPng = needsAlpha() && files.some(f => !ALPHA_FORMATS.has({ svg: 'png', heic: 'jpg', heif: 'jpg' }[extOf(f)] || extOf(f)));
    if (hasOpaqueToPng) {
      noteEl.hidden = false;
      noteEl.innerHTML = `${icon('info', 14)}<span>Las imágenes JPG/BMP con esquinas redondeadas o sombra sobre fondo transparente se guardarán en <strong>PNG</strong> para conservar la transparencia.</span>`;
    } else {
      noteEl.hidden = true;
      noteEl.innerHTML = '';
    }

    const sumEl = document.getElementById('frm-summary');
    if (!files.length) {
      sumEl.textContent = 'Agrega una o más imágenes para ver el formato y nombre de salida.';
      return;
    }
    const first = files[0];
    const info = infoCache.get(first);
    const meta = info ? ` (${info.width} × ${info.height} px · ${formatBytes(info.bytes)} · ${(info.format || extOf(first)).toUpperCase()})` : '';
    const outName = `${baseOf(first)}-marco.${outExtFor(first)}`;
    sumEl.innerHTML = files.length === 1
      ? `Salida: <code>${escapeHtml(outName)}</code>${escapeHtml(meta)}.`
      : `Se procesarán <strong>${files.length} imágenes</strong>. Ejemplo de salida: <code>${escapeHtml(outName)}</code>${escapeHtml(meta)}.`;
  }

  async function loadInfos(files) {
    const missing = files.filter(f => !infoCache.has(f));
    if (!missing.length) { updateSummary(); return; }
    await Promise.all(missing.map(async f => {
      try {
        const res = await window.api.getImageInfo(f);
        if (res && res.ok) infoCache.set(f, res);
      } catch (_) {}
    }));
    updateSummary();
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paintColor = () => { document.getElementById('frm-color-group').style.display = border ? '' : 'none'; };
  const matchingPreset = () => PRESETS.find(p => p.border === border && p.radius === radius && p.shadow === shadow && p.background === background && (!p.border || p.color.toUpperCase() === color.toUpperCase()))?.id || '';

  const paintAllControls = () => {
    optButtons(document.getElementById('frm-presets'),
      PRESETS.map(p => ({ label: p.label, value: p.id })),
      matchingPreset(),
      id => {
        const p = PRESETS.find(x => x.id === id);
        if (!p) return;
        border = p.border; color = p.color; radius = p.radius; shadow = p.shadow; background = p.background;
        save({ border, color, radius, shadow, background });
        document.getElementById('frm-shadow').checked = shadow;
        paintAllControls();
        batch.sync();
        preview.refresh();
      });

    optButtons(document.getElementById('frm-border'), [
      { label: 'Sin borde', value: 0 }, { label: '10 px', value: 10 }, { label: '20 px (recomendado)', value: 20 }, { label: '40 px', value: 40 },
    ], border, v => { border = v; paintColor(); paintAllControls(); batch.sync(); updateSummary(); }, v => save({ border: v }));

    createColorField(document.getElementById('frm-color'), {
      value: color,
      onChange: hex => { color = hex; save({ color: hex }); updateSummary(); preview.refresh(); },
    });

    optButtons(document.getElementById('frm-radius'), [
      { label: 'Rectas', value: 0 }, { label: 'Suaves (16 px)', value: 16 }, { label: 'Redondeadas (32 px)', value: 32 }, { label: 'Muy redondeadas (64 px)', value: 64 },
    ], radius, v => { radius = v; paintAllControls(); batch.sync(); updateSummary(); }, v => save({ radius: v }));

    optButtons(document.getElementById('frm-bg'), [
      { label: 'Transparente (recomendado)', value: 'none' }, { label: 'Blanco', value: '#FFFFFF' },
    ], background, v => { background = v; paintAllControls(); updateSummary(); }, v => save({ background: v }));

    profilePicker(document.getElementById('frm-q'), qualityOptions(), quality, v => { quality = v; updateSummary(); }, v => save({ quality: v }));
    paintColor();
    updateSummary();
  };

  document.getElementById('frm-shadow').addEventListener('change', e => {
    shadow = e.target.checked;
    save({ shadow });
    paintAllControls();
    batch.sync();
  });

  document.getElementById('frm-reset').addEventListener('click', () => {
    ({ border, color, radius, shadow, background, quality } = DEFAULTS);
    document.getElementById('frm-shadow').checked = shadow;
    save(DEFAULTS);
    paintAllControls();
    batch.sync();
    preview.refresh();
  });

  const params = () => ({ border, color, radius, shadow, background, quality });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('frm', {
    moduleId: 'frame-images',
    runLabel,
    busyLabel: 'Aplicando...',
    doneVerb: 'enmarcada(s)',
    canRun: () => border > 0 || radius > 0 || shadow,
    onChange: files => { loadInfos(files); preview.refresh(); },
    run: (files, outputDir) => window.api.frameImages({ files, ...params(), outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('frm-preview'), {
    tool: 'frame',
    getFile: () => batch.getFiles()[0],
    getParams: () => (border || radius || shadow ? params() : { error: 'Elige un borde, esquinas redondeadas o sombra.' }),
    compare: true,
  });

  paintAllControls();
  refreshOnChange(ws, preview);
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
