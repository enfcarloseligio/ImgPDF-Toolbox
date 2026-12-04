// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/flatten.js
// Descripción: Módulo «Aplanar PDF»: convierte los formularios rellenados y, si se elige, las
//              anotaciones (notas, resaltados, sellos, trazos) en parte de la página, para que
//              se vean igual pero ya no se puedan editar ni quitar. Los enlaces se conservan.
//              Antes de procesar muestra cuántos campos y anotaciones tiene cada PDF.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFlatten() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('flatten', { what: 'all' });
  let what = ['all', 'forms'].includes(cfg.what) ? cfg.what : 'all';

  // Nombre en español de cada tipo de anotación (singular y plural)
  const ANNOTATION_NAMES = {
    Text: ['nota', 'notas'], FreeText: ['cuadro de texto', 'cuadros de texto'],
    Highlight: ['resaltado', 'resaltados'], Underline: ['subrayado', 'subrayados'],
    StrikeOut: ['tachado', 'tachados'], Squiggly: ['subrayado ondulado', 'subrayados ondulados'],
    Ink: ['trazo a mano', 'trazos a mano'], Stamp: ['sello', 'sellos'],
    Square: ['rectángulo', 'rectángulos'], Circle: ['círculo', 'círculos'],
    Line: ['línea', 'líneas'], Polygon: ['polígono', 'polígonos'], PolyLine: ['polilínea', 'polilíneas'],
    Caret: ['marca de inserción', 'marcas de inserción'], FileAttachment: ['adjunto', 'adjuntos'],
    Redact: ['marca de testado', 'marcas de testado'],
  };
  const annotationText = (type, n) => {
    const names = ANNOTATION_NAMES[type] || ['anotación de otro tipo', 'anotaciones de otro tipo'];
    return `${n} ${n === 1 ? names[0] : names[1]}`;
  };
  const totalAnnotations = d => Object.values(d.annotations || {}).reduce((a, b) => a + b, 0);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('layers',22)} Aplanar PDF</div>
    <p class="module-desc">Fija los formularios rellenados y los comentarios como parte de la página: se ven igual, pero ya no se pueden editar ni borrar. Útil antes de enviar un formulario o un documento revisado. El archivo original no se modifica.</p>
    ${batchFilesHtml('flat', 'pdf')}

    <div class="option-group wide" data-step="preview" data-step-title="Lo que se puede aplanar" id="flat-inspect-group">
      <div id="flat-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Qué aplanar</label>
      <div class="option-row" id="flat-what"></div>
      <p class="option-hint" id="flat-hint"></p>
    </div>

    ${batchActionsHtml('flat', 'Aplanar PDFs')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    all:   'Fija los campos de formulario y todas las anotaciones (notas, resaltados, sellos, trazos). Los enlaces siguen funcionando.',
    forms: 'Fija solo los campos de formulario con lo que tengan escrito. Las notas, resaltados y demás anotaciones se conservan editables.',
  };
  const paintHint = () => { document.getElementById('flat-hint').textContent = HINTS[what]; };

  optButtons(document.getElementById('flat-what'), [
    { icon: 'layers',          label: 'Formularios y anotaciones', value: 'all' },
    { icon: 'clipboard-check', label: 'Solo formularios',          value: 'forms' },
  ], what, v => { what = v; paintHint(); }, v => saveModuleConfig('flatten', { what: v }));
  paintHint();

  // ── Revisión de cada PDF ─────────────────────────────────────────────────────
  function renderDetails(d) {
    const rows = [];
    if (d.fields) rows.push({ label: 'Formulario', value: `${d.fields} campo(s)` });
    Object.entries(d.annotations).sort((a, b) => b[1] - a[1])
      .forEach(([type, n]) => rows.push({ label: 'Anotaciones', value: annotationText(type, n) }));
    if (d.links) rows.push({ label: 'Enlaces', value: `${d.links} (se conservan)` });
    if (!d.fields && !totalAnnotations(d)) {
      return `<p class="inspector-clean">${iconLabel('info', 'Este PDF no tiene formularios ni anotaciones: aplanarlo no cambia nada.', 14)}</p>${rows.length ? inspectorTable(rows) : ''}`;
    }
    return `<p class="option-hint">${d.pages} página(s)</p>${inspectorTable(rows)}`;
  }

  function renderSummary(list) {
    const ok = list.filter(x => x.details.ok !== false);
    const fields = ok.reduce((n, x) => n + x.details.fields, 0);
    const annots = ok.reduce((n, x) => n + totalAnnotations(x.details), 0);
    const empty  = ok.filter(x => !x.details.fields && !totalAnnotations(x.details)).length;
    return `<div class="summary-box">${iconLabel('info', `En total: ${fields} campo(s) de formulario y ${annots} anotación(es).${empty ? ` ${empty} PDF(s) no tienen nada que aplanar.` : ''}`, 14)}</div>`;
  }

  const inspector = createFileInspector(document.getElementById('flat-inspect'), {
    load: file => window.api.pdfDetails(file),
    render: renderDetails,
    summary: renderSummary,
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    document.getElementById('flat-inspect-group').style.display = files.length ? '' : 'none';
    inspector.setFiles(files);
  };

  setupBatchTool('flat', {
    moduleId: 'flatten',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: 'Aplanar PDFs',
    busyLabel: 'Aplanando...',
    doneVerb: 'aplanado(s)',
    onChange: syncInspector,
    run: (files, outputDir) => window.api.flattenPdf({ files, what, outputDir }),
  });
  syncInspector([]);
}
