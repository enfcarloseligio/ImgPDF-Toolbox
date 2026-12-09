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
  const pdfInfoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('nup', 22)} Páginas por hoja</div>
    <p class="module-desc">Acomoda varias páginas en cada hoja para ahorrar papel, o arma un cuadernillo para imprimir a doble cara y doblar. Las páginas conservan su calidad vectorial; el archivo original no se modifica.</p>

    <div class="nup-files-wrap">
      ${batchFilesHtml('nup', 'pdf')}
      <div class="nup-warn" id="nup-warn" role="alert" hidden></div>
    </div>

    <div class="option-group wide">
      <label>Formato</label>
      <div class="option-row" id="nup-mode"></div>
      <p class="option-hint" id="nup-mode-hint"></p>
    </div>

    <div class="option-group wide" id="nup-per-group">
      <label>Páginas por hoja</label>
      <div class="option-row" id="nup-per"></div>
    </div>

    <div class="option-group wide">
      <label>Tamaño de la hoja</label>
      <div class="option-row" id="nup-size"></div>
      <p class="option-hint">La orientación (vertical u horizontal) se elige sola para que las páginas queden lo más grandes posible.</p>
    </div>

    <details class="nup-more" id="nup-more">
      <summary class="nup-more-summary">
        <span>Márgenes, orden y marco</span>
        <span class="nup-more-value" id="nup-adv-summary"></span>
      </summary>
      <div class="nup-more-body">
        <div class="option-group">
          <label>Márgenes</label>
          <div class="option-row" id="nup-margin"></div>
        </div>
        <div class="option-group" id="nup-order-group">
          <label>Orden de lectura</label>
          <div class="option-row" id="nup-order"></div>
          <label class="check-row"><input type="checkbox" id="nup-borders"${borders ? ' checked' : ''}> Marco alrededor de cada página</label>
        </div>
      </div>
    </details>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="nup-preview"></div>
    </div>

    <div class="summary-box nup-summary" id="nup-summary" aria-live="polite"></div>

    ${batchActionsHtml('nup', 'Armar hojas')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    nup:     'Coloca varias páginas seguidas en cada hoja. Los enlaces y campos de formulario no se conservan en las hojas.',
    booklet: 'Dos páginas por cara, en el orden de un cuadernillo: imprime a doble cara volteando por el borde corto, dobla por la mitad y engrapa. Si el total no es múltiplo de 4, se agregan páginas en blanco al final.',
  };

  function updateAdvSummary() {
    const el = document.getElementById('nup-adv-summary');
    if (!el) return;
    const mPart = margin ? `Margen ${margin} mm` : 'Sin margen';
    if (mode === 'booklet') {
      el.textContent = mPart;
      return;
    }
    const oPart = order === 'columns' ? 'Por columnas' : 'Por filas';
    const bPart = borders ? 'Con marco' : 'Sin marco';
    el.textContent = `${mPart} · ${oPart} · ${bPart}`;
  }

  function runLabelText() {
    const files = batch ? batch.getFiles() : [];
    const base = mode === 'booklet' ? 'Armar cuadernillo' : 'Armar hojas';
    if (!files.length) return base;
    const okCount = files.filter(f => pdfInfoCache.get(f)?.ok).length || files.length;
    return `${base} (${okCount} ${okCount === 1 ? 'PDF' : 'PDFs'})`;
  }

  function paintMode() {
    document.getElementById('nup-mode-hint').textContent = MODE_HINTS[mode];
    document.getElementById('nup-per-group').style.display   = mode === 'nup' ? '' : 'none';
    document.getElementById('nup-order-group').style.display = mode === 'nup' ? '' : 'none';
    updateAdvSummary();
    renderSummary();
    syncRunLabel();
  }

  optButtons(document.getElementById('nup-mode'), [
    { icon: 'nup',  label: 'Varias por hoja (recomendado)', value: 'nup' },
    { icon: 'book', label: 'Cuadernillo (doble cara)',      value: 'booklet' },
  ], mode, v => { mode = v; paintMode(); }, v => save({ mode: v }));

  optButtons(document.getElementById('nup-per'), [
    { label: '2 (recomendado)', value: 2 },
    { label: '4',               value: 4 },
    { label: '6',               value: 6 },
    { label: '9',               value: 9 },
    { label: '16',              value: 16 },
  ], perSheet, v => { perSheet = v; renderSummary(); }, v => save({ perSheet: v }));

  optButtons(document.getElementById('nup-size'), [
    { label: 'Como el original (recomendado)', value: 'original' },
    { label: 'Carta',                          value: 'letter' },
    { label: 'A4',                             value: 'a4' },
    { label: 'Oficio',                         value: 'legal' },
    { label: 'A3',                             value: 'a3' },
  ], size, v => { size = v; }, v => save({ size: v }));

  optButtons(document.getElementById('nup-margin'), [
    { label: 'Sin margen',          value: 0 },
    { label: '5 mm (recomendado)',  value: 5 },
    { label: '10 mm',               value: 10 },
  ], margin, v => { margin = v; updateAdvSummary(); }, v => save({ margin: v }));

  optButtons(document.getElementById('nup-order'), [
    { label: 'Por filas (recomendado)', value: 'rows' },
    { label: 'Por columnas',            value: 'columns' },
  ], order, v => { order = v; updateAdvSummary(); }, v => save({ order: v }));

  document.getElementById('nup-borders').addEventListener('change', e => {
    borders = e.target.checked;
    save({ borders });
    updateAdvSummary();
  });

  const params = () => ({ booklet: mode === 'booklet', perSheet, size, margin, order, borders });

  // ── Inspección de PDFs y resumen previo ──────────────────────────────────────
  function decorateList(files) {
    const list = document.getElementById('nup-list');
    const warn = document.getElementById('nup-warn');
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
          <button type="button" class="btn-secondary btn-sm" id="nup-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('nup-goto-unlock')?.addEventListener('click', () =>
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
    const box = document.getElementById('nup-summary');
    if (!box) return;
    const files = batch ? batch.getFiles() : [];
    if (!files.length) {
      box.innerHTML = iconLabel('info', 'Agrega uno o más PDFs para ver cuántas hojas saldrán antes de armarlos.', 14);
      return;
    }
    let okCount = 0, pending = 0, totalPages = 0, totalSheets = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) {
        okCount++;
        totalPages += info.pages;
        totalSheets += mode === 'booklet'
          ? Math.ceil(info.pages / 4) * 2
          : Math.ceil(info.pages / perSheet);
      }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="nup-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="nup-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }
    if (mode === 'booklet') {
      box.innerHTML = `<div>${icon('info', 14)} Se armará cuadernillo de <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'} → <strong>${totalSheets}</strong> caras / ${totalSheets / 2} hojas físicas a doble cara). Saldrán con terminación <code>-cuadernillo.pdf</code>.</div>`;
    } else {
      box.innerHTML = `<div>${icon('info', 14)} Se acomodarán <strong>${perSheet}</strong> páginas por hoja en <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'} → <strong>${totalSheets}</strong> ${totalSheets === 1 ? 'hoja' : 'hojas'}). Saldrán con terminación <code>-por-hoja.pdf</code>.</div>`;
    }
  }

  function syncRunLabel() {
    const btn = document.getElementById('run-nup');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();
  }

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('nup', {
    moduleId: 'pdf-nup',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: runLabelText,
    busyLabel: 'Armando...',
    doneVerb: 'armado(s)',
    canRun: () => {
      const files = batch ? batch.getFiles() : [];
      return files.some(f => { const info = pdfInfoCache.get(f); return !info || info.ok; });
    },
    onChange: files => {
      inspectPdfFiles(files);
      preview.refresh();
    },
    run: (files, outputDir) => window.api.pdfNup({ files, ...params(), outputDir }),
  });

  paintMode();

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createLayoutPreview(document.getElementById('nup-preview'), {
    tool: 'nup',
    unit: 'Hoja',
    getFile: () => batch.getFiles()[0],
    getParams: params,
  });
  refreshOnChange(ws, preview);
}
