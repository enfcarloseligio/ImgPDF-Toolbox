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
  <div class="sig-draw">
    <div class="sigpad" id="sg-pad"></div>
    <div class="sig-controls">
      <div class="option-row" id="sg-color"></div>
      <div class="option-row" id="sg-width"></div>
      <div class="option-row">
        <button class="btn-toggle" id="sg-undo" type="button" disabled>Deshacer trazo</button>
        <button class="btn-toggle" id="sg-clear" type="button" disabled>Borrar</button>
      </div>
      <div class="sig-save">
        <input type="text" class="num-input sig-name" id="sg-name" placeholder="Nombre de la firma" maxlength="40" autocomplete="off">
        <button class="btn-secondary btn-sm" id="sg-save" type="button" disabled>Guardar y usar</button>
        <button class="btn-secondary btn-sm" id="sg-import" type="button" title="Carga un PNG con fondo transparente">${iconLabel('folder-open', 'Cargar PNG', 14)}</button>
      </div>
    </div>
  </div>
  <div class="sig-library">
    <span class="sig-library-title">Mis firmas</span>
    <div id="sg-vault"></div>
  </div>
</div>
<div class="sig-adjust" id="sg-adjust" hidden>
  <span class="sig-library-title">Firma seleccionada · giro</span>
  <div class="option-row">
    <button class="btn-toggle" type="button" data-rot="-90" title="Girar 90° a la izquierda">↺ 90°</button>
    <button class="btn-toggle" type="button" data-rot="-1" title="Girar 1° a la izquierda">−1°</button>
    <input type="number" class="num-input" id="sg-rot" min="-180" max="180" step="0.5" value="0" aria-label="Giro en grados">
    <button class="btn-toggle" type="button" data-rot="1" title="Girar 1° a la derecha">+1°</button>
    <button class="btn-toggle" type="button" data-rot="90" title="Girar 90° a la derecha">↻ 90°</button>
    <button class="btn-toggle" type="button" data-rot="reset" title="Dejar sin giro">Enderezar</button>
  </div>
  <p class="option-hint">La siguiente firma que coloques en este documento usará este tamaño y giro; las que ya pusiste no cambian.</p>
</div>`;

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
  let pending = null;   // Acción que continúa cuando la bóveda queda desbloqueada
  let rules = [];       // Reglas de una contraseña segura (las da el proceso principal)
  window.api.signerPasswordCheck({ password: '' }).then(r => { if (r.ok) rules = r.problems; });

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
    renderVault();
    ctrl.editor?.refresh();
    notify.success(`Firma «${res.signature.name}» guardada. Haz clic sobre la página para colocarla.`);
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

  // ── Bóveda en pantalla ─────────────────────────────────────────────────────
  // Se muestra solo lo que corresponde al estado: crear contraseña, desbloquear o la lista de
  // nombres. Las firmas nunca aparecen en miniatura.
  function renderVault() {
    const box = $('sg-vault');
    if (!box) return;

    if (changing && vault.unlocked) {
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text">${vault.mustChange
          ? '<strong>Cambia tu contraseña.</strong> La actual ya no cumple las reglas de seguridad; tus firmas se podrán usar en cuanto la cambies.'
          : '<strong>Cambiar la contraseña.</strong> Tus firmas se vuelven a cifrar con la nueva.'}</p>
        <input type="password" class="num-input" id="sg-cur" placeholder="Contraseña actual" autocomplete="current-password">
        <input type="password" class="num-input" id="sg-new1" placeholder="Contraseña nueva" autocomplete="new-password">
        <ul class="sig-rules" id="sg-rules"></ul>
        <input type="password" class="num-input" id="sg-new2" placeholder="Repite la contraseña nueva" autocomplete="new-password">
        <div class="option-row">
          <button class="btn-primary btn-sm" id="sg-change" type="button">Cambiar contraseña</button>
          ${vault.mustChange ? '' : '<button class="btn-secondary btn-sm" id="sg-change-cancel" type="button">Cancelar</button>'}
        </div>
      </div>`;
      bindRules($('sg-new1'), $('sg-rules'));
      $('sg-change').addEventListener('click', onChangePassword);
      $('sg-new2').addEventListener('keydown', e => { if (e.key === 'Enter') onChangePassword(); });
      $('sg-change-cancel')?.addEventListener('click', () => { changing = false; renderVault(); });
      return;
    }

    if (creating) {
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text"><strong>Protege tus firmas con una contraseña.</strong> Se guardan cifradas y no se muestran: solo verás su nombre. Si fallas la contraseña ${vault.maxFailures} veces en ${vault.windowMinutes} minutos, se eliminan todas las firmas guardadas.</p>
        <input type="password" class="num-input" id="sg-pw1" placeholder="Contraseña" autocomplete="new-password">
        <ul class="sig-rules" id="sg-rules"></ul>
        <input type="password" class="num-input" id="sg-pw2" placeholder="Repite la contraseña" autocomplete="new-password">
        <div class="option-row">
          <button class="btn-primary btn-sm" id="sg-create" type="button">Crear y guardar</button>
          <button class="btn-secondary btn-sm" id="sg-create-cancel" type="button">Cancelar</button>
        </div>
        <p class="option-hint">La contraseña no se puede recuperar: si la olvidas, tendrás que eliminar tus firmas y cargarlas de nuevo.</p>
      </div>`;
      bindRules($('sg-pw1'), $('sg-rules'));
      $('sg-create').addEventListener('click', onCreate);
      $('sg-pw2').addEventListener('keydown', e => { if (e.key === 'Enter') onCreate(); });
      $('sg-create-cancel').addEventListener('click', () => { creating = false; pending = null; renderVault(); });
      return;
    }

    if (!vault.exists) {
      box.innerHTML = '<p class="option-hint">Aún no tienes firmas guardadas. Al guardar la primera se te pedirá una contraseña para protegerlas.</p>';
      return;
    }

    if (!vault.unlocked) {
      box.innerHTML = `<div class="sig-vault-form">
        <p class="sig-vault-text">Tus firmas están protegidas. Escribe tu contraseña para usarlas.</p>
        <div class="sig-save">
          <input type="password" class="num-input" id="sg-pw" placeholder="Contraseña" autocomplete="current-password">
          <button class="btn-primary btn-sm" id="sg-unlock" type="button">Desbloquear</button>
        </div>
        <p class="option-hint" id="sg-attempts">Quedan ${vault.attemptsLeft} intento(s): al agotarlos se eliminan todas las firmas guardadas.</p>
        <button class="btn-link" id="sg-forgot" type="button">Olvidé mi contraseña</button>
      </div>`;
      $('sg-unlock').addEventListener('click', onUnlock);
      $('sg-pw').addEventListener('keydown', e => { if (e.key === 'Enter') onUnlock(); });
      $('sg-forgot').addEventListener('click', onForgot);
      return;
    }

    box.innerHTML = `${library.length
      ? `<div class="sig-names">${library.map(s => `<div class="sig-row${s.id === active ? ' is-active' : ''}">
          <button class="sig-use" type="button" data-sig="${s.id}" title="Usar esta firma">${icon('sign', 14)} <span>${pageToolEscape(s.name)}</span></button>
          <button class="sig-del" type="button" data-del="${s.id}" title="Eliminar firma">${icon('close', 12)}</button>
        </div>`).join('')}</div>`
      : '<span class="file-empty">No hay firmas guardadas</span>'}
      <div class="option-row">
        <button class="btn-toggle" id="sg-lock" type="button">${iconLabel('lock', 'Bloquear', 14)}</button>
        <button class="btn-toggle" id="sg-change-open" type="button">${iconLabel('key', 'Cambiar contraseña', 14)}</button>
      </div>
      <p class="option-hint">${library.length
        ? (active ? 'Haz clic sobre la página para colocar la firma elegida; arrástrala para moverla y usa las esquinas para cambiar su tamaño.' : 'Elige una firma por su nombre para colocarla. No se muestra hasta que la coloques en el documento.')
        : 'Dibuja una firma o carga un PNG y ponle un nombre.'}
        Se bloquea sola tras ${vault.idleMinutes} min sin usarla.</p>`;

    box.querySelectorAll('[data-sig]').forEach(btn => btn.addEventListener('click', () => { active = btn.dataset.sig; renderVault(); }));
    box.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => onDelete(btn)));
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
      btn.textContent = 'Se eliminarán todas tus firmas. Pulsa de nuevo para confirmar';
      setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Olvidé mi contraseña'; } }, 5000);
      return;
    }
    await window.api.signerVaultReset();
    await refreshStatus();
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
    onState: () => { ctrl.syncUi(); syncAdjust(); },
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
    description: () => 'Dibuja tu firma o carga un PNG con transparencia, guárdala con un nombre y colócala con un clic sobre las páginas del PDF. Tus firmas se guardan cifradas y protegidas con contraseña: solo ves su nombre hasta que las colocas en el documento.',
    itemNoun: 'firma(s)',
    runLabel: 'Exportar firmado', doneTitle: 'Archivo firmado',
    pdfHint: 'Cada página se guarda como imagen dentro de un PDF, con la firma incrustada en la página.',
    infoIdle: 'Abre un PDF, elige una firma y haz clic sobre la página para colocarla.',
    removeLabel: 'Quitar firma', removeTitle: 'Quita la firma seleccionada',

    // ── Editor: firmas que se colocan con un clic y conservan su proporción ────
    editorMode: 'stamp', editorEmptyText: 'Selecciona un PDF para empezar a firmar',
    splitExport: true,
    previewTopHtml: SIGN_PANEL_HTML,
    setup: setupSignPanel,
  });
}
