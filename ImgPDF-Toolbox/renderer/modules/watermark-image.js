// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/watermark-image.js
// Descripción: Módulo «Marca de agua — Imagen»: estampa un logo o firma sobre imágenes y
//              PDFs con tamaño, opacidad, posición, ángulo y repetición configurables.
// ═════════════════════════════════════════════════════════════════════════════

async function renderWatermarkImage(ctx = {}) {
  // La categoría desde la que se abre decide el tipo de archivo: PDF o imagen
  const kind = ctx.context === 'image' ? 'image' : 'pdf';

  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('watermark-image', {
    sizePercent: 25,
    opacity:     35,
    position:    'bottom_right',
    angle:       0,
    repeatMode:  'single',
    repeatGapH:  300,
    repeatGapV:  200,
    marginX:     40,
    marginY:     30,
  });

  let files       = [];
  let markFile    = null;
  const pdfInfoCache = new Map();

  let sizePercent = snapTo(cfg.sizePercent, [10, 25, 50, 75], 25);
  let opacity     = cfg.opacity;
  let position    = cfg.position || 'bottom_right';
  let angle       = cfg.angle ?? 0;
  let repeatMode  = cfg.repeatMode || 'single';
  let repeatGapH  = cfg.repeatGapH;
  let repeatGapV  = cfg.repeatGapV;
  let marginX     = cfg.marginX;
  let marginY     = cfg.marginY;

  const WMI_POSITIONS = [
    { value: 'top_left',      label: 'Superior izquierda' },
    { value: 'top_center',    label: 'Superior centro' },
    { value: 'top_right',     label: 'Superior derecha' },
    { value: 'mid_left',      label: 'Centro izquierda' },
    { value: 'center',        label: 'Centro' },
    { value: 'mid_right',     label: 'Centro derecha' },
    { value: 'bottom_left',   label: 'Inferior izquierda' },
    { value: 'bottom_center', label: 'Inferior centro' },
    { value: 'bottom_right',  label: 'Inferior derecha (recomendado)' },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  let preview = null;
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module module-apv">
    <div class="module-title">${icon('tag', 22)} Marca de agua de imagen</div>
    <p class="module-desc">Superpone un logotipo o sello sobre ${kind === 'image' ? 'tus imágenes' : 'todas las páginas de tus PDFs'}. Usa un PNG con fondo transparente para evitar recuadros blancos.</p>

    <!-- Imagen de marca -->
    <div class="option-group">
      <label>Imagen de marca (PNG, JPG, SVG o WebP)</label>
      ${fileZoneHtml({ zone: 'zone-mark', pick: 'pick-mark', clear: 'clear-mark', badge: 'mark-badge', list: 'mark-list', kind: 'image', multiple: false })}
      <p class="option-hint" id="wmi-mark-hint">Se recomienda PNG con fondo transparente; JPG agregará un recuadro sólido.</p>
    </div>

    <!-- Archivos destino -->
    <div class="option-group">
      <label>Archivos a procesar</label>
      <div class="wmi-files-wrap">
        ${fileZoneHtml({ zone: 'zone-wmi', pick: 'pick-wmi', clear: 'clear-wmi', badge: 'wmi-badge', list: 'wmi-list', kind, multiple: true })}
        <div class="wmi-warn" id="wmi-warn" role="alert" hidden></div>
      </div>
    </div>

    <!-- Tamaño relativo -->
    <div class="option-group wide">
      <label>Tamaño relativo al ancho de la página</label>
      <div class="option-row" id="size-row"></div>
      <p class="option-hint">La imagen se escala sin deformarse según el ancho de cada página o foto.</p>
    </div>

    <!-- Opacidad -->
    <div class="option-group wide">
      <label for="wmi-opacity">Opacidad (%)</label>
      <div class="wmi-range-wrap">
        <input type="range" id="wmi-opacity-range" min="5" max="100" value="${opacity}" aria-label="Opacidad en porcentaje">
        <input type="number" class="num-input" id="wmi-opacity" value="${opacity}" min="5" max="100" style="width:68px">
        <span style="font-size:0.82rem;color:var(--text-muted)">%</span>
      </div>
      <p class="option-hint">Para logotipos de fondo usa 20–40%; para sellos visibles usa 70–100%.</p>
    </div>

    <!-- Distribución -->
    <div class="option-group wide">
      <label>Distribución</label>
      <div class="option-row" id="repeat-row"></div>
      <div id="repeat-gap-section" style="display:none;margin-top:0.35rem">
        <div class="range-row">
          <label for="wmi-gap-h" style="text-transform:none;letter-spacing:0;font-weight:500">Separación horizontal:</label>
          <input type="number" class="num-input" id="wmi-gap-h" value="${repeatGapH}" min="50" max="800">
          <span>px</span>
          <label for="wmi-gap-v" style="margin-left:0.75rem;text-transform:none;letter-spacing:0;font-weight:500">Vertical:</label>
          <input type="number" class="num-input" id="wmi-gap-v" value="${repeatGapV}" min="30" max="600">
          <span>px</span>
        </div>
      </div>
    </div>

    <!-- Posición en cuadrícula 3x3 (solo modo único) -->
    <div class="option-group wide" id="position-section">
      <label>Posición en la página</label>
      <div class="wmi-pos-wrap">
        <div class="wmi-pos-grid" id="wmi-pos-grid" role="group" aria-label="Posición de la imagen de marca"></div>
        <div class="wmi-pos-info">
          <span class="wmi-pos-name" id="wmi-pos-name"></span>
          <span class="option-hint">Elige cualquiera de las 9 posiciones. Usa las flechas del teclado para moverte.</span>
        </div>
      </div>
    </div>

    <!-- Opciones secundarias plegadas: orientación y márgenes -->
    <details class="wmi-more wide" id="wmi-adv-more">
      <summary class="wmi-more-summary">
        <span>Orientación y márgenes</span>
        <span class="wmi-more-value" id="wmi-adv-summary"></span>
      </summary>
      <div class="wmi-more-body">
        <div class="option-group">
          <label>Orientación</label>
          <div class="option-row" id="angle-row"></div>
        </div>
        <div class="option-group" id="wmi-margins-group">
          <label>Márgenes desde el borde</label>
          <div class="range-row">
            <label for="wmi-margin-x" style="text-transform:none;letter-spacing:0;font-weight:500">Horizontal (X):</label>
            <input type="number" class="num-input" id="wmi-margin-x" value="${marginX}" min="0" max="400">
            <span>px</span>
            <label for="wmi-margin-y" style="margin-left:0.75rem;text-transform:none;letter-spacing:0;font-weight:500">Vertical (Y):</label>
            <input type="number" class="num-input" id="wmi-margin-y" value="${marginY}" min="0" max="400">
            <span>px</span>
          </div>
        </div>
      </div>
    </details>

    <!-- Vista previa real -->
    <div class="option-group" data-step="preview">
      <label>Vista previa</label>
      <div id="wmi-preview"></div>
    </div>

    ${outputDirRow('wmi')}

    <div class="summary-box wmi-summary" id="wmi-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-wmi" type="button" disabled style="width:auto">Aplicar marca de imagen</button>
      <button class="btn-danger"  id="cancel-wmi" type="button" style="display:none;width:auto">Cancelar</button>
      ${counterpartButtonHtml('wmi', kind, 'Marca de imagen')}
      <span class="action-hint" id="wmi-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="wmi-progress" role="status" aria-live="polite"></div>
    <div id="wmi-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);
  bindCounterpart('wmi', kind, 'watermark-image');

  function updateAdvSummary() {
    const el = document.getElementById('wmi-adv-summary');
    if (!el) return;
    const angleLabel = angle === 0 ? 'Normal (0°)' : `${angle}°`;
    const marginPart = repeatMode === 'single' ? ` · Margen ${marginX}×${marginY} px` : '';
    el.textContent = `${angleLabel}${marginPart}`;
  }
  updateAdvSummary();

  // ── Imagen de marca: selección, arrastre y limpieza ─────────────────────────
  const MARK_EXTENSIONS = ['png', 'jpg', 'jpeg', 'svg', 'webp'];

  function setMark(filePath) {
    markFile = filePath;
    const list = document.getElementById('mark-list');
    const hint = document.getElementById('wmi-mark-hint');

    if (filePath) {
      const ext = filePath.split('.').pop().toLowerCase();
      list.innerHTML = `
        <div class="file-item">
          <img class="mark-thumb-sm" id="mark-thumb-img" src="${toFileUrl(filePath)}" alt="">
          <span class="file-name" title="${escapeAttr(filePath)}">${escapeHtml(basename(filePath))}</span>
          <button class="file-remove" id="rm-mark" type="button" title="Quitar" aria-label="Quitar ${escapeAttr(basename(filePath))}">${icon('close', 14)}</button>
        </div>`;
      document.getElementById('rm-mark').addEventListener('click', () => setMark(null));
      if (hint) {
        hint.textContent = (ext === 'jpg' || ext === 'jpeg')
          ? 'Aviso: el formato JPG no tiene transparencia y mostrará un recuadro sólido detrás del logotipo.'
          : 'Formato compatible con transparencia.';
      }
    } else {
      list.innerHTML = fileEmptyHtml('image');
      if (hint) hint.textContent = 'Se recomienda PNG con fondo transparente; JPG agregará un recuadro sólido.';
    }

    document.getElementById('mark-badge').textContent = fileCountText(filePath ? 1 : 0, 'image');
    document.getElementById('clear-mark').style.display = filePath ? 'inline-block' : 'none';

    renderSummary();
    updatePreview();
    updateRun();
  }

  document.getElementById('pick-mark').addEventListener('click', async () => {
    const picked = await pickFiles('image', MARK_EXTENSIONS);
    if (picked.length) setMark(picked[0]);
  });
  document.getElementById('clear-mark').addEventListener('click', () => setMark(null));
  bindDragDrop('zone-mark', MARK_EXTENSIONS, paths => setMark(paths[0]));

  // ── Tamaño relativo ─────────────────────────────────────────────────────────
  optButtons(document.getElementById('size-row'), [
    { label: '10% — Pequeño',              value: 10 },
    { label: '25% — Mediano (recomendado)', value: 25 },
    { label: '50% — Grande',               value: 50 },
    { label: '75% — Portada',              value: 75 },
  ], sizePercent, val => {
    sizePercent = val;
    saveModuleConfig('watermark-image', { sizePercent: val });
    updatePreview();
  });

  // ── Opacidad ────────────────────────────────────────────────────────────────
  const opacityRange = document.getElementById('wmi-opacity-range');
  const opacityNum   = document.getElementById('wmi-opacity');
  opacityRange.addEventListener('input', e => {
    opacity = parseInt(e.target.value, 10);
    opacityNum.value = opacity;
    saveModuleConfig('watermark-image', { opacity });
    updatePreview();
  });
  opacityNum.addEventListener('input', e => {
    opacity = numInputValue(e.target, 35);
    opacityRange.value = opacity;
    saveModuleConfig('watermark-image', { opacity });
    updatePreview();
  });

  // ── Orientación ─────────────────────────────────────────────────────────────
  optButtons(document.getElementById('angle-row'), [
    { label: 'Normal (0°)',      value: 0   },
    { label: '45° diagonal',     value: 45  },
    { label: '-45° diagonal',    value: -45 },
    { label: '90° derecha',      value: 90  },
    { label: '-90° izquierda',   value: -90 },
    { label: '180° invertido',   value: 180 },
  ], angle, val => {
    angle = val;
    saveModuleConfig('watermark-image', { angle: val });
    updateAdvSummary();
    updatePreview();
  });

  // ── Distribución ────────────────────────────────────────────────────────────
  optButtons(document.getElementById('repeat-row'), [
    { label: 'Imagen única (recomendado)', value: 'single' },
    { label: 'Mosaico repetido',           value: 'tile'   },
  ], repeatMode, val => {
    repeatMode = val;
    saveModuleConfig('watermark-image', { repeatMode: val });
    document.getElementById('repeat-gap-section').style.display = val === 'tile' ? 'block' : 'none';
    document.getElementById('position-section').style.display   = val === 'tile' ? 'none'  : '';
    document.getElementById('wmi-margins-group').style.display  = val === 'tile' ? 'none'  : '';
    updateAdvSummary();
    renderSummary();
    updatePreview();
  });
  document.getElementById('repeat-gap-section').style.display = repeatMode === 'tile' ? 'block' : 'none';
  document.getElementById('position-section').style.display   = repeatMode === 'tile' ? 'none'  : '';
  document.getElementById('wmi-margins-group').style.display  = repeatMode === 'tile' ? 'none'  : '';

  document.getElementById('wmi-gap-h').addEventListener('input', e => {
    repeatGapH = numInputValue(e.target, 300);
    saveModuleConfig('watermark-image', { repeatGapH });
    updatePreview();
  });
  document.getElementById('wmi-gap-v').addEventListener('input', e => {
    repeatGapV = numInputValue(e.target, 200);
    saveModuleConfig('watermark-image', { repeatGapV });
    updatePreview();
  });

  // ── Posición en cuadrícula 3x3 con teclado ──────────────────────────────────
  function renderPositionGrid() {
    const grid = document.getElementById('wmi-pos-grid');
    const nameEl = document.getElementById('wmi-pos-name');
    if (!grid) return;
    grid.innerHTML = '';
    const btns = [];

    WMI_POSITIONS.forEach((cell, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = position === cell.value;
      btn.className = 'wmi-pos-cell' + (isSelected ? ' active' : '');
      btn.title = cell.label;
      btn.setAttribute('aria-label', cell.label);
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.innerHTML = '<span class="wmi-pos-dot" aria-hidden="true"></span>';
      btn.addEventListener('click', () => {
        position = cell.value;
        saveModuleConfig('watermark-image', { position });
        renderPositionGrid();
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

    const cur = WMI_POSITIONS.find(c => c.value === position) || WMI_POSITIONS[8];
    if (nameEl) nameEl.textContent = cur.label;
  }
  renderPositionGrid();

  document.getElementById('wmi-margin-x').addEventListener('input', e => {
    marginX = numInputValue(e.target, 40);
    saveModuleConfig('watermark-image', { marginX });
    updateAdvSummary();
    updatePreview();
  });
  document.getElementById('wmi-margin-y').addEventListener('input', e => {
    marginY = numInputValue(e.target, 30);
    saveModuleConfig('watermark-image', { marginY });
    updateAdvSummary();
    updatePreview();
  });

  // ── Vista previa real ───────────────────────────────────────────────────────
  function updatePreview() { preview?.refresh(); }
  preview = createAnnotationPreview(document.getElementById('wmi-preview'), {
    tool: 'watermark-image',
    getFile: () => files[0],
    getParams: () => ({ markFile, sizePercent, opacity, position, angle, repeatMode, repeatGapH, repeatGapV, marginX, marginY }),
  });

  // ── Lista de archivos destino con páginas/peso y aviso ──────────────────────
  function renderWmiList() {
    const warn = document.getElementById('wmi-warn');
    if (kind !== 'pdf') {
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      renderFileList('wmi-list', files, onRemove);
      return;
    }

    const list = document.getElementById('wmi-list');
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
        warn.innerHTML = `<span class="wmi-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="wmi-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#wmi-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadable });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="wmi-meta wmi-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="wmi-meta wmi-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="wmi-meta wmi-meta-ok">${pagesText}${sizeText}</span>`;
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
    renderWmiList();
    renderSummary();
    updateRun();
  }

  // ── Resumen previo ──────────────────────────────────────────────────────────
  function renderSummary() {
    const box = document.getElementById('wmi-summary');
    if (!box) return;
    if (!markFile && !files.length) {
      box.innerHTML = iconLabel('info', 'Elige la imagen de marca y los archivos a procesar para ver el resumen.', 14);
      return;
    }
    if (!markFile) {
      box.innerHTML = iconLabel('info', 'Falta seleccionar la imagen de marca (logotipo o sello).', 14);
      return;
    }
    if (!files.length) {
      box.innerHTML = iconLabel('info', `Agrega uno o más ${kind === 'image' ? 'archivos de imagen' : 'PDFs'} donde se aplicará «${escapeHtml(basename(markFile))}».`, 14);
      return;
    }

    const modeDesc = repeatMode === 'tile' ? 'en mosaico repetido' : 'en posición única';
    if (kind === 'image') {
      box.innerHTML = `<div>${icon('info', 14)} Se aplicará <strong>${escapeHtml(basename(markFile))}</strong> (${sizePercent}% del ancho, ${modeDesc}) sobre <strong>${files.length}</strong> ${files.length === 1 ? 'imagen' : 'imágenes'}. Saldrán con terminación <code>-wmi</code>.</div>`;
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="wmi-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="wmi-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }
    box.innerHTML = `<div>${icon('info', 14)} Se aplicará <strong>${escapeHtml(basename(markFile))}</strong> (${sizePercent}% del ancho, ${modeDesc}) en todas las páginas de <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}). Saldrán con terminación <code>-wmi.pdf</code>.</div>`;
  }

  // ── Lista de archivos destino ───────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderWmiList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'wmi-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderWmiList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectPdfFiles(added);
  };

  document.getElementById('pick-wmi').addEventListener('click', async () => addFiles(await pickFiles(kind)));
  document.getElementById('clear-wmi').addEventListener('click', () => {
    files = [];
    renderWmiList();
    renderSummary();
    document.getElementById('wmi-result').innerHTML = '';
    updateRun();
  });
  document.getElementById('wmi-pick').addEventListener('click', () => pickOutputDir('wmi-path').then(updateRun));
  bindDragDrop('zone-wmi', FILE_KINDS[kind].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Aplicar marca de imagen';
    const noun = kind === 'image' ? (files.length === 1 ? 'imagen' : 'imágenes') : (files.length === 1 ? 'PDF' : 'PDFs');
    return `Aplicar imagen a ${files.length} ${noun}`;
  }

  function updateRun() {
    updatePreview();
    const btn  = document.getElementById('run-wmi');
    const hint = document.getElementById('wmi-hint');
    btn.disabled = !(files.length && markFile && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-wmi').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('wmi-badge').textContent   = fileCountText(files.length, kind);

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!markFile) hint.textContent = 'Selecciona primero la imagen de marca.';
      else if (!files.length) hint.textContent = `Agrega al menos ${kind === 'image' ? 'una imagen' : 'un PDF'} para continuar.`;
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-wmi').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando marca de imagen...');
  });

  document.getElementById('run-wmi').addEventListener('click', async () => {
    if (!markFile) { notify.warning('Selecciona una imagen de marca de agua.'); return; }
    setProcessing(true);
    const btn = document.getElementById('run-wmi'), cancel = document.getElementById('cancel-wmi');
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    document.getElementById('wmi-result').innerHTML = '';

    const res = await runWithProgress('watermark-image', 'wmi-progress', () => window.api.watermarkImage({
      files, markFile, sizePercent, opacity, position,
      angle, repeatMode, repeatGapH, repeatGapV, marginX, marginY,
      outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok  = res.filter(r => r.ok);
    const err = res.filter(r => !r.ok);
    document.getElementById('wmi-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} archivo(s) procesado(s)`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`Marca de imagen aplicada en ${ok.length} archivo(s).`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderWmiList();
  renderSummary();
  updateRun();
  if (ctx && Array.isArray(ctx.files) && ctx.files.length) addFiles(ctx.files);
}
