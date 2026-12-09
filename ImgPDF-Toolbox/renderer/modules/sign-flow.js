// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/sign-flow.js
// Descripción: Módulo «Flujo de firma»: toma un PDF (por ejemplo, con la firma ya incrustada
//              desde Word), lo convierte en imágenes con el formato y la resolución elegidos y
//              lo vuelve a armar en PDF, todo en un solo paso. La salida puede ser un único
//              PDF, un PDF por página o un PDF por cada N páginas, nombrados con el número de
//              su primera página para detectar de un vistazo hojas fuera de orden.
// ═════════════════════════════════════════════════════════════════════════════

async function renderSignFlow(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('sign-flow', { density: 300, format: 'png', background: '#FFFFFF', jpgQuality: 100, mode: 'all', rangeSize: 2 });
  let files = [];
  let { format, background, mode, rangeSize } = cfg;
  let density = snapDpi(cfg.density), jpgQuality = snapQuality(cfg.jpgQuality);   // mode: all | each | range
  const pdfInfoCache = new Map();

  const BG_NAMES = {
    '#FFFFFF': 'Fondo blanco',
    original:  'Fondo transparente',
    '#202020': 'Fondo oscuro',
  };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('convert', 22)} Flujo de firma</div>
    <p class="module-desc">Convierte cada página del PDF a imagen y lo vuelve a armar en PDF en un solo paso, para que firmas, sellos y texto queden fijos y no se puedan separar ni editar con facilidad. El archivo original no se modifica.</p>

    <div class="option-group wide">
      <label>Cómo entregar el resultado</label>
      <div class="option-row" id="sf-mode"></div>
      <p class="option-hint" id="sf-mode-hint"></p>
    </div>

    <div class="option-group wide" id="sf-range-group">
      <label for="sf-range-size">Páginas por PDF</label>
      <div class="field-row">
        <span class="field"><input type="number" class="num-input" id="sf-range-size" min="1" step="1"> páginas</span>
        <div class="sf-presets" role="group" aria-label="Páginas por PDF rápidas">
          ${[2, 3, 4, 5].map(n => `<button type="button" class="sf-preset-btn" data-range="${n}">${n}</button>`).join('')}
        </div>
      </div>
      <p class="option-hint" id="sf-range-hint"></p>
    </div>

    <div class="option-group wide">
      <details class="sf-more" id="sf-more">
        <summary class="sf-more-summary">
          <span>Calidad e imagen</span>
          <span class="sf-more-value" id="sf-more-value"></span>
        </summary>
        <div class="sf-more-body">
          <div class="option-group">
            <label>Formato de las imágenes</label>
            <div class="option-row" id="sf-fmt"></div>
          </div>
          <div class="option-group" id="sf-jpgq-group">
            <label>Calidad JPG</label>
            <div class="option-row" id="sf-jpgq"></div>
          </div>
          <div class="option-group">
            <label>Resolución (DPI)</label>
            <div class="option-row" id="sf-dpi"></div>
            <p class="option-hint">300 DPI es el estándar para impresión nítida de documentos firmados. Más DPI genera un PDF más pesado.</p>
          </div>
          <div class="option-group">
            <label>Fondo</label>
            <div class="option-row" id="sf-bg"></div>
          </div>
        </div>
      </details>
      <div class="sf-scope-note">
        ${icon('info', 14)}
        <span><strong>Qué se pierde:</strong> al pasar por imagen, el texto deja de ser seleccionable y buscable. Si luego necesitas buscar o copiar texto, pasa el PDF resultante por <strong>OCR</strong>.</span>
      </div>
    </div>

    <div class="sf-files-wrap">
      ${fileZoneHtml({ zone: 'zone-sflow', pick: 'pick-sflow', clear: 'clear-sflow', badge: 'sflow-badge', list: 'sflow-list', kind: 'pdf', multiple: true })}
      <div class="sf-warn" id="sf-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('sflow')}

    <div class="summary-box sf-summary" id="sf-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-sflow" type="button" disabled style="width:auto">Procesar PDFs</button>
      <button class="btn-danger"  id="cancel-sflow" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="sf-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="sflow-progress" role="status" aria-live="polite"></div>
    <div id="sflow-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  const $ = id => document.getElementById(id);
  const save = patch => saveModuleConfig('sign-flow', patch);
  const size = () => Math.max(1, parseInt(rangeSize, 10) || 1);

  function updateMoreSummary() {
    const fmtTxt = format === 'jpg' ? `JPG (${jpgQuality}%)` : 'PNG (sin pérdida)';
    const bgTxt = BG_NAMES[background] || 'Fondo blanco';
    $('sf-more-value').textContent = `${fmtTxt} · ${density} DPI · ${bgTxt}`;
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons($('sf-fmt'), [
    { label: 'PNG (recomendado, sin pérdida)', value: 'png' },
    { label: 'JPG (más ligero)',               value: 'jpg' },
  ], format, v => {
    format = v;
    updateBg();
    updateJpgQuality();
    updateMoreSummary();
    updateRun();
  }, v => save({ format: v }));

  profilePicker($('sf-jpgq'), qualityOptions(), jpgQuality, v => {
    jpgQuality = v;
    updateMoreSummary();
  }, v => save({ jpgQuality: v }));

  const updateJpgQuality = () => { $('sf-jpgq-group').style.display = format === 'jpg' ? '' : 'none'; };
  updateJpgQuality();

  profilePicker($('sf-dpi'), dpiOptions(), density, v => {
    density = v;
    updateMoreSummary();
  }, v => save({ density: v }));

  // JPG no admite transparencia, por lo que solo ofrece fondos sólidos
  function updateBg() {
    const opts = format === 'png'
      ? [
          { label: 'Blanco (#FFFFFF)',        value: '#FFFFFF'  },
          { label: 'Original (transparente)', value: 'original' },
          { label: 'Oscuro (#202020)',        value: '#202020'  },
        ]
      : [
          { label: 'Blanco (#FFFFFF)', value: '#FFFFFF' },
          { label: 'Oscuro (#202020)', value: '#202020' },
        ];
    background = opts.find(o => o.value === background) ? background : opts[0].value;
    optButtons($('sf-bg'), opts, background, v => {
      background = v;
      updateMoreSummary();
    }, v => save({ background: v }));
  }
  updateBg();

  // ── Resultado: junto, por página o por rangos ────────────────────────────────
  const syncRangePresets = () => {
    const k = size();
    ws.querySelectorAll('[data-range]').forEach(btn => {
      const active = Number(btn.dataset.range) === k;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const modeHint = () => {
    $('sf-mode-hint').textContent = {
      all:   'Un único PDF por documento con todas sus páginas en el orden original.',
      each:  'Un PDF por página; cada uno lleva el número de su página (pp-001, pp-002…).',
      range: 'Un PDF por cada grupo de páginas consecutivas; cada uno lleva el número de su primera página.',
    }[mode];
    $('sf-range-group').style.display = mode === 'range' ? '' : 'none';
    updateRun();
  };

  const rangeHint = () => {
    const k = size();
    $('sf-range-hint').textContent = `Con ${k}: ${Array.from({ length: 3 }, (_, i) => `pp-${String(i * k + 1).padStart(3, '0')}`).join(', ')}… Si algún PDF sale con un número inesperado, hay hojas fuera de orden.`;
    syncRangePresets();
    updateRun();
  };

  optButtons($('sf-mode'), [
    { label: 'Un solo PDF (recomendado)', value: 'all'   },
    { label: 'Un PDF por página',         value: 'each'  },
    { label: 'Por rangos',                value: 'range' },
  ], mode, v => { mode = v; modeHint(); }, v => save({ mode: v }));

  $('sf-range-size').value = size();
  $('sf-range-size').addEventListener('input', e => {
    rangeSize = e.target.value;
    rangeHint();
    if (parseInt(rangeSize, 10) > 0) save({ rangeSize: size() });
  });
  ws.querySelectorAll('[data-range]').forEach(btn => btn.addEventListener('click', () => {
    rangeSize = Number(btn.dataset.range);
    $('sf-range-size').value = rangeSize;
    save({ rangeSize });
    rangeHint();
  }));

  updateMoreSummary();

  // ── Lista de archivos e inspección de PDFs ───────────────────────────────────
  function renderSfList() {
    const list = $('sflow-list');
    const warn = $('sf-warn');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      warn.hidden = true;
      warn.innerHTML = '';
      return;
    }

    const blocked = [];
    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let badge = `<span class="mg-meta mg-meta-loading">Leyendo...</span>`;
      if (info) {
        if (info.ok) {
          const parts = [];
          if (info.pages) parts.push(`${info.pages} ${info.pages === 1 ? 'página' : 'páginas'}`);
          if (info.bytes) parts.push(formatBytes(info.bytes));
          badge = `<span class="mg-meta mg-meta-ok">${parts.join(' · ')}</span>`;
        } else {
          blocked.push(f);
          badge = `<span class="mg-meta mg-meta-err">${icon('lock', 11)} Protegido o dañado</span>`;
        }
      }
      return `<div class="file-item" data-index="${i}">
        <span class="file-name" title="${escapeHtml(f)}">${icon('file', 14)} ${escapeHtml(basename(f))}</span>
        ${badge}
        <button class="file-remove" type="button" data-remove="${i}" aria-label="Quitar ${escapeHtml(basename(f))}">${icon('x', 13)}</button>
      </div>`;
    }).join('');

    list.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => onRemove(files[Number(btn.dataset.remove)]));
    });

    if (blocked.length) {
      warn.hidden = false;
      warn.innerHTML = `<span>${icon('alert', 14)} ${blocked.length === 1 ? '1 PDF está protegido o dañado' : `${blocked.length} PDFs están protegidos o dañados`} y puede fallar al procesarlo.</span>
        <button type="button" class="btn-secondary btn-sm" id="sf-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 13)}</button>`;
      $('sf-goto-unlock')?.addEventListener('click', () =>
        goToModule('pdf-tools', 'unlock', { files: blocked }));
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }
  }

  async function inspectFiles(list) {
    for (const f of list) {
      if (pdfInfoCache.has(f)) continue;
      try {
        const info = await window.api.getPdfInfo(f);
        pdfInfoCache.set(f, info?.ok ? info : { ok: false });
      } catch {
        pdfInfoCache.set(f, { ok: false });
      }
      renderSfList();
      updateRun();
    }
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderSfList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'sflow-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderSfList();
    updateRun();
    inspectFiles(added);
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Resumen y estado del botón de ejecución ──────────────────────────────────
  function estimateOutputCount() {
    const k = size();
    let known = 0, totalOut = 0;
    for (const f of files) {
      const info = pdfInfoCache.get(f);
      if (!info?.ok || !info.pages) continue;
      known++;
      if (mode === 'all') totalOut += 1;
      else if (mode === 'each') totalOut += info.pages;
      else totalOut += Math.ceil(info.pages / k);
    }
    return known === files.length && files.length > 0 ? totalOut : null;
  }

  function runLabel() {
    if (!files.length) return 'Procesar PDFs';
    const out = estimateOutputCount();
    if (out) return out === 1 ? 'Generar 1 PDF' : `Generar ${out} PDFs`;
    return files.length === 1 ? 'Procesar 1 PDF' : `Procesar ${files.length} PDFs`;
  }

  function updateRun() {
    const btn = $('run-sflow');
    const summary = $('sf-summary');
    const hint = $('sf-hint');

    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = runLabel();
    $('clear-sflow').style.display = files.length ? 'inline-block' : 'none';
    $('sflow-badge').textContent   = fileCountText(files.length, 'pdf');

    if (!files.length) {
      summary.innerHTML = `<span class="sf-pending-msg">${iconLabel('info', 'Agrega uno o varios PDFs para ver cuántos archivos saldrán.', 14)}</span>`;
    } else {
      const pages = files.reduce((n, f) => n + (pdfInfoCache.get(f)?.pages || 0), 0);
      const out = estimateOutputCount();
      const pagesTxt = pages ? ` (${pages} ${pages === 1 ? 'página' : 'páginas'})` : '';
      const outTxt = out
        ? `Saldrá${out === 1 ? ' 1 PDF' : `n ${out} PDFs`}`
        : `Se procesará${files.length === 1 ? ' 1 PDF' : `n ${files.length} PDFs`}`;
      const naming = mode === 'all' ? 'en un solo archivo por documento' : 'numerados desde su primera página (pp-001…)';
      summary.innerHTML = iconLabel('check-circle',
        `${files.length === 1 ? '1 PDF' : `${files.length} PDFs`}${pagesTxt}: ${outTxt} ${naming}, en ${format.toUpperCase()} a ${density} DPI.`, 14);
    }

    if (state.isProcessing) hint.textContent = '';
    else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
    else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
    else hint.textContent = '';
  }

  modeHint();
  rangeHint();
  renderSfList();

  // ── Selección de archivos, arrastre y carpeta de salida ──────────────────────
  $('pick-sflow').addEventListener('click', async () => addFiles(await pickFiles('pdf')));
  $('clear-sflow').addEventListener('click', () => {
    files = [];
    renderSfList();
    $('sflow-result').innerHTML = '';
    updateRun();
  });
  $('sflow-pick').addEventListener('click', () => pickOutputDir('sflow-path').then(updateRun));
  bindDragDrop('zone-sflow', FILE_KINDS.pdf.extensions, addFiles);

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  $('cancel-sflow').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  $('run-sflow').addEventListener('click', async () => {
    const btn = $('run-sflow'), cancel = $('cancel-sflow');
    setProcessing(true);
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    $('sflow-result').innerHTML = '';

    const res = await runWithProgress('sign-flow', 'sflow-progress', () => window.api.signFlow({
      files, density, format, background, jpgQuality, mode, rangeSize: size(), outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    const outputs = ok.flatMap(r => r.outputs);
    const ocrBtn = outputs.length
      ? `<div class="sf-next"><span>¿Necesitas que el texto vuelva a ser buscable?</span>
          <button type="button" class="btn-secondary btn-sm" id="sf-goto-ocr">${iconLabel('ocr', 'Pasar por OCR', 13)}</button></div>`
      : '';
    $('sflow-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) procesado(s) → ${outputs.length} archivo(s)`,
          ok.flatMap(r => r.outputs.map(o => `${icon('file', 14)} ${escapeHtml(basename(o))}`)), true) : '') +
      ocrBtn +
      (err.length ? resultBox('error', `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    $('sf-goto-ocr')?.addEventListener('click', () => goToModule('pdf-tools', 'ocr', { files: outputs }));

    if (ok.length)  notify.success(`${outputs.length} PDF(s) generado(s).`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.textContent = runLabel();
    cancel.style.display = 'none';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);
}
