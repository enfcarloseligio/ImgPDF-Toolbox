// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/create-form.js
// Descripción: Módulo «Crear formulario»: coloca sobre las páginas de un PDF campos para
//              llenar (respuesta corta o larga, casillas de opción múltiple, botones de opción
//              única agrupados y listas desplegables). Reutiliza el visor, las sesiones y el
//              autoguardado de core/page-tool.js con el editor en modo «items»; al guardar,
//              src/pdf-form-builder.js los convierte en campos reales del PDF, que se llenan
//              en «Rellenar formulario» o en cualquier lector.
// ═════════════════════════════════════════════════════════════════════════════

// ── Herramientas y valores por omisión ───────────────────────────────────────

// type es el tipo de campo que se guarda; prefix, la base del nombre automático
const FORM_TOOLS = [
  { id: 'select',  label: 'Seleccionar',      icon: 'tool-select',    hint: 'Seleccionar, mover o ajustar campos existentes' },
  { id: 'short',   label: 'Respuesta corta',  icon: 'field-text',     type: 'ftext',   prefix: 'Respuesta',  clickSize: { w: 0.3, h: 0.028 }, hint: 'Campo de texto de una sola línea' },
  { id: 'long',    label: 'Respuesta larga',  icon: 'field-textarea', type: 'ftext',   prefix: 'Comentario', clickSize: { w: 0.6, h: 0.1 },   hint: 'Cuadro de texto de varias líneas' },
  { id: 'check',   label: 'Casilla',          icon: 'field-checkbox', type: 'fcheck',  prefix: 'Casilla',    square: 0.022,                  hint: 'Casilla: permite marcar varias respuestas (opción múltiple)' },
  { id: 'radio',   label: 'Opción única',     icon: 'field-radio',    type: 'fradio',  prefix: 'Grupo',      square: 0.022,                  hint: 'Opción única: botones en grupo donde solo se puede elegir uno' },
  { id: 'list',    label: 'Lista',            icon: 'field-select',   type: 'fselect', prefix: 'Lista',      clickSize: { w: 0.3, h: 0.028 }, hint: 'Lista desplegable para elegir una opción' },
];

const FORM_LOOK = { required: false, border: '#000000', background: 'none' };
const FORM_DEFAULTS = {
  short: { ...FORM_LOOK, multiline: false, fontSize: 0, maxLength: 0 },
  long:  { ...FORM_LOOK, multiline: true, fontSize: 0, maxLength: 0 },
  check: { ...FORM_LOOK, checked: false },
  radio: { ...FORM_LOOK, checked: false },
  list:  { ...FORM_LOOK, options: ['Opción 1', 'Opción 2', 'Opción 3'], editable: false },
};

const FORM_SWATCHES = {
  border:     [['#000000', 'Negro'], ['#6B7280', 'Gris'], ['#1E3A8A', 'Azul tinta']],
  background: [['#FFFFFF', 'Blanco'], ['#EEF4FF', 'Azul claro'], ['#FEF9C3', 'Amarillo claro']],
};

// Colores de referencia visual en el visor para distinguir grupos de opción única (no se exportan al PDF)
const RADIO_GROUP_COLORS = ['#0A66C2', '#0F766E', '#7C3AED', '#B45309', '#BE185D'];

async function renderCreateForm(ctx = {}) {
  // ── Estado del módulo ────────────────────────────────────────────────────────
  const cfg = await loadModuleConfig('create-form-style', {});
  const defaults = Object.fromEntries(Object.entries(FORM_DEFAULTS).map(([k, v]) => [k, { ...v, ...(cfg[k] || {}) }]));
  let showLabels = cfg.showLabels !== false;
  let tool = 'select';
  let ctrl = null;
  let panelFor = null;
  let radioGroup = null;   // grupo al que se suman los siguientes botones de opción única

  const saveStyle = () => saveModuleConfig('create-form-style', { ...defaults, showLabels });

  return renderPageTool(ctx, {
    // ── Identidad ──────────────────────────────────────────────────────────────
    id: 'pform', api: 'pform', progress: 'create-form', pdfOnly: true,
    title: 'Crear formulario', titleIcon: 'form-create', previewTitle: 'Página',
    vectorExport: true, workDpi: 150,

    // ── Textos ─────────────────────────────────────────────────────────────────
    description: () => 'Agrega a un PDF campos para llenar: respuesta corta o larga, casillas (varias respuestas), opción única (una por grupo) y listas. Se guardan como campos reales del PDF. Tu avance se guarda solo.',
    itemNoun: 'campo(s)',
    runLabel: 'Guardar formulario', doneTitle: 'Formulario creado',
    infoIdle: 'Abre un PDF, elige un tipo de campo y haz clic o arrastra sobre la página. Pulsa Esc para volver a Seleccionar.',
    removeLabel: 'Quitar', removeTitle: 'Quita el campo seleccionado',
    editorMode: 'items', editorEmptyText: 'Selecciona un PDF para crear su formulario',

    configHtml: `<div class="option-group">
      <label>Etiquetas en el visor</label>
      <label class="check-row"><input type="checkbox" id="pf-show-labels" ${showLabels ? 'checked' : ''}> Mostrar nombres y opciones sobre la página</label>
      <p class="option-hint">Ayuda a distinguir casillas y grupos de opción única mientras diseñas; no se imprimen en el PDF.</p>
    </div>
    <div class="option-group">
      <label>Preguntas y textos fijos</label>
      <p class="option-hint">Aquí solo se colocan los espacios para responder. Si tu PDF aún no tiene las preguntas escritas, agrégalas primero.</p>
      <button type="button" class="btn-secondary btn-sm pf-goto-edit" id="pf-goto-edit">${iconLabel('edit-pdf', 'Ir a Editar PDF', 14)}</button>
    </div>`,

    shortcut: () => ({
      label: 'Probar en Rellenar formulario',
      go: outputs => goToModule('pdf-tools', 'fill-form', outputs.length ? { files: outputs } : {}),
    }),

    previewTopHtml: `<div class="pe-tools pf-tools" role="toolbar" aria-label="Tipos de campo">
      ${FORM_TOOLS.map(t => `<button type="button" class="pe-tool" data-tool="${t.id}" aria-pressed="${t.id === 'select'}" title="${t.hint}">${icon(t.icon, 18)}<span>${t.label}</span></button>`).join('')}
    </div>
    <section class="pe-props-bar pf-props-bar" id="pf-props-group" aria-label="Propiedades del campo" hidden>
      <div class="pe-props" id="pf-props"></div>
    </section>`,

    setup(c) {
      ctrl = c;
      const stage = document.getElementById('pform-stage');
      stage?.classList.toggle('pf-hide-tags', !showLabels);
      document.querySelector('.pe-tools')?.addEventListener('click', e => {
        const btn = e.target.closest('.pe-tool');
        if (btn) setTool(btn.dataset.tool);
      });
      document.getElementById('pf-show-labels')?.addEventListener('change', e => {
        showLabels = e.target.checked;
        document.getElementById('pform-stage')?.classList.toggle('pf-hide-tags', !showLabels);
        saveStyle();
      });
      document.getElementById('pf-goto-edit')?.addEventListener('click', () => {
        const src = ctrl.getSession()?.source;
        goToModule('pdf-tools', 'edit-pdf', src ? { files: [src] } : {});
      });
      document.querySelector('.module-pform')?.addEventListener('keydown', e => {
        if (e.key === 'Escape' && tool !== 'select' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
          setTool('select');
        }
      });
      refreshPanel(true);
      return {
        getTool, renderContent,
        onState: () => { ctrl.syncUi(); refreshPanel(); syncSameGroupHighlight(); },
        onEditText: it => { if (it) document.getElementById('pf-name')?.focus(); },
      };
    },

    exportNotes: async () => {
      const notes = await window.api.pformExportNotes();
      const lines = [`${iconLabel('info', `${notes.created} campo(s) en el formulario. Pulsa «Probar en Rellenar formulario» o ábrelo en tu lector de PDF.`, 14)}`];
      if (notes.renamed.length) lines.push(`${iconLabel('alert', `Nombres que ya existían y se numeraron: ${escapeHtml(notes.renamed.join(', '))}`, 14)}`);
      return lines;
    },
  });

  // ── Herramienta activa y nombres automáticos ─────────────────────────────────
  function allItems() {
    return Object.values(ctrl?.editor?.getAll() || {}).flat();
  }

  // Primer «Prefijo N» que no usa ningún campo
  function nextName(prefix) {
    const used = new Set(allItems().map(it => it.name));
    let n = 1;
    while (used.has(`${prefix} ${n}`)) n++;
    return `${prefix} ${n}`;
  }

  function currentRadioGroup() {
    if (!radioGroup) radioGroup = nextName('Grupo');
    return radioGroup;
  }

  function radioGroupColor(groupName) {
    const groups = [...new Set(allItems().filter(it => it.type === 'fradio').map(it => it.name))];
    let idx = groups.indexOf(groupName);
    if (idx < 0) idx = groups.length;
    return RADIO_GROUP_COLORS[idx % RADIO_GROUP_COLORS.length];
  }

  function syncSameGroupHighlight() {
    const sel = ctrl?.editor?.getSelected();
    const selGroup = sel?.type === 'fradio' ? sel.name : null;
    document.querySelectorAll('#pform-stage .pf-radio').forEach(el => {
      el.classList.toggle('pf-same-group', Boolean(selGroup && el.dataset.group === selGroup));
    });
  }

  function nextOption(group) {
    const used = new Set(allItems().filter(it => it.type === 'fradio' && it.name === group).map(it => it.value));
    let n = 1;
    while (used.has(`Opción ${n}`)) n++;
    return `Opción ${n}`;
  }

  // Tamaño de un clic para casillas y botones: un cuadrado en la página actual
  function squareSize(side) {
    const session = ctrl.getSession();
    const pg = session?.pages[ctrl.getPage()];
    return { w: side, h: pg ? side * pg.width / pg.height : side };
  }

  function getTool() {
    const t = FORM_TOOLS.find(x => x.id === tool);
    if (!t?.type) return null;
    const base = { ...defaults[tool], options: defaults[tool].options ? [...defaults[tool].options] : undefined };
    if (t.type === 'fradio') {
      const grp = currentRadioGroup();
      return { type: t.type, defaults: { ...base, name: grp, value: nextOption(grp) }, clickSize: squareSize(t.square) };
    }
    return { type: t.type, defaults: { ...base, name: nextName(t.prefix) }, clickSize: t.square ? squareSize(t.square) : t.clickSize };
  }

  function setTool(id) {
    tool = id;
    document.querySelectorAll('.pe-tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
    document.getElementById('pform-stage')?.classList.toggle('pe-drawing', id !== 'select');
    refreshPanel(true);
  }

  // ── Dibujo de cada campo en el visor ─────────────────────────────────────────
  function pxPerPoint(pageSize) {
    const session = ctrl?.getSession();
    const pg = session?.pages[ctrl.getPage()];
    if (!pg) return 1;
    return pageSize.height / (pg.height * 72 / session.dpi);
  }

  function renderContent(it, pageSize) {
    const k = pxPerPoint(pageSize);
    const H = it.h * pageSize.height;
    const box = `border:${it.border === 'none' ? '1px dashed #64748b' : `${Math.max(1, k)}px solid ${it.border}`};background:${it.background === 'none' ? 'rgba(37,99,235,0.06)' : it.background}`;
    const tip = escapeAttr(it.type === 'fradio' ? `${it.name}: ${it.value}` : it.name);
    const label = (text, size) => `<span class="pf-label" style="font-size:${size}px">${escapeHtml(text)}</span>`;
    const req = it.required ? '<span class="pf-req" aria-hidden="true">*</span>' : '';
    switch (it.type) {
      case 'ftext':
        return `<div class="pe-content pf-field${it.multiline ? ' pf-multi' : ''}" style="${box}" title="${tip}">${label(it.name, Math.min(Math.max(H * (it.multiline ? 0.18 : 0.55), 8), 13))}${req}</div>`;
      case 'fcheck':
        return `<div class="pe-content pf-field pf-check" style="${box}" title="${tip}">${it.checked ? icon('check', Math.max(8, H * 0.8)) : ''}<span class="pf-tag pf-tag-check" aria-hidden="true">${escapeHtml(it.name)}${it.required ? ' *' : ''}</span></div>`;
      case 'fradio': {
        const grpColor = radioGroupColor(it.name);
        return `<div class="pe-content pf-field pf-radio" data-group="${escapeAttr(it.name)}" style="${box};--pf-grp:${grpColor}" title="${tip}">${it.checked ? '<span class="pf-dot"></span>' : ''}<span class="pf-tag pf-tag-radio" aria-hidden="true">${escapeHtml(it.name)}: ${escapeHtml(it.value)}${it.required ? ' *' : ''}</span></div>`;
      }
      case 'fselect':
        return `<div class="pe-content pf-field pf-select" style="${box}" title="${tip}">${label(it.options[0] || it.name, Math.min(Math.max(H * 0.55, 8), 13))}<span class="pf-caret" aria-hidden="true">▾</span>${req}</div>`;
      default:
        return '<div class="pe-content"></div>';
    }
  }

  // ── Barra de propiedades ─────────────────────────────────────────────────────
  // Edita el campo seleccionado o, sin selección, los valores con que la herramienta activa
  // creará los siguientes (se recuerdan entre sesiones, salvo el nombre).

  function toolOf(it) {
    return it.type === 'ftext' ? (it.multiline ? 'long' : 'short') : FORM_TOOLS.find(t => t.type === it.type)?.id;
  }

  function colorPick(id, value, label, presets) {
    const off = value === 'none';
    const current = off ? presets[0][0] : value;
    return `<div class="pe-group"><label class="check-row pe-check"><input type="checkbox" id="${id}-on" ${off ? '' : 'checked'}> ${label}</label>
      <span class="pe-color">${presets.map(([hexValue, name]) => `<button type="button" class="pe-swatch${!off && hexValue.toLowerCase() === String(value).toLowerCase() ? ' is-current' : ''}" data-for="${id}" data-color="${hexValue}" title="${name}" aria-label="${label}: ${name}" style="background:${hexValue}"></button>`).join('')}
      <input type="color" id="${id}" value="${current.toLowerCase()}" title="Otro color" aria-label="${label}: otro color"></span></div>`;
  }

  function propsHtml(id, v, isItem) {
    const t = FORM_TOOLS.find(x => x.id === id);
    const parts = [`<span class="pe-badge" title="${isItem ? 'Campo seleccionado' : 'Valores para los campos nuevos'}">${t.label}${isItem ? '' : ' · nuevo'}</span>`];
    if (isItem) {
      parts.push(`<div class="pe-group"><label class="pe-label" for="pf-name">${id === 'radio' ? 'Grupo' : 'Nombre'}</label><input type="text" class="text-input pf-name" id="pf-name" value="${escapeAttr(v.name)}" maxlength="80" spellcheck="false" title="${id === 'radio' ? 'Los botones con el mismo grupo se excluyen entre sí' : 'Nombre con el que se identifica la respuesta'}"></div>`);
      if (id === 'radio') {
        const count = allItems().filter(it => it.type === 'fradio' && it.name === v.name).length;
        parts.push(`<div class="pe-group"><label class="pe-label" for="pf-value">Opción</label><input type="text" class="text-input pf-name pf-opt-input" id="pf-value" value="${escapeAttr(v.value)}" maxlength="80" spellcheck="false" title="Valor que se guarda si se elige este botón"></div>`);
        parts.push(`<span class="pf-group-count" title="Cantidad de botones en este grupo">${count} en este grupo</span>`);
      }
    } else if (id === 'radio') {
      parts.push(`<div class="pe-group"><label class="pe-label" for="pf-active-group">Grupo activo</label><input type="text" class="text-input pf-name pf-group-input" id="pf-active-group" value="${escapeAttr(currentRadioGroup())}" maxlength="80" spellcheck="false" title="Los botones que coloques se agregarán a este grupo"></div>`);
      parts.push(`<button type="button" class="btn-secondary btn-sm" id="pf-newgroup" title="Empieza otro grupo independiente para la siguiente pregunta">Nuevo grupo</button>`);
    } else if (id === 'check') {
      parts.push(`<span class="pf-type-hint">Permite marcar varias respuestas</span>`);
    }
    if (id === 'short' || id === 'long') {
      parts.push(`<div class="pe-group"><label class="pe-label" for="pf-size">Letra</label><input type="number" class="num-input pe-size-input" id="pf-size" min="0" max="72" step="1" value="${v.fontSize}" title="0 = se ajusta al tamaño del campo"><span class="pe-unit">pt</span></div>`);
      parts.push(`<div class="pe-group"><label class="pe-label" for="pf-max">Máx.</label><input type="number" class="num-input pe-size-input" id="pf-max" min="0" max="10000" step="1" value="${v.maxLength}" title="0 = sin límite"><span class="pe-unit">car.</span></div>`);
    }
    if (id === 'check' || id === 'radio') parts.push(`<label class="check-row pe-check"><input type="checkbox" id="pf-checked" ${v.checked ? 'checked' : ''}> ${id === 'radio' ? 'Elegida' : 'Marcada'} al abrir</label>`);
    if (id === 'list') {
      parts.push(`<div class="pe-group pf-options-group"><label class="pe-label" for="pf-options">Opciones</label><textarea class="text-input pf-options" id="pf-options" rows="3" spellcheck="false" title="Una opción por renglón">${escapeHtml(v.options.join('\n'))}</textarea></div>`);
      parts.push(`<label class="check-row pe-check" title="Además de elegir, se puede escribir otra respuesta"><input type="checkbox" id="pf-editable" ${v.editable ? 'checked' : ''}> Permitir otra</label>`);
    }
    parts.push(`<label class="check-row pe-check"><input type="checkbox" id="pf-required" ${v.required ? 'checked' : ''}> Obligatorio</label>`);
    parts.push(colorPick('pf-border', v.border, 'Borde', FORM_SWATCHES.border));
    parts.push(colorPick('pf-bg', v.background, 'Fondo', FORM_SWATCHES.background));
    return parts.join('');
  }

  function refreshPanel(force = false) {
    const bar = document.getElementById('pf-props-group');
    const box = document.getElementById('pf-props');
    if (!bar || !box || !ctrl) return;
    const sel = ctrl.editor?.getSelected();
    const key = sel ? `item-${sel.id}` : `tool-${tool}`;
    if (!force && key === panelFor) return;
    panelFor = key;
    const id = sel ? toolOf(sel) : tool;
    if (!FORM_DEFAULTS[id]) { bar.hidden = true; box.innerHTML = ''; return; }
    bar.hidden = false;
    box.innerHTML = propsHtml(id, sel || defaults[id], !!sel);
    bindPanel(id, sel || defaults[id], !!sel);
  }

  function bindPanel(id, v, isItem) {
    const $ = x => document.getElementById(x);
    const on = (x, ev, fn) => $(x)?.addEventListener(ev, fn);
    const apply = patch => {
      if (isItem) ctrl.editor.updateSelected(patch);
      else { Object.assign(defaults[id], patch); saveStyle(); }
    };
    on('pf-name', 'change', e => {
      const name = e.target.value.replace(/[.\r\n\t]/g, ' ').trim() || v.name;
      e.target.value = name;
      if (id === 'radio') radioGroup = name;
      apply({ name });
      syncSameGroupHighlight();
    });
    on('pf-active-group', 'change', e => {
      const name = e.target.value.replace(/[.\r\n\t]/g, ' ').trim() || currentRadioGroup();
      e.target.value = name;
      radioGroup = name;
    });
    on('pf-value', 'change', e => {
      const val = e.target.value.trim() || v.value;
      e.target.value = val;
      apply({ value: val });
    });
    on('pf-newgroup', 'click', () => {
      radioGroup = nextName('Grupo');
      const inp = $('pf-active-group');
      if (inp) { inp.value = radioGroup; inp.focus(); inp.select(); }
      notify.info(`Los siguientes botones serán «${radioGroup}».`);
    });
    on('pf-size', 'change', e => apply({ fontSize: Math.min(Math.max(numInputValue(e.target, 0), 0), 72) }));
    on('pf-max', 'change', e => apply({ maxLength: Math.round(Math.min(Math.max(numInputValue(e.target, 0), 0), 10000)) }));
    on('pf-checked', 'change', e => apply({ checked: e.target.checked }));
    on('pf-editable', 'change', e => apply({ editable: e.target.checked }));
    on('pf-required', 'change', e => apply({ required: e.target.checked }));
    on('pf-options', 'change', e => {
      const options = [...new Set(e.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
      apply({ options: options.length ? options : v.options });
    });
    // Borde y fondo: casilla para quitarlos, muestras de un clic y color libre
    [['pf-border', 'border'], ['pf-bg', 'background']].forEach(([x, prop]) => {
      const mark = value => document.querySelectorAll(`.pe-swatch[data-for="${x}"]`).forEach(sw => sw.classList.toggle('is-current', sw.dataset.color.toLowerCase() === value));
      const set = value => { $(`${x}-on`).checked = true; $(x).value = value; mark(value); apply({ [prop]: value }); };
      on(`${x}-on`, 'change', e => { mark(e.target.checked ? $(x).value : ''); apply({ [prop]: e.target.checked ? $(x).value : 'none' }); });
      on(x, 'change', e => set(e.target.value.toLowerCase()));
      document.querySelectorAll(`.pe-swatch[data-for="${x}"]`).forEach(sw => sw.addEventListener('click', () => set(sw.dataset.color.toLowerCase())));
    });
  }
}
