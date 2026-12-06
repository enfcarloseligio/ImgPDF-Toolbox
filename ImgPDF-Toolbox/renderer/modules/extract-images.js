// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/extract-images.js
// Descripción: Módulo «Extraer imágenes»: guarda las fotos, logotipos y escaneos incrustados en
//              un PDF, cada uno una sola vez y en su resolución original, en una carpeta por
//              PDF. Las JPEG se guardan tal cual (sin recomprimir) y el resto como PNG. Antes de
//              procesar muestra cuántas imágenes tiene cada archivo y cuántas se omitirán.
// ═════════════════════════════════════════════════════════════════════════════

async function renderExtractImages(ctx) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('extract-images', { mode: 'original', skipSmall: true });
  let files = [];
  let mode = ['original', 'png'].includes(cfg.mode) ? cfg.mode : 'original';
  let skipSmall = cfg.skipSmall !== false;
  const save = () => saveModuleConfig('extract-images', { mode, skipSmall });
  const pdfInfoCache = new Map();
  const scanCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('extract-images', 22)} Extraer imágenes</div>
    <p class="module-desc">Saca las fotos, logotipos y escaneos que contiene un PDF, en su resolución original y una sola vez aunque se repitan en varias páginas. Crea una carpeta por PDF sin modificar el original.</p>

    <div class="xi-files-wrap">
      ${fileZoneHtml({ zone: 'zone-exi', pick: 'pick-exi', clear: 'clear-exi', badge: 'exi-badge', list: 'exi-list', kind: 'pdf', multiple: true })}
      <div class="xi-warn" id="exi-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('exi')}

    <div class="option-group wide">
      <label>Formato de salida</label>
      <div class="option-row" id="exi-mode"></div>
      <p class="option-hint" id="exi-hint" aria-live="polite"></p>
      <label class="check-row"><input type="checkbox" id="exi-small" ${skipSmall ? 'checked' : ''}> Omitir imágenes pequeñas (menos de 50 px: líneas, viñetas y adornos)</label>
    </div>

    <div class="summary-box xi-summary" id="exi-summary" aria-live="polite"></div>

    <div class="option-group wide" data-step="preview" data-step-title="Imágenes encontradas" id="exi-inspect-group">
      <div id="exi-inspect"></div>
    </div>

    <div class="btn-row">
      <button class="btn-primary" id="run-exi" type="button" disabled style="width:auto">Extraer imágenes</button>
      <button class="btn-danger" id="cancel-exi" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="exi-hint-action" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="exi-progress" role="status" aria-live="polite"></div>
    <div id="exi-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    original: 'Recomendado. Conserva las fotos JPEG exactamente como están dentro del PDF (sin perder calidad ni subir el peso) y guarda el resto (logotipos, escaneos o transparencias) como PNG.',
    png:      'Convierte todas las imágenes a PNG sin compresión con pérdida. Útil si vas a editarlas; las fotos ocupan más espacio que en JPEG.',
  };

  function paintHint() {
    document.getElementById('exi-hint').textContent = HINTS[mode];
  }

  optButtons(document.getElementById('exi-mode'), [
    { icon: 'image-file', label: 'Original (recomendado)', value: 'original' },
    { icon: 'convert',    label: 'Todo en PNG',            value: 'png' },
  ], mode, v => {
    mode = v;
    paintHint();
    renderSummaryBox();
    updateRun();
  }, () => save());
  paintHint();

  document.getElementById('exi-small').addEventListener('change', e => {
    skipSmall = e.target.checked;
    save();
    renderInspector();
    renderSummaryBox();
    updateRun();
  });

  // ── Cálculo de totales a extraer ─────────────────────────────────────────────
  function computeTotals() {
    let scanned = 0, pending = 0, unreadable = 0;
    let totalFound = 0, totalSmall = 0, totalUnsupported = 0, totalExtract = 0;

    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (info && (!info.ok || !info.pages)) { unreadable++; return; }
      const scan = scanCache.get(f);
      if (!scan) { pending++; return; }
      if (scan.ok === false) { unreadable++; return; }
      scanned++;
      const found = scan.total || 0;
      const small = scan.small || 0;
      const unsup = scan.unsupported || 0;
      const extractable = Math.max(0, found - unsup - (skipSmall ? small : 0));
      totalFound += found;
      totalSmall += small;
      totalUnsupported += unsup;
      totalExtract += extractable;
    });

    return { scanned, pending, unreadable, totalFound, totalSmall, totalUnsupported, totalExtract };
  }

  // ── Lista de archivos con páginas, peso y aviso de protegidos/dañados ────────
  function renderExiList() {
    const list = document.getElementById('exi-list');
    const warn = document.getElementById('exi-warn');
    if (!list) return;
    list.classList.remove('igal', 'is-sortable');

    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    const unreadableFiles = files.filter(f => {
      const info = pdfInfoCache.get(f);
      return info && (!info.ok || !info.pages);
    });

    if (warn) {
      if (unreadableFiles.length) {
        const msg = unreadableFiles.length === 1
          ? '1 PDF está protegido con contraseña o dañado y no podrá leerse.'
          : `${unreadableFiles.length} PDFs están protegidos con contraseña o dañados y no podrán leerse.`;
        warn.hidden = false;
        warn.innerHTML = `<span class="xi-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="exi-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#exi-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadableFiles });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      const scan = scanCache.get(f);
      let metaHtml = '<span class="xi-meta xi-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="xi-meta xi-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          const imgText   = scan && scan.ok !== false ? ` · ${scan.total || 0} img.` : '';
          metaHtml = `<span class="xi-meta xi-meta-ok">${pagesText}${sizeText}${imgText}</span>`;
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

  // ── Resumen previo de lo que saldrá ──────────────────────────────────────────
  function renderSummaryBox() {
    const box = document.getElementById('exi-summary');
    if (!box) return;
    if (!files.length) {
      box.innerHTML = `${iconLabel('info', 'Agrega uno o más PDFs para contar sus imágenes incrustadas antes de extraerlas.', 14)}`;
      return;
    }

    const t = computeTotals();
    if (t.pending > 0) {
      box.innerHTML = `<span class="xi-pending-msg">${iconLabel('info', `Analizando imágenes en ${t.pending} PDF(s)…`, 14)}</span>`;
      return;
    }

    if (t.scanned === 0) {
      box.innerHTML = `<span class="xi-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }

    if (t.totalFound === 0) {
      box.innerHTML = `<div>${iconLabel('info', 'No se encontraron imágenes incrustadas en estos PDFs (solo texto o gráficos vectoriales).', 14)}</div>
        <div class="xi-next-inline">
          <span>Si quieres guardar las páginas completas como imagen:</span>
          <button class="btn-secondary btn-sm" type="button" data-goto="pdf-to-img">${iconLabel('pdf-file', 'Abrir en PDF → IMG', 14)}</button>
        </div>`;
      return;
    }

    const fmtLabel = mode === 'original' ? 'JPG original / PNG' : 'todo en PNG';
    const parts = [
      `Se extraerán <strong>${t.totalExtract}</strong> imagen(es) (${fmtLabel}) en ${t.scanned === 1 ? 'una carpeta nueva' : `${t.scanned} carpetas (una por PDF)`}.`,
    ];
    if (skipSmall && t.totalSmall > 0) {
      parts.push(`Se omitirán <strong>${t.totalSmall}</strong> pequeña(s) de menos de 50 px.`);
    } else if (!skipSmall && t.totalSmall > 0) {
      parts.push(`Se incluyen ${t.totalSmall} imagen(es) pequeña(s) de menos de 50 px.`);
    }
    if (t.totalUnsupported > 0) {
      parts.push(`${t.totalUnsupported} no compatible(s) (fax, JBIG2 u otro formato interno) se omitirán y se informarán al terminar.`);
    }

    box.innerHTML = `<div>${icon('info', 14)} ${parts.join(' ')}</div>`;
  }

  // ── Panel de detalle por PDF ─────────────────────────────────────────────────
  function renderInspector() {
    const el = document.getElementById('exi-inspect');
    setBlockVisible('exi-inspect-group', files.length > 0);
    if (!el || !files.length) return;

    el.innerHTML = files.map(f => {
      const name = basename(f);
      const info = pdfInfoCache.get(f);
      if (info && (!info.ok || !info.pages)) {
        return `<div class="xi-card">
          <div class="xi-card-head">${icon('file', 14)} <span>${escapeHtml(name)}</span></div>
          <p class="xi-err-msg">No se pudo leer (protegido con contraseña o dañado).</p>
        </div>`;
      }
      const d = scanCache.get(f);
      if (!d) {
        return `<div class="xi-card">
          <div class="xi-card-head">${icon('file', 14)} <span>${escapeHtml(name)}</span></div>
          <p class="option-hint">Analizando imágenes…</p>
        </div>`;
      }
      if (d.ok === false) {
        return `<div class="xi-card">
          <div class="xi-card-head">${icon('file', 14)} <span>${escapeHtml(name)}</span></div>
          <p class="xi-err-msg">${escapeHtml(d.error || 'No se pudo analizar este PDF.')}</p>
        </div>`;
      }
      if (!d.total) {
        return `<div class="xi-card">
          <div class="xi-card-head">${icon('file', 14)} <span>${escapeHtml(name)}</span></div>
          <p class="inspector-clean">${iconLabel('info', 'Sin imágenes incrustadas: su contenido es texto o dibujo vectorial.', 14)}</p>
          <button class="btn-secondary btn-sm" type="button" data-goto="pdf-to-img">${iconLabel('pdf-file', 'Guardar páginas como imagen (PDF → IMG)', 14)}</button>
        </div>`;
      }

      const willExtract = Math.max(0, d.total - (d.unsupported || 0) - (skipSmall ? (d.small || 0) : 0));
      const rows = [
        { label: 'Encontradas', value: `${d.total} en ${d.pages} página(s) · se extraerán ${willExtract}` },
      ];
      if (d.jpg) rows.push({ label: 'Fotos JPEG', value: mode === 'original' ? `${d.jpg} (se guardan tal cual, sin recomprimir)` : `${d.jpg} (se convertirán a PNG)` });
      if (d.other) rows.push({ label: 'Otras', value: `${d.other} (se guardan como PNG)` });
      if (d.small) rows.push({ label: 'Pequeñas (< 50 px)', value: skipSmall ? `${d.small} (se omitirán)` : `${d.small} (se incluirán)` });
      if (d.unsupported) rows.push({ label: 'No compatibles', value: `${d.unsupported} (fax, JBIG2 u otro formato no extraíble)` });

      return `<div class="xi-card">
        <div class="xi-card-head">${icon('file', 14)} <span>${escapeHtml(name)}</span></div>
        ${inspectorTable(rows)}
      </div>`;
    }).join('');
  }

  // Atajo a «PDF → IMG» desde el resumen o desde el inspector
  ws.addEventListener('click', ev => {
    if (ev.target.closest('[data-goto="pdf-to-img"]')) {
      goToModule('pdf-tools', 'pdf-to-img', { files: [...files] });
    }
  });

  // ── Lectura de metadatos y análisis de imágenes ──────────────────────────────
  async function inspectFiles(paths) {
    const pendingInfo = paths.filter(f => !pdfInfoCache.has(f));
    const pendingScan = paths.filter(f => !scanCache.has(f));
    if (!pendingInfo.length && !pendingScan.length) return;

    await Promise.all([
      ...pendingInfo.map(async f => {
        try {
          const res = await window.api.getPdfInfo(f);
          pdfInfoCache.set(f, res && res.ok ? { ok: true, pages: res.pages || 0, bytes: res.bytes || 0 } : { ok: false, pages: 0, bytes: 0 });
        } catch (_) {
          pdfInfoCache.set(f, { ok: false, pages: 0, bytes: 0 });
        }
      }),
      ...pendingScan.map(async f => {
        try {
          const res = await window.api.pdfImagesScan(f);
          scanCache.set(f, res || { ok: false, error: 'Sin respuesta' });
        } catch (e) {
          scanCache.set(f, { ok: false, error: errorText(e) });
        }
      }),
    ]);

    renderExiList();
    renderInspector();
    renderSummaryBox();
    updateRun();
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderExiList();
    renderInspector();
    renderSummaryBox();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'exi-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderExiList();
    renderInspector();
    renderSummaryBox();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-exi').addEventListener('click', async () => addFiles(await pickFiles('pdf')));

  document.getElementById('clear-exi').addEventListener('click', () => {
    files = [];
    renderExiList();
    renderInspector();
    renderSummaryBox();
    document.getElementById('exi-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('exi-pick').addEventListener('click', () => pickOutputDir('exi-path').then(updateRun));
  bindDragDrop('zone-exi', FILE_KINDS.pdf.extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Extraer imágenes';
    const t = computeTotals();
    if (t.pending > 0) return `Extraer imágenes de ${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'}`;
    if (t.totalExtract > 0) return `Extraer ${t.totalExtract} ${t.totalExtract === 1 ? 'imagen' : 'imágenes'}`;
    return 'Extraer imágenes';
  }

  function updateRun() {
    const btn = document.getElementById('run-exi');
    const hint = document.getElementById('exi-hint-action');
    const t = computeTotals();
    const hasExtractable = t.pending > 0 || t.totalExtract > 0;
    btn.disabled = !(files.length && state.outputDir && hasExtractable && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-exi').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('exi-badge').textContent = fileCountText(files.length, 'pdf');

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else if (!hasExtractable) hint.textContent = 'No hay imágenes extraíbles con la configuración actual.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-exi').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando extracción...');
  });

  const formatText = f => Object.entries(f || {}).map(([ext, n]) => `${n} ${ext.toUpperCase()}`).join(' y ');

  document.getElementById('run-exi').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-exi');
    const cancel = document.getElementById('cancel-exi');
    btn.disabled = true;
    btn.textContent = 'Extrayendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('exi-result').innerHTML = '';

    const res = await runWithProgress('extract-images', 'exi-progress', () =>
      window.api.extractPdfImages({ files, mode, skipSmall, outputDir: state.outputDir })
    );
    window.api.playBeep();

    const ok = res.filter(r => r.ok && !r.skipped);
    const cancelled = res.filter(r => !r.ok && /cancelado/i.test(String(r.error || '')));
    const err = res.filter(r => !r.ok && !/cancelado/i.test(String(r.error || '')));

    const okLines = ok.map(r => {
      const extra = [
        r.skippedSmall ? `${r.skippedSmall} pequeña(s) omitida(s)` : '',
        r.unsupported && r.unsupported.length ? `${r.unsupported.length} no compatible(s)` : '',
      ].filter(Boolean).join(', ');
      const fmt = formatText(r.formats);
      return `${icon('folder', 14)} ${escapeHtml(basename(r.file))} → ${r.count} imagen(es)${fmt ? ` (${fmt})` : ''} en «${escapeHtml(basename(r.out))}»${extra ? ` · ${extra}` : ''}`;
    });

    document.getElementById('exi-result').innerHTML =
      (ok.length ? resultBox('success', `${ok.length} ${ok.length === 1 ? 'PDF procesado' : 'PDFs procesados'}`, okLines, true) : '') +
      (cancelled.length ? resultBox('warning', 'Extracción cancelada', ['Se detuvo el proceso antes de terminar el lote.']) : '') +
      (err.length ? resultBox('error', `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => `${r.file ? `${escapeHtml(basename(r.file))}: ` : ''}${escapeHtml(r.error)}`)) : '');

    if (ok.length) notify.success(`${ok.length} PDF(s) procesado(s).`);
    if (cancelled.length) notify.warning('Extracción cancelada.');
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderExiList();
  renderInspector();
  renderSummaryBox();
  updateRun();

  if (ctx && Array.isArray(ctx.files) && ctx.files.length) {
    addFiles(ctx.files);
  }
}
