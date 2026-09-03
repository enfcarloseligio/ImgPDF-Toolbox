// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/img-to-pdf.js
// Descripción: Módulo «Imágenes → PDF»: convierte imágenes PNG/JPG en documentos PDF con
//              calidad configurable. El resultado puede ser un PDF por imagen, un único PDF
//              con todas o un PDF por cada N imágenes consecutivas (rangos).
// ═════════════════════════════════════════════════════════════════════════════

async function renderImgToPdf(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  // «single» (booleano) es el formato de configuración anterior: se traduce a «mode»
  const cfg = await loadModuleConfig('img-to-pdf', { quality: 100, mode: null, single: false, rangeSize: 2 });
  let files = [], quality = snapQuality(cfg.quality), rangeSize = cfg.rangeSize;
  let mode = cfg.mode || (cfg.single ? 'all' : 'each');   // each | all | range
  const grouped = () => mode !== 'each';                  // El orden de la lista importa
  let lastOutputs = [];   // PDFs generados en la última ejecución (para continuar en PDF → IMG)

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('image-file',22)} Imágenes → PDF</div>
    <p class="module-desc">Convierte imágenes en PDF: uno por imagen, todas en un solo documento o agrupadas de N en N, en el orden de la lista.</p>
    <div class="option-group">
      <label>Calidad</label>
      <div class="option-row" id="q-row"></div>
    </div>
    <div class="option-group">
      <label>Resultado</label>
      <div class="option-row" id="mode-row"></div>
      <p class="option-hint" id="mode-hint"></p>
    </div>
    <div class="option-group" id="range-group">
      <label>Imágenes por PDF</label>
      <div class="field-row"><span class="field"><input type="number" class="num-input" id="range-size" min="1" step="1"> imágenes</span></div>
      <p class="option-hint" id="range-hint"></p>
    </div>
    ${fileZoneHtml({ zone: 'zone-i2p', pick: 'pick-imgs', clear: 'clear-i2p', badge: 'i2p-badge', list: 'img-list', kind: 'image', multiple: true })}
    ${outputDirRow('i2p')}
    <div class="btn-row">
      <button class="btn-primary" id="run-i2p" disabled style="width:auto">Convertir a PDF</button>
      <button class="btn-danger"  id="cancel-i2p" style="display:none;width:auto">Cancelar</button>
      <button class="btn-secondary" id="goto-p2i" style="width:auto">${iconLabel('arrow-right', 'Ir a PDF → Imágenes')}</button>
    </div>
    <div class="progress-panel" id="i2p-progress"></div>
    <div id="i2p-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  // Niveles estándar; aquí el 100 % inserta la imagen sin recomprimir (píxeles exactos)
  const i2pQualityOptions = qualityOptions().map(o => o.value === 100
    ? { ...o, hint: '100% — Sin recomprimir: conserva los píxeles exactos de la imagen (el PDF puede pesar más).' }
    : { ...o, hint: `${o.hint} Se aplica compresión JPEG.` });
  profilePicker(document.getElementById('q-row'), i2pQualityOptions, quality, v => { quality = v; },
    v => saveModuleConfig('img-to-pdf', { quality: v }));

  // Un PDF por imagen, todas unidas en uno o un PDF por cada N imágenes (en el orden de la lista)
  const size = () => Math.max(1, parseInt(rangeSize, 10) || 1);
  const modeHint = () => {
    document.getElementById('mode-hint').textContent = {
      each:  'Cada imagen genera su propio PDF.',
      all:   'Todas las imágenes se unen en un único PDF, una por página y en el orden de la lista. Puedes reordenarlas arrastrándolas.',
      range: 'Se crea un PDF por cada grupo de imágenes consecutivas, en el orden de la lista. Puedes reordenarlas arrastrándolas.',
    }[mode];
    document.getElementById('range-group').style.display = mode === 'range' ? '' : 'none';
    rangeHint();
  };
  // Con el número de imágenes cargadas se explica cuántos PDF saldrán y cómo se llamarán
  const rangeHint = () => {
    const n = files.length, k = size();
    const pdfs = Math.ceil(n / k);
    document.getElementById('range-hint').textContent = n
      ? `${n} imagen(es) → ${pdfs} PDF(s) de ${k} página(s)${n % k ? ` (el último con ${n % k})` : ''}. Cada PDF lleva el nombre de su primera imagen.`
      : 'Cada PDF lleva el nombre de su primera imagen: si una hoja sale con un número inesperado, alguna imagen quedó fuera de orden.';
  };
  optButtons(document.getElementById('mode-row'), [
    { label: 'Un PDF por imagen',     value: 'each'  },
    { label: 'Unir en un solo PDF',   value: 'all'   },
    { label: 'Por rangos',            value: 'range' },
  ], mode, v => { mode = v; modeHint(); renderList(); },
  v => saveModuleConfig('img-to-pdf', { mode: v }));

  document.getElementById('range-size').value = size();
  document.getElementById('range-size').addEventListener('input', e => {
    rangeSize = e.target.value;
    rangeHint();
    if (parseInt(rangeSize, 10) > 0) saveModuleConfig('img-to-pdf', { rangeSize: size() });
  });
  modeHint();

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onReorder = newFiles => { files = newFiles; renderList(); updateRun(); };
  const renderList = () => {
    rangeHint();
    if (grouped()) renderOrderedFileList('img-list', files, onReorder, { showDrag: true, showArrows: true });
    else renderFileList('img-list', files, onRemove);
  };
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'i2p-path');
    const dups = picked.filter(f =>  files.includes(f));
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
    updateRun();
  });

  document.getElementById('i2p-pick').addEventListener('click', () => pickOutputDir('i2p-path').then(updateRun));
  bindDragDrop('zone-i2p', FILE_KINDS['image'].extensions, addFiles);

  // ── Atajo a PDF → Imágenes: lleva los PDFs recién generados, si los hay ──────
  document.getElementById('goto-p2i').addEventListener('click', () => {
    goToModule('pdf-tools', 'pdf-to-img', { files: lastOutputs });
  });

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function updateRun() {
    document.getElementById('run-i2p').disabled = !(files.length && state.outputDir && !state.isProcessing);
    document.getElementById('clear-i2p').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('i2p-badge').textContent   = fileCountText(files.length, 'image');
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-i2p').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  document.getElementById('run-i2p').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-i2p'), cancel = document.getElementById('cancel-i2p');
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    document.getElementById('i2p-result').innerHTML = '';

    const res = await runWithProgress('img-to-pdf', 'i2p-progress', () => window.api.convertImgToPdf({ files, quality, mode, rangeSize: size(), outputDir: state.outputDir }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    lastOutputs = ok.map(r => r.out);
    const merged = ok.reduce((n, r) => n + (r.merged || 0), 0);
    const title = {
      each:  `${ok.length} archivo(s) convertido(s)`,
      all:   `${merged} imagen(es) unidas en un PDF`,
      range: `${merged} imagen(es) repartidas en ${ok.length} PDF(s)`,
    }[mode];
    document.getElementById('i2p-result').innerHTML =
      (ok.length  ? resultBox('success', title,
          ok.map(r => `${icon('file',14)} ${basename(r.out)}${r.merged > 1 ? ` — ${r.merged} páginas` : ''}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => basename(r.file))) : '');

    if (ok.length)  notify.success(title + '.');
    if (err.length) notify.error(`${err.length} archivo(s) no pudieron convertirse.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Convertir a PDF';
    cancel.style.display = 'none';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);
}
