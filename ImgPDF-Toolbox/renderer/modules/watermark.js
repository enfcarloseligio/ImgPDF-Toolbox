// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/watermark.js
// Descripción: Módulo «Marca de agua — Texto»: estampa texto personalizado, orientado y
//              posicionado sobre imágenes y PDFs, con selector de tipografía y vista previa.
// ═════════════════════════════════════════════════════════════════════════════

async function renderWatermark(ctx = {}) {
  // La categoría desde la que se abre decide el tipo de archivo: PDF o imagen
  const kind = ctx.context === 'image' ? 'image' : 'pdf';

  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('watermark', {
    text: 'CONFIDENCIAL', fontSize: 72, fontWeight: 400,
    opacity: 25, orientation: 'diagonal_asc', angle: -45, position: 'center',
    color: '#64748B', repeatMode: 'single',
    repeatGapH: 200, repeatGapV: 150,
    fontSource: 'system',
  });

  let files       = [];
  let text        = cfg.text;
  let fontPath    = null;
  let fontSize    = cfg.fontSize;
  let fontWeight  = cfg.fontWeight;
  let opacity     = cfg.opacity;
  let orientation = cfg.orientation || 'diagonal_asc';
  let angle       = cfg.angle ?? -45;
  let position    = cfg.position || 'center';
  let color       = cfg.color || '#64748B';
  let repeatMode  = cfg.repeatMode || 'single';
  let repeatGapH  = cfg.repeatGapH;
  let repeatGapV  = cfg.repeatGapV;
  let fontSource  = cfg.fontSource || 'system';
  const systemFonts  = [];
  const gfCatalog    = [];
  const pdfInfoCache = new Map();

  const orientationAngles = {
    diagonal_asc:  -45,
    diagonal_desc:  45,
    horizontal:      0,
    vertical:      -90,
  };
  angle = orientationAngles[orientation] ?? angle;

  const WEIGHT_NAMES = {
    100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular',
    500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black',
  };

  const WM_POSITIONS = [
    { value: 'top_left',     label: 'Superior izquierda',  row: 0, col: 0 },
    { value: null,           label: '',                    row: 0, col: 1 },
    { value: 'top_right',    label: 'Superior derecha',    row: 0, col: 2 },
    { value: null,           label: '',                    row: 1, col: 0 },
    { value: 'center',       label: 'Centro (recomendado)',row: 1, col: 1 },
    { value: null,           label: '',                    row: 1, col: 2 },
    { value: 'bottom_left',  label: 'Inferior izquierda',  row: 2, col: 0 },
    { value: null,           label: '',                    row: 2, col: 1 },
    { value: 'bottom_right', label: 'Inferior derecha',    row: 2, col: 2 },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  let preview = null;
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module module-apv">
    <div class="module-title">${icon('droplet', 22)} Marca de agua de texto</div>
    <p class="module-desc">Estampa un texto semitransparente («CONFIDENCIAL», «COPIA», «BORRADOR»…) sobre ${kind === 'image' ? 'tus imágenes' : 'todas las páginas de tus PDFs'}. El archivo original no se modifica.</p>

    <!-- Texto y sugerencias rápidas -->
    <div class="option-group wide">
      <label for="wm-text">Texto de la marca</label>
      <input type="text" id="wm-text" class="num-input"
        style="width:100%;text-align:left;font-size:0.9rem"
        value="${escapeAttr(text)}" placeholder="Escribe el texto de la marca…">
      <div class="option-row" id="shortcut-row" role="group" aria-label="Sugerencias rápidas de texto"></div>
    </div>

    <!-- Color en muestras circulares + personalizado -->
    <div class="option-group">
      <label>Color</label>
      <div class="wm-color-row" id="wm-color-row" role="group" aria-label="Color de la marca de agua"></div>
    </div>

    <!-- Opacidad con deslizador y campo numérico -->
    <div class="option-group">
      <label for="wm-opacity">Opacidad (%)</label>
      <div class="wm-range-wrap">
        <input type="range" id="wm-opacity-range" min="5" max="100" value="${opacity}" aria-label="Opacidad en porcentaje">
        <input type="number" class="num-input" id="wm-opacity" value="${opacity}" min="5" max="100" style="width:68px">
      </div>
      <p class="option-hint">Entre 15% y 30% se lee el contenido y la marca sigue visible.</p>
    </div>

    <!-- Orientación -->
    <div class="option-group wide">
      <label>Orientación</label>
      <div class="option-row" id="orientation-row"></div>
    </div>

    <!-- Distribución -->
    <div class="option-group wide">
      <label>Distribución</label>
      <div class="option-row" id="repeat-row"></div>
      <div id="repeat-gap-row" style="display:none;margin-top:0.35rem">
        <div class="range-row">
          <label for="wm-gap-h" style="text-transform:none;letter-spacing:0;font-weight:500">Separación horizontal:</label>
          <input type="number" class="num-input" id="wm-gap-h" value="${repeatGapH}" min="50" max="800">
          <span>px</span>
          <label for="wm-gap-v" style="margin-left:0.75rem;text-transform:none;letter-spacing:0;font-weight:500">Vertical:</label>
          <input type="number" class="num-input" id="wm-gap-v" value="${repeatGapV}" min="30" max="600">
          <span>px</span>
        </div>
      </div>
    </div>

    <!-- Posición en cuadrícula 3x3 (solo en Palabra única) -->
    <div class="option-group wide" id="position-group">
      <label>Posición en la página</label>
      <div class="wm-pos-wrap">
        <div class="wm-pos-grid" id="wm-pos-grid" role="group" aria-label="Posición de la marca de texto"></div>
        <div class="wm-pos-info">
          <span class="wm-pos-name" id="wm-pos-name"></span>
          <span class="option-hint">Elige una esquina o el centro. Usa las flechas del teclado para moverte.</span>
        </div>
      </div>
    </div>

    <!-- Opciones secundarias plegadas: tipografía, tamaño y peso -->
    <details class="wm-more wide" id="wm-typo-more">
      <summary class="wm-more-summary">
        <span>Tipografía y tamaño</span>
        <span class="wm-more-value" id="wm-typo-summary"></span>
      </summary>
      <div class="wm-more-body">
        <div class="wm-inline-grid">
          <div class="option-group">
            <label for="wm-size">Tamaño (px)</label>
            <input type="number" class="num-input" id="wm-size" value="${fontSize}" min="10" max="300" style="width:100%">
          </div>
          <div class="option-group">
            <label for="wm-weight">Peso</label>
            <select id="wm-weight" class="wm-select">
              <option value="100" ${fontWeight == 100 ? 'selected' : ''}>Thin (100)</option>
              <option value="200" ${fontWeight == 200 ? 'selected' : ''}>ExtraLight (200)</option>
              <option value="300" ${fontWeight == 300 ? 'selected' : ''}>Light (300)</option>
              <option value="400" ${fontWeight == 400 ? 'selected' : ''}>Regular (400)</option>
              <option value="500" ${fontWeight == 500 ? 'selected' : ''}>Medium (500)</option>
              <option value="600" ${fontWeight == 600 ? 'selected' : ''}>SemiBold (600)</option>
              <option value="700" ${fontWeight == 700 ? 'selected' : ''}>Bold (700)</option>
              <option value="800" ${fontWeight == 800 ? 'selected' : ''}>ExtraBold (800)</option>
              <option value="900" ${fontWeight == 900 ? 'selected' : ''}>Black (900)</option>
            </select>
          </div>
        </div>
        <div class="option-group">
          <label>Fuente</label>
          <div class="option-row" id="font-source-row"></div>
          <div id="font-picker" style="margin-top:0.35rem"></div>
        </div>
      </div>
    </details>

    <!-- Vista previa real -->
    <div class="option-group" data-step="preview">
      <label>Vista previa</label>
      <div id="wm-preview"></div>
    </div>

    <!-- Archivos -->
    <div class="wm-files-wrap">
      ${fileZoneHtml({ zone: 'zone-wm', pick: 'pick-wm', clear: 'clear-wm', badge: 'wm-badge', list: 'wm-list', kind, multiple: true })}
      <div class="wm-warn" id="wm-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('wm')}

    <div class="summary-box wm-summary" id="wm-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-wm" type="button" disabled style="width:auto">Aplicar marca de texto</button>
      <button class="btn-danger"  id="cancel-wm" type="button" style="display:none;width:auto">Cancelar</button>
      ${counterpartButtonHtml('wm', kind, 'Marca de texto')}
      <span class="action-hint" id="wm-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="wm-progress" role="status" aria-live="polite"></div>
    <div id="wm-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);
  bindCounterpart('wm', kind, 'watermark');

  // ── Resumen de tipografía en cabecera del bloque plegable ───────────────────
  function updateTypoSummary() {
    const el = document.getElementById('wm-typo-summary');
    if (!el) return;
    const weightName = WEIGHT_NAMES[Math.round(fontWeight / 100) * 100] || `${fontWeight}`;
    const srcLabel = fontSource === 'google' ? 'Google Fonts' : 'Sistema';
    el.textContent = `${fontSize} px · ${weightName} · ${srcLabel}`;
  }
  updateTypoSummary();

  // ── Vista previa real ───────────────────────────────────────────────────────
  function updatePreview() { preview?.refresh(); }
  preview = createAnnotationPreview(document.getElementById('wm-preview'), {
    tool: 'watermark',
    getFile: () => files[0],
    getParams: () => text.trim()
      ? { text, fontPath, fontWeight, fontSize, opacity, angle, position, color, repeatMode, repeatGapH, repeatGapV }
      : { error: 'Escribe el texto de la marca de agua para ver la vista previa.' },
  });

  // ── Atajos de texto ─────────────────────────────────────────────────────────
  const shortcutRow = document.getElementById('shortcut-row');
  ['CONFIDENCIAL', 'COPIA', 'BORRADOR', 'USO INTERNO', 'NO COPIAR', 'PRELIMINAR'].forEach(s => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opt-btn' + (text === s ? ' active' : '');
    btn.setAttribute('aria-pressed', String(text === s));
    btn.textContent = s;
    btn.addEventListener('click', () => {
      text = s;
      document.getElementById('wm-text').value = s;
      shortcutRow.querySelectorAll('.opt-btn').forEach(b => {
        const on = b.textContent === s;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      saveModuleConfig('watermark', { text: s });
      renderSummary();
      updateRun();
      updatePreview();
    });
    shortcutRow.appendChild(btn);
  });

  document.getElementById('wm-text').addEventListener('input', e => {
    text = e.target.value;
    shortcutRow.querySelectorAll('.opt-btn').forEach(b => {
      const on = b.textContent === text;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    saveModuleConfig('watermark', { text });
    renderSummary();
    updateRun();
    updatePreview();
  });

  // ── Color en muestras circulares ────────────────────────────────────────────
  const colorPresets = [
    { label: 'Gris (recomendado)', value: '#64748B' },
    { label: 'Rojo',               value: '#DC2626' },
    { label: 'Azul',               value: '#0A66C2' },
    { label: 'Negro',              value: '#0F172A' },
  ];
  const colorRow = document.getElementById('wm-color-row');
  colorPresets.forEach(p => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = p.value.toLowerCase() === color.toLowerCase();
    btn.className = 'wm-swatch-btn' + (isActive ? ' active' : '');
    btn.style.background = p.value;
    btn.title = p.label;
    btn.setAttribute('aria-label', p.label);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      color = p.value;
      document.getElementById('wm-color').value = p.value;
      syncColorSwatches();
      saveModuleConfig('watermark', { color });
      updatePreview();
    });
    colorRow.appendChild(btn);
  });
  colorRow.insertAdjacentHTML('beforeend',
    `<input type="color" id="wm-color" class="wm-color-custom" value="${escapeAttr(color)}" title="Elegir otro color" aria-label="Elegir color personalizado">`);

  function syncColorSwatches() {
    colorRow.querySelectorAll('.wm-swatch-btn').forEach((b, i) => {
      const on = colorPresets[i].value.toLowerCase() === color.toLowerCase();
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  document.getElementById('wm-color').addEventListener('input', e => {
    color = e.target.value;
    syncColorSwatches();
    saveModuleConfig('watermark', { color });
    updatePreview();
  });

  // ── Opacidad (deslizador + número) ──────────────────────────────────────────
  const opacityRange = document.getElementById('wm-opacity-range');
  const opacityNum   = document.getElementById('wm-opacity');
  opacityRange.addEventListener('input', e => {
    opacity = parseInt(e.target.value, 10);
    opacityNum.value = opacity;
    saveModuleConfig('watermark', { opacity });
    updatePreview();
  });
  opacityNum.addEventListener('input', e => {
    opacity = numInputValue(e.target, 25);
    opacityRange.value = opacity;
    saveModuleConfig('watermark', { opacity });
    updatePreview();
  });

  // ── Orientación (Ángulo) ────────────────────────────────────────────────────
  optButtons(document.getElementById('orientation-row'), [
    { label: 'Diagonal ascendente (-45°, recomendado)', value: 'diagonal_asc'  },
    { label: 'Diagonal descendente (45°)',              value: 'diagonal_desc' },
    { label: 'Horizontal (0°)',                         value: 'horizontal'    },
    { label: 'Vertical (90°)',                          value: 'vertical'      },
  ], orientation, val => {
    orientation = val;
    angle = orientationAngles[val] ?? 0;
    saveModuleConfig('watermark', { orientation: val, angle });
    updatePreview();
  });

  // ── Distribución (Palabra única vs Mosaico) ─────────────────────────────────
  optButtons(document.getElementById('repeat-row'), [
    { label: 'Palabra única (recomendado)', value: 'single' },
    { label: 'Mosaico repetido',            value: 'tile'   },
  ], repeatMode, val => {
    repeatMode = val;
    saveModuleConfig('watermark', { repeatMode: val });
    document.getElementById('repeat-gap-row').style.display = val === 'tile' ? 'block' : 'none';
    document.getElementById('position-group').style.display = val === 'tile' ? 'none'  : '';
    renderSummary();
    updatePreview();
  });
  document.getElementById('repeat-gap-row').style.display = repeatMode === 'tile' ? 'block' : 'none';
  document.getElementById('position-group').style.display = repeatMode === 'tile' ? 'none'  : '';

  // ── Posición en cuadrícula 3x3 con soporte de teclado ───────────────────────
  function renderPositionGrid() {
    const grid = document.getElementById('wm-pos-grid');
    const nameEl = document.getElementById('wm-pos-name');
    if (!grid) return;
    grid.innerHTML = '';
    const activeButtons = [];

    WM_POSITIONS.forEach(cell => {
      if (!cell.value) {
        const empty = document.createElement('span');
        empty.className = 'wm-pos-empty';
        empty.setAttribute('aria-hidden', 'true');
        grid.appendChild(empty);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = position === cell.value;
      btn.className = 'wm-pos-cell' + (isSelected ? ' active' : '');
      btn.title = cell.label;
      btn.setAttribute('aria-label', cell.label);
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.innerHTML = '<span class="wm-pos-dot" aria-hidden="true"></span>';
      btn.addEventListener('click', () => {
        position = cell.value;
        saveModuleConfig('watermark', { position });
        renderPositionGrid();
        updatePreview();
      });
      grid.appendChild(btn);
      activeButtons.push(btn);
    });

    const cur = WM_POSITIONS.find(c => c.value === position) || WM_POSITIONS[4];
    if (nameEl) nameEl.textContent = cur.label;

    activeButtons.forEach((btn, idx) => {
      btn.addEventListener('keydown', e => {
        if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
        const next = activeButtons[(idx + delta + activeButtons.length) % activeButtons.length];
        next.focus();
        next.click();
      });
    });
  }
  renderPositionGrid();

  // ── Fuente ──────────────────────────────────────────────────────────────────
  optButtons(document.getElementById('font-source-row'), [
    { icon: 'monitor', label: 'Fuentes del sistema', value: 'system' },
    { icon: 'globe',   label: 'Google Fonts',        value: 'google' },
  ], fontSource, val => {
    fontSource = val;
    saveModuleConfig('watermark', { fontSource: val });
    updateTypoSummary();
    renderFontPicker();
  });

  async function syncWeightFromFont(file) {
    const info = file ? await window.api.getFontInfo(file) : null;
    if (!info?.ok) return;
    fontWeight = info.weight;
    const select = document.getElementById('wm-weight');
    if (select) select.value = String(Math.round(info.weight / 100) * 100);
    saveModuleConfig('watermark', { fontWeight });
    updateTypoSummary();
    updatePreview();
  }

  function renderFontPicker() {
    buildFontPicker({
      pickerId: 'font-picker', fontSource, getFontWeight: () => fontWeight,
      systemFonts, gfCatalog,
      onFontPath: p => { fontPath = p; },
      onFontChosen: syncWeightFromFont,
      onFontsLoaded: f => { systemFonts.length = 0; systemFonts.push(...f); },
      onPreview: updatePreview,
    });
  }
  renderFontPicker();

  // ── Controles numéricos y peso ──────────────────────────────────────────────
  const bindNum = (id, setter, key) => {
    document.getElementById(id)?.addEventListener('input', e => {
      const v = numInputValue(e.target, 0);
      setter(v);
      saveModuleConfig('watermark', { [key]: v });
      updateTypoSummary();
      updatePreview();
    });
  };
  bindNum('wm-size',  v => { fontSize   = v; }, 'fontSize');
  bindNum('wm-gap-h', v => { repeatGapH = v; }, 'repeatGapH');
  bindNum('wm-gap-v', v => { repeatGapV = v; }, 'repeatGapV');

  document.getElementById('wm-weight').addEventListener('change', e => {
    fontWeight = parseInt(e.target.value, 10);
    saveModuleConfig('watermark', { fontWeight });
    updateTypoSummary();
    const familyInput = document.getElementById('font-picker-gf-family');
    if (fontSource === 'google' && familyInput && familyInput.value.trim()) {
      document.getElementById('font-picker-gf-load').click();
    } else {
      updatePreview();
    }
  });

  // ── Lista de archivos con páginas/peso y aviso de PDF protegidos/dañados ────
  function renderWmList() {
    const warn = document.getElementById('wm-warn');
    if (kind !== 'pdf') {
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      renderFileList('wm-list', files, onRemove);
      return;
    }

    const list = document.getElementById('wm-list');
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
          ? '1 PDF está protegido con contraseña o dañado y no podrá procesarse.'
          : `${unreadable.length} PDFs están protegidos con contraseña o dañados y no podrán procesarse.`;
        warn.hidden = false;
        warn.innerHTML = `<span class="wm-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="wm-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#wm-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadable });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="wm-meta wm-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="wm-meta wm-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="wm-meta wm-meta-ok">${pagesText}${sizeText}</span>`;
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
    if (kind !== 'pdf') return;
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
    renderWmList();
    renderSummary();
    updateRun();
  }

  // ── Resumen previo ──────────────────────────────────────────────────────────
  function renderSummary() {
    const box = document.getElementById('wm-summary');
    if (!box) return;
    if (!files.length) {
      box.innerHTML = iconLabel('info', `Agrega uno o más ${kind === 'image' ? 'archivos de imagen' : 'PDFs'} para ver el resumen antes de aplicar la marca.`, 14);
      return;
    }
    if (!text.trim()) {
      box.innerHTML = `<span class="wm-err-msg">${iconLabel('alert', 'Escribe el texto de la marca de agua para continuar.', 14)}</span>`;
      return;
    }

    const modeDesc = repeatMode === 'tile' ? 'en mosaico repetido' : 'en posición única';
    if (kind === 'image') {
      box.innerHTML = `<div>${icon('info', 14)} Se estampará <strong>«${escapeHtml(text.trim())}»</strong> (${modeDesc}) sobre <strong>${files.length}</strong> ${files.length === 1 ? 'imagen' : 'imágenes'}. Saldrán con terminación <code>-wm</code>.</div>`;
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="wm-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="wm-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }
    box.innerHTML = `<div>${icon('info', 14)} Se estampará <strong>«${escapeHtml(text.trim())}»</strong> (${modeDesc}) en todas las páginas de <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}). Saldrán con terminación <code>-wm.pdf</code>.</div>`;
  }

  // ── Archivos ────────────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderWmList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'wm-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderWmList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectPdfFiles(added);
  };

  document.getElementById('pick-wm').addEventListener('click', async () => addFiles(await pickFiles(kind)));
  document.getElementById('clear-wm').addEventListener('click', () => {
    files = [];
    renderWmList();
    renderSummary();
    document.getElementById('wm-result').innerHTML = '';
    updateRun();
  });
  document.getElementById('wm-pick').addEventListener('click', () => pickOutputDir('wm-path').then(updateRun));
  bindDragDrop('zone-wm', FILE_KINDS[kind].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Aplicar marca de texto';
    const noun = kind === 'image' ? (files.length === 1 ? 'imagen' : 'imágenes') : (files.length === 1 ? 'PDF' : 'PDFs');
    return `Aplicar marca a ${files.length} ${noun}`;
  }

  function updateRun() {
    updatePreview();
    const btn  = document.getElementById('run-wm');
    const hint = document.getElementById('wm-hint');
    btn.disabled = !(files.length && text.trim() && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-wm').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('wm-badge').textContent   = fileCountText(files.length, kind);

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = `Agrega al menos ${kind === 'image' ? 'una imagen' : 'un PDF'} para continuar.`;
      else if (!text.trim())  hint.textContent = 'Escribe el texto de la marca de agua.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-wm').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando marca de agua...');
  });

  document.getElementById('run-wm').addEventListener('click', async () => {
    if (!text.trim()) { notify.warning('Escribe el texto de la marca de agua.'); return; }
    setProcessing(true);
    const btn = document.getElementById('run-wm'), cancel = document.getElementById('cancel-wm');
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    document.getElementById('wm-result').innerHTML = '';

    const res = await runWithProgress('watermark', 'wm-progress', () => window.api.watermarkText({
      files, text, fontPath, fontSize, fontWeight, opacity, angle,
      position, color, repeatMode, repeatGapH, repeatGapV,
      outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok  = res.filter(r => r.ok);
    const err = res.filter(r => !r.ok);
    document.getElementById('wm-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} archivo(s) procesado(s)`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`Marca de agua aplicada en ${ok.length} archivo(s).`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderWmList();
  renderSummary();
  updateRun();
  if (ctx && Array.isArray(ctx.files) && ctx.files.length) addFiles(ctx.files);
}
