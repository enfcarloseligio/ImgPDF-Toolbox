// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/page-format.js
// Descripción: Módulo «Márgenes y tamaño»: recorta los márgenes en blanco de cada página,
//              cambia las páginas a un tamaño estándar (A4, Carta…) escalando el contenido, o
//              agrega un margen blanco alrededor. Las páginas se ajustan sin reprocesar: los
//              enlaces y los campos de formulario se conservan. Vista previa página por página.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPageFormat() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('page-format', { action: 'crop', padding: 5, size: 'a4', margin: 10 });
  let action  = ['crop', 'resize', 'margins'].includes(cfg.action) ? cfg.action : 'crop';
  let padding = [0, 3, 5, 10].includes(cfg.padding) ? cfg.padding : 5;
  let size    = ['a4', 'letter', 'legal', 'a3', 'a5'].includes(cfg.size) ? cfg.size : 'a4';
  let margin  = [5, 10, 15, 20, 25].includes(cfg.margin) ? cfg.margin : 10;
  const save = patch => saveModuleConfig('page-format', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('page-size',22)} Márgenes y tamaño</div>
    <p class="module-desc">Quita el blanco sobrante alrededor de las páginas, pásalas a un tamaño estándar o agrégales margen para encuadernar. El contenido no pierde calidad; el archivo original no se modifica.</p>
    ${batchFilesHtml('pfmt', 'pdf')}

    <div class="option-group wide">
      <label>Qué hacer</label>
      <div class="option-row" id="pfmt-action"></div>
      <p class="option-hint" id="pfmt-hint"></p>
    </div>

    <div class="option-group" id="pfmt-padding-group">
      <label>Margen que se deja alrededor del contenido</label>
      <div class="option-row" id="pfmt-padding"></div>
    </div>

    <div class="option-group" id="pfmt-size-group">
      <label>Tamaño de página</label>
      <div class="option-row" id="pfmt-size"></div>
    </div>

    <div class="option-group" id="pfmt-margin-group">
      <label>Margen que se agrega</label>
      <div class="option-row" id="pfmt-margin"></div>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="pfmt-preview"></div>
    </div>

    ${batchActionsHtml('pfmt', 'Aplicar')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    crop:    'Detecta el contenido de cada página y recorta el blanco que lo rodea. Lo recortado queda oculto, no borrado: para ocultar datos usa Testar.',
    resize:  'Cada página conserva su orientación; el contenido se escala para caber y queda centrado. Los enlaces y campos de formulario se ajustan con él.',
    margins: 'Agrega un borde blanco alrededor de cada página sin achicar el contenido (la página crece). Útil para engargolar o encuadernar.',
  };
  function paintAction() {
    document.getElementById('pfmt-hint').textContent = HINTS[action];
    document.getElementById('pfmt-padding-group').style.display = action === 'crop'    ? '' : 'none';
    document.getElementById('pfmt-size-group').style.display    = action === 'resize'  ? '' : 'none';
    document.getElementById('pfmt-margin-group').style.display  = action === 'margins' ? '' : 'none';
  }

  optButtons(document.getElementById('pfmt-action'), [
    { icon: 'crop',   label: 'Recortar márgenes', value: 'crop' },
    { icon: 'resize', label: 'Cambiar tamaño',    value: 'resize' },
    { icon: 'layout-container', label: 'Agregar margen', value: 'margins' },
  ], action, v => { action = v; paintAction(); }, v => save({ action: v }));

  optButtons(document.getElementById('pfmt-padding'), [0, 3, 5, 10].map(n => ({ label: n ? `${n} mm` : 'Sin margen', value: n })),
    padding, v => { padding = v; }, v => save({ padding: v }));

  optButtons(document.getElementById('pfmt-size'), [
    { label: 'A4',     value: 'a4' },
    { label: 'Carta',  value: 'letter' },
    { label: 'Oficio', value: 'legal' },
    { label: 'A3',     value: 'a3' },
    { label: 'A5',     value: 'a5' },
  ], size, v => { size = v; }, v => save({ size: v }));

  optButtons(document.getElementById('pfmt-margin'), [5, 10, 15, 20, 25].map(n => ({ label: `${n} mm`, value: n })),
    margin, v => { margin = v; }, v => save({ margin: v }));
  paintAction();

  const params = () => ({ action, padding, size, margin });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('pfmt', {
    moduleId: 'pdf-page-format',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: 'Aplicar',
    busyLabel: 'Procesando...',
    doneVerb: 'guardado(s)',
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.pdfPageFormat({ files, ...params(), outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createLayoutPreview(document.getElementById('pfmt-preview'), {
    tool: 'format',
    unit: 'Página',
    getFile: () => batch.getFiles()[0],
    getParams: params,
  });
  refreshOnChange(ws, preview);
}
