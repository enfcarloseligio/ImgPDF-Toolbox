// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/icon-set.js
// Descripción: Módulo «Juego de iconos»: a partir de un logotipo o imagen genera en una
//              carpeta todos los tamaños que piden un sitio web (favicon.ico, PNG, Apple,
//              Android y manifiesto), Windows (.ico con varios tamaños), las tiendas de apps y
//              las fotos de perfil de redes sociales. La vista previa muestra el icono grande,
//              recortado en círculo y a 48, 32 y 16 px.
// ═════════════════════════════════════════════════════════════════════════════

async function renderIconSet() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const SETS = [
    { value: 'web',     label: 'Sitio web',       hint: 'favicon.ico (16, 32 y 48 px), PNG de 16 y 32, icono de Apple (180), Android (192 y 512), manifiesto y las etiquetas para el <head>' },
    { value: 'windows', label: 'Windows',         hint: 'archivo .ico con 7 tamaños, de 16 a 256 px' },
    { value: 'apps',    label: 'Apps móviles',    hint: 'App Store (1024), Google Play (512) e iconos de Android de 48 a 192 px' },
    { value: 'social',  label: 'Redes sociales',  hint: 'foto de perfil de 400 y 800 px' },
  ];
  const cfg = await loadModuleConfig('icon-set', { sets: ['web'], fit: 'contain', background: 'none', padding: 0 });
  let sets = Array.isArray(cfg.sets) ? cfg.sets.filter(s => SETS.some(x => x.value === s)) : ['web'];
  if (!sets.length) sets = ['web'];
  let fit = cfg.fit === 'cover' ? 'cover' : 'contain';
  let background = ['none', '#FFFFFF', '#000000'].includes(cfg.background) ? cfg.background : 'none';
  let padding = [0, 10, 20].includes(Number(cfg.padding)) ? Number(cfg.padding) : 0;
  const save = () => saveModuleConfig('icon-set', { sets, fit, background, padding });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('app-icons',22)} Juego de iconos</div>
    <p class="module-desc">Genera desde un logotipo todos los tamaños de icono que piden un sitio web, Windows, las tiendas de apps y las redes sociales. Funciona mejor con una imagen cuadrada en PNG o SVG de al menos 512 px. Se crea una carpeta por imagen.</p>
    ${batchFilesHtml('ico')}

    <div class="option-group wide">
      <label>Para qué</label>
      <p class="option-hint text-warning" id="ico-sets-hint" hidden>${iconLabel('alert', 'Elige al menos un uso para generar los iconos.', 14)}</p>
      <div id="ico-sets">${SETS.map(s => `
        <label class="check-row"><input type="checkbox" value="${s.value}" ${sets.includes(s.value) ? 'checked' : ''}> <span><strong>${s.label}</strong> — ${escapeAttr(s.hint)}</span></label>`).join('')}
      </div>
    </div>

    <div class="option-group">
      <label>Si la imagen no es cuadrada</label>
      <div class="option-row" id="ico-fit"></div>
    </div>

    <div class="option-group">
      <label>Fondo</label>
      <div class="option-row" id="ico-bg"></div>
    </div>

    <div class="option-group">
      <label>Margen alrededor</label>
      <div class="option-row" id="ico-pad"></div>
      <p class="option-hint">Un margen evita que Android o las redes recorten el logotipo al mostrarlo en círculo.</p>
    </div>

    <div class="option-group wide" data-step="preview">
      <label>Vista previa</label>
      <div id="ico-preview"></div>
    </div>

    ${batchActionsHtml('ico', 'Generar iconos')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  document.querySelectorAll('#ico-sets input').forEach(box => box.addEventListener('change', () => {
    sets = [...document.querySelectorAll('#ico-sets input:checked')].map(b => b.value);
    document.getElementById('ico-sets-hint').hidden = sets.length > 0;
    save(); batch.sync(); preview.refresh();
  }));

  optButtons(document.getElementById('ico-fit'), [
    { icon: 'resize', label: 'Ajustar completa', value: 'contain' },
    { icon: 'crop',   label: 'Recortar al centro', value: 'cover' },
  ], fit, v => { fit = v; }, () => save());

  optButtons(document.getElementById('ico-bg'), [
    { label: 'Transparente', value: 'none' },
    { label: 'Blanco', value: '#FFFFFF', swatch: '#FFFFFF' },
    { label: 'Negro',  value: '#000000', swatch: '#000000' },
  ], background, v => { background = v; }, () => save());

  optButtons(document.getElementById('ico-pad'), [
    { label: 'Sin margen', value: 0 }, { label: '10 %', value: 10 }, { label: '20 %', value: 20 },
  ], padding, v => { padding = v; }, () => save());

  const params = () => (sets.length ? { sets, fit, background, padding } : { error: 'Elige al menos un uso.' });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  const batch = setupBatchTool('ico', {
    moduleId: 'icon-set',
    runLabel: 'Generar iconos',
    busyLabel: 'Generando...',
    doneVerb: 'procesada(s)',
    canRun: () => sets.length > 0,
    onChange: () => preview.refresh(),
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
  refreshOnChange(ws, preview);
}
