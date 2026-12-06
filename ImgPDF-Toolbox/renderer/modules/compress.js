// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/compress.js
// Descripción: Módulo «Comprimir PDFs»: reduce el peso de los documentos eligiendo
//              el nivel de compresión según el uso previsto (correo, digital, diario,
//              impresión, alta definición o detalle extremo).
// ═════════════════════════════════════════════════════════════════════════════

async function renderCompress() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('compress', { profile: 'ebook' });
  let files = [], profile = cfg.profile;
  const pdfInfoCache = new Map();

  // Perfiles en lenguaje de uso; conservan las claves de Ghostscript para compatibilidad
  const COMPRESS_PROFILES = [
    {
      value: 'screen',
      icon:  'monitor',
      label: 'Para correo',
      hint:  'El menor peso posible. Ideal para enviar por correo o mensajería; las imágenes pierden detalle.',
    },
    {
      value: 'ebook',
      icon:  'book',
      label: 'Digital',
      hint:  'Recomendado. Buen equilibrio entre peso y claridad para leer en pantalla y compartir.',
    },
    {
      value: 'standard',
      icon:  'file',
      label: 'Uso diario',
      hint:  'Buena nitidez con peso moderado para documentos con texto y gráficos.',
    },
    {
      value: 'printer',
      icon:  'printer',
      label: 'Para imprimir',
      hint:  'Alta calidad para documentos que se van a imprimir en casa u oficina.',
    },
    {
      value: 'prepress',
      icon:  'award',
      label: 'Alta definición',
      hint:  'Máxima fidelidad para planos, letra muy pequeña y archivo institucional.',
    },
    {
      value: 'archive',
      icon:  'crosshair',
      label: 'Sin reducir detalle',
      hint:  'Conserva el detalle extremo; el ahorro de peso es mínimo.',
    },
  ];

  if (!COMPRESS_PROFILES.some(p => p.value === profile)) profile = 'ebook';

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('compress', 22)} Comprimir PDFs</div>
    <p class="module-desc">Reduce el peso de tus PDF eligiendo cuánta calidad conservar. El archivo original no se modifica.</p>
    ${fileZoneHtml({ zone: 'zone-compress', pick: 'pick-compress', clear: 'clear-compress', badge: 'compress-badge', list: 'compress-list', kind: 'pdf', multiple: true })}
    ${outputDirRow('compress')}
    <div class="option-group wide">
      <label>Nivel de compresión</label>
      <div class="option-row" id="profile-row"></div>
      <p class="option-hint profile-hint" id="profile-hint" aria-live="polite"></p>
    </div>
    <div class="btn-row">
      <button class="btn-primary" id="run-compress" type="button" disabled style="width:auto">Comprimir PDFs</button>
      <button class="btn-danger"  id="cancel-compress" type="button" style="display:none;width:auto">Cancelar</button>
      ${counterpartButtonHtml('compress', 'pdf', 'Comprimir')}
      <span class="action-hint" id="compress-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="compress-progress" role="status" aria-live="polite"></div>
    <div id="compress-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);
  bindCounterpart('compress', 'pdf', 'compress-images');

  // ── Opciones de configuración ────────────────────────────────────────────────
  const hintEl = document.getElementById('profile-hint');
  function updateHint(val) {
    const p = COMPRESS_PROFILES.find(x => x.value === val);
    if (p) hintEl.textContent = p.hint;
  }

  optButtons(document.getElementById('profile-row'), COMPRESS_PROFILES, profile, val => {
    profile = val;
    updateHint(val);
  }, val => saveModuleConfig('compress', { profile: val }));
  updateHint(profile);

  // ── Lista de archivos con páginas, peso y aviso de PDF protegidos/dañados ────
  function renderCompressList() {
    const list = document.getElementById('compress-list');
    if (!list) return;
    list.classList.remove('igal', 'is-sortable');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      return;
    }

    const unreadableCount = files.filter(f => {
      const info = pdfInfoCache.get(f);
      return info && (!info.ok || !info.pages);
    }).length;

    const warnHtml = unreadableCount
      ? `<div class="cmp-warn" role="alert">${icon('alert', 14)} ${unreadableCount === 1 ? '1 PDF está protegido con contraseña o dañado y no podrá comprimirse.' : `${unreadableCount} PDFs están protegidos con contraseña o dañados y no podrán comprimirse.`}</div>`
      : '';

    list.innerHTML = warnHtml + files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="cmp-meta">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="cmp-meta cmp-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="cmp-meta">${pagesText}${sizeText}</span>`;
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
    renderCompressList();
    updateRun();
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderCompressList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'compress-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderCompressList();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-compress').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    addFiles(picked);
  });

  document.getElementById('clear-compress').addEventListener('click', () => {
    files = [];
    renderCompressList();
    document.getElementById('compress-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('compress-pick').addEventListener('click', () => pickOutputDir('compress-path').then(updateRun));
  bindDragDrop('zone-compress', FILE_KINDS['pdf'].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return 'Comprimir PDFs';
    return files.length === 1 ? 'Comprimir 1 PDF' : `Comprimir ${files.length} PDFs`;
  }

  function updateRun() {
    const btn = document.getElementById('run-compress');
    const hint = document.getElementById('compress-hint');
    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-compress').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('compress-badge').textContent   = fileCountText(files.length, 'pdf');
    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
  }
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-compress').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando compresión...');
  });

  document.getElementById('run-compress').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-compress'), cancel = document.getElementById('cancel-compress');
    btn.disabled = true; btn.textContent = 'Comprimiendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('compress-result').innerHTML = '';

    const res = await runWithProgress('compress', 'compress-progress', () => window.api.compressPdf({ files, profile, outputDir: state.outputDir }));
    window.api.playBeep();

    const ok        = res.filter(r => r.ok);
    const cancelled = res.filter(r => !r.ok && /cancelado/i.test(String(r.error || '')));
    const err       = res.filter(r => !r.ok && !/cancelado/i.test(String(r.error || '')));

    const okItems = ok.map(r => {
      const before  = formatBytes(r.sizeBefore);
      const after   = formatBytes(r.sizeAfter);
      const savings = r.sizeBefore > 0 ? Math.round((1 - r.sizeAfter / r.sizeBefore) * 100) : 0;
      let detail = '';
      if (savings > 0)      detail = ` — ahorró ${savings}%`;
      else if (savings < 0) detail = ` — aumentó ${-savings}% (conviene conservar el original)`;
      else                  detail = ' — sin reducción (ya estaba optimizado)';
      return `${icon('file', 14)} ${escapeHtml(basename(r.out))} (${before} → ${after}${detail})`;
    });

    if (ok.length > 1) {
      const totalBefore = ok.reduce((sum, r) => sum + (r.sizeBefore || 0), 0);
      const totalAfter  = ok.reduce((sum, r) => sum + (r.sizeAfter || 0), 0);
      const totalPct    = totalBefore > 0 ? Math.round((1 - totalAfter / totalBefore) * 100) : 0;
      const totalNote   = totalPct > 0 ? ` — ahorro total ${totalPct}%` : totalPct < 0 ? ` — aumentó ${-totalPct}%` : ' — sin cambio total';
      okItems.unshift(`<strong>Total: ${formatBytes(totalBefore)} → ${formatBytes(totalAfter)}${totalNote}</strong>`);
    }

    document.getElementById('compress-result').innerHTML =
      (ok.length        ? resultBox('success', `${ok.length} ${ok.length === 1 ? 'PDF comprimido' : 'PDFs comprimidos'}`, okItems, true) : '') +
      (cancelled.length ? resultBox('warning', 'Compresión cancelada', ['Se detuvo el proceso antes de terminar el lote.']) : '') +
      (err.length       ? resultBox('error',   `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => `${r.file ? `${escapeHtml(basename(r.file))}: ` : ''}${escapeHtml(r.error)}`)) : '');

    if (ok.length)        notify.success(`${ok.length} PDF(s) comprimido(s) correctamente.`);
    if (cancelled.length) notify.warning('Compresión cancelada.');
    if (err.length)       notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });
}
