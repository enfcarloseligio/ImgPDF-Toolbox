// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/collage.js
// Descripción: Módulo «Collage»: junta varias imágenes en una sola, en una rejilla con el
//              orden de la lista. Cada imagen se ajusta a su celda completa o la rellena
//              recortando al centro; como hoja de contactos, lleva el nombre de cada archivo
//              debajo. Formatos rápidos por uso, lista reordenable con ratón y teclado,
//              opciones secundarias plegadas y vista previa compartida.
// ═════════════════════════════════════════════════════════════════════════════

async function renderCollage(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { labels: false, cols: 0, fit: 'contain', cell: 500, gap: 10, background: '#FFFFFF', format: 'png' };
  const cfg = await loadModuleConfig('collage', DEFAULTS);
  let labels     = !!cfg.labels;
  let cols       = [0, 1, 2, 3, 4, 5, 6].includes(cfg.cols) ? cfg.cols : 0;
  let fit        = cfg.fit === 'cover' ? 'cover' : 'contain';
  let cell       = [300, 500, 800].includes(cfg.cell) ? cfg.cell : 500;
  let gap        = [0, 10, 20].includes(cfg.gap) ? cfg.gap : 10;
  let background = typeof cfg.background === 'string' ? cfg.background : '#FFFFFF';
  let format     = cfg.format === 'jpg' ? 'jpg' : 'png';
  let files      = [];
  let lastInfo   = null;
  const save = patch => saveModuleConfig('collage', patch);

  const PRESETS = [
    { id: 'auto',    label: 'Rejilla automática (recomendado)', values: { labels: false, cols: 0, fit: 'contain', cell: 500, gap: 10, background: '#FFFFFF', format: 'png' } },
    { id: 'square',  label: 'Publicación cuadrada (2×2)',       values: { labels: false, cols: 2, fit: 'cover',   cell: 500, gap: 10, background: '#FFFFFF', format: 'jpg' } },
    { id: 'story',   label: 'Historia vertical (1 col)',        values: { labels: false, cols: 1, fit: 'cover',   cell: 500, gap: 10, background: '#000000', format: 'jpg' } },
    { id: 'contact', label: 'Hoja de contactos (imprimir)',     values: { labels: true,  cols: 4, fit: 'contain', cell: 300, gap: 10, background: '#FFFFFF', format: 'png' } },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('collage', 22)} Collage y hoja de contactos</div>
    <p class="module-desc">Junta varias imágenes en una sola, en el orden de la lista (reordénalas arrastrando, con las flechas o con Ctrl+←/→). Como hoja de contactos, cada imagen lleva su nombre debajo.</p>
    ${batchFilesHtml('col')}

    <div class="option-group wide">
      <div class="col-header-row">
        <label>Formatos rápidos por uso</label>
        <button type="button" class="btn-ghost btn-sm" id="col-reset">${icon('rotate', 14)} Restablecer</button>
      </div>
      <div class="option-row" id="col-presets" role="group" aria-label="Formatos rápidos por uso"></div>
    </div>

    <div class="option-group">
      <label>Estilo</label>
      <div class="option-row" id="col-style"></div>
    </div>

    <div class="option-group">
      <label>Columnas</label>
      <div class="option-row" id="col-cols"></div>
    </div>

    <div class="option-group wide">
      <label>Ajuste en cada celda</label>
      <div class="option-row" id="col-fit"></div>
      <p class="option-hint" id="col-fit-hint"></p>
    </div>

    <div class="option-group wide">
      <details class="col-more" id="col-more">
        <summary class="col-more-summary">
          <span>Tamaño, separación, fondo y formato</span>
          <span class="col-more-value" id="col-more-value"></span>
        </summary>
        <div class="col-more-body">
          <div>
            <label>Tamaño de celda</label>
            <div class="option-row" id="col-cell"></div>
          </div>
          <div>
            <label>Separación</label>
            <div class="option-row" id="col-gap"></div>
          </div>
          <div>
            <label>Fondo</label>
            <div class="option-row" id="col-bg"></div>
          </div>
          <div>
            <label>Formato</label>
            <div class="option-row" id="col-format"></div>
            <p class="option-hint">PNG conserva la transparencia y no pierde calidad; JPG pesa menos para compartir.</p>
            <div class="col-warn" id="col-jpg-warn" role="status" hidden>
              ${icon('alert', 16)}
              <span>JPG no admite transparencia: el fondo transparente se guardará en blanco.</span>
            </div>
          </div>
        </div>
      </details>
    </div>

    <div class="option-group wide">
      <p class="option-hint col-summary" id="col-summary" aria-live="polite"></p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="col-preview"></div>
    </div>

    ${batchActionsHtml('col', 'Crear collage')}
  </div>`;
  organizeModule(ws);

  const $ = id => document.getElementById(id);

  // ── Ayudantes de texto y estado ──────────────────────────────────────────────
  const FIT_HINTS = {
    contain: 'Imágenes de distintas proporciones se ven completas sin recortarse; puede quedar espacio del fondo a los lados.',
    cover:   'Cada imagen llena toda su celda de borde a borde; si tiene otra proporción, se recorta al centro lo que sobra.',
  };
  const BG_NAMES = { '#FFFFFF': 'Blanco', '#E2E8F0': 'Gris claro', '#000000': 'Negro', none: 'Transparente' };

  const currentRunLabel = () => {
    if (files.length < 2) return labels ? 'Crear hoja de contactos' : 'Crear collage';
    return labels
      ? `Crear hoja de contactos (${files.length} imágenes)`
      : `Crear collage con ${files.length} imágenes`;
  };

  const paintFit = () => { $('col-fit-hint').textContent = FIT_HINTS[fit]; };

  const paintMoreSummary = () => {
    const gapText = gap === 0 ? 'Sin separación' : `Separación ${gap} px`;
    const bgText = BG_NAMES[background] || background;
    $('col-more-value').textContent = `${cell} px · ${gapText} · Fondo ${bgText.toLowerCase()} · ${format.toUpperCase()}`;
    $('col-jpg-warn').hidden = !(format === 'jpg' && background === 'none');
  };

  const paintSummary = () => {
    const el = $('col-summary');
    if (files.length < 2) {
      el.textContent = 'Agrega al menos 2 imágenes para armar el collage.';
      return;
    }
    const base = basename(files[0]).replace(/\.[^.]+$/, '');
    const outName = `${base}-collage.${format}`;
    const effCols = cols || Math.max(1, Math.ceil(Math.sqrt(files.length)));
    const effRows = Math.ceil(files.length / effCols);
    const estW = lastInfo ? lastInfo.realWidth : effCols * (cell + 2 * gap);
    const estH = lastInfo ? lastInfo.realHeight : effRows * (cell + 2 * gap);
    el.innerHTML = `${files.length} imágenes en ${effCols} columna(s) × ${effRows} fila(s) · Tamaño estimado: ${estW} × ${estH} px${labels ? ' + nombres' : ''} · Salida: <code>${escapeHtml(outName)}</code>`;
  };

  const paintPresets = () => {
    const box = $('col-presets');
    box.innerHTML = '';
    PRESETS.forEach(p => {
      const v = p.values;
      const active = labels === v.labels && cols === v.cols && fit === v.fit &&
        cell === v.cell && gap === v.gap && background === v.background && format === v.format;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn' + (active ? ' active' : '');
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = p.label;
      btn.addEventListener('click', () => applyValues(v));
      box.appendChild(btn);
    });
  };

  // ── Controles de configuración ───────────────────────────────────────────────
  function paintControls() {
    optButtons($('col-style'), [
      { icon: 'collage', label: 'Collage (recomendado)', value: false },
      { icon: 'file',    label: 'Hoja de contactos',     value: true },
    ], labels, v => { labels = v; onOptionChanged(); }, v => save({ labels: v }));

    optButtons($('col-cols'), [
      { label: 'Automático (recomendado)', value: 0 },
      ...[1, 2, 3, 4, 5, 6].map(n => ({ label: String(n), value: n })),
    ], cols, v => { cols = v; onOptionChanged(); }, v => save({ cols: v }));

    optButtons($('col-fit'), [
      { label: 'Completa (recomendado)', value: 'contain' },
      { label: 'Rellenar la celda',      value: 'cover' },
    ], fit, v => { fit = v; onOptionChanged(); }, v => save({ fit: v }));

    optButtons($('col-cell'), [
      { label: '300 px', value: 300 },
      { label: '500 px (recomendado)', value: 500 },
      { label: '800 px', value: 800 },
    ], cell, v => { cell = v; onOptionChanged(); }, v => save({ cell: v }));

    optButtons($('col-gap'), [
      { label: 'Sin separación', value: 0 },
      { label: '10 px (recomendado)', value: 10 },
      { label: '20 px', value: 20 },
    ], gap, v => { gap = v; onOptionChanged(); }, v => save({ gap: v }));

    optButtons($('col-bg'), [
      { label: 'Blanco (recomendado)', value: '#FFFFFF' },
      { label: 'Gris claro',           value: '#E2E8F0' },
      { label: 'Negro',                value: '#000000' },
      { label: 'Transparente',         value: 'none' },
    ], background, v => { background = v; onOptionChanged(); }, v => save({ background: v }));

    optButtons($('col-format'), [
      { label: 'PNG (recomendado)', value: 'png' },
      { label: 'JPG',               value: 'jpg' },
    ], format, v => { format = v; onOptionChanged(); }, v => save({ format: v }));

    paintFit();
    paintMoreSummary();
    paintPresets();
    paintSummary();
  }

  function applyValues(v) {
    labels     = v.labels;
    cols       = v.cols;
    fit        = v.fit;
    cell       = v.cell;
    gap        = v.gap;
    background = v.background;
    format     = v.format;
    save({ ...v });
    lastInfo = null;
    paintControls();
    sync();
    preview.refresh();
  }

  function onOptionChanged() {
    lastInfo = null;
    paintFit();
    paintMoreSummary();
    paintPresets();
    paintSummary();
    sync();
  }

  $('col-reset').addEventListener('click', () => applyValues(DEFAULTS));

  // ── Lista ordenable de archivos (ratón y teclado) ────────────────────────────
  function sync() {
    const canConfig = files.length >= 2;
    const runBtn = $('run-col');
    runBtn.disabled = !(canConfig && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) runBtn.textContent = currentRunLabel();
    $('clear-col').style.display = files.length ? 'inline-block' : 'none';
    $('col-badge').textContent   = fileCountText(files.length, 'imageAny');
    const hintEl = $('col-hint');
    if (hintEl) {
      if (state.isProcessing) hintEl.textContent = '';
      else if (files.length < 2) hintEl.textContent = 'Agrega al menos 2 imágenes para continuar.';
      else if (!state.outputDir) hintEl.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hintEl.textContent = '';
    }
    paintSummary();
  }

  function drawList(focusIndex = -1) {
    renderOrderedFileList('col-list', files, updated => {
      files = updated;
      lastInfo = null;
      drawList();
      sync();
      preview.refresh();
    });
    const list = $('col-list');
    list.querySelectorAll('.igal-card').forEach((card, i) => {
      card.tabIndex = 0;
      card.setAttribute('aria-label', `Imagen ${i + 1} de ${files.length}: ${basename(files[i])}. Usa Ctrl+Flecha izquierda o derecha para reordenar.`);
      card.addEventListener('keydown', e => {
        if (!e.ctrlKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        const delta = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
        const to = i + delta;
        if (to < 0 || to >= files.length) return;
        e.preventDefault();
        e.stopPropagation();
        const [item] = files.splice(i, 1);
        files.splice(to, 0, item);
        lastInfo = null;
        drawList(to);
        sync();
        preview.refresh();
      });
    });
    if (focusIndex >= 0) {
      const target = list.querySelectorAll('.igal-card')[focusIndex];
      if (target) target.focus();
    }
  }

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'col-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    lastInfo = null;
    drawList();
    sync();
    preview.refresh();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  $('pick-col').addEventListener('click', async () => addFiles(await pickFiles('imageAny')));
  $('clear-col').addEventListener('click', () => {
    files = [];
    lastInfo = null;
    drawList();
    $('col-result').innerHTML = '';
    sync();
    preview.refresh();
  });
  $('col-pick').addEventListener('click', () => pickOutputDir('col-path').then(sync));
  bindDragDrop('zone-col', FILE_KINDS.imageAny.extensions, addFiles);

  $('cancel-col').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  const params = () => ({ labels, cols, fit, cell, gap, background });

  $('run-col').addEventListener('click', async () => {
    const btn = $('run-col'), cancel = $('cancel-col');
    setProcessing(true);
    btn.disabled = true;
    btn.textContent = 'Creando...';
    cancel.style.display = 'inline-block';
    $('col-result').innerHTML = '';

    const res = await runWithProgress('collage', 'col-progress', () =>
      window.api.makeCollage({ files, ...params(), format, outputDir: state.outputDir }));
    window.api.playBeep();

    $('col-result').innerHTML = batchResultsHtml(res, 'creado(s)', 'collage(s)');
    const ok = res.filter(r => r.ok && !r.skipped).length, err = res.filter(r => !r.ok).length;
    if (ok)  notify.success(`${ok} collage(s) creado(s).`);
    if (err) notify.error(`${err} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    sync();
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview($('col-preview'), {
    tool: 'collage',
    minFiles: 2,
    getFiles: () => files,
    getParams: params,
    describe: res => {
      lastInfo = res.info;
      paintSummary();
      return `${res.info.cols} columna(s) × ${res.info.rows} fila(s). El collage final medirá unos ${res.info.realWidth} × ${res.info.realHeight} px${labels ? ', más el espacio de los nombres' : ''}.`;
    },
  });
  refreshOnChange(ws, preview);

  paintControls();
  sync();
  if (ctx.files?.length) await addFiles(ctx.files);
}
