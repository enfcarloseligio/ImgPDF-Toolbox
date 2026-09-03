// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/gif.js
// Descripción: Módulo «GIF animado»: convierte una lista ordenada de imágenes en una
//              animación GIF o WebP, con la duración de cada cuadro, repetición, tamaño y
//              fondo. Las imágenes de distinto tamaño se ajustan al lienzo de la primera sin
//              deformarse. La vista previa reproduce la animación.
// ═════════════════════════════════════════════════════════════════════════════

async function renderGif() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('gif', { delay: 50, loop: 'always', size: 480, background: '#FFFFFF', format: 'gif' });
  let delay      = [20, 50, 100, 200].includes(cfg.delay) ? cfg.delay : 50;
  let loop       = cfg.loop === 'once' ? 'once' : 'always';
  let size       = [320, 480, 800, 0].includes(cfg.size) ? cfg.size : 480;
  let background = typeof cfg.background === 'string' ? cfg.background : '#FFFFFF';
  let format     = cfg.format === 'webp' ? 'webp' : 'gif';
  const save = patch => saveModuleConfig('gif', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('film',22)} GIF animado</div>
    <p class="module-desc">Convierte varias imágenes en una animación, en el orden de la lista (reordénalas con las flechas o arrastrando). El lienzo toma la forma de la primera imagen.</p>
    ${batchFilesHtml('gif')}

    <div class="option-group">
      <label>Duración de cada imagen</label>
      <div class="option-row" id="gif-delay"></div>
    </div>

    <div class="option-group">
      <label>Repetición</label>
      <div class="option-row" id="gif-loop"></div>
    </div>

    <div class="option-group">
      <label>Tamaño (lado mayor)</label>
      <div class="option-row" id="gif-size"></div>
    </div>

    <div class="option-group">
      <label>Fondo</label>
      <div class="option-row" id="gif-bg"></div>
      <p class="option-hint">Rellena el espacio que queda cuando una imagen no tiene la misma forma que la primera.</p>
    </div>

    <div class="option-group">
      <label>Formato</label>
      <div class="option-row" id="gif-format"></div>
      <p class="option-hint">GIF funciona en todas partes pero usa 256 colores; WebP animado conserva mejor las fotos y pesa menos.</p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="gif-preview"></div>
    </div>

    ${batchActionsHtml('gif', 'Crear animación')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons(document.getElementById('gif-delay'), [
    { label: '0.2 s', value: 20 }, { label: '0.5 s', value: 50 }, { label: '1 s', value: 100 }, { label: '2 s', value: 200 },
  ], delay, v => { delay = v; }, v => save({ delay: v }));

  optButtons(document.getElementById('gif-loop'), [
    { label: 'Siempre', value: 'always' }, { label: 'Una vez', value: 'once' },
  ], loop, v => { loop = v; }, v => save({ loop: v }));

  optButtons(document.getElementById('gif-size'), [
    { label: '320 px', value: 320 }, { label: '480 px', value: 480 }, { label: '800 px', value: 800 }, { label: 'Original', value: 0 },
  ], size, v => { size = v; }, v => save({ size: v }));

  optButtons(document.getElementById('gif-bg'), [
    { label: 'Blanco', value: '#FFFFFF' }, { label: 'Negro', value: '#000000' }, { label: 'Transparente', value: 'none' },
  ], background, v => { background = v; }, v => save({ background: v }));

  optButtons(document.getElementById('gif-format'), [
    { label: 'GIF', value: 'gif' }, { label: 'WebP animado', value: 'webp' },
  ], format, v => { format = v; }, v => save({ format: v }));

  const params = () => ({ delay, loop, size, background, format });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('gif', {
    moduleId: 'animation',
    runLabel: 'Crear animación',
    busyLabel: 'Creando...',
    noun: 'animación(es)',
    doneVerb: 'creada(s)',
    canRun: () => batch.getFiles().length >= 2,
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.makeAnimation({ files, ...params(), outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('gif-preview'), {
    tool: 'animation',
    minFiles: 2,
    getFiles: () => batch.getFiles(),
    getParams: params,
    describe: res => `${res.info.frames} cuadros, ${res.info.seconds.toLocaleString('es-MX')} s por vuelta. La animación final medirá ${res.info.realWidth} × ${res.info.realHeight} px (la vista previa está reducida).`,
  });
  refreshOnChange(ws, preview);
}
