// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/pdf-to-img.js
// Descripción: Módulo «PDF → Imágenes»: exporta las páginas de uno o varios PDF como
//              PNG o JPG con resolución en lenguaje de uso, conteo previo de páginas,
//              aviso de PDF protegidos o pesados y paso directo a Imágenes → PDF.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPdfToImg(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('pdf-to-img', { density: 300, format: 'png', background: '#FFFFFF', jpgQuality: 100 });
  let files = [], density = snapDpi(cfg.density), format = cfg.format === 'jpg' ? 'jpg' : 'png';
  let background = cfg.background || '#FFFFFF', jpgQuality = snapQuality(cfg.jpgQuality);
  let currentRunId = 0;
  let lastOutputs = [];
  const pdfInfoCache = new Map();

  // Perfiles de resolución en lenguaje de uso (conservan los valores DPI estándar)
  const P2I_DPI_PROFILES = [
    { value: 72,  icon: 'monitor',   label: 'Pantalla',          hint: '72 DPI — Peso mínimo. Para vista rápida en pantalla, correo o mensajería.' },
    { value: 150, icon: 'book',      label: 'Digital',           hint: '150 DPI — Equilibrio entre peso y claridad. Para leer en pantalla o presentaciones.' },
    { value: 200, icon: 'file',      label: 'Uso diario',        hint: '200 DPI — Buena nitidez con peso moderado para documentos de oficina.' },
    { value: 300, icon: 'printer',   label: 'Imprimir / firmar', hint: '300 DPI — Recomendado. Alta nitidez para imprimir, pasar por OCR o firmar y volver a armar el PDF.' },
    { value: 400, icon: 'award',     label: 'Alta definición',   hint: '400 DPI — Máxima fidelidad para planos, letra pequeña y archivo institucional.' },
    { value: 600, icon: 'crosshair', label: 'Detalle extremo',   hint: '600 DPI — Precisión de escaneo; genera archivos muy pesados y tarda más.' },
  ];

  const FORMAT_HINTS = {
    png: 'Sin pérdida de calidad. Mejor para texto nítido, firmas, escaneos o conservar fondo transparente.',
    jpg: 'Archivos más ligeros. Mejor para fotos, presentaciones o compartir por correo.',
  };

  const BG_LABELS = {
    '#FFFFFF': 'Blanco',
    original:  'Transparente',
    '#202020': 'Oscuro',
  };

  const BG_HINTS = {
    '#FFFFFF': 'Solo se nota si el PDF tiene fondo transparente; el blanco es el estándar para imprimir o firmar.',
    original:  'Conserva la transparencia original del PDF (solo PNG). Útil para gráficos o logotipos.',
    '#202020': 'Rellena las zonas transparentes en gris oscuro (#202020).',
  };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('pdf-file', 22)} PDF → Imágenes</div>
    <p class="module-desc">Exporta cada página de uno o varios PDF como imagen PNG o JPG. El archivo original no se modifica.</p>

    <div class="p2i-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-p2i', pick: 'pick-pdfs2', clear: 'clear-p2i', badge: 'p2i-badge', list: 'pdf2-list', kind: 'pdf', multiple: true })}
      <div class="p2i-warn" id="p2i-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('p2i')}

    <div class="option-group">
      <label>Formato de salida</label>
      <div class="option-row" id="fmt-row"></div>
      <p class="option-hint" id="fmt-hint" aria-live="polite"></p>
    </div>

    <div class="option-group" id="jpgq-group">
      <label>Calidad JPG</label>
      <div class="option-row" id="jpgq-row"></div>
    </div>

    <div class="option-group wide">
      <label>Resolución</label>
      <div class="option-row" id="dpi-row"></div>
    </div>

    <details class="p2i-more" id="p2i-bg-details">
      <summary class="p2i-more-summary">
        <span>Fondo de página</span>
        <span class="p2i-more-value" id="p2i-bg-summary">Blanco</span>
      </summary>
      <div class="p2i-more-body">
        <div class="option-row" id="bg-row"></div>
        <p class="option-hint" id="bg-hint" aria-live="polite"></p>
      </div>
    </details>

    <div class="summary-box p2i-summary" id="p2i-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-p2i" type="button" disabled style="width:auto">Extraer imágenes</button>
      <button class="btn-danger"  id="cancel-p2i" type="button" style="display:none;width:auto">Cancelar</button>
      <button class="btn-secondary" id="goto-i2p" type="button" style="width:auto">${iconLabel('arrow-right', 'Ir a Imágenes → PDF')}</button>
      <span class="action-hint" id="p2i-action-hint" aria-live="polite"></span>
    </div>

    <div class="progress-panel" id="p2i-progress" role="status" aria-live="polite"></div>
    <div id="p2i-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  function updateFormatHint() {
    const el = document.getElementById('fmt-hint');
    if (el) el.textContent = FORMAT_HINTS[format] || '';
  }

  function updateJpgQuality() {
    document.getElementById('jpgq-group').style.display = format === 'jpg' ? '' : 'none';
  }

  function updateBgSummary() {
    const sumEl = document.getElementById('p2i-bg-summary');
    const hintEl = document.getElementById('bg-hint');
    if (sumEl) sumEl.textContent = BG_LABELS[background] || background;
    if (hintEl) hintEl.textContent = BG_HINTS[background] || '';
  }

  function updateBg() {
    const opts = format === 'png'
      ? [
          { label: 'Blanco',                  value: '#FFFFFF',  swatch: true },
          { label: 'Transparente (original)', value: 'original' },
          { label: 'Oscuro',                  value: '#202020',  swatch: true },
        ]
      : [
          { label: 'Blanco', value: '#FFFFFF', swatch: true },
          { label: 'Oscuro', value: '#202020', swatch: true },
        ];
    const validBg = opts.find(o => o.value === background) ? background : opts[0].value;
    background = validBg;
    optButtons(document.getElementById('bg-row'), opts, validBg, v => {
      background = v;
      updateBgSummary();
    }, v => saveModuleConfig('pdf-to-img', { background: v }));
    updateBgSummary();
  }

  optButtons(document.getElementById('fmt-row'), [
    { label: 'PNG', value: 'png' },
    { label: 'JPG', value: 'jpg' },
  ], format, v => {
    format = v;
    updateFormatHint();
    updateBg();
    updateJpgQuality();
    updateSummary();
  }, v => saveModuleConfig('pdf-to-img', { format: v }));

  profilePicker(document.getElementById('jpgq-row'), qualityOptions(), jpgQuality, v => {
    jpgQuality = v;
    updateSummary();
  }, v => saveModuleConfig('pdf-to-img', { jpgQuality: v }));

  profilePicker(document.getElementById('dpi-row'), P2I_DPI_PROFILES, density, v => {
    density = v;
    updateSummary();
  }, v => saveModuleConfig('pdf-to-img', { density: v }));

  updateFormatHint();
  updateJpgQuality();
  updateBg();

  // ── Conteo de páginas, lista y avisos ────────────────────────────────────────
  const pad3 = n => String(n).padStart(3, '0');

  function getStats() {
    let totalPages = 0, validFiles = 0, unreadable = 0, pending = 0;
    for (const f of files) {
      const info = pdfInfoCache.get(f);
      if (!info) { pending++; continue; }
      if (!info.ok || !info.pages) { unreadable++; continue; }
      validFiles++;
      totalPages += info.pages;
    }
    return { totalPages, validFiles, unreadable, pending };
  }

  function renderList() {
    const list = document.getElementById('pdf2-list');
    const warn = document.getElementById('p2i-warn');
    if (!list) return;
    list.classList.remove('igal', 'is-sortable');

    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    const { unreadable } = getStats();
    if (warn) {
      if (unreadable > 0) {
        warn.hidden = false;
        warn.innerHTML = `
          <div class="p2i-warn-text">${icon('alert', 16)} <span>${
            unreadable === 1
              ? '1 PDF está protegido con contraseña o dañado y no podrá convertirse.'
              : `${unreadable} PDFs están protegidos con contraseña o dañados y no podrán convertirse.`
          } Si tiene contraseña para abrir, quítala antes con <strong>Desbloquear</strong>.</span></div>
          <button class="btn-secondary btn-sm" type="button" id="p2i-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('p2i-goto-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    const showMove = files.length > 1;
    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="p2i-meta p2i-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="p2i-meta p2i-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="p2i-meta p2i-meta-ok">${pagesText}${sizeText}</span>`;
        }
      }
      const name = basename(f);
      const moveHtml = showMove ? `
        <button class="file-move" type="button" data-dir="-1" data-idx="${i}" ${i === 0 ? 'disabled' : ''} title="Subir" aria-label="Subir ${escapeAttr(name)}">${icon('arrow-up', 14)}</button>
        <button class="file-move" type="button" data-dir="1" data-idx="${i}" ${i === files.length - 1 ? 'disabled' : ''} title="Bajar" aria-label="Bajar ${escapeAttr(name)}">${icon('arrow-down', 14)}</button>` : '';
      return `<div class="file-item">
        <span class="file-name" title="${escapeAttr(f)}">${icon('file', 14)} ${escapeHtml(name)}</span>
        ${metaHtml}
        ${moveHtml}
        <button class="file-remove" type="button" data-idx="${i}" title="Quitar" aria-label="Quitar ${escapeAttr(name)}">${icon('close', 14)}</button>
      </div>`;
    }).join('');

    list.querySelectorAll('.file-move').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const dir = parseInt(btn.dataset.dir, 10);
        const next = idx + dir;
        if (next < 0 || next >= files.length) return;
        const copy = files.slice();
        [copy[idx], copy[next]] = [copy[next], copy[idx]];
        files = copy;
        renderList();
        updateSummary();
      });
    });

    list.querySelectorAll('.file-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        files = files.filter((_, i) => i !== idx);
        renderList();
        updateRun();
      });
    });
  }

  async function inspectFiles(paths) {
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
    renderList();
    updateRun();
  }

  function renderPreviewChips(sampleBase, pagesCount) {
    const ext = format;
    const chip = p => `<span class="p2i-chip">${icon('image-file', 12)} <span>${escapeHtml(`${sampleBase}-pp-${pad3(p)}.${ext}`)}</span></span>`;
    if (pagesCount <= 3) {
      return `<div class="p2i-chips">${Array.from({ length: pagesCount }, (_, i) => chip(i + 1)).join('')}</div>`;
    }
    return `<div class="p2i-chips">
      ${chip(1)}
      ${chip(2)}
      <span class="p2i-chip-more">… +${pagesCount - 3} más …</span>
      ${chip(pagesCount)}
    </div>`;
  }

  function updateSummary() {
    const box = document.getElementById('p2i-summary');
    if (!box) return;
    const fmtLabel = format.toUpperCase();
    const { totalPages, validFiles, pending } = getStats();

    if (!files.length) {
      box.innerHTML = `<div>Cada página se guardará como <strong>${fmtLabel}</strong> a <strong>${density} DPI</strong> con el nombre del PDF y su número de página:</div>
        ${renderPreviewChips('documento', 3)}`;
      return;
    }

    if (pending > 0 && totalPages === 0) {
      box.innerHTML = `<div class="p2i-pending-msg">${iconLabel('loader', 'Leyendo páginas de los PDF…', 14)}</div>`;
      return;
    }

    if (validFiles === 0) {
      box.innerHTML = `<div class="p2i-err-msg">Ningún PDF de la lista pudo leerse. Quita los archivos dañados o desbloquéalos primero.</div>`;
      return;
    }

    const firstValid = files.find(f => {
      const info = pdfInfoCache.get(f);
      return info && info.ok && info.pages > 0;
    });
    const firstInfo = pdfInfoCache.get(firstValid);
    const sampleBase = basename(firstValid).replace(/\.pdf$/i, '');
    const imgWord = totalPages === 1 ? 'imagen' : 'imágenes';
    const qualNote = format === 'jpg' ? ` · calidad ${jpgQuality}%` : '';
    const heavy = (totalPages >= 30 && density >= 300) || (totalPages >= 15 && density >= 400) || (totalPages >= 8 && density >= 600);
    const heavyHtml = heavy
      ? `<div class="p2i-heavy-warn">${icon('alert', 14)} <span><strong>${totalPages} páginas a ${density} DPI</strong> pueden tardar varios minutos y ocupar bastante espacio. Si solo necesitas verlas en pantalla, usa <strong>Digital (150 DPI)</strong>.</span></div>`
      : '';

    box.innerHTML = `
      <div>Saldrán <strong>${totalPages} ${imgWord} ${fmtLabel}</strong> a <strong>${density} DPI</strong>${qualNote}${validFiles > 1 ? ` (de ${validFiles} PDFs)` : ''}.</div>
      ${renderPreviewChips(sampleBase, firstInfo.pages)}
      ${heavyHtml}`;
  }

  // ── Agregar y limpiar archivos ───────────────────────────────────────────────
  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'p2i-path');
    const dups  = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderList();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  document.getElementById('pick-pdfs2').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    addFiles(picked);
  });

  document.getElementById('clear-p2i').addEventListener('click', () => {
    files = [];
    renderList();
    document.getElementById('p2i-result').innerHTML = '';
    createProgressPanel('p2i-progress').hide();
    updateRun();
  });

  document.getElementById('p2i-pick').addEventListener('click', () => pickOutputDir('p2i-path').then(updateRun));
  bindDragDrop('zone-p2i', FILE_KINDS['pdf'].extensions, addFiles);

  // ── Atajo a Imágenes → PDF: lleva las imágenes recién generadas, si las hay ──
  document.getElementById('goto-i2p').addEventListener('click', () => {
    goToModule('image-tools', 'img-to-pdf', { files: lastOutputs });
  });

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Extraer imágenes';
    const { totalPages, validFiles } = getStats();
    if (totalPages > 0) return totalPages === 1 ? 'Extraer 1 imagen' : `Extraer ${totalPages} imágenes`;
    if (validFiles === 0 && files.every(f => pdfInfoCache.has(f))) return 'Extraer imágenes';
    return files.length === 1 ? 'Extraer imágenes de 1 PDF' : `Extraer imágenes de ${files.length} PDFs`;
  }

  function updateRun() {
    const btn  = document.getElementById('run-p2i');
    const hint = document.getElementById('p2i-action-hint');
    const { validFiles, pending } = getStats();
    const hasReadable = validFiles > 0 || pending > 0;
    btn.disabled = !(files.length && hasReadable && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-p2i').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('p2i-badge').textContent   = fileCountText(files.length, 'pdf');
    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!hasReadable) hint.textContent = 'Quita o desbloquea los PDF con error para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
    updateSummary();
  }
  updateRun();

  // ── Cancelar (con guard para evitar doble clic) ───────────────────────────
  document.getElementById('cancel-p2i').addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Cancelando...';
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  // ── Ejecutar ──────────────────────────────────────────────────────────────
  document.getElementById('run-p2i').addEventListener('click', async () => {
    const runId = ++currentRunId;

    setProcessing(true);
    const btn = document.getElementById('run-p2i');
    const cancel = document.getElementById('cancel-p2i');
    btn.disabled = true; btn.textContent = 'Procesando...';
    cancel.style.display = 'inline-block';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    document.getElementById('p2i-result').innerHTML = '';

    let res = [];
    try {
      res = await runWithProgress('pdf-to-img', 'p2i-progress',
        () => window.api.convertPdfToImg({ files, density, format, background, jpgQuality, outputDir: state.outputDir }));
    } catch (e) {
      res = [{ file: '*', ok: false, error: String(e) }];
    }
    window.api.playBeep();

    if (runId !== currentRunId) return;

    const ok  = res.filter(r => r.ok);
    const err = res.filter(r => !r.ok);
    lastOutputs = ok.flatMap(r => r.outputs || []);
    const nextHtml = lastOutputs.length
      ? `<div class="p2i-next">
          <span>Siguiente paso habitual:</span>
          <button class="btn-secondary btn-sm" type="button" id="p2i-next-i2p">${iconLabel('arrow-right', `Abrir ${lastOutputs.length} ${lastOutputs.length === 1 ? 'imagen' : 'imágenes'} en Imágenes → PDF`, 14)}</button>
        </div>`
      : '';
    document.getElementById('p2i-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} ${ok.length === 1 ? 'PDF procesado' : 'PDFs procesados'} (${lastOutputs.length} ${lastOutputs.length === 1 ? 'imagen' : 'imágenes'})`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.file))} — ${r.pages} ${r.pages === 1 ? 'página' : 'páginas'}`), true) : '') +
      nextHtml +
      (err.length ? resultBox('error',   `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    document.getElementById('p2i-next-i2p')?.addEventListener('click', () => {
      goToModule('image-tools', 'img-to-pdf', { files: lastOutputs });
    });

    if (ok.length)  notify.success(`${ok.length} PDF(s) extraído(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false;
    cancel.style.display = 'none';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);

  // ── Limpieza al salir del módulo ─────────────────────────────────────────────
  const observer = new MutationObserver(() => {
    if (!document.getElementById('zone-p2i')) {
      currentRunId++;
      observer.disconnect();
    }
  });
  observer.observe(ws, { childList: true });
}
