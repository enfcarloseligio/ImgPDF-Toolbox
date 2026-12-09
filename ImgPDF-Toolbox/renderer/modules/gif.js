// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/gif.js
// Descripción: Módulo «GIF animado»: convierte una lista ordenada de imágenes en una
//              animación GIF o WebP, con duración por uso, repetición, tamaño y fondo.
//              Lista reordenable con ratón y teclado, aviso de peso alto, vista previa
//              pausable y resumen con el nombre real de salida.
// ═════════════════════════════════════════════════════════════════════════════

async function renderGif(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const DEFAULTS = { delay: 50, loop: 'always', size: 480, background: '#FFFFFF', format: 'gif' };
  const cfg = await loadModuleConfig('gif', DEFAULTS);
  let delay      = [20, 50, 100, 200].includes(cfg.delay) ? cfg.delay : 50;
  let loop       = cfg.loop === 'once' ? 'once' : 'always';
  let size       = [320, 480, 800, 0].includes(cfg.size) ? cfg.size : 480;
  let background = typeof cfg.background === 'string' ? cfg.background : '#FFFFFF';
  let format     = cfg.format === 'webp' ? 'webp' : 'gif';
  let files      = [];
  let lastInfo   = null;
  let paused     = false;
  const save = patch => saveModuleConfig('gif', patch);

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('film', 22)} GIF animado</div>
    <p class="module-desc">Convierte varias imágenes en una animación, en el orden de la lista (reordénalas arrastrando, con las flechas o con Ctrl+←/→). El lienzo toma la forma de la primera imagen.</p>
    ${batchFilesHtml('gif')}

    <div class="option-group wide">
      <div class="gif-header-row">
        <label>Duración de cada imagen</label>
        <button type="button" class="btn-ghost btn-sm" id="gif-reset">${icon('rotate', 14)} Restablecer</button>
      </div>
      <div class="option-row" id="gif-delay"></div>
    </div>

    <div class="option-group wide">
      <label>Formato</label>
      <div class="option-row" id="gif-format"></div>
      <p class="option-hint">GIF abre en cualquier correo, chat o red (usa hasta 256 colores); WebP animado conserva fotos a color real y pesa 30–60 % menos.</p>
    </div>

    <div class="option-group wide">
      <label>Tamaño (lado mayor)</label>
      <div class="option-row" id="gif-size"></div>
      <div class="gif-warn" id="gif-heavy-warn" role="status" hidden>
        ${icon('alert', 16)}
        <span id="gif-heavy-text"></span>
      </div>
    </div>

    <div class="option-group wide">
      <details class="gif-more" id="gif-more">
        <summary class="gif-more-summary">
          <span>Repetición y fondo</span>
          <span class="gif-more-value" id="gif-more-value"></span>
        </summary>
        <div class="gif-more-body">
          <div>
            <label>Repetición</label>
            <div class="option-row" id="gif-loop"></div>
          </div>
          <div>
            <label>Fondo</label>
            <div class="option-row" id="gif-bg"></div>
            <p class="option-hint">Rellena el espacio que queda cuando una imagen no tiene la misma forma que la primera.</p>
          </div>
        </div>
      </details>
    </div>

    <div class="option-group wide">
      <p class="option-hint gif-summary" id="gif-summary" aria-live="polite"></p>
    </div>

    <div class="option-group" data-step="preview">
      <div class="gif-preview-head">
        <label>Vista previa del resultado</label>
        <button type="button" class="btn-secondary btn-sm" id="gif-pause" aria-pressed="false" disabled>Pausar vista previa</button>
      </div>
      <div id="gif-preview"></div>
    </div>

    ${batchActionsHtml('gif', 'Crear animación')}
  </div>`;
  organizeModule(ws);

  const $ = id => document.getElementById(id);

  // ── Ayudantes de texto y estado ──────────────────────────────────────────────
  const BG_NAMES = { '#FFFFFF': 'Blanco', '#000000': 'Negro', none: 'Transparente' };

  const currentRunLabel = () => {
    const fmtName = format === 'webp' ? 'WebP animado' : 'GIF';
    if (files.length < 2) return `Crear ${fmtName}`;
    return `Crear ${fmtName} con ${files.length} imágenes`;
  };

  const paintMoreSummary = () => {
    const loopText = loop === 'once' ? 'Una vez' : 'Repetir siempre';
    const bgText = BG_NAMES[background] || background;
    $('gif-more-value').textContent = `${loopText} · Fondo ${bgText.toLowerCase()}`;
  };

  const paintHeavyWarn = () => {
    const warn = $('gif-heavy-warn');
    const text = $('gif-heavy-text');
    const isHeavyGif = format === 'gif' && (size === 0 || size >= 800 || files.length >= 15);
    const isHeavyWebp = format === 'webp' && size === 0 && files.length >= 15;
    if (files.length >= 2 && isHeavyGif) {
      text.textContent = 'Este GIF puede pesar varios megabytes (tamaño grande o muchos cuadros). Para reducir el peso, baja el tamaño a 480 px o cambia a WebP animado.';
      warn.hidden = false;
    } else if (files.length >= 2 && isHeavyWebp) {
      text.textContent = 'Con tamaño original y muchos cuadros la animación puede pesar bastante. Considera reducir a 800 px o 480 px.';
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }
  };

  const paintSummary = () => {
    const el = $('gif-summary');
    if (files.length < 2) {
      el.textContent = 'Agrega al menos 2 imágenes para crear la animación.';
      return;
    }
    const base = basename(files[0]).replace(/\.[^.]+$/, '');
    const outName = `${base}-animado.${format}`;
    const seconds = ((files.length * delay) / 100).toLocaleString('es-MX');
    const dims = lastInfo ? ` · ${lastInfo.realWidth} × ${lastInfo.realHeight} px` : '';
    el.innerHTML = `${files.length} cuadros · ${seconds} s por vuelta${dims} · Salida: <code>${escapeHtml(outName)}</code>`;
  };

  // ── Pausa de la vista previa animada ─────────────────────────────────────────
  function setPaused(next) {
    const stage = $('gif-preview')?.querySelector('[data-cpv="stage"]');
    const img   = $('gif-preview')?.querySelector('[data-cpv="img"]');
    const btn   = $('gif-pause');
    if (!stage || !img || !btn) return;
    const oldCanvas = stage.querySelector('.gif-freeze-canvas');
    if (oldCanvas) oldCanvas.remove();

    if (next && !img.hidden && img.naturalWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.className = 'apv-img gif-freeze-canvas';
      canvas.width  = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      img.hidden = true;
      stage.insertBefore(canvas, img);
      paused = true;
    } else {
      if (paused && img.src) img.hidden = false;
      paused = false;
    }
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = paused ? 'Reanudar vista previa' : 'Pausar vista previa';
  }

  $('gif-pause').addEventListener('click', () => setPaused(!paused));

  // ── Controles de configuración ───────────────────────────────────────────────
  function paintControls() {
    optButtons($('gif-delay'), [
      { label: 'Rápida · Meme (0.2 s)',                  value: 20 },
      { label: 'Normal · Presentación (0.5 s, recomendado)', value: 50 },
      { label: 'Pausada · Tutorial (1 s)',               value: 100 },
      { label: 'Lenta · Lectura (2 s)',                  value: 200 },
    ], delay, v => { delay = v; onOptionChanged(); }, v => save({ delay: v }));

    optButtons($('gif-format'), [
      { label: 'GIF (compatible con todo, recomendado)', value: 'gif' },
      { label: 'WebP animado (mejor calidad y menor peso)', value: 'webp' },
    ], format, v => { format = v; onOptionChanged(); }, v => save({ format: v }));

    optButtons($('gif-size'), [
      { label: '320 px',               value: 320 },
      { label: '480 px (recomendado)', value: 480 },
      { label: '800 px',               value: 800 },
      { label: 'Original',             value: 0 },
    ], size, v => { size = v; onOptionChanged(); }, v => save({ size: v }));

    optButtons($('gif-loop'), [
      { label: 'Siempre (recomendado)', value: 'always' },
      { label: 'Una vez',               value: 'once' },
    ], loop, v => { loop = v; onOptionChanged(); }, v => save({ loop: v }));

    optButtons($('gif-bg'), [
      { label: 'Blanco (recomendado)', value: '#FFFFFF' },
      { label: 'Negro',                value: '#000000' },
      { label: 'Transparente',         value: 'none' },
    ], background, v => { background = v; onOptionChanged(); }, v => save({ background: v }));

    paintMoreSummary();
    paintHeavyWarn();
    paintSummary();
  }

  function onOptionChanged() {
    setPaused(false);
    lastInfo = null;
    paintMoreSummary();
    paintHeavyWarn();
    paintSummary();
    sync();
  }

  $('gif-reset').addEventListener('click', () => {
    delay      = DEFAULTS.delay;
    loop       = DEFAULTS.loop;
    size       = DEFAULTS.size;
    background = DEFAULTS.background;
    format     = DEFAULTS.format;
    save({ ...DEFAULTS });
    setPaused(false);
    lastInfo = null;
    paintControls();
    sync();
    preview.refresh();
  });

  // ── Lista ordenable de archivos (ratón y teclado) ────────────────────────────
  function sync() {
    const canConfig = files.length >= 2;
    const runBtn = $('run-gif');
    runBtn.disabled = !(canConfig && state.outputDir && !state.isProcessing);
    if (!state.isProcessing) runBtn.textContent = currentRunLabel();
    $('clear-gif').style.display = files.length ? 'inline-block' : 'none';
    $('gif-badge').textContent   = fileCountText(files.length, 'imageAny');
    $('gif-pause').disabled      = !canConfig;
    const hintEl = $('gif-hint');
    if (hintEl) {
      if (state.isProcessing) hintEl.textContent = '';
      else if (files.length < 2) hintEl.textContent = 'Agrega al menos 2 imágenes para continuar.';
      else if (!state.outputDir) hintEl.textContent = 'Selecciona una carpeta de salida para continuar.';
      else hintEl.textContent = '';
    }
    paintHeavyWarn();
    paintSummary();
  }

  function drawList(focusIndex = -1) {
    renderOrderedFileList('gif-list', files, updated => {
      files = updated;
      setPaused(false);
      lastInfo = null;
      drawList();
      sync();
      preview.refresh();
    });
    const list = $('gif-list');
    list.querySelectorAll('.igal-card').forEach((card, i) => {
      card.tabIndex = 0;
      card.setAttribute('aria-label', `Imagen ${i + 1} de ${files.length}: ${basename(files[i])}. Usa Ctrl+Flecha izquierda o derecha para reordenar.`);
      card.addEventListener('keydown', e => {
        if (!e.ctrlKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        const delta = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
        const to = i + delta;
        if (to < 0 || to >= files.length) return;
        e.preventDefault();
        e.stopPropagation();
        const [item] = files.splice(i, 1);
        files.splice(to, 0, item);
        setPaused(false);
        lastInfo = null;
        drawList(to);
        sync();
        preview.refresh();
      });
    });
    if (focusIndex >= 0) {
      const target = list.querySelectorAll('.igal-card')[focusIndex];
      if (target) target.focus();
    }
  }

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'gif-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    setPaused(false);
    lastInfo = null;
    drawList();
    sync();
    preview.refresh();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  $('pick-gif').addEventListener('click', async () => addFiles(await pickFiles('imageAny')));
  $('clear-gif').addEventListener('click', () => {
    files = [];
    setPaused(false);
    lastInfo = null;
    drawList();
    $('gif-result').innerHTML = '';
    sync();
    preview.refresh();
  });
  $('gif-pick').addEventListener('click', () => pickOutputDir('gif-path').then(sync));
  bindDragDrop('zone-gif', FILE_KINDS.imageAny.extensions, addFiles);

  $('cancel-gif').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando operación...');
  });

  const params = () => ({ delay, loop, size, background, format });

  $('run-gif').addEventListener('click', async () => {
    const btn = $('run-gif'), cancel = $('cancel-gif');
    setProcessing(true);
    btn.disabled = true;
    btn.textContent = 'Creando...';
    cancel.style.display = 'inline-block';
    $('gif-result').innerHTML = '';

    const res = await runWithProgress('animation', 'gif-progress', () =>
      window.api.makeAnimation({ files, ...params(), outputDir: state.outputDir }));
    window.api.playBeep();

    $('gif-result').innerHTML = batchResultsHtml(res, 'creada(s)', 'animación(es)');
    const ok = res.filter(r => r.ok && !r.skipped).length, err = res.filter(r => !r.ok).length;
    if (ok)  notify.success(`${ok} animación(es) creada(s).`);
    if (err) notify.error(`${err} archivo(s) fallaron.`);

    setProcessing(false);
    cancel.style.display = 'none';
    sync();
  });

  // ── Vista previa ─────────────────────────────────────────────────────────────
  const preview = createComposePreview($('gif-preview'), {
    tool: 'animation',
    minFiles: 2,
    getFiles: () => files,
    getParams: params,
    describe: res => {
      setPaused(false);
      lastInfo = res.info;
      paintSummary();
      return `${res.info.frames} cuadros, ${res.info.seconds.toLocaleString('es-MX')} s por vuelta. La animación final medirá ${res.info.realWidth} × ${res.info.realHeight} px (la vista previa está reducida).`;
    },
  });
  refreshOnChange(ws, preview);

  paintControls();
  sync();
  if (ctx.files?.length) await addFiles(ctx.files);
}
