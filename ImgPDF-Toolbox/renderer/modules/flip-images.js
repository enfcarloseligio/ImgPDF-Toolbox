// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/flip-images.js
// Descripción: Módulo «Voltear y espejar imágenes»: refleja imágenes en lote de izquierda a
//              derecha (espejo) o de arriba abajo (voltear). Los JPG no se recomprimen: solo
//              cambia su orientación, como en Rotar. Muestra el resultado de la primera imagen.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFlipImages(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('flip-images', { direction: 'horizontal' });
  let direction = ['horizontal', 'vertical'].includes(cfg.direction) ? cfg.direction : 'horizontal';

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('flip-h',22)} Voltear y espejar</div>
    <p class="module-desc">Refleja tus imágenes de izquierda a derecha o de arriba abajo. Los JPG conservan sus datos intactos: solo cambia su orientación, sin recomprimirlos.</p>
    ${batchFilesHtml('flp')}

    <div class="option-group wide">
      <label>Reflejo</label>
      <div class="option-row" id="flp-dir"></div>
      <p class="option-hint" id="flp-hint"></p>
    </div>

    <div class="flip-diff-note">
      <span><strong>Voltear vs. Rotar:</strong> Voltear invierte la imagen como un espejo (sin girarla). Si solo necesitas girarla 90°, 180° o 270° como las manecillas del reloj, usa Rotar.</span>
      <button class="btn-secondary btn-sm" id="goto-flp-rotate-inline" type="button">${iconLabel('arrow-right', 'Ir a Rotar')}</button>
    </div>

    <div class="flip-summary" id="flp-summary" aria-live="polite"></div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="flp-preview"></div>
    </div>

    ${batchActionsHtml('flp', 'Espejar imágenes', `<button class="btn-secondary" id="goto-flp-rotate" type="button" style="width:auto">${iconLabel('arrow-right', 'Ir a Rotar')}</button>`)}
  </div>`;
  organizeModule(ws);

  const $ = id => document.getElementById(id);

  function runLabelText() {
    const n = batch ? batch.getFiles().length : 0;
    const verb = direction === 'horizontal' ? 'Espejar' : 'Voltear';
    if (!n) return `${verb} imágenes`;
    return n === 1 ? `${verb} 1 imagen` : `${verb} ${n} imágenes`;
  }

  function updateSummary() {
    const box = $('flp-summary');
    const files = batch ? batch.getFiles() : [];
    const btn = $('run-flp');
    if (btn && !state.isProcessing) btn.textContent = runLabelText();

    const dirText = direction === 'horizontal' ? 'Espejo horizontal (izquierda ↔ derecha)' : 'Volteo vertical (arriba ↔ abajo)';
    if (!files.length) {
      box.innerHTML = `<strong>Resultado previsto:</strong> ${dirText}. Agrega imágenes para reflejarlas en lote sin perder calidad en JPG.`;
      return;
    }
    const firstName = basename(files[0]);
    const ext = firstName.includes('.') ? firstName.slice(firstName.lastIndexOf('.')) : '';
    const stem = ext ? firstName.slice(0, -ext.length) : firstName;
    const suffix = direction === 'horizontal' ? '-espejo' : '-volteada';
    const outSample = `${stem}${suffix}${ext}`;
    const countLabel = files.length === 1 ? '1 imagen' : `${files.length} imágenes`;
    box.innerHTML = `<strong>Se procesarán ${countLabel}:</strong> ${dirText} · Ejemplo de salida: <code>${escapeHtml(outSample)}</code> (los JPG no se recomprimen).`;
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    horizontal: 'Espejo: lo que estaba a la izquierda pasa a la derecha (útil para corregir selfies con texto al revés).',
    vertical:   'Voltear: lo de arriba pasa abajo, sin girar la imagen.',
  };
  const paintHint = () => { $('flp-hint').textContent = HINTS[direction]; };
  optButtons($('flp-dir'), [
    { icon: 'flip-h', label: 'Espejar (horizontal, recomendado)', value: 'horizontal' },
    { icon: 'flip-v', label: 'Voltear (vertical)',                value: 'vertical'   },
  ], direction, v => { direction = v; paintHint(); updateSummary(); preview.refresh(); },
  v => saveModuleConfig('flip-images', { direction: v }));
  paintHint();

  const goRotate = () => goToModule('image-tools', 'rotate', { files: batch.getFiles() });
  $('goto-flp-rotate').addEventListener('click', goRotate);
  $('goto-flp-rotate-inline').addEventListener('click', goRotate);

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  var batch = setupBatchTool('flp', {
    moduleId: 'flip-images',
    runLabel: runLabelText,
    busyLabel: 'Reflejando...',
    doneVerb: 'reflejada(s)',
    onChange: () => { updateSummary(); preview.refresh(); },
    run: (files, outputDir) => window.api.flipImages({ files, direction, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview($('flp-preview'), {
    tool: 'flip',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ direction }),
    compare: true,
  });

  updateSummary();

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
