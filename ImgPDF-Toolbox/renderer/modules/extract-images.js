// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/extract-images.js
// Descripción: Módulo «Extraer imágenes»: guarda las fotos, logotipos y escaneos incrustados en
//              un PDF, cada uno una sola vez y en su resolución original, en una carpeta por
//              PDF. Las JPEG se guardan tal cual (sin recomprimir) y el resto como PNG. Antes de
//              procesar muestra cuántas imágenes tiene cada archivo.
// ═════════════════════════════════════════════════════════════════════════════

async function renderExtractImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('extract-images', { mode: 'original', skipSmall: true });
  let mode = ['original', 'png'].includes(cfg.mode) ? cfg.mode : 'original';
  let skipSmall = cfg.skipSmall !== false;
  const save = () => saveModuleConfig('extract-images', { mode, skipSmall });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('extract-images',22)} Extraer imágenes</div>
    <p class="module-desc">Guarda las fotos, logotipos y escaneos que contiene un PDF, en su resolución original y cada uno una sola vez aunque se repita en varias páginas. Se crea una carpeta por PDF; el archivo original no se modifica.</p>
    ${batchFilesHtml('exi', 'pdf')}

    <div class="option-group wide" data-step="preview" data-step-title="Imágenes encontradas" id="exi-inspect-group">
      <div id="exi-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Formato</label>
      <div class="option-row" id="exi-mode"></div>
      <p class="option-hint" id="exi-hint"></p>
      <label class="check-row"><input type="checkbox" id="exi-small" ${skipSmall ? 'checked' : ''}> Omitir imágenes pequeñas (menos de 50 px: líneas, viñetas, adornos)</label>
    </div>

    ${batchActionsHtml('exi', 'Extraer imágenes')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    original: 'Las fotos JPEG se guardan exactamente como están dentro del PDF, sin perder calidad. Las demás (logotipos, escaneos, imágenes con transparencia) se guardan como PNG.',
    png:      'Todas las imágenes se guardan como PNG. Útil si las vas a editar; las fotos ocupan más que en JPEG.',
  };
  const paintHint = () => { document.getElementById('exi-hint').textContent = HINTS[mode]; };
  optButtons(document.getElementById('exi-mode'), [
    { icon: 'image-file', label: 'Original (JPG sin recomprimir)', value: 'original' },
    { icon: 'convert',    label: 'Todo en PNG',                    value: 'png' },
  ], mode, v => { mode = v; paintHint(); }, () => save());
  paintHint();
  document.getElementById('exi-small').addEventListener('change', e => { skipSmall = e.target.checked; save(); });

  // ── Revisión de cada PDF ─────────────────────────────────────────────────────
  function renderDetails(d) {
    if (!d.total) {
      return `<p class="inspector-clean">${iconLabel('info', 'No tiene imágenes incrustadas: su contenido es texto o dibujo vectorial.', 14)}</p>
        <button class="btn-secondary btn-sm" type="button" data-goto="pdf-to-img">${iconLabel('pdf-file', 'Guardar sus páginas como imagen (PDF → IMG)', 14)}</button>`;
    }
    const rows = [{ label: 'Imágenes', value: `${d.total} en ${d.pages} página(s)` }];
    if (d.jpg)   rows.push({ label: 'Fotos JPEG', value: `${d.jpg} (se guardan sin recomprimir)` });
    if (d.other) rows.push({ label: 'Otras', value: `${d.other} (se guardan como PNG)` });
    if (d.small) rows.push({ label: 'Pequeñas', value: `${d.small} de menos de 50 px` });
    if (d.unsupported) rows.push({ label: 'No compatibles', value: `${d.unsupported} (fax, JBIG2 u otro formato que no se puede extraer)` });
    return inspectorTable(rows);
  }

  function renderSummary(list) {
    const ok = list.filter(x => x.details.ok !== false);
    const total = ok.reduce((n, x) => n + x.details.total, 0);
    return `<div class="summary-box">${iconLabel('info', `En total: ${total} imagen(es) en ${ok.length} PDF(s).`, 14)}</div>`;
  }

  const inspector = createFileInspector(document.getElementById('exi-inspect'), {
    load: file => window.api.pdfImagesScan(file),
    render: renderDetails,
    summary: renderSummary,
  });

  // Atajo a «PDF → IMG» con los PDF de la lista, para los que no tienen imágenes incrustadas
  document.getElementById('exi-inspect').addEventListener('click', ev => {
    if (ev.target.closest('[data-goto="pdf-to-img"]')) goToModule('pdf-tools', 'pdf-to-img', { files: batch.getFiles() });
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    setBlockVisible('exi-inspect-group', files.length > 0);
    inspector.setFiles(files);
  };

  const formatText = f => Object.entries(f).map(([ext, n]) => `${n} ${ext.toUpperCase()}`).join(' y ');

  const batch = setupBatchTool('exi', {
    moduleId: 'extract-images',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: 'Extraer imágenes',
    busyLabel: 'Extrayendo...',
    doneVerb: 'procesado(s)',
    onChange: syncInspector,
    resultLine: r => {
      const extra = [
        r.skippedSmall ? `${r.skippedSmall} pequeña(s) omitida(s)` : '',
        r.unsupported.length ? `${r.unsupported.length} no compatible(s)` : '',
      ].filter(Boolean).join(', ');
      return `${icon('folder', 14)} ${escapeHtml(basename(r.file))} → ${r.count} imagen(es) (${formatText(r.formats)}) en «${escapeHtml(basename(r.out))}»${extra ? ` · ${extra}` : ''}`;
    },
    run: (files, outputDir) => window.api.extractPdfImages({ files, mode, skipSmall, outputDir }),
  });
  syncInspector([]);
}
