// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/pdf-metadata.js
// Descripción: Módulo «Metadatos del PDF»: muestra las propiedades de cada PDF (título, autor,
//              programa, fechas) y las borra todas o edita las elegidas sin reprocesar las
//              páginas. Al editar solo se aplican los campos que el usuario cambia; un campo
//              vaciado quita ese dato.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPdfMetadata(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('pdf-metadata', { mode: 'clear' });
  let mode = ['clear', 'edit'].includes(cfg.mode) ? cfg.mode : 'clear';
  const changes = {};   // Campos editados: clave → valor (vacío = quitar)

  const FIELDS = [
    { key: 'title',        label: 'Título' },
    { key: 'author',       label: 'Autor',                personal: true },
    { key: 'subject',      label: 'Asunto' },
    { key: 'keywords',     label: 'Palabras clave' },
    { key: 'creator',      label: 'Programa de origen',   personal: true },
    { key: 'producer',     label: 'Productor del PDF',    personal: true },
    { key: 'creationDate', label: 'Fecha de creación',    date: true, personal: true },
    { key: 'modDate',      label: 'Fecha de modificación', date: true, personal: true },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('file-info', 22)} Metadatos del PDF</div>
    <p class="module-desc">Revisa qué datos ocultos guarda un PDF (autor, programa usado, fechas y bloque XMP) y bórralos antes de compartir o corrígelos sin tocar las páginas. El archivo original no se modifica.</p>

    <div class="pmd-files-wrap">
      ${batchFilesHtml('pmeta', 'pdf')}
      <div class="pmd-warn" id="pmd-warn" role="alert" hidden></div>
    </div>

    <div class="option-group wide" data-step="preview" data-step-title="Lo que guarda cada PDF" id="pmeta-inspect-group">
      <div id="pmeta-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Qué hacer</label>
      <div class="option-row" id="pmeta-mode"></div>
      <p class="option-hint" id="pmeta-hint"></p>
      <div id="pmeta-pdfa"></div>
    </div>

    <div class="option-group wide" id="pmeta-edit">
      <label>Nuevos valores</label>
      <div class="meta-form">
        ${FIELDS.map(f => `
          <label class="meta-field" data-field="${f.key}">
            <span>${f.label}</span>
            <input type="${f.date ? 'datetime-local' : 'text'}" class="num-input" data-key="${f.key}" spellcheck="false">
          </label>`).join('')}
      </div>
      <p class="option-hint">Solo se aplican los campos que cambies (quedan marcados). Si vacías uno, ese dato se quita. Con varios PDFs, los campos muestran el valor solo si es igual en todos.</p>
      <button class="btn-secondary btn-sm" id="pmeta-reset" type="button" style="width:auto;align-self:flex-start">Descartar cambios</button>
    </div>

    <div class="summary-box pmd-summary" id="pmd-summary" aria-live="polite"></div>

    ${batchActionsHtml('pmeta', 'Borrar metadatos')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    clear: 'Quita título, autor, asunto, palabras clave, programas usados, fechas y bloque XMP. Las páginas no cambian. Recomendado antes de compartir un documento.',
    edit:  'Cambia solo los datos que edites abajo y conserva los demás.',
  };
  const runBtn = document.getElementById('run-pmeta');
  const runLabel = () => {
    const n = batch ? batch.getFiles().length : 0;
    if (!n) return mode === 'clear' ? 'Borrar metadatos' : 'Guardar metadatos';
    const suf = n === 1 ? '1 PDF' : `${n} PDFs`;
    return mode === 'clear' ? `Borrar metadatos de ${suf}` : `Guardar metadatos en ${suf}`;
  };

  function paintSummary() {
    const el = document.getElementById('pmd-summary');
    const files = batch ? batch.getFiles() : [];
    if (!files.length) {
      el.innerHTML = `<span class="pmd-pending-msg">${iconLabel('info', 'Agrega uno o varios PDFs para revisar sus metadatos antes de procesarlos.', 14)}</span>`;
      return;
    }
    const list = inspector.all();
    const ok = list.filter(x => x.details.ok !== false);
    if (mode === 'clear') {
      const withPersonal = ok.filter(x => x.details.hasXmp || FIELDS.some(f => f.personal && x.details.metadata[f.key])).length;
      el.innerHTML = iconLabel('check-circle',
        `Se guardará una copia limpia de ${files.length === 1 ? '1 PDF' : `${files.length} PDFs`} sin metadatos ni bloque XMP${withPersonal ? ` (${withPersonal} exponen autor, programa o fechas)` : ''}.`, 14);
    } else {
      const editedCount = Object.keys(changes).length;
      el.innerHTML = editedCount
        ? iconLabel('check-circle', `Se aplicará${editedCount === 1 ? ' 1 campo modificado' : `n ${editedCount} campos modificados`} en ${files.length === 1 ? '1 PDF' : `${files.length} PDFs`}.`, 14)
        : `<span class="pmd-pending-msg">${iconLabel('info', 'Modifica al menos un campo arriba para habilitar el guardado.', 14)}</span>`;
    }
  }

  function paintMode() {
    document.getElementById('pmeta-hint').textContent = HINTS[mode];
    document.getElementById('pmeta-edit').style.display = mode === 'edit' ? '' : 'none';
    if (!state.isProcessing) runBtn.textContent = runLabel();
    paintPdfaWarning();
    paintSummary();
    if (batch) batch.sync();
  }

  // ── Revisión de cada PDF ─────────────────────────────────────────────────────
  const formatDate = iso => (iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '');

  function renderDetails(d) {
    const rows = FIELDS
      .filter(f => d.metadata[f.key])
      .map(f => ({
        label: f.label,
        value: f.date ? formatDate(d.metadata[f.key]) : d.metadata[f.key],
        warn: f.key === 'author',
      }));
    if (d.hasXmp) rows.push({ label: 'Bloque XMP', value: d.pdfa ? `Sí (declara PDF/A-${d.pdfa})` : 'Sí (puede repetir autor, programa y fechas)' });
    const header = d.pages ? `<p class="option-hint">${d.pages} ${d.pages === 1 ? 'página' : 'páginas'}</p>` : '';
    return rows.length
      ? `${header}${inspectorTable(rows)}`
      : `${header}<p class="inspector-clean">${iconLabel('check-circle', 'Este PDF no guarda metadatos.', 14)}</p>`;
  }

  function renderSummary(list) {
    const ok = list.filter(x => x.details.ok !== false);
    const withAuthor = ok.filter(x => x.details.metadata.author).length;
    const withApp = ok.filter(x => x.details.metadata.creator || x.details.metadata.producer).length;
    const withAny = ok.filter(x => x.details.hasXmp || FIELDS.some(f => x.details.metadata[f.key])).length;
    const extras = [];
    if (withAuthor) extras.push(`${withAuthor} con autor`);
    if (withApp) extras.push(`${withApp} con programa usado`);
    return `<div class="summary-box">${iconLabel('info', `${withAny} de ${list.length} PDF(s) revisados tienen metadatos${extras.length ? ` (${extras.join(', ')})` : ''}.`, 14)}</div>`;
  }

  function paintPdfaWarning() {
    const pdfa = inspector.all().filter(x => x.details.pdfa);
    document.getElementById('pmeta-pdfa').innerHTML = pdfa.length
      ? `<div class="summary-box warn-box">${iconLabel('alert', `${pdfa.length === 1 ? escapeHtml(basename(pdfa[0].file)) + ' es' : pdfa.length + ' PDFs son'} PDF/A: al cambiar o borrar sus metadatos deja${pdfa.length === 1 ? '' : 'n'} de cumplir el estándar. Si lo necesitas, vuelve a convertirlo en Estándares.`, 14)}</div>`
      : '';
  }

  function paintBlockedWarning() {
    const warn = document.getElementById('pmd-warn');
    const failed = inspector.all().filter(x => x.details.ok === false).map(x => x.file);
    if (!failed.length) {
      warn.hidden = true;
      warn.innerHTML = '';
      return;
    }
    warn.hidden = false;
    warn.innerHTML = `<span>${icon('alert', 14)} ${failed.length === 1 ? '1 PDF está protegido o dañado' : `${failed.length} PDFs están protegidos o dañados`} y no se pudieron leer sus metadatos.</span>
      <button type="button" class="btn-secondary btn-sm" id="pmd-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 13)}</button>`;
    document.getElementById('pmd-goto-unlock')?.addEventListener('click', () =>
      goToModule('pdf-tools', 'unlock', { files: failed }));
  }

  // Rellena el formulario con los valores comunes a todos los PDFs, sin pisar lo editado
  function fillForm() {
    const list = inspector.all().filter(x => x.details.ok !== false);
    ws.querySelectorAll('#pmeta-edit [data-key]').forEach(input => {
      const key = input.dataset.key;
      if (key in changes) return;
      const values = [...new Set(list.map(x => x.details.metadata[key] || ''))];
      const field = FIELDS.find(f => f.key === key);
      const common = values.length === 1 ? values[0] : '';
      input.value = field.date ? isoToLocalInput(common) : common;
      input.placeholder = values.length > 1 ? '(distinto en cada PDF)' : '';
    });
  }

  const inspector = createFileInspector(document.getElementById('pmeta-inspect'), {
    load: file => window.api.pdfDetails(file),
    render: renderDetails,
    summary: renderSummary,
    onLoaded: () => { fillForm(); paintPdfaWarning(); paintBlockedWarning(); paintSummary(); },
  });

  // ── Edición ──────────────────────────────────────────────────────────────────
  // Fecha ISO → valor de <input type="datetime-local"> en hora local.
  function isoToLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  ws.querySelectorAll('#pmeta-edit [data-key]').forEach(input => input.addEventListener('input', () => {
    const key = input.dataset.key;
    // Las fechas locales se envían como ISO para que el proceso principal no dependa de la zona
    changes[key] = input.type === 'datetime-local' && input.value ? new Date(input.value).toISOString() : input.value.trim();
    input.closest('.meta-field').classList.add('is-dirty');
    paintSummary();
    batch.sync();
  }));

  document.getElementById('pmeta-reset').addEventListener('click', () => {
    Object.keys(changes).forEach(k => delete changes[k]);
    ws.querySelectorAll('.meta-field.is-dirty').forEach(el => el.classList.remove('is-dirty'));
    fillForm();
    paintSummary();
    batch.sync();
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    setBlockVisible('pmeta-inspect-group', files.length > 0);
    inspector.setFiles(files);
    if (!state.isProcessing) runBtn.textContent = runLabel();
    paintBlockedWarning();
    paintSummary();
  };

  let batch = null;
  batch = setupBatchTool('pmeta', {
    moduleId: 'pdf-metadata',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel,
    busyLabel: 'Guardando...',
    doneVerb: 'guardado(s)',
    canRun: () => mode === 'clear' || Object.keys(changes).length > 0,
    onChange: syncInspector,
    run: (files, outputDir) => window.api.pdfMetadata({ files, mode, changes: { ...changes }, outputDir }),
  });

  optButtons(document.getElementById('pmeta-mode'), [
    { icon: 'trash',   label: 'Borrar todo (recomendado para compartir)', value: 'clear' },
    { icon: 'sliders', label: 'Editar campos',                            value: 'edit'  },
  ], mode, v => { mode = v; paintMode(); }, v => saveModuleConfig('pdf-metadata', { mode: v }));

  syncInspector([]);
  paintMode();

  if (ctx.files?.length) batch.addFiles(ctx.files);
}
