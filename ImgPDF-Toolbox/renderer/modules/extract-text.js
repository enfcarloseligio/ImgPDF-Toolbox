// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/extract-text.js
// Descripción: Módulo «Extraer texto»: guarda el texto de un PDF que ya tiene capa de texto
//              (documentos digitales o escaneos pasados por OCR) en un archivo .txt, con las
//              páginas rotuladas, o en un archivo por página. Si un PDF no tiene texto (un
//              escaneo sin OCR), lo avisa y sugiere la herramienta OCR.
// ═════════════════════════════════════════════════════════════════════════════

async function renderExtractText() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('extract-text', { mode: 'single', pageHeaders: true });
  let mode = ['single', 'pages'].includes(cfg.mode) ? cfg.mode : 'single';
  let pageHeaders = cfg.pageHeaders !== false;
  const save = () => saveModuleConfig('extract-text', { mode, pageHeaders });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('text-file',22)} Extraer texto</div>
    <p class="module-desc">Guarda el texto de un PDF en un archivo .txt que puedes abrir con el Bloc de notas, Word o cualquier editor. Funciona con PDF digitales y con escaneos que ya pasaron por OCR; el archivo original no se modifica.</p>
    ${batchFilesHtml('ext', 'pdf')}

    <div class="option-group wide">
      <label>Archivos de texto</label>
      <div class="option-row" id="ext-mode"></div>
      <label class="check-row" id="ext-headers-row"><input type="checkbox" id="ext-headers" ${pageHeaders ? 'checked' : ''}> Rotular cada página («===== Página 3 =====»)</label>
      <p class="option-hint">Si un PDF es un escaneo sin texto, el archivo saldrá casi vacío: pásalo antes por la herramienta OCR.</p>
    </div>

    ${batchActionsHtml('ext', 'Extraer texto')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paintHeaders = () => { document.getElementById('ext-headers-row').style.display = mode === 'single' ? '' : 'none'; };
  optButtons(document.getElementById('ext-mode'), [
    { icon: 'file',   label: 'Un archivo por PDF',    value: 'single' },
    { icon: 'folder', label: 'Un archivo por página', value: 'pages' },
  ], mode, v => { mode = v; paintHeaders(); }, () => save());
  paintHeaders();
  document.getElementById('ext-headers').addEventListener('change', e => { pageHeaders = e.target.checked; save(); });

  // ── Lista de archivos, ejecución y resultados ────────────────────────────────
  setupBatchTool('ext', {
    moduleId: 'extract-text',
    kind: 'pdf',
    noun: 'PDF(s)',
    runLabel: 'Extraer texto',
    busyLabel: 'Extrayendo...',
    doneVerb: 'procesado(s)',
    resultLine: r => {
      const what = `${r.pages} página(s), ${r.chars.toLocaleString('es-MX')} caracteres`;
      const warn = r.empty ? ` · ${iconLabel('alert', 'casi sin texto: parece un escaneo, usa OCR', 14)}` : '';
      return `${icon(mode === 'pages' ? 'folder' : 'file', 14)} ${basename(r.file)} → ${basename(r.out)} (${what})${warn}`;
    },
    run: (files, outputDir) => window.api.extractPdfText({ files, mode, pageHeaders, outputDir }),
  });
}
