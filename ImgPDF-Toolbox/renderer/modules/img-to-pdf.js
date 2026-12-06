// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/img-to-pdf.js
// Descripción: Módulo «Imágenes → PDF»: convierte imágenes PNG/JPG en documentos PDF
//              con calidad configurable, vista previa de nombres de salida, ordenación
//              cuando aplica y paso directo a PDF → Imágenes.
// ═════════════════════════════════════════════════════════════════════════════

async function renderImgToPdf(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  // «single» (booleano) es el formato de configuración anterior: se traduce a «mode»
  const cfg = await loadModuleConfig('img-to-pdf', { quality: 100, mode: null, single: false, rangeSize: 2 });
  let files = [], quality = snapQuality(cfg.quality), rangeSize = Math.max(1, parseInt(cfg.rangeSize, 10) || 2);
  let mode = ['each', 'all', 'range'].includes(cfg.mode) ? cfg.mode : (cfg.single ? 'all' : 'each');
  const grouped = () => mode !== 'each';
  let lastOutputs = [];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('image-file', 22)} Imágenes → PDF</div>
    <p class="module-desc">Convierte imágenes en PDF: uno por imagen, todas en un solo documento o por grupos de N, en el orden de la lista. Cada página conserva el tamaño y orientación de su imagen.</p>

    <div class="i2p-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-i2p', pick: 'pick-imgs', clear: 'clear-i2p', badge: 'i2p-badge', list: 'img-list', kind: 'image', multiple: true })}
      <p class="option-hint i2p-order-hint" id="i2p-order-hint" hidden>El orden de la lista define el orden de las páginas. Arrastra las imágenes o usa las flechas para acomodarlas.</p>
    </div>

    ${outputDirRow('i2p')}

    <div class="option-group">
      <label>Calidad</label>
      <div class="option-row" id="q-row"></div>
    </div>

    <div class="option-group">
      <label>Resultado</label>
      <div class="option-row" id="mode-row"></div>
      <p class="option-hint" id="mode-hint" aria-live="polite"></p>
    </div>

    <div class="option-group" id="range-group">
      <label for="range-size">Imágenes por PDF</label>
      <div class="field-row i2p-range-row">
        <span class="field"><input type="number" class="num-input" id="range-size" min="1" step="1"> imágenes</span>
        <div class="i2p-presets" id="i2p-presets" role="group" aria-label="Tamaños frecuentes de grupo">
          ${[2, 3, 4, 5, 10].map(n => `<button type="button" class="i2p-preset-btn" data-size="${n}">${n}</button>`).join('')}
        </div>
      </div>
    </div>

    <div class="summary-box i2p-summary" id="i2p-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-i2p" type="button" disabled style="width:auto">Convertir a PDF</button>
      <button class="btn-danger"  id="cancel-i2p" type="button" style="display:none;width:auto">Cancelar</button>
      <button class="btn-secondary" id="goto-p2i" type="button" style="width:auto">${iconLabel('arrow-right', 'Ir a PDF → Imágenes')}</button>
      <span class="action-hint" id="i2p-action-hint" aria-live="polite"></span>
    </div>

    <div class="progress-panel" id="i2p-progress" role="status" aria-live="polite"></div>
    <div id="i2p-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  // Niveles estándar; 100 % inserta la imagen sin recomprimir (píxeles exactos)
  const i2pQualityOptions = qualityOptions().map(o => o.value === 100
    ? { ...o, hint: '100% — Recomendado. Sin recomprimir: conserva los píxeles exactos de cada imagen (ideal para documentos firmados).' }
    : { ...o, hint: `${o.hint} Se aplica compresión JPEG.` });
  profilePicker(document.getElementById('q-row'), i2pQualityOptions, quality, v => { quality = v; },
    v => saveModuleConfig('img-to-pdf', { quality: v }));

  const size = () => Math.max(1, parseInt(rangeSize, 10) || 1);
  const stripExt = name => name.replace(/\.[^.]+$/, '');

  function buildPreviewItems(names) {
    const items = [];
    if (mode === 'each') {
      names.forEach(n => items.push({ name: `${stripExt(n)}.pdf`, desc: '1 pág.' }));
    } else if (mode === 'all') {
      if (names.length) {
        items.push({
          name: `${stripExt(names[0])}-combinado.pdf`,
          desc: `${names.length} ${names.length === 1 ? 'pág.' : 'págs.'}`,
        });
      }
    } else {
      const k = size();
      for (let i = 0; i < names.length; i += k) {
        const end = Math.min(i + k, names.length);
        const desc = i + 1 === end ? `pág. ${i + 1}` : `págs. ${i + 1}–${end}`;
        items.push({ name: `${stripExt(names[i])}.pdf`, desc });
      }
    }
    return items;
  }

  function renderPreviewChips(items) {
    if (!items.length) return '';
    const chip = it =>
      `<span class="i2p-chip" title="${escapeAttr(it.name)}">${icon('file', 12)} <span>${escapeHtml(it.name)}</span> <small>(${escapeHtml(it.desc)})</small></span>`;
    if (items.length <= 4) {
      return `<div class="i2p-chips">${items.map(chip).join('')}</div>`;
    }
    return `<div class="i2p-chips">
      ${chip(items[0])}
      ${chip(items[1])}
      ${chip(items[2])}
      <span class="i2p-chip-more">… +${items.length - 4} más …</span>
      ${chip(items[items.length - 1])}
    </div>`;
  }

  function syncPresets() {
    const cur = size();
    document.querySelectorAll('#i2p-presets .i2p-preset-btn').forEach(btn => {
      const active = parseInt(btn.dataset.size, 10) === cur;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function updateSummary() {
    const box = document.getElementById('i2p-summary');
    const orderHint = document.getElementById('i2p-order-hint');
    if (orderHint) orderHint.hidden = !(grouped() && files.length > 1);
    if (!box) return;

    const k = size();
    if (!files.length) {
      const sampleNames = ['imagen-01.png', 'imagen-02.png', 'imagen-03.png', 'imagen-04.png', 'imagen-05.png'];
      const preview = buildPreviewItems(sampleNames);
      const lead = {
        each:  'Ejemplo con 5 imágenes: se creará <strong>1 PDF por cada imagen</strong>.',
        all:   'Ejemplo con 5 imágenes: todas se unirán en <strong>1 solo PDF</strong> de 5 páginas.',
        range: `Ejemplo con 5 imágenes en grupos de ${k}: saldrán <strong>${preview.length} ${preview.length === 1 ? 'PDF' : 'PDFs'}</strong> (cada uno toma el nombre de su primera imagen).`,
      }[mode];
      box.innerHTML = `<div>${lead}</div>${renderPreviewChips(preview)}`;
      return;
    }

    const names = files.map(basename);
    const preview = buildPreviewItems(names);
    const n = files.length;
    const imgWord = n === 1 ? 'imagen' : 'imágenes';
    const pdfWord = preview.length === 1 ? 'PDF' : 'PDFs';
    const lead = {
      each:  `Saldrán <strong>${n} ${pdfWord}</strong> (uno por cada imagen).`,
      all:   `Saldrá <strong>1 PDF</strong> con <strong>${n} ${n === 1 ? 'página' : 'páginas'}</strong> en el orden de la lista.`,
      range: `${n} ${imgWord} → <strong>${preview.length} ${pdfWord}</strong> de hasta ${k} ${k === 1 ? 'página' : 'páginas'}${n % k ? ` (el último con ${n % k})` : ''}. Cada PDF lleva el nombre de su primera imagen.`,
    }[mode];
    box.innerHTML = `<div>${lead}</div>${renderPreviewChips(preview)}`;
  }

  const modeHint = () => {
    document.getElementById('mode-hint').textContent = {
      each:  'Cada imagen genera su propio PDF con el mismo nombre.',
      all:   'Todas las imágenes se unen en un único PDF, una por página y en el orden de la lista.',
      range: 'Crea un PDF por cada grupo de N imágenes consecutivas; cada archivo lleva el nombre de su primera imagen.',
    }[mode];
    document.getElementById('range-group').style.display = mode === 'range' ? '' : 'none';
    syncPresets();
    updateSummary();
  };

  optButtons(document.getElementById('mode-row'), [
    { label: 'Un PDF por imagen',    value: 'each'  },
    { label: 'Todas en un solo PDF', value: 'all'   },
    { label: 'Grupos de N imágenes', value: 'range' },
  ], mode, v => {
    mode = v;
    modeHint();
    renderList();
    updateRun();
  }, v => saveModuleConfig('img-to-pdf', { mode: v }));

  const rangeInput = document.getElementById('range-size');
  rangeInput.value = size();
  rangeInput.addEventListener('input', e => {
    rangeSize = e.target.value;
    syncPresets();
    updateSummary();
    updateRun();
    if (parseInt(rangeSize, 10) > 0) saveModuleConfig('img-to-pdf', { rangeSize: size() });
  });

  document.querySelectorAll('#i2p-presets .i2p-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      rangeSize = parseInt(btn.dataset.size, 10);
      rangeInput.value = rangeSize;
      syncPresets();
      updateSummary();
      updateRun();
      saveModuleConfig('img-to-pdf', { rangeSize });
    });
  });

  modeHint();

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onReorder = newFiles => { files = newFiles; renderList(); updateRun(); };
  const renderList = () => {
    if (grouped()) renderOrderedFileList('img-list', files, onReorder, { showDrag: true, showArrows: true });
    else renderFileList('img-list', files, onRemove);
    updateSummary();
  };
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'i2p-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    renderList();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-imgs').addEventListener('click', async () => {
    const picked = await pickFiles('image');
    addFiles(picked);
  });

  document.getElementById('clear-i2p').addEventListener('click', () => {
    files = [];
    renderList();
    document.getElementById('i2p-result').innerHTML = '';
    createProgressPanel('i2p-progress').hide();
    updateRun();
  });

  document.getElementById('i2p-pick').addEventListener('click', () => pickOutputDir('i2p-path').then(updateRun));
  bindDragDrop('zone-i2p', FILE_KINDS['image'].extensions, addFiles);

  // ── Atajo a PDF → Imágenes: lleva los PDF recién generados, si los hay ───────
  document.getElementById('goto-p2i').addEventListener('click', () => {
    goToModule('pdf-tools', 'pdf-to-img', { files: lastOutputs });
  });

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    const n = files.length;
    if (!n) return 'Convertir a PDF';
    if (mode === 'each') return n === 1 ? 'Crear 1 PDF' : `Crear ${n} PDFs`;
    if (mode === 'all')  return `Crear 1 PDF (${n} ${n === 1 ? 'página' : 'páginas'})`;
    const pdfs = Math.ceil(n / size());
    return pdfs === 1 ? 'Crear 1 PDF' : `Crear ${pdfs} PDFs`;
  }

  function updateRun() {
    const btn  = document.getElementById('run-i2p');
    const hint = document.getElementById('i2p-action-hint');
    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-i2p').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('i2p-badge').textContent   = fileCountText(files.length, 'image');
    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos una imagen para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
  }
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-i2p').addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Cancelando...';
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  document.getElementById('run-i2p').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-i2p'), cancel = document.getElementById('cancel-i2p');
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    document.getElementById('i2p-result').innerHTML = '';

    const res = await runWithProgress('img-to-pdf', 'i2p-progress', () => window.api.convertImgToPdf({ files, quality, mode, rangeSize: size(), outputDir: state.outputDir }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    lastOutputs = ok.map(r => r.out);
    const merged = ok.reduce((n, r) => n + (r.merged || 0), 0);
    const title = {
      each:  `${ok.length} ${ok.length === 1 ? 'archivo convertido' : 'archivos convertidos'}`,
      all:   `${merged} ${merged === 1 ? 'imagen unida' : 'imágenes unidas'} en un PDF`,
      range: `${merged} ${merged === 1 ? 'imagen repartida' : 'imágenes repartidas'} en ${ok.length} ${ok.length === 1 ? 'PDF' : 'PDFs'}`,
    }[mode];
    const nextHtml = lastOutputs.length
      ? `<div class="i2p-next">
          <span>Siguiente paso:</span>
          <button class="btn-secondary btn-sm" type="button" id="i2p-next-p2i">${iconLabel('arrow-right', `Abrir ${lastOutputs.length} ${lastOutputs.length === 1 ? 'PDF' : 'PDFs'} en PDF → Imágenes`, 14)}</button>
        </div>`
      : '';
    document.getElementById('i2p-result').innerHTML =
      (ok.length  ? resultBox('success', title,
          ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}${r.merged > 1 ? ` — ${r.merged} páginas` : ''}`), true) : '') +
      nextHtml +
      (err.length ? resultBox('error',   `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => escapeHtml(basename(r.file)))) : '');

    document.getElementById('i2p-next-p2i')?.addEventListener('click', () => {
      goToModule('pdf-tools', 'pdf-to-img', { files: lastOutputs });
    });

    if (ok.length)  notify.success(title + '.');
    if (err.length) notify.error(`${err.length} archivo(s) no pudieron convertirse.`);

    setProcessing(false);
    btn.disabled = false;
    cancel.style.display = 'none';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);
}
