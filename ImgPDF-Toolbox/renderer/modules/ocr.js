// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/ocr.js
// Descripción: Módulo «OCR»: reconoce el texto de PDFs o imágenes escaneadas y genera un PDF
//              con texto buscable y seleccionable, un archivo de texto o ambos. Permite elegir
//              los idiomas del documento (y descargar más), ajustar calidad y PDF resultante,
//              probar el reconocimiento con la primera página antes de procesar un lote y
//              enviar los PDF generados directamente a Extraer texto. Se abre desde PDF e imágenes.
// ═════════════════════════════════════════════════════════════════════════════

async function renderOcr(ctx = {}) {
  // La categoría desde la que se abre decide el tipo de archivo: PDF o imagen
  const kind = ctx.context === 'image' ? 'imageAny' : 'pdf';

  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('ocr', {
    output: 'pdf', langs: ['spa'], model: 'fast', dpi: 300, color: 'gray', compress: true,
  });
  let files = [];
  let output = ['pdf', 'txt', 'both'].includes(cfg.output) ? cfg.output : 'pdf';
  let model = ['fast', 'best'].includes(cfg.model) ? cfg.model : 'fast';
  let color = ['gray', 'color'].includes(cfg.color) ? cfg.color : 'gray';
  let compress = cfg.compress !== false;
  let dpi = [150, 200, 300, 400, 600].includes(cfg.dpi) ? cfg.dpi : 300;
  let langs = Array.isArray(cfg.langs) ? [...cfg.langs] : ['spa'];
  let status = { available: true, languages: [] };
  let currentRunId = 0;
  let lastPdfOutputs = [];
  const pdfInfoCache = new Map();
  const save = data => saveModuleConfig('ocr', data);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('ocr', 22)} OCR: texto buscable</div>
    <p class="module-desc">Reconoce el texto de ${kind === 'pdf' ? 'PDFs escaneados' : 'imágenes escaneadas o fotos de documentos'} para poder buscarlo, copiarlo o pasarlo a Extraer texto. Todo se procesa en tu equipo; el original no se modifica.</p>

    <div id="ocr-warning"></div>

    <div class="ocr-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-ocr', pick: 'pick-ocr', clear: 'clear-ocr', badge: 'ocr-badge', list: 'ocr-list', kind, multiple: true })}
      <div class="ocr-warn" id="ocr-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('ocr')}

    <div class="option-group wide">
      <label>Resultado</label>
      <div class="option-row" id="ocr-output-row"></div>
      <p class="option-hint" id="ocr-output-hint" aria-live="polite"></p>
    </div>

    <div class="option-group wide">
      <label>Idiomas del documento</label>
      <div class="field-row" id="ocr-langs"></div>
      <div class="field-row ocr-add-lang-row" id="ocr-add-lang"></div>
      <p class="option-hint" id="ocr-langs-hint">Marca solo los idiomas que aparecen: cada idioma adicional hace el reconocimiento más lento y puede confundirlo.</p>
    </div>

    <details class="ocr-more" id="ocr-adv-details">
      <summary class="ocr-more-summary">
        <span>Calidad y PDF resultante</span>
        <span class="ocr-more-value" id="ocr-adv-summary">Rápido · 300 DPI · Escala de grises · Comprimido</span>
      </summary>
      <div class="ocr-more-body">
        <div class="option-group">
          <label>Modelo de reconocimiento</label>
          <div class="option-row" id="ocr-model-row"></div>
          <p class="option-hint" id="ocr-model-hint"></p>
          <div id="ocr-model-download"></div>
        </div>

        <div class="option-group wide">
          <label>Resolución del reconocimiento</label>
          <div class="option-row" id="ocr-dpi-row"></div>
        </div>

        <div class="option-group" id="ocr-pdf-group">
          <label>PDF resultante</label>
          <div class="option-row" id="ocr-color-row"></div>
          <label class="check-row"><input type="checkbox" id="ocr-compress"${compress ? ' checked' : ''}> Reducir el peso (compresión JPEG; el texto se conserva)</label>
        </div>
      </div>
    </details>

    <div class="summary-box ocr-summary" id="ocr-summary" aria-live="polite"></div>

    <div class="option-group" data-step="preview">
      <label>Prueba con la primera página</label>
      <div class="field-row">
        <button class="btn-secondary btn-sm" id="ocr-try" type="button" disabled>${iconLabel('eye', 'Probar primera página', 14)}</button>
        <span class="option-hint" id="ocr-try-status" aria-live="polite">Recomendado antes de un lote largo: reconoce solo la primera página del primer archivo para revisar la calidad.</span>
      </div>
      <pre class="ocr-preview" id="ocr-preview" hidden></pre>
      <div class="btn-row ocr-copy-row" id="ocr-copy-row" hidden>
        <button class="btn-secondary btn-sm" id="ocr-copy" type="button">${iconLabel('file', 'Copiar texto', 14)}</button>
      </div>
    </div>

    <div class="btn-row">
      <button class="btn-primary" id="run-ocr" type="button" disabled style="width:auto">Reconocer texto</button>
      <button class="btn-danger"  id="cancel-ocr" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="ocr-action-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="ocr-progress" role="status" aria-live="polite"></div>
    <div id="ocr-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones fijas ───────────────────────────────────────────────────────────
  const OUTPUT_HINTS = {
    pdf:  'Recomendado: un PDF que se ve igual que el original, con capa de texto invisible para buscar, copiar o pasar a Extraer texto (Markdown/HTML).',
    txt:  'Solo el texto reconocido en un archivo .txt (UTF-8), sin imágenes.',
    both: 'Genera el PDF con texto buscable y, además, su texto plano en un archivo .txt.',
  };
  const OUTPUT_LABELS = {
    pdf:  'PDF con texto buscable',
    txt:  'Solo texto (.txt)',
    both: 'PDF buscable y .txt',
  };
  optButtons(document.getElementById('ocr-output-row'), [
    { icon: 'pdf-file', label: 'PDF buscable (recomendado)', value: 'pdf'  },
    { icon: 'file',     label: 'Solo texto (.txt)',          value: 'txt'  },
    { icon: 'check',    label: 'PDF y texto',                value: 'both' },
  ], output, v => { output = v; paintOptions(); updateSummary(); }, v => save({ output: v }));

  const MODEL_HINTS = {
    fast: 'Recomendado e incluido en la aplicación. Rápido y suficiente para documentos impresos claros.',
    best: 'Más preciso con escaneos difíciles (letra pequeña, manchas o baja resolución), pero más lento. Se descarga una vez por idioma (~14 MB cada uno).',
  };
  optButtons(document.getElementById('ocr-model-row'), [
    { icon: 'lightbulb', label: 'Rápido (recomendado)', value: 'fast' },
    { icon: 'award',     label: 'Preciso',              value: 'best' },
  ], model, v => { model = v; paintLanguages(); paintAdvSummary(); updateSummary(); }, v => save({ model: v }));

  // Resolución: las mismas opciones estándar desde 150 DPI (con menos el reconocimiento falla)
  profilePicker(document.getElementById('ocr-dpi-row'),
    dpiOptions().filter(o => o.value >= 150).map(o => o.value === 300 ? { ...o, hint: '300 DPI — Recomendado para OCR: buen equilibrio entre precisión y velocidad.' } : o),
    dpi, v => { dpi = v; paintAdvSummary(); updateSummary(); }, v => save({ dpi: v }));

  optButtons(document.getElementById('ocr-color-row'), [
    { icon: 'contrast', label: 'Escala de grises', value: 'gray'  },
    { icon: 'droplet',  label: 'Color',            value: 'color' },
  ], color, v => { color = v; paintAdvSummary(); }, v => save({ color: v }));

  document.getElementById('ocr-compress').addEventListener('change', e => {
    compress = e.target.checked;
    save({ compress });
    paintAdvSummary();
  });

  function paintAdvSummary() {
    const el = document.getElementById('ocr-adv-summary');
    if (!el) return;
    const parts = [
      model === 'best' ? 'Preciso' : 'Rápido',
      `${dpi} DPI`,
    ];
    if (output !== 'txt') {
      parts.push(color === 'color' ? 'Color' : 'Escala de grises');
      if (compress) parts.push('Comprimido');
    }
    el.textContent = parts.join(' · ');
  }

  function paintOptions() {
    document.getElementById('ocr-output-hint').textContent = OUTPUT_HINTS[output];
    document.getElementById('ocr-pdf-group').style.display = output === 'txt' ? 'none' : '';
    paintAdvSummary();
  }
  paintOptions();

  // ── Idiomas ──────────────────────────────────────────────────────────────────
  const langName = code => status.languages.find(l => l.code === code)?.name || code;
  const installedFor = m => status.languages.filter(l => l[m]).map(l => l.code);

  function paintLanguages() {
    document.getElementById('ocr-model-hint').textContent = MODEL_HINTS[model];
    const installedFast = installedFor('fast');
    // Se muestran los idiomas instalados con el modelo rápido (los que el usuario «tiene»)
    langs = langs.filter(c => installedFast.includes(c));
    if (!langs.length && installedFast.includes('spa')) langs = ['spa'];

    document.getElementById('ocr-langs').innerHTML = installedFast.map(code => `
      <label class="check-row"><input type="checkbox" data-lang="${code}"${langs.includes(code) ? ' checked' : ''}> ${escapeHtml(langName(code))}</label>`).join('')
      || '<span class="option-hint">No hay idiomas instalados.</span>';
    document.querySelectorAll('#ocr-langs [data-lang]').forEach(box => box.addEventListener('change', () => {
      langs = [...document.querySelectorAll('#ocr-langs [data-lang]:checked')].map(b => b.dataset.lang);
      save({ langs });
      paintLanguages();
    }));

    // Agregar otro idioma: buscador con la lista de los que faltan (se descargan con el modelo rápido)
    langPicker.setOptions(status.languages.filter(l => !l.fast));

    const offlineNote = navigator.onLine === false
      ? ' Sin conexión a internet: solo puedes usar los idiomas ya instalados.'
      : '';
    document.getElementById('ocr-langs-hint').textContent =
      'Marca solo los idiomas que aparecen: cada idioma adicional hace el reconocimiento más lento y puede confundirlo.' + offlineNote;

    // Modelo preciso: avisa qué idiomas elegidos faltan por descargar y cuánto pesan
    const missingBest = model === 'best' ? langs.filter(c => !installedFor('best').includes(c)) : [];
    const bestBytes = missingBest.reduce((n, c) => n + (status.languages.find(l => l.code === c)?.bestBytes || 0), 0);
    document.getElementById('ocr-model-download').innerHTML = missingBest.length ? `
      <div class="field-row ocr-download-row">
        <span class="option-hint text-warning">${iconLabel('alert', `Falta el modelo preciso de: ${escapeHtml(missingBest.map(langName).join(', '))} (${formatBytes(bestBytes)})`, 14)}</span>
        <button class="btn-secondary btn-sm" id="ocr-get-best" type="button">${iconLabel('download', 'Descargar', 14)}</button>
      </div>` : '';
    if (missingBest.length) {
      const adv = document.getElementById('ocr-adv-details');
      if (adv) adv.open = true;
    }
    document.getElementById('ocr-get-best')?.addEventListener('click', e => {
      e.currentTarget.disabled = true;
      e.currentTarget.innerHTML = iconLabel('loader', 'Descargando...', 14);
      download(missingBest, 'best');
    });
    updateRun();
  }

  // Descarga los idiomas indicados; los nuevos del modelo rápido quedan marcados
  async function download(codes, m) {
    if (navigator.onLine === false) {
      notify.error('Sin conexión a internet: no se pueden descargar idiomas en este momento.');
      paintLanguages();
      return;
    }
    for (const code of codes) {
      const res = await window.api.ocrDownloadLanguage({ code, model: m });
      if (!res.ok) { notify.error(`${langName(code)}: ${res.error}`); break; }
      notify.success(`${langName(code)} descargado (${formatBytes(res.bytes)}).`);
      if (m === 'fast' && !langs.includes(code)) { langs.push(code); save({ langs }); }
    }
    await refreshStatus();
  }

  // ── Buscador de idiomas para descargar ───────────────────────────────────────
  const langPicker = createLanguagePicker(document.getElementById('ocr-add-lang'), {
    onPick: async lang => {
      langPicker.setBusy(`Descargando ${lang.name} (${formatBytes(lang.fastBytes)})...`);
      await download([lang.code], 'fast');
      langPicker.setBusy('');
    },
  });

  async function refreshStatus() {
    const res = await window.api.ocrStatus();
    if (res.ok) status = res;
    document.getElementById('ocr-warning').innerHTML = status.available ? '' : `
      <div class="result-box warning">
        <div class="result-title">${iconLabel('alert', 'El Ghostscript instalado no incluye OCR')}</div>
        <div class="result-item">Instala una versión oficial reciente de Ghostscript para Windows (64 bits) desde «Actualizar».</div>
      </div>`;
    paintLanguages();
  }

  // ── Conteo de páginas, lista de archivos y avisos ────────────────────────────
  const TRY_HINT = 'Recomendado antes de un lote largo: reconoce solo la primera página del primer archivo para revisar la calidad.';
  const resetTry = () => {
    document.getElementById('ocr-preview').hidden = true;
    document.getElementById('ocr-copy-row').hidden = true;
    document.getElementById('ocr-try-status').textContent = TRY_HINT;
  };

  function getStats() {
    if (kind !== 'pdf') {
      return { totalPages: files.length, validFiles: files.length, unreadable: 0, pending: 0 };
    }
    let totalPages = 0, validFiles = 0, unreadable = 0, pending = 0;
    for (const f of files) {
      const info = pdfInfoCache.get(f);
      if (!info) { pending++; continue; }
      if (!info.ok || !info.pages) { unreadable++; continue; }
      validFiles++;
      totalPages += info.pages;
    }
    return { totalPages, validFiles, unreadable, pending };
  }

  function renderList() {
    const list = document.getElementById('ocr-list');
    const warn = document.getElementById('ocr-warn');
    if (!list) return;

    if (kind !== 'pdf') {
      renderFileList('ocr-list', files, onRemove);
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    list.classList.remove('igal', 'is-sortable');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    const { unreadable } = getStats();
    if (warn) {
      if (unreadable > 0) {
        warn.hidden = false;
        warn.innerHTML = `
          <div class="ocr-warn-text">${icon('alert', 16)} <span>${
            unreadable === 1
              ? '1 PDF está protegido con contraseña o dañado y no podrá reconocerse.'
              : `${unreadable} PDFs están protegidos con contraseña o dañados y no podrán reconocerse.`
          } Si tiene contraseña para abrir, quítala antes con <strong>Desbloquear</strong>.</span></div>
          <button class="btn-secondary btn-sm" type="button" id="ocr-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('ocr-goto-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="ocr-meta ocr-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="ocr-meta ocr-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="ocr-meta ocr-meta-ok">${pagesText}${sizeText}</span>`;
        }
      }
      const name = basename(f);
      return `<div class="file-item">
        <span class="file-name" title="${escapeAttr(f)}">${icon('file', 14)} ${escapeHtml(name)}</span>
        ${metaHtml}
        <button class="file-remove" type="button" data-idx="${i}" title="Quitar" aria-label="Quitar ${escapeAttr(name)}">${icon('close', 14)}</button>
      </div>`;
    }).join('');

    list.querySelectorAll('.file-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        onRemove(files[idx]);
      });
    });
  }

  async function inspectFiles(paths) {
    if (kind !== 'pdf') return;
    const pending = paths.filter(f => !pdfInfoCache.has(f));
    if (!pending.length) return;
    await Promise.all(pending.map(async f => {
      try {
        const res = await window.api.getPdfInfo(f);
        pdfInfoCache.set(f, res && res.ok ? { ok: true, pages: res.pages || 0, bytes: res.bytes || 0 } : { ok: false, pages: 0, bytes: 0 });
      } catch (_) {
        pdfInfoCache.set(f, { ok: false, pages: 0, bytes: 0 });
      }
    }));
    renderList();
    updateRun();
  }

  function updateSummary() {
    const box = document.getElementById('ocr-summary');
    if (!box) return;
    const langsText = langs.length ? langs.map(langName).join(' + ') : 'ningún idioma';
    const outLabel = OUTPUT_LABELS[output];
    const { totalPages, validFiles, pending } = getStats();

    if (!files.length) {
      box.innerHTML = `<div>Salida: <strong>${outLabel}</strong> en <strong>${escapeHtml(langsText)}</strong> (${model === 'best' ? 'Preciso' : 'Rápido'}, ${dpi} DPI).</div>`;
      return;
    }

    if (kind === 'pdf' && pending > 0 && totalPages === 0) {
      box.innerHTML = `<div class="ocr-pending-msg">${iconLabel('loader', 'Leyendo páginas de los PDF…', 14)}</div>`;
      return;
    }

    if (kind === 'pdf' && validFiles === 0) {
      box.innerHTML = `<div class="ocr-err-msg">Ningún PDF de la lista pudo leerse. Quita los archivos dañados o desbloquéalos primero.</div>`;
      return;
    }

    const unitText = kind === 'pdf'
      ? `<strong>${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}</strong>${validFiles > 1 ? ` de ${validFiles} PDFs` : ''}`
      : `<strong>${files.length} ${files.length === 1 ? 'imagen' : 'imágenes'}</strong>`;

    const heavy = (totalPages >= 20) || (totalPages >= 10 && (model === 'best' || dpi >= 400));
    const heavyHtml = heavy
      ? `<div class="ocr-heavy-warn">${icon('alert', 14)} <span><strong>Lote largo (${totalPages} ${kind === 'pdf' ? 'páginas' : 'imágenes'}):</strong> el OCR puede tardar varios minutos. Usa <strong>Probar primera página</strong> antes de procesar todo.</span></div>`
      : '';

    box.innerHTML = `
      <div>Se reconocerán ${unitText} en <strong>${escapeHtml(langsText)}</strong> → <strong>${outLabel}</strong> (${dpi} DPI).</div>
      ${heavyHtml}`;
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderList();
    resetTry();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'ocr-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderList();
    resetTry();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  document.getElementById('pick-ocr').addEventListener('click', async () => addFiles(await pickFiles(kind)));
  document.getElementById('clear-ocr').addEventListener('click', () => {
    files = [];
    renderList();
    document.getElementById('ocr-result').innerHTML = '';
    createProgressPanel('ocr-progress').hide();
    resetTry();
    updateRun();
  });
  document.getElementById('ocr-pick').addEventListener('click', () => pickOutputDir('ocr-path').then(updateRun));
  bindDragDrop('zone-ocr', FILE_KINDS[kind].extensions, addFiles);

  // ── Estado de los botones ────────────────────────────────────────────────────
  function langsReady() {
    const installed = installedFor(model);
    return langs.length > 0 && langs.every(c => installed.includes(c));
  }

  function actionLabel() {
    if (!files.length) return 'Reconocer texto';
    const { totalPages, validFiles } = getStats();
    if (kind === 'pdf') {
      if (totalPages > 0) return `Reconocer ${validFiles} ${validFiles === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'pág.' : 'págs.'})`;
      return `Reconocer ${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'}`;
    }
    return `Reconocer ${files.length} ${files.length === 1 ? 'imagen' : 'imágenes'}`;
  }

  function updateRun() {
    const { validFiles, pending } = getStats();
    const hasReadable = kind !== 'pdf' || validFiles > 0 || pending > 0;
    const ready = status.available && langsReady() && !state.isProcessing;
    const btn = document.getElementById('run-ocr');
    const hint = document.getElementById('ocr-action-hint');

    btn.disabled = !(ready && files.length && hasReadable && state.outputDir);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('ocr-try').disabled = !(ready && files.length && hasReadable);
    document.getElementById('clear-ocr').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('ocr-badge').textContent = fileCountText(files.length, kind);

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!status.available) hint.textContent = 'Ghostscript no incluye OCR.';
      else if (!files.length) hint.textContent = `Agrega al menos ${kind === 'pdf' ? 'un PDF' : 'una imagen'} para continuar.`;
      else if (!hasReadable) hint.textContent = 'Quita o desbloquea los PDF con error para continuar.';
      else if (!langs.length) hint.textContent = 'Marca al menos un idioma del documento.';
      else if (!langsReady()) hint.textContent = 'Descarga el modelo preciso faltante o cambia a Rápido.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
    updateSummary();
  }

  // ── Prueba con la primera página ─────────────────────────────────────────────
  document.getElementById('ocr-try').addEventListener('click', async () => {
    const btn = document.getElementById('ocr-try'), statusEl = document.getElementById('ocr-try-status');
    const box = document.getElementById('ocr-preview');
    const targetFile = kind === 'pdf'
      ? (files.find(f => { const info = pdfInfoCache.get(f); return !info || (info.ok && info.pages > 0); }) || files[0])
      : files[0];
    btn.disabled = true;
    statusEl.innerHTML = iconLabel('loader', `Reconociendo la primera página de ${escapeHtml(basename(targetFile))}...`, 14);
    let res;
    try {
      res = await window.api.ocrPreview({ file: targetFile, langs, model, dpi });
    } catch (e) {
      res = { ok: false, error: errorText(e) };
    }
    if (res.ok) {
      statusEl.textContent = `Listo en ${(res.ms / 1000).toFixed(1)} s. Revisa que el texto se lea bien; si no, prueba con 400 DPI o el modelo Preciso.`;
      box.textContent = res.text || '(No se reconoció texto en la primera página)';
      box.hidden = false;
      document.getElementById('ocr-copy-row').hidden = !res.text;
    } else {
      statusEl.innerHTML = `<span class="text-error">${iconLabel('x-circle', escapeHtml(res.error), 14)}</span>`;
      box.hidden = true;
      document.getElementById('ocr-copy-row').hidden = true;
    }
    updateRun();
  });

  document.getElementById('ocr-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById('ocr-preview').textContent);
      notify.success('Texto copiado al portapapeles.');
    } catch (_) {
      notify.error('No se pudo copiar el texto.');
    }
  });

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-ocr').addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Cancelando...';
    await window.api.cancelOperation();
    notify.warning('Cancelando reconocimiento...');
  });

  document.getElementById('run-ocr').addEventListener('click', async () => {
    const runId = ++currentRunId;
    setProcessing(true);
    const btn = document.getElementById('run-ocr'), cancel = document.getElementById('cancel-ocr');
    btn.disabled = true; btn.textContent = 'Reconociendo...';
    cancel.style.display = 'inline-block';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    document.getElementById('ocr-result').innerHTML = '';

    const res = await runWithProgress('ocr', 'ocr-progress', () => window.api.ocrFiles({
      files, langs, model, dpi, output, color, compress, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    if (runId !== currentRunId) return;

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    lastPdfOutputs = ok.flatMap(r => (r.outs || []).filter(o => o.toLowerCase().endsWith('.pdf')));
    const line = r => r.outs.map(o => `${icon(o.endsWith('.txt') ? 'file' : 'pdf-file', 14)} ${escapeHtml(basename(o))}`).join('  ')
      + (r.sizeAfter ? ` · ${formatBytes(r.sizeBefore)} → ${formatBytes(r.sizeAfter)}` : '');

    const nextHtml = lastPdfOutputs.length
      ? `<div class="ocr-next">
          <span>Siguiente paso habitual (para pasar a Markdown o HTML):</span>
          <button class="btn-secondary btn-sm" type="button" id="ocr-next-extract">${iconLabel('arrow-right', `Abrir ${lastPdfOutputs.length} ${lastPdfOutputs.length === 1 ? 'PDF' : 'PDFs'} en Extraer texto`, 14)}</button>
        </div>`
      : '';

    document.getElementById('ocr-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} archivo(s) con texto reconocido`, ok.map(line), true) : '') +
      nextHtml +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => (r.file ? `${escapeHtml(basename(r.file))}: ` : '') + escapeHtml(r.error))) : '');

    document.getElementById('ocr-next-extract')?.addEventListener('click', () => {
      goToModule('pdf-tools', 'extract-text', { files: lastPdfOutputs });
    });

    if (ok.length)  notify.success(`${ok.length} archivo(s) procesado(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false;
    cancel.style.display = 'none';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    updateRun();
  });

  await refreshStatus();
  if (ctx.files?.length) addFiles(ctx.files);

  // ── Limpieza al salir del módulo ─────────────────────────────────────────────
  const observer = new MutationObserver(() => {
    if (!document.getElementById('zone-ocr')) {
      currentRunId++;
      observer.disconnect();
    }
  });
  observer.observe(ws, { childList: true });
}
