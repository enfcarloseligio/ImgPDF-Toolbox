// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/compress-images.js
// Descripción: Módulo «Comprimir imágenes»: reduce el peso de las imágenes con cuatro
//              niveles de compresión en lenguaje de uso, vista previa antes/después y
//              opciones avanzadas plegadas (formato, límite de tamaño y metadatos).
// ═════════════════════════════════════════════════════════════════════════════

async function renderCompressImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('compress-images', { level: 'balanced', format: 'same', maxSide: 0, strip: true });
  let { level, format, maxSide, strip } = cfg;

  const LEVELS = [
    {
      value: 'high',
      icon:  'award',
      label: 'Alta calidad',
      hint:  'Casi idéntica al original. En PNG conserva todo el detalle sin pérdida.',
    },
    {
      value: 'balanced',
      icon:  'printer',
      label: 'Equilibrada',
      hint:  'Recomendado. Buen ahorro de peso sin pérdida visible al verla en pantalla.',
    },
    {
      value: 'medium',
      icon:  'book',
      label: 'Para web y correo',
      hint:  'Ahorro notable de peso para subir a sitios web o enviar por correo.',
    },
    {
      value: 'max',
      icon:  'monitor',
      label: 'Peso mínimo',
      hint:  'El menor peso posible; puede notarse en degradados o texto pequeño.',
    },
  ];

  const FORMAT_OPTIONS = [
    { label: 'Mismo formato', value: 'same' },
    { label: 'WebP (más ligero)', value: 'webp' },
    { label: 'JPG (compatible)', value: 'jpg' },
  ];

  const MAX_SIDE_OPTIONS = [
    { label: 'Sin límite', value: 0 },
    { label: '4096 px', value: 4096 },
    { label: '2560 px', value: 2560 },
    { label: '1920 px (Full HD)', value: 1920 },
    { label: '1280 px (web)', value: 1280 },
  ];

  if (!LEVELS.some(l => l.value === level)) level = 'balanced';

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('compress', 22)} Comprimir imágenes</div>
    <p class="module-desc">Reduce el peso de tus imágenes sin tocar los originales. Si una imagen ya está optimizada, se omite.</p>
    ${batchFilesHtml('cmi')}

    <div class="option-group wide">
      <label>Nivel de compresión</label>
      <div class="option-row" id="cmi-level"></div>
    </div>

    <details class="ci-advanced" id="cmi-advanced">
      <summary class="ci-advanced-summary">
        <span>Opciones avanzadas</span>
        <span class="ci-advanced-badge" id="cmi-adv-summary"></span>
      </summary>
      <div class="ci-advanced-body">
        <div class="option-group">
          <label>Formato de salida</label>
          <div class="option-row" id="cmi-format"></div>
          <p class="option-hint">WebP suele pesar menos que JPG y PNG con la misma apariencia. JPG no conserva transparencia.</p>
        </div>
        <div class="option-group">
          <label>Limitar lado mayor</label>
          <div class="option-row" id="cmi-max"></div>
          <p class="option-hint">Reduce las fotos más grandes a ese tope; nunca amplía imágenes pequeñas.</p>
        </div>
        <div class="option-group">
          <label>Metadatos</label>
          <label class="check-row"><input type="checkbox" id="cmi-strip"> Quitar datos privados (ubicación GPS, cámara y fecha EXIF)</label>
        </div>
      </div>
    </details>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="cmi-preview"></div>
    </div>

    ${batchActionsHtml('cmi', 'Comprimir imágenes', counterpartButtonHtml('cmi', 'image', 'Comprimir'))}
  </div>`;
  organizeModule(ws);
  bindCounterpart('cmi', 'image', 'compress');

  // ── Resumen de opciones avanzadas ────────────────────────────────────────────
  function updateAdvSummary() {
    const el = document.getElementById('cmi-adv-summary');
    if (!el) return;
    const fmtText  = format === 'same' ? 'Mismo formato' : format.toUpperCase();
    const sizeText = maxSide ? `Máx. ${maxSide} px` : 'Sin límite';
    const metaText = strip ? 'Sin metadatos' : 'Con metadatos';
    el.textContent = `${fmtText} · ${sizeText} · ${metaText}`;
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  const save = patch => saveModuleConfig('compress-images', patch);
  profilePicker(document.getElementById('cmi-level'), LEVELS, level, v => { level = v; }, v => save({ level: v }));

  optButtons(document.getElementById('cmi-format'), FORMAT_OPTIONS, format, v => {
    format = v;
    updateAdvSummary();
  }, v => save({ format: v }));

  optButtons(document.getElementById('cmi-max'), MAX_SIDE_OPTIONS, maxSide, v => {
    maxSide = v;
    updateAdvSummary();
  }, v => save({ maxSide: v }));

  const stripBox = document.getElementById('cmi-strip');
  stripBox.checked = strip;
  stripBox.addEventListener('change', e => {
    strip = e.target.checked;
    save({ strip });
    updateAdvSummary();
  });
  updateAdvSummary();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const getRunLabel = () => {
    const n = batch ? batch.getFiles().length : 0;
    if (!n) return 'Comprimir imágenes';
    return n === 1 ? 'Comprimir 1 imagen' : `Comprimir ${n} imágenes`;
  };

  let batch;
  batch = setupBatchTool('cmi', {
    onChange: files => {
      const btn = document.getElementById('run-cmi');
      if (btn && !state.isProcessing) {
        btn.textContent = !files.length ? 'Comprimir imágenes' : files.length === 1 ? 'Comprimir 1 imagen' : `Comprimir ${files.length} imágenes`;
      }
      preview.refresh();
    },
    moduleId: 'compress-images',
    runLabel: getRunLabel,
    busyLabel: 'Comprimiendo...',
    doneVerb: 'comprimida(s)',
    run: (files, outputDir) => window.api.compressImages({ files, level, format, maxSide, strip, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('cmi-preview'), {
    tool: 'compress',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ level, format, maxSide, strip }),
  });
  refreshOnChange(ws, preview);
}
