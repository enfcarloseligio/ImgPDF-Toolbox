// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/extract-text.js
// Descripción: Módulo «Extraer texto»: guarda el texto de un PDF que ya tiene capa de texto
//              (documentos digitales o escaneos pasados por OCR) como .txt, Markdown (.md) o
//              HTML, en un archivo por PDF (con las páginas rotuladas) o uno por página. En
//              Markdown y HTML se reconstruyen títulos, párrafos e incisos y se quitan los
//              encabezados y pies repetidos. Si un PDF no tiene texto (un escaneo sin OCR), lo
//              avisa y sugiere la herramienta OCR.
// ═════════════════════════════════════════════════════════════════════════════

// Formatos de salida y lo que explica cada uno
const EXTRACT_TEXT_FORMATS = [
  { icon: 'text-file', label: 'Texto (.txt)', value: 'txt',
    hint: 'El texto tal como está en el PDF. Se abre con el Bloc de notas, Word o cualquier editor.' },
  { icon: 'file',      label: 'Markdown (.md)', value: 'md',
    hint: 'Con títulos, párrafos e incisos reconstruidos y sin los encabezados y pies que se repiten en cada página. Ideal para documentación y para que una IA lea leyes, normas o reportes. Es una aproximación: revisa los títulos.' },
  { icon: 'globe',     label: 'Página web (.html)', value: 'html',
    hint: 'La misma estructura que Markdown, como página que se abre en el navegador.' },
];

async function renderExtractText() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('extract-text', { mode: 'single', pageHeaders: true, format: 'txt' });
  let mode = ['single', 'pages'].includes(cfg.mode) ? cfg.mode : 'single';
  let format = EXTRACT_TEXT_FORMATS.some(f => f.value === cfg.format) ? cfg.format : 'txt';
  let pageHeaders = cfg.pageHeaders !== false;
  const save = () => saveModuleConfig('extract-text', { mode, pageHeaders, format });

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('text-file',22)} Extraer texto</div>
    <p class="module-desc">Guarda el texto de un PDF como texto plano, Markdown o página web. Funciona con PDF digitales y con escaneos que ya pasaron por OCR; el archivo original no se modifica.</p>
    ${batchFilesHtml('ext', 'pdf')}

    <div class="option-group wide">
      <label>Formato</label>
      <div class="option-row" id="ext-format"></div>
      <p class="option-hint" id="ext-format-hint"></p>
    </div>

    <div class="option-group wide">
      <label>Archivos</label>
      <div class="option-row" id="ext-mode"></div>
      <label class="check-row" id="ext-headers-row"><input type="checkbox" id="ext-headers" ${pageHeaders ? 'checked' : ''}> <span id="ext-headers-text"></span></label>
      <p class="option-hint">Si un PDF es un escaneo sin texto, el archivo saldrá casi vacío: pásalo antes por la herramienta OCR.</p>
    </div>

    ${batchActionsHtml('ext', 'Extraer texto')}
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const paint = () => {
    document.getElementById('ext-format-hint').textContent = EXTRACT_TEXT_FORMATS.find(f => f.value === format).hint;
    document.getElementById('ext-headers-row').style.display = mode === 'single' ? '' : 'none';
    document.getElementById('ext-headers-text').textContent = format === 'txt'
      ? 'Rotular cada página («===== Página 3 =====»)'
      : 'Marcar dónde empieza cada página';
  };
  optButtons(document.getElementById('ext-format'), EXTRACT_TEXT_FORMATS, format, v => { format = v; paint(); }, () => save());
  optButtons(document.getElementById('ext-mode'), [
    { icon: 'file',   label: 'Un archivo por PDF',    value: 'single' },
    { icon: 'folder', label: 'Un archivo por página', value: 'pages' },
  ], mode, v => { mode = v; paint(); }, () => save());
  paint();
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
    run: (files, outputDir) => window.api.extractPdfText({ files, mode, pageHeaders, format, outputDir }),
  });
}
