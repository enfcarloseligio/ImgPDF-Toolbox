// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/tiles.js
// Descripción: Módulo «Dividir en mosaicos»: corta cada imagen en una rejilla de piezas
//              iguales (por ejemplo, un carrusel de 3 para redes sociales o una cuadrícula de
//              3 × 3), numeradas en orden de lectura. La vista previa muestra las líneas de
//              corte sobre la primera imagen.
// ═════════════════════════════════════════════════════════════════════════════

async function renderTiles() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('tiles', { cols: 3, rows: 1 });
  let cols = Math.min(12, Math.max(1, parseInt(cfg.cols, 10) || 3));
  let rows = Math.min(12, Math.max(1, parseInt(cfg.rows, 10) || 1));
  const save = () => saveModuleConfig('tiles', { cols, rows });

  const PRESETS = [
    { label: 'Carrusel de 3', cols: 3, rows: 1 },
    { label: '2 × 2',         cols: 2, rows: 2 },
    { label: '3 × 3',         cols: 3, rows: 3 },
    { label: 'Mitades',       cols: 2, rows: 1 },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('tiles',22)} Dividir en mosaicos</div>
    <p class="module-desc">Corta cada imagen en piezas iguales, por ejemplo para un carrusel o una cuadrícula en redes sociales. Las piezas se numeran de izquierda a derecha y de arriba abajo; el archivo original no se modifica.</p>
    ${batchFilesHtml('tile')}

    <div class="option-group wide">
      <label>Atajos</label>
      <div class="option-row" id="tile-presets"></div>
    </div>

    <div class="option-group">
      <label>Columnas y filas</label>
      <div class="field-row">
        <input type="number" class="num-input" id="tile-cols" min="1" max="12" value="${cols}" aria-label="Columnas">
        <span>×</span>
        <input type="number" class="num-input" id="tile-rows" min="1" max="12" value="${rows}" aria-label="Filas">
        <span class="option-hint" id="tile-count"></span>
      </div>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="tile-preview"></div>
    </div>

    ${batchActionsHtml('tile', 'Dividir imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const $cols = document.getElementById('tile-cols'), $rows = document.getElementById('tile-rows');
  const paintCount = () => { document.getElementById('tile-count').textContent = `${cols * rows} pieza(s) por imagen`; };

  const presetValue = () => PRESETS.findIndex(p => p.cols === cols && p.rows === rows);
  const paintPresets = () => optButtons(document.getElementById('tile-presets'),
    PRESETS.map((p, i) => ({ label: p.label, value: i })), presetValue(), i => {
      ({ cols, rows } = PRESETS[i]);
      $cols.value = cols; $rows.value = rows;
      paintCount(); save();
    });

  const readInputs = () => {
    cols = numInputValue($cols, cols); rows = numInputValue($rows, rows);
    paintCount(); paintPresets(); save();
  };
  $cols.addEventListener('input', readInputs);
  $rows.addEventListener('input', readInputs);
  paintPresets(); paintCount();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('tile', {
    moduleId: 'tiles',
    runLabel: 'Dividir imágenes',
    busyLabel: 'Dividiendo...',
    doneVerb: 'dividida(s)',
    resultLine: r => {
      const first = basename(r.out), last = first.replace(/-01(\.\w+)$/, `-${String(r.pieces).padStart(2, '0')}$1`);
      return `${icon('file', 14)} ${basename(r.file)} → ${r.pieces} piezas de ${r.width} × ${r.height} px (${first} a ${last})`;
    },
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.makeTiles({ files, cols, rows, outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('tile-preview'), {
    tool: 'tiles',
    getFiles: () => batch.getFiles().slice(0, 1),
    getParams: () => ({ cols, rows }),
    describe: res => `«${basename(batch.getFiles()[0])}» se dividirá en ${res.info.pieces} piezas de unos ${res.info.pieceWidth} × ${res.info.pieceHeight} px.`,
  });
  refreshOnChange(ws, preview);
}
