// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/sign.js
// Descripción: Módulo «Firmar»: dibuja una firma a mano o carga un PNG con transparencia,
//              guárdala con un nombre en una bóveda protegida con contraseña y colócala con
//              un clic sobre las páginas de un PDF, ajustando su posición y tamaño en un
//              visor (también girarla; la siguiente firma del documento se coloca con el último
//              tamaño y giro ajustados). Las firmas no se muestran en miniatura: se elige por
//              nombre y solo se ven al colocarlas en el documento. La contraseña de la bóveda
//              debe ser segura y se puede cambiar. El avance se guarda solo para retomarlo tras
//              un cierre accidental. La mecánica del visor, el autoguardado y la exportación
//              viven en core/page-tool.js; el panel de dibujo en core/signature-pad.js; el
//              cifrado en src/signature-vault.js.
// ═════════════════════════════════════════════════════════════════════════════

// ── Constantes ───────────────────────────────────────────────────────────────

const SIGN_PEN_COLORS = [
  { label: 'Negro',       value: '#111827', swatch: true },
  { label: 'Azul tinta',  value: '#1D3FA6', swatch: true },
  { label: 'Azul marino', value: '#0B1F5C', swatch: true },
];
const SIGN_PEN_WIDTHS = [
  { label: 'Fino',   value: 2 },
  { label: 'Medio',  value: 3.5 },
  { label: 'Grueso', value: 5.5 },
];
const SIGN_STATUS_POLL = 15000;   // Cada cuánto se comprueba si la bóveda se bloqueó por inactividad (ms)

// ── Panel de firma ───────────────────────────────────────────────────────────

const SIGN_PANEL_HTML = `<div class="sig-panel">
  <div class="sig-library">
    <div class="sig-library-head">
      <span class="sig-library-title">Mis firmas</span>
      <button class="btn-secondary btn-sm" id="sg-toggle-draw" type="button" aria-expanded="false" aria-controls="sg-draw-wrap">Nueva firma</button>
    </div>
    <div id="sg-vault"></div>
  </div>
  <div class="sig-draw" id="sg-draw-wrap" hidden>
    <div class="sigpad" id="sg-pad"></div>
    <div class="sig-controls">
      <div class="sig-toolbar">
        <div class="option-row" id="sg-color" aria-label="Color de tinta"></div>
        <div class="option-row" id="sg-width" aria-label="Grosor del trazo"></div>
        <div class="option-row">
          <button class="btn-toggle" id="sg-undo" type="button" disabled>Deshacer trazo</button>
          <button class="btn-toggle" id="sg-clear" type="button" disabled>Borrar</button>
        </div>
      </div>
      <div class="sig-save">
        <input type="text" class="num-input sig-name" id="sg-name" placeholder="Nombre de la firma (ej.: Mi rúbrica)" aria-label="Nombre de la firma" maxlength="40" autocomplete="off">
        <button class="btn-secondary btn-sm" id="sg-save" type="button" disabled>Guardar y usar</button>
        <button class="btn-secondary btn-sm" id="sg-import" type="button" title="Carga un PNG con fondo transparente">${iconLabel('folder-open', 'Cargar PNG', 14)}</button>
      </div>
    </div>
  </div>
</div>
<div class="sig-adjust" id="sg-adjust" hidden>
  <div class="sig-adjust-row">
    <span class="pe-badge">Firma seleccionada</span>
    <span class="pe-label">Giro</span>
    <div class="pe-btn-group">
      <button class="pe-icon-btn" type="button" data-rot="-90" title="Girar 90° a la izquierda">↺ 90°</button>
      <button class="pe-icon-btn" type="button" data-rot="-1" title="Girar 1° a la izquierda">−1°</button>
      <button class="pe-icon-btn" type="button" data-rot="1" title="Girar 1° a la derecha">+1°</button>
      <button class="pe-icon-btn" type="button" data-rot="90" title="Girar 90° a la derecha">↻ 90°</button>
    </div>
    <span class="pe-group">
      <input type="number" class="num-input pe-size-input" id="sg-rot" min="-180" max="180" step="0.5" value="0" aria-label="Giro en grados">
      <span class="pe-unit">°</span>
    </span>
    <button class="btn-toggle" type="button" data-rot="reset" title="Dejar sin giro">Enderezar</button>
  </div>
  <p class="option-hint">Arrastra las esquinas para cambiar el tamaño (conserva proporción) o la bolita superior para girar (con Mayús, de 15° en 15°). La siguiente firma que coloques recordará este tamaño y giro.</p>
</div>`;

function sigPasswordFieldHtml(id, placeholder, autocomplete) {
  return `<div class="sig-pw-field">
    <input type="password" class="num-input" id="${id}" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="${autocomplete}">
    <button class="sig-pw-toggle" type="button" data-pw-for="${id}" aria-label="Mostrar contraseña" aria-pressed="false" title="Mostrar u ocultar contraseña">${icon('eye', 14)}</button>
  </div>`;
}

function bindSigPasswordToggles(root) {
  root.querySelectorAll('[data-pw-for]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(btn.dataset.pwFor);
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
      btn.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      btn.innerHTML = icon(show ? 'eye-off' : 'eye', 14);
      inp.focus();
    });
  });
}

// Construye el panel de dibujo y la bóveda de firmas. Devuelve las opciones del editor que le
// permiten saber qué firma colocar y qué imagen mostrar.
function setupSignPanel(ctrl) {
  const $ = ctrl.$;
  let penColor = SIGN_PEN_COLORS[1].value, penWidth = SIGN_PEN_WIDTHS[1].value;

  // ── Estado de la bóveda ────────────────────────────────────────────────────
  let vault = { exists: false, unlocked: false, attemptsLeft: 5, maxFailures: 5, windowMinutes: 10, idleMinutes: 10, minPassword: 8 };
  let library = [];     // [{ id, name, width, height }]: solo con la bóveda desbloqueada
  let images = {};      // id → data URL; solo en memoria y solo mientras esté desbloqueada
  let active = null;    // Id de la firma que se coloca con cada clic
  let creating = false; // Se está mostrando el formulario para crear la contraseña
  let changing = false; // Se está mostrando el formulario para cambiar la contraseña
  let drawOpen = null;  // null = automático (abierto si no hay bóveda, plegado si ya existe)
  let pending = null;   // Acción que continúa cuando la bóveda queda desbloqueada
  let rules = [];       // Reglas de una contraseña segura (las da el proceso principal)
  window.api.signerPasswordCheck({ password: '' }).then(r => { if (r.ok) rules = r.problems; });

  function syncDrawPanel() {
    const open = drawOpen === null ? !vault.exists : drawOpen;
    const wrap = $('sg-draw-wrap'), toggle = $('sg-toggle-draw');
    if (wrap) wrap.hidden = !open;
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Ocultar panel de dibujo' : 'Nueva firma';
    }
  }
  $('sg-toggle-draw').addEventListener('click', () => {
    const currentlyOpen = drawOpen === null ? !vault.exists : drawOpen;
    drawOpen = !currentlyOpen;
    syncDrawPanel();
    if (drawOpen) $('sg-name')?.focus();
  });

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  const pad = createSignaturePad($('sg-pad'), { color: penColor, width: penWidth, onChange: syncPad });

  function syncPad() {
    const empty = pad.isEmpty();
    $('sg-undo').disabled = $('sg-clear').disabled = $('sg-save').disabled = empty;
  }

  optButtons($('sg-color'), SIGN_PEN_COLORS, penColor, v => { penColor = v; pad.setColor(v); });
  optButtons($('sg-width'), SIGN_PEN_WIDTHS, penWidth, v => { penWidth = v; pad.setWidth(v); });
  $('sg-undo').addEventListener('click', () => pad.undo());
  $('sg-clear').addEventListener('click', () => pad.clear());

  // ── Sincronización con el proceso principal ────────────────────────────────
  async function refreshStatus() {
    const res = await window.api.signerVaultStatus();
    if (res.ok) vault = res.status;
    // Una bóveda abierta con una contraseña débil exige cambiarla antes de usar las firmas
    if (vault.mustChange) changing = true;
  }

  // Lista de reglas de la contraseña, marcadas según lo escrito en input
  function bindRules(input, box) {
    const paint = async () => {
      const res = await window.api.signerPasswordCheck({ password: input.value });
      const missing = res.ok ? res.problems : rules;
      box.innerHTML = rules.map(r => `<li class="${missing.includes(r) ? '' : 'is-met'}">${icon(missing.includes(r) ? 'x-circle' : 'check-circle', 12)} ${r}</li>`).join('');
    };
    input.addEventListener('input', paint);
    paint();
  }

  // Trae la lista de firmas y sus imágenes (en memoria) tras desbloquear
  async function loadLibrary() {
    const list = await window.api.signerSignaturesList();
    if (!list.ok) { clearLibrary(); return; }
    library = list.signatures;
    const imgs = await window.api.signerSignaturesImages();
    images = imgs.ok ? imgs.images : {};
    if (active && !library.some(s => s.id === active)) active = null;
  }

  function clearLibrary() {
    library = []; images = {}; active = null;
  }

  // Tras bloquear (a mano, por inactividad o por borrado), se olvidan las imágenes y las
  // firmas ya colocadas pasan a mostrarse como bloqueadas
  function applyLocked() {
    clearLibrary();
    renderVault();
    ctrl.editor?.refresh();
  }

  // Ejecuta action cuando la bóveda esté desbloqueada; si no, pide la contraseña (o la crea)
  async function whenUnlocked(action) {
    await refreshStatus();
    if (vault.unlocked) { action(); return; }
    pending = action;
    creating = !vault.exists;
    renderVault();
    $(creating ? 'sg-pw1' : 'sg-pw')?.focus();
    notify.info(creating ? 'Crea una contraseña para proteger tus firmas.' : 'Desbloquea tus firmas con tu contraseña.');
  }

  // Resultado de una operación de la bóveda: muestra el error y, si se bloqueó, lo refleja
  async function check(res) {
    if (res.ok) return true;
    if (res.locked) { await refreshStatus(); applyLocked(); }
    if (res.mustChange) { changing = true; renderVault(); }
    notify.error(res.error);
    return false;
  }

  async function afterUnlock() {
    creating = false;
    await refreshStatus();
    if (vault.mustChange) {
      renderVault();
      $('sg-cur')?.focus();
      notify.warning('Tu contraseña ya no cumple las reglas de seguridad: cámbiala para usar tus firmas.');
      return;
    }
    await loadLibrary();
    renderVault();
    ctrl.editor?.refresh();
    const next = pending; pending = null;
    if (next) next();
  }

  // ── Guardar y cargar firmas ────────────────────────────────────────────────
  const currentName = () => $('sg-name').value.trim();

  function nameOrWarn() {
    const name = currentName();
    if (!name) { notify.warning('Escribe un nombre para la firma.'); $('sg-name').focus(); return null; }
    return name;
  }

  // Una firma recién guardada queda seleccionada para colocarla
  async function onSaved(res) {
    if (!(await check(res))) return;
    await loadLibrary();
    active = res.signature.id;
    $('sg-name').value = '';
    drawOpen = false;
    renderVault();
    ctrl.editor?.refresh();
    notify.success(`Firma «${res.signature.name}» guardada. Haz clic sobre la página (o pulsa «Colocar en página») para insertarla.`);
  }

  $('sg-save').addEventListener('click', () => {
    const name = nameOrWarn();
    if (!name) return;
    whenUnlocked(async () => {
      const png = pad.toPng();
      if (!png) return;
      const res = await window.api.signerSignaturesSave({ dataUrl: png.dataUrl, name });
      if (res.ok) pad.clear();
      onSaved(res);
    });
  });

  $('sg-import').addEventListener('click', async () => {
    const name = nameOrWarn();
    if (!name) return;
    const picked = await pickFiles('image', ['png']);
    if (!picked.length) return;
    whenUnlocked(async () => onSaved(await window.api.signerSignaturesImport({ file: picked[0], name })));
  });

  function placeActiveSignature() {
    if (!ctrl.editor?.hasPage()) { notify.info('Abre primero un PDF para colocar tu firma.'); return; }
    const s = library.find(x => x.id === active);
    if (!s || !images[s.id]) { notify.info('Elige una firma por su nombre para colocarla.'); return; }
    const imgEl = document.querySelector('#sign-stage .ptool-img');
    const pageAspect = (imgEl && imgEl.naturalWidth && imgEl.naturalHeight) ? imgEl.naturalWidth / imgEl.naturalHeight : 0.77;
    const aspect = s.width / s.height;
    let w = 0.28, h = w * pageAspect / aspect;
    if (h > 0.5) { h = 0.5; w = h * aspect / pageAspect; }
    ctrl.editor.addItem({ sig: s.id, w, h, ar: w / h, keepAspect: true });
    document.querySelector('#sign-stage .ptool-scroll')?.focus({ preventScroll: true });
  }

  // ── Bóveda en pantalla ─────────────────────────────────────────────────────
  // Se muestra solo lo que corresponde al estado: crear contraseña, desbloquear o la lista de
  // nombres. Las firmas nunca aparecen en miniatura.
  function renderVault() {
    const box = $('sg-vault');
    if (!box) return;
    syncDrawPanel();

    if (changing && vault.unlocked) {
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text">${vault.mustChange
          ? '<strong>Cambia tu contraseña.</strong> La actual ya no cumple las reglas de seguridad; tus firmas se podrán usar en cuanto la cambies.'
          : '<strong>Cambiar la contraseña.</strong> Tus firmas se vuelven a cifrar con la nueva.'}</p>
        ${sigPasswordFieldHtml('sg-cur', 'Contraseña actual', 'current-password')}
        ${sigPasswordFieldHtml('sg-new1', 'Contraseña nueva', 'new-password')}
        <ul class="sig-rules" id="sg-rules"></ul>
        ${sigPasswordFieldHtml('sg-new2', 'Repite la contraseña nueva', 'new-password')}
        <div class="option-row">
          <button class="btn-primary btn-sm" id="sg-change" type="button">Cambiar contraseña</button>
          ${vault.mustChange ? '' : '<button class="btn-secondary btn-sm" id="sg-change-cancel" type="button">Cancelar</button>'}
        </div>
      </div>`;
      bindSigPasswordToggles(box);
      bindRules($('sg-new1'), $('sg-rules'));
      $('sg-change').addEventListener('click', onChangePassword);
      $('sg-new2').addEventListener('keydown', e => { if (e.key === 'Enter') onChangePassword(); });
      $('sg-change-cancel')?.addEventListener('click', () => { changing = false; renderVault(); });
      return;
    }

    if (creating) {
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text"><strong>Protege tus firmas con una contraseña.</strong> Se guardan cifradas en tu equipo y solo verás su nombre hasta colocarlas. Si se falla la contraseña ${vault.maxFailures} veces en ${vault.windowMinutes} minutos, se eliminan todas las firmas guardadas.</p>
        ${sigPasswordFieldHtml('sg-pw1', 'Contraseña', 'new-password')}
        <ul class="sig-rules" id="sg-rules"></ul>
        ${sigPasswordFieldHtml('sg-pw2', 'Repite la contraseña', 'new-password')}
        <div class="option-row">
          <button class="btn-primary btn-sm" id="sg-create" type="button">Crear y guardar</button>
          <button class="btn-secondary btn-sm" id="sg-create-cancel" type="button">Cancelar</button>
        </div>
        <p class="option-hint">La contraseña no se puede recuperar: si la olvidas, tendrás que eliminar tus firmas y cargarlas de nuevo.</p>
      </div>`;
      bindSigPasswordToggles(box);
      bindRules($('sg-pw1'), $('sg-rules'));
      $('sg-create').addEventListener('click', onCreate);
      $('sg-pw2').addEventListener('keydown', e => { if (e.key === 'Enter') onCreate(); });
      $('sg-create-cancel').addEventListener('click', () => { creating = false; pending = null; renderVault(); });
      return;
    }

    if (!vault.exists) {
      box.innerHTML = `<p class="option-hint"><strong>Primera vez:</strong> 1) dibuja tu firma abajo o carga un PNG transparente, 2) ponle un nombre y pulsa <strong>Guardar y usar</strong>, 3) crea la contraseña que cifrará tu bóveda.</p>`;
      return;
    }

    if (!vault.unlocked) {
      const lowAttempts = vault.attemptsLeft <= 2;
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text">Tus firmas están cifradas. Escribe tu contraseña para desbloquearlas.</p>
        <div class="sig-save">
          ${sigPasswordFieldHtml('sg-pw', 'Contraseña', 'current-password')}
          <button class="btn-primary btn-sm" id="sg-unlock" type="button">Desbloquear</button>
        </div>
        <p class="option-hint${lowAttempts ? ' sig-attempts-warn' : ''}" id="sg-attempts">Quedan ${vault.attemptsLeft} de ${vault.maxFailures} intento(s) en ${vault.windowMinutes} min: al agotarlos se eliminan todas las firmas guardadas.</p>
        <button class="btn-link" id="sg-forgot" type="button">Olvidé mi contraseña (empezar de nuevo)</button>
      </div>`;
      bindSigPasswordToggles(box);
      $('sg-unlock').addEventListener('click', onUnlock);
      $('sg-pw').addEventListener('keydown', e => { if (e.key === 'Enter') onUnlock(); });
      $('sg-forgot').addEventListener('click', onForgot);
      return;
    }

    const canPlace = !!(active && ctrl.editor?.hasPage());
    box.innerHTML = `${library.length
      ? `<div class="sig-names">${library.map(s => `<div class="sig-row${s.id === active ? ' is-active' : ''}">
          <button class="sig-use" type="button" data-sig="${s.id}" aria-pressed="${s.id === active}" title="Usar esta firma">${icon('sign', 14)} <span>${pageToolEscape(s.name)}</span></button>
          <button class="sig-del" type="button" data-del="${s.id}" title="Eliminar firma" aria-label="Eliminar firma ${pageToolEscape(s.name)}">${icon('close', 12)}</button>
        </div>`).join('')}</div>`
      : '<span class="file-empty">No hay firmas guardadas. Pulsa «Nueva firma» para dibujar o cargar un PNG.</span>'}
      <div class="option-row">
        ${library.length ? `<button class="btn-primary btn-sm" id="sg-place" type="button" ${canPlace ? '' : 'disabled'} title="Coloca la firma elegida en el centro de la página actual">Colocar en página</button>` : ''}
        <button class="btn-toggle" id="sg-lock" type="button">${iconLabel('lock', 'Bloquear', 14)}</button>
        <button class="btn-toggle" id="sg-change-open" type="button">${iconLabel('key', 'Cambiar contraseña', 14)}</button>
      </div>
      <p class="option-hint">${library.length
        ? (active ? 'Haz clic sobre la página (o pulsa «Colocar en página») para insertar tu firma. Se bloquea sola tras ' + vault.idleMinutes + ' min sin usarla.' : 'Elige una firma por su nombre para colocarla. Se bloquea sola tras ' + vault.idleMinutes + ' min sin usarla.')
        : 'Se bloquea sola tras ' + vault.idleMinutes + ' min sin usarla.'}</p>`;

    box.querySelectorAll('[data-sig]').forEach(btn => btn.addEventListener('click', () => { active = btn.dataset.sig; renderVault(); }));
    box.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => onDelete(btn)));
    $('sg-place')?.addEventListener('click', placeActiveSignature);
    $('sg-lock').addEventListener('click', onLock);
    $('sg-change-open').addEventListener('click', () => { changing = true; renderVault(); $('sg-cur')?.focus(); });
  }

  // ── Acciones de la bóveda ──────────────────────────────────────────────────
  // Avisa de las reglas que faltan; devuelve true si la contraseña es segura
  async function strongOrWarn(pw) {
    const res = await window.api.signerPasswordCheck({ password: pw });
    if (res.ok && res.problems.length) { notify.warning(`La contraseña debe tener ${res.problems.join(', ')}.`); return false; }
    return true;
  }

  async function onChangePassword() {
    const current = $('sg-cur').value, next = $('sg-new1').value;
    if (!(await strongOrWarn(next))) return;
    if (next !== $('sg-new2').value) { notify.warning('Las contraseñas nuevas no coinciden.'); return; }
    const res = await window.api.signerVaultChangePassword({ current, next });
    if (!res.ok) { notify.error(res.error); return; }
    changing = false;
    notify.success('Contraseña cambiada. Tus firmas siguen guardadas y cifradas con la nueva.');
    afterUnlock();
  }

  async function onCreate() {
    const pw = $('sg-pw1').value;
    if (!(await strongOrWarn(pw))) return;
    if (pw !== $('sg-pw2').value)      { notify.warning('Las contraseñas no coinciden.'); return; }
    const res = await window.api.signerVaultCreate({ password: pw });
    if (!(await check(res))) return;
    afterUnlock();
  }

  async function onUnlock() {
    const res = await window.api.signerVaultUnlock({ password: $('sg-pw').value });
    if (res.status) vault = res.status;
    if (res.ok) { afterUnlock(); return; }
    if (res.wiped) { pending = null; clearLibrary(); notify.error(res.error); renderVault(); ctrl.editor?.refresh(); return; }
    notify.error(res.error);
    renderVault();
    $('sg-pw')?.focus();
  }

  async function onLock() {
    changing = false;
    await window.api.signerVaultLock();
    await refreshStatus();
    applyLocked();
  }

  // Sin contraseña las firmas no se pueden recuperar: se eliminan para empezar de nuevo
  // (el primer clic pide confirmación y el segundo la ejecuta)
  async function onForgot() {
    const btn = $('sg-forgot');
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1';
      btn.classList.add('is-armed');
      btn.textContent = 'Se eliminarán todas tus firmas guardadas. Pulsa de nuevo para confirmar';
      setTimeout(() => {
        if (btn.isConnected) {
          delete btn.dataset.armed;
          btn.classList.remove('is-armed');
          btn.textContent = 'Olvidé mi contraseña (empezar de nuevo)';
        }
      }, 6000);
      return;
    }
    await window.api.signerVaultReset();
    await refreshStatus();
    drawOpen = true;
    pending = null;
    applyLocked();
    notify.info('Se eliminaron las firmas guardadas. Puedes guardar una nueva con otra contraseña.');
  }

  // Eliminar también retira la firma de las páginas donde ya se colocó (primer clic confirma)
  async function onDelete(btn) {
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1';
      btn.classList.add('is-armed');
      btn.title = 'Pulsa de nuevo para eliminar';
      setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.classList.remove('is-armed'); btn.title = 'Eliminar firma'; } }, 4000);
      return;
    }
    const id = btn.dataset.del;
    const res = await window.api.signerSignaturesDelete({ id });
    if (!(await check(res))) return;
    ctrl.editor?.removeSignature(id);
    await loadLibrary();
    renderVault();
  }

  // ── Bloqueo por inactividad ────────────────────────────────────────────────
  // La bóveda se bloquea en el proceso principal; aquí se detecta para reflejarlo en pantalla
  const poll = setInterval(async () => {
    if (!$('sg-vault')) { clearInterval(poll); return; }
    const was = vault.unlocked;
    await refreshStatus();
    if (was && !vault.unlocked) { applyLocked(); notify.info('Tus firmas se bloquearon por inactividad.'); }
  }, SIGN_STATUS_POLL);

  // Al abrir la herramienta la bóveda siempre empieza bloqueada
  window.api.signerVaultLock().then(refreshStatus).then(renderVault);
  renderVault();

  // ── Giro de la firma seleccionada ──────────────────────────────────────────
  const normalizeRot = r => Math.round(((((r + 180) % 360) + 360) % 360 - 180) * 10) / 10;
  function syncAdjust() {
    const b = ctrl.editor?.getSelected();
    $('sg-adjust').hidden = !b;
    if (b && document.activeElement !== $('sg-rot')) $('sg-rot').value = b.rot || 0;
  }
  $('sg-adjust').addEventListener('click', e => {
    const btn = e.target.closest('[data-rot]');
    const b = btn && ctrl.editor.getSelected();
    if (!b) return;
    const rot = btn.dataset.rot === 'reset' ? 0 : normalizeRot((b.rot || 0) + Number(btn.dataset.rot));
    ctrl.editor.updateSelected({ rot });
  });
  $('sg-rot').addEventListener('change', e => {
    if (!ctrl.editor.getSelected()) return;
    ctrl.editor.updateSelected({ rot: normalizeRot(numInputValue(e.target, 0)) });
  });

  // ── Opciones del editor ────────────────────────────────────────────────────
  return {
    onState: () => {
      ctrl.syncUi();
      syncAdjust();
      const placeBtn = $('sg-place');
      if (placeBtn) placeBtn.disabled = !(active && ctrl.editor?.hasPage());
    },
    getStamp: () => {
      const s = library.find(x => x.id === active);
      return s && images[s.id] ? { sig: s.id, aspect: s.width / s.height } : null;
    },
    resolveSrc: sig => images[sig] || '',
    onNeedStamp: () => notify.info(vault.unlocked ? 'Elige una de tus firmas por su nombre para colocarla.' : 'Desbloquea tus firmas para colocar una.'),
  };
}

// ── Módulo ───────────────────────────────────────────────────────────────────

async function renderSign(ctx = {}) {
  return renderPageTool(ctx, {
    // ── Identidad ──────────────────────────────────────────────────────────────
    id: 'sign', api: 'signer', progress: 'signer', pdfOnly: true,
    title: 'Firmar', titleIcon: 'sign', previewTitle: 'Área de trabajo',

    // ── Textos ─────────────────────────────────────────────────────────────────
    description: () => 'Coloca tu firma autógrafa digitalizada (dibujada o PNG transparente) sobre las páginas del PDF. Tus firmas se guardan cifradas con contraseña y solo ves su nombre hasta colocarlas. No sustituye a una firma electrónica avanzada (e.firma).',
    itemNoun: 'firma(s)',
    runLabel: 'Exportar firmado', doneTitle: 'Archivo firmado',
    pdfHint: 'Cada página se guarda como imagen dentro de un PDF, con la firma incrustada sin posibilidad de separarla.',
    infoIdle: 'Abre un PDF, desbloquea o crea tu firma y haz clic sobre la página para colocarla.',
    emptyActionHint: 'Coloca al menos una firma sobre el PDF.',
    kbdHint: 'Teclado sobre la página: Flechas para mover (Mayús = más rápido) · Supr para quitar · Esc para deseleccionar · Ctrl+Z / Ctrl+Y para deshacer o rehacer.',
    removeLabel: 'Quitar firma', removeTitle: 'Quita la firma seleccionada',

    // ── Editor: firmas que se colocan con un clic y conservan su proporción ────
    editorMode: 'stamp', editorEmptyText: 'Selecciona un PDF para empezar a firmar',
    splitExport: true,
    previewTopHtml: SIGN_PANEL_HTML,
    setup: setupSignPanel,
  });
}
