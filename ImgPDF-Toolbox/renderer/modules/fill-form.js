// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/fill-form.js
// Descripción: Módulo «Rellenar formulario»: muestra los campos de un PDF con formulario
//              (texto, casillas, opciones y listas), agrupados por página y con su valor
//              actual, y guarda un PDF nuevo con lo escrito. Opcionalmente lo aplana para que
//              ya no se pueda editar. No reprocesa el contenido de las páginas.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFillForm() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('fill-form', { flatten: false });
  let file = null, fields = [], flatten = cfg.flatten === true;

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
    </div>

    ${outputDirRow('ff')}

    <div class="btn-row">
      <button class="btn-primary" id="run-ff" disabled style="width:auto">Guardar PDF</button>
    </div>
    <div id="ff-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  document.getElementById('ff-flatten').addEventListener('change', e => {
    flatten = e.target.checked;
    saveModuleConfig('fill-form', { flatten });
  });

  // ── Campos ───────────────────────────────────────────────────────────────────
  const fieldId = i => `ff-field-${i}`;

  function controlHtml(f, i) {
    const id = fieldId(i), dis = f.readOnly ? 'disabled' : '';
    const opt = (v, sel) => `<option value="${escapeAttr(v)}"${sel ? ' selected' : ''}>${escapeHtml(v)}</option>`;
    switch (f.type) {
      case 'text':
        return f.multiline
          ? `<textarea class="text-input" id="${id}" rows="3" ${f.maxLength ? `maxlength="${f.maxLength}"` : ''} ${dis}>${escapeHtml(f.value)}</textarea>`
          : `<input type="text" class="text-input" id="${id}" value="${escapeAttr(f.value)}" ${f.maxLength ? `maxlength="${f.maxLength}"` : ''} ${dis}>`;
      case 'checkbox':
        return `<label class="check-row"><input type="checkbox" id="${id}" ${f.value ? 'checked' : ''} ${dis}> Marcada</label>`;
      case 'radio':
        return `<div class="option-row" role="radiogroup" id="${id}">${f.options.map((o, k) => `
          <label class="check-row"><input type="radio" name="${id}" value="${escapeAttr(o)}" ${o === f.value ? 'checked' : ''} ${dis}> ${escapeHtml(o)}</label>`).join('')}
          <label class="check-row"><input type="radio" name="${id}" value="" ${!f.value ? 'checked' : ''} ${dis}> Ninguna</label></div>`;
      case 'dropdown':
        return `<select class="text-input" id="${id}" ${dis}>${opt('', !f.value)}${f.options.map(o => opt(o, o === f.value)).join('')}</select>`;
      case 'list':
        return `<select class="text-input" id="${id}" ${f.multiple ? 'multiple size="4"' : ''} ${dis}>${f.options.map(o => opt(o, f.value.includes(o))).join('')}</select>`;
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

  function renderFields(res) {
    const box = document.getElementById('ff-fields');
    if (!res.fields.length) {
      box.innerHTML = `<p class="inspector-clean">${iconLabel('info', res.skipped
        ? 'Este PDF solo tiene botones o campos de firma digital, que no se llenan aquí.'
        : 'Este PDF no tiene campos de formulario. Para escribir sobre cualquier parte de la página usa «Editar PDF».', 14)}</p>`;
      return;
    }
    const byPage = new Map();
    fields.forEach((f, i) => {
      const key = f.page || 0;
      if (!byPage.has(key)) byPage.set(key, []);
      byPage.get(key).push(`
        <div class="ff-field">
          <label for="${fieldId(i)}" title="${escapeAttr(f.name)}">${escapeHtml(f.label)}${f.readOnly ? ' <span class="option-hint">(solo lectura)</span>' : ''}</label>
          ${controlHtml(f, i)}
        </div>`);
    });
    box.innerHTML = `<p class="option-hint">${res.fields.length} campo(s) en ${res.pages} página(s)${res.skipped ? `; ${res.skipped} botón(es) o firma(s) digital(es) no se llenan aquí` : ''}.</p>` +
      [...byPage.entries()].sort((a, b) => a[0] - b[0]).map(([p, items]) =>
        `<fieldset class="ff-page"><legend>${p ? `Página ${p}` : 'Sin página'}</legend>${items.join('')}</fieldset>`).join('');
  }

  // ── Carga del PDF ────────────────────────────────────────────────────────────
  function reset() {
    file = null; fields = [];
    document.getElementById('ff-file').innerHTML = fileEmptyHtml('pdf');
    document.getElementById('clear-ff').style.display = 'none';
    document.getElementById('ff-fields').innerHTML = '';
    document.getElementById('ff-result').innerHTML = '';
    setBlockVisible('ff-fields-group', false);
    updateRun();
  }

  async function loadFile(path) {
    file = path; fields = [];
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
    document.getElementById('run-ff').disabled = !(file && fields.some(f => !f.readOnly) && state.outputDir && !state.isProcessing);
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
}
