// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/organize.js
// Descripción: Módulo «Organizar páginas»: muestra las páginas de un PDF en miniaturas para
//              reordenarlas, girarlas, quitarlas o insertar páginas en blanco o de otros PDF, y
//              guarda un PDF nuevo con todas las páginas en el orden mostrado o solo con las
//              seleccionadas (extraer). Las páginas se copian sin reprocesar su contenido.
// ═════════════════════════════════════════════════════════════════════════════

async function renderOrganize() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('organize', { mode: 'all' });
  let file = null, thumbs = [], mode = cfg.mode;   // mode: all | selected
  let sources = [];   // Archivos de origen: [0] es el PDF principal; los demás, los insertados

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('pages',22)} Organizar páginas</div>
    <p class="module-desc">Reordena, gira, quita o extrae páginas de un PDF viendo sus miniaturas, e inserta páginas en blanco o de otro PDF. Las páginas se copian tal cual, sin perder calidad; el archivo original no se modifica.</p>

    ${fileZoneHtml({ zone: 'zone-org', pick: 'pick-org', clear: 'clear-org', list: 'org-file', kind: 'pdf', multiple: false })}

    <div class="option-group wide">
      <label>Resultado</label>
      <div class="option-row" id="org-mode-row"></div>
      <p class="option-hint" id="org-mode-hint"></p>
    </div>

    <div class="option-group wide">
      <label>Páginas</label>
      <div class="pgrid-toolbar">
        <button class="btn-secondary btn-sm" id="org-select-all" type="button">${iconLabel('check', 'Seleccionar todas', 14)}</button>
        <button class="btn-secondary btn-sm" id="org-select-none" type="button">Quitar selección</button>
        <button class="btn-secondary btn-sm" id="org-rotate-sel" type="button">${iconLabel('rotate', 'Girar seleccionadas', 14)}</button>
        <button class="btn-secondary btn-sm" id="org-remove-sel" type="button">${iconLabel('trash', 'Quitar seleccionadas', 14)}</button>
        <button class="btn-secondary btn-sm" id="org-reverse" type="button">Invertir orden</button>
        <button class="btn-secondary btn-sm" id="org-reset" type="button">Restablecer</button>
        <button class="btn-secondary btn-sm" id="org-insert-blank" type="button">${iconLabel('file', 'Insertar página en blanco', 14)}</button>
        <button class="btn-secondary btn-sm" id="org-insert-pdf" type="button">${iconLabel('pdf-file', 'Insertar de otro PDF', 14)}</button>
        <span class="pgrid-status" id="org-status"></span>
      </div>
      <div id="org-grid"></div>
      <p class="option-hint">Clic para seleccionar (Mayús+clic, un rango). Arrastra para mover. Con el teclado: Espacio selecciona, R gira, Supr quita y Ctrl+← / Ctrl+→ mueven. Las páginas insertadas van después de la última seleccionada, o al final; una página en blanco toma el tamaño de la página anterior.</p>
    </div>

    ${outputDirRow('org')}

    <div class="btn-row">
      <button class="btn-primary" id="run-org" disabled style="width:auto">Guardar PDF</button>
    </div>
    <div class="progress-panel" id="org-progress"></div>
    <div id="org-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Rejilla de páginas ───────────────────────────────────────────────────────
  const grid = createPageGrid(document.getElementById('org-grid'), { onChange: updateRun });

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    all:      'Guarda todas las páginas de la rejilla, en el orden y con el giro que ves.',
    selected: 'Guarda solo las páginas seleccionadas, en el orden en que aparecen. Útil para extraer unas cuantas.',
  };
  optButtons(document.getElementById('org-mode-row'), [
    { icon: 'pages', label: 'Todas, en este orden', value: 'all' },
    { icon: 'check', label: 'Solo las seleccionadas', value: 'selected' },
  ], mode, v => { mode = v; updateRun(); }, v => saveModuleConfig('organize', { mode: v }));

  // ── Barra de acciones ────────────────────────────────────────────────────────
  const onClick = (id, fn) => document.getElementById(id).addEventListener('click', fn);
  onClick('org-select-all',  () => grid.selectAll(true));
  onClick('org-select-none', () => grid.selectAll(false));
  onClick('org-rotate-sel',  () => grid.rotateSelected(90));
  onClick('org-remove-sel',  () => grid.removeSelected());
  onClick('org-reverse',     () => grid.reverse());
  onClick('org-reset',       () => { sources = file ? [file] : []; grid.load(thumbs); });
  onClick('org-insert-blank', () => { if (file) grid.insertBlank(); });
  onClick('org-insert-pdf',  insertFromPdf);

  // Inserta todas las páginas de otro PDF; después se pueden quitar las que sobren.
  async function insertFromPdf() {
    if (!file) return;
    const [other] = await pickFiles('pdf');
    if (!other) return;
    const btn = document.getElementById('org-insert-pdf');
    btn.disabled = true;
    try {
      const res = await window.api.pdfPageThumbnails(other);
      if (!res.ok) { notify.error(res.error || 'No se pudieron leer las páginas de ese PDF.'); return; }
      let source = sources.indexOf(other);
      if (source < 0) { sources.push(other); source = sources.length - 1; }
      grid.insertPages(source, res.thumbs, basename(other));
      notify.success(`${res.pages} página(s) de «${escapeHtml(basename(other))}» insertada(s).`);
    } finally {
      btn.disabled = false;
    }
  }

  // ── Carga del PDF ────────────────────────────────────────────────────────────
  function reset() {
    file = null; thumbs = []; sources = [];
    document.getElementById('org-file').innerHTML = fileEmptyHtml('pdf');
    document.getElementById('clear-org').style.display = 'none';
    document.getElementById('org-result').innerHTML = '';
    grid.clear();
  }

  async function loadFile(path) {
    file = path;
    sources = [path];
    await checkDefaultOutputDir(file, 'org-path');
    document.getElementById('clear-org').style.display = 'inline-block';
    document.getElementById('org-result').innerHTML = '';
    document.getElementById('org-file').innerHTML = `
      <div class="file-item">
        <span class="file-name">${icon('file',14)} ${escapeHtml(basename(file))}</span>
        <span style="font-size:0.75rem;color:var(--warning-text)" id="org-pages">${iconLabel('loader', 'Generando miniaturas...', 14)}</span>
        <button class="file-remove" id="rm-org" type="button" title="Quitar" aria-label="Quitar ${escapeAttr(basename(file))}">${icon('close',14)}</button>
      </div>`;
    document.getElementById('rm-org').addEventListener('click', reset);
    grid.clear();

    const res = await window.api.pdfPageThumbnails(file);
    if (file !== path) return;   // Se eligió otro archivo mientras se generaban
    const pagesEl = document.getElementById('org-pages');
    if (!res.ok) {
      pagesEl.innerHTML = iconLabel('x-circle', 'Error al leer el PDF', 14);
      pagesEl.style.color = 'var(--error-text)';
      notify.error(res.error || 'No se pudieron generar las miniaturas del PDF.');
      return;
    }
    thumbs = res.thumbs;
    pagesEl.innerHTML = iconLabel('check-circle', res.pages === 1 ? '1 página' : `${res.pages} páginas`, 14);
    pagesEl.style.color = 'var(--success-text)';
    grid.load(thumbs);
  }

  document.getElementById('pick-org').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    if (picked.length) loadFile(picked[0]);
  });
  document.getElementById('clear-org').addEventListener('click', reset);
  document.getElementById('org-pick').addEventListener('click', () => pickOutputDir('org-path').then(updateRun));
  bindDragDrop('zone-org', FILE_KINDS.pdf.extensions, dropped => { if (dropped.length) loadFile(dropped[0]); });

  // ── Estado del botón y resumen ───────────────────────────────────────────────
  function pagesToSave() {
    return mode === 'selected' ? grid.getSelected() : grid.getPages();
  }

  function updateRun() {
    document.getElementById('org-mode-hint').textContent = MODE_HINTS[mode];
    const total = grid.count(), selected = grid.selectedCount(), saving = pagesToSave().length;
    document.getElementById('org-status').textContent = total
      ? `${total} página(s) · ${selected} seleccionada(s) · se guardarán ${saving}`
      : '';
    document.getElementById('run-org').disabled = !(file && saving && state.outputDir && !state.isProcessing);
  }
  updateRun();

  // ── Ejecución ────────────────────────────────────────────────────────────────
  document.getElementById('run-org').addEventListener('click', async () => {
    const pages = pagesToSave();
    if (!pages.length) return;
    setProcessing(true);
    const btn = document.getElementById('run-org');
    btn.disabled = true; btn.textContent = 'Guardando...';

    const res = await window.api.organizePdf({
      file, sources, pages, outputDir: state.outputDir, suffix: mode === 'selected' ? 'extracto' : 'organizado',
    });
    window.api.playBeep();

    document.getElementById('org-result').innerHTML = res.ok
      ? resultBox('success', `PDF guardado con ${res.pages} página(s)`, [`${icon('file',14)} ${basename(res.out)}`], true)
      : resultBox('error', 'No se pudo guardar el PDF', [escapeHtml(res.error)]);
    if (res.ok) notify.success('PDF guardado correctamente.'); else notify.error(res.error);

    setProcessing(false);
    btn.textContent = 'Guardar PDF';
    updateRun();
  });
}
