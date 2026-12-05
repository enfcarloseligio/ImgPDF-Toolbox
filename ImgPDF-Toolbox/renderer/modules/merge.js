// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/merge.js
// Descripción: Módulo «Unir PDFs»: fusiona varios documentos en uno solo respetando el
//              orden definido por el usuario en la lista, con conteo de páginas por archivo
//              y detección temprana de PDF protegidos o dañados.
// ═════════════════════════════════════════════════════════════════════════════

function renderMerge() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  let files = [];
  // Caché de páginas por ruta: { status: 'loading' | 'ok' | 'error', pages: number }
  const pageInfo = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');

  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('merge',22)} Unir PDFs</div>
    <p class="module-desc">Combina dos o más archivos PDF en uno solo, respetando el orden de la lista. Los archivos originales no se modifican.</p>
    <div class="mg-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-mrg', pick: 'pick-merge', clear: 'clear-merge', badge: 'mrg-badge', list: 'merge-list', kind: 'pdf', multiple: true })}
      <div class="mg-toolbar" id="mrg-toolbar" hidden>
        <span class="mg-hint">Arrastra desde el asa, usa ↑ ↓ o <kbd>Ctrl+↑</kbd>/<kbd>Ctrl+↓</kbd> para reordenar. El archivo 1 irá al inicio.</span>
        <button class="btn-secondary btn-sm" type="button" id="mrg-reverse">Invertir orden</button>
      </div>
      <div class="mg-output-preview" id="mrg-preview" hidden></div>
      <div class="mg-warn" id="mrg-warn" role="alert" hidden></div>
    </div>
    ${outputDirRow('mrg')}
    <div class="btn-row">
      <button class="btn-primary" id="run-merge" disabled style="width:auto">Unir PDFs</button>
      <span class="action-hint" id="mrg-action-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="merge-progress"></div>
    <div id="merge-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Utilidades de presentación ───────────────────────────────────────────────
  const outputFileName = () => {
    if (!files.length) return '';
    const base = basename(files[0]).replace(/\.pdf$/i, '');
    return `${base}-combinado.pdf`;
  };

  const renderMeta = f => {
    const info = pageInfo.get(f);
    if (!info || info.status === 'loading') {
      return `<span class="mg-meta mg-meta-loading">${icon('loader', 12)} Contando…</span>`;
    }
    if (info.status === 'error') {
      return `<span class="mg-meta mg-meta-err" title="El archivo está protegido con contraseña o dañado">${icon('x-circle', 12)} Protegido o dañado</span>`;
    }
    return `<span class="mg-meta mg-meta-ok">${info.pages === 1 ? '1 pág.' : `${info.pages} págs.`}</span>`;
  };

  // Consulta en segundo plano cuántas páginas tiene cada PDF agregado
  async function inspectFiles(paths) {
    const pending = paths.filter(p => !pageInfo.has(p));
    if (!pending.length) return;
    pending.forEach(p => pageInfo.set(p, { status: 'loading', pages: 0 }));
    refresh();

    await Promise.all(pending.map(async p => {
      try {
        const res = await window.api.getPdfInfo(p);
        if (res?.ok && res.pages > 0) {
          pageInfo.set(p, { status: 'ok', pages: res.pages });
        } else {
          pageInfo.set(p, { status: 'error', pages: 0 });
        }
      } catch (_) {
        pageInfo.set(p, { status: 'error', pages: 0 });
      }
      if (files.includes(p) && document.getElementById('merge-list')) refresh();
    }));
  }

  // ── Lista de archivos y resúmenes ────────────────────────────────────────────
  function refresh() {
    const okInfos = files.map(f => pageInfo.get(f)).filter(i => i?.status === 'ok');
    const totalPages = okInfos.reduce((n, i) => n + i.pages, 0);
    const loadingCount = files.filter(f => !pageInfo.get(f) || pageInfo.get(f).status === 'loading').length;
    const badFiles = files.filter(f => pageInfo.get(f)?.status === 'error');

    // Badge del encabezado: cantidad de PDFs + total de páginas
    const badge = document.getElementById('mrg-badge');
    if (badge) {
      let label = fileCountText(files.length, 'pdf');
      if (files.length && !loadingCount && !badFiles.length && totalPages > 0) {
        label += ` · ${totalPages === 1 ? '1 página' : `${totalPages} páginas`}`;
      } else if (files.length && totalPages > 0) {
        label += ` · ${totalPages}+ págs.`;
      }
      badge.textContent = label;
    }

    // Texto del botón de selección: deja claro que se pueden agregar más archivos
    const pickBtn = document.getElementById('pick-merge');
    if (pickBtn) {
      pickBtn.innerHTML = `${icon('folder-open', 16)} ${files.length ? 'Agregar más PDFs' : 'Seleccionar PDFs'}`;
    }

    renderOrderedFileList('merge-list', files, updated => {
      files = [...updated];
      refresh();
    }, { renderMeta });

    // Barra de apoyo para reordenar (visible con 2 o más archivos)
    const toolbar = document.getElementById('mrg-toolbar');
    if (toolbar) toolbar.hidden = files.length < 2;

    // Vista previa del archivo resultante
    const preview = document.getElementById('mrg-preview');
    if (preview) {
      if (files.length >= 2 && !badFiles.length) {
        const pagesPart = !loadingCount && totalPages > 0
          ? ` (${totalPages} páginas en total)`
          : '';
        preview.hidden = false;
        preview.innerHTML = `${icon('file', 14)} <span>Archivo resultante: <strong>${escapeHtml(outputFileName())}</strong>${pagesPart} — toma el nombre del primer PDF de la lista.</span>`;
      } else {
        preview.hidden = true;
        preview.innerHTML = '';
      }
    }

    // Aviso de archivos protegidos o dañados con acciones directas
    const warn = document.getElementById('mrg-warn');
    if (warn) {
      if (badFiles.length) {
        const names = badFiles.map(f => `«${escapeHtml(basename(f))}»`).join(', ');
        warn.hidden = false;
        warn.innerHTML = `
          <div class="mg-warn-text">${icon('alert', 16)} <span>No se pudo leer ${names}. Si tiene contraseña para abrir, quítala primero en <strong>Desbloquear</strong>; si está dañado, quítalo de la lista.</span></div>
          <div class="mg-warn-actions">
            <button class="btn-secondary btn-sm" type="button" id="mrg-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>
            <button class="btn-secondary btn-sm" type="button" id="mrg-drop-bad">Quitar ${badFiles.length === 1 ? 'archivo con error' : 'archivos con error'}</button>
          </div>`;
        document.getElementById('mrg-goto-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
        document.getElementById('mrg-drop-bad')?.addEventListener('click', () => {
          files = files.filter(f => pageInfo.get(f)?.status !== 'error');
          refresh();
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    updateRun();
  }

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'mrg-path');
    const dups = picked.filter(f =>  files.includes(f));
    const news = picked.filter(f => !files.includes(f));
    files = insertAt(files, news, index);
    refresh();
    if (news.length) inspectFiles(news);
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista y no se agregaron.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-merge').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    addFiles(picked);
  });

  document.getElementById('clear-merge').addEventListener('click', () => {
    files = [];
    refresh();
    document.getElementById('merge-result').innerHTML = '';
  });

  document.getElementById('mrg-reverse').addEventListener('click', () => {
    if (files.length < 2) return;
    files = [...files].reverse();
    refresh();
  });

  document.getElementById('mrg-pick').addEventListener('click', () => pickOutputDir('mrg-path').then(updateRun));

  bindDragDrop('zone-mrg', FILE_KINDS['pdf'].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function updateRun() {
    const badCount = files.filter(f => pageInfo.get(f)?.status === 'error').length;
    const ready = files.length >= 2 && badCount === 0 && Boolean(state.outputDir) && !state.isProcessing;
    document.getElementById('run-merge').disabled = !ready;
    document.getElementById('clear-merge').style.display = files.length ? 'inline-block' : 'none';

    const hint = document.getElementById('mrg-action-hint');
    if (hint) {
      if (state.isProcessing)          hint.textContent = '';
      else if (files.length === 0)     hint.textContent = 'Agrega al menos 2 archivos PDF para unirlos.';
      else if (files.length === 1)     hint.textContent = 'Agrega al menos 1 PDF más para unirlos.';
      else if (badCount > 0)           hint.textContent = 'Quita o desbloquea los PDF con error antes de unir.';
      else if (!state.outputDir)       hint.textContent = 'Selecciona una carpeta de salida.';
      else                             hint.textContent = '';
    }
  }
  updateRun();

  // ── Ejecución ────────────────────────────────────────────────────────────────
  document.getElementById('run-merge').addEventListener('click', async () => {
    setProcessing(true);
    const btn = document.getElementById('run-merge');
    btn.disabled = true; btn.textContent = 'Uniendo...';
    document.getElementById('merge-result').innerHTML = '';

    const res = await runWithProgress('merge', 'merge-progress', () => window.api.mergePdfs({ files, outputDir: state.outputDir }));
    window.api.playBeep();

    const resultEl = document.getElementById('merge-result');
    if (res.ok) {
      const totalPages = files.reduce((n, f) => n + (pageInfo.get(f)?.pages || 0), 0);
      const summaryLine = totalPages > 0
        ? `${icon('file', 14)} ${escapeHtml(basename(res.out))} (${files.length} PDFs unidos · ${totalPages} páginas)`
        : `${icon('file', 14)} ${escapeHtml(basename(res.out))}`;
      resultEl.innerHTML = resultBox('success', 'PDFs unidos correctamente', [summaryLine], true) +
        `<div class="mg-next">
          <span>¿Siguiente paso?</span>
          <button class="btn-secondary btn-sm" type="button" id="mrg-next-org">${iconLabel('pages', 'Organizar páginas', 14)}</button>
          <button class="btn-secondary btn-sm" type="button" id="mrg-next-cmp">${iconLabel('compress', 'Comprimir PDF', 14)}</button>
        </div>`;
      document.getElementById('mrg-next-org')?.addEventListener('click', () => goToModule('pdf-tools', 'organize'));
      document.getElementById('mrg-next-cmp')?.addEventListener('click', () => goToModule('pdf-tools', 'compress'));
      notify.success('PDFs unidos correctamente.');
    } else {
      const errMsg = String(res.error || 'Error desconocido');
      const isProtected = /proteg|contraseñ|password|encrypt|leer/i.test(errMsg);
      resultEl.innerHTML = resultBox('error', 'No se pudieron unir los PDFs', [
        escapeHtml(errMsg),
        ...(isProtected ? ['Si alguno tiene contraseña para abrir, quítala antes con la herramienta Desbloquear.'] : []),
      ]) + (isProtected
        ? `<div class="mg-next"><button class="btn-secondary btn-sm" type="button" id="mrg-err-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button></div>`
        : '');
      document.getElementById('mrg-err-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
      notify.error('Error al unir los PDFs.');
    }

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Unir PDFs';
    updateRun();
  });
}
