// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/app.js
// Descripción: Orquestador del renderer: pantalla de carga con detección de herramientas,
//              instalación de dependencias, arranque de la aplicación y enrutador de módulos
//              (moduleMap). Se carga al final de index.html.
// ═════════════════════════════════════════════════════════════════════════════

// ── Arranque del renderer ───────────────────────────────────────────────────

window.addEventListener('DOMContentLoaded', async () => {
  bindExternalLinks();
  initLayoutMode();
  showAppVersion().catch(() => {});
  await runSplash();
});

// ── Protecciones globales ────────────────────────────────────────────────────

// Un archivo soltado fuera de una zona de carga no debe abrirse en la ventana. Las zonas
// procesan el arrastre antes (no detienen la propagación) y aquí solo se evita la acción por
// omisión del navegador.
document.addEventListener('dragover', e => {
  e.preventDefault();
  if (!e.target.closest?.('[data-drop-zone]')) e.dataTransfer.dropEffect = 'none';
});
document.addEventListener('drop', e => e.preventDefault());

// Un error no previsto se informa y no deja la navegación bloqueada en modo «procesando».
window.addEventListener('unhandledrejection', e => {
  if (state.isProcessing) setProcessing(false);
  notify.error(`Ocurrió un error inesperado: ${escapeHtml(errorText(e.reason))}`);
});

// ── Versión de la aplicación ─────────────────────────────────────────────────

// Escribe la versión en cada elemento marcado con data-app-version (splash, cabecera y pie);
// data-prefix antepone un texto («ImgPDF Toolbox 3.4.0»).
async function showAppVersion() {
  const version = await window.api.appVersion();
  document.querySelectorAll('[data-app-version]').forEach(el => {
    el.textContent = el.dataset.prefix ? `${el.dataset.prefix}${version}` : `v${version}`;
  });
}

// ── SPLASH ────────────────────────────────────────────────────────────────────

async function runSplash() {
  const loaderFill = document.getElementById('loader-fill');
  const loaderMsg  = document.getElementById('loader-msg');

  loaderFill.style.width = '60%';
  loaderMsg.textContent  = 'Buscando ImageMagick y Ghostscript...';

  const tools = await window.api.checkTools();
  setTools(tools);

  loaderFill.style.width = '100%';
  loaderMsg.textContent  = 'Verificación lista.';

  document.getElementById('splash-loader').style.display = 'none';
  updateScanStep('scan-im', tools.imageMagick, tools.imVersion);
  updateScanStep('scan-gs', tools.ghostscript, tools.gsVersion);

  const resultPanel = document.getElementById('splash-result');
  resultPanel.style.cssText = 'display:flex; flex-direction:column; gap:1rem';

  const allOk = tools.imageMagick && tools.ghostscript;
  if (!allOk) buildInstallPanel(tools);

  const enterBtn = document.getElementById('btn-enter');
  enterBtn.addEventListener('click', enterApp);
  if (allOk) enterBtn.focus();

  if (!allOk) {
    const skipBtn = document.getElementById('btn-skip');
    skipBtn.style.display = 'block';
    skipBtn.addEventListener('click', enterApp);
  }
}

function updateScanStep(id, ok, version) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('ok', 'warn');
  el.classList.add(ok ? 'ok' : 'warn');
  el.querySelector('.scan-icon').innerHTML = icon(ok ? 'check-circle' : 'alert', 22);
  el.querySelector('.scan-icon').classList.remove('spinning');
  el.querySelector('.scan-status').textContent = ok ? `v${version} — Listo` : 'No encontrado';
}

function buildInstallPanel(tools) {
  const panel   = document.getElementById('install-panel');
  const actions = document.getElementById('install-actions');
  panel.style.cssText = 'display:flex; flex-direction:column; gap:0.75rem';
  actions.innerHTML   = '';

  const addRow = (tool, label, note, btnId, scanId) => {
    const row = document.createElement('div');
    row.className = 'install-row';
    row.innerHTML = `
      <div>
        <div class="install-tool-name">${label}</div>
        <div class="install-tool-note">${note}</div>
      </div>
      <button class="btn-accent btn-sm" id="${btnId}">Instalar</button>`;
    actions.appendChild(row);
    row.querySelector(`#${btnId}`).addEventListener('click', () =>
      installToolAction(tool, btnId, scanId));
  };

  if (!tools.imageMagick) addRow('imagemagick','ImageMagick','Se abrirá el asistente de instalación','install-im','scan-im');
  if (!tools.ghostscript) {
    addRow('ghostscript','Ghostscript','Puede requerir instalación manual','install-gs','scan-gs');
    document.getElementById('btn-gs-manual').addEventListener('click', () =>
      window.api.openUrl('https://www.ghostscript.com/releases/gsdnld.html'));
  }
}

async function installToolAction(tool, btnId, scanId) {
  const btn = document.getElementById(btnId);
  btn.textContent = 'Instalando...'; btn.disabled = true;
  const res = await window.api.installTool(tool);
  const toolName = tool === 'imagemagick' ? 'ImageMagick' : 'Ghostscript';
  if (res.ok) {
    // Vuelve a consultar las herramientas para que la cabecera y «Actualizar» reflejen la instalación
    const tools = await window.api.checkTools();
    setTools(tools);
    const version = tool === 'imagemagick' ? tools.imVersion : tools.gsVersion;
    updateScanStep(scanId, true, version || 'instalado');
    btn.innerHTML = iconLabel('check', 'Listo', 14);
    notify.success(`${toolName} instalado correctamente.`);
  } else {
    btn.textContent = 'Error'; btn.disabled = false;
    notify.error(`Fallo al instalar ${toolName}.`);
    // El asistente terminó pero no se detectó la herramienta: suele resolverse reiniciando
    if (res.cancelled) {
      document.getElementById('install-restart').style.cssText = 'display:flex;flex-direction:column;gap:0.5rem';
      document.getElementById('btn-restart').onclick = () => window.api.restartApp();
    }
    if (tool === 'ghostscript') {
      document.getElementById('install-manual').style.cssText = 'display:flex;flex-direction:column;gap:0.5rem';
    }
  }
}

async function enterApp() {
  const splash = document.getElementById('splash');
  const appEl  = document.getElementById('app');
  splash.classList.add('fade-out');
  await delay(450);
  splash.style.display = 'none';
  appEl.style.display  = 'flex';
  await delay(20);
  appEl.style.opacity  = '1';
  initApp();
}

// ── APP PRINCIPAL ─────────────────────────────────────────────────────────────

function initApp() {
  updateStatusBadge();
  bindFooterLinks();
  bindStatusBadge();
  bindShortcuts();
  autoUpdateCheck().catch(() => {});

  // Cargar Home al entrar
  showView('home');
}

function updateStatusBadge() {
  const t     = state.tools;
  const dot   = document.querySelector('#tools-status .status-dot');
  const label = document.querySelector('#tools-status .status-label');

  if (t.imageMagick && t.ghostscript) {
    dot.className = 'status-dot ok';
    label.textContent = `IM ${t.imVersion} · GS ${t.gsVersion}`;
  } else if (t.imageMagick || t.ghostscript) {
    dot.className = 'status-dot warn';
    label.textContent = 'Herramienta faltante';
  } else {
    dot.className = 'status-dot error';
    label.textContent = 'Sin herramientas';
  }

  document.getElementById('tools-status').title = [
    `ImageMagick: ${t.imageMagick ? t.imVersion : 'No detectado'}`,
    `Ghostscript: ${t.ghostscript ? t.gsVersion : 'No detectado'}`,
    `winget: ${t.winget ? 'Disponible' : 'No disponible'}`,
  ].join('\n');
}

// ── Atajos de teclado y botones de la cabecera ───────────────────────────────
// Ctrl+K abre el buscador, F1 la ayuda y Alt+← vuelve a la pantalla anterior. La lista para
// las personas está en core/help.js (HELP_SHORTCUTS): se actualiza junto con esta función.

function bindShortcuts() {
  document.getElementById('btn-palette').addEventListener('click', openCommandPalette);
  document.getElementById('btn-help').addEventListener('click', openHelp);
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openCommandPalette(); }
    else if (e.key === 'F1') { e.preventDefault(); openHelp(); }
    else if (e.altKey && e.key === 'ArrowLeft' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      document.getElementById('btn-back')?.click();
    }
  });
}

// El indicador de la cabecera abre «Actualizar», con el ratón o con el teclado.
function bindStatusBadge() {
  const badge = document.getElementById('tools-status');
  const open = () => {
    if (state.isProcessing) { notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de vista.'); return; }
    showView('update');
  };
  badge.addEventListener('click', open);
  badge.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
}

// ── Cargador de módulos ──────────────────────────────────────────────────────

const moduleMap = {
  // Conversión
  'img-to-pdf':      renderImgToPdf,
  'pdf-to-img':      renderPdfToImg,
  // Gestión PDF
  'merge':           renderMerge,
  'split':           renderSplit,
  'organize':        renderOrganize,
  'compress':        renderCompress,
  // Anotación
  'folio':           renderFolio,
  'watermark':       renderWatermark,
  'watermark-image': renderWatermarkImage,
  // Transformación
  'rotate':          renderRotate,
  'unlock':          renderUnlock,
  'protect':         renderProtect,
  'pdf-grayscale':   renderGrayscale,
  'ocr':             renderOcr,
  // Maquetación
  'nup':             renderNup,
  'page-format':     renderPageFormat,
  // Privacidad
  'pdf-metadata':    renderPdfMetadata,
  'flatten':         renderFlatten,
  // Edición de PDF
  'edit-pdf':        renderEditPdf,
  'fill-form':       renderFillForm,
  'create-form':     renderCreateForm,
  // Extracción
  'extract-images':  renderExtractImages,
  'extract-text':    renderExtractText,
  // Herramientas de imagen
  'convert-images':  renderConvertImages,
  'crop-image':      renderCropImage,
  'resize-images':   renderResizeImages,
  'flip-images':     renderFlipImages,
  'adjust-images':   renderAdjustImages,
  'sharpen-images':  renderSharpenImages,
  'image-metadata':  renderImageMetadata,
  // Composición de imágenes
  'collage':         renderCollage,
  'tiles':           renderTiles,
  'gif':             renderGif,
  'frame-images':    renderFrameImages,
  // Utilidades de imagen
  'compare-images':  renderCompareImages,
  'icon-set':        renderIconSet,
  'compress-images': renderCompressImages,
  'remove-bg':       renderRemoveBg,
  // Testado de contenido (PDF e imagen)
  'redact':          renderRedact,
  // Flujo PDF → imágenes → PDF en un paso
  'sign-flow':       renderSignFlow,
  // Firma dibujada sobre un PDF
  'sign':            renderSign,
  // Estándares y sistema
  'pdf-standards':   renderPdfStandards,
  'update':          renderUpdate,
};

function loadModule(modId, ctx = {}) {
  const ws = document.getElementById('workspace');
  if (!ws) return;
  ws.classList.add('active');

  const fn = moduleMap[modId];
  if (typeof fn === 'function') {
    fn(ctx);
  } else {
    ws.innerHTML = `<p class="workspace-placeholder">Módulo "${modId}" no encontrado.</p>`;
  }
}

// ── Links externos ────────────────────────────────────────────────────────────

function bindFooterLinks() {
  const links = {
    'footer-author': 'https://enfcarloseligio.com/',
    'footer-site':   'https://enfcarloseligio.com/',
    'footer-im':     'https://imagemagick.org',
    'footer-gs':     'https://www.ghostscript.com',
  };
  for (const [id, url] of Object.entries(links)) {
    document.getElementById(id)?.addEventListener('click', e => {
      e.preventDefault(); window.api.openUrl(url);
    });
  }
}

function bindExternalLinks() {
  document.getElementById('splash-author-link')?.addEventListener('click', e => {
    e.preventDefault(); window.api.openUrl('https://enfcarloseligio.com/');
  });
  document.getElementById('splash-site-link')?.addEventListener('click', e => {
    e.preventDefault(); window.api.openUrl('https://enfcarloseligio.com/');
  });
}