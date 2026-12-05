// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/update.js
// Descripción: Módulo «Actualizar»: compara la versión instalada de ImgPDF Toolbox con la
//              más reciente en GitHub, y las de ImageMagick y Ghostscript con sus últimas
//              releases oficiales, y permite actualizarlas.
// ═════════════════════════════════════════════════════════════════════════════

function renderUpdate() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const t = state.tools;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');

  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('update',22)} Actualizar</div>
    <p class="module-desc">Compara la versión instalada de ImgPDF Toolbox con la más reciente en GitHub, y las de ImageMagick y Ghostscript con las últimas publicadas oficialmente. Solo se consulta internet cuando pulsas «Buscar actualizaciones».</p>

    <div class="update-card">
      <div>
        <div class="update-tool-name">ImgPDF Toolbox</div>
        <div class="update-tool-ver" data-app-version></div>
      </div>
      <span class="update-badge ok">${iconLabel('check', 'Instalado', 14)}</span>
    </div>

    <div class="update-card">
      <div>
        <div class="update-tool-name">ImageMagick</div>
        <div class="update-tool-ver">${t.imageMagick ? 'v' + t.imVersion : 'No instalado'}</div>
      </div>
      <span class="update-badge ${t.imageMagick ? 'ok' : 'miss'}">${t.imageMagick ? iconLabel('check', 'Instalado', 14) : iconLabel('x-circle', 'Faltante', 14)}</span>
    </div>

    <div class="update-card">
      <div>
        <div class="update-tool-name">Ghostscript</div>
        <div class="update-tool-ver">${t.ghostscript ? 'v' + t.gsVersion : 'No instalado'}</div>
      </div>
      <span class="update-badge ${t.ghostscript ? 'ok' : 'miss'}">${t.ghostscript ? iconLabel('check', 'Instalado', 14) : iconLabel('x-circle', 'Faltante', 14)}</span>
    </div>

    <div class="btn-row">
      <button class="btn-primary" id="run-update" style="width:auto">Buscar actualizaciones</button>
      <button class="btn-accent"  id="open-app-site">ImgPDF Toolbox en GitHub</button>
      <button class="btn-accent"  id="open-im-site">Descargar ImageMagick web</button>
      <button class="btn-accent"  id="open-gs-site">Descargar Ghostscript web</button>
    </div>
    <div id="update-result"></div>
  </div>`;

  showAppVersion().catch(() => {});

  // ── Enlaces a los sitios oficiales ───────────────────────────────────────────
  document.getElementById('open-app-site').addEventListener('click', () => {
    window.api.openUrl('https://github.com/enfcarloseligio/ImgPDF-Toolbox');
  });

  document.getElementById('open-im-site').addEventListener('click', () => {
    window.api.openUrl('https://imagemagick.org/script/download.php');
  });

  document.getElementById('open-gs-site').addEventListener('click', () => {
    window.api.openUrl('https://www.ghostscript.com/releases/gsdnld.html');
  });

  // ── Comprobación de versiones ────────────────────────────────────────────────
  const TOOL_LABELS = { imagemagick: 'ImageMagick', ghostscript: 'Ghostscript' };

  // Texto de estado de una herramienta según el resultado de check-updates.
  function statusLine(info) {
    switch (info.status) {
      case 'up-to-date':    return iconLabel('check', `Al día (v${info.installed})`, 14);
      case 'available':     return iconLabel('alert', `Nueva versión disponible: ${info.latest} (instalada: v${info.installed})`, 14);
      case 'not-installed': return iconLabel('x-circle', 'No instalado', 14);
      default:              return iconLabel('info', 'No se pudo comprobar (¿sin conexión?). Revisa el sitio oficial.', 14);
    }
  }

  // Texto de estado de ImgPDF Toolbox según el resultado de check-app-update.
  function appStatusLine(r) {
    if (!r.ok) return iconLabel('info', 'No se pudo consultar GitHub (¿sin conexión?).', 14);
    if (r.newer) return iconLabel('alert', `Nueva versión disponible: ${escapeHtml(r.latest)} (instalada: v${escapeHtml(r.current)})`, 14);
    return iconLabel('check', `Al día (v${escapeHtml(r.current)})`, 14);
  }

  document.getElementById('run-update').addEventListener('click', async () => {
    const btn = document.getElementById('run-update');
    const out = document.getElementById('update-result');
    btn.disabled = true; btn.textContent = 'Verificando...';
    out.innerHTML = progressBar(40);

    const [res, appRes] = await Promise.all([
      window.api.checkUpdates(),
      window.api.checkAppUpdate().catch(e => ({ ok: false, error: errorText(e) })),
    ]);
    window.api.playBeep();
    showUpdateNotice(appRes);

    const keys = Object.keys(TOOL_LABELS);
    const pending = keys.filter(k => res[k].status === 'available');
    const appNewer = Boolean(appRes.ok && appRes.newer);
    const unknown = keys.some(k => res[k].status === 'unknown') || !appRes.ok;
    const type = pending.length || appNewer ? 'warning' : unknown ? 'info' : 'success';
    const title = pending.length || appNewer ? 'Hay actualizaciones disponibles' : unknown ? 'Comprobación incompleta' : 'Todo está al día';

    out.innerHTML = resultBox(type, title, [`ImgPDF Toolbox: ${appStatusLine(appRes)}`, ...keys.map(k => `${TOOL_LABELS[k]}: ${statusLine(res[k])}`)]) +
      (pending.length || appNewer
        ? `<div class="btn-row">${appNewer ? '<button class="btn-accent" id="get-app-update">Descargar ImgPDF Toolbox</button>' : ''}${pending.map(k =>
            `<button class="btn-accent" data-upgrade="${k}">Actualizar ${TOOL_LABELS[k]}</button>`).join('')}</div>`
        : '');

    out.querySelector('#get-app-update')?.addEventListener('click', () => window.api.openUrl(appRes.url));
    out.querySelectorAll('[data-upgrade]').forEach(b => b.addEventListener('click', () => upgrade(b, res)));
    notify.info('Comprobación finalizada.');
    btn.disabled = false; btn.textContent = 'Buscar actualizaciones';
  });

  // ── Aplicación de la actualización ───────────────────────────────────────────
  // ImageMagick se actualiza con winget; Ghostscript abre la página oficial de descargas.
  async function upgrade(button, res) {
    const tool = button.dataset.upgrade;
    button.disabled = true; button.textContent = 'Actualizando...';

    const result = await window.api.upgradeTool(tool);
    if (result.ok) {
      setTools(await window.api.checkTools());
      updateStatusBadge();
      notify.success(`${TOOL_LABELS[tool]} actualizado correctamente.`);
      document.getElementById('run-update').click();
    } else {
      window.api.openUrl(result.url || res[tool].page);
      notify.warning(`Descarga ${TOOL_LABELS[tool]} desde el sitio oficial para actualizarlo.`);
      button.disabled = false; button.textContent = `Actualizar ${TOOL_LABELS[tool]}`;
    }
  }
}
