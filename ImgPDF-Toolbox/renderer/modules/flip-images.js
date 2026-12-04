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

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="flp-preview"></div>
    </div>

    ${batchActionsHtml('flp', 'Reflejar imágenes', `<button class="btn-secondary" id="goto-flp-rotate" style="width:auto">${iconLabel('arrow-right', 'Ir a Rotar')}</button>`)}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    horizontal: 'Espejo: lo que estaba a la izquierda pasa a la derecha (como verse en un espejo).',
    vertical:   'Voltear: lo de arriba pasa abajo, sin girar la imagen.',
  };
  const paintHint = () => { document.getElementById('flp-hint').textContent = HINTS[direction]; };
  optButtons(document.getElementById('flp-dir'), [
    { icon: 'flip-h', label: 'Espejar (horizontal)', value: 'horizontal' },
    { icon: 'flip-v', label: 'Voltear (vertical)',   value: 'vertical'   },
  ], direction, v => { direction = v; paintHint(); preview.refresh(); },
  v => saveModuleConfig('flip-images', { direction: v }));
  paintHint();

  document.getElementById('goto-flp-rotate').addEventListener('click', () =>
    goToModule('image-tools', 'rotate', { files: batch.getFiles() }));

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('flp', {
    moduleId: 'flip-images',
    runLabel: 'Reflejar imágenes',
    busyLabel: 'Reflejando...',
    doneVerb: 'reflejada(s)',
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.flipImages({ files, direction, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('flp-preview'), {
    tool: 'flip',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ direction }),
    compare: true,
  });

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
