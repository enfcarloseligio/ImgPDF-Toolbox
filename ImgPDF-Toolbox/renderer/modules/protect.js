// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/protect.js
// Descripción: Módulo «Proteger PDF»: cifra uno o varios PDFs con una contraseña de
//              permisos (obligatoria) y, si se desea, otra para abrirlos, y define qué se
//              permite hacer con el documento (imprimir, copiar, modificar, comentar).
//              Las contraseñas nunca se guardan; solo se recuerdan los permisos elegidos.
// ═════════════════════════════════════════════════════════════════════════════

async function renderProtect() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('protect', {
    permissions: { print: true, copy: false, modify: false, annotate: false },
  });
  let files = [], userPassword = '', ownerPassword = '';
  const permissions = { ...cfg.permissions };

  const PERMISSIONS = [
    { key: 'print',    label: 'Imprimir' },
    { key: 'copy',     label: 'Copiar texto e imágenes' },
    { key: 'modify',   label: 'Modificar y reorganizar páginas' },
    { key: 'annotate', label: 'Comentar y rellenar formularios' },
  ];

  // Campo de contraseña con botón Mostrar/Ocultar
  const passwordField = (id, placeholder) => `
    <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap">
      <input type="password" id="${id}" class="num-input" autocomplete="new-password"
        style="width:260px;text-align:left" placeholder="${placeholder}">
      <button class="btn-secondary btn-sm" data-toggle="${id}" type="button">${iconLabel('eye', 'Mostrar')}</button>
    </div>`;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');
  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('lock',22)} Proteger PDF</div>
    <p class="module-desc">Cifra tus PDFs con contraseña y decide qué se puede hacer con ellos. El archivo original no se modifica.</p>

    <div class="option-group">
      <label>Contraseña de permisos (obligatoria)</label>
      ${passwordField('protect-owner', 'Para cambiar permisos o quitar la protección')}
      <p class="option-hint">Quien la conozca podrá quitar la protección. Guárdala: no se puede recuperar.</p>
    </div>

    <div class="option-group">
      <label>Contraseña para abrir (opcional)</label>
      ${passwordField('protect-user', 'Déjala vacía para abrir sin contraseña')}
      <p class="option-hint">Si la defines, el PDF no se podrá abrir sin ella. Debe ser distinta de la de permisos.</p>
    </div>

    <div class="option-group wide">
      <label>Permitir a quien abra el PDF</label>
      <div class="field-row" id="protect-perms">
        ${PERMISSIONS.map(p => `
          <label class="check-row"><input type="checkbox" data-perm="${p.key}"${permissions[p.key] ? ' checked' : ''}> ${p.label}</label>
        `).join('')}
      </div>
      <p class="option-hint">Cifrado RC4 de 128 bits, el que ofrece Ghostscript. Los permisos los respetan los lectores de PDF habituales, pero no impiden que alguien con otras herramientas los ignore: para información sensible usa la contraseña para abrir.</p>
      <div class="summary-box" id="protect-check" style="margin-top:0.25rem"></div>
    </div>

    ${fileZoneHtml({ zone: 'zone-protect', pick: 'pick-protect', clear: 'clear-protect', badge: 'protect-badge', list: 'protect-list', kind: 'pdf', multiple: true })}

    ${outputDirRow('protect')}

    <div class="btn-row">
      <button class="btn-primary" id="run-protect" disabled style="width:auto">Proteger PDFs</button>
      <button class="btn-danger"  id="cancel-protect" style="display:none;width:auto">Cancelar</button>
    </div>
    <div class="progress-panel" id="protect-progress"></div>
    <div id="protect-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Contraseñas ──────────────────────────────────────────────────────────────
  ws.querySelectorAll('[data-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.toggle);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.innerHTML = input.type === 'password' ? iconLabel('eye', 'Mostrar') : iconLabel('eye-off', 'Ocultar');
  }));

  document.getElementById('protect-owner').addEventListener('input', e => { ownerPassword = e.target.value; updateRun(); });
  document.getElementById('protect-user').addEventListener('input',  e => { userPassword  = e.target.value; updateRun(); });

  // ── Permisos ─────────────────────────────────────────────────────────────────
  ws.querySelectorAll('[data-perm]').forEach(box => box.addEventListener('change', () => {
    permissions[box.dataset.perm] = box.checked;
    saveModuleConfig('protect', { permissions: { ...permissions } });
  }));

  // ── Lista de archivos ────────────────────────────────────────────────────────
  const onRemove = f => {
    files = files.filter(x => x !== f);
    renderFileList('protect-list', files, onRemove);
    updateRun();
  };

  const addFiles = async (picked, index) => {
    if (!picked.length) return;
    await checkDefaultOutputDir(picked[0], 'protect-path');
    const dups = picked.filter(f => files.includes(f));
    files = insertAt(files, picked.filter(f => !files.includes(f)), index);
    renderFileList('protect-list', files, onRemove);
    updateRun();
    if (dups.length) notify.warning(`${dups.length} archivo(s) ya estaban en la lista.`);
  };

  // ── Selección de archivos y carpeta de salida ────────────────────────────────
  document.getElementById('pick-protect').addEventListener('click', async () => addFiles(await pickFiles('pdf')));

  document.getElementById('clear-protect').addEventListener('click', () => {
    files = [];
    renderFileList('protect-list', files, onRemove);
    document.getElementById('protect-result').innerHTML = '';
    updateRun();
  });

  document.getElementById('protect-pick').addEventListener('click', () => pickOutputDir('protect-path').then(updateRun));
  bindDragDrop('zone-protect', FILE_KINDS.pdf.extensions, addFiles);

  // ── Validación y estado del botón de ejecución ───────────────────────────────
  function passwordProblem() {
    if (!ownerPassword) return 'Escribe la contraseña de permisos.';
    if (userPassword && userPassword === ownerPassword) return 'La contraseña para abrir debe ser distinta de la de permisos.';
    return '';
  }

  function updateRun() {
    const problem = passwordProblem();
    const check = document.getElementById('protect-check');
    check.innerHTML = problem
      ? `<span style="color:var(--error)">${iconLabel('alert', problem, 14)}</span>`
      : iconLabel('check-circle', userPassword ? 'Se pedirá contraseña para abrir el PDF.' : 'El PDF se abrirá sin contraseña, con los permisos elegidos.', 14);
    document.getElementById('run-protect').disabled = !(files.length && state.outputDir && !problem && !state.isProcessing);
    document.getElementById('clear-protect').style.display = files.length ? 'inline-block' : 'none';
    document.getElementById('protect-badge').textContent   = fileCountText(files.length, 'pdf');
  }
  updateRun();

  // ── Cancelación y ejecución ──────────────────────────────────────────────────
  document.getElementById('cancel-protect').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando protección...');
  });

  document.getElementById('run-protect').addEventListener('click', async () => {
    if (passwordProblem()) return;
    setProcessing(true);
    const btn = document.getElementById('run-protect'), cancel = document.getElementById('cancel-protect');
    btn.disabled = true; btn.textContent = 'Protegiendo...';
    cancel.style.display = 'inline-block';
    document.getElementById('protect-result').innerHTML = '';

    const res = await runWithProgress('protect', 'protect-progress', () => window.api.protectPdf({
      files, userPassword, ownerPassword, permissions: { ...permissions }, outputDir: state.outputDir,
    }));
    window.api.playBeep();

    const ok = res.filter(r => r.ok), err = res.filter(r => !r.ok);
    document.getElementById('protect-result').innerHTML =
      (ok.length  ? resultBox('success', `${ok.length} PDF(s) protegido(s)`, ok.map(r => `${icon('lock',14)} ${basename(r.out)}`), true) : '') +
      (err.length ? resultBox('error',   `${err.length} error(es)`, err.map(r => `${basename(r.file)}: ${r.error}`)) : '');

    if (ok.length)  notify.success(`${ok.length} PDF(s) protegido(s) correctamente.`);
    if (err.length) notify.error(`${err.length} archivo(s) no se pudieron proteger.`);

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Proteger PDFs';
    cancel.style.display = 'none';
    updateRun();
  });
}
