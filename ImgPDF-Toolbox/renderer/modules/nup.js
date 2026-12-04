// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/nup.js
// Descripción: Módulo «Páginas por hoja»: acomoda varias páginas de un PDF en cada hoja
//              (2, 4, 6, 9 o 16) o lo arma como cuadernillo para imprimir a doble cara y doblar.
//              Elige sola la orientación de la hoja y la rejilla que dejan las páginas más
//              grandes. Muestra la vista previa hoja por hoja.
// ═════════════════════════════════════════════════════════════════════════════

async function renderNup() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('nup', { mode: 'nup', perSheet: 2, size: 'original', margin: 5, order: 'rows', borders: false });
  let mode     = ['nup', 'booklet'].includes(cfg.mode) ? cfg.mode : 'nup';
  let perSheet = [2, 4, 6, 9, 16].includes(cfg.perSheet) ? cfg.perSheet : 2;
  let size     = ['original', 'a4', 'letter', 'legal', 'a3'].includes(cfg.size) ? cfg.size : 'original';
  let margin   = [0, 5, 10].includes(cfg.margin) ? cfg.margin : 5;
  let order    = cfg.order === 'columns' ? 'columns' : 'rows';
  let borders  = !!cfg.borders;
  const save = patch => saveModuleConfig('nup', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('nup',22)} Páginas por hoja</div>
    <p class="module-desc">Acomoda varias páginas en cada hoja para ahorrar papel, o arma un cuadernillo para imprimir y doblar. Las páginas conservan su calidad (siguen siendo vectoriales); el archivo original no se modifica.</p>
    ${batchFilesHtml('nup', 'pdf')}

    <div class="option-group wide">
      <label>Formato</label>
      <div class="option-row" id="nup-mode"></div>
      <p class="option-hint" id="nup-mode-hint"></p>
    </div>

    <div class="option-group wide" id="nup-per-group">
      <label>Páginas por hoja</label>
      <div class="option-row" id="nup-per"></div>
    </div>

    <div class="option-group">
      <label>Tamaño de la hoja</label>
      <div class="option-row" id="nup-size"></div>
      <p class="option-hint">La orientación (vertical u horizontal) se elige sola para que las páginas queden lo más grandes posible.</p>
    </div>

    <div class="option-group">
      <label>Márgenes</label>
      <div class="option-row" id="nup-margin"></div>
    </div>

    <div class="option-group" id="nup-order-group">
      <label>Orden de lectura</label>
      <div class="option-row" id="nup-order"></div>
      <label class="check-row"><input type="checkbox" id="nup-borders"${borders ? ' checked' : ''}> Marco alrededor de cada página</label>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="nup-preview"></div>
    </div>

    ${batchActionsHtml('nup', 'Armar hojas')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    nup:     'Coloca varias páginas seguidas en cada hoja. Los enlaces y campos de formulario no se conservan en las hojas.',
    booklet: 'Dos páginas por cara, en el orden de un cuadernillo: imprime a doble cara volteando por el borde corto, dobla por la mitad y engrapa. Si el total no es múltiplo de 4, se agregan páginas en blanco al final.',
  };
  function paintMode() {
    document.getElementById('nup-mode-hint').textContent = MODE_HINTS[mode];
    document.getElementById('nup-per-group').style.display   = mode === 'nup' ? '' : 'none';
    document.getElementById('nup-order-group').style.display = mode === 'nup' ? '' : 'none';
  }

  optButtons(document.getElementById('nup-mode'), [
    { icon: 'nup',  label: 'Varias por hoja', value: 'nup' },
    { icon: 'book', label: 'Cuadernillo',     value: 'booklet' },
  ], mode, v => { mode = v; paintMode(); }, v => save({ mode: v }));

  optButtons(document.getElementById('nup-per'), [2, 4, 6, 9, 16].map(n => ({ label: String(n), value: n })),
    perSheet, v => { perSheet = v; }, v => save({ perSheet: v }));

  optButtons(document.getElementById('nup-size'), [
    { label: 'Como el original', value: 'original' },
    { label: 'A4',     value: 'a4' },
    { label: 'Carta',  value: 'letter' },
    { label: 'Oficio', value: 'legal' },
    { label: 'A3',     value: 'a3' },
  ], size, v => { size = v; }, v => save({ size: v }));

  optButtons(document.getElementById('nup-margin'), [
    { label: 'Sin margen', value: 0 },
    { label: '5 mm',       value: 5 },
    { label: '10 mm',      value: 10 },
  ], margin, v => { margin = v; }, v => save({ margin: v }));

  optButtons(document.getElementById('nup-order'), [
    { label: 'Por filas',    value: 'rows' },
    { label: 'Por columnas', value: 'columns' },
  ], order, v => { order = v; }, v => save({ order: v }));

  document.getElementById('nup-borders').addEventListener('change', e => { borders = e.target.checked; save({ borders }); });
  paintMode();

  const params = () => ({ booklet: mode === 'booklet', perSheet, size, margin, order, borders });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('nup', {
    moduleId: 'pdf-nup',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: 'Armar hojas',
    busyLabel: 'Armando...',
    doneVerb: 'armado(s)',
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.pdfNup({ files, ...params(), outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createLayoutPreview(document.getElementById('nup-preview'), {
    tool: 'nup',
    unit: 'Hoja',
    getFile: () => batch.getFiles()[0],
    getParams: params,
  });
  refreshOnChange(ws, preview);
}
