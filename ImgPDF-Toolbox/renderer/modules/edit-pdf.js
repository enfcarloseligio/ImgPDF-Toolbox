// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/edit-pdf.js
// Descripción: Módulo «Editar PDF»: agrega texto, correcciones (tapar y escribir encima, con
//              borrado real opcional), imágenes, formas, líneas, flechas y resaltado sobre las
//              páginas de un PDF. Reutiliza el visor, las sesiones y el autoguardado de
//              core/page-tool.js con el editor en modo «items», y guarda dibujando con pdf-lib
//              sobre el PDF original: el texto sigue siendo texto y nada se convierte en imagen
//              (salvo las páginas con un corrector de «borrado real»). El texto puede usar las
//              fuentes estándar del PDF, las instaladas en el equipo o las de Google Fonts.
// ═════════════════════════════════════════════════════════════════════════════

// ── Herramientas y valores por omisión ───────────────────────────────────────

const EDIT_TOOLS = [
  { id: 'select',    label: 'Seleccionar', icon: 'tool-select' },
  { id: 'text',      label: 'Texto',       icon: 'tool-text',      clickSize: { w: 0.32, h: 0.05 } },
  { id: 'whiteout',  label: 'Corrector',   icon: 'tool-whiteout',  clickSize: { w: 0.25, h: 0.035 } },
  { id: 'highlight', label: 'Resaltar',    icon: 'tool-highlight' },
  { id: 'rect',      label: 'Rectángulo',  icon: 'tool-rect' },
  { id: 'ellipse',   label: 'Elipse',      icon: 'tool-ellipse' },
  { id: 'line',      label: 'Línea',       icon: 'tool-line' },
  { id: 'arrow',     label: 'Flecha',      icon: 'tool-arrow' },
  { id: 'image',     label: 'Imagen',      icon: 'image-file' },
];

const EDIT_DEFAULTS = {
  text:      { text: 'Texto', font: 'sans', size: 12, color: '#000000', bold: false, italic: false, align: 'left' },
  whiteout:  { text: '', font: 'sans', size: 11, color: '#000000', bold: false, italic: false, align: 'left', fill: '#ffffff', erase: false },
  highlight: { fill: '#fde047', opacity: 0.4 },
  rect:      { stroke: '#dc2626', strokeWidth: 2, fill: 'none', opacity: 1 },
  ellipse:   { stroke: '#dc2626', strokeWidth: 2, fill: 'none', opacity: 1 },
  line:      { stroke: '#dc2626', strokeWidth: 2, opacity: 1, dir: 'down' },
  arrow:     { stroke: '#dc2626', strokeWidth: 2, opacity: 1, dir: 'down' },
  image:     { opacity: 1 },
};

// Fuentes estándar del PDF y su equivalente en pantalla (con comillas simples: van dentro de un
// atributo style entre comillas dobles)
const EDIT_FONTS = {
  sans:  { label: 'Sans (Helvetica)',   css: "Helvetica, Arial, 'Liberation Sans', sans-serif" },
  serif: { label: 'Serif (Times)',      css: "'Times New Roman', Times, 'Liberation Serif', serif" },
  mono:  { label: 'Monoespaciada (Courier)', css: "'Courier New', Courier, 'Liberation Mono', monospace" },
};

// Colores de un clic de cada campo (el selector libre sigue disponible)
const EDIT_SWATCHES = {
  text:      [['#000000', 'Negro'], ['#1E3A8A', 'Azul tinta'], ['#DC2626', 'Rojo'], ['#16A34A', 'Verde'], ['#475569', 'Gris oscuro']],
  stroke:    [['#DC2626', 'Rojo'], ['#2563EB', 'Azul'], ['#000000', 'Negro'], ['#16A34A', 'Verde'], ['#EA580C', 'Naranja']],
  shapeFill: [['#FEF9C3', 'Amarillo claro'], ['#FEE2E2', 'Rojo claro'], ['#DBEAFE', 'Azul claro'], ['#DCFCE7', 'Verde claro'], ['#FFFFFF', 'Blanco']],
  highlight: [['#FDE047', 'Amarillo'], ['#86EFAC', 'Verde'], ['#93C5FD', 'Azul'], ['#F9A8D4', 'Rosa'], ['#D8B4FE', 'Morado']],
  whiteout:  [['#FFFFFF', 'Blanco'], ['#000000', 'Negro puro'], ['#202020', 'Oscuro'], ['#F5F5F4', 'Papel crema']],
};

const EDIT_ALIGNS = [
  { value: 'left',    icon: 'align-left',    label: 'Alinear a la izquierda' },
  { value: 'center',  icon: 'align-center',  label: 'Centrar' },
  { value: 'right',   icon: 'align-right',   label: 'Alinear a la derecha' },
  { value: 'justify', icon: 'align-justify', label: 'Justificar' },
];

const EDIT_TEXT_PADDING = 2;   // margen interior del texto, en puntos (igual que src/pdf-editor.js)
const EDIT_GF_WEIGHTS = [300, 400, 500, 600, 700, 800];

// ── Archivos de fuente (equipo y Google Fonts) ───────────────────────────────
// Listas compartidas entre aperturas del módulo y familias CSS registradas para ver en pantalla
// cada archivo tal como quedará en el PDF.
const editFontFiles = { system: null, google: null, catalog: [] };
const editFontFaces = new Map();   // ruta → nombre de familia CSS

async function loadEditFontLists(force = false) {
  if (!editFontFiles.system) editFontFiles.system = await window.api.getSystemFonts().catch(() => []);
  if (!editFontFiles.google || force) editFontFiles.google = await window.api.getDownloadedFonts().catch(() => []);
  if (!editFontFiles.catalog.length) {
    window.api.getGoogleFontsCatalog().then(r => { if (r?.ok) editFontFiles.catalog = r.families; }).catch(() => {});
  }
}

// Familia CSS de un archivo de fuente; onReady se llama cuando termina de cargarse
function editFontFamily(file, onReady) {
  if (!editFontFaces.has(file)) {
    const family = `pe-font-${editFontFaces.size + 1}`;
    editFontFaces.set(file, family);
    const face = new FontFace(family, `url("${toFileUrl(file)}")`);
    face.load().then(f => { document.fonts.add(f); onReady?.(); }).catch(() => {});
  }
  return editFontFaces.get(file);
}

async function renderEditPdf(ctx = {}) {
  // ── Estado del módulo ────────────────────────────────────────────────────────
  const cfg = await loadModuleConfig('edit-pdf-style', {});
  const defaults = Object.fromEntries(Object.entries(EDIT_DEFAULTS).map(([k, v]) => [k, { ...v, ...(cfg[k] || {}) }]));
  let tool = 'select';
  let ctrl = null;
  let assetsDir = null, assetsFor = null;
  let panelFor = null;   // id del elemento (o herramienta) que muestra el panel

  return renderPageTool(ctx, {
    // ── Identidad ──────────────────────────────────────────────────────────────
    id: 'pedit', api: 'pedit', progress: 'edit-pdf', pdfOnly: true,
    title: 'Editar PDF', titleIcon: 'edit-pdf', previewTitle: 'Página',
    vectorExport: true, workDpi: 150,

    // ── Textos ─────────────────────────────────────────────────────────────────
    description: () => 'Agrega texto, correcciones, imágenes, formas y resaltados sobre las páginas de un PDF. El texto que agregues sigue siendo texto (se puede seleccionar y buscar) y el resto del PDF no cambia. El corrector tapa, pero lo de abajo sigue en el archivo: para ocultar datos de forma definitiva usa Testar. Tu avance se guarda solo.',
    itemNoun: 'elemento(s)',
    runLabel: 'Guardar PDF', doneTitle: 'PDF editado',
    infoIdle: 'Abre un PDF, elige una herramienta y arrastra sobre la página (Texto y Corrector también con un clic; doble clic en un texto para editarlo).',
    removeLabel: 'Quitar', removeTitle: 'Quita el elemento seleccionado',
    editorMode: 'items', editorEmptyText: 'Selecciona un PDF para empezar a editar',

    // ── Barra de herramientas y barra contextual de propiedades ────────────────
    // La barra de propiedades se muestra solo cuando hay una herramienta activa o un elemento
    // seleccionado, en una fila compacta justo encima de la página.
    previewTopHtml: `<div class="pe-tools" role="toolbar" aria-label="Herramientas de edición">
      ${EDIT_TOOLS.map(t => `<button type="button" class="pe-tool" data-tool="${t.id}" aria-pressed="${t.id === 'select'}" title="${t.label}">${icon(t.icon, 18)}<span>${t.label}</span></button>`).join('')}
    </div>
    <section class="pe-props-bar" id="pe-props-group" aria-label="Propiedades" hidden>
      <div class="pe-props" id="pe-props"></div>
    </section>`,

    setup(c) {
      ctrl = c;
      bindToolbar();
      loadEditFontLists().then(() => refreshPanel(true));
      // La barra sigue a la selección: cada cambio de estado del editor actualiza los controles
      // del visor (syncUi) y, si cambió el elemento seleccionado, las propiedades visibles.
      return {
        getTool, renderContent,
        onState: () => { ctrl.syncUi(); refreshPanel(); },
        onEditText: it => {
          if (it && (it.type === 'text' || (it.type === 'whiteout' && it.text))) {
            ctrl.editor.startTextEdit(it.id);
          }
        },
      };
    },

    exportNotes: async () => {
      const notes = await window.api.peditExportNotes();
      const lines = [];
      if (notes.unsupportedChars.length) lines.push(`${iconLabel('alert', `Caracteres que las fuentes del PDF no admiten y se cambiaron por «?»: ${escapeHtml(notes.unsupportedChars.join(' '))}`, 14)}`);
      if (notes.fontFallbacks?.length) lines.push(`${iconLabel('alert', `Fuentes que no se pudieron incrustar y se cambiaron por Helvetica: ${escapeHtml(notes.fontFallbacks.join(', '))}`, 14)}`);
      if (notes.rasterized) lines.push(`${iconLabel('info', `${notes.rasterized} página(s) con «borrado real» se guardaron como imagen.`, 14)}`);
      return lines;
    },
  });

  // ── Herramienta activa ───────────────────────────────────────────────────────
  function getTool() {
    if (tool === 'select' || tool === 'image') return null;
    const t = EDIT_TOOLS.find(x => x.id === tool);
    return { type: tool, defaults: { ...defaults[tool] }, clickSize: t.clickSize };
  }

  function setTool(id) {
    ctrl?.editor?.finishTextEdit();
    tool = id;
    document.querySelectorAll('.pe-tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
    document.getElementById('pedit-stage')?.classList.toggle('pe-drawing', id !== 'select');
    refreshPanel(true);
  }

  function bindToolbar() {
    document.querySelector('.pe-tools').addEventListener('click', async e => {
      const btn = e.target.closest('.pe-tool');
      if (!btn) return;
      if (btn.dataset.tool === 'image') { await insertImage(); return; }
      setTool(btn.dataset.tool);
    });
    refreshPanel(true);
  }

  // ── Imágenes ─────────────────────────────────────────────────────────────────
  async function insertImage() {
    const session = ctrl.getSession();
    if (!session || !ctrl.editor.hasPage()) { notify.warning('Abre primero un PDF.'); return; }
    const [file] = await pickFiles('imageAny');
    if (!file) return;
    const res = await window.api.peditAddImage({ id: session.id, file });
    if (!res.ok) { notify.error(res.error); return; }
    const pg = session.pages[ctrl.getPage()];
    const pageAspect = pg.width / pg.height;
    let w = 0.3, h = w * pageAspect / res.aspect;
    if (h > 0.5) { h = 0.5; w = h * res.aspect / pageAspect; }
    ctrl.editor.addItem({ type: 'image', asset: res.asset, w, h, keepAspect: true, ...defaults.image });
    setTool('select');
  }

  function assetUrl(asset) {
    const session = ctrl?.getSession();
    if (!session) return '';
    if (assetsFor !== session.id) {
      assetsFor = session.id;
      assetsDir = null;
      window.api.peditAssetsDir({ id: session.id }).then(r => { if (r.ok) { assetsDir = r.dir; ctrl.editor.refresh(); } });
    }
    return assetsDir ? toFileUrl(`${assetsDir}/${asset}`) : '';
  }

  // ── Dibujo de cada elemento en el visor ──────────────────────────────────────
  // Puntos del PDF → píxeles en pantalla, a partir del tamaño de la página rasterizada.
  function pxPerPoint(pageSize) {
    const session = ctrl?.getSession();
    const pg = session?.pages[ctrl.getPage()];
    if (!pg) return 1;
    return pageSize.height / (pg.height * 72 / session.dpi);
  }

  function renderContent(it, pageSize, { editing = false } = {}) {
    const k = pxPerPoint(pageSize);
    const W = it.w * pageSize.width, H = it.h * pageSize.height;
    // Con un archivo de fuente, el peso y la cursiva los da el propio archivo
    const fileFont = it.font === 'file' && it.fontFile;
    const family = fileFont ? `'${editFontFamily(it.fontFile, () => ctrl.editor.refresh())}', ${EDIT_FONTS.sans.css}` : (EDIT_FONTS[it.font]?.css || EDIT_FONTS.sans.css);
    const textStyle = () => `font-family:${family};font-size:${it.size * k}px;color:${it.color};` +
      `font-weight:${!fileFont && it.bold ? 700 : 400};font-style:${!fileFont && it.italic ? 'italic' : 'normal'};text-align:${it.align};padding:${EDIT_TEXT_PADDING * k}px` +
      (fileFont ? ';font-variant-ligatures:none' : '');   // sin ligaduras, igual que src/pdf-editor.js
    switch (it.type) {
      case 'text':
        return editing
          ? `<textarea class="pe-content pe-text pe-text-editor" style="${textStyle()}" spellcheck="false" aria-label="Texto del recuadro">${escapeHtml(it.text)}</textarea>`
          : `<div class="pe-content pe-text" style="${textStyle()}">${escapeHtml(it.text)}</div>`;
      case 'whiteout':
        return editing
          ? `<textarea class="pe-content pe-text pe-text-editor" style="background:${it.fill};${textStyle()}" spellcheck="false" aria-label="Texto del recuadro">${escapeHtml(it.text)}</textarea>`
          : `<div class="pe-content pe-text" style="background:${it.fill};${textStyle()}">${escapeHtml(it.text)}</div>`;
      case 'highlight':
        return `<div class="pe-content pe-highlight" style="background:${it.fill};opacity:${it.opacity}"></div>`;
      case 'image': {
        const src = assetUrl(it.asset);
        return `<div class="pe-content">${src ? `<img src="${escapeAttr(src)}" alt="" draggable="false" style="opacity:${it.opacity}">` : ''}</div>`;
      }
      case 'rect':
      case 'ellipse': {
        const sw = it.strokeWidth * k, fill = it.fill === 'none' ? 'none' : it.fill;
        const shape = it.type === 'rect'
          ? `<rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(W - sw, 0)}" height="${Math.max(H - sw, 0)}"/>`
          : `<ellipse cx="${W / 2}" cy="${H / 2}" rx="${Math.max(W / 2 - sw / 2, 0)}" ry="${Math.max(H / 2 - sw / 2, 0)}"/>`;
        return `<svg class="pe-content" viewBox="0 0 ${W} ${H}" style="opacity:${it.opacity}"><g fill="${fill}" stroke="${it.strokeWidth ? it.stroke : 'none'}" stroke-width="${sw}">${shape}</g></svg>`;
      }
      case 'line':
      case 'arrow': {
        const sw = it.strokeWidth * k;
        // dir: diagonal del recuadro; flip: la punta va en el extremo izquierdo
        let [x1, y1, x2, y2] = it.dir === 'up' ? [0, H, W, 0] : [0, 0, W, H];
        if (it.flip) [x1, y1, x2, y2] = [x2, y2, x1, y1];
        let head = '';
        if (it.type === 'arrow') {
          const a = Math.atan2(y2 - y1, x2 - x1), len = Math.max(6, it.strokeWidth * 4) * k;
          head = [-1, 1].map(side => {
            const b = a + Math.PI + side * Math.PI / 7;
            return `<line x1="${x2}" y1="${y2}" x2="${x2 + len * Math.cos(b)}" y2="${y2 + len * Math.sin(b)}"/>`;
          }).join('');
        }
        return `<svg class="pe-content pe-line" viewBox="0 0 ${Math.max(W, 1)} ${Math.max(H, 1)}" style="opacity:${it.opacity}"><g stroke="${it.stroke}" stroke-width="${sw}" stroke-linecap="round"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${head}</g></svg>`;
      }
      default:
        return '<div class="pe-content"></div>';
    }
  }

  // ── Panel de propiedades ─────────────────────────────────────────────────────
  // Edita el elemento seleccionado o, si no hay ninguno, los valores con los que la herramienta
  // activa creará los siguientes (se recuerdan entre sesiones).

  // Campo de color compacto: muestras circulares de un clic, selector libre y hexadecimal
  function colorField(id, value, label, presets = []) {
    const swatches = presets.map(([hexValue, name]) =>
      `<button type="button" class="pe-swatch${hexValue.toLowerCase() === String(value).toLowerCase() ? ' is-current' : ''}" data-for="${id}" data-color="${hexValue}" title="${name}" aria-label="${label ? `${label}: ` : ''}${name}" style="background:${hexValue}"></button>`).join('');
    return `<div class="pe-group">${label ? `<span class="pe-label">${label}</span>` : ''}
      <span class="pe-color">${swatches}<input type="color" id="${id}" value="${value}" title="Otro color" aria-label="${label || 'Color'}: otro color"><input type="text" class="num-input pe-hex" data-for="${id}" value="${value}" maxlength="7" spellcheck="false" aria-label="${label || 'Color'} en hexadecimal"></span></div>`;
  }

  function propsHtml(type, v, isItem) {
    const parts = [];
    const name = EDIT_TOOLS.find(t => t.id === type)?.label || '';
    parts.push(`<span class="pe-badge" title="${isItem ? 'Elemento seleccionado' : 'Valores para los nuevos elementos'}">${name}${isItem ? '' : ' · nuevo'}</span>`);

    if (type === 'text') {
      const fileFont = v.font === 'file';
      const styleTip = fileFont ? 'Lo define el archivo de la fuente' : '';
      parts.push(`<div class="pe-group"><select class="text-input pe-font-select" id="pe-font" aria-label="Fuente" title="Fuente">${fontOptionsHtml(v)}</select></div>`);
      parts.push(`<div class="pe-group"><input type="number" class="num-input pe-size-input" id="pe-size" min="4" max="144" step="0.5" value="${v.size}" aria-label="Tamaño en puntos" title="Tamaño (pt)"><span class="pe-unit">pt</span></div>`);
      parts.push(`<div class="pe-btn-group" role="group" aria-label="Estilo">
        <button type="button" class="pe-icon-btn pe-style-bold" id="pe-bold" aria-pressed="${!fileFont && v.bold}" aria-label="Negrita" title="${styleTip || 'Negrita'}"${fileFont ? ' disabled' : ''}>N</button>
        <button type="button" class="pe-icon-btn pe-style-italic" id="pe-italic" aria-pressed="${!fileFont && v.italic}" aria-label="Cursiva" title="${styleTip || 'Cursiva'}"${fileFont ? ' disabled' : ''}>C</button>
      </div>`);
      parts.push(`<div class="pe-btn-group" id="pe-align" role="group" aria-label="Alineación">
        ${EDIT_ALIGNS.map(a => `<button type="button" class="pe-icon-btn" data-align="${a.value}" aria-pressed="${v.align === a.value}" aria-label="${a.label}" title="${a.label}">${icon(a.icon, 16)}</button>`).join('')}
      </div>`);
      parts.push(colorField('pe-color', v.color, 'Color', EDIT_SWATCHES.text));
      parts.push(`<div class="pe-group pe-gf" id="pe-gf" hidden><span class="pe-label">Google Fonts</span>
        <input type="text" class="text-input" id="pe-gf-family" list="pe-gf-list" placeholder="Familia, p. ej. Roboto" autocomplete="off">
        <datalist id="pe-gf-list">${editFontFiles.catalog.slice(0, 2000).map(f => `<option value="${escapeAttr(f)}">`).join('')}</datalist>
        <select class="text-input pe-gf-weight" id="pe-gf-weight" aria-label="Peso">${EDIT_GF_WEIGHTS.map(w => `<option value="${w}"${w === 400 ? ' selected' : ''}>${w}</option>`).join('')}</select>
        <button type="button" class="btn-secondary btn-sm" id="pe-gf-load">Descargar</button></div>`);
    }
    if (type === 'whiteout') {
      parts.push(colorField('pe-fill', v.fill, 'Fondo', EDIT_SWATCHES.whiteout));
      parts.push(`<button type="button" class="btn-secondary btn-sm pe-sample-btn" id="pe-sample" title="Toma el color del papel alrededor del recuadro seleccionado"${isItem ? '' : ' disabled'}>${iconLabel('droplet', 'Tomar color', 14)}</button>`);
      parts.push(`<label class="check-row pe-check" title="Sin esta opción, lo tapado sigue en el archivo (se puede copiar o buscar). Con ella, esta página se guarda como imagen y lo tapado desaparece"><input type="checkbox" id="pe-erase" ${v.erase ? 'checked' : ''}> Borrar de verdad lo que tapa</label>`);
    }
    if (type === 'highlight') parts.push(colorField('pe-fill', v.fill, 'Color', EDIT_SWATCHES.highlight));
    if (['rect', 'ellipse', 'line', 'arrow'].includes(type)) {
      parts.push(colorField('pe-stroke', v.stroke, 'Línea', EDIT_SWATCHES.stroke));
      parts.push(`<div class="pe-group"><span class="pe-label">Grosor</span><input type="number" class="num-input pe-size-input" id="pe-strokew" min="${type === 'line' || type === 'arrow' ? 0.5 : 0}" max="20" step="0.5" value="${v.strokeWidth}" aria-label="Grosor en puntos"><span class="pe-unit">pt</span></div>`);
    }
    if (type === 'rect' || type === 'ellipse') {
      parts.push(`<div class="pe-group"><label class="check-row pe-check"><input type="checkbox" id="pe-hasfill" ${v.fill !== 'none' ? 'checked' : ''}> Relleno</label>${colorField('pe-fill', v.fill !== 'none' ? v.fill : '#fee2e2', '', EDIT_SWATCHES.shapeFill)}</div>`);
    }
    if (['image', 'highlight', 'rect', 'ellipse', 'line', 'arrow'].includes(type)) {
      const min = type === 'highlight' ? 0.1 : 0.05, max = type === 'highlight' ? 0.8 : 1;
      parts.push(`<div class="pe-group pe-opacity-group"><span class="pe-label">Opacidad</span><input type="range" id="pe-opacity" min="${min}" max="${max}" step="0.05" value="${v.opacity}" aria-label="Opacidad"><output class="pe-unit" id="pe-opacity-out">${Math.round(v.opacity * 100)} %</output></div>`);
    }
    return parts.join('');
  }

  // Opciones del selector de fuente: estándar, del equipo y de Google Fonts ya descargadas. Un
  // archivo elegido que ya no aparezca en las listas se conserva como opción propia.
  function fontOptionsHtml(v) {
    const opt = (value, label, selected) => `<option value="${escapeAttr(value)}"${selected ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    const current = v.font === 'file' ? v.fontFile : null;
    const group = (label, list) => list?.length
      ? `<optgroup label="${label}">${list.map(f => opt(`file:${f.path}`, f.name, f.path === current)).join('')}</optgroup>` : '';
    const known = [...(editFontFiles.system || []), ...(editFontFiles.google || [])].some(f => f.path === current);
    return `<optgroup label="Estándar del PDF (sin incrustar)">${Object.entries(EDIT_FONTS).map(([k, f]) => opt(k, f.label, k === v.font)).join('')}</optgroup>`
      + (current && !known ? opt(`file:${current}`, v.fontName || basename(current), true) : '')
      + group('Google Fonts descargadas', editFontFiles.google)
      + group('Fuentes de tu equipo', editFontFiles.system)
      + opt('gf', 'Descargar de Google Fonts…', false);
  }

  // Valores de fuente para una opción del selector
  function fontPatch(value) {
    if (!value.startsWith('file:')) return { font: value, fontFile: undefined, fontName: undefined };
    const file = value.slice(5);
    const all = [...(editFontFiles.system || []), ...(editFontFiles.google || [])];
    return { font: 'file', fontFile: file, fontName: all.find(f => f.path === file)?.name || basename(file) };
  }

  function refreshPanel(force = false) {
    const bar = document.getElementById('pe-props-group');
    const box = document.getElementById('pe-props');
    if (!bar || !box || !ctrl) return;
    const sel = ctrl.editor?.getSelected();
    const key = sel ? `item-${sel.id}` : `tool-${tool}`;
    if (!force && key === panelFor) return;
    panelFor = key;
    const type = sel ? sel.type : tool;
    if (!EDIT_DEFAULTS[type] || (type === 'image' && !sel)) {
      bar.hidden = true;
      box.innerHTML = '';
      return;
    }
    const v = sel || defaults[type];
    bar.hidden = false;
    box.innerHTML = propsHtml(type, v, !!sel);
    bindPanel(type, v, !!sel);
  }

  function bindPanel(type, v, isItem) {
    const $ = id => document.getElementById(id);
    // Aplica un cambio al elemento seleccionado o a los valores de la herramienta
    const apply = (patch, opts) => {
      if (isItem) ctrl.editor.updateSelected(patch, opts);
      else {
        Object.assign(defaults[type], patch);
        saveModuleConfig('edit-pdf-style', defaults);
      }
    };
    const on = (id, ev, fn) => $(id)?.addEventListener(ev, fn);

    on('pe-font', 'change', e => {
      if (e.target.value === 'gf') { $('pe-gf').hidden = false; $('pe-gf-family').focus(); return; }
      $('pe-gf').hidden = true;
      apply(fontPatch(e.target.value));
      refreshPanel(true);
    });
    on('pe-gf-family', 'keydown', e => { if (e.key === 'Enter') $('pe-gf-load').click(); });
    on('pe-gf-load', 'click', async () => {
      const family = $('pe-gf-family').value.trim();
      if (!family) { notify.warning('Escribe el nombre de la familia.'); return; }
      const btn = $('pe-gf-load');
      btn.disabled = true; btn.textContent = 'Descargando…';
      const res = await window.api.downloadGoogleFont({ family, weight: Number($('pe-gf-weight').value) });
      if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Descargar'; }
      if (!res.ok) { notify.error(res.error); return; }
      await loadEditFontLists(true);
      apply(fontPatch(`file:${res.path}`));
      notify.success(`Fuente «${family}» lista.`);
      refreshPanel(true);
    });
    on('pe-size', 'change', e => apply({ size: Math.min(Math.max(numInputValue(e.target, v.size), 4), 144) }));
    const bindToggle = (id, prop) => on(id, 'click', e => {
      const btn = e.currentTarget;
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      apply({ [prop]: next });
    });
    bindToggle('pe-bold', 'bold');
    bindToggle('pe-italic', 'italic');
    on('pe-align', 'click', e => {
      const btn = e.target.closest('[data-align]');
      if (!btn) return;
      $('pe-align').querySelectorAll('[data-align]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      apply({ align: btn.dataset.align });
    });
    on('pe-erase', 'change', e => apply({ erase: e.target.checked }));
    on('pe-strokew', 'change', e => apply({ strokeWidth: Math.min(Math.max(numInputValue(e.target, v.strokeWidth), 0), 20) }));
    on('pe-hasfill', 'change', e => apply({ fill: e.target.checked ? $('pe-fill').value : 'none' }));
    on('pe-opacity', 'focus', () => { if (isItem) ctrl.editor.beginEdit(); });
    on('pe-opacity', 'input', e => { $('pe-opacity-out').textContent = `${Math.round(e.target.value * 100)} %`; apply({ opacity: Number(e.target.value) }, { history: false }); });

    // Colores: selector nativo, muestras circulares y código hexadecimal sincronizados
    const markSwatches = (id, value) => document.querySelectorAll(`.pe-swatch[data-for="${id}"]`)
      .forEach(sw => sw.classList.toggle('is-current', sw.dataset.color.toLowerCase() === String(value).toLowerCase()));
    const colorProp = { 'pe-color': 'color', 'pe-fill': 'fill', 'pe-stroke': 'stroke' };
    Object.entries(colorProp).forEach(([id, prop]) => {
      const input = $(id), hexBox = document.querySelector(`.pe-hex[data-for="${id}"]`);
      if (!input) return;
      const set = value => {
        if (prop === 'fill' && $('pe-hasfill') && !$('pe-hasfill').checked) return;
        apply({ [prop]: value });
      };
      input.addEventListener('change', () => { hexBox.value = input.value; markSwatches(id, input.value); set(input.value); });
      hexBox.addEventListener('change', () => {
        const value = normalizeHex(hexBox.value);
        if (!value) { hexBox.value = input.value; return; }
        input.value = value; hexBox.value = value; markSwatches(id, value); set(value);
      });
      // Muestra de un clic; en las formas, elegir un relleno también lo activa
      document.querySelectorAll(`.pe-swatch[data-for="${id}"]`).forEach(sw => sw.addEventListener('click', () => {
        const value = sw.dataset.color.toLowerCase();
        input.value = value; hexBox.value = value; markSwatches(id, value);
        if (prop === 'fill' && $('pe-hasfill') && !$('pe-hasfill').checked) $('pe-hasfill').checked = true;
        apply({ [prop]: value });
      }));
    });

    on('pe-sample', 'click', () => {
      const sel = ctrl.editor.getSelected();
      const value = sel && sampleBackground(sel);
      if (!value) { notify.warning('No se pudo tomar el color de la página.'); return; }
      $('pe-fill').value = value;
      document.querySelector('.pe-hex[data-for="pe-fill"]').value = value;
      markSwatches('pe-fill', value);
      apply({ fill: value });
    });
  }

  // Color más frecuente en el borde de la zona del corrector (normalmente, el papel)
  function sampleBackground(it) {
    const img = document.querySelector('#pedit-stage .ptool-img');
    if (!img?.naturalWidth) return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const x0 = Math.floor(it.x * canvas.width), y0 = Math.floor(it.y * canvas.height);
      const x1 = Math.min(canvas.width - 1, Math.ceil((it.x + it.w) * canvas.width));
      const y1 = Math.min(canvas.height - 1, Math.ceil((it.y + it.h) * canvas.height));
      const counts = new Map();
      const add = (x, y) => {
        const [r, gg, b] = g.getImageData(x, y, 1, 1).data;
        const key = `#${[r, gg, b].map(n => n.toString(16).padStart(2, '0')).join('')}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      };
      const step = Math.max(1, Math.floor((x1 - x0) / 40));
      for (let x = x0; x <= x1; x += step) { add(x, y0); add(x, y1); }
      for (let y = y0; y <= y1; y += Math.max(1, Math.floor((y1 - y0) / 10))) { add(x0, y); add(x1, y); }
      return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    } catch (_) {
      return null;
    }
  }
}
