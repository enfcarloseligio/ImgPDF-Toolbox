// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/grayscale.js
// Descripción: Módulo «Grises / B y N»: convierte PDFs a escala de grises conservando texto
//              y vectores, o a blanco y negro puro (1 bit) rasterizando cada página a la
//              resolución elegida, pensado para escaneos que deben pesar poco.
// ═════════════════════════════════════════════════════════════════════════════

async function renderGrayscale() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('grayscale', { mode: 'gray', dpi: 300 });
  let files = [], mode = cfg.mode, dpi = snapDpi(cfg.dpi);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('contrast',22)} Escala de grises y blanco y negro</div>
    <p class="module-desc">Quita el color de tus PDFs para imprimir sin color o reducir el peso de escaneos. El archivo original no se modifica.</p>

    <div class="option-group wide">
      <label>Resultado</label>
      <div class="option-row" id="gray-mode-row"></div>
      <p class="option-hint" id="gray-mode-hint"></p>
    </div>

    <div class="option-group wide" id="gray-dpi-group">
      <label>Resolución (DPI)</label>
      <div class="option-row" id="gray-dpi-row"></div>
    </div>

    ${fileZoneHtml({ zone: 'zone-gray', pick: 'pick-gray', clear: 'clear-gray', badge: 'gray-badge', list: 'gray-list', kind: 'pdf', multiple: true })}

    ${outputDirRow('gray')}

    <div class="btn-row">
      <button class="btn-primary" id="run-gray" disabled style="width:auto">Convertir PDFs</button>
      <button class="btn-danger"  id="cancel-gray" style="display:none;width:auto">Cancelar</button>
    </div>
    <div class="progress-panel" id="grayscale-progress"></div>
    <div id="gray-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    gray: 'Convierte todos los colores a tonos de gris. El texto sigue siendo seleccionable y los vectores no pierden calidad.',
    bw:   'Cada página se convierte en una imagen de blanco y negro puro (1 bit). Ideal para escaneos: pesa muy poco, pero el texto deja de ser seleccionable y los grises se vuelven blanco o negro.',
  };

  function updateMode() {
    document.getElementById('gray-mode-hint').textContent = MODE_HINTS[mode];
    document.getElementById('gray-dpi-group').style.display = mode === 'bw' ? '' : 'none';
  }

  optButtons(document.getElementById('gray-mode-row'), [
    { icon: 'contrast', label: 'Escala de grises', value: 'gray' },
    { icon: 'printer',  label: 'Blanco y negro',   value: 'bw'   },
  ], mode, v => { mode = v; updateMode(); }, v => saveModuleConfig('grayscale', { mode: v }));

  profilePicker(document.getElementById('gray-dpi-row'), dpiOptions(), dpi,
    v => { dpi = v; }, v => saveModuleConfig('grayscale', { dpi: v }));
  updateMode();

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderFileList('gray-list', files, onRemove);
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'gray-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    renderFileList('gray-list', files, onRemove);
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-gray').addEventListener('click', async () => addFiles(await pickFiles('pdf')));

  document.getElementById('clear-gray').addEventListener('click', () => {
    files = [];
    renderFileList('gray-list', files, onRemove);
    document.getElementById('gray-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('gray-pick').addEventListener('click', () => pickOutputDir('gray-path').then(updateRun));
  bindDragDrop('zone-gray', FILE_KINDS.pdf.extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function updateRun() {
    document.getElementById('run-gray').disabled = !(files.length && state.outputDir && !state.isProcessing);
    document.getElementById('clear-gray').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('gray-badge').textContent   = fileCountText(files.length, 'pdf');
  }
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-gray').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando conversión...');
  });

  document.getElementById('run-gray').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-gray'), cancel = document.getElementById('cancel-gray');
    btn.disabled = true; btn.textContent = 'Convirtiendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('gray-result').innerHTML = '';

    const res = await runWithProgress('grayscale', 'grayscale-progress', () => window.api.grayscalePdf({
      files, mode, dpi, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    document.getElementById('gray-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) convertido(s)`, ok.map(r => `${icon('file',14)} ${basename(r.out)}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${basename(r.file)}: ${r.error}`)) : '');

    if (ok.length)  notify.success(`${ok.length} PDF(s) convertido(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Convertir PDFs';
    cancel.style.display = 'none';
    updateRun();
  });
}
