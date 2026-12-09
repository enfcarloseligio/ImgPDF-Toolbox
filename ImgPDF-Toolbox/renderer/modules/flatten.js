// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/flatten.js
// Descripción: Módulo «Aplanar PDF»: convierte los formularios rellenados y, si se elige, las
//              anotaciones (notas, resaltados, sellos, trazos) en parte de la página, para que
//              se vean igual pero ya no se puedan editar ni quitar. Los enlaces se conservan.
//              Antes de procesar muestra cuántos campos y anotaciones tiene cada PDF.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFlatten(ctx = {}) {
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
    <div class="module-title">${icon('layers', 22)} Aplanar PDF</div>
    <p class="module-desc">Fija los formularios rellenados y los comentarios como parte de la página: se ven igual, pero ya no se pueden editar ni borrar. Úsalo antes de enviar un formulario lleno o un documento revisado. El archivo original no se modifica.</p>

    <div class="flat-files-wrap">
      ${batchFilesHtml('flat', 'pdf')}
      <div class="flat-warn" id="flat-warn" role="alert" hidden></div>
    </div>

    <div class="option-group wide" data-step="preview" data-step-title="Lo que se puede aplanar" id="flat-inspect-group">
      <div id="flat-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Qué aplanar</label>
      <div class="option-row" id="flat-what"></div>
      <p class="option-hint" id="flat-hint"></p>
      <div class="flat-scope-note">
        ${icon('info', 14)}
        <span><strong>Qué cambia:</strong> en la copia generada los campos y anotaciones elegidos dejan de ser editables de forma permanente (no se pueden volver a llenar). Los enlaces y el texto seleccionable se conservan.</span>
      </div>
    </div>

    <div class="summary-box flat-summary" id="flat-summary" aria-live="polite"></div>

    ${batchActionsHtml('flat', 'Aplanar PDFs')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    all:   'Fija los campos de formulario y todas las anotaciones (notas, resaltados, sellos, trazos). Los enlaces siguen funcionando.',
    forms: 'Fija solo los campos de formulario con lo que tengan escrito. Las notas, resaltados y demás anotaciones se conservan editables.',
  };

  const runBtn = document.getElementById('run-flat');
  const runLabel = () => {
    const n = batch ? batch.getFiles().length : 0;
    if (!n) return 'Aplanar PDFs';
    return n === 1 ? 'Aplanar 1 PDF' : `Aplanar ${n} PDFs`;
  };

  function paintSummary() {
    const el = document.getElementById('flat-summary');
    const files = batch ? batch.getFiles() : [];
    if (!files.length) {
      el.innerHTML = `<span class="flat-pending-msg">${iconLabel('info', 'Agrega uno o varios PDFs para ver cuántos campos y anotaciones se fijarán (-aplanado.pdf).', 14)}</span>`;
      return;
    }
    const ok = inspector.all().filter(x => x.details.ok !== false);
    const fields = ok.reduce((n, x) => n + (x.details.fields || 0), 0);
    const annots = ok.reduce((n, x) => n + totalAnnotations(x.details), 0);
    const scopeTxt = what === 'all' ? 'formularios y anotaciones' : 'solo formularios';
    const detail = ok.length
      ? ` (${fields} campo(s)${what === 'all' ? ` y ${annots} anotación(es)` : ''})`
      : '';
    el.innerHTML = iconLabel('check-circle',
      `Se aplanará${files.length === 1 ? ' 1 PDF' : `n ${files.length} PDFs`} (${scopeTxt}${detail}). Salida con terminación -aplanado.pdf.`, 14);
  }

  const paintHint = () => {
    document.getElementById('flat-hint').textContent = HINTS[what];
    paintSummary();
  };

  optButtons(document.getElementById('flat-what'), [
    { icon: 'layers',          label: 'Formularios y anotaciones (recomendado)', value: 'all'   },
    { icon: 'clipboard-check', label: 'Solo formularios',                        value: 'forms' },
  ], what, v => { what = v; paintHint(); }, v => saveModuleConfig('flatten', { what: v }));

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
    return `<p class="option-hint">${d.pages} ${d.pages === 1 ? 'página' : 'páginas'}</p>${inspectorTable(rows)}`;
  }

  function renderSummary(list) {
    const ok = list.filter(x => x.details.ok !== false);
    const fields = ok.reduce((n, x) => n + x.details.fields, 0);
    const annots = ok.reduce((n, x) => n + totalAnnotations(x.details), 0);
    const empty  = ok.filter(x => !x.details.fields && !totalAnnotations(x.details)).length;
    return `<div class="summary-box">${iconLabel('info', `En total: ${fields} campo(s) de formulario y ${annots} anotación(es).${empty ? ` ${empty} PDF(s) no tienen nada que aplanar.` : ''}`, 14)}</div>`;
  }

  function paintBlockedWarning() {
    const warn = document.getElementById('flat-warn');
    const failed = inspector.all().filter(x => x.details.ok === false).map(x => x.file);
    if (!failed.length) {
      warn.hidden = true;
      warn.innerHTML = '';
      return;
    }
    warn.hidden = false;
    warn.innerHTML = `<span>${icon('alert', 14)} ${failed.length === 1 ? '1 PDF está protegido o dañado' : `${failed.length} PDFs están protegidos o dañados`} y no se pudo inspeccionar.</span>
      <button type="button" class="btn-secondary btn-sm" id="flat-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 13)}</button>`;
    document.getElementById('flat-goto-unlock')?.addEventListener('click', () =>
      goToModule('pdf-tools', 'unlock', { files: failed }));
  }

  const inspector = createFileInspector(document.getElementById('flat-inspect'), {
    load: file => window.api.pdfDetails(file),
    render: renderDetails,
    summary: renderSummary,
    onLoaded: () => { paintBlockedWarning(); paintSummary(); },
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    setBlockVisible('flat-inspect-group', files.length > 0);
    inspector.setFiles(files);
    if (!state.isProcessing) runBtn.textContent = runLabel();
    paintBlockedWarning();
    paintSummary();
  };

  let batch = null;
  batch = setupBatchTool('flat', {
    moduleId: 'flatten',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel,
    busyLabel: 'Aplanando...',
    doneVerb: 'aplanado(s)',
    onChange: syncInspector,
    run: (files, outputDir) => window.api.flattenPdf({ files, what, outputDir }),
  });

  syncInspector([]);
  paintHint();

  if (ctx.files?.length) batch.addFiles(ctx.files);
}
