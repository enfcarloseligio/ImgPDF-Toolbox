// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/icon-set.js
// Descripción: Módulo «Juego de iconos»: a partir de un logotipo o imagen genera en una
//              carpeta todos los tamaños que piden un sitio web (favicon.ico, PNG, Apple,
//              Android y manifiesto), Windows (.ico con varios tamaños), las tiendas de apps y
//              las fotos de perfil de redes sociales. Incluye avisos si la imagen no es
//              cuadrada o es menor a 1024 px, opciones de ajuste plegadas y resumen previo.
// ═════════════════════════════════════════════════════════════════════════════

async function renderIconSet(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { sets: ['web'], fit: 'contain', background: 'none', padding: 0 };
  const SETS = [
    { value: 'web',     label: 'Sitio web (recomendado)', count: 8, hint: 'favicon.ico (16, 32 y 48 px), PNG de 16 y 32, Apple Touch (180 px), Android/PWA (192 y 512 px), manifiesto y etiquetas <head>' },
    { value: 'windows', label: 'Windows',                 count: 1, hint: 'app-windows.ico con 7 tamaños (16, 24, 32, 48, 64, 128 y 256 px)' },
    { value: 'apps',    label: 'Apps móviles',            count: 7, hint: 'App Store (1024 px sin transparencia), Google Play (512 px) y densidades Android (48 a 192 px)' },
    { value: 'social',  label: 'Redes sociales',          count: 2, hint: 'fotos de perfil cuadradas de 400 y 800 px' },
  ];

  const cfg = await loadModuleConfig('icon-set', DEFAULTS);
  let sets = Array.isArray(cfg.sets) ? cfg.sets.filter(s => SETS.some(x => x.value === s)) : [...DEFAULTS.sets];
  if (!sets.length) sets = [...DEFAULTS.sets];
  let fit = cfg.fit === 'cover' ? 'cover' : 'contain';
  let background = ['none', '#FFFFFF', '#000000'].includes(cfg.background) ? cfg.background : 'none';
  let padding = [0, 10, 20].includes(Number(cfg.padding)) ? Number(cfg.padding) : 0;
  const save = () => saveModuleConfig('icon-set', { sets, fit, background, padding });

  const infoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('app-icons', 22)} Juego de iconos</div>
    <p class="module-desc">Genera desde un logotipo todos los tamaños de icono que piden un sitio web, Windows, las tiendas de apps y las redes sociales. Lo ideal es una imagen cuadrada en PNG o SVG de al menos 1024 × 1024 px. Se crea una carpeta por imagen.</p>
    ${batchFilesHtml('ico')}

    <div class="option-group wide">
      <div class="ico-header-row">
        <label>Para qué destinos</label>
        <button class="btn-ghost btn-sm" id="ico-reset" type="button">${iconLabel('rotate-left', 'Restablecer', 14)}</button>
      </div>
      <p class="option-hint text-warning" id="ico-sets-hint" hidden>${iconLabel('alert', 'Elige al menos un destino para generar los iconos.', 14)}</p>
      <div id="ico-sets">${SETS.map(s => `
        <label class="check-row"><input type="checkbox" value="${s.value}" ${sets.includes(s.value) ? 'checked' : ''}> <span><strong>${s.label}</strong> — ${escapeAttr(s.hint)}</span></label>`).join('')}
      </div>
    </div>

    <div class="option-group wide">
      <details class="ico-more" id="ico-more">
        <summary class="ico-more-summary">
          <span>Ajuste, fondo y margen</span>
          <span class="ico-more-value" id="ico-more-val"></span>
        </summary>
        <div class="ico-more-body">
          <div>
            <label>Si la imagen no es cuadrada</label>
            <div class="option-row" id="ico-fit"></div>
          </div>
          <div>
            <label>Fondo</label>
            <div class="option-row" id="ico-bg"></div>
          </div>
          <div>
            <label>Margen alrededor</label>
            <div class="option-row" id="ico-pad"></div>
            <p class="option-hint">Un margen de 10 % o 20 % evita que Android o las redes recorten el logotipo al mostrarlo en círculo.</p>
          </div>
        </div>
      </details>
      <div class="ico-warn" id="ico-warn" hidden></div>
      <p class="option-hint ico-summary" id="ico-summary" aria-live="polite"></p>
    </div>

    <div class="option-group wide" data-step="preview">
      <label>Vista previa</label>
      <div id="ico-preview"></div>
    </div>

    ${batchActionsHtml('ico', 'Generar iconos')}
  </div>`;
  organizeModule(ws);

  // ── Utilidades de conteo y resumen ───────────────────────────────────────────
  const baseOf = file => basename(file).replace(/\.[^.]+$/, '');
  const isSvg = file => /\.svg$/i.test(file);

  const countForFile = file => {
    const base = SETS.reduce((n, s) => n + (sets.includes(s.value) ? s.count : 0), 0);
    return base + (sets.includes('web') && file && isSvg(file) ? 1 : 0);
  };

  const runLabel = () => {
    const files = batch.getFiles();
    if (!files.length || !sets.length) return 'Generar iconos';
    const total = files.reduce((n, f) => n + countForFile(f), 0);
    return files.length === 1
      ? `Generar ${total} archivo${total === 1 ? '' : 's'} de iconos`
      : `Generar iconos para ${files.length} imágenes (${total} archivos)`;
  };

  function updateMoreSummary() {
    const fitText = fit === 'cover' ? 'Recortar al centro' : 'Ajustar completa';
    const bgText = background === 'none' ? 'Fondo transparente' : background === '#FFFFFF' ? 'Fondo blanco' : 'Fondo negro';
    const padText = padding ? `Margen ${padding} %` : 'Sin margen';
    document.getElementById('ico-more-val').textContent = `${fitText} · ${bgText} · ${padText}`;
  }

  function updateSummary() {
    updateMoreSummary();
    const files = batch.getFiles();
    const runBtn = document.getElementById('run-ico');
    if (runBtn && !state.isProcessing) runBtn.textContent = runLabel();

    const warnEl = document.getElementById('ico-warn');
    const warnings = [];
    if (files.length) {
      const nonSquare = files.filter(f => {
        const info = infoCache.get(f);
        return info && info.width !== info.height;
      });
      const small = files.filter(f => {
        const info = infoCache.get(f);
        return info && !isSvg(f) && Math.min(info.width, info.height) < 1024;
      });
      if (nonSquare.length) {
        const info = infoCache.get(nonSquare[0]);
        warnings.push(`«${escapeHtml(basename(nonSquare[0]))}» no es cuadrada (${info.width} × ${info.height} px): se usará «${fit === 'cover' ? 'Recortar al centro' : 'Ajustar completa'}».`);
      }
      if (small.length) {
        const info = infoCache.get(small[0]);
        warnings.push(`«${escapeHtml(basename(small[0]))}» mide menos de 1024 px (${info.width} × ${info.height} px): los iconos grandes (como 512 o 1024 px) pueden verse borrosos al ampliarse.`);
      }
    }
    if (warnings.length) {
      warnEl.hidden = false;
      warnEl.innerHTML = `${icon('alert', 14)}<span>${warnings.join(' ')}</span>`;
    } else {
      warnEl.hidden = true;
      warnEl.innerHTML = '';
    }

    const sumEl = document.getElementById('ico-summary');
    if (!files.length) {
      sumEl.textContent = 'Agrega una imagen maestra (cuadrada, idealmente 1024 × 1024 px o SVG) para ver la carpeta y cantidad de archivos.';
      return;
    }
    const first = files[0];
    const info = infoCache.get(first);
    const meta = info ? ` (${info.width} × ${info.height} px · ${formatBytes(info.bytes)} · ${(info.format || '').toUpperCase()})` : '';
    const countFirst = countForFile(first);
    const folder = `${baseOf(first)}-iconos/`;
    sumEl.innerHTML = files.length === 1
      ? `Se creará la carpeta <code>${escapeHtml(folder)}</code> con <strong>${countFirst} archivo${countFirst === 1 ? '' : 's'}</strong>${escapeHtml(meta)}.`
      : `Se crearán <strong>${files.length} carpetas</strong> (ejemplo: <code>${escapeHtml(folder)}</code>, ${countFirst} archivos)${escapeHtml(meta)}.`;
  }

  async function loadInfos(files) {
    const missing = files.filter(f => !infoCache.has(f));
    if (!missing.length) { updateSummary(); return; }
    await Promise.all(missing.map(async f => {
      try {
        const res = await window.api.getImageInfo(f);
        if (res && res.ok) infoCache.set(f, res);
      } catch (_) {}
    }));
    updateSummary();
  }

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paintControls = () => {
    document.querySelectorAll('#ico-sets input').forEach(box => {
      box.checked = sets.includes(box.value);
    });
    document.getElementById('ico-sets-hint').hidden = sets.length > 0;

    optButtons(document.getElementById('ico-fit'), [
      { icon: 'resize', label: 'Ajustar completa (recomendado)', value: 'contain' },
      { icon: 'crop',   label: 'Recortar al centro', value: 'cover' },
    ], fit, v => { fit = v; updateSummary(); }, () => save());

    optButtons(document.getElementById('ico-bg'), [
      { label: 'Transparente (recomendado)', value: 'none' },
      { label: 'Blanco', value: '#FFFFFF', swatch: '#FFFFFF' },
      { label: 'Negro',  value: '#000000', swatch: '#000000' },
    ], background, v => { background = v; updateSummary(); }, () => save());

    optButtons(document.getElementById('ico-pad'), [
      { label: 'Sin margen', value: 0 }, { label: '10 %', value: 10 }, { label: '20 %', value: 20 },
    ], padding, v => { padding = v; updateSummary(); }, () => save());

    updateSummary();
  };

  document.querySelectorAll('#ico-sets input').forEach(box => box.addEventListener('change', () => {
    sets = [...document.querySelectorAll('#ico-sets input:checked')].map(b => b.value);
    document.getElementById('ico-sets-hint').hidden = sets.length > 0;
    save();
    updateSummary();
    batch.sync();
    preview.refresh();
  }));

  document.getElementById('ico-reset').addEventListener('click', () => {
    sets = [...DEFAULTS.sets];
    fit = DEFAULTS.fit;
    background = DEFAULTS.background;
    padding = DEFAULTS.padding;
    save();
    paintControls();
    batch.sync();
    preview.refresh();
  });

  const params = () => (sets.length ? { sets, fit, background, padding } : { error: 'Elige al menos un destino.' });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('ico', {
    moduleId: 'icon-set',
    runLabel,
    busyLabel: 'Generando...',
    doneVerb: 'procesada(s)',
    canRun: () => sets.length > 0,
    onChange: files => { loadInfos(files); preview.refresh(); },
    resultLine: r => `${icon('folder', 14)} ${escapeHtml(basename(r.file))} → ${r.count} archivo(s) en «${escapeHtml(basename(r.out))}»`,
    run: (files, outputDir) => window.api.makeIcons({ files, sets, fit, background, padding, outputDir }),
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview(document.getElementById('ico-preview'), {
    tool: 'icons',
    request: opts => window.api.utilityPreview(opts),
    getFiles: () => batch.getFiles().slice(0, 1),
    getParams: params,
    describe: res => `Grande, en círculo (como en redes) y a 48, 32 y 16 px, su tamaño real. Se generarán ${res.info.files} archivo(s) por imagen.`,
  });

  paintControls();
  refreshOnChange(ws, preview);
  if (ctx.files?.length) batch.addFiles(ctx.files);
}
