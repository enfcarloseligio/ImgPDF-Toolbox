// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/folio.js
// Descripción: Módulo «Foliar»: numeración de páginas y sellos configurables (formato,
//              tipografía, posición, color y fecha) con vista previa en vivo.
// ═════════════════════════════════════════════════════════════════════════════

async function renderFolio(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('folio', {
    mode:       'pagina-total',
    prefix:     '',
    suffix:     '',
    separator:  '-',
    digits:     5,
    startNum:   1,
    italic:     false,
    dateFormat: 'DD/MM/AAAA',
    customDate: '',
    useToday:   true,
    fontSize:   36,
    fontWeight: 700,
    color:      '#000000',
    position:   'top_right',
    angle:      0,
    fontSource: 'system',
    marginX:    40,
    marginY:    30,
  });

  let files       = [];
  let fontPath    = null;
  let systemFonts = [];
  let gfCatalog   = [];
  const pdfInfoCache = new Map();

  let mode       = cfg.mode;
  let prefix     = cfg.prefix;
  let suffix     = cfg.suffix;
  let separator  = cfg.separator;
  let digits     = cfg.digits;
  let startNum   = cfg.startNum;
  let italic     = cfg.italic;
  let dateFormat = cfg.dateFormat;
  let customDate = cfg.customDate;
  let useToday   = cfg.useToday;
  let fontSize   = cfg.fontSize;
  let fontWeight = cfg.fontWeight;
  let color      = cfg.color || '#000000';
  let position   = cfg.position || 'top_right';
  let angle      = cfg.angle;
  let fontSource = cfg.fontSource || 'system';
  let marginX    = cfg.marginX;
  let marginY    = cfg.marginY;

  const WEIGHT_NAMES = {
    300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold',
    700: 'Bold', 800: 'ExtraBold', 900: 'Black',
  };

  const FOL_POSITIONS = [
    { value: 'top_left',      label: 'Superior izquierda' },
    { value: 'top_center',    label: 'Superior centro' },
    { value: 'top_right',     label: 'Superior derecha (expedientes)' },
    { value: 'mid_left',      label: 'Centro izquierda' },
    { value: 'center',        label: 'Centro' },
    { value: 'mid_right',     label: 'Centro derecha' },
    { value: 'bottom_left',   label: 'Inferior izquierda' },
    { value: 'bottom_center', label: 'Inferior centro' },
    { value: 'bottom_right',  label: 'Inferior derecha' },
  ];

  // Genera una muestra fiel de cómo saldrá la primera página con la configuración actual
  function sampleFolioText() {
    const pad = n => String(n).padStart(digits || 5, '0');
    const n = startNum || 1;
    if (mode === 'pagina')        return `${prefix || 'Página'} 1`;
    if (mode === 'pagina-total')  return `${prefix || 'Página'} 1 ${suffix || 'de'} 10`;
    if (mode === 'folio')         return `${prefix || 'FOLIO:'} ${pad(n)}`;
    if (mode === 'folio-prefijo') return `${prefix || 'DGCES-DEF-'}${separator || '-'}${pad(n)}${suffix || '-2026'}`;
    if (mode === 'folio-abierto') return (prefix || 'EXP-{n}-2026').replace('{n}', pad(n));
    if (mode === 'recibido')      return `${prefix || 'RECIBIDO:'} ${dateFormat}`;
    return '1';
  }

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  let preview = null;
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module module-apv">
    <div class="module-title">${icon('hash', 22)} Foliar y numerar páginas</div>
    <p class="module-desc">Agrega números de página, folios consecutivos para expedientes o sellos de recibido sobre tus PDFs. El archivo original no se modifica.</p>

    <!-- Tipo de folio -->
    <div class="option-group wide">
      <label>Formato de numeración</label>
      <div class="option-row" id="folio-mode-row"></div>
    </div>

    <!-- Configuración dinámica según modo -->
    <div id="folio-config" class="wide"></div>

    <!-- Posición en cuadrícula 3x3 -->
    <div class="option-group wide">
      <label>Posición en la página</label>
      <div class="fol-pos-wrap">
        <div class="fol-pos-grid" id="fol-pos-grid" role="group" aria-label="Posición del folio en la página"></div>
        <div class="fol-pos-info">
          <span class="fol-pos-name" id="fol-pos-name"></span>
          <span class="option-hint">Para foliar expedientes, lo habitual es la esquina superior derecha. Usa las flechas del teclado para moverte.</span>
        </div>
      </div>
      <div class="fol-margin-warn" id="fol-margin-warn" role="status" hidden></div>
    </div>

    <!-- Opciones secundarias plegadas: tipografía, color y márgenes -->
    <details class="fol-more wide" id="fol-style-more">
      <summary class="fol-more-summary">
        <span>Tipografía, color y márgenes</span>
        <span class="fol-more-value" id="fol-style-summary"></span>
      </summary>
      <div class="fol-more-body">
        <div class="fol-inline-grid">
          <div class="option-group">
            <label for="folio-size">Tamaño (px)</label>
            <input type="number" class="num-input" id="folio-size" value="${fontSize}" min="8" max="200" style="width:100%">
          </div>
          <div class="option-group">
            <label for="folio-weight">Peso</label>
            <select id="folio-weight" class="fol-select">
              <option value="300" ${fontWeight == 300 ? 'selected' : ''}>Light (300)</option>
              <option value="400" ${fontWeight == 400 ? 'selected' : ''}>Regular (400)</option>
              <option value="500" ${fontWeight == 500 ? 'selected' : ''}>Medium (500)</option>
              <option value="600" ${fontWeight == 600 ? 'selected' : ''}>SemiBold (600)</option>
              <option value="700" ${fontWeight == 700 ? 'selected' : ''}>Bold (700)</option>
              <option value="800" ${fontWeight == 800 ? 'selected' : ''}>ExtraBold (800)</option>
              <option value="900" ${fontWeight == 900 ? 'selected' : ''}>Black (900)</option>
            </select>
          </div>
          <div class="option-group">
            <label>Color</label>
            <div class="fol-color-row" id="fol-color-row" role="group" aria-label="Color del folio"></div>
          </div>
        </div>

        <div class="option-group">
          <label>Márgenes desde el borde</label>
          <div class="range-row">
            <label for="folio-margin-x" style="text-transform:none;letter-spacing:0;font-weight:500">Horizontal (X):</label>
            <input type="number" class="num-input" id="folio-margin-x" value="${marginX}" min="0" max="300">
            <span>px</span>
            <label for="folio-margin-y" style="margin-left:0.75rem;text-transform:none;letter-spacing:0;font-weight:500">Vertical (Y):</label>
            <input type="number" class="num-input" id="folio-margin-y" value="${marginY}" min="0" max="300">
            <span>px</span>
          </div>
        </div>

        <div class="option-group">
          <label>Fuente</label>
          <div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;margin-bottom:0.35rem">
            <div class="option-row" id="folio-font-source-row"></div>
            <label style="display:flex;align-items:center;gap:0.3rem;font-size:0.82rem;font-weight:400;text-transform:none;letter-spacing:0;color:var(--text);cursor:pointer">
              <input type="checkbox" id="folio-italic" ${italic ? 'checked' : ''} style="accent-color:var(--primary)"> Cursiva
            </label>
          </div>
          <div id="folio-font-picker"></div>
        </div>
      </div>
    </details>

    <!-- Vista previa real -->
    <div class="option-group" data-step="preview">
      <label>Vista previa del folio</label>
      <div id="folio-preview"></div>
    </div>

    <!-- Archivos -->
    <div class="fol-files-wrap">
      ${fileZoneHtml({ zone: 'zone-folio', pick: 'pick-folio', clear: 'clear-folio', badge: 'folio-badge', list: 'folio-list', kind: 'pdf', multiple: true })}
      <div class="fol-warn" id="fol-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('folio')}

    <div class="summary-box fol-summary" id="fol-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-folio" type="button" disabled style="width:auto">Aplicar foliado</button>
      <button class="btn-danger"  id="cancel-folio" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="fol-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="folio-progress" role="status" aria-live="polite"></div>
    <div id="folio-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  function updateStyleSummary() {
    const el = document.getElementById('fol-style-summary');
    if (!el) return;
    const weightName = WEIGHT_NAMES[Math.round(fontWeight / 100) * 100] || `${fontWeight}`;
    el.textContent = `${fontSize} px · ${weightName} · Margen ${marginX}×${marginY} px`;
  }

  function updateMarginWarning() {
    const el = document.getElementById('fol-margin-warn');
    if (!el) return;
    if (position === 'center' || position === 'mid_left' || position === 'mid_right') {
      el.hidden = false;
      el.innerHTML = `${icon('alert', 14)} <span>La posición central puede encimarse sobre el texto del documento. Comprueba la vista previa antes de aplicar.</span>`;
    } else if (marginX < 20 || marginY < 20) {
      el.hidden = false;
      el.innerHTML = `${icon('alert', 14)} <span>Márgenes menores a 20 px pueden quedar muy pegados al borde al imprimir. Revisa la vista previa.</span>`;
    } else {
      el.hidden = true;
      el.innerHTML = '';
    }
  }

  updateStyleSummary();
  updateMarginWarning();

  // ── Modos de folio con nombres orientados al uso ────────────────────────────
  const modes = [
    { label: 'Página 1 de 10 (recomendado)', value: 'pagina-total'  },
    { label: 'Página 1',                     value: 'pagina'        },
    { label: 'Folio con ceros (00001)',      value: 'folio'         },
    { label: 'Folio institucional',          value: 'folio-prefijo' },
    { label: 'Plantilla libre',              value: 'folio-abierto' },
    { label: 'Sello Recibido + fecha',       value: 'recibido'      },
  ];

  optButtons(document.getElementById('folio-mode-row'), modes, mode, val => {
    mode = val;
    saveModuleConfig('folio', { mode: val });
    renderFolioConfig();
    renderSummary();
    updatePreview();
  });

  // ── Config dinámica por modo ────────────────────────────────────────────────
  function renderFolioConfig() {
    const el = document.getElementById('folio-config');

    if (mode === 'pagina') {
      el.innerHTML = `
        <div class="summary-box">
          Numeración simple para informes o anexos. Ejemplo: <span class="fol-live-sample">${escapeHtml(sampleFolioText())}</span>
          <div style="display:flex;align-items:center;gap:0.5rem;margin-top:0.5rem;flex-wrap:wrap">
            <label for="folio-label" style="font-size:0.82rem;color:var(--text)">Etiqueta:</label>
            <input type="text" id="folio-label" class="num-input"
              style="width:140px;text-align:left" value="${escapeAttr(prefix || 'Página')}" placeholder="Página">
          </div>
        </div>`;
      document.getElementById('folio-label').addEventListener('input', e => {
        prefix = e.target.value;
        saveModuleConfig('folio', { prefix });
        renderSummary();
        updatePreview();
      });

    } else if (mode === 'pagina-total') {
      el.innerHTML = `
        <div class="summary-box">
          Muestra el número de página y el total del documento (evita hojas faltantes). Ejemplo: <span class="fol-live-sample">${escapeHtml(sampleFolioText())}</span>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label for="folio-label" style="font-size:0.82rem">Etiqueta:</label>
            <input type="text" id="folio-label" class="num-input"
              style="width:120px;text-align:left" value="${escapeAttr(prefix || 'Página')}" placeholder="Página">
            <label for="folio-sep" style="font-size:0.82rem">Separador:</label>
            <input type="text" id="folio-sep" class="num-input"
              style="width:60px;text-align:left" value="${escapeAttr(suffix || 'de')}" placeholder="de">
          </div>
        </div>`;
      document.getElementById('folio-label').addEventListener('input', e => {
        prefix = e.target.value; saveModuleConfig('folio', { prefix }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-sep').addEventListener('input', e => {
        suffix = e.target.value; saveModuleConfig('folio', { suffix }); renderSummary(); updatePreview();
      });

    } else if (mode === 'folio') {
      el.innerHTML = `
        <div class="summary-box">
          Folio consecutivo con ceros a la izquierda para expedientes; si agregas varios PDFs, la numeración continúa de uno a otro. Ejemplo: <span class="fol-live-sample">${escapeHtml(sampleFolioText())}</span>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label for="folio-label" style="font-size:0.82rem">Etiqueta:</label>
            <input type="text" id="folio-label" class="num-input"
              style="width:120px;text-align:left" value="${escapeAttr(prefix || 'FOLIO:')}" placeholder="FOLIO:">
            <label for="folio-start" style="font-size:0.82rem">Empezar en:</label>
            <input type="number" id="folio-start" class="num-input" style="width:80px" value="${startNum}" min="0">
            <label for="folio-digits" style="font-size:0.82rem">Dígitos:</label>
            <input type="number" id="folio-digits" class="num-input" style="width:70px" value="${digits}" min="1" max="10">
          </div>
        </div>`;
      document.getElementById('folio-label').addEventListener('input', e => {
        prefix = e.target.value; saveModuleConfig('folio', { prefix }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-start').addEventListener('input', e => {
        startNum = numInputValue(e.target, 1); saveModuleConfig('folio', { startNum }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-digits').addEventListener('input', e => {
        digits = numInputValue(e.target, 5); saveModuleConfig('folio', { digits }); renderSummary(); updatePreview();
      });

    } else if (mode === 'folio-prefijo') {
      el.innerHTML = `
        <div class="summary-box">
          Folio con clave de área y año (estilo numeración Bates). Ejemplo: <span class="fol-live-sample">${escapeHtml(sampleFolioText())}</span>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label for="folio-prefix" style="font-size:0.82rem">Prefijo:</label>
            <input type="text" id="folio-prefix" class="num-input"
              style="width:150px;text-align:left" value="${escapeAttr(prefix || 'DGCES-DEF-')}" placeholder="DGCES-DEF-">
            <label for="folio-sep-char" style="font-size:0.82rem">Sep.:</label>
            <input type="text" id="folio-sep-char" class="num-input" style="width:50px;text-align:left" value="${escapeAttr(separator || '-')}">
            <label for="folio-suffix" style="font-size:0.82rem">Sufijo:</label>
            <input type="text" id="folio-suffix" class="num-input"
              style="width:95px;text-align:left" value="${escapeAttr(suffix || '-2026')}" placeholder="-2026">
            <label for="folio-start" style="font-size:0.82rem">Inicio:</label>
            <input type="number" id="folio-start" class="num-input" style="width:75px" value="${startNum}" min="1">
            <label for="folio-digits" style="font-size:0.82rem">Dígitos:</label>
            <input type="number" id="folio-digits" class="num-input" style="width:70px" value="${digits}" min="1" max="10">
          </div>
        </div>`;
      document.getElementById('folio-prefix').addEventListener('input',   e => { prefix = e.target.value;    saveModuleConfig('folio', { prefix });    renderSummary(); updatePreview(); });
      document.getElementById('folio-sep-char').addEventListener('input', e => { separator = e.target.value; saveModuleConfig('folio', { separator }); renderSummary(); updatePreview(); });
      document.getElementById('folio-suffix').addEventListener('input',   e => { suffix = e.target.value;    saveModuleConfig('folio', { suffix });    renderSummary(); updatePreview(); });
      document.getElementById('folio-start').addEventListener('input',    e => { startNum = numInputValue(e.target, 1); saveModuleConfig('folio', { startNum }); renderSummary(); updatePreview(); });
      document.getElementById('folio-digits').addEventListener('input',   e => { digits = numInputValue(e.target, 5);   saveModuleConfig('folio', { digits });   renderSummary(); updatePreview(); });

    } else if (mode === 'folio-abierto') {
      el.innerHTML = `
        <div class="summary-box">
          Texto libre usando <code style="background:var(--border);padding:0.1rem 0.3rem;border-radius:3px">{n}</code> donde va el número consecutivo. Ejemplo: <span class="fol-live-sample">${escapeHtml(sampleFolioText())}</span>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label for="folio-template" style="font-size:0.82rem">Plantilla:</label>
            <input type="text" id="folio-template" class="num-input"
              style="width:210px;text-align:left" value="${escapeAttr(prefix || 'EXP-{n}-2026')}" placeholder="EXP-{n}-2026">
            <label for="folio-start" style="font-size:0.82rem">Inicio:</label>
            <input type="number" id="folio-start" class="num-input" style="width:75px" value="${startNum}" min="1">
            <label for="folio-digits" style="font-size:0.82rem">Dígitos:</label>
            <input type="number" id="folio-digits" class="num-input" style="width:70px" value="${digits}" min="1" max="10">
          </div>
        </div>`;
      document.getElementById('folio-template').addEventListener('input', e => {
        prefix = e.target.value; saveModuleConfig('folio', { prefix }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-start').addEventListener('input', e => {
        startNum = numInputValue(e.target, 1); saveModuleConfig('folio', { startNum }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-digits').addEventListener('input', e => {
        digits = numInputValue(e.target, 5); saveModuleConfig('folio', { digits }); renderSummary(); updatePreview();
      });

    } else if (mode === 'recibido') {
      const today = new Date();
      el.innerHTML = `
        <div class="summary-box">
          Sello de acuse o recepción con fecha. Ejemplo: <span class="fol-live-sample">RECIBIDO: 01/01/2026</span>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label for="folio-label" style="font-size:0.82rem">Etiqueta:</label>
            <input type="text" id="folio-label" class="num-input"
              style="width:130px;text-align:left" value="${escapeAttr(prefix || 'RECIBIDO:')}" placeholder="RECIBIDO:">
            <label for="folio-date-format" style="font-size:0.82rem">Formato de fecha:</label>
            <select id="folio-date-format" class="fol-select" style="width:auto">
              <option value="DD/MM/AAAA"    ${dateFormat === 'DD/MM/AAAA'    ? 'selected' : ''}>01/01/2026</option>
              <option value="AAAA-MM-DD"    ${dateFormat === 'AAAA-MM-DD'    ? 'selected' : ''}>2026-01-01</option>
              <option value="D de Mes AAAA" ${dateFormat === 'D de Mes AAAA' ? 'selected' : ''}>1 de enero de 2026</option>
              <option value="Mes D AAAA"    ${dateFormat === 'Mes D AAAA'    ? 'selected' : ''}>enero 1, 2026</option>
              <option value="DD-MMM-AAAA"   ${dateFormat === 'DD-MMM-AAAA'   ? 'selected' : ''}>01-ene-2026</option>
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
            <label style="display:flex;align-items:center;gap:0.3rem;font-size:0.82rem;cursor:pointer">
              <input type="checkbox" id="folio-use-today" ${useToday ? 'checked' : ''} style="accent-color:var(--primary)"> Usar fecha de hoy
            </label>
            <input type="date" id="folio-custom-date"
              value="${customDate || today.toISOString().slice(0, 10)}"
              class="fol-select" style="width:auto;display:${useToday ? 'none' : 'block'}">
          </div>
        </div>`;

      document.getElementById('folio-label').addEventListener('input', e => {
        prefix = e.target.value; saveModuleConfig('folio', { prefix }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-date-format').addEventListener('change', e => {
        dateFormat = e.target.value; saveModuleConfig('folio', { dateFormat }); renderSummary(); updatePreview();
      });
      document.getElementById('folio-use-today').addEventListener('change', e => {
        useToday = e.target.checked;
        document.getElementById('folio-custom-date').style.display = useToday ? 'none' : 'block';
        saveModuleConfig('folio', { useToday }); updatePreview();
      });
      document.getElementById('folio-custom-date').addEventListener('input', e => {
        customDate = e.target.value; saveModuleConfig('folio', { customDate }); updatePreview();
      });
    }
  }
  renderFolioConfig();

  // ── Color en muestras circulares ────────────────────────────────────────────
  const folColorPresets = [
    { label: 'Negro (recomendado)', value: '#000000' },
    { label: 'Gris oscuro',         value: '#334155' },
    { label: 'Azul marino',         value: '#1E3A8A' },
    { label: 'Rojo sello',          value: '#B91C1C' },
  ];
  const folColorRow = document.getElementById('fol-color-row');
  folColorPresets.forEach(p => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = p.value.toLowerCase() === color.toLowerCase();
    btn.className = 'fol-swatch-btn' + (isActive ? ' active' : '');
    btn.style.background = p.value;
    btn.title = p.label;
    btn.setAttribute('aria-label', p.label);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      color = p.value;
      document.getElementById('folio-color').value = p.value;
      syncFolColorSwatches();
      saveModuleConfig('folio', { color });
      updatePreview();
    });
    folColorRow.appendChild(btn);
  });
  folColorRow.insertAdjacentHTML('beforeend',
    `<input type="color" id="folio-color" class="fol-color-custom" value="${escapeAttr(color)}" title="Elegir otro color" aria-label="Elegir color personalizado">`);

  function syncFolColorSwatches() {
    folColorRow.querySelectorAll('.fol-swatch-btn').forEach((b, i) => {
      const on = folColorPresets[i].value.toLowerCase() === color.toLowerCase();
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  document.getElementById('folio-color').addEventListener('input', e => {
    color = e.target.value;
    syncFolColorSwatches();
    saveModuleConfig('folio', { color });
    updatePreview();
  });

  // ── Posición en cuadrícula 3x3 con teclado ──────────────────────────────────
  function renderPositionGrid() {
    const grid = document.getElementById('fol-pos-grid');
    const nameEl = document.getElementById('fol-pos-name');
    if (!grid) return;
    grid.innerHTML = '';
    const btns = [];

    FOL_POSITIONS.forEach((cell, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = position === cell.value;
      btn.className = 'fol-pos-cell' + (isSelected ? ' active' : '');
      btn.title = cell.label;
      btn.setAttribute('aria-label', cell.label);
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.innerHTML = '<span class="fol-pos-dot" aria-hidden="true"></span>';
      btn.addEventListener('click', () => {
        position = cell.value;
        saveModuleConfig('folio', { position });
        renderPositionGrid();
        updateMarginWarning();
        updatePreview();
      });
      btn.addEventListener('keydown', e => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % 9;
        else if (e.key === 'ArrowLeft') nextIdx = (idx + 8) % 9;
        else if (e.key === 'ArrowDown') nextIdx = (idx + 3) % 9;
        else if (e.key === 'ArrowUp') nextIdx = (idx + 6) % 9;
        if (nextIdx === null) return;
        e.preventDefault();
        btns[nextIdx].focus();
        btns[nextIdx].click();
      });
      grid.appendChild(btn);
      btns.push(btn);
    });

    const cur = FOL_POSITIONS.find(c => c.value === position) || FOL_POSITIONS[2];
    if (nameEl) nameEl.textContent = cur.label;
  }
  renderPositionGrid();

  // ── Fuente ──────────────────────────────────────────────────────────────────
  async function syncStyleFromFont(file) {
    const info = file ? await window.api.getFontInfo(file) : null;
    if (!info?.ok) return;
    fontWeight = info.weight;
    italic = info.italic;
    document.getElementById('folio-weight').value = String(Math.round(info.weight / 100) * 100);
    document.getElementById('folio-italic').checked = italic;
    saveModuleConfig('folio', { fontWeight, italic });
    updateStyleSummary();
    updatePreview();
  }

  function renderFolioFontPicker() {
    buildFontPicker({
      pickerId: 'folio-font-picker', fontSource, getFontWeight: () => fontWeight,
      systemFonts, gfCatalog,
      onFontPath: p => { fontPath = p; updatePreview(); },
      onFontChosen: syncStyleFromFont,
      onFontsLoaded: f => { systemFonts.length = 0; systemFonts.push(...f); },
      onPreview: updatePreview,
    });
  }

  optButtons(document.getElementById('folio-font-source-row'), [
    { icon: 'monitor', label: 'Sistema',      value: 'system' },
    { icon: 'globe',   label: 'Google Fonts', value: 'google' },
  ], fontSource, val => {
    fontSource = val;
    saveModuleConfig('folio', { fontSource: val });
    renderFolioFontPicker();
  });
  renderFolioFontPicker();

  document.getElementById('folio-italic').addEventListener('change', e => {
    italic = e.target.checked; saveModuleConfig('folio', { italic }); updatePreview();
  });
  document.getElementById('folio-size').addEventListener('input', e => {
    fontSize = numInputValue(e.target, 36); saveModuleConfig('folio', { fontSize }); updateStyleSummary(); updatePreview();
  });
  document.getElementById('folio-weight').addEventListener('change', e => {
    fontWeight = parseInt(e.target.value, 10); saveModuleConfig('folio', { fontWeight }); updateStyleSummary();
    const familyInput = document.getElementById('folio-font-picker-gf-family');
    if (fontSource === 'google' && familyInput && familyInput.value.trim()) {
      document.getElementById('folio-font-picker-gf-load').click();
    } else {
      updatePreview();
    }
  });
  document.getElementById('folio-margin-x').addEventListener('input', e => {
    marginX = numInputValue(e.target, 40); saveModuleConfig('folio', { marginX }); updateStyleSummary(); updateMarginWarning(); updatePreview();
  });
  document.getElementById('folio-margin-y').addEventListener('input', e => {
    marginY = numInputValue(e.target, 30); saveModuleConfig('folio', { marginY }); updateStyleSummary(); updateMarginWarning(); updatePreview();
  });

  // ── Vista previa real ───────────────────────────────────────────────────────
  function updatePreview() { preview?.refresh(); }
  preview = createAnnotationPreview(document.getElementById('folio-preview'), {
    tool: 'folio',
    getFile: () => files[0],
    getParams: () => ({
      mode, prefix, suffix, separator, digits, startNum,
      italic, dateFormat, customDate, useToday,
      fontSize, fontWeight, color, position, angle, marginX, marginY, fontPath,
    }),
  });

  // ── Lista de PDFs con páginas/peso y aviso de protegidos/dañados ────────────
  function renderFolioList() {
    const list = document.getElementById('folio-list');
    const warn = document.getElementById('fol-warn');
    if (!list) return;
    list.classList.remove('igal', 'is-sortable');

    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    const unreadable = files.filter(f => {
      const info = pdfInfoCache.get(f);
      return info && (!info.ok || !info.pages);
    });

    if (warn) {
      if (unreadable.length) {
        const msg = unreadable.length === 1
          ? '1 PDF está protegido con contraseña o dañado y no podrá foliarse.'
          : `${unreadable.length} PDFs están protegidos con contraseña o dañados y no podrán foliarse.`;
        warn.hidden = false;
        warn.innerHTML = `<span class="fol-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="fol-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#fol-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadable });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="fol-meta fol-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="fol-meta fol-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="fol-meta fol-meta-ok">${pagesText}${sizeText}</span>`;
        }
      }
      const name = basename(f);
      return `<div class="file-item">
        <span class="file-name" title="${escapeAttr(f)}">${icon('file', 14)} ${escapeHtml(name)}</span>
        ${metaHtml}
        <button class="file-remove" type="button" data-idx="${i}" title="Quitar" aria-label="Quitar ${escapeAttr(name)}">${icon('close', 14)}</button>
      </div>`;
    }).join('');

    list.querySelectorAll('.file-remove').forEach(btn => {
      btn.addEventListener('click', () => onRemove(files[parseInt(btn.dataset.idx, 10)]));
    });
  }

  async function inspectPdfFiles(paths) {
    const pending = paths.filter(f => !pdfInfoCache.has(f));
    if (!pending.length) return;
    await Promise.all(pending.map(async f => {
      try {
        const res = await window.api.getPdfInfo(f);
        pdfInfoCache.set(f, res && res.ok ? { ok: true, pages: res.pages || 0, bytes: res.bytes || 0 } : { ok: false, pages: 0, bytes: 0 });
      } catch (_) {
        pdfInfoCache.set(f, { ok: false, pages: 0, bytes: 0 });
      }
    }));
    renderFolioList();
    renderSummary();
    updateRun();
  }

  // ── Resumen previo ──────────────────────────────────────────────────────────
  function renderSummary() {
    const box = document.getElementById('fol-summary');
    if (!box) return;
    if (!files.length) {
      box.innerHTML = iconLabel('info', 'Agrega uno o más PDFs para ver el resumen del foliado.', 14);
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="fol-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="fol-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }

    const posObj = FOL_POSITIONS.find(p => p.value === position) || FOL_POSITIONS[2];
    box.innerHTML = `<div>${icon('info', 14)} Se foliarán <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}) en <strong>${escapeHtml(posObj.label)}</strong>. Los archivos saldrán con terminación <code>-foliado.pdf</code>.</div>`;
  }

  // ── Archivos ────────────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderFolioList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'folio-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderFolioList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectPdfFiles(added);
  };

  document.getElementById('pick-folio').addEventListener('click', async () => addFiles(await pickFiles('pdf')));
  document.getElementById('clear-folio').addEventListener('click', () => {
    files = [];
    renderFolioList();
    renderSummary();
    document.getElementById('folio-result').innerHTML = '';
    updateRun();
  });
  document.getElementById('folio-pick').addEventListener('click', () => pickOutputDir('folio-path').then(updateRun));
  bindDragDrop('zone-folio', FILE_KINDS.pdf.extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Aplicar foliado';
    return files.length === 1 ? 'Foliar 1 PDF' : `Foliar ${files.length} PDFs`;
  }

  function updateRun() {
    updatePreview();
    const btn  = document.getElementById('run-folio');
    const hint = document.getElementById('fol-hint');
    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-folio').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('folio-badge').textContent   = fileCountText(files.length, 'pdf');

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-folio').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando foliado...');
  });

  document.getElementById('run-folio').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-folio'), cancel = document.getElementById('cancel-folio');
    btn.disabled = true; btn.textContent = 'Foliando...';
    cancel.style.display = 'inline-block';
    document.getElementById('folio-result').innerHTML = '';

    const res = await runWithProgress('folio', 'folio-progress', () => window.api.applyFolio({
      files, mode, prefix, suffix, separator, digits, startNum,
      italic, dateFormat, customDate, useToday,
      fontSize, fontWeight, color, position, angle,
      marginX, marginY, fontPath,
      outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok  = res.filter(r => r.ok);
    const err = res.filter(r => !r.ok);
    document.getElementById('folio-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) foliado(s)`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`${ok.length} PDF(s) foliados correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderFolioList();
  renderSummary();
  updateRun();
  if (ctx && Array.isArray(ctx.files) && ctx.files.length) addFiles(ctx.files);
}
