// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/organize.js
// Descripción: Módulo «Organizar páginas»: muestra las páginas de un PDF en miniaturas para
//              reordenarlas, girarlas, quitarlas o insertar páginas en blanco o de otros PDF, y
//              guarda un PDF nuevo con todas las páginas en el orden mostrado o solo con las
//              seleccionadas (extraer). Las páginas se copian sin reprocesar su contenido.
// ═════════════════════════════════════════════════════════════════════════════

async function renderOrganize() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('organize', { mode: 'all', thumbSize: 'md' });
  let file = null, thumbs = [], mode = cfg.mode === 'selected' ? 'selected' : 'all';
  let thumbSize = ['sm', 'md', 'lg'].includes(cfg.thumbSize) ? cfg.thumbSize : 'md';
  let sources = [];   // Archivos de origen: [0] es el PDF principal; los demás, los insertados

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('pages',22)} Organizar páginas</div>
    <p class="module-desc">Reordena, gira, quita o extrae páginas viendo sus miniaturas, e inserta páginas en blanco o de otro PDF. Las páginas se copian sin perder calidad y el original no se modifica.</p>

    ${fileZoneHtml({ zone: 'zone-org', pick: 'pick-org', clear: 'clear-org', list: 'org-file', kind: 'pdf', multiple: false })}
    <div class="org-warn" id="org-warn" role="alert" hidden></div>

    <div class="option-group wide">
      <div class="org-mode-bar">
        <div class="org-mode-left">
          <span class="org-inline-label">Resultado</span>
          <div class="option-row" id="org-mode-row"></div>
        </div>
        <p class="option-hint org-mode-hint" id="org-mode-hint"></p>
      </div>
    </div>

    <div class="option-group wide">
      <div class="pgrid-toolbar org-toolbar" role="toolbar" aria-label="Acciones sobre páginas">
        <div class="org-group" role="group" aria-label="Selección">
          <div class="pe-btn-group">
            <button class="pe-icon-btn org-tb-btn" id="org-select-all" type="button" title="Seleccionar todas (Ctrl+A)">${iconLabel('check', 'Todas', 14)}</button>
            <button class="pe-icon-btn org-tb-btn" id="org-select-none" type="button" title="Quitar selección (Escape)">Ninguna</button>
          </div>
        </div>

        <div class="org-group" role="group" aria-label="Edición de páginas seleccionadas">
          <div class="pe-btn-group">
            <button class="pe-icon-btn org-tb-btn" id="org-rotate-sel" type="button" title="Girar seleccionadas 90° (R)">${iconLabel('rotate', 'Girar', 14)}</button>
            <button class="pe-icon-btn org-tb-btn" id="org-remove-sel" type="button" title="Quitar seleccionadas (Supr)">${iconLabel('trash', 'Quitar', 14)}</button>
          </div>
        </div>

        <div class="org-group" role="group" aria-label="Insertar páginas">
          <div class="pe-btn-group">
            <button class="pe-icon-btn org-tb-btn" id="org-insert-blank" type="button" title="Insertar página en blanco después de la última seleccionada">${iconLabel('file', 'En blanco', 14)}</button>
            <button class="pe-icon-btn org-tb-btn" id="org-insert-pdf" type="button" title="Insertar páginas de otro PDF">${iconLabel('pdf-file', 'Otro PDF', 14)}</button>
          </div>
        </div>

        <div class="org-group" role="group" aria-label="Historial y orden">
          <div class="pe-btn-group">
            <button class="pe-icon-btn org-tb-icon" id="org-undo" type="button" title="Deshacer último cambio (Ctrl+Z)" aria-label="Deshacer último cambio">${icon('undo', 15)}</button>
          </div>
          <details class="org-more" id="org-more">
            <summary class="org-more-btn">Más</summary>
            <div class="org-more-menu">
              <button class="org-menu-item" id="org-reverse" type="button">Invertir orden</button>
              <button class="org-menu-item" id="org-reset" type="button">Restablecer original</button>
            </div>
          </details>
        </div>

        <div class="org-group org-zoom-group" role="group" aria-label="Tamaño de miniaturas">
          <div class="pe-btn-group">
            <button class="pe-icon-btn org-tb-btn" id="org-size-sm" type="button" aria-pressed="${thumbSize === 'sm'}">Chicas</button>
            <button class="pe-icon-btn org-tb-btn" id="org-size-md" type="button" aria-pressed="${thumbSize === 'md'}">Medianas</button>
            <button class="pe-icon-btn org-tb-btn" id="org-size-lg" type="button" aria-pressed="${thumbSize === 'lg'}">Grandes</button>
          </div>
        </div>

        <span class="pgrid-status" id="org-status" aria-live="polite"></span>
      </div>

      <div class="org-notice" id="org-long-notice" hidden></div>
      <div id="org-grid"></div>

      <details class="org-help">
        <summary>${iconLabel('keyboard', 'Atajos de teclado y consejos de uso', 14)}</summary>
        <ul class="org-help-list">
          <li><strong>Seleccionar:</strong> clic en una página, <kbd>Mayús</kbd> + clic para un rango, <kbd>Ctrl+A</kbd> todas, <kbd>Esc</kbd> ninguna.</li>
          <li><strong>Mover:</strong> arrastra la miniatura a su nueva posición o usa <kbd>Ctrl+←</kbd> / <kbd>Ctrl+→</kbd>.</li>
          <li><strong>Editar:</strong> <kbd>Espacio</kbd> selecciona, <kbd>R</kbd> gira 90° (<kbd>Mayús+R</kbd> al revés), <kbd>Supr</kbd> quita y <kbd>Ctrl+Z</kbd> deshace.</li>
          <li><strong>Insertar:</strong> las páginas en blanco o de otro PDF se insertan después de la última seleccionada, o al final.</li>
        </ul>
      </details>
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
  grid.setSize(thumbSize);

  const saveCfg = () => saveModuleConfig('organize', { mode, thumbSize });

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    all:      'Guarda todas las páginas en el orden y giro que ves (sufijo «organizado»).',
    selected: 'Extrae únicamente las páginas marcadas en el orden mostrado (sufijo «extracto»).',
  };
  optButtons(document.getElementById('org-mode-row'), [
    { icon: 'pages', label: 'Todas, en este orden', value: 'all' },
    { icon: 'check', label: 'Solo las seleccionadas', value: 'selected' },
  ], mode, v => { mode = v; updateRun(); }, () => saveCfg());

  // ── Barra de acciones ────────────────────────────────────────────────────────
  const closeMore = () => { document.getElementById('org-more').open = false; };
  const onClick = (id, fn) => document.getElementById(id).addEventListener('click', fn);

  onClick('org-select-all',  () => grid.selectAll(true));
  onClick('org-select-none', () => grid.selectAll(false));
  onClick('org-rotate-sel',  () => grid.rotateSelected(90));
  onClick('org-remove-sel',  () => grid.removeSelected());
  onClick('org-undo',        () => grid.undo());
  onClick('org-reverse',     () => { grid.reverse(); closeMore(); });
  onClick('org-reset',       () => { sources = file ? [file] : []; grid.load(thumbs, { recordHistory: true }); closeMore(); });
  onClick('org-insert-blank', () => { if (file) grid.insertBlank(); });
  onClick('org-insert-pdf',  insertFromPdf);

  // Cierra el menú «Más» al hacer clic fuera; el escucha se retira solo al salir de la herramienta
  const closeMoreOutside = e => {
    const more = document.getElementById('org-more');
    if (!more) { document.removeEventListener('click', closeMoreOutside); return; }
    if (more.open && !more.contains(e.target)) more.open = false;
  };
  document.addEventListener('click', closeMoreOutside);

  // Control de tamaño de miniaturas
  function setThumbSize(size) {
    thumbSize = size;
    grid.setSize(size);
    ['sm', 'md', 'lg'].forEach(s => {
      document.getElementById(`org-size-${s}`).setAttribute('aria-pressed', String(s === size));
    });
    saveCfg();
  }
  onClick('org-size-sm', () => setThumbSize('sm'));
  onClick('org-size-md', () => setThumbSize('md'));
  onClick('org-size-lg', () => setThumbSize('lg'));

  // Clasifica errores de lectura de PDF (protegido o dañado) para mostrar un aviso claro.
  function formatPdfError(rawError) {
    const msg = String(rawError || '');
    if (/password|contraseñ|cifrad|protegid|encrypt/i.test(msg)) {
      return 'Este PDF está protegido con contraseña. Desbloquéalo primero en Seguridad › Desbloquear PDF y vuelve a cargarlo.';
    }
    return msg || 'No se pudo leer este PDF; puede estar dañado o incompleto.';
  }

  function showWarn(text) {
    const el = document.getElementById('org-warn');
    if (!text) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = `<span class="org-warn-text">${icon('alert', 16)} ${escapeHtml(text)}</span>`;
    el.hidden = false;
  }

  // Inserta todas las páginas de otro PDF; después se pueden quitar las que sobren.
  async function insertFromPdf() {
    if (!file) return;
    const [other] = await pickFiles('pdf');
    if (!other) return;
    const btn = document.getElementById('org-insert-pdf');
    btn.disabled = true;
    try {
      const res = await window.api.pdfPageThumbnails(other);
      if (!res.ok) {
        const err = formatPdfError(res.error);
        notify.error(err);
        return;
      }
      let source = sources.indexOf(other);
      if (source < 0) { sources.push(other); source = sources.length - 1; }
      grid.insertPages(source, res.thumbs, basename(other));
      const label = res.pages === 1 ? '1 página' : `${res.pages} páginas`;
      notify.success(`${label} de «${escapeHtml(basename(other))}» insertada${res.pages === 1 ? '' : 's'}.`);
    } finally {
      btn.disabled = false;
      updateRun();
    }
  }

  // ── Carga del PDF ────────────────────────────────────────────────────────────
  function reset() {
    file = null; thumbs = []; sources = [];
    document.getElementById('org-file').innerHTML = fileEmptyHtml('pdf');
    document.getElementById('clear-org').style.display = 'none';
    document.getElementById('org-result').innerHTML = '';
    document.getElementById('org-long-notice').hidden = true;
    showWarn('');
    grid.clear();
  }

  async function loadFile(path) {
    file = path;
    sources = [path];
    showWarn('');
    document.getElementById('org-long-notice').hidden = true;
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
      const err = formatPdfError(res.error);
      pagesEl.innerHTML = iconLabel('x-circle', 'Error al leer el PDF', 14);
      pagesEl.style.color = 'var(--error-text)';
      showWarn(err);
      notify.error(err);
      return;
    }
    thumbs = res.thumbs;
    pagesEl.innerHTML = iconLabel('check-circle', res.pages === 1 ? '1 página' : `${res.pages} páginas`, 14);
    pagesEl.style.color = 'var(--success-text)';

    const longEl = document.getElementById('org-long-notice');
    if (res.pages >= 100) {
      longEl.innerHTML = `${icon('info', 14)} Documento largo (${res.pages} páginas). Usa el tamaño «Chicas» para ver más miniaturas a la vez y arrastra hacia los bordes para desplazarte.`;
      longEl.hidden = false;
    }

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
    const total = grid.count(), selected = grid.selectedCount(), saving = pagesToSave().length;
    const hasFile = Boolean(file);

    // Habilita solo los botones que aplican al estado actual
    document.getElementById('org-select-all').disabled   = total === 0 || selected === total;
    document.getElementById('org-select-none').disabled  = selected === 0;
    document.getElementById('org-rotate-sel').disabled   = selected === 0;
    document.getElementById('org-remove-sel').disabled   = selected === 0;
    document.getElementById('org-insert-blank').disabled = !hasFile;
    document.getElementById('org-insert-pdf').disabled   = !hasFile;
    document.getElementById('org-undo').disabled         = !grid.canUndo();
    document.getElementById('org-reverse').disabled      = total < 2;
    document.getElementById('org-reset').disabled        = !hasFile || !grid.canUndo();

    const hintEl = document.getElementById('org-mode-hint');
    if (mode === 'selected' && total > 0 && selected === 0) {
      hintEl.textContent = 'Selecciona al menos una página en la rejilla para extraerla.';
    } else {
      hintEl.textContent = MODE_HINTS[mode];
    }

    const totalTxt = total === 1 ? '1 página' : `${total} páginas`;
    const selTxt = selected === 1 ? '1 seleccionada' : `${selected} seleccionadas`;
    document.getElementById('org-status').textContent = total ? `${totalTxt} · ${selTxt}` : '';

    const runBtn = document.getElementById('run-org');
    if (!hasFile || !total) {
      runBtn.textContent = 'Guardar PDF';
    } else if (mode === 'selected') {
      runBtn.textContent = saving
        ? `Extraer ${saving} ${saving === 1 ? 'página' : 'páginas'}`
        : 'Extraer seleccionadas';
    } else {
      runBtn.textContent = `Guardar PDF (${saving} ${saving === 1 ? 'página' : 'páginas'})`;
    }
    runBtn.disabled = !(hasFile && saving && state.outputDir && !state.isProcessing);
  }
  updateRun();

  // ── Ejecución ────────────────────────────────────────────────────────────────
  document.getElementById('run-org').addEventListener('click', async () => {
    const pages = pagesToSave();
    if (!pages.length) return;
    setProcessing(true);
    const btn = document.getElementById('run-org');
    btn.disabled = true; btn.textContent = mode === 'selected' ? 'Extrayendo...' : 'Guardando...';

    const res = await window.api.organizePdf({
      file, sources, pages, outputDir: state.outputDir, suffix: mode === 'selected' ? 'extracto' : 'organizado',
    });
    window.api.playBeep();

    const countLabel = res.pages === 1 ? '1 página' : `${res.pages} páginas`;
    document.getElementById('org-result').innerHTML = res.ok
      ? resultBox('success', `PDF guardado con ${countLabel}`, [`${icon('file',14)} ${basename(res.out)}`], true)
      : resultBox('error', 'No se pudo guardar el PDF', [escapeHtml(res.error)]);
    if (res.ok) notify.success('PDF guardado correctamente.'); else notify.error(res.error);

    setProcessing(false);
    updateRun();
  });
}
