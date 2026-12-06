// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/grayscale.js
// Descripción: Módulo «Grises / B y N»: convierte PDFs a escala de grises conservando texto
//              y vectores, o a blanco y negro puro (1 bit) rasterizando cada página a la
//              resolución elegida, pensado para escaneos que deben pesar poco.
// ═════════════════════════════════════════════════════════════════════════════

async function renderGrayscale(ctx) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('grayscale', { mode: 'gray', dpi: 300 });
  let files = [];
  let mode = ['gray', 'bw'].includes(cfg.mode) ? cfg.mode : 'gray';
  let dpi = snapDpi(cfg.dpi);
  const pdfInfoCache = new Map();

  // Perfiles de resolución en lenguaje de uso (conservan los valores DPI de Ghostscript)
  const GS_DPI_PROFILES = [
    { value: 72,  label: 'Pantalla',              hint: '72 DPI · Muy ligero; solo para revisar en pantalla.' },
    { value: 150, label: 'Digital',               hint: '150 DPI · Ligero para enviar por correo o mensajería.' },
    { value: 200, label: 'Uso diario',            hint: '200 DPI · Buen equilibrio para escaneos de texto legible.' },
    { value: 300, label: 'Imprimir (recomendado)', hint: '300 DPI · Estándar para escaneos nítidos, impresión y OCR posterior.' },
    { value: 400, label: 'Alta definición',       hint: '400 DPI · Para letra muy pequeña, sellos o recibos tenues.' },
    { value: 600, label: 'Detalle extremo',       hint: '600 DPI · Máxima nitidez; tarda más y genera archivos más pesados.' },
  ];

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('contrast', 22)} Escala de grises y blanco y negro</div>
    <p class="module-desc">Quita el color de tus PDFs para imprimir sin tinta de color o aligerar escaneos. El archivo original no se modifica.</p>

    <div class="gs-files-wrap">
      ${fileZoneHtml({ zone: 'zone-gray', pick: 'pick-gray', clear: 'clear-gray', badge: 'gray-badge', list: 'gray-list', kind: 'pdf', multiple: true })}
      <div class="gs-warn" id="gray-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('gray')}

    <div class="option-group wide">
      <label>Resultado</label>
      <div class="option-row" id="gray-mode-row"></div>
      <p class="option-hint" id="gray-mode-hint" aria-live="polite"></p>
    </div>

    <div class="option-group wide" id="gray-dpi-group">
      <label>Calidad del blanco y negro</label>
      <div class="option-row" id="gray-dpi-row"></div>
      <p class="option-hint" id="gray-dpi-hint" aria-live="polite"></p>
    </div>

    <div class="summary-box gs-summary" id="gray-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-gray" type="button" disabled style="width:auto">Convertir PDFs</button>
      <button class="btn-danger"  id="cancel-gray" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="gray-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="grayscale-progress" role="status" aria-live="polite"></div>
    <div id="gray-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const MODE_HINTS = {
    gray: 'Recomendado para documentos con fotos, gráficas o sellos que vas a imprimir en blanco y negro. Conserva los tonos de gris, los vectores y el texto seleccionable.',
    bw:   'Ideal para escaneos de texto que deben pesar muy poco al enviarse (puede reducir el peso de un escaneo a color en más de un 60%). Convierte cada página en una imagen de solo blanco o negro: el texto deja de ser seleccionable y conviene pasar OCR después si necesitas buscar texto.',
  };

  function updateDpiHint() {
    const p = GS_DPI_PROFILES.find(x => x.value === dpi) || GS_DPI_PROFILES[3];
    const el = document.getElementById('gray-dpi-hint');
    if (el) el.textContent = p.hint;
  }

  function updateMode() {
    document.getElementById('gray-mode-hint').textContent = MODE_HINTS[mode];
    document.getElementById('gray-dpi-group').style.display = mode === 'bw' ? '' : 'none';
    renderSummary();
    updateRun();
  }

  optButtons(document.getElementById('gray-mode-row'), [
    { icon: 'contrast', label: 'Escala de grises (recomendado)', value: 'gray' },
    { icon: 'printer',  label: 'Blanco y negro puro',            value: 'bw'   },
  ], mode, v => {
    mode = v;
    updateMode();
  }, v => saveModuleConfig('grayscale', { mode: v }));

  optButtons(document.getElementById('gray-dpi-row'), GS_DPI_PROFILES, dpi, v => {
    dpi = v;
    updateDpiHint();
    renderSummary();
  }, v => saveModuleConfig('grayscale', { dpi: v }));
  updateDpiHint();

  // ── Lista de archivos con páginas, peso y aviso de protegidos/dañados ────────
  function renderGrayList() {
    const list = document.getElementById('gray-list');
    const warn = document.getElementById('gray-warn');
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
          ? '1 PDF está protegido con contraseña o dañado y no podrá convertirse.'
          : `${unreadableFiles.length} PDFs están protegidos con contraseña o dañados y no podrán convertirse.`;
        warn.hidden = false;
        warn.innerHTML = `<span class="gs-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="gray-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#gray-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadableFiles });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="gs-meta gs-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="gs-meta gs-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="gs-meta gs-meta-ok">${pagesText}${sizeText}</span>`;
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

  // ── Resumen previo ───────────────────────────────────────────────────────────
  function renderSummary() {
    const box = document.getElementById('gray-summary');
    if (!box) return;
    if (!files.length) {
      box.innerHTML = `${iconLabel('info', 'Agrega uno o más PDFs para ver el resumen de conversión.', 14)}`;
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });

    if (pending > 0) {
      box.innerHTML = `<span class="gs-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="gs-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }

    const suffix = mode === 'gray' ? '-grises.pdf' : '-byn.pdf';
    const modeLabel = mode === 'gray' ? 'escala de grises (texto seleccionable)' : `blanco y negro puro (${dpi} DPI)`;
    let html = `<div>${icon('info', 14)} Se convertirán <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}) a ${modeLabel}. Los archivos saldrán con terminación <code>${suffix}</code>.</div>`;

    if (mode === 'bw') {
      html += `<div class="gs-bw-warn">${icon('alert', 14)} <span>En blanco y negro cada página se convierte en imagen: el texto dejará de ser seleccionable y las fotos o sellos de color pueden perder detalle. Al terminar podrás enviarlos directo a OCR.</span></div>`;
      if (totalPages >= 50 && dpi >= 300) {
        html += `<div class="gs-bw-warn">${icon('alert', 14)} <span>Lote largo (${totalPages} páginas a ${dpi} DPI): la conversión puede tardar varios minutos.</span></div>`;
      }
    }

    box.innerHTML = html;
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
    renderGrayList();
    renderSummary();
    updateRun();
  }

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderGrayList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'gray-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderGrayList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-gray').addEventListener('click', async () => addFiles(await pickFiles('pdf')));

  document.getElementById('clear-gray').addEventListener('click', () => {
    files = [];
    renderGrayList();
    renderSummary();
    document.getElementById('gray-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('gray-pick').addEventListener('click', () => pickOutputDir('gray-path').then(updateRun));
  bindDragDrop('zone-gray', FILE_KINDS.pdf.extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    const target = mode === 'gray' ? 'grises' : 'blanco y negro';
    if (!files.length) return `Convertir a ${target}`;
    return files.length === 1 ? `Convertir 1 PDF a ${target}` : `Convertir ${files.length} PDFs a ${target}`;
  }

  function updateRun() {
    const btn = document.getElementById('run-gray');
    const hint = document.getElementById('gray-hint');
    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-gray').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('gray-badge').textContent   = fileCountText(files.length, 'pdf');

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-gray').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando conversión...');
  });

  document.getElementById('run-gray').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-gray'), cancel = document.getElementById('cancel-gray');
    btn.disabled = true; btn.textContent = 'Convirtiendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('gray-result').innerHTML = '';

    const res = await runWithProgress('grayscale', 'grayscale-progress', () => window.api.grayscalePdf({
      files, mode, dpi, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok        = res.filter(r => r.ok);
    const cancelled = res.filter(r => !r.ok && /cancelado/i.test(String(r.error || '')));
    const err       = res.filter(r => !r.ok && !/cancelado/i.test(String(r.error || '')));

    const okLines = ok.map(r => {
      if (r.sizeBefore && r.sizeAfter) {
        const pct = Math.round((1 - r.sizeAfter / r.sizeBefore) * 100);
        const note = pct > 0 ? ` — redujo ${pct}%` : pct < 0 ? ` — aumentó ${-pct}%` : '';
        return `${icon('file', 14)} ${escapeHtml(basename(r.out))} (${formatBytes(r.sizeBefore)} → ${formatBytes(r.sizeAfter)}${note})`;
      }
      return `${icon('file', 14)} ${escapeHtml(basename(r.out))}`;
    });

    const ocrNextHtml = (mode === 'bw' && ok.length)
      ? `<div class="gs-next">
          <span>¿Necesitas volver a buscar o copiar texto en ${ok.length === 1 ? 'este PDF' : 'estos PDFs'}?</span>
          <button class="btn-secondary btn-sm" type="button" id="gray-goto-ocr">${iconLabel('ocr', `Abrir ${ok.length} ${ok.length === 1 ? 'PDF' : 'PDFs'} en OCR`, 14)}</button>
        </div>`
      : '';

    const resultEl = document.getElementById('gray-result');
    resultEl.innerHTML =
      (ok.length        ? resultBox('success', `${ok.length} ${ok.length === 1 ? 'PDF convertido' : 'PDFs convertidos'}`, okLines, true) : '') +
      ocrNextHtml +
      (cancelled.length ? resultBox('warning', 'Conversión cancelada', ['Se detuvo el proceso antes de terminar el lote.']) : '') +
      (err.length       ? resultBox('error',   `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => `${r.file ? `${escapeHtml(basename(r.file))}: ` : ''}${escapeHtml(r.error)}`)) : '');

    if (mode === 'bw' && ok.length) {
      resultEl.querySelector('#gray-goto-ocr')?.addEventListener('click', () => {
        goToModule('pdf-tools', 'ocr', { files: ok.map(r => r.out).filter(Boolean) });
      });
    }

    if (ok.length)        notify.success(`${ok.length} PDF(s) convertido(s) correctamente.`);
    if (cancelled.length) notify.warning('Conversión cancelada.');
    if (err.length)       notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderGrayList();
  updateMode();

  if (ctx && Array.isArray(ctx.files) && ctx.files.length) {
    addFiles(ctx.files);
  }
}
