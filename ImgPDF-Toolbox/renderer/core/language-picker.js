// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/language-picker.js
// Descripción: Buscador de idiomas del OCR para descargar. Es un cuadro de texto con lista
//              desplegable: al hacer clic o enfocarlo muestra todas las opciones (agrupadas en
//              idiomas y escrituras, con el peso de cada descarga) para darse una idea de lo que
//              hay, y al escribir la lista se limita a las que coinciden con el nombre, el
//              código o sus palabras clave, sin distinguir acentos ni mayúsculas. Se maneja
//              también con el teclado: flechas para recorrer, Enter para elegir, Esc para cerrar.
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades ───────────────────────────────────────────────────────────────

// Texto en minúsculas y sin acentos, para comparar búsquedas.
function foldText(text) {
  return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ── Componente ───────────────────────────────────────────────────────────────

// container: elemento donde se dibuja el buscador.
// onPick(lang): se llama al elegir un idioma ({ code, name, script, keywords, fastBytes, … }).
// Devuelve { setOptions(langs), setBusy(texto) }.
function createLanguagePicker(container, { onPick }) {
  container.innerHTML = `
    <div class="lang-picker">
      <input type="text" class="lang-picker-input" autocomplete="off" spellcheck="false"
        placeholder="Buscar idioma para descargar..." role="combobox" aria-expanded="false"
        aria-autocomplete="list" aria-label="Buscar idioma para descargar">
      <div class="lang-picker-list" role="listbox" hidden></div>
    </div>
    <span class="option-hint lang-picker-status" aria-live="polite"></span>`;

  const input  = container.querySelector('.lang-picker-input');
  const list   = container.querySelector('.lang-picker-list');
  const status = container.querySelector('.lang-picker-status');
  const listId = `lang-picker-${Math.random().toString(36).slice(2, 8)}`;
  list.id = listId;
  input.setAttribute('aria-controls', listId);

  let options = [];   // Idiomas que se pueden descargar
  let shown   = [];   // Los que coinciden con la búsqueda, en el orden de la lista
  let active  = -1;   // Índice resaltado con el teclado
  let busy    = false;

  // ── Filtro y dibujo ────────────────────────────────────────────────────────
  function matches(lang, query) {
    if (!query) return true;
    const haystack = foldText(`${lang.name} ${lang.code} ${lang.keywords || ''}`);
    return query.split(/\s+/).every(word => haystack.includes(word));
  }

  function render() {
    const query = foldText(input.value.trim());
    shown = options.filter(l => matches(l, query));
    active = shown.length ? Math.min(Math.max(active, 0), shown.length - 1) : -1;

    const item = (l, i) => `
      <div class="lang-picker-item${i === active ? ' is-active' : ''}" role="option" data-index="${i}"
        id="${listId}-${i}" aria-selected="${i === active}">
        <span>${l.name}</span>
        <span class="lang-picker-size">${formatBytes(l.fastBytes)}</span>
      </div>`;
    const languages = shown.map((l, i) => ({ l, i })).filter(x => !x.l.script);
    const scripts   = shown.map((l, i) => ({ l, i })).filter(x => x.l.script);

    list.innerHTML = shown.length
      ? `<div class="lang-picker-count">${shown.length} de ${options.length}</div>`
        + (languages.length ? `<div class="lang-picker-group">Idiomas</div>${languages.map(x => item(x.l, x.i)).join('')}` : '')
        + (scripts.length ? `<div class="lang-picker-group">Escrituras completas (varios idiomas)</div>${scripts.map(x => item(x.l, x.i)).join('')}` : '')
      : '<div class="lang-picker-empty">Ningún idioma coincide con la búsqueda.</div>';
    input.setAttribute('aria-activedescendant', active >= 0 ? `${listId}-${active}` : '');
    list.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }

  function open() {
    if (busy || !options.length) return;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    render();
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  }

  function pick(index) {
    const lang = shown[index];
    if (!lang) return;
    close();
    input.value = '';
    onPick(lang);
  }

  // ── Eventos ────────────────────────────────────────────────────────────────
  input.addEventListener('focus', open);
  input.addEventListener('click', open);
  input.addEventListener('input', () => { active = 0; open(); });
  input.addEventListener('blur', () => setTimeout(close, 150));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { open(); return; }
      active = Math.min(shown.length - 1, Math.max(0, active + (e.key === 'ArrowDown' ? 1 : -1)));
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!list.hidden && active >= 0) pick(active);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  // mousedown (y no click) para elegir antes de que el cuadro pierda el foco y cierre la lista
  list.addEventListener('mousedown', e => {
    const el = e.target.closest('.lang-picker-item');
    if (!el) { e.preventDefault(); return; }
    e.preventDefault();
    pick(Number(el.dataset.index));
  });

  // ── API pública ────────────────────────────────────────────────────────────
  return {
    setOptions(langs) {
      options = langs;
      container.style.display = langs.length ? '' : 'none';
      if (!list.hidden) render();
    },
    // Mientras hay una descarga en curso, el buscador se desactiva y muestra el estado
    setBusy(text) {
      busy = !!text;
      input.disabled = busy;
      status.innerHTML = text ? iconLabel('loader', text, 14) : '';
      if (busy) close();
    },
  };
}
