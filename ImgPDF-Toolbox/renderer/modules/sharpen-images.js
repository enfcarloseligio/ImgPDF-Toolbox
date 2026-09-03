// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/sharpen-images.js
// Descripción: Módulo «Nitidez y ruido»: enfoca, suaviza o reduce el ruido de imágenes en
//              lote con tres intensidades. Muestra el resultado de la primera imagen con un
//              selector «Después / Antes» para compararla con el original.
// ═════════════════════════════════════════════════════════════════════════════

async function renderSharpenImages() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('sharpen-images', { effect: 'sharpen', level: 'medium', quality: 100 });
  let effect = ['sharpen', 'soften', 'denoise'].includes(cfg.effect) ? cfg.effect : 'sharpen';
  let level  = ['low', 'medium', 'high'].includes(cfg.level) ? cfg.level : 'medium';
  let quality = snapQuality(cfg.quality);
  const save = patch => saveModuleConfig('sharpen-images', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('focus',22)} Nitidez y ruido</div>
    <p class="module-desc">Enfoca imágenes un poco borrosas, suaviza detalles o reduce el grano de fotos con poca luz. Compara con el original antes de guardar.</p>
    ${batchFilesHtml('shp')}

    <div class="option-group wide">
      <label>Efecto</label>
      <div class="option-row" id="shp-effect"></div>
      <p class="option-hint" id="shp-hint"></p>
    </div>

    <div class="option-group">
      <label>Intensidad</label>
      <div class="option-row" id="shp-level"></div>
    </div>

    <div class="option-group">
      <label>Calidad de salida</label>
      <div class="option-row" id="shp-q"></div>
      <p class="option-hint">Solo aplica a JPG, WebP y AVIF. PNG, TIFF y BMP no pierden calidad.</p>
    </div>

    <div class="option-group" data-step="preview">
      <label>Vista previa del resultado</label>
      <div id="shp-preview"></div>
    </div>

    ${batchActionsHtml('shp', 'Aplicar efecto')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const HINTS = {
    sharpen: 'Realza los bordes para que una imagen algo borrosa se vea más definida. Una intensidad alta puede marcar halos y ruido.',
    soften:  'Difumina detalles finos: útil para suavizar texturas o preparar fondos.',
    denoise: 'Reduce el grano de fotos con poca luz o escaneos, conservando los bordes mejor que un desenfoque.',
  };
  const paintHint = () => { document.getElementById('shp-hint').textContent = HINTS[effect]; };

  optButtons(document.getElementById('shp-effect'), [
    { icon: 'focus',   label: 'Enfocar',        value: 'sharpen' },
    { icon: 'droplet', label: 'Suavizar',       value: 'soften'  },
    { icon: 'wand',    label: 'Reducir ruido',  value: 'denoise' },
  ], effect, v => { effect = v; paintHint(); }, v => save({ effect: v }));

  optButtons(document.getElementById('shp-level'), [
    { label: 'Baja',  value: 'low'    },
    { label: 'Media', value: 'medium' },
    { label: 'Alta',  value: 'high'   },
  ], level, v => { level = v; }, v => save({ level: v }));

  profilePicker(document.getElementById('shp-q'), qualityOptions(), quality, v => { quality = v; }, v => save({ quality: v }));
  paintHint();

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('shp', {
    moduleId: 'sharpen-images',
    runLabel: 'Aplicar efecto',
    busyLabel: 'Procesando...',
    doneVerb: 'procesada(s)',
    onChange: () => preview.refresh(),
    run: (files, outputDir) => window.api.sharpenImages({ files, effect, level, quality, outputDir }),
  });

  // ── Vista previa del resultado ───────────────────────────────────────────────
  const preview = createOutputPreview(document.getElementById('shp-preview'), {
    tool: 'sharpen',
    getFile: () => batch.getFiles()[0],
    getParams: () => ({ effect, level, quality }),
    compare: true,
  });
  refreshOnChange(ws, preview);
}
