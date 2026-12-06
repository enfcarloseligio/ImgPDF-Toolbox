// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/extract-text.js
// Descripción: Módulo «Extraer texto»: guarda el texto de un PDF que ya tiene capa de texto
//              (documentos digitales o escaneos pasados por OCR) como texto plano (.txt),
//              Markdown (.md) o página web (.html), en un archivo por PDF o uno por página.
//              Muestra páginas y peso por PDF, avisa si algún PDF está protegido o dañado y,
//              si un PDF sale sin texto (escaneo), ofrece abrirlo directamente en OCR.
// ═════════════════════════════════════════════════════════════════════════════

// Formatos de salida con nombres orientados al uso
const EXTRACT_TEXT_FORMATS = [
  { icon: 'text-file', label: 'Texto plano (.txt)', value: 'txt', ext: '.txt',
    hint: 'El texto tal cual está en el PDF. Para abrir en Bloc de notas, Word o pegar en un correo.' },
  { icon: 'file',      label: 'Markdown (.md)',     value: 'md',  ext: '.md',
    hint: 'Reconstruye títulos, párrafos e incisos y quita encabezados repetidos. Ideal para dárselo a una IA o a Obsidian. Es una aproximación: revisa los títulos.' },
  { icon: 'globe',     label: 'Página web (.html)', value: 'html', ext: '.html',
    hint: 'La misma estructura que Markdown, lista para abrir o compartir en el navegador.' },
];

const EXTRACT_MODE_HINTS = {
  single: 'Guarda todo el texto de cada PDF en un solo archivo de salida.',
  pages:  'Crea una carpeta por PDF con un archivo separado para cada página.',
};

async function renderExtractText(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('extract-text', { mode: 'single', pageHeaders: true, format: 'txt' });
  let files = [];
  let mode = ['single', 'pages'].includes(cfg.mode) ? cfg.mode : 'single';
  let format = EXTRACT_TEXT_FORMATS.some(f => f.value === cfg.format) ? cfg.format : 'txt';
  let pageHeaders = cfg.pageHeaders !== false;
  let currentRunId = 0;
  const pdfInfoCache = new Map();
  const save = () => saveModuleConfig('extract-text', { mode, pageHeaders, format });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('text-file', 22)} Extraer texto</div>
    <p class="module-desc">Guarda el texto de uno o varios PDF como texto plano, Markdown (para IA u Obsidian) o página web. Funciona con PDF digitales y con escaneos que ya pasaron por OCR; el original no se modifica.</p>

    <div class="xt-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-ext', pick: 'pick-ext', clear: 'clear-ext', badge: 'ext-badge', list: 'ext-list', kind: 'pdf', multiple: true })}
      <div class="xt-warn" id="xt-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('ext')}

    <div class="option-group wide">
      <label>Formato de salida</label>
      <div class="option-row" id="ext-format"></div>
      <p class="option-hint" id="ext-format-hint" aria-live="polite"></p>
    </div>

    <div class="option-group wide">
      <label>Organización de archivos</label>
      <div class="option-row" id="ext-mode"></div>
      <p class="option-hint" id="ext-mode-hint" aria-live="polite"></p>
      <label class="check-row" id="ext-headers-row"><input type="checkbox" id="ext-headers" ${pageHeaders ? 'checked' : ''}> <span id="ext-headers-text"></span></label>
    </div>

    <div class="summary-box xt-summary" id="xt-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-ext" type="button" disabled style="width:auto">Extraer texto</button>
      <button class="btn-danger"  id="cancel-ext" type="button" style="display:none;width:auto">Cancelar</button>
      <button class="btn-secondary" id="xt-goto-ocr" type="button" style="width:auto">${iconLabel('ocr', '¿Es un escaneo? Ir a OCR')}</button>
      <span class="action-hint" id="ext-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="ext-progress" role="status" aria-live="polite"></div>
    <div id="ext-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const currentFormat = () => EXTRACT_TEXT_FORMATS.find(f => f.value === format) || EXTRACT_TEXT_FORMATS[0];

  const paint = () => {
    document.getElementById('ext-format-hint').textContent = currentFormat().hint;
    document.getElementById('ext-mode-hint').textContent = EXTRACT_MODE_HINTS[mode] || '';
    document.getElementById('ext-headers-row').style.display = mode === 'single' ? '' : 'none';
    document.getElementById('ext-headers-text').textContent = format === 'txt'
      ? 'Rotular cada página («===== Página 3 =====»)'
      : 'Marcar dónde empieza cada página';
    updateRun();
  };

  optButtons(document.getElementById('ext-format'), EXTRACT_TEXT_FORMATS, format, v => { format = v; paint(); }, () => save());
  optButtons(document.getElementById('ext-mode'), [
    { icon: 'file',   label: 'Un archivo por PDF',    value: 'single' },
    { icon: 'folder', label: 'Un archivo por página', value: 'pages' },
  ], mode, v => { mode = v; paint(); }, () => save());
  document.getElementById('ext-headers').addEventListener('change', e => { pageHeaders = e.target.checked; save(); });

  // ── Conteo de páginas, lista y avisos ────────────────────────────────────────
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
    const list = document.getElementById('ext-list');
    const warn = document.getElementById('xt-warn');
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
          <div class="xt-warn-text">${icon('alert', 16)} <span>${
            unreadable === 1
              ? '1 PDF está protegido con contraseña o dañado y no podrá leerse.'
              : `${unreadable} PDFs están protegidos con contraseña o dañados y no podrán leerse.`
          } Si tiene contraseña para abrir, quítala antes con <strong>Desbloquear</strong>.</span></div>
          <button class="btn-secondary btn-sm" type="button" id="xt-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('xt-goto-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="xt-meta xt-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="xt-meta xt-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="xt-meta xt-meta-ok">${pagesText}${sizeText}</span>`;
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

  function updateSummary() {
    const box = document.getElementById('xt-summary');
    if (!box) return;
    const fmt = currentFormat();
    const modeLabel = mode === 'single' ? 'un archivo por PDF' : 'un archivo por página';
    const { totalPages, validFiles, pending } = getStats();

    if (!files.length) {
      box.innerHTML = `<div>Salida: <strong>${escapeHtml(fmt.label)}</strong>, en <strong>${modeLabel}</strong>. Si un PDF es un escaneo sin texto, la app te avisará para pasarlo por OCR.</div>`;
      return;
    }

    if (pending > 0 && totalPages === 0) {
      box.innerHTML = `<div class="xt-pending-msg">${iconLabel('loader', 'Leyendo páginas de los PDF…', 14)}</div>`;
      return;
    }

    if (validFiles === 0) {
      box.innerHTML = `<div class="xt-err-msg">Ningún PDF de la lista pudo leerse. Quita los archivos dañados o desbloquéalos primero.</div>`;
      return;
    }

    const heavyHtml = totalPages >= 100
      ? `<div class="xt-heavy-warn">${icon('alert', 14)} <span><strong>Lote extenso (${totalPages} páginas):</strong> la extracción puede tardar unos momentos.</span></div>`
      : '';

    box.innerHTML = `
      <div>Se extraerá el texto de <strong>${validFiles} ${validFiles === 1 ? 'PDF' : 'PDFs'}</strong> (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}) como <strong>${escapeHtml(fmt.label)}</strong>, en ${modeLabel}.</div>
      ${heavyHtml}`;
  }

  // ── Agregar y limpiar archivos ───────────────────────────────────────────────
  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'ext-path');
    const dups  = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderList();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  document.getElementById('pick-ext').addEventListener('click', async () => addFiles(await pickFiles('pdf')));
  document.getElementById('clear-ext').addEventListener('click', () => {
    files = [];
    renderList();
    document.getElementById('ext-result').innerHTML = '';
    createProgressPanel('ext-progress').hide();
    updateRun();
  });
  document.getElementById('ext-pick').addEventListener('click', () => pickOutputDir('ext-path').then(updateRun));
  bindDragDrop('zone-ext', FILE_KINDS.pdf.extensions, addFiles);

  document.getElementById('xt-goto-ocr').addEventListener('click', () => {
    goToModule('pdf-tools', 'ocr', { files: files.slice() });
  });

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    const ext = currentFormat().ext;
    if (!files.length) return 'Extraer texto';
    const { validFiles } = getStats();
    const count = validFiles > 0 ? validFiles : files.length;
    return `Extraer texto de ${count} ${count === 1 ? 'PDF' : 'PDFs'} (${ext})`;
  }

  function updateRun() {
    const btn = document.getElementById('run-ext');
    const hint = document.getElementById('ext-hint');
    const { validFiles, pending } = getStats();
    const hasReadable = validFiles > 0 || pending > 0;
    btn.disabled = !(files.length && hasReadable && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-ext').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('ext-badge').textContent = fileCountText(files.length, 'pdf');

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!hasReadable) hint.textContent = 'Quita o desbloquea los PDF con error para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
    updateSummary();
  }

  // ── Cancelar y ejecutar ──────────────────────────────────────────────────────
  document.getElementById('cancel-ext').addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Cancelando...';
    await window.api.cancelOperation();
    notify.warning('Cancelando extracción...');
  });

  document.getElementById('run-ext').addEventListener('click', async () => {
    const runId = ++currentRunId;
    setProcessing(true);
    const btn = document.getElementById('run-ext'), cancel = document.getElementById('cancel-ext');
    btn.disabled = true; btn.textContent = 'Extrayendo...';
    cancel.style.display = 'inline-block';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    document.getElementById('ext-result').innerHTML = '';

    const res = await runWithProgress('extract-text', 'ext-progress',
      () => window.api.extractPdfText({ files, mode, pageHeaders, format, outputDir: state.outputDir }));
    window.api.playBeep();

    if (runId !== currentRunId) return;

    const ok = res.filter(r => r.ok && !r.skipped);
    const err = res.filter(r => !r.ok);
    const emptyFiles = ok.filter(r => r.empty).map(r => r.file);

    const line = r => {
      const what = `${r.pages} página(s), ${r.chars.toLocaleString('es-MX')} caracteres`;
      const warn = r.empty ? ` · ${iconLabel('alert', 'casi sin texto: parece un escaneo', 14)}` : '';
      return `${icon(mode === 'pages' ? 'folder' : 'file', 14)} ${escapeHtml(basename(r.file))} → ${escapeHtml(basename(r.out))} (${what})${warn}`;
    };

    const ocrNextHtml = emptyFiles.length
      ? `<div class="xt-ocr-next" role="alert">
          <div class="xt-ocr-next-text">${icon('alert', 16)} <span>${
            emptyFiles.length === 1
              ? '1 PDF salió casi sin texto (parece un escaneo). Pásalo primero por <strong>OCR</strong> para reconocer el texto y luego vuelve a extraerlo.'
              : `${emptyFiles.length} PDFs salieron casi sin texto (parecen escaneos). Pásalos primero por <strong>OCR</strong> para reconocer el texto.`
          }</span></div>
          <button class="btn-secondary btn-sm" type="button" id="xt-next-ocr">${iconLabel('ocr', `Abrir ${emptyFiles.length} ${emptyFiles.length === 1 ? 'PDF' : 'PDFs'} en OCR`, 14)}</button>
        </div>`
      : '';

    document.getElementById('ext-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) procesado(s)`, ok.map(line), true) : '') +
      ocrNextHtml +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => (r.file ? `${escapeHtml(basename(r.file))}: ` : '') + escapeHtml(r.error))) : '');

    document.getElementById('xt-next-ocr')?.addEventListener('click', () => {
      goToModule('pdf-tools', 'ocr', { files: emptyFiles });
    });

    if (ok.length)  notify.success(`${ok.length} PDF(s) procesado(s).`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    btn.disabled = false;
    cancel.style.display = 'none';
    cancel.disabled = false;
    cancel.textContent = 'Cancelar';
    updateRun();
  });

  paint();
  if (ctx.files?.length) addFiles(ctx.files);

  // ── Limpieza al salir del módulo ─────────────────────────────────────────────
  const observer = new MutationObserver(() => {
    if (!document.getElementById('zone-ext')) {
      currentRunId++;
      observer.disconnect();
    }
  });
  observer.observe(ws, { childList: true });
}
