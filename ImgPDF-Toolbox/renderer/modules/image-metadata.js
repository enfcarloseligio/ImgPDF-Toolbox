// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/image-metadata.js
// Descripción: Módulo «Metadatos y ubicación»: muestra primero si la foto guarda su ubicación
//              GPS en lenguaje sencillo, junto con cámara, fechas y autor, y quita esos datos
//              antes de compartir sin recomprimir JPG ni WebP.
// ═════════════════════════════════════════════════════════════════════════════

async function renderImageMetadata(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('image-metadata', { mode: 'all', quality: 100 });
  let mode = ['all', 'gps'].includes(cfg.mode) ? cfg.mode : 'all';
  let quality = snapQuality(cfg.quality);
  const save = patch => saveModuleConfig('image-metadata', patch);

  const QUALITY_LABELS = { 100: 'Máxima (100 %)', 75: 'Alta (75 %)', 50: 'Media (50 %)', 25: 'Baja (25 %)' };
  const SUFFIX = { all: '-sin-metadatos', gps: '-sin-ubicacion' };

  let firstInfo = null;
  let infoToken = 0;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('map-pin', 22)} Metadatos y ubicación</div>
    <p class="module-desc">Revisa qué datos guardan tus fotos (ubicación GPS, fecha, cámara, autor) y quítalos antes de compartirlas. El archivo original no se modifica.</p>
    ${batchFilesHtml('imeta', 'photo')}

    <div class="option-group wide" data-step="preview" data-step-title="Lo que guarda cada imagen" id="imeta-inspect-group">
      <div id="imeta-inspect"></div>
    </div>

    <div class="option-group wide">
      <label>Qué quitar</label>
      <div class="option-row" id="imeta-mode"></div>
      <p class="option-hint" id="imeta-hint"></p>
      <div class="imd-keep-note">
        ${icon('info', 15)}
        <span>Se conservan la <strong>orientación</strong> (para que la foto no salga girada) y el <strong>perfil de color</strong> (para que los colores no cambien). Los <strong>JPG y WebP</strong> se limpian sin recomprimir ni perder calidad.</span>
      </div>
      <div class="imd-warn" id="imeta-warn" hidden></div>
    </div>

    <div class="option-group wide">
      <details class="imd-more" id="imeta-more">
        <summary class="imd-more-summary">
          <span>Calidad de salida</span>
          <span class="imd-more-value" id="imeta-more-val"></span>
        </summary>
        <div class="imd-more-body">
          <div class="option-row" id="imeta-q"></div>
          <p class="option-hint">Solo aplica a AVIF y JPEG XL (que se vuelven a comprimir) y a fotos HEIC de iPhone (que se guardan como JPG). JPG, WebP, PNG y TIFF no pierden calidad.</p>
        </div>
      </details>
    </div>

    <div class="option-group wide">
      <div class="summary-box imd-summary" id="imeta-summary" hidden></div>
    </div>

    ${batchActionsHtml('imeta', 'Quitar metadatos')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    all: 'Quita EXIF, XMP, IPTC y comentarios: ubicación GPS, fecha, cámara, número de serie, autor y programa.',
    gps: 'Quita solo las coordenadas GPS y deja fecha, cámara y resto. En formatos distintos de JPG, WebP y PNG se quitan los bloques EXIF y XMP completos.',
  };

  const $hint    = document.getElementById('imeta-hint');
  const $warn    = document.getElementById('imeta-warn');
  const $moreVal = document.getElementById('imeta-more-val');
  const $summary = document.getElementById('imeta-summary');
  const $runBtn  = document.getElementById('imeta-run');

  const extOf = file => {
    const ext = (basename(file).split('.').pop() || '').toLowerCase();
    if (ext === 'jpeg') return 'jpg';
    if (ext === 'tif') return 'tiff';
    return ext;
  };
  const baseNameNoExt = file => basename(file).replace(/\.[^.]+$/, '');
  const outExtFor = file => (['heic', 'heif'].includes(extOf(file)) ? 'jpg' : extOf(file));

  function updateMoreSummary() {
    $moreVal.textContent = `${QUALITY_LABELS[quality] || `${quality} %`} · Solo AVIF, JXL y HEIC`;
  }

  function updateSummaryAndButton() {
    const files = batch.getFiles();
    const count = files.length;

    if ($runBtn && !$runBtn.disabled) {
      if (count === 0) {
        $runBtn.textContent = mode === 'gps' ? 'Quitar ubicación' : 'Quitar metadatos';
      } else if (mode === 'gps') {
        $runBtn.textContent = count === 1 ? 'Quitar ubicación de 1 imagen' : `Quitar ubicación de ${count} imágenes`;
      } else {
        $runBtn.textContent = count === 1 ? 'Quitar metadatos de 1 imagen' : `Quitar metadatos de ${count} imágenes`;
      }
    }

    const hasSvg = files.some(f => extOf(f) === 'svg');
    if (hasSvg) {
      $warn.hidden = false;
      $warn.innerHTML = `${icon('alert', 15)}<span>Los archivos SVG no llevan metadatos de cámara ni ubicación GPS y se omitirán al limpiar.</span>`;
    } else {
      $warn.hidden = true;
      $warn.innerHTML = '';
    }

    if (!count) {
      $summary.hidden = true;
      $summary.innerHTML = '';
      return;
    }

    const first = files[0];
    const outExample = `${baseNameNoExt(first)}${SUFFIX[mode]}.${outExtFor(first)}`;
    const metaChip = firstInfo
      ? `<span class="imd-meta">${firstInfo.width} × ${firstInfo.height} px · ${formatBytes(firstInfo.bytes)} · ${escapeHtml(String(firstInfo.format || extOf(first)).toUpperCase())}</span>`
      : '';
    const extra = count > 1 ? ` (+${count - 1} más)` : '';
    const actionText = mode === 'gps' ? 'Solo ubicación GPS' : 'Todos los metadatos';

    $summary.hidden = false;
    $summary.innerHTML = `${icon('map-pin', 15)} <span><strong>${count} ${count === 1 ? 'imagen' : 'imágenes'}</strong> · ${actionText}${metaChip} · Salida: <code>${escapeHtml(outExample)}</code>${extra}.</span>`;
  }

  const paintHint = () => {
    $hint.textContent = HINTS[mode];
    updateSummaryAndButton();
  };

  optButtons(document.getElementById('imeta-mode'), [
    { icon: 'trash',   label: 'Todos los metadatos (recomendado para compartir)', value: 'all' },
    { icon: 'map-pin', label: 'Solo la ubicación GPS',                            value: 'gps' },
  ], mode, v => { mode = v; paintHint(); }, v => save({ mode: v }));

  profilePicker(document.getElementById('imeta-q'), qualityOptions(), quality,
    v => { quality = v; updateMoreSummary(); }, v => save({ quality: v }));

  // ── Revisión de cada imagen ──────────────────────────────────────────────────
  const coords = loc => (Number.isFinite(loc.lat) && Number.isFinite(loc.lon)
    ? `${loc.lat.toFixed(5)}, ${loc.lon.toFixed(5)}${loc.altitude != null ? ` · ${loc.altitude} m de altitud` : ''}`
    : 'Datos de GPS sin coordenadas completas');

  function renderDetails(d) {
    if (!d.hasAny) {
      return `<p class="inspector-clean">${iconLabel('check-circle', 'Esta foto no guarda ubicación, cámara ni autor. Puedes compartirla tranquila.', 14)}</p>`;
    }
    const banner = d.location
      ? `<div class="imd-gps-alert">${icon('alert', 15)}<span><strong>Esta foto dice dónde se tomó.</strong> Coordenadas GPS: ${escapeHtml(coords(d.location))}.</span></div>`
      : `<p class="imd-no-gps">${iconLabel('check-circle', 'No guarda ubicación GPS, pero sí otros datos de cámara o archivo.', 14)}</p>`;

    const rows = [];
    if (d.location) rows.push({ label: 'Ubicación GPS', value: coords(d.location), warn: true });
    d.fields.forEach(f => rows.push({ label: f.label, value: f.value, warn: f.sensitive }));
    if (d.comment)   rows.push({ label: 'Comentario', value: d.comment });
    if (d.otherTags) rows.push({ label: 'Otros datos técnicos', value: `${d.otherTags} etiqueta(s) EXIF (exposición, flash, lente…)` });
    const blocks = [d.hasXmp && 'XMP', d.hasIptc && 'IPTC'].filter(Boolean);
    if (blocks.length) rows.push({ label: 'Otros bloques', value: blocks.join(' y ') + ' (pueden repetir parte de estos datos)' });
    return banner + inspectorTable(rows);
  }

  function renderSummary(list) {
    const withGps = list.filter(x => x.details.ok !== false && x.details.location).length;
    const withAny = list.filter(x => x.details.ok !== false && x.details.hasAny).length;
    return `<div class="summary-box">${withGps
      ? iconLabel('map-pin', `${withGps} de ${list.length} fotos dicen dónde se tomaron (ubicación GPS). ${withAny} tienen metadatos.`, 14)
      : iconLabel('info', `Ninguna de las ${list.length} fotos revisadas guarda ubicación GPS. ${withAny} tienen otros metadatos.`, 14)}</div>`;
  }

  const inspector = createFileInspector(document.getElementById('imeta-inspect'), {
    load: file => window.api.imageMetadata(file),
    render: renderDetails,
    summary: renderSummary,
  });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  async function refreshFirstInfo(files) {
    const my = ++infoToken;
    firstInfo = null;
    updateSummaryAndButton();
    if (!files.length) return;
    try {
      const info = await window.api.getImageInfo(files[0]);
      if (my !== infoToken) return;
      if (info && info.ok) firstInfo = info;
    } catch (_) {}
    if (my === infoToken) updateSummaryAndButton();
  }

  const syncInspector = files => {
    setBlockVisible('imeta-inspect-group', files.length > 0);
    inspector.setFiles(files);
    refreshFirstInfo(files);
  };

  const batch = setupBatchTool('imeta', {
    moduleId: 'image-metadata',
    kind: 'photo',
    runLabel: 'Quitar metadatos',
    busyLabel: 'Limpiando...',
    doneVerb: 'limpiada(s)',
    onChange: syncInspector,
    run: (files, outputDir) => window.api.cleanImageMetadata({ files, mode, quality, outputDir }),
  });

  updateMoreSummary();
  paintHint();
  syncInspector([]);

  if (ctx?.files?.length) batch.addFiles(ctx.files);
}
