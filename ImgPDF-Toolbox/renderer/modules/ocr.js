// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/ocr.js
// Descripción: Módulo «OCR»: reconoce el texto de PDFs o imágenes escaneadas y genera un PDF
//              con texto buscable y seleccionable, un archivo de texto o ambos. Permite elegir
//              los idiomas del documento (y descargar más), el modelo rápido o preciso, la
//              resolución y el color, y probar el reconocimiento con la primera página antes
//              de procesar el lote. Se abre desde las categorías PDF e imágenes.
// ═════════════════════════════════════════════════════════════════════════════

async function renderOcr(ctx = {}) {
  // La categoría desde la que se abre decide el tipo de archivo: PDF o imagen
  const kind = ctx.context === 'image' ? 'imageAny' : 'pdf';

  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('ocr', {
    output: 'pdf', langs: ['spa'], model: 'fast', dpi: 300, color: 'gray', compress: true,
  });
  let files = [], output = cfg.output, model = cfg.model, color = cfg.color, compress = cfg.compress;
  let dpi = [150, 200, 300, 400, 600].includes(cfg.dpi) ? cfg.dpi : 300;
  let langs = [...cfg.langs];
  let status = { available: true, languages: [] };
  const save = data => saveModuleConfig('ocr', data);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('ocr',22)} OCR: texto buscable</div>
    <p class="module-desc">Reconoce el texto de ${kind === 'pdf' ? 'PDFs escaneados' : 'imágenes escaneadas o fotos de documentos'} para poder buscarlo, seleccionarlo y copiarlo. Todo se procesa en tu equipo; el archivo original no se modifica.</p>

    <div id="ocr-warning"></div>

    <div class="option-group">
      <label>Resultado</label>
      <div class="option-row" id="ocr-output-row"></div>
      <p class="option-hint" id="ocr-output-hint"></p>
    </div>

    <div class="option-group">
      <label>Idiomas del documento</label>
      <div class="field-row" id="ocr-langs"></div>
      <div class="field-row" id="ocr-add-lang"></div>
      <p class="option-hint">Marca solo los idiomas que aparecen: cada idioma de más hace el reconocimiento más lento y puede confundirlo.</p>
    </div>

    <div class="option-group">
      <label>Modelo</label>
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

    <div class="option-group" data-step="preview">
      <label>Prueba con la primera página</label>
      <div class="field-row">
        <button class="btn-secondary btn-sm" id="ocr-try" type="button" disabled>${iconLabel('eye', 'Probar reconocimiento', 14)}</button>
        <span class="option-hint" id="ocr-try-status">Reconoce solo la primera página del primer archivo, para revisar la calidad antes de procesar todo.</span>
      </div>
      <pre class="ocr-preview" id="ocr-preview" hidden></pre>
      <div class="btn-row" id="ocr-copy-row" hidden>
        <button class="btn-secondary btn-sm" id="ocr-copy" type="button">${iconLabel('file', 'Copiar texto', 14)}</button>
      </div>
    </div>

    ${fileZoneHtml({ zone: 'zone-ocr', pick: 'pick-ocr', clear: 'clear-ocr', badge: 'ocr-badge', list: 'ocr-list', kind, multiple: true })}
    ${outputDirRow('ocr')}

    <div class="btn-row">
      <button class="btn-primary" id="run-ocr" disabled style="width:auto">Reconocer texto</button>
      <button class="btn-danger"  id="cancel-ocr" style="display:none;width:auto">Cancelar</button>
    </div>
    <div class="progress-panel" id="ocr-progress"></div>
    <div id="ocr-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones fijas ───────────────────────────────────────────────────────────
  const OUTPUT_HINTS = {
    pdf:  'Un PDF que se ve igual que el original, con una capa de texto invisible que se puede buscar y copiar.',
    txt:  'Solo el texto reconocido, en un archivo .txt (UTF-8).',
    both: 'El PDF con texto buscable y, además, su texto en un archivo .txt.',
  };
  optButtons(document.getElementById('ocr-output-row'), [
    { icon: 'pdf-file', label: 'PDF con texto buscable', value: 'pdf'  },
    { icon: 'file',     label: 'Solo texto (.txt)',      value: 'txt'  },
    { icon: 'check',    label: 'PDF y texto',            value: 'both' },
  ], output, v => { output = v; paintOptions(); }, v => save({ output: v }));

  const MODEL_HINTS = {
    fast: 'Incluido en la aplicación. Rápido y suficiente para documentos impresos claros.',
    best: 'Más preciso con escaneos difíciles (texto pequeño, manchas, poca resolución), pero más lento. Se descarga una vez por idioma (unos 14 MB cada uno).',
  };
  optButtons(document.getElementById('ocr-model-row'), [
    { icon: 'lightbulb', label: 'Rápido',  value: 'fast' },
    { icon: 'award',     label: 'Preciso', value: 'best' },
  ], model, v => { model = v; paintLanguages(); }, v => save({ model: v }));

  // Resolución: las mismas opciones estándar desde 150 DPI (con menos el reconocimiento falla)
  profilePicker(document.getElementById('ocr-dpi-row'),
    dpiOptions().filter(o => o.value >= 150).map(o => o.value === 300 ? { ...o, hint: '300 DPI — Recomendado para OCR: buen equilibrio entre precisión y velocidad.' } : o),
    dpi, v => { dpi = v; }, v => save({ dpi: v }));

  optButtons(document.getElementById('ocr-color-row'), [
    { icon: 'contrast', label: 'Escala de grises', value: 'gray'  },
    { icon: 'droplet',  label: 'Color',            value: 'color' },
  ], color, v => { color = v; }, v => save({ color: v }));

  document.getElementById('ocr-compress').addEventListener('change', e => { compress = e.target.checked; save({ compress }); });

  function paintOptions() {
    document.getElementById('ocr-output-hint').textContent = OUTPUT_HINTS[output];
    document.getElementById('ocr-pdf-group').style.display = output === 'txt' ? 'none' : '';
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
      <label class="check-row"><input type="checkbox" data-lang="${code}"${langs.includes(code) ? ' checked' : ''}> ${langName(code)}</label>`).join('')
      || '<span class="option-hint">No hay idiomas instalados.</span>';
    document.querySelectorAll('#ocr-langs [data-lang]').forEach(box => box.addEventListener('change', () => {
      langs = [...document.querySelectorAll('#ocr-langs [data-lang]:checked')].map(b => b.dataset.lang);
      save({ langs });
      paintLanguages();
    }));

    // Agregar otro idioma: buscador con la lista de los que faltan (se descargan con el modelo rápido)
    langPicker.setOptions(status.languages.filter(l => !l.fast));

    // Modelo preciso: avisa qué idiomas elegidos faltan por descargar y cuánto pesan
    const missingBest = model === 'best' ? langs.filter(c => !installedFor('best').includes(c)) : [];
    const bestBytes = missingBest.reduce((n, c) => n + (status.languages.find(l => l.code === c)?.bestBytes || 0), 0);
    document.getElementById('ocr-model-download').innerHTML = missingBest.length ? `
      <div class="field-row">
        <span class="option-hint text-warning">${iconLabel('alert', `Falta el modelo preciso de: ${missingBest.map(langName).join(', ')} (${formatBytes(bestBytes)})`, 14)}</span>
        <button class="btn-secondary btn-sm" id="ocr-get-best" type="button">${iconLabel('download', 'Descargar', 14)}</button>
      </div>` : '';
    document.getElementById('ocr-get-best')?.addEventListener('click', e => {
      e.currentTarget.disabled = true;
      e.currentTarget.innerHTML = iconLabel('loader', 'Descargando...', 14);
      download(missingBest, 'best');
    });
    updateRun();
  }

  // Descarga los idiomas indicados; los nuevos del modelo rápido quedan marcados
  async function download(codes, m) {
    for (const code of codes) {
      const res = await window.api.ocrDownloadLanguage({ code, model: m });
      if (!res.ok) { notify.error(`${langName(code)}: ${res.error}`); break; }
      notify.success(`${langName(code)} descargado (${formatBytes(res.bytes)}).`);
      if (m === 'fast' && !langs.includes(code)) { langs.push(code); save({ langs }); }
    }
    await refreshStatus();
  }

  // ── Buscador de idiomas para descargar ───────────────────────────────────────
  // Al hacer clic o enfocar se despliega la lista completa (para darse una idea de lo que hay)
  // y se filtra al escribir, sin distinguir acentos ni mayúsculas. Elegir un idioma lo descarga.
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

  // ── Lista de archivos ────────────────────────────────────────────────────────
  // La prueba corresponde al primer archivo: al cambiar la lista se descarta.
  const TRY_HINT = 'Reconoce solo la primera página del primer archivo, para revisar la calidad antes de procesar todo.';
  const resetTry = () => {
    document.getElementById('ocr-preview').hidden = true;
    document.getElementById('ocr-copy-row').hidden = true;
    document.getElementById('ocr-try-status').textContent = TRY_HINT;
  };
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderFileList('ocr-list', files, onRemove);
    resetTry();
    updateRun();
  };
  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'ocr-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    renderFileList('ocr-list', files, onRemove);
    resetTry();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  document.getElementById('pick-ocr').addEventListener('click', async () => addFiles(await pickFiles(kind)));
  document.getElementById('clear-ocr').addEventListener('click', () => {
    files = [];
    renderFileList('ocr-list', files, onRemove);
    document.getElementById('ocr-result').innerHTML = '';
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
  function updateRun() {
    const ready = status.available && langsReady() && !state.isProcessing;
    document.getElementById('run-ocr').disabled = !(ready && files.length && state.outputDir);
    document.getElementById('ocr-try').disabled = !(ready && files.length);
    document.getElementById('clear-ocr').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('ocr-badge').textContent = fileCountText(files.length, kind);
  }

  // ── Prueba con la primera página ─────────────────────────────────────────────
  document.getElementById('ocr-try').addEventListener('click', async () => {
    const btn = document.getElementById('ocr-try'), statusEl = document.getElementById('ocr-try-status');
    const box = document.getElementById('ocr-preview');
    btn.disabled = true;
    statusEl.innerHTML = iconLabel('loader', `Reconociendo la primera página de ${escapeHtml(basename(files[0]))}...`, 14);
    let res;
    try {
      res = await window.api.ocrPreview({ file: files[0], langs, model, dpi });
    } catch (e) {
      res = { ok: false, error: errorText(e) };
    }
    if (res.ok) {
      statusEl.textContent = `Listo en ${(res.ms / 1000).toFixed(1)} s. Revisa que el texto se lea bien; si no, prueba con más resolución o el modelo preciso.`;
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
  document.getElementById('cancel-ocr').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando reconocimiento...');
  });

  document.getElementById('run-ocr').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-ocr'), cancel = document.getElementById('cancel-ocr');
    btn.disabled = true; btn.textContent = 'Reconociendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('ocr-result').innerHTML = '';

    const res = await runWithProgress('ocr', 'ocr-progress', () => window.api.ocrFiles({
      files, langs, model, dpi, output, color, compress, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    const line = r => r.outs.map(o => `${icon(o.endsWith('.txt') ? 'file' : 'pdf-file', 14)} ${basename(o)}`).join('  ')
      + (r.sizeAfter ? ` · ${formatBytes(r.sizeBefore)} → ${formatBytes(r.sizeAfter)}` : '');
    document.getElementById('ocr-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} archivo(s) con texto reconocido`, ok.map(line), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => (r.file ? `${escapeHtml(basename(r.file))}: ` : '') + escapeHtml(r.error))) : '');

    if (ok.length)  notify.success(`${ok.length} archivo(s) procesado(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Reconocer texto';
    cancel.style.display = 'none';
    updateRun();
  });

  await refreshStatus();
}
