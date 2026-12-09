// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/convert-images.js
// Descripción: Módulo «Convertir imágenes»: cambia el formato de una o varias imágenes entre
//              WebP, JPG, PNG, AVIF, ICO, GIF, TIFF, JPEG XL y BMP, con formatos organizados
//              por uso, avisos de transparencia y animación, opciones plegadas y vista previa.
// ═════════════════════════════════════════════════════════════════════════════

async function renderConvertImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = {
    format: 'webp',
    quality: 100,
    lossless: false,
    background: '#FFFFFF',
    strip: false,
    ico: '256,128,64,48,32,16',
  };
  const cfg = await loadModuleConfig('convert-images', DEFAULTS);

  // Catálogo de formatos de salida ordenados por uso frecuente.
  // alpha: admite transparencia; quality: calidad con pérdida; lossless: modo sin pérdida opcional.
  const CATALOG = [
    { value: 'webp', short: 'WebP',    label: 'Para web: WebP (recomendado)', alpha: true,  quality: true,  lossless: true,  animated: true,  hint: 'Ligero y moderno, con transparencia y animación. Compatible con todos los navegadores actuales.' },
    { value: 'jpg',  short: 'JPG',     label: 'Compatible con todo: JPG',     alpha: false, quality: true,  lossless: false, animated: false, hint: 'Universal para fotos, correo y redes sociales. No admite transparencia ni animación.' },
    { value: 'png',  short: 'PNG',     label: 'Con transparencia: PNG',       alpha: true,  quality: false, lossless: false, animated: false, hint: 'Sin pérdida y con transparencia. Ideal para logotipos, capturas y texto nítido.' },
    { value: 'avif', short: 'AVIF',    label: 'Máxima compresión: AVIF',      alpha: true,  quality: true,  lossless: false, animated: false, hint: 'Muy ligero y con gran calidad en navegadores actuales. Algunos programas antiguos aún no lo abren.' },
    { value: 'ico',  short: 'ICO',     label: 'Icono: ICO',                   alpha: true,  quality: false, lossless: false, animated: false, hint: 'Iconos de Windows y favicons con varios tamaños dentro de un solo archivo.' },
    { value: 'gif',  short: 'GIF',     label: 'Animación: GIF',               alpha: true,  quality: false, lossless: false, animated: true,  hint: 'Hasta 256 colores; conserva animaciones.' },
    { value: 'tiff', short: 'TIFF',    label: 'Impresión y archivo: TIFF',    alpha: true,  quality: false, lossless: false, animated: false, hint: 'Sin pérdida, para impresión y archivo. Genera archivos pesados.' },
    { value: 'jxl',  short: 'JPEG XL', label: 'Experimental: JPEG XL',        alpha: true,  quality: true,  lossless: true,  animated: false, hint: 'Excelente calidad y modo sin pérdida, pero aún con soporte muy limitado fuera de Safari.' },
    { value: 'bmp',  short: 'BMP',     label: 'Sin compresión: BMP',          alpha: false, quality: false, lossless: false, animated: false, hint: 'Sin compresión; archivos muy pesados. No admite transparencia.' },
  ];
  const writable = new Set((await window.api.listImageFormats()).write);
  const FORMATS  = CATALOG.filter(f => !writable.size || writable.has(f.value));

  let { format, lossless, background, strip, ico } = cfg;
  let quality = snapQuality(cfg.quality);
  if (!FORMATS.some(f => f.value === format)) format = FORMATS[0].value;

  const QUALITY_LABELS = { 100: 'Máxima (100 %)', 75: 'Alta (75 %)', 50: 'Media (50 %)', 25: 'Baja (25 %)' };
  const BG_LABELS = { '#FFFFFF': 'Blanco', '#202020': 'Oscuro', '#E2E8F0': 'Gris' };
  const ICO_LABELS = { '256,128,64,48,32,16': 'Completo', '48,32,16': 'Favicon', '256': '256 px' };

  let firstInfo = null;
  let infoToken = 0;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('convert', 22)} Convertir imágenes</div>
    <p class="module-desc">Cambia el formato de tus imágenes (incluidas fotos HEIC de iPhone y SVG) sin modificar las originales.</p>
    ${batchFilesHtml('cvt')}

    <div class="option-group wide">
      <div class="cvt-header-row">
        <label>Formato de salida</label>
        <button type="button" class="btn-secondary btn-sm" id="cvt-reset">${icon('rotate-ccw', 14)} Restablecer</button>
      </div>
      <div class="option-row" id="cvt-fmt"></div>
      <p class="option-hint" id="cvt-hint"></p>
      <div class="cvt-warn" id="cvt-warn" hidden></div>
      <div class="cvt-note" id="cvt-note" hidden></div>
    </div>

    <div class="option-group wide">
      <details class="cvt-more" id="cvt-more">
        <summary class="cvt-more-summary">
          <span>Opciones de salida</span>
          <span class="cvt-more-value" id="cvt-more-val"></span>
        </summary>
        <div class="cvt-more-body">
          <div class="option-group" id="cvt-q-group">
            <label>Calidad</label>
            <div class="option-row" id="cvt-q"></div>
          </div>
          <div class="option-group" id="cvt-lossless-group">
            <label>Modo</label>
            <label class="check-row"><input type="checkbox" id="cvt-lossless"> Sin pérdida (conserva los píxeles exactos)</label>
          </div>
          <div class="option-group" id="cvt-bg-group">
            <label>Fondo (reemplaza la transparencia)</label>
            <div class="option-row" id="cvt-bg"></div>
          </div>
          <div class="option-group" id="cvt-ico-group">
            <label>Tamaños del icono</label>
            <div class="option-row" id="cvt-ico"></div>
          </div>
          <div class="option-group">
            <label>Metadatos</label>
            <label class="check-row"><input type="checkbox" id="cvt-strip"> Quitar metadatos (EXIF, ubicación GPS, perfil de cámara)</label>
          </div>
        </div>
      </details>
    </div>

    <div class="option-group wide">
      <div class="summary-box cvt-summary" id="cvt-summary" hidden></div>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="cvt-preview"></div>
    </div>

    ${batchActionsHtml('cvt', 'Convertir imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Referencias y utilidades ─────────────────────────────────────────────────
  const save = patch => saveModuleConfig('convert-images', patch);
  const show = (id, visible) => { document.getElementById(id).style.display = visible ? '' : 'none'; };
  const extOf = file => (basename(file).split('.').pop() || '').toLowerCase();
  const baseNameNoExt = file => basename(file).replace(/\.[^.]+$/, '');

  const $hint    = document.getElementById('cvt-hint');
  const $warn    = document.getElementById('cvt-warn');
  const $note    = document.getElementById('cvt-note');
  const $moreVal = document.getElementById('cvt-more-val');
  const $summary = document.getElementById('cvt-summary');
  const $runBtn  = document.getElementById('cvt-run');
  const losslessBox = document.getElementById('cvt-lossless');
  const stripBox    = document.getElementById('cvt-strip');

  function currentFormat() {
    return FORMATS.find(x => x.value === format) || FORMATS[0];
  }

  function updateMoreSummary() {
    const f = currentFormat();
    const parts = [];
    if (f.lossless && lossless) parts.push('Sin pérdida');
    else if (f.quality) parts.push(QUALITY_LABELS[quality] || `${quality} %`);
    if (!f.alpha) parts.push(`Fondo ${BG_LABELS[background] || background}`);
    if (f.value === 'ico') parts.push(`Icono ${ICO_LABELS[ico] || ico}`);
    parts.push(strip ? 'Sin metadatos' : 'Con metadatos');
    $moreVal.textContent = parts.join(' · ');
  }

  function updateNotices() {
    const f = currentFormat();
    const files = batch.getFiles();
    const hasGif  = files.some(x => extOf(x) === 'gif');
    const hasHeic = files.some(x => ['heic', 'heif'].includes(extOf(x)));

    const warnings = [];
    if (!f.alpha) {
      warnings.push(`${f.short} no admite transparencia: las zonas transparentes se rellenarán con fondo ${String(BG_LABELS[background] || background).toLowerCase()}.`);
    }
    if (hasGif && !f.animated) {
      warnings.push(`Hay archivos GIF en la lista: al convertir a ${f.short} se guardará solo el primer fotograma (elige GIF o WebP para conservar animaciones).`);
    }
    if (warnings.length) {
      $warn.hidden = false;
      $warn.innerHTML = `${icon('alert', 15)}<span>${warnings.map(escapeHtml).join(' ')}</span>`;
    } else {
      $warn.hidden = true;
      $warn.innerHTML = '';
    }

    if (hasHeic) {
      $note.hidden = false;
      $note.innerHTML = `${icon('info', 15)}<span>Fotos HEIC de iPhone detectadas: se convertirán directamente a ${escapeHtml(f.short)} (JPG es ideal para máxima compatibilidad; WebP para web).</span>`;
    } else {
      $note.hidden = true;
      $note.innerHTML = '';
    }
  }

  function updateSummaryAndButton() {
    const f = currentFormat();
    const files = batch.getFiles();
    const count = files.length;

    if ($runBtn && !$runBtn.disabled) {
      $runBtn.textContent = count === 0
        ? 'Convertir imágenes'
        : count === 1
          ? `Convertir 1 imagen a ${f.short}`
          : `Convertir ${count} imágenes a ${f.short}`;
    }

    if (!count) {
      $summary.hidden = true;
      $summary.innerHTML = '';
      return;
    }

    const first = files[0];
    const outExample = `${baseNameNoExt(first)}.${f.value}`;
    const metaChip = firstInfo
      ? `<span class="cvt-meta">${firstInfo.width} × ${firstInfo.height} px · ${formatBytes(firstInfo.bytes)} · ${escapeHtml(String(firstInfo.format || extOf(first)).toUpperCase())}</span>`
      : '';
    const extra = count > 1 ? ` (+${count - 1} más)` : '';

    $summary.hidden = false;
    $summary.innerHTML = `${icon('convert', 15)} <span><strong>${count} ${count === 1 ? 'imagen' : 'imágenes'}</strong> → <strong>${escapeHtml(f.short)}</strong>${metaChip} · Salida: <code>${escapeHtml(outExample)}</code>${extra}. Revisa el peso estimado en la vista previa.</span>`;
  }

  // Muestra solo los controles que aplican al formato elegido
  function updateVisibility() {
    const f = currentFormat();
    $hint.textContent = f.hint;
    show('cvt-lossless-group', !!f.lossless);
    show('cvt-q-group', f.quality && !(f.lossless && lossless));
    show('cvt-bg-group', !f.alpha);
    show('cvt-ico-group', f.value === 'ico');
    updateMoreSummary();
    updateNotices();
    updateSummaryAndButton();
  }

  function buildControls() {
    optButtons(document.getElementById('cvt-fmt'), FORMATS.map(f => ({ label: f.label, value: f.value })),
      format, v => { format = v; updateVisibility(); }, v => save({ format: v }));

    profilePicker(document.getElementById('cvt-q'), qualityOptions(), quality,
      v => { quality = v; updateMoreSummary(); }, v => save({ quality: v }));

    optButtons(document.getElementById('cvt-bg'), [
      { label: 'Blanco (#FFFFFF)', value: '#FFFFFF' },
      { label: 'Oscuro (#202020)', value: '#202020' },
      { label: 'Gris (#E2E8F0)',   value: '#E2E8F0' },
    ], background, v => { background = v; updateMoreSummary(); updateNotices(); }, v => save({ background: v }));

    optButtons(document.getElementById('cvt-ico'), [
      { label: 'Completo (256 – 16 px)',  value: '256,128,64,48,32,16' },
      { label: 'Favicon (48, 32, 16 px)', value: '48,32,16'           },
      { label: 'Solo 256 px',             value: '256'                },
    ], ico, v => { ico = v; updateMoreSummary(); }, v => save({ ico: v }));

    losslessBox.checked = lossless;
    stripBox.checked    = strip;
  }

  losslessBox.addEventListener('change', e => { lossless = e.target.checked; save({ lossless }); updateVisibility(); });
  stripBox.addEventListener('change',    e => { strip    = e.target.checked; save({ strip }); updateMoreSummary(); });

  document.getElementById('cvt-reset').addEventListener('click', () => {
    format     = FORMATS.some(f => f.value === DEFAULTS.format) ? DEFAULTS.format : FORMATS[0].value;
    quality    = DEFAULTS.quality;
    lossless   = DEFAULTS.lossless;
    background = DEFAULTS.background;
    strip      = DEFAULTS.strip;
    ico        = DEFAULTS.ico;
    save({ format, quality, lossless, background, strip, ico });
    buildControls();
    updateVisibility();
    preview.refresh();
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  async function refreshFirstInfo(files) {
    const my = ++infoToken;
    firstInfo = null;
    updateNotices();
    updateSummaryAndButton();
    if (!files.length) return;
    try {
      const info = await window.api.getImageInfo(files[0]);
      if (my !== infoToken) return;
      if (info && info.ok) firstInfo = info;
    } catch (_) {}
    if (my === infoToken) updateSummaryAndButton();
  }

  const batch = setupBatchTool('cvt', {
    onChange: files => {
      refreshFirstInfo(files);
      preview.refresh();
    },
    moduleId: 'convert-images',
    runLabel: 'Convertir imágenes',
    busyLabel: 'Convirtiendo...',
    doneVerb: 'convertida(s)',
    run: (files, outputDir) => window.api.convertImages({ files, format, quality, lossless, background, strip, icoSizes: ico, outputDir }),
  });

  buildControls();
  updateVisibility();

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('cvt-preview'), {
    tool: 'convert',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ format, quality, lossless, background, strip, icoSizes: ico }),
  });
  refreshOnChange(ws, preview);

  if (ctx?.files?.length) batch.addFiles(ctx.files);
}
