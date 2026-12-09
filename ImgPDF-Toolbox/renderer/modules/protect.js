// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/protect.js
// Descripción: Módulo «Bloquear PDF»: cifra uno o varios PDFs con una contraseña de
//              permisos (obligatoria) y, si se desea, otra para abrirlos, y define qué se
//              permite hacer con el documento (imprimir, copiar, modificar, comentar).
//              Las contraseñas nunca se guardan; solo se recuerdan los permisos elegidos.
// ═════════════════════════════════════════════════════════════════════════════

async function renderProtect(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('protect', {
    permissions: { print: true, copy: false, modify: false, annotate: false },
  });
  let files = [], userPassword = '', ownerPassword = '';
  const permissions = { ...cfg.permissions };
  const pdfInfoCache = new Map();

  const PERMISSIONS = [
    { key: 'print',    label: 'Imprimir' },
    { key: 'copy',     label: 'Copiar texto e imágenes' },
    { key: 'modify',   label: 'Modificar y reorganizar páginas' },
    { key: 'annotate', label: 'Comentar y rellenar formularios' },
  ];

  const PERM_PRESETS = [
    { id: 'readonly', label: 'Solo lectura',                    perms: { print: false, copy: false, modify: false, annotate: false } },
    { id: 'print',    label: 'Permitir imprimir (recomendado)', perms: { print: true,  copy: false, modify: false, annotate: false } },
    { id: 'review',   label: 'Imprimir y comentar',             perms: { print: true,  copy: false, modify: false, annotate: true  } },
    { id: 'noedit',   label: 'Todo excepto modificar',          perms: { print: true,  copy: true,  modify: false, annotate: true  } },
  ];

  // Evalúa la fortaleza de una contraseña solo por longitud y variedad, sin almacenarla
  function passwordStrength(pw) {
    if (!pw) return null;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (pw.length < 6 || score <= 1) return { cls: 'is-weak',   text: 'Fortaleza: débil (usa al menos 8 caracteres)' };
    if (score <= 3)                  return { cls: 'is-medium', text: 'Fortaleza: media (combina mayúsculas, números o símbolos)' };
    return { cls: 'is-strong', text: 'Fortaleza: fuerte' };
  }

  // Campo de contraseña con botón Mostrar/Ocultar e indicador de fortaleza
  const passwordField = (id, placeholder, labelText) => `
    <div class="lock-pw-row">
      <input type="password" id="${id}" class="num-input lock-pw-input" autocomplete="new-password"
        placeholder="${placeholder}">
      <button class="btn-secondary btn-sm lock-pw-toggle" data-toggle="${id}" type="button"
        aria-pressed="false" aria-label="Mostrar ${labelText}">${iconLabel('eye', 'Mostrar')}</button>
    </div>
    <div class="lock-strength" id="${id}-strength" aria-live="polite" hidden></div>`;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('lock', 22)} Bloquear PDF</div>
    <p class="module-desc">Cifra tus PDFs con contraseña y decide qué se puede hacer con ellos. El archivo original no se modifica.</p>

    <div class="option-group">
      <label for="protect-owner">Contraseña de permisos (obligatoria)</label>
      ${passwordField('protect-owner', 'Para cambiar permisos o quitar el bloqueo', 'contraseña de permisos')}
      <p class="option-hint">Quien la conozca podrá cambiar permisos o quitar el bloqueo. Guárdala: no se puede recuperar.</p>
    </div>

    <div class="option-group">
      <label for="protect-user">Contraseña para abrir (opcional, recomendada para datos sensibles)</label>
      ${passwordField('protect-user', 'Déjala vacía para abrir sin contraseña', 'contraseña para abrir')}
      <p class="option-hint">Si la defines, nadie podrá abrir el PDF sin ella. Debe ser distinta de la de permisos.</p>
    </div>

    <div class="option-group wide">
      <label>Permitir a quien abra el PDF</label>
      <div class="lock-presets" id="protect-presets" role="group" aria-label="Atajos de permisos">
        ${PERM_PRESETS.map(p => `
          <button type="button" class="lock-preset-btn" data-preset="${p.id}">${p.label}</button>
        `).join('')}
      </div>
      <div class="field-row lock-perms-row" id="protect-perms">
        ${PERMISSIONS.map(p => `
          <label class="check-row"><input type="checkbox" data-perm="${p.key}"${permissions[p.key] ? ' checked' : ''}> ${p.label}</label>
        `).join('')}
      </div>
      <div class="lock-scope-note">
        ${icon('info', 14)}
        <span><strong>Qué protege y qué no:</strong> el cifrado es RC4 de 128 bits (el máximo que ofrece Ghostscript). Los permisos los respetan los lectores habituales, pero otras herramientas pueden ignorarlos: para información confidencial, define siempre la <strong>contraseña para abrir</strong>.</span>
      </div>
    </div>

    <div class="lock-files-wrap">
      ${fileZoneHtml({ zone: 'zone-protect', pick: 'pick-protect', clear: 'clear-protect', badge: 'protect-badge', list: 'protect-list', kind: 'pdf', multiple: true })}
      <div class="lock-warn" id="lock-warn" role="alert" hidden></div>
    </div>

    ${outputDirRow('protect')}

    <div class="summary-box lock-summary" id="protect-check" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-protect" type="button" disabled style="width:auto">Bloquear PDFs</button>
      <button class="btn-danger"  id="cancel-protect" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="lock-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="protect-progress" role="status" aria-live="polite"></div>
    <div id="protect-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Contraseñas ──────────────────────────────────────────────────────────────
  function paintStrength(id, value) {
    const el = document.getElementById(`${id}-strength`);
    const st = passwordStrength(value);
    if (!st) { el.hidden = true; el.textContent = ''; el.className = 'lock-strength'; return; }
    el.hidden = false;
    el.className = `lock-strength ${st.cls}`;
    el.textContent = st.text;
  }

  ws.querySelectorAll('[data-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.toggle);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.innerHTML = show ? iconLabel('eye-off', 'Ocultar') : iconLabel('eye', 'Mostrar');
  }));

  document.getElementById('protect-owner').addEventListener('input', e => {
    ownerPassword = e.target.value;
    paintStrength('protect-owner', ownerPassword);
    updateRun();
  });
  document.getElementById('protect-user').addEventListener('input', e => {
    userPassword = e.target.value;
    paintStrength('protect-user', userPassword);
    updateRun();
  });

  // ── Permisos y atajos ────────────────────────────────────────────────────────
  function syncPresets() {
    ws.querySelectorAll('[data-preset]').forEach(btn => {
      const preset = PERM_PRESETS.find(p => p.id === btn.dataset.preset);
      const match = preset && PERMISSIONS.every(k => Boolean(permissions[k.key]) === Boolean(preset.perms[k.key]));
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-pressed', String(match));
    });
  }

  ws.querySelectorAll('[data-preset]').forEach(btn => btn.addEventListener('click', () => {
    const preset = PERM_PRESETS.find(p => p.id === btn.dataset.preset);
    if (!preset) return;
    PERMISSIONS.forEach(p => {
      permissions[p.key] = preset.perms[p.key];
      const box = ws.querySelector(`[data-perm="${p.key}"]`);
      if (box) box.checked = permissions[p.key];
    });
    saveModuleConfig('protect', { permissions: { ...permissions } });
    syncPresets();
    updateRun();
  }));

  ws.querySelectorAll('[data-perm]').forEach(box => box.addEventListener('change', () => {
    permissions[box.dataset.perm] = box.checked;
    saveModuleConfig('protect', { permissions: { ...permissions } });
    syncPresets();
    updateRun();
  }));
  syncPresets();

  // ── Lista de archivos e inspección de PDFs ───────────────────────────────────
  function renderLockList() {
    const list = document.getElementById('protect-list');
    const warn = document.getElementById('lock-warn');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      warn.hidden = true;
      warn.innerHTML = '';
      return;
    }

    const blocked = [];
    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let badge = `<span class="mg-meta mg-meta-loading">Leyendo...</span>`;
      if (info) {
        if (info.ok) {
          const parts = [];
          if (info.pages) parts.push(`${info.pages} ${info.pages === 1 ? 'página' : 'páginas'}`);
          if (info.bytes) parts.push(formatBytes(info.bytes));
          badge = `<span class="mg-meta mg-meta-ok">${parts.join(' · ')}</span>`;
        } else {
          blocked.push(f);
          badge = `<span class="mg-meta mg-meta-err">${icon('lock', 11)} Protegido o dañado</span>`;
        }
      }
      return `<div class="file-item" data-index="${i}">
        <span class="file-name" title="${escapeHtml(f)}">${icon('file', 14)} ${escapeHtml(basename(f))}</span>
        ${badge}
        <button class="file-remove" type="button" data-remove="${i}" aria-label="Quitar ${escapeHtml(basename(f))}">${icon('x', 13)}</button>
      </div>`;
    }).join('');

    list.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => onRemove(files[Number(btn.dataset.remove)]));
    });

    if (blocked.length) {
      warn.hidden = false;
      warn.innerHTML = `<span>${icon('alert', 14)} ${blocked.length === 1 ? '1 PDF ya está protegido o dañado' : `${blocked.length} PDFs ya están protegidos o dañados`}. Desbloquéalo antes si quieres cambiar su contraseña o permisos.</span>
        <button type="button" class="btn-secondary btn-sm" id="lock-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 13)}</button>`;
      document.getElementById('lock-goto-unlock')?.addEventListener('click', () =>
        goToModule('pdf-tools', 'unlock', { files: blocked }));
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }
  }

  async function inspectFiles(list) {
    for (const f of list) {
      if (pdfInfoCache.has(f)) continue;
      try {
        const info = await window.api.getPdfInfo(f);
        pdfInfoCache.set(f, info?.ok ? info : { ok: false });
      } catch {
        pdfInfoCache.set(f, { ok: false });
      }
      renderLockList();
      updateRun();
    }
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderLockList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'protect-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderLockList();
    updateRun();
    inspectFiles(added);
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-protect').addEventListener('click', async () => addFiles(await pickFiles('pdf')));

  document.getElementById('clear-protect').addEventListener('click', () => {
    files = [];
    renderLockList();
    document.getElementById('protect-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('protect-pick').addEventListener('click', () => pickOutputDir('protect-path').then(updateRun));
  bindDragDrop('zone-protect', FILE_KINDS.pdf.extensions, addFiles);

  // ── Validación, resumen y estado del botón de ejecución ──────────────────────
  function passwordProblem() {
    if (!ownerPassword) return 'Escribe la contraseña de permisos para continuar.';
    if (userPassword && userPassword === ownerPassword) return 'La contraseña para abrir debe ser distinta de la de permisos.';
    return '';
  }

  function activePermNames() {
    const names = PERMISSIONS.filter(p => permissions[p.key]).map(p => p.label.toLowerCase());
    return names.length ? `permitiendo ${names.join(', ')}` : 'en modo solo lectura';
  }

  function runLabel() {
    if (!files.length) return 'Bloquear PDFs';
    return files.length === 1 ? 'Bloquear 1 PDF' : `Bloquear ${files.length} PDFs`;
  }

  function updateRun() {
    const problem = passwordProblem();
    const check = document.getElementById('protect-check');
    const hint = document.getElementById('lock-hint');
    const btn = document.getElementById('run-protect');

    if (problem) {
      check.innerHTML = `<span class="lock-err-msg">${iconLabel('alert', problem, 14)}</span>`;
    } else if (!files.length) {
      check.innerHTML = `<span class="lock-pending-msg">${iconLabel('info', 'Agrega uno o varios PDFs para ver el resumen de salida (-protegido.pdf).', 14)}</span>`;
    } else {
      const pages = files.reduce((n, f) => n + (pdfInfoCache.get(f)?.pages || 0), 0);
      const pagesTxt = pages ? ` (${pages} ${pages === 1 ? 'página' : 'páginas'})` : '';
      const openTxt = userPassword
        ? 'Se pedirá contraseña para abrir'
        : 'Se abrirá sin contraseña';
      check.innerHTML = iconLabel('check-circle',
        `${files.length === 1 ? '1 PDF' : `${files.length} PDFs`}${pagesTxt}: ${openTxt}, ${activePermNames()}. Salida con terminación -protegido.pdf.`, 14);
    }

    btn.disabled = !(files.length && state.outputDir && !problem && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = runLabel();
    document.getElementById('clear-protect').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('protect-badge').textContent   = fileCountText(files.length, 'pdf');

    if (state.isProcessing) hint.textContent = '';
    else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
    else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
    else if (problem) hint.textContent = problem;
    else hint.textContent = '';
  }
  renderLockList();
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-protect').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando bloqueo...');
  });

  document.getElementById('run-protect').addEventListener('click', async () => {
    if (passwordProblem()) return;
    setProcessing(true);
    const btn = document.getElementById('run-protect'), cancel = document.getElementById('cancel-protect');
    btn.disabled = true; btn.textContent = 'Bloqueando...';
    cancel.style.display = 'inline-block';
    document.getElementById('protect-result').innerHTML = '';

    const res = await runWithProgress('protect', 'protect-progress', () => window.api.protectPdf({
      files, userPassword, ownerPassword, permissions: { ...permissions }, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    document.getElementById('protect-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) bloqueado(s)`, ok.map(r => `${icon('lock', 14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`${ok.length} PDF(s) bloqueado(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) no se pudieron bloquear.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = runLabel();
    cancel.style.display = 'none';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);
}
