// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/frame-images.js
// Descripción: Módulo «Marco y esquinas»: agrega a cada imagen un borde del color elegido,
//              redondea sus esquinas y, si se quiere, una sombra suave. Las esquinas y la sombra
//              pueden quedar transparentes (PNG) o sobre un fondo blanco. Vista previa con
//              selector «Después / Antes».
// ═════════════════════════════════════════════════════════════════════════════

async function renderFrameImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('frame-images', { border: 20, color: '#FFFFFF', radius: 0, shadow: false, background: 'none', quality: 100 });
  let border     = [0, 10, 20, 40].includes(cfg.border) ? cfg.border : 20;
  let color      = normalizeHex(cfg.color) || '#FFFFFF';
  let radius     = [0, 16, 32, 64].includes(cfg.radius) ? cfg.radius : 0;
  let shadow     = !!cfg.shadow;
  let background = cfg.background === '#FFFFFF' ? '#FFFFFF' : 'none';
  let quality    = snapQuality(cfg.quality);
  const save = patch => saveModuleConfig('frame-images', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('frame',22)} Marco y esquinas</div>
    <p class="module-desc">Agrega un borde de color, redondea las esquinas o pon una sombra suave a tus imágenes, en lote. El archivo original no se modifica.</p>
    ${batchFilesHtml('frm')}

    <div class="option-group">
      <label>Grosor del borde</label>
      <div class="option-row" id="frm-border"></div>
    </div>

    <div class="option-group" id="frm-color-group">
      <label>Color del borde</label>
      <div id="frm-color"></div>
    </div>

    <div class="option-group">
      <label>Esquinas</label>
      <div class="option-row" id="frm-radius"></div>
      <label class="check-row"><input type="checkbox" id="frm-shadow"${shadow ? ' checked' : ''}> Sombra suave</label>
    </div>

    <div class="option-group">
      <label>Fondo de esquinas y sombra</label>
      <div class="option-row" id="frm-bg"></div>
      <p class="option-hint">Transparente guarda en PNG las imágenes JPG con esquinas redondeadas o sombra.</p>
    </div>

    <div class="option-group">
      <label>Calidad de salida</label>
      <div class="option-row" id="frm-q"></div>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="frm-preview"></div>
    </div>

    ${batchActionsHtml('frm', 'Aplicar marco')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paintColor = () => { document.getElementById('frm-color-group').style.display = border ? '' : 'none'; };

  optButtons(document.getElementById('frm-border'), [
    { label: 'Sin borde', value: 0 }, { label: '10 px', value: 10 }, { label: '20 px', value: 20 }, { label: '40 px', value: 40 },
  ], border, v => { border = v; paintColor(); batch.sync(); }, v => save({ border: v }));

  createColorField(document.getElementById('frm-color'), {
    value: color,
    onChange: hex => { color = hex; save({ color: hex }); preview.refresh(); },
  });

  optButtons(document.getElementById('frm-radius'), [
    { label: 'Rectas', value: 0 }, { label: 'Suaves', value: 16 }, { label: 'Redondeadas', value: 32 }, { label: 'Muy redondeadas', value: 64 },
  ], radius, v => { radius = v; batch.sync(); }, v => save({ radius: v }));

  document.getElementById('frm-shadow').addEventListener('change', e => { shadow = e.target.checked; save({ shadow }); batch.sync(); });

  optButtons(document.getElementById('frm-bg'), [
    { label: 'Transparente', value: 'none' }, { label: 'Blanco', value: '#FFFFFF' },
  ], background, v => { background = v; }, v => save({ background: v }));

  profilePicker(document.getElementById('frm-q'), qualityOptions(), quality, v => { quality = v; }, v => save({ quality: v }));
  paintColor();

  const params = () => ({ border, color, radius, shadow, background, quality });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('frm', {
    moduleId: 'frame-images',
    runLabel: 'Aplicar marco',
    busyLabel: 'Aplicando...',
    doneVerb: 'enmarcada(s)',
    canRun: () => border > 0 || radius > 0 || shadow,
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.frameImages({ files, ...params(), outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('frm-preview'), {
    tool: 'frame',
    getFile: () => batch.getFiles()[0],
    getParams: () => (border || radius || shadow ? params() : { error: 'Elige un borde, esquinas redondeadas o sombra.' }),
    compare: true,
  });
  refreshOnChange(ws, preview);
}
