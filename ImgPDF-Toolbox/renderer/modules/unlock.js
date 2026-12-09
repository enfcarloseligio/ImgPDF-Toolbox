// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/unlock.js
// Descripción: Módulo «Desbloquear PDF»: elimina restricciones de propietario o abre
//              documentos con una contraseña conocida.
// ═════════════════════════════════════════════════════════════════════════════

async function renderUnlock(ctx = {}) {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('unlock', { mode: 'owner' });
  let files = [], password = '', mode = cfg.mode;
  const pdfInfoCache = new Map();

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('unlock', 22)} Desbloquear PDF</div>
    <p class="module-desc">Quita restricciones de impresión, copia o edición, o abre PDFs con contraseña conocida y guarda una copia sin bloqueo. El archivo original no se modifica.</p>

    <div class="unl-responsible">
      ${icon('alert', 14)}
      <span><strong>Uso responsable:</strong> utiliza esta herramienta únicamente en documentos de tu propiedad o con autorización expresa.</span>
    </div>

    <div class="option-group wide">
      <label>Tipo de desbloqueo</label>
      <div class="option-row" id="unlock-mode-row"></div>
      <p class="option-hint" id="unlock-hint"></p>
    </div>

    <div class="option-group wide" id="password-section" style="display:none">
      <label for="unlock-password">Contraseña del documento</label>
      <div class="unl-pw-row">
        <input type="password" id="unlock-password" class="num-input unl-pw-input"
          autocomplete="off" placeholder="Escribe la contraseña para abrir...">
        <button class="btn-secondary btn-sm unl-pw-toggle" id="toggle-pw" type="button"
          aria-pressed="false" aria-label="Mostrar contraseña">${iconLabel('eye', 'Mostrar')}</button>
      </div>
      <p class="option-hint">Se usa la misma contraseña para todos los PDFs de la lista. Si tus archivos tienen contraseñas distintas, desbloquéalos por separado. Si la contraseña no coincide, el archivo fallará y podrás volver a intentarlo.</p>
    </div>

    <div class="unl-files-wrap">
      ${fileZoneHtml({ zone: 'zone-unlock', pick: 'pick-unlock', clear: 'clear-unlock', badge: 'unlock-badge', list: 'unlock-list', kind: 'pdf', multiple: true })}
      <div class="unl-notice" id="unl-notice" role="status" aria-live="polite" hidden></div>
    </div>

    ${outputDirRow('unlock')}

    <div class="summary-box unl-summary" id="unl-summary" aria-live="polite"></div>

    <div class="btn-row">
      <button class="btn-primary" id="run-unlock" type="button" disabled style="width:auto">Desbloquear PDFs</button>
      <button class="btn-danger"  id="cancel-unlock" type="button" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="unl-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="unlock-progress" role="status" aria-live="polite"></div>
    <div id="unlock-result" aria-live="polite"></div>
  </div>`;
  organizeModule(ws);

  // ── Opciones de configuración ────────────────────────────────────────────────
  const hints = {
    owner:    'Para PDFs que abren sin pedir contraseña, pero impiden imprimir, copiar o editar.',
    password: 'Para PDFs que piden contraseña al abrirlos. Guarda una copia limpia sin restricciones.',
  };

  function setMode(val, persist = true) {
    mode = val;
    if (persist) saveModuleConfig('unlock', { mode: val });
    ws.querySelectorAll('#unlock-mode-row .opt-btn').forEach(b => {
      const active = b.dataset.val === val;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    updateHint();
  }

  function updateHint() {
    document.getElementById('unlock-hint').textContent = hints[mode];
    document.getElementById('password-section').style.display = mode === 'password' ? '' : 'none';
    renderUnlockList();
    updateRun();
  }

  optButtons(document.getElementById('unlock-mode-row'), [
    { icon: 'lock', label: 'Quitar restricciones (sin contraseña)', value: 'owner'    },
    { icon: 'key',  label: 'Abrir con contraseña conocida',         value: 'password' },
  ], mode, val => {
    mode = val;
    saveModuleConfig('unlock', { mode: val });
    updateHint();
  });

  // ── Campo de contraseña ──────────────────────────────────────────────────────
  document.getElementById('toggle-pw').addEventListener('click', () => {
    const input = document.getElementById('unlock-password');
    const btn   = document.getElementById('toggle-pw');
    const show  = input.type === 'password';
    input.type  = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.innerHTML = show ? iconLabel('eye-off', 'Ocultar') : iconLabel('eye', 'Mostrar');
  });

  document.getElementById('unlock-password').addEventListener('input', e => {
    password = e.target.value;
    updateRun();
  });

  // ── Lista de archivos e inspección de PDFs ───────────────────────────────────
  function renderUnlockList() {
    const list = document.getElementById('unlock-list');
    const notice = document.getElementById('unl-notice');
    if (!files.length) {
      list.innerHTML = fileEmptyHtml('pdf');
      notice.hidden = true;
      notice.innerHTML = '';
      return;
    }

    let needPassword = 0;
    list.innerHTML = files.map((f, i) => {
      const info = pdfInfoCache.get(f);
      let badge = `<span class="mg-meta mg-meta-loading">Revisando...</span>`;
      if (info) {
        if (info.ok) {
          const parts = [];
          if (info.pages) parts.push(`${info.pages} ${info.pages === 1 ? 'página' : 'páginas'}`);
          if (info.bytes) parts.push(formatBytes(info.bytes));
          parts.push('Abre sin contraseña');
          badge = `<span class="mg-meta mg-meta-ok">${parts.join(' · ')}</span>`;
        } else {
          needPassword++;
          badge = `<span class="mg-meta unl-meta-locked">${icon('key', 11)} Pide contraseña (o dañado)</span>`;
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

    if (needPassword > 0 && mode === 'owner') {
      notice.hidden = false;
      notice.innerHTML = `<span>${icon('key', 14)} ${needPassword === 1 ? '1 PDF pide contraseña para abrir' : `${needPassword} PDFs piden contraseña para abrir`} (o está dañado). Para abrirlo necesitas escribir su contraseña.</span>
        <button type="button" class="btn-secondary btn-sm" id="unl-switch-pw">${iconLabel('key', 'Usar contraseña conocida', 13)}</button>`;
      document.getElementById('unl-switch-pw')?.addEventListener('click', () => {
        setMode('password');
        document.getElementById('unlock-password')?.focus();
      });
    } else if (needPassword > 0 && mode === 'password') {
      notice.hidden = false;
      notice.innerHTML = `<span>${icon('info', 14)} ${needPassword === 1 ? '1 PDF listo' : `${needPassword} PDFs listos`} para desbloquear con contraseña conocida.</span>`;
    } else {
      notice.hidden = true;
      notice.innerHTML = '';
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
      renderUnlockList();
      updateRun();
    }
  }

  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderUnlockList();
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'unlock-path');
    const dups = picked.filter(f => files.includes(f));
    const added = picked.filter(f => !files.includes(f));
    files = insertAt(files, added, index);
    renderUnlockList();
    updateRun();
    inspectFiles(added);
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-unlock').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    addFiles(picked);
  });

  document.getElementById('clear-unlock').addEventListener('click', () => {
    files = [];
    renderUnlockList();
    document.getElementById('unlock-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('unlock-pick').addEventListener('click', () =>
    pickOutputDir('unlock-path').then(updateRun));
  bindDragDrop('zone-unlock', FILE_KINDS['pdf'].extensions, addFiles);

  // ── Resumen y estado del botón de ejecución ──────────────────────────────────
  function runLabel() {
    if (!files.length) return 'Desbloquear PDFs';
    return files.length === 1 ? 'Desbloquear 1 PDF' : `Desbloquear ${files.length} PDFs`;
  }

  function updateRun() {
    const passwordOk = mode === 'owner' || (mode === 'password' && password.trim().length > 0);
    const btn = document.getElementById('run-unlock');
    const summary = document.getElementById('unl-summary');
    const hint = document.getElementById('unl-hint');

    btn.disabled = !(files.length && state.outputDir && passwordOk && !state.isProcessing);
    if (!state.isProcessing) btn.textContent = runLabel();
    document.getElementById('clear-unlock').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('unlock-badge').textContent   = fileCountText(files.length, 'pdf');

    if (!files.length) {
      summary.innerHTML = `<span class="unl-pending-msg">${iconLabel('info', 'Agrega uno o varios PDFs para ver el resumen de salida (-desbloqueado.pdf).', 14)}</span>`;
    } else if (!passwordOk) {
      summary.innerHTML = `<span class="unl-err-msg">${iconLabel('alert', 'Escribe la contraseña del documento para continuar.', 14)}</span>`;
    } else {
      const modeTxt = mode === 'password' ? 'con contraseña conocida' : 'quitando restricciones de propietario';
      summary.innerHTML = iconLabel('check-circle',
        `Se desbloqueará${files.length === 1 ? ' 1 PDF' : `n ${files.length} PDFs`} ${modeTxt}. Salida con terminación -desbloqueado.pdf.`, 14);
    }

    if (state.isProcessing) hint.textContent = '';
    else if (!files.length) hint.textContent = 'Agrega al menos un PDF para continuar.';
    else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida para continuar.';
    else if (!passwordOk) hint.textContent = 'Escribe la contraseña del documento para continuar.';
    else hint.textContent = '';
  }

  updateHint();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-unlock').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando desbloqueo...');
  });

  document.getElementById('run-unlock').addEventListener('click', async () => {
    if (mode === 'password' && !password.trim()) {
      notify.warning('Ingresa la contraseña del documento.');
      return;
    }
    setProcessing(true);
    const btn = document.getElementById('run-unlock'), cancel = document.getElementById('cancel-unlock');
    btn.disabled = true; btn.textContent = 'Desbloqueando...';
    cancel.style.display = 'inline-block';
    document.getElementById('unlock-result').innerHTML = '';

    const res = await runWithProgress('unlock', 'unlock-progress', () => window.api.unlockPdf({
      files,
      password: mode === 'password' ? password : '',
      outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    document.getElementById('unlock-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) desbloqueado(s)`, ok.map(r => `${icon('file', 14)} ${escapeHtml(basename(r.out))}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${escapeHtml(basename(r.file))}: ${escapeHtml(r.error)}`)) : '');

    if (ok.length)  notify.success(`${ok.length} PDF(s) desbloqueado(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) fallaron. Verifica la contraseña o si el PDF está dañado.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = runLabel();
    cancel.style.display = 'none';
    updateRun();
  });

  if (ctx.files?.length) addFiles(ctx.files);
}
