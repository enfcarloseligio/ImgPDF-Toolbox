// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/help.js
// Descripción: Diálogo de Ayuda (botón «?» y F1): atajos de teclado, versión de la app con la
//              consulta de versiones nuevas en GitHub (manual, y opcionalmente al abrir la app),
//              enlaces a la documentación y créditos. Exporta también la revisión automática
//              que app.js lanza al entrar si la persona la activó.
// ═════════════════════════════════════════════════════════════════════════════

// ── Contenido ────────────────────────────────────────────────────────────────

const HELP_REPOSITORY = 'https://github.com/enfcarloseligio/ImgPDF-Toolbox';
const HELP_AUTO_CHECK_KEY = 'autoUpdateCheck';

// Atajos de teclado: [teclas, qué hacen, dónde]
const HELP_SHORTCUTS = [
  [['Ctrl', 'K'], 'Buscar una herramienta por su nombre', 'En toda la app'],
  [['F1'], 'Abrir esta ayuda', 'En toda la app'],
  [['Alt', '←'], 'Volver a la pantalla anterior', 'En toda la app'],
  [['Esc'], 'Cerrar un diálogo', 'Ayuda y buscador'],
  [['Enter'], 'Entrar a la aplicación', 'Pantalla de inicio'],
  [['Ctrl', 'Z'], 'Deshacer', 'Testar, Firmar y Editar PDF'],
  [['Ctrl', 'Y'], 'Rehacer', 'Testar, Firmar y Editar PDF'],
  [['Supr'], 'Borrar el elemento seleccionado', 'Testar, Firmar y Editar PDF'],
  [['Tab'], 'Pasar al siguiente control', 'En toda la app'],
];

const HELP_LINKS = [
  { label: 'Guía y novedades (README)', url: `${HELP_REPOSITORY}#readme`, icon: 'book' },
  { label: 'Documentación técnica (docs/)', url: `${HELP_REPOSITORY}/tree/main/docs`, icon: 'file' },
  { label: 'Versiones publicadas', url: `${HELP_REPOSITORY}/tags`, icon: 'tag' },
  { label: 'Sitio del autor', url: 'https://enfcarloseligio.com/', icon: 'globe' },
];

const kbd = keys => keys.map(k => `<kbd>${escapeHtml(k)}</kbd>`).join(' + ');

// ── Diálogo ──────────────────────────────────────────────────────────────────

let helpDialog = null;

function buildHelpDialog() {
  const dlg = document.createElement('dialog');
  dlg.className = 'app-dialog help';
  dlg.setAttribute('aria-labelledby', 'help-title');
  dlg.innerHTML = `
    <div class="help-head">
      <h2 id="help-title">${iconLabel('help', 'Ayuda', 22)}</h2>
      <button type="button" class="btn-icon help-close" aria-label="Cerrar ayuda">${icon('close', 18)}</button>
    </div>
    <div class="help-body">
      <section>
        <h3>${iconLabel('keyboard', 'Atajos de teclado', 18)}</h3>
        <table class="help-table">
          <thead><tr><th>Teclas</th><th>Qué hace</th><th>Dónde</th></tr></thead>
          <tbody>${HELP_SHORTCUTS.map(([keys, what, where]) => `<tr><td>${kbd(keys)}</td><td>${what}</td><td>${where}</td></tr>`).join('')}</tbody>
        </table>
      </section>

      <section>
        <h3>${iconLabel('update', 'Versión', 18)}</h3>
        <p>Tienes <strong data-app-version></strong>. Al abrirse, la app consulta en GitHub si hay una versión nueva (solo la lista de versiones; puedes desactivarlo abajo). Todo lo demás funciona sin conexión.</p>
        <div class="btn-row">
          <button type="button" class="btn-secondary btn-sm" id="help-check">${iconLabel('globe', 'Buscar actualizaciones', 14)}</button>
        </div>
        <p class="help-update" id="help-update" role="status" aria-live="polite"></p>
        <label class="check-row"><input type="checkbox" id="help-auto"> Revisar al abrir la app (se conecta a GitHub)</label>
      </section>

      <section>
        <h3>${iconLabel('pages', 'Orden del menú', 18)}</h3>
        <p>Dentro de cada tema, las herramientas que más abres pasan a la izquierda; el orden se actualiza al volver a entrar a Herramientas PDF o Herramientas Imágenes. Solo se guarda en tu equipo cuántas veces abres cada una.</p>
        <div class="btn-row">
          <button type="button" class="btn-secondary btn-sm" id="help-reset-order">${iconLabel('rotate', 'Restablecer el orden original', 14)}</button>
        </div>
      </section>

      <section>
        <h3>${iconLabel('book', 'Documentación', 18)}</h3>
        <ul class="help-links">${HELP_LINKS.map(l => `<li><a href="#" data-url="${escapeAttr(l.url)}">${iconLabel(l.icon, escapeHtml(l.label), 14)}</a></li>`).join('')}</ul>
      </section>

      <section>
        <h3>${iconLabel('info', 'Créditos', 18)}</h3>
        <p>ImgPDF Toolbox, de <a href="#" data-url="https://enfcarloseligio.com/">@enfcarloseligio</a>, bajo licencia MIT. Usa <a href="#" data-url="https://www.ghostscript.com">Ghostscript</a> (AGPL), <a href="#" data-url="https://imagemagick.org">ImageMagick</a>, <a href="#" data-url="https://pdf-lib.js.org">pdf-lib</a> (MIT) y los modelos de idioma de <a href="#" data-url="https://github.com/tesseract-ocr">Tesseract</a> (Apache 2.0). Todo el procesamiento ocurre en tu equipo.</p>
      </section>
    </div>`;
  document.body.appendChild(dlg);

  dlg.querySelector('.help-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', ev => {
    if (ev.target === dlg) { dlg.close(); return; }
    const link = ev.target.closest('[data-url]');
    if (link) { ev.preventDefault(); window.api.openUrl(link.dataset.url); }
  });
  dlg.querySelector('#help-check').addEventListener('click', () => runUpdateCheck(dlg.querySelector('#help-update')));
  const resetBtn = dlg.querySelector('#help-reset-order');
  resetBtn.addEventListener('click', () => openResetOrderConfirm(resetBtn));

  const auto = dlg.querySelector('#help-auto');
  // Activada por omisión desde la 3.8.4: solo un «false» guardado la apaga
  window.api.storeGet(HELP_AUTO_CHECK_KEY).then(v => { auto.checked = v !== false; });
  auto.addEventListener('change', () => window.api.storeSet(HELP_AUTO_CHECK_KEY, auto.checked));
  return dlg;
}

function openHelp() {
  if (!helpDialog) helpDialog = buildHelpDialog();
  if (helpDialog.open) return;
  showAppVersion().catch(() => {});
  helpDialog.showModal();
  helpDialog.querySelector('.help-close').focus();
}

let resetConfirmDialog = null;

function openResetOrderConfirm(triggerBtn) {
  if (!resetConfirmDialog) {
    const dlg = document.createElement('dialog');
    dlg.className = 'app-dialog confirm-dialog';
    dlg.setAttribute('aria-labelledby', 'confirm-reset-title');
    dlg.setAttribute('aria-describedby', 'confirm-reset-desc');
    dlg.innerHTML = `
      <div class="confirm-body">
        <h2 id="confirm-reset-title">${iconLabel('rotate', 'Restablecer orden del menú', 20)}</h2>
        <p id="confirm-reset-desc">Esto restablecerá el orden del menú a sus valores originales. ¿Estás seguro?</p>
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn-secondary btn-sm" id="confirm-reset-cancel">Cancelar</button>
        <button type="button" class="btn-primary btn-sm" id="confirm-reset-ok">Restablecer</button>
      </div>`;
    document.body.appendChild(dlg);

    dlg.querySelector('#confirm-reset-cancel').addEventListener('click', () => dlg.close('cancel'));
    dlg.querySelector('#confirm-reset-ok').addEventListener('click', () => dlg.close('confirm'));
    dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close('cancel'); });
    dlg.addEventListener('close', async () => {
      if (dlg.returnValue === 'confirm') {
        await resetToolUsage();
        const view = document.querySelector('.category-view');
        if (view && !view.classList.contains('module-active')) showView(state.currentView);
        notify.success('El menú volvió a su orden original.');
      }
      if (dlg._trigger && typeof dlg._trigger.focus === 'function') dlg._trigger.focus();
    });
    resetConfirmDialog = dlg;
  }
  resetConfirmDialog._trigger = triggerBtn;
  resetConfirmDialog.returnValue = 'cancel';
  resetConfirmDialog.showModal();
  resetConfirmDialog.querySelector('#confirm-reset-cancel').focus();
}

// ── Versiones nuevas ─────────────────────────────────────────────────────────

// Consulta GitHub y escribe el resultado en target (si se da); devuelve la respuesta.
async function runUpdateCheck(target = null) {
  if (target) target.innerHTML = iconLabel('loader', 'Consultando GitHub…', 14);
  let res;
  try { res = await window.api.checkAppUpdate(); }
  catch (e) { res = { ok: false, error: errorText(e) }; }
  if (target) {
    if (!res.ok) target.innerHTML = `<span class="text-error">${iconLabel('x-circle', escapeHtml(res.error), 14)}</span>`;
    else if (res.newer) target.innerHTML = `${iconLabel('alert', `Hay una versión nueva: <strong>${escapeHtml(res.latest)}</strong> (tienes ${escapeHtml(res.current)}).`, 14)} <a href="#" data-url="${escapeAttr(res.url)}">Ver en GitHub</a>`;
    else target.innerHTML = `<span class="text-success">${iconLabel('check-circle', `Tienes la versión más reciente (${escapeHtml(res.current)}).`, 14)}</span>`;
  }
  showUpdateNotice(res);
  return res;
}

// Aviso junto a la versión de la cabecera: «(nueva versión disponible)» en gris, que lleva a
// Actualizar. Se muestra u oculta con cada consulta que sí llegó a GitHub.
function showUpdateNotice(res) {
  const btn = document.getElementById('brand-update');
  if (!btn || !res?.ok) return;
  btn.hidden = !res.newer;
  if (res.newer) btn.title = `Hay una versión nueva: ${res.latest} (tienes ${res.current}). Abrir Actualizar`;
}

function bindUpdateNotice() {
  document.getElementById('brand-update')?.addEventListener('click', () => {
    if (state.isProcessing) {
      notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de vista.');
      return;
    }
    if (helpDialog?.open) helpDialog.close();
    showView('update');
  });
}

// Revisión al abrir la app (activada por omisión; se apaga en Ayuda). Solo marca la cabecera.
async function autoUpdateCheck() {
  bindUpdateNotice();
  if ((await window.api.storeGet(HELP_AUTO_CHECK_KEY)) === false) return;
  await runUpdateCheck();
}
