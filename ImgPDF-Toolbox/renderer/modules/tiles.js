// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/tiles.js
// Descripción: Módulo «Dividir en mosaicos»: corta cada imagen en una rejilla de piezas
//              iguales (por ejemplo, un carrusel de 3 para redes sociales o una cuadrícula de
//              3 × 3), numeradas en orden de lectura. Incluye atajos por uso, aviso si las
//              piezas salen muy pequeñas, resumen previo con el nombre real y vista previa
//              con las líneas de corte.
// ═════════════════════════════════════════════════════════════════════════════

async function renderTiles(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { cols: 3, rows: 1 };
  const MIN_PIECE_PX = 320;
  const cfg = await loadModuleConfig('tiles', DEFAULTS);
  let cols = Math.min(12, Math.max(1, parseInt(cfg.cols, 10) || DEFAULTS.cols));
  let rows = Math.min(12, Math.max(1, parseInt(cfg.rows, 10) || DEFAULTS.rows));
  const save = () => saveModuleConfig('tiles', { cols, rows });

  const PRESETS = [
    { label: 'Carrusel de 3 (recomendado)', cols: 3, rows: 1 },
    { label: 'Cuadrícula 3 × 3 (perfil)',   cols: 3, rows: 3 },
    { label: 'Cuadrícula 2 × 2',            cols: 2, rows: 2 },
    { label: 'Mitades (2 × 1)',             cols: 2, rows: 1 },
  ];

  const infoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('tiles', 22)} Dividir en mosaicos</div>
    <p class="module-desc">Corta cada imagen en piezas iguales, por ejemplo para un carrusel o una cuadrícula en redes sociales. Las piezas se numeran de izquierda a derecha y de arriba abajo; el archivo original no se modifica.</p>
    ${batchFilesHtml('tile')}

    <div class="option-group wide">
      <div class="til-header-row">
        <label>Atajos por uso</label>
        <button class="btn-ghost btn-sm" id="tile-reset" type="button">${iconLabel('rotate-left', 'Restablecer', 14)}</button>
      </div>
      <div class="option-row" id="tile-presets"></div>
    </div>

    <div class="option-group wide">
      <label>Columnas y filas</label>
      <div class="field-row">
        <input type="number" class="num-input" id="tile-cols" min="1" max="12" value="${cols}" aria-label="Columnas">
        <span>×</span>
        <input type="number" class="num-input" id="tile-rows" min="1" max="12" value="${rows}" aria-label="Filas">
        <span class="option-hint" id="tile-count"></span>
      </div>
      <div class="til-warn" id="tile-warn" hidden></div>
      <p class="option-hint til-summary" id="tile-summary" aria-live="polite"></p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="tile-preview"></div>
    </div>

    ${batchActionsHtml('tile', 'Dividir imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades de formato y resumen ──────────────────────────────────────────
  const extOf = file => {
    const m = file.toLowerCase().match(/\.([a-z0-9]+)$/);
    const e = m ? m[1] : 'png';
    return e === 'jpeg' ? 'jpg' : e === 'tif' ? 'tiff' : e;
  };
  const pieceExt = file => ({ heic: 'jpg', heif: 'jpg', svg: 'png' }[extOf(file)] || extOf(file));
  const baseOf = file => basename(file).replace(/\.[^.]+$/, '');

  const runLabel = () => {
    const n = batch.getFiles().length;
    const pieces = cols * rows;
    if (!n) return 'Dividir imágenes';
    if (n === 1) return `Dividir en ${pieces} pieza${pieces === 1 ? '' : 's'}`;
    return `Dividir ${n} imágenes (${n * pieces} piezas)`;
  };

  function updateSummary() {
    const pieces = cols * rows;
    document.getElementById('tile-count').textContent = `${pieces} pieza${pieces === 1 ? '' : 's'} por imagen`;

    const files = batch.getFiles();
    const runBtn = document.getElementById('run-tile');
    if (runBtn && !state.isProcessing) runBtn.textContent = runLabel();

    const warnEl = document.getElementById('tile-warn');
    const warnings = [];
    if (pieces < 2) {
      warnings.push('Con 1 × 1 la imagen no se divide: elige al menos 2 columnas o 2 filas.');
    } else if (files.length) {
      const smalls = files
        .map(f => ({ file: f, info: infoCache.get(f) }))
        .filter(x => x.info && (Math.floor(x.info.width / cols) < MIN_PIECE_PX || Math.floor(x.info.height / rows) < MIN_PIECE_PX));
      if (smalls.length) {
        const ex = smalls[0];
        const pw = Math.floor(ex.info.width / cols), ph = Math.floor(ex.info.height / rows);
        warnings.push(`Las piezas de «${escapeHtml(basename(ex.file))}» saldrán pequeñas (aprox. ${pw} × ${ph} px). Para redes sociales conviene que cada pieza tenga al menos 1080 px de ancho (mínimo ${MIN_PIECE_PX} px).`);
      }
    }
    if (warnings.length) {
      warnEl.hidden = false;
      warnEl.innerHTML = `${icon('alert', 14)}<span>${warnings.join(' ')}</span>`;
    } else {
      warnEl.hidden = true;
      warnEl.innerHTML = '';
    }

    const sumEl = document.getElementById('tile-summary');
    if (!files.length) {
      sumEl.textContent = 'Agrega una o más imágenes para ver el tamaño estimado de cada pieza y los archivos de salida.';
      return;
    }
    const first = files[0];
    const info = infoCache.get(first);
    const meta = info ? ` (${info.width} × ${info.height} px · ${formatBytes(info.bytes)} · ${(info.format || extOf(first)).toUpperCase()})` : '';
    const ext = pieceExt(first);
    const b = baseOf(first);
    const firstOut = `${b}-pieza-01.${ext}`;
    const lastOut = `${b}-pieza-${String(pieces).padStart(2, '0')}.${ext}`;
    const totalOut = files.length * pieces;
    sumEl.innerHTML = `Se crearán <strong>${totalOut} archivo${totalOut === 1 ? '' : 's'}</strong> (${pieces} por imagen). Ejemplo: <code>${escapeHtml(firstOut)}</code> a <code>${escapeHtml(lastOut)}</code>${escapeHtml(meta)}.`;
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
  const $cols = document.getElementById('tile-cols'), $rows = document.getElementById('tile-rows');
  const presetValue = () => PRESETS.findIndex(p => p.cols === cols && p.rows === rows);

  const paintPresets = () => optButtons(document.getElementById('tile-presets'),
    PRESETS.map((p, i) => ({ label: p.label, value: i })), presetValue(), i => {
      ({ cols, rows } = PRESETS[i]);
      $cols.value = cols; $rows.value = rows;
      save();
      updateSummary();
      batch.sync();
    });

  const readInputs = () => {
    cols = numInputValue($cols, cols); rows = numInputValue($rows, rows);
    paintPresets();
    save();
    updateSummary();
    batch.sync();
  };
  $cols.addEventListener('input', readInputs);
  $rows.addEventListener('input', readInputs);

  document.getElementById('tile-reset').addEventListener('click', () => {
    ({ cols, rows } = DEFAULTS);
    $cols.value = cols; $rows.value = rows;
    paintPresets();
    save();
    updateSummary();
    batch.sync();
    preview.refresh();
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('tile', {
    moduleId: 'tiles',
    runLabel,
    busyLabel: 'Dividiendo...',
    doneVerb: 'dividida(s)',
    canRun: () => cols * rows >= 2,
    resultLine: r => {
      const first = basename(r.out), last = first.replace(/-01(\.\w+)$/, `-${String(r.pieces).padStart(2, '0')}$1`);
      return `${icon('file', 14)} ${escapeHtml(basename(r.file))} → ${r.pieces} piezas de ${r.width} × ${r.height} px (${escapeHtml(first)} a ${escapeHtml(last)})`;
    },
    onChange: files => { loadInfos(files); preview.refresh(); },
    run: (files, outputDir) => window.api.makeTiles({ files, cols, rows, outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('tile-preview'), {
    tool: 'tiles',
    getFiles: () => batch.getFiles().slice(0, 1),
    getParams: () => ({ cols, rows }),
    describe: res => `«${basename(batch.getFiles()[0])}» se dividirá en ${res.info.pieces} piezas de unos ${res.info.pieceWidth} × ${res.info.pieceHeight} px.`,
  });

  paintPresets();
  updateSummary();
  refreshOnChange(ws, preview);
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
