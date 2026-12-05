// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/command-palette.js
// Descripción: Buscador de herramientas (Ctrl+K). Un diálogo con un campo de búsqueda que
//              filtra todas las herramientas y vistas por nombre, descripción o grupo (sin
//              importar acentos ni mayúsculas); las flechas eligen y Enter abre. Las
//              herramientas que están en las dos categorías aparecen una vez por categoría.
// ═════════════════════════════════════════════════════════════════════════════

// ── Catálogo de destinos ─────────────────────────────────────────────────────

const PALETTE_MAX_RESULTS = 12;

// Texto sin acentos y en minúsculas, para comparar.
const paletteNormalize = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Lista de destinos: vistas principales y cada herramienta de cada categoría.
function paletteEntries() {
  const entries = [
    { kind: 'view', id: 'home',        label: 'Inicio',                desc: 'Pantalla principal',                    icon: 'image-tools' },
    { kind: 'view', id: 'pdf-tools',   label: 'Herramientas PDF',      desc: 'Todas las herramientas de PDF',         icon: 'pdf-tools' },
    { kind: 'view', id: 'image-tools', label: 'Herramientas Imágenes', desc: 'Todas las herramientas de imagen',      icon: 'image-tools' },
    { kind: 'view', id: 'update',      label: 'Actualizar',            desc: 'ImgPDF Toolbox, ImageMagick y Ghostscript', icon: 'update' },
    { kind: 'help', id: 'help',        label: 'Ayuda',                 desc: 'Atajos de teclado, versión y documentación', icon: 'help' },
  ];
  Object.entries(CATEGORIES).forEach(([catKey, cat]) => {
    cat.groups.forEach(group => group.modules.forEach(m => {
      entries.push({ kind: 'module', category: catKey, id: m.id, label: m.label, desc: m.desc, icon: m.icon, where: `${cat.title} › ${group.title}` });
    }));
  });
  return entries.map(e => ({ ...e, haystack: paletteNormalize(`${e.label} ${e.desc} ${e.where || ''}`), name: paletteNormalize(e.label) }));
}

// Ordena por relevancia: el nombre empieza con la búsqueda, el nombre la contiene, o la
// descripción o el grupo la contienen. Cada palabra de la búsqueda debe aparecer.
function paletteFilter(entries, query) {
  const q = paletteNormalize(query).trim();
  if (!q) return entries.filter(e => e.kind !== 'module').concat(entries.filter(e => e.kind === 'module')).slice(0, PALETTE_MAX_RESULTS);
  const words = q.split(/\s+/);
  return entries
    .filter(e => words.every(w => e.haystack.includes(w)))
    .map(e => ({ e, score: e.name.startsWith(q) ? 0 : e.name.includes(q) ? 1 : 2 }))
    .sort((a, b) => a.score - b.score)
    .slice(0, PALETTE_MAX_RESULTS)
    .map(x => x.e);
}

// ── Diálogo ──────────────────────────────────────────────────────────────────

let paletteDialog = null;

function buildPaletteDialog() {
  const dlg = document.createElement('dialog');
  dlg.className = 'app-dialog palette';
  dlg.setAttribute('aria-label', 'Buscar herramienta');
  dlg.innerHTML = `
    <div class="palette-search">
      ${icon('search', 18)}
      <input type="text" class="palette-input" placeholder="Buscar herramienta… (p. ej. comprimir, OCR, firma)"
        aria-label="Buscar herramienta" role="combobox" aria-expanded="true" aria-controls="palette-list" autocomplete="off" spellcheck="false">
      <kbd>Esc</kbd>
    </div>
    <ul class="palette-list" id="palette-list" role="listbox"></ul>
    <p class="palette-foot">↑ ↓ para elegir · Enter para abrir · Esc para cerrar</p>`;
  document.body.appendChild(dlg);

  const input = dlg.querySelector('.palette-input');
  const list  = dlg.querySelector('.palette-list');
  let results = [], active = 0;

  const paint = () => {
    list.innerHTML = results.length
      ? results.map((e, i) => `
        <li class="palette-item${i === active ? ' is-active' : ''}" role="option" id="palette-opt-${i}" aria-selected="${i === active}" data-index="${i}">
          <span class="palette-icon">${icon(e.icon, 18)}</span>
          <span class="palette-text"><strong>${escapeHtml(e.label)}</strong><small>${escapeHtml(e.where || e.desc)}</small></span>
        </li>`).join('')
      : '<li class="palette-empty">No hay herramientas con ese nombre.</li>';
    input.setAttribute('aria-activedescendant', results.length ? `palette-opt-${active}` : '');
    list.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  };

  const entries = paletteEntries();
  const search = () => { results = paletteFilter(entries, input.value); active = 0; paint(); };

  const open = e => {
    dlg.close();
    if (e.kind === 'help') return openHelp();
    if (state.isProcessing) { notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de herramienta.'); return; }
    if (e.kind === 'view') showView(e.id);
    else goToModule(e.category, e.id);
  };

  input.addEventListener('input', search);
  input.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); active = Math.min(active + 1, results.length - 1); paint(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); active = Math.max(active - 1, 0); paint(); }
    else if (ev.key === 'Enter' && results[active]) { ev.preventDefault(); open(results[active]); }
  });
  list.addEventListener('click', ev => {
    const item = ev.target.closest('.palette-item');
    if (item) open(results[Number(item.dataset.index)]);
  });
  // Clic fuera del recuadro: cierra
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });

  dlg.reset = () => { input.value = ''; search(); };
  return dlg;
}

function openCommandPalette() {
  if (!paletteDialog) paletteDialog = buildPaletteDialog();
  if (paletteDialog.open) return;
  paletteDialog.reset();
  paletteDialog.showModal();
  paletteDialog.querySelector('.palette-input').focus();
}
