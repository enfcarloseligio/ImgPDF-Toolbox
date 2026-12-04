// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/image-metadata.js
// Descripción: Módulo «Metadatos y ubicación»: muestra lo que guarda cada imagen (ubicación
//              GPS, fecha de toma, cámara, número de serie, autor…) y la guarda sin esos datos,
//              quitándolos todos o solo la ubicación. Los JPG no se recomprimen.
// ═════════════════════════════════════════════════════════════════════════════

async function renderImageMetadata() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('image-metadata', { mode: 'all', quality: 100 });
  let mode = ['all', 'gps'].includes(cfg.mode) ? cfg.mode : 'all';
  let quality = snapQuality(cfg.quality);
  const save = patch => saveModuleConfig('image-metadata', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('map-pin',22)} Metadatos y ubicación</div>
    <p class="module-desc">Revisa qué datos guardan tus fotos (dónde se tomaron, cuándo, con qué cámara) y quítalos antes de compartirlas. El archivo original no se modifica.</p>
    ${batchFilesHtml('imeta', 'photo')}

    <div class="option-group wide" data-step="preview" data-step-title="Lo que guarda cada imagen" id="imeta-inspect-group">
      <div id="imeta-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Qué quitar</label>
      <div class="option-row" id="imeta-mode"></div>
      <p class="option-hint" id="imeta-hint"></p>
    </div>

    <div class="option-group">
      <label>Calidad de salida</label>
      <div class="option-row" id="imeta-q"></div>
      <p class="option-hint">Los JPG y WebP nunca se recomprimen: se quitan los datos sin tocar la imagen. Solo aplica a AVIF y JPEG XL, que se vuelven a comprimir, y a las fotos HEIC, que se guardan como JPG. PNG y TIFF no pierden calidad.</p>
    </div>

    ${batchActionsHtml('imeta', 'Quitar metadatos')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    all: 'Quita EXIF, XMP, IPTC y comentarios: ubicación, fecha, cámara, número de serie, autor y programa. Se conservan el perfil de color y la orientación.',
    gps: 'Quita solo las coordenadas y deja la fecha, la cámara y el resto. En formatos distintos de JPG, WebP y PNG se quitan los bloques EXIF y XMP completos, porque en ellos no se puede separar la ubicación.',
  };
  const paintHint = () => { document.getElementById('imeta-hint').textContent = HINTS[mode]; };

  optButtons(document.getElementById('imeta-mode'), [
    { icon: 'trash',   label: 'Todos los metadatos', value: 'all' },
    { icon: 'map-pin', label: 'Solo la ubicación',   value: 'gps' },
  ], mode, v => { mode = v; paintHint(); }, v => save({ mode: v }));

  profilePicker(document.getElementById('imeta-q'), qualityOptions(), quality, v => { quality = v; }, v => save({ quality: v }));
  paintHint();

  // ── Revisión de cada imagen ──────────────────────────────────────────────────
  const coords = loc => (Number.isFinite(loc.lat) && Number.isFinite(loc.lon)
    ? `${loc.lat.toFixed(5)}, ${loc.lon.toFixed(5)}${loc.altitude != null ? ` · ${loc.altitude} m de altitud` : ''}`
    : 'Datos de GPS sin coordenadas completas');

  function renderDetails(d) {
    if (!d.hasAny) {
      return `<p class="inspector-clean">${iconLabel('check-circle', 'Esta imagen no guarda ubicación, cámara ni autor.', 14)}</p>`;
    }
    const rows = [];
    if (d.location) rows.push({ label: 'Ubicación', value: coords(d.location), warn: true });
    d.fields.forEach(f => rows.push({ label: f.label, value: f.value, warn: f.sensitive }));
    if (d.comment)   rows.push({ label: 'Comentario', value: d.comment });
    if (d.otherTags) rows.push({ label: 'Otros datos técnicos', value: `${d.otherTags} etiqueta(s) EXIF (exposición, flash, lente…)` });
    const blocks = [d.hasXmp && 'XMP', d.hasIptc && 'IPTC'].filter(Boolean);
    if (blocks.length) rows.push({ label: 'Otros bloques', value: blocks.join(' y ') + ' (pueden repetir parte de estos datos)' });
    return inspectorTable(rows);
  }

  function renderSummary(list) {
    const withGps = list.filter(x => x.details.ok !== false && x.details.location).length;
    const withAny = list.filter(x => x.details.ok !== false && x.details.hasAny).length;
    return `<div class="summary-box">${withGps
      ? iconLabel('map-pin', `${withGps} de ${list.length} imagen(es) revisadas guardan su ubicación GPS. ${withAny} tienen metadatos.`, 14)
      : iconLabel('info', `Ninguna de las ${list.length} imagen(es) revisadas guarda ubicación. ${withAny} tienen otros metadatos.`, 14)}</div>`;
  }

  const inspector = createFileInspector(document.getElementById('imeta-inspect'), {
    load: file => window.api.imageMetadata(file),
    render: renderDetails,
    summary: renderSummary,
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const syncInspector = files => {
    document.getElementById('imeta-inspect-group').style.display = files.length ? '' : 'none';
    inspector.setFiles(files);
  };

  setupBatchTool('imeta', {
    moduleId: 'image-metadata',
    kind: 'photo',
    runLabel: 'Quitar metadatos',
    busyLabel: 'Limpiando...',
    doneVerb: 'limpiada(s)',
    onChange: syncInspector,
    run: (files, outputDir) => window.api.cleanImageMetadata({ files, mode, quality, outputDir }),
  });
  syncInspector([]);
}
