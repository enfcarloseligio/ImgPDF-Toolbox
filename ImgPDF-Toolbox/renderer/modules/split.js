// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/split.js
// Descripción: Módulo «Separar PDF»: extrae páginas individuales, bloques de páginas o
//              rangos personalizados de un documento, con vista previa de nombres de salida
//              y validación en vivo de rangos.
// ═════════════════════════════════════════════════════════════════════════════

async function renderSplit() {
  // ── Estado y configuración del módulo ────────────────────────────────────────
  const cfg = await loadModuleConfig('split', { mode: 'individual', blockSize: 5 });
  const validModes = ['individual', 'block', 'custom'];
  let file = null, totalPages = 0, fileError = false, analyzing = false;
  let mode = validModes.includes(cfg.mode) ? cfg.mode : 'individual';
  let blockSize = Math.max(1, parseInt(cfg.blockSize, 10) || 5);
  let customRanges = '';
  let rangesTouched = false;

  // ── Plantilla de la interfaz ─────────────────────────────────────────────────
  const ws = document.getElementById('workspace');

  ws.innerHTML = `<div class="module">
    <div class="module-title">${icon('scissors',22)} Separar PDF</div>
    <p class="module-desc">Divide un PDF en varios archivos: una página por archivo, bloques de tamaño fijo o los rangos que indiques. El archivo original no se modifica.</p>

    <div class="sp-files-wrap" data-step="files">
      ${fileZoneHtml({ zone: 'zone-spl', pick: 'pick-split', clear: 'clear-split', list: 'split-file', kind: 'pdf', multiple: false })}
      <div class="sp-warn" id="split-warn" role="alert" hidden></div>
    </div>

    <!-- Configuración, salida y acciones: visibles desde el inicio, como en el resto de herramientas -->
    <div class="option-group wide">
      <label>Modo de separación</label>
      <div class="option-row" id="mode-row"></div>
    </div>
    <div id="mode-opts"></div>
    <div class="summary-box sp-summary" id="split-summary" aria-live="polite"></div>
    ${outputDirRow('spl')}
    <div class="btn-row">
      <button class="btn-primary" id="run-split"    disabled style="width:auto">Separar PDF</button>
      <button class="btn-danger"  id="cancel-split" style="display:none;width:auto">Cancelar</button>
      <span class="action-hint" id="spl-action-hint" aria-live="polite"></span>
    </div>
    <div class="progress-panel" id="split-progress"></div>
    <div id="split-result"></div>
  </div>`;
  organizeModule(ws);

  // ── Utilidades de formato y validación ───────────────────────────────────────
  const pad = (n, len) => String(n).padStart(len, '0');
  const baseName = () => (file ? basename(file).replace(/\.pdf$/i, '') : 'documento');

  // Normaliza espacios alrededor de guiones (ej. «1 - 3, 5» → «1-3, 5») para el motor IPC
  function normalizeRangesText(raw) {
    return String(raw || '')
      .split(',')
      .map(s => s.trim().replace(/\s*-\s*/g, '-'))
      .filter(Boolean)
      .join(', ');
  }

  // Analiza los rangos escritos y separa escritura incompleta de errores reales
  function parseCustomRanges(raw, maxPages, isFocused) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      return { ok: false, incomplete: isFocused && !rangesTouched, message: 'Escribe al menos una página o rango (por ejemplo: 1-3, 5, 8-10).' };
    }
    const rawParts = trimmed.split(',').map(s => s.trim().replace(/\s*-\s*/g, '-'));
    const trailingSep = /[,-]\s*$/.test(trimmed);
    const parts = rawParts.filter(Boolean);

    if (!parts.length) {
      return { ok: false, incomplete: true, message: 'Escribe un número de página o un rango como 1-5.' };
    }

    // Si el usuario está escribiendo «1-» o «1-3, » y aún no sale del campo, avisar sin error rojo
    if (isFocused && trailingSep) {
      const prefix = rawParts.slice(0, -1).filter(Boolean);
      const prefixBad = prefix.find(p => !/^\d+(-\d+)?$/.test(p));
      if (!prefixBad) {
        return { ok: false, incomplete: true, message: 'Termina de escribir el rango (por ejemplo: 1-5, 8)…' };
      }
    }

    const bad = parts.filter(p => !/^\d+(-\d+)?$/.test(p));
    if (bad.length) {
      return {
        ok: false,
        incomplete: false,
        message: `Formato inválido en «${bad.join(', ')}». Usa números sueltos (5) o rangos con guion (1-10) separados por comas.`,
      };
    }

    const parsed = parts.map(p => {
      const [first, last = first] = p.split('-').map(Number);
      return { raw: p, first, last };
    });

    const inverted = parsed.filter(r => r.first < 1 || r.last < r.first);
    if (inverted.length) {
      return {
        ok: false,
        incomplete: false,
        message: `Rango invertido o con página 0: «${inverted.map(r => r.raw).join(', ')}». La primera página debe ser menor o igual que la final.`,
      };
    }

    if (maxPages > 0) {
      const over = parsed.filter(r => r.last > maxPages);
      if (over.length) {
        return {
          ok: false,
          incomplete: false,
          message: `Fuera del documento: «${over.map(r => r.raw).join(', ')}». Este PDF tiene ${maxPages} ${maxPages === 1 ? 'página' : 'páginas'} (del 1 al ${maxPages}).`,
        };
      }
    }

    return { ok: true, incomplete: false, ranges: parsed, normalized: parts.join(', ') };
  }

  // Genera la vista previa de archivos de salida (fiel a src/ipc-pdf-ops.js)
  function buildPreviewItems(pagesCount, sampleName, ranges) {
    const items = [];
    if (mode === 'individual') {
      for (let i = 1; i <= pagesCount; i++) {
        items.push({ name: `${sampleName}-pag${pad(i, 3)}.pdf`, desc: `pág. ${i}` });
      }
    } else if (mode === 'block') {
      const size = Math.max(1, blockSize || 1);
      let block = 1;
      for (let i = 1; i <= pagesCount; i += size) {
        const end = Math.min(i + size - 1, pagesCount);
        items.push({
          name: `${sampleName}-bloque${pad(block, 2)}.pdf`,
          desc: i === end ? `pág. ${i}` : `págs. ${i}–${end}`,
        });
        block++;
      }
    } else if (ranges?.length) {
      ranges.forEach((r, idx) => {
        items.push({
          name: `${sampleName}-parte${pad(idx + 1, 2)}.pdf`,
          desc: r.first === r.last ? `pág. ${r.first}` : `págs. ${r.first}–${r.last}`,
        });
      });
    }
    return items;
  }

  function renderPreviewChips(items) {
    if (!items.length) return '';
    const chipHtml = it =>
      `<span class="sp-chip" title="${escapeAttr(it.name)}">${icon('file', 12)} <span>${escapeHtml(it.name)}</span> <small>(${escapeHtml(it.desc)})</small></span>`;
    if (items.length <= 4) {
      return `<div class="sp-chips">${items.map(chipHtml).join('')}</div>`;
    }
    const hiddenCount = items.length - 4;
    return `<div class="sp-chips">
      ${chipHtml(items[0])}
      ${chipHtml(items[1])}
      ${chipHtml(items[2])}
      <span class="sp-chip-more">… +${hiddenCount} más …</span>
      ${chipHtml(items[items.length - 1])}
    </div>`;
  }

  // ── Selección de la carpeta de salida ────────────────────────────────────────
  document.getElementById('spl-pick').addEventListener('click', () =>
    pickOutputDir('spl-path').then(updateSummary)
  );

  // ── Modo de separación ───────────────────────────────────────────────────────
  optButtons(document.getElementById('mode-row'), [
    { label: 'Página por página', value: 'individual' },
    { label: 'Bloques fijos',     value: 'block'      },
    { label: 'Rangos múltiples',  value: 'custom'     },
  ], mode, v => {
    mode = v;
    rangesTouched = false;
    saveModuleConfig('split', { mode });
    renderOpts();
    updateSummary();
  });

  renderOpts();
  updateSummary();

  // ── Reset completo ──────────────────────────────────────────────────────────
  function reset() {
    file = null; totalPages = 0; fileError = false; analyzing = false;
    document.getElementById('split-file').innerHTML = fileEmptyHtml('pdf');
    document.getElementById('clear-split').style.display = 'none';
    document.getElementById('split-result').innerHTML = '';
    const warn = document.getElementById('split-warn');
    if (warn) { warn.hidden = true; warn.innerHTML = ''; }
    renderOpts();
    updateSummary();
  }

  // ── Cargar y analizar PDF ───────────────────────────────────────────────────
  async function loadFile(path) {
    file = path;
    totalPages = 0;
    fileError = false;
    analyzing = true;
    await checkDefaultOutputDir(file, 'spl-path');
    document.getElementById('clear-split').style.display = 'inline-block';
    document.getElementById('split-result').innerHTML = '';
    const warn = document.getElementById('split-warn');
    if (warn) { warn.hidden = true; warn.innerHTML = ''; }

    document.getElementById('split-file').innerHTML = `
      <div class="file-item">
        <span class="file-name" title="${escapeAttr(file)}">${icon('file',14)} ${escapeHtml(basename(file))}</span>
        <span class="sp-pages-badge" id="calc-pages" style="color:var(--warning-text)">${iconLabel('loader', 'Analizando páginas...', 14)}</span>
        <button class="file-remove" id="rm-split" type="button" title="Quitar" aria-label="Quitar ${escapeAttr(basename(file))}">${icon('close',14)}</button>
      </div>`;
    document.getElementById('rm-split').addEventListener('click', reset);
    updateSummary();

    const info = await window.api.getPdfInfo(file);
    if (file !== path) return;
    analyzing = false;
    const countEl = document.getElementById('calc-pages');

    if (!info.ok || info.pages === 0) {
      fileError = true;
      if (countEl) {
        countEl.innerHTML = iconLabel('x-circle', 'Error al leer PDF', 14);
        countEl.style.color = 'var(--error-text)';
      }
      if (warn) {
        warn.hidden = false;
        warn.innerHTML = `
          <div class="sp-warn-text">${icon('alert', 16)} <span>No se pudo leer este PDF. Si tiene contraseña para abrir, quítala antes con <strong>Desbloquear</strong>; si está dañado, elige otro archivo.</span></div>
          <button class="btn-secondary btn-sm" type="button" id="spl-goto-unlock">${iconLabel('unlock', 'Ir a Desbloquear', 14)}</button>`;
        document.getElementById('spl-goto-unlock')?.addEventListener('click', () => goToModule('pdf-tools', 'unlock'));
      }
      notify.error('No se pudo leer la información del PDF. Verifica que no esté protegido.');
      updateSummary();
      return;
    }

    totalPages   = info.pages;
    customRanges = totalPages >= 2
      ? `1-${Math.ceil(totalPages / 2)}, ${Math.ceil(totalPages / 2) + 1}-${totalPages}`
      : '1';
    rangesTouched = false;
    const pagesText = totalPages === 1 ? '1 página detectada' : `${totalPages} páginas detectadas`;
    if (countEl) {
      countEl.innerHTML = iconLabel('check-circle', pagesText, 14);
      countEl.style.color = 'var(--success-text)';
    }
    notify.info(`PDF cargado: ${pagesText}.`);

    renderOpts();
    updateSummary();
  }

  // ── Opciones según modo ─────────────────────────────────────────────────────
  function renderOpts() {
    const el = document.getElementById('mode-opts');
    if (!el) return;

    if (mode === 'individual') {
      el.innerHTML = `<p class="option-hint">Cada página del PDF se guarda en un archivo independiente (útil para repartir hojas sueltas).</p>`;
    } else if (mode === 'block') {
      const half = totalPages >= 4 ? Math.ceil(totalPages / 2) : null;
      const presets = [2, 5, 10];
      el.innerHTML = `<div class="range-row">
        <label class="sp-inline-label" for="bsize">Dividir cada</label>
        <input type="number" class="num-input" id="bsize" value="${blockSize}" min="1" max="${totalPages || 9999}" step="1">
        <span>páginas por archivo.</span>
        <div class="sp-presets" role="group" aria-label="Tamaños de bloque rápidos">
          ${presets.map(n => `<button type="button" class="sp-preset-btn${blockSize === n ? ' active' : ''}" data-bsize="${n}">${n}</button>`).join('')}
          ${half && !presets.includes(half) ? `<button type="button" class="sp-preset-btn${blockSize === half ? ' active' : ''}" data-bsize="${half}">Mitad (${half})</button>` : ''}
        </div>
      </div>`;

      const input = document.getElementById('bsize');
      const syncPresets = () => {
        el.querySelectorAll('.sp-preset-btn').forEach(b => {
          b.classList.toggle('active', parseInt(b.dataset.bsize, 10) === blockSize);
        });
      };
      input.addEventListener('input', e => {
        const val = parseInt(e.target.value, 10);
        blockSize = Number.isFinite(val) && val >= 1 ? val : 1;
        saveModuleConfig('split', { blockSize });
        syncPresets();
        updateSummary();
      });
      el.querySelectorAll('.sp-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          blockSize = parseInt(btn.dataset.bsize, 10) || 5;
          input.value = String(blockSize);
          saveModuleConfig('split', { blockSize });
          syncPresets();
          updateSummary();
        });
      });
    } else {
      const quickBtns = totalPages >= 2
        ? `<div class="sp-presets" role="group" aria-label="Ejemplos rápidos de rangos">
            <button type="button" class="sp-preset-btn" id="sp-r-half">Dos mitades</button>
            <button type="button" class="sp-preset-btn" id="sp-r-first">Solo página 1</button>
            <button type="button" class="sp-preset-btn" id="sp-r-all">Todo en 1 rango</button>
          </div>`
        : '';

      el.innerHTML = `<div class="range-row sp-ranges-col">
        <div class="sp-ranges-head">
          <label class="sp-inline-label" for="cranges">Rangos de páginas (separados por comas)</label>
          ${quickBtns}
        </div>
        <input type="text" class="num-input sp-ranges-input" id="cranges"
          value="${escapeAttr(customRanges)}" placeholder="Ej: 1-3, 5, 8-10"
          aria-describedby="cranges-feedback">
        <div class="sp-ranges-feedback" id="cranges-feedback">Cada coma crea un archivo distinto. Si quieres unir páginas sueltas en un solo PDF viendo miniaturas, usa <button type="button" class="sp-link-btn" id="sp-goto-org">Organizar páginas</button>.</div>
      </div>`;

      const input = document.getElementById('cranges');
      input.addEventListener('input', e => {
        customRanges = e.target.value;
        updateSummary();
      });
      input.addEventListener('blur', () => {
        rangesTouched = true;
        updateSummary();
      });
      document.getElementById('sp-r-half')?.addEventListener('click', () => {
        const mid = Math.ceil(totalPages / 2);
        customRanges = mid < totalPages ? `1-${mid}, ${mid + 1}-${totalPages}` : `1-${totalPages}`;
        input.value = customRanges;
        rangesTouched = true;
        updateSummary();
      });
      document.getElementById('sp-r-first')?.addEventListener('click', () => {
        customRanges = '1';
        input.value = customRanges;
        rangesTouched = true;
        updateSummary();
      });
      document.getElementById('sp-r-all')?.addEventListener('click', () => {
        customRanges = `1-${totalPages}`;
        input.value = customRanges;
        rangesTouched = true;
        updateSummary();
      });
      document.getElementById('sp-goto-org')?.addEventListener('click', () => goToModule('pdf-tools', 'organize'));
    }
  }

  // ── Resumen y validación visual ─────────────────────────────────────────────
  function updateSummary() {
    const el = document.getElementById('split-summary');
    if (!el) return;

    const rangeInput = document.getElementById('cranges');
    const isFocused = Boolean(rangeInput && document.activeElement === rangeInput);
    const feedbackEl = document.getElementById('cranges-feedback');
    let valid = true;
    let hardError = false;
    let html = '';
    let hintText = '';

    if (!file) {
      // Ejemplo ilustrativo antes de cargar archivo para que los 3 modos se entiendan a la primera
      const samplePages = 10;
      const sampleRanges = [{ first: 1, last: 3 }, { first: 5, last: 5 }, { first: 8, last: 10 }];
      const sampleItems = buildPreviewItems(samplePages, 'documento', sampleRanges);
      const modeIntro = mode === 'individual'
        ? `Ejemplo con un PDF de 10 páginas: saldrán <strong>10 archivos</strong> (1 página cada uno).`
        : mode === 'block'
          ? `Ejemplo con un PDF de 10 páginas en bloques de ${blockSize}: saldrán <strong>${sampleItems.length} ${sampleItems.length === 1 ? 'archivo' : 'archivos'}</strong>.`
          : `Ejemplo escribiendo <code>1-3, 5, 8-10</code>: saldrán <strong>3 archivos</strong> (uno por cada rango).`;
      html = `<strong>Vista previa del modo elegido:</strong> ${modeIntro}${renderPreviewChips(sampleItems)}`;
      hintText = 'Selecciona un PDF para dividirlo.';
      valid = false;
    } else if (analyzing) {
      html = `<strong>Analizando el PDF…</strong> Contando páginas para calcular los archivos de salida.`;
      hintText = 'Espera a que termine de analizar el PDF.';
      valid = false;
    } else if (fileError || totalPages === 0) {
      html = `<span class="sp-err-msg">${iconLabel('x-circle', 'No se puede dividir este archivo porque no se pudieron leer sus páginas.', 14)}</span>`;
      hintText = 'Elige un PDF válido o desbloquéalo primero.';
      valid = false;
      hardError = true;
    } else if (mode === 'individual') {
      const items = buildPreviewItems(totalPages, baseName());
      const note = totalPages === 1
        ? ' Este PDF solo tiene 1 página (saldrá 1 copia idéntica).'
        : ' (1 página cada uno).';
      html = `<strong>Se generarán ${items.length} ${items.length === 1 ? 'archivo' : 'archivos'}</strong>${note}${renderPreviewChips(items)}`;
    } else if (mode === 'block') {
      const size = Math.max(1, blockSize || 1);
      const items = buildPreviewItems(totalPages, baseName());
      const note = size >= totalPages
        ? ` El tamaño de bloque (${size}) abarca todo el PDF: saldrá 1 solo archivo.`
        : ` (hasta ${size} ${size === 1 ? 'página' : 'páginas'} cada uno).`;
      html = `<strong>Se generarán ${items.length} ${items.length === 1 ? 'archivo' : 'archivos'}</strong>${note}${renderPreviewChips(items)}`;
    } else {
      const parsed = parseCustomRanges(customRanges, totalPages, isFocused);
      if (!parsed.ok) {
        valid = false;
        hardError = !parsed.incomplete;
        if (rangeInput) rangeInput.setAttribute('aria-invalid', parsed.incomplete ? 'false' : 'true');
        if (parsed.incomplete) {
          html = `<span class="sp-pending-msg">${iconLabel('info', escapeHtml(parsed.message), 14)}</span>`;
          hintText = 'Termina de escribir los rangos de páginas.';
        } else {
          html = `<span class="sp-err-msg">${iconLabel('alert', escapeHtml(parsed.message), 14)}</span>`;
          hintText = 'Corrige los rangos de páginas para continuar.';
        }
        if (feedbackEl && !parsed.incomplete) {
          feedbackEl.classList.add('is-error');
        } else if (feedbackEl) {
          feedbackEl.classList.remove('is-error');
        }
      } else {
        if (rangeInput) rangeInput.setAttribute('aria-invalid', 'false');
        if (feedbackEl) feedbackEl.classList.remove('is-error');
        const items = buildPreviewItems(totalPages, baseName(), parsed.ranges);
        const included = new Set();
        parsed.ranges.forEach(r => { for (let p = r.first; p <= r.last; p++) included.add(p); });
        const omitted = totalPages - included.size;
        const omittedNote = omitted > 0
          ? `<div class="sp-omit-note">Quedarán fuera ${omitted} ${omitted === 1 ? 'página' : 'páginas'} no incluidas en tus rangos (el archivo original no cambia).</div>`
          : '';
        html = `<strong>Se generarán ${items.length} ${items.length === 1 ? 'archivo' : 'archivos'}</strong> según tus rangos:${renderPreviewChips(items)}${omittedNote}`;
      }
    }

    el.innerHTML = html;
    el.classList.toggle('is-error', hardError);

    const runBtn = document.getElementById('run-split');
    const ready = Boolean(file && !analyzing && !fileError && state.outputDir && valid && !state.isProcessing);
    if (runBtn) runBtn.disabled = !ready;

    const hint = document.getElementById('spl-action-hint');
    if (hint) {
      if (state.isProcessing) hint.textContent = '';
      else if (hintText)      hint.textContent = hintText;
      else if (!state.outputDir) hint.textContent = 'Selecciona una carpeta de salida.';
      else                    hint.textContent = '';
    }
  }

  // ── Eventos de selección y drag-drop ───────────────────────────────────────
  document.getElementById('pick-split').addEventListener('click', async () => {
    const picked = await pickFiles('pdf');
    if (picked.length) loadFile(picked[0]);
  });

  document.getElementById('clear-split').addEventListener('click', reset);

  bindDragDrop('zone-spl', FILE_KINDS.pdf.extensions, dropped => { if (dropped.length) loadFile(dropped[0]); });

  // ── Cancelar y ejecutar ─────────────────────────────────────────────────────
  document.getElementById('cancel-split').addEventListener('click', async () => {
    await window.api.cancelOperation();
    notify.warning('Cancelando división...');
  });

  document.getElementById('run-split').addEventListener('click', async () => {
    setProcessing(true);
    const btn    = document.getElementById('run-split');
    const cancel = document.getElementById('cancel-split');
    btn.disabled = true; btn.textContent = 'Separando...';
    cancel.style.display = 'inline-block';
    document.getElementById('split-result').innerHTML = '';

    const rangesToSend = mode === 'custom' ? normalizeRangesText(customRanges) : customRanges;
    const res = await runWithProgress('split', 'split-progress', () => window.api.splitPdf({
      file, mode, blockSize, customRanges: rangesToSend,
      outputDir: state.outputDir, totalPages
    }));
    window.api.playBeep();

    if (!res.ok) {
      document.getElementById('split-result').innerHTML = resultBox('error', 'Error de validación', [escapeHtml(res.error)]);
      notify.error(res.error);
    } else {
      const ok  = res.results.filter(r => r.ok);
      const err = res.results.filter(r => !r.ok);
      const maxShown = 10;
      const okItems = ok.slice(0, maxShown).map(r => `${icon('file',14)} ${escapeHtml(basename(r.out))}`);
      if (ok.length > maxShown) {
        okItems.push(`… y ${ok.length - maxShown} archivo(s) más en la carpeta de salida.`);
      }
      document.getElementById('split-result').innerHTML =
        (ok.length  ? resultBox('success',
          `${ok.length} ${ok.length === 1 ? 'archivo generado' : 'archivos generados'}${res.wasCancelled ? ' — operación cancelada antes de terminar' : ''}`,
          okItems, true) : '') +
        (err.length ? resultBox('error', `${err.length} error(es)`, err.map(r => escapeHtml(String(r.error)))) : '');

      if (ok.length)  notify.success(`${ok.length} partes extraídas correctamente.`);
      if (err.length) notify.error(`${err.length} partes fallaron.`);
    }

    setProcessing(false);
    btn.disabled = false; btn.textContent = 'Separar PDF';
    cancel.style.display = 'none';
    updateSummary();
  });
}