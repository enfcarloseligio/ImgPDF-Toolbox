// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/collage.js
// Descripción: Módulo «Collage»: junta varias imágenes en una sola, en una rejilla con el
//              orden de la lista. Cada imagen se ajusta a su celda completa o la rellena
//              recortando al centro; como hoja de contactos, lleva el nombre de cada archivo
//              debajo. Columnas, tamaño de celda, separación, fondo y formato configurables.
// ═════════════════════════════════════════════════════════════════════════════

async function renderCollage() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('collage', { labels: false, cols: 0, fit: 'contain', cell: 500, gap: 10, background: '#FFFFFF', format: 'png' });
  let labels     = !!cfg.labels;
  let cols       = [0, 2, 3, 4, 5, 6].includes(cfg.cols) ? cfg.cols : 0;
  let fit        = cfg.fit === 'cover' ? 'cover' : 'contain';
  let cell       = [300, 500, 800].includes(cfg.cell) ? cfg.cell : 500;
  let gap        = [0, 10, 20].includes(cfg.gap) ? cfg.gap : 10;
  let background = typeof cfg.background === 'string' ? cfg.background : '#FFFFFF';
  let format     = cfg.format === 'jpg' ? 'jpg' : 'png';
  const save = patch => saveModuleConfig('collage', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('collage',22)} Collage y hoja de contactos</div>
    <p class="module-desc">Junta varias imágenes en una sola, en el orden de la lista (reordénalas con las flechas o arrastrando). Como hoja de contactos, cada imagen lleva su nombre debajo.</p>
    ${batchFilesHtml('col')}

    <div class="option-group wide">
      <label>Estilo</label>
      <div class="option-row" id="col-style"></div>
    </div>

    <div class="option-group">
      <label>Columnas</label>
      <div class="option-row" id="col-cols"></div>
    </div>

    <div class="option-group">
      <label>Ajuste en cada celda</label>
      <div class="option-row" id="col-fit"></div>
      <p class="option-hint" id="col-fit-hint"></p>
    </div>

    <div class="option-group">
      <label>Tamaño de celda</label>
      <div class="option-row" id="col-cell"></div>
    </div>

    <div class="option-group">
      <label>Separación</label>
      <div class="option-row" id="col-gap"></div>
    </div>

    <div class="option-group">
      <label>Fondo</label>
      <div class="option-row" id="col-bg"></div>
    </div>

    <div class="option-group">
      <label>Formato</label>
      <div class="option-row" id="col-format"></div>
      <p class="option-hint">PNG conserva la transparencia y no pierde calidad; JPG pesa menos (un fondo transparente se vuelve blanco).</p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="col-preview"></div>
    </div>

    ${batchActionsHtml('col', 'Crear collage')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const FIT_HINTS = {
    contain: 'Cada imagen se ve completa dentro de su celda; puede quedar espacio a los lados.',
    cover:   'Cada imagen llena su celda y se recorta al centro lo que sobra.',
  };
  const paintFit = () => { document.getElementById('col-fit-hint').textContent = FIT_HINTS[fit]; };

  optButtons(document.getElementById('col-style'), [
    { icon: 'collage', label: 'Collage',            value: false },
    { icon: 'file',    label: 'Hoja de contactos',  value: true },
  ], labels, v => { labels = v; }, v => save({ labels: v }));

  optButtons(document.getElementById('col-cols'), [0, 2, 3, 4, 5, 6].map(n => ({ label: n ? String(n) : 'Automático', value: n })),
    cols, v => { cols = v; }, v => save({ cols: v }));

  optButtons(document.getElementById('col-fit'), [
    { label: 'Completa',         value: 'contain' },
    { label: 'Rellenar la celda', value: 'cover' },
  ], fit, v => { fit = v; paintFit(); }, v => save({ fit: v }));

  optButtons(document.getElementById('col-cell'), [300, 500, 800].map(n => ({ label: `${n} px`, value: n })),
    cell, v => { cell = v; }, v => save({ cell: v }));

  optButtons(document.getElementById('col-gap'), [
    { label: 'Sin separación', value: 0 }, { label: '10 px', value: 10 }, { label: '20 px', value: 20 },
  ], gap, v => { gap = v; }, v => save({ gap: v }));

  optButtons(document.getElementById('col-bg'), [
    { label: 'Blanco',       value: '#FFFFFF' },
    { label: 'Gris claro',   value: '#E2E8F0' },
    { label: 'Negro',        value: '#000000' },
    { label: 'Transparente', value: 'none' },
  ], background, v => { background = v; }, v => save({ background: v }));

  optButtons(document.getElementById('col-format'), [
    { label: 'PNG', value: 'png' }, { label: 'JPG', value: 'jpg' },
  ], format, v => { format = v; }, v => save({ format: v }));
  paintFit();

  const params = () => ({ labels, cols, fit, cell, gap, background });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('col', {
    moduleId: 'collage',
    runLabel: 'Crear collage',
    busyLabel: 'Creando...',
    noun: 'collage(s)',
    doneVerb: 'creado(s)',
    canRun: () => batch.getFiles().length >= 2,
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.makeCollage({ files, ...params(), format, outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('col-preview'), {
    tool: 'collage',
    minFiles: 2,
    getFiles: () => batch.getFiles(),
    getParams: params,
    describe: res => `${res.info.cols} columna(s) × ${res.info.rows} fila(s). El collage final medirá unos ${res.info.realWidth} × ${res.info.realHeight} px${labels ? ', más el espacio de los nombres' : ''}.`,
  });
  refreshOnChange(ws, preview);
}
