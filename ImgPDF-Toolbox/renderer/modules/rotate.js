// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/rotate.js
// Descripción: Módulo «Rotar»: gira imágenes y PDFs en lote (todas las páginas, pares o
//              impares).
// ═════════════════════════════════════════════════════════════════════════════

async function renderRotate(ctx = {}) {
  // La categoría desde la que se abre decide el tipo de archivo: PDF o imagen
  const kind = ctx.context === 'image' ? 'image' : 'pdf';

  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('rotate', { angle: 90, target: 'all' });
  let files = [], angle = cfg.angle, target = cfg.target;
  let preview = null;       // Vista previa real de la rotación
  const pdfInfoCache = new Map();

  const ANGLE_NAMES = {
    90:  '90° a la derecha',
    180: '180° (de cabeza)',
    270: '90° a la izquierda (270°)',
  };
  const TARGET_NAMES = {
    all:  'todas las páginas',
    even: 'solo las páginas pares',
    odd:  'solo las páginas impares',
  };

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('rotate', 22)} ${kind === 'image' ? 'Rotar imágenes' : 'Rotar PDF'}</div>
    <p class="module-desc">${kind === 'image' ? 'Gira imágenes (PNG/JPG) en lote sin recomprimirlas: el JPG conserva sus datos intactos y solo cambia su orientación.' : 'Gira páginas de PDF en lote sin tocar su contenido (texto, fuentes e imágenes quedan igual). El archivo original no se modifica.'}</p>

    <div class="option-group wide">
      <label>Ángulo de rotación</label>
      <div class="option-row" id="angle-row"></div>
    </div>

    ${kind === 'pdf' ? `<div class="option-group wide" id="target-group">
      <label>Páginas a rotar</label>
      <div class="option-row" id="target-row"></div>
      <p class="option-hint">Si un escaneo a doble cara salió con el reverso de cabeza, elige 180° y «Solo pares».</p>
    </div>` : ''}

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="rotate-preview"></div>
    </div>

    <div class="rot-files-wrap">
      ${fileZoneHtml({ zone: 'zone-rotate', pick: 'pick-rotate', clear: 'clear-rotate', badge: 'rotate-badge', list: 'rotate-list', kind, multiple: true })}
      <div class="rot-warn" id="rot-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('rotate')}

    <div class="summary-box rot-summary" id="rot-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-rotate" type="button" disabled style="width:auto">Rotar archivos</button>
      <button class="btn-danger"  id="cancel-rotate" type="button" style="display:none;width:auto">Cancelar</button>
      ${counterpartButtonHtml('rotate', kind, 'Rotar')}
      ${kind === 'image' ? `<button class="btn-secondary" id="goto-rotate-flip" type="button" style="width:auto">${iconLabel('arrow-right', 'Ir a Voltear y espejar')}</button>` : ''}
      <span class="action-hint" id="rot-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="rotate-progress" role="status" aria-live="polite"></div>
    <div id="rotate-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);
  bindCounterpart('rotate', kind, 'rotate');
  document.getElementById('goto-rotate-flip')?.addEventListener('click', () =>
    goToModule('image-tools', 'flip-images', { files }));

  // ── Vista previa real ────────────────────────────────────────────────────────
  // Se rota la primera página (o la imagen) del primer archivo con el mismo giro que el resultado
  preview = createAnnotationPreview(document.getElementById('rotate-preview'), {
    tool: 'rotate',
    getFile: () => files[0],
    getParams: () => ({ angle, target }),
  });

  // Con 90° o 270° el ancho y el alto se intercambian: la miniatura lo muestra
  setImageGalleryTarget('rotate-list', kind === 'image'
    ? info => (angle === 180 ? { width: info.width, height: info.height } : { width: info.height, height: info.width })
    : null);

  // ── Opciones de configuración ────────────────────────────────────────────────
  optButtons(document.getElementById('angle-row'), [
    { label: '90° a la derecha (recomendado)', value: 90  },
    { label: '180° (de cabeza)',               value: 180 },
    { label: '90° a la izquierda (270°)',      value: 270 },
  ], angle, val => {
    angle = val;
    refreshImageGallery('rotate-list');
    renderSummary();
    preview?.refresh();
  }, val => saveModuleConfig('rotate', { angle: val }));

  // Páginas a rotar: solo existe en modo PDF (una imagen no tiene páginas)
  if (kind === 'pdf') optButtons(document.getElementById('target-row'), [
    { label: 'Todas las páginas (recomendado)', value: 'all'  },
    { label: 'Solo pares (reversos)',           value: 'even' },
    { label: 'Solo impares (frentes)',          value: 'odd'  },
  ], target, val => {
    target = val;
    renderSummary();
    preview?.refresh();
  }, val => saveModuleConfig('rotate', { target: val }));

  // ── Lista de archivos e inspección de PDFs ───────────────────────────────────
  function renderRotList() {
    if (kind === 'image') {
      renderFileList('rotate-list', files, onRemove);
      return;
    }
    const list = document.getElementById('rotate-list');
    const warn = document.getElementById('rot-warn');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      if (warn) { warn.hidden = true; warn.innerHTML = ''; }
      return;
    }

    const unreadable = [];
    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '';
      if (!info) {
        metaHtml = '<span class="file-meta">Leyendo…</span>';
      } else if (!info.ok || !info.pages) {
        unreadable.push(f);
        metaHtml = '<span class="file-meta file-meta-err">Protegido o dañado</span>';
      } else {
        const pLabel = info.pages === 1 ? '1 pág.' : `${info.pages} pág.`;
        const bLabel = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
        metaHtml = `<span class="file-meta">${pLabel}${bLabel}</span>`;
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

    if (warn) {
      if (unreadable.length) {
        warn.hidden = false;
        warn.innerHTML = `
          <span>${icon('alert', 14)} ${unreadable.length === 1 ? 'Un PDF está protegido o dañado y no podrá rotarse.' : `${unreadable.length} PDFs están protegidos o dañados y no podrán rotarse.`}</span>
          <button type="button" class="btn-secondary btn-sm" id="rot-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('rot-goto-unlock')?.addEventListener('click', () =>
          goToModule('pdf-tools', 'unlock', { files: unreadable }));
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }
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
    renderRotList();
    renderSummary();
    updateRun();
  }

  // ── Resumen previo ───────────────────────────────────────────────────────────
  function renderSummary() {
    const box = document.getElementById('rot-summary');
    if (!box) return;
    if (!files.length) {
      box.innerHTML = iconLabel('info', `Agrega uno o más ${kind === 'image' ? 'archivos de imagen' : 'PDFs'} para ver el resumen antes de rotar.`, 14);
      return;
    }
    const angleDesc = ANGLE_NAMES[angle] || `${angle}°`;
    if (kind === 'image') {
      box.innerHTML = `<div>${icon('info', 14)} Se girarán <strong>${files.length}</strong> ${files.length === 1 ? 'imagen' : 'imágenes'} <strong>${angleDesc}</strong> sin recomprimir los JPG. Se guardarán copias nuevas en la carpeta de salida.</div>`;
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });
    if (pending > 0) {
      box.innerHTML = `<span class="rot-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="rot-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos o revisa que no estén dañados.', 14)}</span>`;
      return;
    }
    const targetDesc = TARGET_NAMES[target] || 'todas las páginas';
    box.innerHTML = `<div>${icon('info', 14)} Se girarán <strong>${targetDesc}</strong> de <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'} en total) <strong>${angleDesc}</strong>. Se guardarán copias nuevas en la carpeta de salida.</div>`;
  }

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderRotList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'rotate-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderRotList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectPdfFiles(added);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-rotate').addEventListener('click', async () => {
    const picked = await pickFiles(kind);
    addFiles(picked);
  });

  document.getElementById('clear-rotate').addEventListener('click', () => {
    files = [];
    renderRotList();
    renderSummary();
    document.getElementById('rotate-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('rotate-pick').addEventListener('click', () => pickOutputDir('rotate-path').then(updateRun));
  bindDragDrop('zone-rotate', FILE_KINDS[kind].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    if (!files.length) return kind === 'image' ? 'Rotar imágenes' : 'Rotar PDFs';
    if (kind === 'image') return files.length === 1 ? 'Rotar 1 imagen' : `Rotar ${files.length} imágenes`;
    const okCount = files.filter(f => pdfInfoCache.get(f)?.ok).length || files.length;
    return okCount === 1 ? 'Rotar 1 PDF' : `Rotar ${okCount} PDFs`;
  }

  function updateRun() {
    const btn = document.getElementById('run-rotate');
    const hint = document.getElementById('rot-hint');
    const hasReadable = kind === 'image'
      ? files.length > 0
      : files.some(f => { const info = pdfInfoCache.get(f); return !info || info.ok; });
    btn.disabled = !(files.length && hasReadable && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-rotate').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('rotate-badge').textContent   = fileCountText(files.length, kind);
    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un archivo para continuar.';
      else if (!hasReadable) hint.textContent = 'Desbloquea o quita los PDFs dañados para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
    preview?.refresh();
  }
  renderSummary();
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-rotate').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando rotación...');
  });

  document.getElementById('run-rotate').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-rotate'), cancel = document.getElementById('cancel-rotate');
    btn.disabled = true; btn.textContent = 'Rotando...';
    cancel.style.display = 'inline-block';
    document.getElementById('rotate-result').innerHTML = '';

    const res = await runWithProgress('rotate', 'rotate-progress', () => window.api.rotateFiles({ files, angle, target, outputDir: state.outputDir }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    document.getElementById('rotate-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} archivo(s) rotado(s)`, ok.map(r => `${icon('file',14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`${ok.length} archivo(s) rotado(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = actionLabel();
    cancel.style.display = 'none';
    updateRun();
  });

  // ── Archivos recibidos de otra herramienta ───────────────────────────────────
  if (ctx.files?.length) addFiles(ctx.files);
}
