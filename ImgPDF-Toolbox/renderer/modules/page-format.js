// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/page-format.js
// Descripción: Módulo «Márgenes y tamaño»: recorta los márgenes en blanco de cada página,
//              cambia las páginas a un tamaño estándar (A4, Carta…) escalando el contenido, o
//              agrega un margen blanco alrededor. Las páginas se ajustan sin reprocesar: los
//              enlaces y los campos de formulario se conservan. Vista previa página por página.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPageFormat() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('page-format', { action: 'crop', padding: 5, size: 'letter', margin: 10 });
  let action  = ['crop', 'resize', 'margins'].includes(cfg.action) ? cfg.action : 'crop';
  let padding = [0, 3, 5, 10].includes(cfg.padding) ? cfg.padding : 5;
  let size    = ['a4', 'letter', 'legal', 'a3', 'a5'].includes(cfg.size) ? cfg.size : 'letter';
  let margin  = [5, 10, 15, 20, 25].includes(cfg.margin) ? cfg.margin : 10;
  const save = patch => saveModuleConfig('page-format', patch);
  const pdfInfoCache = new Map();

  const SIZE_NAMES = {
    letter: 'Carta (216 × 279 mm)',
    a4:     'A4 (210 × 297 mm)',
    legal:  'Oficio (216 × 356 mm)',
    a3:     'A3 (297 × 420 mm)',
    a5:     'A5 (148 × 210 mm)',
  };
  const SUFFIXES = { crop: '-recortado.pdf', resize: '-tamano.pdf', margins: '-margenes.pdf' };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('page-size', 22)} Márgenes y tamaño</div>
    <p class="module-desc">Quita el blanco sobrante alrededor de las páginas, pásalas a un tamaño estándar (Carta, A4…) o agrégales margen para encuadernar. El contenido no pierde calidad; el archivo original no se modifica.</p>

    <div class="pf-files-wrap">
      ${batchFilesHtml('pfmt', 'pdf')}
      <div class="pf-warn" id="pf-warn" role="alert" hidden></div>
    </div>

    <div class="option-group wide">
      <label>Qué hacer</label>
      <div class="option-row" id="pfmt-action"></div>
      <p class="option-hint" id="pfmt-hint"></p>
    </div>

    <div class="option-group wide" id="pfmt-padding-group">
      <label>Margen alrededor del contenido</label>
      <div class="option-row" id="pfmt-padding"></div>
    </div>

    <div class="option-group wide" id="pfmt-size-group">
      <label>Tamaño de página</label>
      <div class="option-row" id="pfmt-size"></div>
    </div>

    <div class="option-group wide" id="pfmt-margin-group">
      <label>Margen que se agrega</label>
      <div class="option-row" id="pfmt-margin"></div>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="pfmt-preview"></div>
    </div>

    <div class="summary-box pf-summary" id="pf-summary" aria-live="polite"></div>

    ${batchActionsHtml('pfmt', 'Aplicar')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    crop:    'Detecta el contenido de cada página y recorta el blanco que lo rodea. Lo recortado queda oculto, no borrado: para ocultar datos usa Testar.',
    resize:  'Cada página conserva su orientación; el contenido se escala para caber y queda centrado. Los enlaces y campos de formulario se ajustan con él.',
    margins: 'Agrega un borde blanco alrededor de cada página sin achicar el contenido (la página crece). Útil para engargolar o encuadernar.',
  };

  function actionVerb() {
    if (action === 'crop') return 'Recortar márgenes';
    if (action === 'resize') return `Cambiar a ${SIZE_NAMES[size].split(' ')[0]}`;
    return `Agregar ${margin} mm de margen`;
  }

  function runLabelText() {
    const files = batch ? batch.getFiles() : [];
    if (!files.length) return actionVerb();
    const okCount = files.filter(f => pdfInfoCache.get(f)?.ok).length || files.length;
    return `${actionVerb()} (${okCount} ${okCount === 1 ? 'PDF' : 'PDFs'})`;
  }

  function paintAction() {
    document.getElementById('pfmt-hint').textContent = HINTS[action];
    document.getElementById('pfmt-padding-group').style.display = action === 'crop'    ? '' : 'none';
    document.getElementById('pfmt-size-group').style.display    = action === 'resize'  ? '' : 'none';
    document.getElementById('pfmt-margin-group').style.display  = action === 'margins' ? '' : 'none';
    renderSummary();
    syncRunLabel();
  }

  optButtons(document.getElementById('pfmt-action'), [
    { icon: 'crop',             label: 'Recortar márgenes (recomendado)', value: 'crop' },
    { icon: 'resize',           label: 'Cambiar tamaño de hoja',          value: 'resize' },
    { icon: 'layout-container', label: 'Agregar margen',                  value: 'margins' },
  ], action, v => { action = v; paintAction(); }, v => save({ action: v }));

  optButtons(document.getElementById('pfmt-padding'), [
    { label: 'Sin margen',          value: 0 },
    { label: '3 mm',                value: 3 },
    { label: '5 mm (recomendado)',  value: 5 },
    { label: '10 mm',               value: 10 },
  ], padding, v => { padding = v; renderSummary(); }, v => save({ padding: v }));

  optButtons(document.getElementById('pfmt-size'), [
    { label: 'Carta (recomendado)', value: 'letter' },
    { label: 'A4',                  value: 'a4' },
    { label: 'Oficio',              value: 'legal' },
    { label: 'A3',                  value: 'a3' },
    { label: 'A5',                  value: 'a5' },
  ], size, v => { size = v; renderSummary(); syncRunLabel(); }, v => save({ size: v }));

  optButtons(document.getElementById('pfmt-margin'), [
    { label: '5 mm (estrecho)',       value: 5 },
    { label: '10 mm (recomendado)',   value: 10 },
    { label: '15 mm',                 value: 15 },
    { label: '20 mm (engargolado)',   value: 20 },
    { label: '25 mm (encuadernado)',  value: 25 },
  ], margin, v => { margin = v; renderSummary(); syncRunLabel(); }, v => save({ margin: v }));

  const params = () => ({ action, padding, size, margin });

  // ── Inspección de PDFs y resumen previo ──────────────────────────────────────
  function decorateList(files) {
    const list = document.getElementById('pfmt-list');
    const warn = document.getElementById('pf-warn');
    if (!list) return;
    const unreadable = [];
    const items = list.querySelectorAll('.file-item');
    items.forEach((item, i) => {
      const f = files[i];
      if (!f) return;
      item.querySelectorAll('.file-meta').forEach(el => el.remove());
      const info = pdfInfoCache.get(f);
      const span = document.createElement('span');
      if (!info) {
        span.className = 'file-meta';
        span.textContent = 'Leyendo…';
      } else if (!info.ok || !info.pages) {
        unreadable.push(f);
        span.className = 'file-meta file-meta-err';
        span.textContent = 'Protegido o dañado';
      } else {
        span.className = 'file-meta';
        span.textContent = `${info.pages === 1 ? '1 pág.' : `${info.pages} pág.`}${info.bytes ? ` · ${formatBytes(info.bytes)}` : ''}`;
      }
      const removeBtn = item.querySelector('.file-remove');
      if (removeBtn) item.insertBefore(span, removeBtn);
      else item.appendChild(span);
    });
    if (warn) {
      if (unreadable.length) {
        warn.hidden = false;
        warn.innerHTML = `
          <span>${icon('alert', 14)} ${unreadable.length === 1 ? 'Un PDF está protegido o dañado y no podrá procesarse.' : `${unreadable.length} PDFs están protegidos o dañados y no podrán procesarse.`}</span>
          <button type="button" class="btn-secondary btn-sm" id="pf-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('pf-goto-unlock')?.addEventListener('click', () =>
          goToModule('pdf-tools', 'unlock', { files: unreadable }));
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }
  }

  async function inspectPdfFiles(files) {
    decorateList(files);
    const pending = files.filter(f => !pdfInfoCache.has(f));
    if (!pending.length) {
      renderSummary();
      syncRunLabel();
      return;
    }
    await Promise.all(pending.map(async f => {
      try {
        const res = await window.api.getPdfInfo(f);
        pdfInfoCache.set(f, res && res.ok ? { ok: true, pages: res.pages || 0, bytes: res.bytes || 0 } : { ok: false, pages: 0, bytes: 0 });
      } catch (_) {
        pdfInfoCache.set(f, { ok: false, pages: 0, bytes: 0 });
      }
    }));
    decorateList(batch.getFiles());
    renderSummary();
    syncRunLabel();
    batch.sync();
  }

  function renderSummary() {
    const box = document.getElementById('pf-summary');
    if (!box) return;
    const files = batch ? batch.getFiles() : [];
    if (!files.length) {
      box.innerHTML = iconLabel('info', 'Agrega uno o más PDFs para ver el resumen antes de aplicar el formato.', 14);
      return;
    }
    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="pf-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="pf-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }
    const detail = action === 'crop'
      ? `Se recortarán los márgenes (dejando ${padding ? `${padding} mm` : '0 mm'})`
      : action === 'resize'
        ? `Se ajustarán las páginas a <strong>${SIZE_NAMES[size]}</strong>`
        : `Se agregarán <strong>${margin} mm</strong> de margen blanco`;
    box.innerHTML = `<div>${icon('info', 14)} ${detail} en <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}). Saldrán con terminación <code>${SUFFIXES[action]}</code>.</div>`;
  }

  function syncRunLabel() {
    const btn = document.getElementById('run-pfmt');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();
  }

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('pfmt', {
    moduleId: 'pdf-page-format',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: runLabelText,
    busyLabel: 'Procesando...',
    doneVerb: 'guardado(s)',
    canRun: () => {
      const files = batch ? batch.getFiles() : [];
      return files.some(f => { const info = pdfInfoCache.get(f); return !info || info.ok; });
    },
    onChange: files => {
      inspectPdfFiles(files);
      preview.refresh();
    },
    run: (files, outputDir) => window.api.pdfPageFormat({ files, ...params(), outputDir }),
  });

  paintAction();

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createLayoutPreview(document.getElementById('pfmt-preview'), {
    tool: 'format',
    unit: 'Página',
    getFile: () => batch.getFiles()[0],
    getParams: params,
  });
  refreshOnChange(ws, preview);
}
