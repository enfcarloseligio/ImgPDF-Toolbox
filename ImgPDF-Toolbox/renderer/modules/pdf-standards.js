// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/pdf-standards.js
// Descripción: Módulo «Estándares»: convierte PDFs a formatos normalizados (PDF/A, PDF/X,
//              PDF/UA y PDF/E), explica qué cambia en el documento y muestra el soporte
//              de cada estándar.
// ═════════════════════════════════════════════════════════════════════════════

async function renderPdfStandards(ctx) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('pdf-standards', { standard: 'PDFA-2b' });
  let files = [];
  const pdfInfoCache = new Map();

  // ── Catálogo de estándares ────────────────────────────────────────────────
  // group: 'main' (archivo y trámites, siempre visibles) o 'more' (especializados, plegados).
  const STANDARDS = [
    {
      id:         'PDFA-2b',
      group:      'main',
      label:      'PDF/A-2b',
      badge:      'Recomendado',
      badgeClass: 'badge-ok',
      norm:       'ISO 19005-2 (2011)',
      shortUse:   'Archivo y trámites (el más pedido)',
      gs:         'Soporte completo', gsOk: true,
      desc:       'Estándar moderno de conservación a largo plazo. Admite capas, fuentes OpenType y transparencias sin aplanarlas.',
      uso:        'Si un trámite o un archivo institucional solo pide «PDF/A», sin decir cuál, elige este: es el más aceptado.',
      changes:    'Incrusta todas las fuentes (puede subir un poco el peso) y elimina contraseñas, cifrado y scripts. Los PDF protegidos deben desbloquearse antes.',
      gsFlag:     'PDFA2',
      level:      'b',
    },
    {
      id:         'PDFA-1b',
      group:      'main',
      label:      'PDF/A-1b',
      badge:      'Máxima compatibilidad',
      badgeClass: 'badge-ok',
      norm:       'ISO 19005-1 (2005)',
      shortUse:   'Portales antiguos o archivo histórico',
      gs:         'Soporte completo', gsOk: true,
      desc:       'La primera versión del estándar de archivo (basada en PDF 1.4). Garantiza que el documento se abra igual en sistemas antiguos o futuros.',
      uso:        'Úsalo cuando una plataforma institucional pida expresamente PDF/A-1b o rechace versiones más recientes.',
      changes:    'Incrusta fuentes, elimina cifrado y JavaScript, y aplana cualquier transparencia (lo que puede cambiar ligeramente sombras o sellos semitransparentes).',
      gsFlag:     'PDFA',
      level:      'b',
    },
    {
      id:         'PDFA-3b',
      group:      'main',
      label:      'PDF/A-3b',
      badge:      'Con adjuntos',
      badgeClass: 'badge-ok',
      norm:       'ISO 19005-3 (2012)',
      shortUse:   'Archivo con XML u otros adjuntos',
      gs:         'Soporte completo', gsOk: true,
      desc:       'Igual que PDF/A-2b, pero permite incrustar archivos adjuntos de cualquier formato (como XML o CSV) dentro del mismo PDF.',
      uso:        'Factura electrónica híbrida (ZUGFeRD, Factur-X) y documentos que deben llevar datos estructurados adjuntos.',
      changes:    'Incrusta fuentes y elimina cifrado y scripts; conserva capas, transparencias y archivos adjuntos.',
      gsFlag:     'PDFA3',
      level:      'b',
    },
    {
      id:         'PDFA-4',
      group:      'more',
      label:      'PDF/A-4',
      badge:      'Soporte parcial',
      badgeClass: 'badge-warn',
      norm:       'ISO 19005-4 (2020)',
      shortUse:   'Versión más reciente de PDF/A',
      gs:         'Soporte experimental', gsOk: false,
      desc:       'Versión reciente basada en PDF 2.0. Elimina los niveles a/b/u y mejora el soporte para firmas digitales y metadatos XMP.',
      uso:        'Solo cuando el destinatario pida específicamente PDF/A-4. Valida el resultado con veraPDF antes de entregarlo.',
      changes:    'Incrusta fuentes y elimina cifrado y scripts. El soporte de Ghostscript aún es experimental.',
      warn:       'Ghostscript tiene soporte experimental para PDF/A-4. Valida el archivo resultante con veraPDF antes de uso oficial.',
      gsFlag:     'PDFA',
      level:      'b',
    },
    {
      id:         'PDFX-1a',
      group:      'more',
      label:      'PDF/X-1a',
      badge:      'Imprenta CMYK',
      badgeClass: 'badge-info',
      norm:       'ISO 15930-1 (2001)',
      shortUse:   'Envío a imprenta comercial',
      gs:         'Soporte completo', gsOk: true,
      desc:       'Estándar para la industria gráfica. Garantiza que fuentes, imágenes y colores estén incrustados y listos para prensa.',
      uso:        'Artes finales, libros, folletos y diseño editorial que se enviarán a una imprenta comercial.',
      changes:    'Incrusta fuentes, aplana transparencias y convierte los colores a espacio CMYK o grises (los colores vibrantes de pantalla pueden verse más sobrios).',
      gsFlag:     'PDFX',
      pdfxVersion: 'PDF/X-1a:2001',
    },
    {
      id:         'PDFX-3',
      group:      'more',
      label:      'PDF/X-3',
      badge:      'Imprenta con color ICC',
      badgeClass: 'badge-info',
      norm:       'ISO 15930-3 (2002)',
      shortUse:   'Imprenta con perfiles de color',
      gs:         'Soporte completo', gsOk: true,
      desc:       'Variante de PDF/X que permite gestión de color mediante perfiles ICC, admitiendo RGB además de CMYK.',
      uso:        'Impresión profesional con flujo de trabajo calibrado que conserva perfiles de color ICC.',
      changes:    'Incrusta fuentes y perfiles de color; elimina elementos interactivos y cifrado.',
      gsFlag:     'PDFX',
      pdfxVersion: 'PDF/X-3:2002',
    },
    {
      id:         'PDFUA-1',
      group:      'more',
      label:      'PDF/UA-1',
      badge:      'Accesibilidad',
      badgeClass: 'badge-warn',
      norm:       'ISO 14289-1 (2014)',
      shortUse:   'Lectores de pantalla',
      gs:         'Conversión básica', gsOk: false,
      desc:       'Estándar de accesibilidad universal para que lectores de pantalla y tecnologías asistivas interpreten el orden y la estructura del documento.',
      uso:        'Documentos públicos con requisito de accesibilidad digital y formularios accesibles.',
      changes:    'Agrega estructura básica de etiquetas, pero no redacta textos alternativos ni corrige el orden de lectura.',
      warn:       'Ghostscript genera solo la estructura base y no valida que las etiquetas sean correctas. Para conformidad real usa una herramienta especializada (Adobe Acrobat Pro, PAC o veraPDF).',
      gsFlag:     'PDFUA',
    },
    {
      id:         'PDFE-1',
      group:      'more',
      label:      'PDF/E-1',
      badge:      'Ingeniería',
      badgeClass: 'badge-warn',
      norm:       'ISO 24517-1 (2008)',
      shortUse:   'Planos y documentación técnica',
      gs:         'Soporte básico', gsOk: false,
      desc:       'Estándar orientado a ingeniería, planos CAD y manuales técnicos con medidas y anotaciones especializadas.',
      uso:        'Intercambio de planos y documentación técnica entre equipos de ingeniería.',
      changes:    'Incrusta fuentes y elimina cifrado; no conserva objetos 3D interactivos.',
      warn:       'Ghostscript no soporta contenido 3D nativo (U3D/PRC). La conversión genera un PDF/E básico sin elementos 3D interactivos.',
      gsFlag:     'PDFA',
      level:      'b',
    },
  ];

  let standard = STANDARDS.some(x => x.id === cfg.standard) ? cfg.standard : 'PDFA-2b';
  const mainStandards = STANDARDS.filter(s => s.group === 'main');
  const moreStandards = STANDARDS.filter(s => s.group === 'more');

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('clipboard-check', 22)} Estándares PDF</div>
    <p class="module-desc">Convierte tus PDFs a formatos normalizados ISO (como PDF/A para trámites y archivo). El archivo original no se modifica.</p>

    <div class="std-files-wrap">
      ${fileZoneHtml({ zone: 'zone-pdfstd', pick: 'pick-pdfstd', clear: 'clear-pdfstd', badge: 'pdfstd-badge', list: 'pdfstd-list', kind: 'pdf', multiple: true })}
      <div class="std-warn" id="pdfstd-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('pdfstd')}

    <div class="option-group wide">
      <label>Estándar de archivo (trámites y conservación)</label>
      <div class="standards-grid" id="standards-grid-main" role="radiogroup" aria-label="Estándares PDF/A principales"></div>

      <details class="std-more" id="std-more" ${moreStandards.some(s => s.id === standard) ? 'open' : ''}>
        <summary class="std-more-summary">
          <span>Otros estándares (imprenta, accesibilidad, ingeniería y PDF/A-4)</span>
          <span class="std-more-value" id="std-more-value"></span>
        </summary>
        <div class="std-more-body">
          <div class="standards-grid" id="standards-grid-more" role="radiogroup" aria-label="Otros estándares PDF"></div>
        </div>
      </details>
    </div>

    <div id="standard-info-panel" aria-live="polite"></div>

    <div class="summary-box std-summary" id="pdfstd-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-pdfstd" type="button" disabled style="width:auto">Convertir al estándar</button>
      <button class="btn-danger"  id="cancel-pdfstd" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="pdfstd-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="pdfstd-progress" role="status" aria-live="polite"></div>
    <div id="pdfstd-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Renderizar rejillas de estándares ────────────────────────────────────────
  function selectStandard(id, focus) {
    standard = id;
    saveModuleConfig('pdf-standards', { standard });
    renderStandardsGrids(focus);
    renderInfoPanel();
    renderSummary();
    updateRun();
  }

  function paintGrid(containerId, list) {
    const grid = document.getElementById(containerId);
    if (!grid) return;
    grid.innerHTML = '';

    list.forEach((s, i) => {
      const row = document.createElement('div');
      const selected = standard === s.id;
      row.className = `standard-row ${selected ? 'active' : ''}`;
      row.setAttribute('role', 'radio');
      row.setAttribute('aria-checked', String(selected));
      row.tabIndex = selected || (!list.some(x => x.id === standard) && i === 0) ? 0 : -1;
      row.innerHTML = `
        <div class="standard-row-left">
          <div class="std-row-title">
            <span class="standard-label">${s.label}</span>
            <span class="standard-badge ${s.badgeClass}">${icon(s.badgeClass === 'badge-warn' ? 'alert' : 'check-circle', 13)} ${s.badge}</span>
          </div>
          <div class="standard-norm">${s.shortUse} · ${s.norm}</div>
        </div>`;

      row.addEventListener('click', () => selectStandard(s.id, false));
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectStandard(s.id, true); return; }
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (step) {
          e.preventDefault();
          const next = list[(i + step + list.length) % list.length];
          selectStandard(next.id, true);
        }
      });
      grid.appendChild(row);
    });
  }

  function renderStandardsGrids(focusSelected = false) {
    paintGrid('standards-grid-main', mainStandards);
    paintGrid('standards-grid-more', moreStandards);

    const moreVal = document.getElementById('std-more-value');
    if (moreVal) {
      const activeMore = moreStandards.find(s => s.id === standard);
      moreVal.textContent = activeMore ? `Seleccionado: ${activeMore.label}` : 'PDF/A-4, PDF/X, PDF/UA, PDF/E';
    }

    if (focusSelected) {
      ws.querySelector('.standard-row[aria-checked="true"]')?.focus();
    }
  }

  // ── Panel de información del estándar seleccionado ──────────────────────────
  function renderInfoPanel() {
    const s = STANDARDS.find(x => x.id === standard);
    const el = document.getElementById('standard-info-panel');
    if (!s || !el) return;

    el.innerHTML = `
      <div class="standard-info-card">
        <div class="std-info-head">
          <span class="std-info-title">${s.label}</span>
          <span class="standard-badge ${s.badgeClass}">${icon(s.badgeClass === 'badge-warn' ? 'alert' : 'check-circle', 13)} ${s.badge}</span>
          <span class="std-info-norm">${s.norm}</span>
          <span class="std-info-gs">${icon(s.gsOk ? 'check-circle' : 'alert', 13)} ${s.gs}</span>
        </div>
        <p class="std-info-desc">${s.desc}</p>
        <div class="std-info-grid">
          <div class="std-info-box std-info-use">
            <strong>${iconLabel('lightbulb', 'Cuándo usarlo:', 14)}</strong> ${s.uso}
          </div>
          <div class="std-info-box std-info-changes">
            <strong>${iconLabel('info', 'Qué puede cambiar:', 14)}</strong> ${s.changes}
          </div>
        </div>
        ${s.warn ? `<div class="result-box warning std-info-warn">
          <div class="result-title">${iconLabel('alert', 'Limitación importante', 14)}</div>
          <div class="result-item">${s.warn}</div>
        </div>` : ''}
      </div>`;
  }

  // ── Lista de archivos con páginas, peso y aviso de protegidos/dañados ────────
  function renderStdList() {
    const list = document.getElementById('pdfstd-list');
    const warn = document.getElementById('pdfstd-warn');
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
          ? '1 PDF está protegido con contraseña o dañado: los PDF protegidos no se pueden convertir a un estándar.'
          : `${unreadableFiles.length} PDFs están protegidos con contraseña o dañados: los PDF protegidos no se pueden convertir a un estándar.`;
        warn.hidden = false;
        warn.innerHTML = `<span class="std-warn-text">${icon('alert', 14)} ${msg}</span>
          <button class="btn-secondary btn-sm" type="button" id="pdfstd-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        warn.querySelector('#pdfstd-goto-unlock')?.addEventListener('click', () => {
          goToModule('pdf-tools', 'unlock', { files: unreadableFiles });
        });
      } else {
        warn.hidden = true;
        warn.innerHTML = '';
      }
    }

    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let metaHtml = '<span class="std-meta std-meta-loading">Leyendo…</span>';
      if (info) {
        if (!info.ok || !info.pages) {
          metaHtml = `<span class="std-meta std-meta-err">${icon('alert', 12)} Protegido o dañado</span>`;
        } else {
          const pagesText = `${info.pages} ${info.pages === 1 ? 'pág.' : 'págs.'}`;
          const sizeText  = info.bytes ? ` · ${formatBytes(info.bytes)}` : '';
          metaHtml = `<span class="std-meta std-meta-ok">${pagesText}${sizeText}</span>`;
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
    const box = document.getElementById('pdfstd-summary');
    if (!box) return;
    const s = STANDARDS.find(x => x.id === standard);
    if (!files.length) {
      box.innerHTML = `${iconLabel('info', `Agrega uno o más PDFs para convertirlos a ${s ? s.label : 'un estándar ISO'}.`, 14)}`;
      return;
    }

    let okCount = 0, pending = 0, totalPages = 0;
    files.forEach(f => {
      const info = pdfInfoCache.get(f);
      if (!info) pending++;
      else if (info.ok && info.pages) { okCount++; totalPages += info.pages; }
    });

    if (pending > 0) {
      box.innerHTML = `<span class="std-pending-msg">${iconLabel('info', `Leyendo ${pending} PDF(s)…`, 14)}</span>`;
      return;
    }
    if (okCount === 0) {
      box.innerHTML = `<span class="std-err-msg">${iconLabel('alert', 'Ningún PDF de la lista pudo leerse. Desbloquéalos antes de convertir.', 14)}</span>`;
      return;
    }

    box.innerHTML = `<div>${icon('info', 14)} Se convertirán <strong>${okCount}</strong> ${okCount === 1 ? 'PDF' : 'PDFs'} (${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}) a <strong>${s.label}</strong> (${s.norm}). Se guardará una copia nueva sin modificar el original.</div>`;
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
    renderStdList();
    renderSummary();
    updateRun();
  }

  // ── Archivos ────────────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderStdList();
    renderSummary();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'pdfstd-path');
    const dups = picked.filter(f =>  files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderStdList();
    renderSummary();
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
    inspectFiles(added);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-pdfstd').addEventListener('click', async () => {
    addFiles(await pickFiles('pdf'));
  });
  document.getElementById('clear-pdfstd').addEventListener('click', () => {
    files = [];
    renderStdList();
    renderSummary();
    document.getElementById('pdfstd-result').innerHTML = '';
    updateRun();
  });
  document.getElementById('pdfstd-pick').addEventListener('click', () =>
    pickOutputDir('pdfstd-path').then(updateRun));
  bindDragDrop('zone-pdfstd', FILE_KINDS['pdf'].extensions, addFiles);

  // ── Estado del botón de ejecución ────────────────────────────────────────────
  function actionLabel() {
    const s = STANDARDS.find(x => x.id === standard);
    const lbl = s ? s.label : 'estándar';
    if (!files.length) return `Convertir a ${lbl}`;
    return files.length === 1 ? `Convertir 1 PDF a ${lbl}` : `Convertir ${files.length} PDFs a ${lbl}`;
  }

  function updateRun() {
    const btn = document.getElementById('run-pdfstd');
    const hint = document.getElementById('pdfstd-hint');
    btn.disabled = !(files.length && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = actionLabel();
    document.getElementById('clear-pdfstd').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('pdfstd-badge').textContent   = fileCountText(files.length, 'pdf');

    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hint.textContent = '';
    }
  }

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-pdfstd').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando conversión...');
  });

  document.getElementById('run-pdfstd').addEventListener('click', async () => {
    const s = STANDARDS.find(x => x.id === standard);
    if (!s) { notify.warning('Selecciona un estándar.'); return; }
    setProcessing(true);
    const btn = document.getElementById('run-pdfstd'), cancel = document.getElementById('cancel-pdfstd');
    btn.disabled = true; btn.textContent = 'Convirtiendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('pdfstd-result').innerHTML = '';

    const res = await runWithProgress('pdf-standards', 'pdfstd-progress', () => window.api.convertPdfStandard({
      files, standard, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok        = res.filter(r => r.ok);
    const cancelled = res.filter(r => !r.ok && /cancelado/i.test(String(r.error || '')));
    const err       = res.filter(r => !r.ok && !/cancelado/i.test(String(r.error || '')));

    let html = ok.length ? resultBox('success', `${ok.length} ${ok.length === 1 ? 'PDF convertido' : 'PDFs convertidos'} a ${s.label}`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}`), true) : '';
    if (cancelled.length) html += resultBox('warning', 'Conversión cancelada', ['Se detuvo el proceso antes de terminar el lote.']);
    if (err.length) html += resultBox('error', `${err.length} ${err.length === 1 ? 'error' : 'errores'}`, err.map(r => `${r.file ? `${escapeHtml(basename(r.file))}: ` : ''}${escapeHtml(r.error)}`));
    if (s.warn && ok.length) html += resultBox('warning', 'Recuerda validar el resultado', [
      'Esta conversión puede no ser 100% conforme al estándar sin validación externa.',
      'Herramientas de validación recomendadas: veraPDF (gratuita y de código abierto) · Adobe Acrobat Pro',
    ]);
    document.getElementById('pdfstd-result').innerHTML = html;

    if (ok.length)        notify.success(`${ok.length} PDF(s) convertido(s) a ${s.label}.`);
    if (cancelled.length) notify.warning('Conversión cancelada.');
    if (err.length)       notify.error(`${err.length} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    updateRun();
  });

  renderStandardsGrids();
  renderInfoPanel();
  renderStdList();
  renderSummary();
  updateRun();

  if (ctx && Array.isArray(ctx.files) && ctx.files.length) {
    addFiles(ctx.files);
  }
}
