// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/compare-images.js
// Descripción: Módulo «Comparar imágenes»: compara la primera imagen de la lista con cada una
//              de las demás y marca en rojo lo que cambia, con el porcentaje de píxeles
//              distintos. Si los tamaños no coinciden, la segunda se escala al tamaño de la
//              primera. La vista previa muestra la comparación de las dos primeras.
// ═════════════════════════════════════════════════════════════════════════════

async function renderCompareImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('compare-images', { sensitivity: 'normal', output: 'highlight' });
  let sensitivity = ['exact', 'normal', 'tolerant'].includes(cfg.sensitivity) ? cfg.sensitivity : 'normal';
  let output = ['highlight', 'side'].includes(cfg.output) ? cfg.output : 'highlight';
  const save = () => saveModuleConfig('compare-images', { sensitivity, output });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('compare',22)} Comparar imágenes</div>
    <p class="module-desc">Encuentra lo que cambió entre dos versiones de una imagen (un diseño corregido, una captura antes y después). La <strong>primera</strong> de la lista es la referencia y se compara con cada una de las demás; las diferencias se marcan en rojo.</p>
    ${batchFilesHtml('cmp')}

    <div class="option-group">
      <label>Sensibilidad</label>
      <div class="option-row" id="cmp-sens"></div>
      <p class="option-hint" id="cmp-sens-hint"></p>
    </div>

    <div class="option-group">
      <label>Resultado</label>
      <div class="option-row" id="cmp-output"></div>
    </div>

    <div class="option-group wide" data-step="preview">
      <label>Vista previa (primera contra segunda)</label>
      <div id="cmp-preview"></div>
    </div>

    ${batchActionsHtml('cmp', 'Comparar imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    exact:    'Marca cualquier píxel distinto, por mínimo que sea.',
    normal:   'Ignora variaciones mínimas de color y el ruido de volver a guardar un JPG.',
    tolerant: 'Solo marca cambios claros; útil con fotos recomprimidas o con ruido.',
  };
  const paintHint = () => { document.getElementById('cmp-sens-hint').textContent = HINTS[sensitivity]; };
  optButtons(document.getElementById('cmp-sens'), [
    { label: 'Exacta', value: 'exact' }, { label: 'Normal', value: 'normal' }, { label: 'Tolerante', value: 'tolerant' },
  ], sensitivity, v => { sensitivity = v; paintHint(); }, () => save());
  paintHint();

  optButtons(document.getElementById('cmp-output'), [
    { icon: 'focus',  label: 'Diferencias en rojo',   value: 'highlight' },
    { icon: 'tiles',  label: 'Las dos y diferencias', value: 'side' },
  ], output, v => { output = v; preview.refresh(); }, () => save());

  const params = () => ({ sensitivity, output });
  const percentText = p => (p === 0 ? 'son idénticas' : p < 0.01 ? 'difieren en menos del 0.01 % de los píxeles' : `difieren en el ${p.toLocaleString('es-MX', { maximumFractionDigits: 2 })} % de los píxeles`);

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('cmp', {
    moduleId: 'compare-images',
    runLabel: 'Comparar imágenes',
    busyLabel: 'Comparando...',
    noun: 'comparación(es)',
    doneVerb: 'hecha(s)',
    canRun: () => batch.getFiles().length >= 2,
    onChange: () => preview.refresh(),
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
    describe: res => `Las imágenes ${percentText(res.info.percent)}.${res.info.resized ? ' Tienen tamaños distintos: la segunda se escala al tamaño de la primera.' : ''}`,
  });
  refreshOnChange(ws, preview);
}
