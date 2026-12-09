// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/compare-images.js
// Descripción: Módulo «Comparar imágenes»: compara la primera imagen de la lista con cada una
//              de las demás y marca en rojo lo que cambia, con el porcentaje de píxeles
//              distintos. Explica en lenguaje sencillo el umbral y la limpieza de ruido,
//              avisa si los tamaños difieren y muestra el nombre real de salida.
// ═════════════════════════════════════════════════════════════════════════════

async function renderCompareImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { sensitivity: 'normal', output: 'highlight' };
  const cfg = await loadModuleConfig('compare-images', DEFAULTS);
  let sensitivity = ['exact', 'normal', 'tolerant'].includes(cfg.sensitivity) ? cfg.sensitivity : DEFAULTS.sensitivity;
  let output = ['highlight', 'side'].includes(cfg.output) ? cfg.output : DEFAULTS.output;
  const save = () => saveModuleConfig('compare-images', { sensitivity, output });

  const infoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('compare', 22)} Comparar imágenes</div>
    <p class="module-desc">Encuentra lo que cambió entre dos versiones de una imagen (un diseño corregido, una captura antes y después). La <strong>primera</strong> de la lista es la referencia y se compara con cada una de las demás; las diferencias se marcan en rojo.</p>
    ${batchFilesHtml('cmp')}

    <div class="option-group">
      <div class="cmp-header-row">
        <label>Sensibilidad (umbral y limpieza de ruido)</label>
        <button class="btn-ghost btn-sm" id="cmp-reset" type="button">${iconLabel('rotate-left', 'Restablecer', 14)}</button>
      </div>
      <div class="option-row" id="cmp-sens"></div>
      <p class="option-hint" id="cmp-sens-hint"></p>
    </div>

    <div class="option-group">
      <label>Cómo mostrar el resultado</label>
      <div class="option-row" id="cmp-output"></div>
    </div>

    <div class="option-group wide">
      <div class="cmp-warn" id="cmp-warn" hidden></div>
      <p class="option-hint cmp-summary" id="cmp-summary" aria-live="polite"></p>
    </div>

    <div class="option-group wide" data-step="preview">
      <label>Vista previa (primera contra segunda)</label>
      <div id="cmp-preview"></div>
    </div>

    ${batchActionsHtml('cmp', 'Comparar imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades de texto y resumen ────────────────────────────────────────────
  const baseOf = file => basename(file).replace(/\.[^.]+$/, '');
  const HINTS = {
    exact:    'Umbral 0 % sin filtro de ruido: marca cualquier píxel distinto, por mínimo que sea. Útil con capturas o PNG sin compresión.',
    normal:   'Umbral 10 % por color y limpieza de puntos sueltos: ignora variaciones mínimas y el ruido típico de volver a guardar un JPG.',
    tolerant: 'Umbral 20 % por color y limpieza más fuerte: solo marca cambios evidentes; útil con fotos muy recomprimidas o escaneos.',
  };

  const percentText = p => {
    if (p === 0) return 'son idénticas (0 % de diferencia)';
    if (p < 0.01) return 'tienen cambios mínimos (menos del 0.01 % de los píxeles)';
    return `difieren en el ${p.toLocaleString('es-MX', { maximumFractionDigits: 2 })} % de los píxeles`;
  };

  const runLabel = () => {
    const n = batch.getFiles().length;
    if (n < 2) return 'Comparar imágenes';
    if (n === 2) return 'Comparar 2 imágenes';
    return `Hacer ${n - 1} comparaciones`;
  };

  function updateSummary() {
    document.getElementById('cmp-sens-hint').textContent = HINTS[sensitivity];
    const files = batch.getFiles();
    const runBtn = document.getElementById('run-cmp');
    if (runBtn && !state.isProcessing) runBtn.textContent = runLabel();

    const warnEl = document.getElementById('cmp-warn');
    if (files.length >= 2) {
      const refInfo = infoCache.get(files[0]);
      const diffSize = refInfo && files.slice(1).find(f => {
        const inf = infoCache.get(f);
        return inf && (inf.width !== refInfo.width || inf.height !== refInfo.height);
      });
      if (diffSize) {
        const dInfo = infoCache.get(diffSize);
        warnEl.hidden = false;
        warnEl.innerHTML = `${icon('alert', 14)}<span>Las imágenes tienen tamaños distintos (referencia ${refInfo.width} × ${refInfo.height} px vs. ${dInfo.width} × ${dInfo.height} px): la segunda se escalará al tamaño de la primera para compararlas.</span>`;
      } else {
        warnEl.hidden = true;
        warnEl.innerHTML = '';
      }
    } else {
      warnEl.hidden = true;
      warnEl.innerHTML = '';
    }

    const sumEl = document.getElementById('cmp-summary');
    if (files.length < 2) {
      sumEl.textContent = files.length === 1
        ? `Referencia: «${basename(files[0])}». Agrega al menos una segunda imagen para comparar.`
        : 'Agrega al menos dos imágenes: la primera será la referencia.';
      return;
    }
    const ref = files[0], second = files[1];
    const refInfo = infoCache.get(ref);
    const meta = refInfo ? ` (${refInfo.width} × ${refInfo.height} px · ${formatBytes(refInfo.bytes)})` : '';
    const outName = `${baseOf(ref)}-vs-${baseOf(second)}-diferencias.png`;
    const comps = files.length - 1;
    sumEl.innerHTML = comps === 1
      ? `Referencia: <strong>${escapeHtml(basename(ref))}</strong>${escapeHtml(meta)}. Salida: <code>${escapeHtml(outName)}</code>.`
      : `Referencia: <strong>${escapeHtml(basename(ref))}</strong>${escapeHtml(meta)} contra <strong>${comps} imágenes</strong>. Ejemplo de salida: <code>${escapeHtml(outName)}</code>.`;
  }

  async function loadInfos(files) {
    const missing = files.filter(f => !infoCache.has(f));
    if (!missing.length) { updateSummary(); return; }
    await Promise.all(missing.map(async f => {
      try {
        const res = await window.api.getImageInfo(f);
        if (res && res.ok) infoCache.set(f, res);
      } catch (_) {}
    }));
    updateSummary();
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paintControls = () => {
    optButtons(document.getElementById('cmp-sens'), [
      { label: 'Exacta', value: 'exact' },
      { label: 'Normal (recomendado)', value: 'normal' },
      { label: 'Tolerante', value: 'tolerant' },
    ], sensitivity, v => { sensitivity = v; updateSummary(); }, () => save());

    optButtons(document.getElementById('cmp-output'), [
      { icon: 'focus', label: 'Diferencias en rojo (recomendado)', value: 'highlight' },
      { icon: 'tiles', label: 'Las dos y diferencias', value: 'side' },
    ], output, v => { output = v; updateSummary(); preview.refresh(); }, () => save());

    updateSummary();
  };

  document.getElementById('cmp-reset').addEventListener('click', () => {
    ({ sensitivity, output } = DEFAULTS);
    save();
    paintControls();
    preview.refresh();
  });

  const params = () => ({ sensitivity, output });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('cmp', {
    moduleId: 'compare-images',
    runLabel,
    busyLabel: 'Comparando...',
    noun: 'comparación(es)',
    doneVerb: 'hecha(s)',
    canRun: () => batch.getFiles().length >= 2,
    onChange: files => { loadInfos(files); preview.refresh(); },
    resultLine: r => `${icon('file', 14)} ${escapeHtml(basename(batch.getFiles()[0]))} y ${escapeHtml(basename(r.file))} ${percentText(r.percent)}${r.resized ? ' (la segunda se escaló al tamaño de la primera)' : ''} → ${escapeHtml(basename(r.out))}`,
    run: (files, outputDir) => window.api.compareImages({ files, sensitivity, output, outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('cmp-preview'), {
    tool: 'compare',
    minFiles: 2,
    request: opts => window.api.utilityPreview(opts),
    getFiles: () => batch.getFiles().slice(0, 2),
    getParams: params,
    describe: res => `Resultado: las imágenes ${percentText(res.info.percent)}.${res.info.resized ? ' Tienen tamaños distintos: la segunda se escala al tamaño de la primera.' : ''}`,
  });

  paintControls();
  refreshOnChange(ws, preview);
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
