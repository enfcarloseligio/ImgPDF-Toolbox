// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/pdf-metadata.js
// Descripción: Módulo «Metadatos del PDF»: muestra las propiedades de cada PDF (título, autor,
//              programa, fechas) y las borra todas o edita las elegidas sin reprocesar las
//              páginas. Al editar solo se aplican los campos que el usuario cambia; un campo
//              vaciado quita ese dato.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPdfMetadata() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('pdf-metadata', { mode: 'clear' });
  let mode = ['clear', 'edit'].includes(cfg.mode) ? cfg.mode : 'clear';
  const changes = {};   // Campos editados: clave → valor (vacío = quitar)

  const FIELDS = [
    { key: 'title',        label: 'Título' },
    { key: 'author',       label: 'Autor' },
    { key: 'subject',      label: 'Asunto' },
    { key: 'keywords',     label: 'Palabras clave' },
    { key: 'creator',      label: 'Programa de origen' },
    { key: 'producer',     label: 'Productor del PDF' },
    { key: 'creationDate', label: 'Fecha de creación',    date: true },
    { key: 'modDate',      label: 'Fecha de modificación', date: true },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('file-info',22)} Metadatos del PDF</div>
    <p class="module-desc">Revisa qué datos guarda un PDF sobre quién lo hizo y con qué programa, y bórralos o corrígelos sin tocar las páginas. El archivo original no se modifica.</p>
    ${batchFilesHtml('pmeta', 'pdf')}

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

    ${batchActionsHtml('pmeta', 'Borrar metadatos')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    clear: 'Quita el título, el autor, el asunto, las palabras clave, los programas usados, las fechas y el bloque XMP. Las páginas no cambian.',
    edit:  'Cambia solo los datos que edites abajo y conserva los demás.',
  };
  const runBtn = document.getElementById('run-pmeta');
  const runLabel = () => (mode === 'clear' ? 'Borrar metadatos' : 'Guardar metadatos');

  function paintMode() {
    document.getElementById('pmeta-hint').textContent = HINTS[mode];
    document.getElementById('pmeta-edit').style.display = mode === 'edit' ? '' : 'none';
    if (!state.isProcessing) runBtn.textContent = runLabel();
    paintPdfaWarning();
    batch.sync();
  }

  // ── Revisión de cada PDF ─────────────────────────────────────────────────────
  const formatDate = iso => (iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '');

  function renderDetails(d) {
    const rows = FIELDS
      .filter(f => d.metadata[f.key])
      .map(f => ({ label: f.label, value: f.date ? formatDate(d.metadata[f.key]) : d.metadata[f.key], warn: f.key === 'author' }));
    if (d.hasXmp) rows.push({ label: 'Bloque XMP', value: d.pdfa ? `Sí (declara PDF/A-${d.pdfa})` : 'Sí (puede repetir estos datos)' });
    return rows.length
      ? inspectorTable(rows)
      : `<p class="inspector-clean">${iconLabel('check-circle', 'Este PDF no guarda metadatos.', 14)}</p>`;
  }

  function renderSummary(list) {
    const ok = list.filter(x => x.details.ok !== false);
    const withAuthor = ok.filter(x => x.details.metadata.author).length;
    const withAny = ok.filter(x => x.details.hasXmp || FIELDS.some(f => x.details.metadata[f.key])).length;
    return `<div class="summary-box">${iconLabel('info', `${withAny} de ${list.length} PDF(s) revisados tienen metadatos${withAuthor ? `; ${withAuthor} indican un autor` : ''}.`, 14)}</div>`;
  }

  function paintPdfaWarning() {
    const pdfa = inspector.all().filter(x => x.details.pdfa);
    document.getElementById('pmeta-pdfa').innerHTML = pdfa.length
      ? `<div class="summary-box warn-box">${iconLabel('alert', `${pdfa.length === 1 ? basename(pdfa[0].file) + ' es' : pdfa.length + ' PDFs son'} PDF/A: al cambiar o borrar sus metadatos deja${pdfa.length === 1 ? '' : 'n'} de cumplir el estándar. Si lo necesitas, vuelve a convertirlo en Estándares.`, 14)}</div>`
      : '';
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
    onLoaded: () => { fillForm(); paintPdfaWarning(); },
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
    batch.sync();
  }));

  document.getElementById('pmeta-reset').addEventListener('click', () => {
    Object.keys(changes).forEach(k => delete changes[k]);
    ws.querySelectorAll('.meta-field.is-dirty').forEach(el => el.classList.remove('is-dirty'));
    fillForm();
    batch.sync();
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    document.getElementById('pmeta-inspect-group').style.display = files.length ? '' : 'none';
    inspector.setFiles(files);
  };

  const batch = setupBatchTool('pmeta', {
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
    { icon: 'trash',  label: 'Borrar todo',   value: 'clear' },
    { icon: 'sliders', label: 'Editar campos', value: 'edit' },
  ], mode, v => { mode = v; paintMode(); }, v => saveModuleConfig('pdf-metadata', { mode: v }));

  syncInspector([]);
  paintMode();
}
