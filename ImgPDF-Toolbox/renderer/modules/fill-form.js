// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/fill-form.js
// Descripción: Módulo «Rellenar formulario»: muestra los campos de un PDF con formulario
//              (texto, casillas, opciones y listas), agrupados por página y con su valor
//              actual, y guarda un PDF nuevo con lo escrito. Opcionalmente lo aplana para que
//              ya no se pueda editar. No reprocesa el contenido de las páginas.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFillForm(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('fill-form', { flatten: false });
  let file = null, fields = [], flatten = cfg.flatten === true;
  let lastRes = null;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module module-ff">
    <div class="module-title">${icon('form',22)} Rellenar formulario</div>
    <p class="module-desc">Llena los campos de un PDF con formulario (solicitudes, registros, constancias) sin imprimirlo. Se guarda un PDF nuevo; el original no se modifica.</p>

    ${fileZoneHtml({ zone: 'zone-ff', pick: 'pick-ff', clear: 'clear-ff', list: 'ff-file', kind: 'pdf', multiple: false })}

    <div class="option-group wide" data-step="preview" data-step-title="Campos del formulario" id="ff-fields-group">
      <div id="ff-fields"></div>
    </div>

    <div class="option-group wide">
      <label>Al guardar</label>
      <label class="check-row"><input type="checkbox" id="ff-flatten" ${flatten ? 'checked' : ''}> Aplanar: fijar lo escrito como parte de la página (ya no se podrá editar)</label>
      <p class="option-hint">Aplana si vas a enviar el formulario terminado. Si quieres seguir editándolo después, déjalo sin marcar.</p>
      <p class="ff-flatten-warn" id="ff-flatten-warn" ${flatten ? '' : 'hidden'}>${iconLabel('alert', 'El PDF guardado ya no tendrá campos editables. Tu archivo original no se modifica.', 14)}</p>
    </div>

    ${outputDirRow('ff')}

    <div class="btn-row">
      <button type="button" class="btn-primary" id="run-ff" disabled style="width:auto">Guardar PDF</button>
      <button type="button" class="btn-secondary" id="goto-ff-create" style="width:auto">${iconLabel('arrow-right', 'Ir a Crear formulario')}</button>
      <span class="action-hint" id="ff-hint" aria-live="polite"></span>
    </div>
    <div id="ff-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  document.getElementById('ff-flatten').addEventListener('change', e => {
    flatten = e.target.checked;
    document.getElementById('ff-flatten-warn').hidden = !flatten;
    saveModuleConfig('fill-form', { flatten });
  });

  document.getElementById('goto-ff-create').addEventListener('click', () => {
    goToModule('pdf-tools', 'create-form', file ? { files: [file] } : {});
  });

  const fieldsBox = document.getElementById('ff-fields');
  fieldsBox.addEventListener('input', e => {
    if (e.target.id === 'ff-search') return;
    updateSummary();
  });
  fieldsBox.addEventListener('change', e => {
    if (e.target.id === 'ff-page-filter') return;
    if (e.target.type === 'checkbox' && e.target.id.startsWith('ff-field-')) {
      const st = document.getElementById(`${e.target.id}-state`);
      if (st) st.textContent = e.target.checked ? 'Marcada' : 'Sin marcar';
    }
    updateSummary();
  });

  // ── Etiquetas legibles y utilidades ──────────────────────────────────────────
  const fieldId = i => `ff-field-${i}`;
  const labelId = i => `ff-lbl-${i}`;

  // Convierte nombres internos («fechaNacimiento», «correo_electronico», «nombre») en etiquetas legibles
  function humanizeLabel(raw) {
    const clean = String(raw || '')
      .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 'Campo';
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  function normSearch(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function controlHtml(f, i) {
    const id = fieldId(i), lbl = labelId(i);
    const dis = f.readOnly ? 'disabled aria-readonly="true"' : '';
    const req = f.required ? 'aria-required="true"' : '';
    const opt = (v, sel, text = v) => `<option value="${escapeAttr(v)}"${sel ? ' selected' : ''}>${escapeHtml(text)}</option>`;
    switch (f.type) {
      case 'text': {
        const hint = f.maxLength ? `<p class="option-hint ff-field-hint">Máximo ${f.maxLength} caracteres.</p>` : '';
        const input = f.multiline
          ? `<textarea class="text-input" id="${id}" rows="3" ${f.maxLength ? `maxlength="${f.maxLength}"` : ''} ${req} ${dis}>${escapeHtml(f.value)}</textarea>`
          : `<input type="text" class="text-input" id="${id}" value="${escapeAttr(f.value)}" ${f.maxLength ? `maxlength="${f.maxLength}"` : ''} ${req} ${dis}>`;
        return `<div class="ff-control">${input}${hint}</div>`;
      }
      case 'checkbox':
        return `<div class="ff-control"><label class="check-row ff-check-row" for="${id}"><input type="checkbox" id="${id}" aria-labelledby="${lbl} ${id}-state" ${f.value ? 'checked' : ''} ${req} ${dis}> <span class="ff-check-state" id="${id}-state">${f.value ? 'Marcada' : 'Sin marcar'}</span></label></div>`;
      case 'radio':
        return `<div class="ff-control"><div class="option-row ff-radiogroup" role="radiogroup" id="${id}" aria-labelledby="${lbl}" ${req}>${f.options.map(o => `
          <label class="check-row ff-radio-opt"><input type="radio" name="${id}" value="${escapeAttr(o)}" ${o === f.value ? 'checked' : ''} ${dis}> ${escapeHtml(o)}</label>`).join('')}
          <label class="check-row ff-radio-opt ff-radio-none"><input type="radio" name="${id}" value="" ${!f.value ? 'checked' : ''} ${dis}> Ninguna</label></div></div>`;
      case 'dropdown':
        if (f.editable) {
          return `<div class="ff-control"><input type="text" class="text-input" id="${id}" list="${id}-opts" value="${escapeAttr(f.value)}" placeholder="Elige o escribe una opción" ${req} ${dis}><datalist id="${id}-opts">${f.options.map(o => `<option value="${escapeAttr(o)}"></option>`).join('')}</datalist></div>`;
        }
        return `<div class="ff-control"><select class="text-input" id="${id}" ${req} ${dis}>${opt('', !f.value, '— Seleccionar —')}${f.options.map(o => opt(o, o === f.value)).join('')}</select></div>`;
      case 'list': {
        const hint = f.multiple ? '<p class="option-hint ff-field-hint">Mantén pulsada la tecla Ctrl para elegir varias opciones.</p>' : '';
        return `<div class="ff-control"><select class="text-input" id="${id}" ${f.multiple ? 'multiple size="4"' : ''} ${req} ${dis}>${f.options.map(o => opt(o, f.value.includes(o))).join('')}</select>${hint}</div>`;
      }
      default:
        return '';
    }
  }

  function readValue(f, i) {
    const el = document.getElementById(fieldId(i));
    if (!el) return undefined;
    if (f.type === 'checkbox') return el.checked;
    if (f.type === 'radio') return el.querySelector('input:checked')?.value || '';
    if (f.type === 'list') return [...el.selectedOptions].map(o => o.value);
    return el.value;
  }

  function hasValue(f, i) {
    const v = readValue(f, i);
    if (typeof v === 'boolean') return v;
    if (Array.isArray(v)) return v.length > 0;
    return String(v || '').trim().length > 0;
  }

  function updateSummary() {
    const el = document.getElementById('ff-summary');
    if (!el || !lastRes) return;
    const filled = fields.filter((f, i) => hasValue(f, i)).length;
    const roCount = fields.filter(f => f.readOnly).length;
    const extras = [];
    if (filled) extras.push(`${filled} con valor`);
    if (roCount) extras.push(`${roCount} de solo lectura`);
    if (lastRes.skipped) extras.push(`${lastRes.skipped} botón(es) o firma(s) digital(es) no se llenan aquí`);
    el.textContent = `${lastRes.fields.length} campo(s) en ${lastRes.pages} página(s)${extras.length ? ` · ${extras.join(' · ')}` : ''}.`;
  }

  function applyFilter() {
    const q = normSearch(document.getElementById('ff-search')?.value || '');
    const pageVal = document.getElementById('ff-page-filter')?.value || 'all';
    let shown = 0;
    document.querySelectorAll('#ff-fields .ff-page').forEach(fs => {
      const pageMatch = pageVal === 'all' || fs.dataset.page === pageVal;
      let pageShown = 0;
      fs.querySelectorAll('.ff-field').forEach(row => {
        const textMatch = !q || row.dataset.search.includes(q);
        const visible = pageMatch && textMatch;
        row.hidden = !visible;
        if (visible) { pageShown++; shown++; }
      });
      fs.hidden = pageShown === 0;
    });
    const empty = document.getElementById('ff-filter-empty');
    if (empty) empty.hidden = shown > 0;
    const count = document.getElementById('ff-filter-count');
    if (count) count.textContent = (q || pageVal !== 'all') ? `Mostrando ${shown} de ${fields.length}` : '';
  }

  function renderFields(res) {
    const box = document.getElementById('ff-fields');
    if (!res.fields.length) {
      box.innerHTML = `<div class="ff-empty-state">
        <p class="inspector-clean">${iconLabel('info', res.skipped
          ? 'Este PDF solo tiene botones o campos de firma digital, que no se llenan aquí.'
          : 'Este PDF no tiene campos de formulario. Puedes escribir encima con Editar PDF o agregar campos para llenar con Crear formulario.', 14)}</p>
        <div class="btn-row ff-empty-actions">
          <button type="button" class="btn-secondary btn-sm" id="ff-empty-edit">${iconLabel('edit-pdf', 'Abrir en Editar PDF', 14)}</button>
          <button type="button" class="btn-secondary btn-sm" id="ff-empty-create">${iconLabel('form-create', 'Agregar campos en Crear formulario', 14)}</button>
        </div>
      </div>`;
      document.getElementById('ff-empty-edit')?.addEventListener('click', () => goToModule('pdf-tools', 'edit-pdf', { files: [file] }));
      document.getElementById('ff-empty-create')?.addEventListener('click', () => goToModule('pdf-tools', 'create-form', { files: [file] }));
      return;
    }

    const byPage = new Map();
    const hasRequired = fields.some(f => f.required);
    fields.forEach((f, i) => {
      const key = f.page || 0;
      if (!byPage.has(key)) byPage.set(key, []);
      const readable = humanizeLabel(f.label);
      const searchKey = escapeAttr(normSearch(`${readable} ${f.label} ${f.name}`));
      const reqMark = f.required ? ' <span class="ff-req" aria-hidden="true">*</span><span class="sr-only"> (obligatorio)</span>' : '';
      const roBadge = f.readOnly ? ' <span class="ff-badge-ro">Solo lectura</span>' : '';
      const titleAttr = `title="Campo: ${escapeAttr(f.name)}"`;
      const isGrouped = f.type === 'radio' || f.type === 'checkbox';
      const labelEl = isGrouped
        ? `<span class="ff-label" id="${labelId(i)}" ${titleAttr}>${escapeHtml(readable)}${reqMark}${roBadge}</span>`
        : `<label class="ff-label" for="${fieldId(i)}" ${titleAttr}>${escapeHtml(readable)}${reqMark}${roBadge}</label>`;
      byPage.get(key).push(`
        <div class="ff-field${f.readOnly ? ' is-readonly' : ''}" data-search="${searchKey}">
          ${labelEl}
          ${controlHtml(f, i)}
        </div>`);
    });

    const sortedPages = [...byPage.entries()].sort((a, b) => a[0] - b[0]);
    const pageFilterHtml = sortedPages.length > 1
      ? `<label for="ff-page-filter" class="sr-only">Filtrar por página</label>
         <select id="ff-page-filter" class="text-input ff-page-filter">
           <option value="all">Todas las páginas (${sortedPages.length})</option>
           ${sortedPages.map(([p, items]) => `<option value="${p}">${p ? `Página ${p}` : 'Sin página'} (${items.length})</option>`).join('')}
         </select>`
      : '';

    const toolbarHtml = `<div class="ff-toolbar">
      <div class="ff-search-wrap">
        <label for="ff-search" class="sr-only">Buscar campo</label>
        <span class="ff-search-icon" aria-hidden="true">${icon('search', 14)}</span>
        <input type="search" id="ff-search" class="text-input ff-search" placeholder="Buscar campo por nombre…">
      </div>
      ${pageFilterHtml}
      <span class="option-hint ff-filter-count" id="ff-filter-count" aria-live="polite"></span>
    </div>`;

    box.innerHTML = `<div class="ff-meta-bar">
        <p class="option-hint" id="ff-summary"></p>
        ${hasRequired ? '<p class="option-hint ff-req-legend"><span class="ff-req" aria-hidden="true">*</span> Campo obligatorio</p>' : ''}
      </div>
      ${toolbarHtml}
      <div class="ff-filter-empty" id="ff-filter-empty" hidden>
        <p class="option-hint">Ningún campo coincide con el filtro actual.</p>
        <button type="button" class="btn-secondary btn-sm" id="ff-filter-reset">Mostrar todos los campos</button>
      </div>` +
      sortedPages.map(([p, items]) =>
        `<fieldset class="ff-page" data-page="${p}"><legend>${p ? `Página ${p}` : 'Sin página'} · ${items.length} campo(s)</legend>${items.join('')}</fieldset>`).join('');

    updateSummary();

    document.getElementById('ff-search')?.addEventListener('input', applyFilter);
    document.getElementById('ff-page-filter')?.addEventListener('change', applyFilter);
    document.getElementById('ff-filter-reset')?.addEventListener('click', () => {
      const s = document.getElementById('ff-search'); if (s) s.value = '';
      const pf = document.getElementById('ff-page-filter'); if (pf) pf.value = 'all';
      applyFilter();
      s?.focus();
    });
  }

  // ── Carga del PDF ────────────────────────────────────────────────────────────
  function reset() {
    file = null; fields = []; lastRes = null;
    document.getElementById('ff-file').innerHTML = fileEmptyHtml('pdf');
    document.getElementById('clear-ff').style.display = 'none';
    document.getElementById('ff-fields').innerHTML = '';
    document.getElementById('ff-result').innerHTML = '';
    setBlockVisible('ff-fields-group', false);
    updateRun();
  }

  async function loadFile(path) {
    file = path; fields = []; lastRes = null;
    await checkDefaultOutputDir(file, 'ff-path');
    document.getElementById('clear-ff').style.display = 'inline-block';
    document.getElementById('ff-result').innerHTML = '';
    document.getElementById('ff-file').innerHTML = `
      <div class="file-item">
        <span class="file-name">${icon('file',14)} ${escapeHtml(basename(file))}</span>
        <button class="file-remove" id="rm-ff" type="button" aria-label="Quitar ${escapeAttr(basename(file))}">${icon('close',14)}</button>
      </div>`;
    document.getElementById('rm-ff').addEventListener('click', reset);
    setBlockVisible('ff-fields-group', true);
    document.getElementById('ff-fields').innerHTML = `<p class="option-hint">${iconLabel('loader', 'Leyendo el formulario…', 14)}</p>`;
    const res = await window.api.pdfFormFields(file);
    if (file !== path) return;
    if (!res.ok) {
      document.getElementById('ff-fields').innerHTML = `<p class="text-error">${iconLabel('x-circle', escapeHtml(res.error), 14)}</p>`;
      updateRun();
      return;
    }
    lastRes = res;
    fields = res.fields;
    renderFields(res);
    updateRun();
  }

  document.getElementById('pick-ff').addEventListener('click', async () => {
    const [picked] = await pickFiles('pdf');
    if (picked) loadFile(picked);
  });
  document.getElementById('clear-ff').addEventListener('click', reset);
  document.getElementById('ff-pick').addEventListener('click', () => pickOutputDir('ff-path').then(updateRun));
  bindDragDrop('zone-ff', FILE_KINDS.pdf.extensions, dropped => { if (dropped.length) loadFile(dropped[0]); });

  function updateRun() {
    const canRun = Boolean(file && fields.some(f => !f.readOnly) && state.outputDir && !state.isProcessing);
    document.getElementById('run-ff').disabled = !canRun;
    const hint = document.getElementById('ff-hint');
    if (!hint) return;
    if (state.isProcessing || canRun) hint.textContent = '';
    else if (!file) hint.textContent = 'Selecciona un PDF con formulario para empezar.';
    else if (!fields.length) hint.textContent = 'Este PDF no tiene campos para rellenar.';
    else if (!fields.some(f => !f.readOnly)) hint.textContent = 'Todos los campos del formulario son de solo lectura.';
    else if (!state.outputDir) hint.textContent = 'Elige una carpeta de salida para guardar.';
  }

  // ── Guardado ─────────────────────────────────────────────────────────────────
  document.getElementById('run-ff').addEventListener('click', async () => {
    const values = {};
    fields.forEach((f, i) => { if (!f.readOnly) values[f.name] = readValue(f, i); });
    setProcessing(true);
    const btn = document.getElementById('run-ff');
    btn.disabled = true; btn.textContent = 'Guardando...';
    let res;
    try { res = await window.api.pdfFormFill({ file, values, flatten, outputDir: state.outputDir }); }
    catch (e) { res = { ok: false, error: errorText(e) }; }
    window.api.playBeep();

    document.getElementById('ff-result').innerHTML = res.ok
      ? resultBox('success', flatten ? 'Formulario guardado y aplanado' : 'Formulario guardado', [`${icon('file',14)} ${escapeHtml(basename(res.out))} (${formatBytes(res.sizeAfter)})`], true)
        + (res.problems.length ? resultBox('warning', `${res.problems.length} campo(s) sin guardar`, res.problems.map(escapeHtml)) : '')
      : resultBox('error', 'No se pudo guardar el formulario', [escapeHtml(res.error)]);
    if (res.ok) notify.success('Formulario guardado.'); else notify.error(res.error);

    setProcessing(false);
    btn.textContent = 'Guardar PDF';
    updateRun();
  });

  reset();
  if (ctx.files?.length) loadFile(ctx.files[0]);
}
