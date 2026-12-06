// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/page-thumbs.js
// Descripción: Rejilla de miniaturas de las páginas de un PDF. Cada tarjeta muestra la
//              página con su número actual y original, permite seleccionarla (clic; Mayús+clic
//              para un rango), girarla, quitarla y moverla con flechas o arrastrando (con
//              desplazamiento automático en documentos largos). Incluye historial de deshacer
//              y manejo completo con teclado. La rejilla no procesa el PDF: solo mantiene la
//              lista de páginas que la herramienta envía después al proceso principal.
// ═════════════════════════════════════════════════════════════════════════════

// ── Componente ───────────────────────────────────────────────────────────────

// container: elemento donde se dibuja la rejilla.
// onChange(): se llama tras cualquier cambio (orden, selección, giro, inserción o borrado).
function createPageGrid(container, { onChange = () => {} } = {}) {
  const MAX_HISTORY = 30;
  let items   = [];      // [{ source, n, src, rotate, selected, blank?, from? }] en el orden actual
  let history = [];      // Pila de estados anteriores para deshacer
  let anchor  = null;    // Última tarjeta seleccionada con clic (inicio de un rango con Mayús)
  let drag    = null;    // Índice de la tarjeta que se está arrastrando
  let thumbSize = 'md';  // sm | md | lg

  container.classList.add('pgrid', 'pgrid-md');
  container.setAttribute('role', 'listbox');
  container.setAttribute('aria-multiselectable', 'true');
  container.setAttribute('aria-label', 'Páginas del PDF');

  const cloneItems = list => list.map(it => ({ ...it }));
  const pushHistory = () => {
    history.push(cloneItems(items));
    if (history.length > MAX_HISTORY) history.shift();
  };

  const changed = (focusIndex = null) => {
    render();
    if (focusIndex !== null) container.querySelector(`.pgrid-card[data-index="${focusIndex}"]`)?.focus();
    onChange();
  };

  // Desplazamiento automático al arrastrar cerca de los bordes superior o inferior de la rejilla
  container.addEventListener('dragover', e => {
    if (drag === null) return;
    const rect = container.getBoundingClientRect();
    const edge = 48;
    if (e.clientY < rect.top + edge) container.scrollTop -= 14;
    else if (e.clientY > rect.bottom - edge) container.scrollTop += 14;
  });

  // ── Operaciones sobre la lista ─────────────────────────────────────────────
  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    pushHistory();
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    changed(to);
  };
  const rotate = (i, delta = 90) => {
    pushHistory();
    items[i].rotate = (items[i].rotate + delta + 360) % 360;
    changed(i);
  };
  const remove = i => {
    pushHistory();
    items.splice(i, 1);
    changed(items.length ? Math.min(i, items.length - 1) : null);
  };
  const toggle = (i, range) => {
    if (range && anchor !== null) {
      const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)];
      for (let k = a; k <= b; k++) items[k].selected = true;
    } else {
      items[i].selected = !items[i].selected;
      anchor = i;
    }
    changed(i);
  };
  const undo = () => {
    if (!history.length) return;
    items = history.pop();
    anchor = null;
    changed(items.length ? 0 : null);
  };

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  // Etiqueta visible de una tarjeta: distingue páginas movidas, en blanco o de otro PDF.
  const cardLabel = (it, i) => {
    if (it.blank) return 'En blanco';
    if (it.source) return `${it.from} · pág. ${it.n}`;
    return it.n !== i + 1 ? `Orig. pág. ${it.n}` : `Página ${it.n}`;
  };
  const cardFullTitle = it => (
    it.blank ? 'Página en blanco' : it.source ? `${it.from} — página ${it.n}` : `Página original ${it.n}`
  );

  // Posición donde se insertan páginas nuevas: después de la última seleccionada, o al final.
  const insertIndex = () => {
    const last = items.map(it => it.selected).lastIndexOf(true);
    return last >= 0 ? last + 1 : items.length;
  };

  function render() {
    if (!items.length) {
      container.innerHTML = '<p class="pgrid-empty">Sin páginas. Selecciona un PDF para ver sus miniaturas.</p>';
      return;
    }
    container.innerHTML = items.map((it, i) => {
      const label = cardLabel(it, i);
      const fullTitle = cardFullTitle(it);
      const moved = !it.blank && !it.source && it.n !== i + 1;
      const aria = `Posición ${i + 1}, ${fullTitle}${it.rotate ? `, girada ${it.rotate}°` : ''}${it.selected ? ', seleccionada' : ''}`;
      return `
      <div class="pgrid-card${it.selected ? ' is-selected' : ''}" data-index="${i}" draggable="true" tabindex="0"
        role="option" aria-selected="${it.selected}" aria-label="${escapeAttr(aria)}">
        <div class="pgrid-thumb">
          ${it.blank
            ? `<div class="pgrid-blank" style="transform:rotate(${it.rotate}deg)"><span>Blanco</span></div>`
            : `<img src="${escapeAttr(toFileUrl(it.src))}" alt="" draggable="false" loading="lazy" decoding="async" style="transform:rotate(${it.rotate}deg)">`}
          <span class="pgrid-order" title="Posición actual en el resultado">${i + 1}</span>
          ${it.rotate ? `<span class="pgrid-rot-badge" title="Girada ${it.rotate}°">${it.rotate}°</span>` : ''}
          <span class="pgrid-check" aria-hidden="true">${it.selected ? icon('check', 13) : ''}</span>
          <button class="pgrid-btn pgrid-remove" type="button" tabindex="-1" title="Quitar página" aria-label="Quitar página ${i + 1}">${icon('close', 14)}</button>
          <div class="pgrid-tools">
            <button class="pgrid-btn pgrid-prev"   type="button" tabindex="-1" title="Mover antes" aria-label="Mover página ${i + 1} antes" ${i === 0 ? 'disabled' : ''}>${icon('back', 14)}</button>
            <button class="pgrid-btn pgrid-rotate" type="button" tabindex="-1" title="Girar 90°" aria-label="Girar página ${i + 1} 90 grados">${icon('rotate', 14)}</button>
            <button class="pgrid-btn pgrid-next"   type="button" tabindex="-1" title="Mover después" aria-label="Mover página ${i + 1} después" ${i === items.length - 1 ? 'disabled' : ''}>${icon('arrow-right', 14)}</button>
          </div>
        </div>
        <div class="pgrid-label${it.source || it.blank ? ' is-inserted' : ''}${moved ? ' is-moved' : ''}" title="${escapeAttr(fullTitle)}">${escapeHtml(label)}</div>
      </div>`;
    }).join('');

    container.querySelectorAll('.pgrid-card').forEach(card => bindCard(card, Number(card.dataset.index)));
  }

  // ── Eventos de cada tarjeta ────────────────────────────────────────────────
  function bindCard(card, i) {
    const on = (sel, fn) => card.querySelector(sel).addEventListener('click', e => { e.stopPropagation(); fn(); });
    on('.pgrid-remove', () => remove(i));
    on('.pgrid-rotate', () => rotate(i));
    on('.pgrid-prev',   () => move(i, i - 1));
    on('.pgrid-next',   () => move(i, i + 1));
    card.addEventListener('click', e => toggle(i, e.shiftKey));

    card.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        items.forEach(it => { it.selected = true; });
        changed(i);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        items.forEach(it => { it.selected = false; });
        changed(i);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(i, e.shiftKey); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); rotate(i, e.shiftKey ? -90 : 90); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const to = e.key === 'ArrowLeft' ? i - 1 : i + 1;
        if (e.ctrlKey) move(i, to);
        else container.querySelector(`.pgrid-card[data-index="${to}"]`)?.focus();
      }
    });

    // Arrastre interno: se suelta antes o después de la tarjeta según la mitad sobre la que caiga.
    // No se detiene la propagación de dragenter/dragover para no romper la zona de soltar archivos.
    const cards = () => container.querySelectorAll('.pgrid-card');
    const clearMarks = () => cards().forEach(c => c.classList.remove('drop-before', 'drop-after'));
    card.addEventListener('dragstart', e => {
      drag = i;
      card.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(i));
    });
    card.addEventListener('dragend', () => { drag = null; card.classList.remove('is-dragging'); clearMarks(); });
    card.addEventListener('dragover', e => {
      if (drag === null) return;
      e.preventDefault();
      const r = card.getBoundingClientRect();
      clearMarks();
      card.classList.add(e.clientX < r.left + r.width / 2 ? 'drop-before' : 'drop-after');
    });
    card.addEventListener('drop', e => {
      if (drag === null) return;
      e.preventDefault();
      const r = card.getBoundingClientRect();
      let to = e.clientX < r.left + r.width / 2 ? i : i + 1;
      if (drag < to) to -= 1;
      const from = drag;
      drag = null;
      clearMarks();
      move(from, to);
    });
  }

  // ── API pública ────────────────────────────────────────────────────────────
  const pageSpec = ({ blank, source, n, rotate }) => (blank ? { blank: true, rotate } : { source, n, rotate });

  return {
    // Carga las miniaturas (rutas en orden de página) y deja todas las páginas sin girar.
    load(thumbs, { recordHistory = false } = {}) {
      if (recordHistory && items.length) pushHistory();
      else history = [];
      items = thumbs.map((src, i) => ({ source: 0, n: i + 1, src, rotate: 0, selected: false }));
      anchor = null;
      changed();
    },
    clear() { items = []; history = []; anchor = null; changed(); },
    // Cambia el tamaño de las miniaturas: sm | md | lg.
    setSize(size) {
      if (!['sm', 'md', 'lg'].includes(size)) return;
      container.classList.remove(`pgrid-${thumbSize}`);
      thumbSize = size;
      container.classList.add(`pgrid-${thumbSize}`);
    },
    getSize: () => thumbSize,
    // Inserta una página en blanco después de la última seleccionada (o al final).
    insertBlank() {
      pushHistory();
      const at = insertIndex();
      items.splice(at, 0, { blank: true, source: 0, n: 0, rotate: 0, selected: false });
      changed(at);
    },
    // Inserta las páginas de otro PDF (source = su índice en la lista de archivos de la
    // herramienta; thumbs, sus miniaturas en orden) después de la última seleccionada.
    insertPages(source, thumbs, name) {
      pushHistory();
      const at = insertIndex();
      items.splice(at, 0, ...thumbs.map((src, k) => ({ source, from: name, n: k + 1, src, rotate: 0, selected: false })));
      changed(at);
    },
    undo,
    canUndo: () => history.length > 0,
    // Páginas en el orden actual, como las espera el proceso principal:
    // [{ source, n, rotate }] o [{ blank: true, rotate }]
    getPages:    ()  => items.map(pageSpec),
    getSelected: ()  => items.filter(it => it.selected).map(pageSpec),
    count:         () => items.length,
    selectedCount: () => items.filter(it => it.selected).length,
    selectAll(value = true) { items.forEach(it => { it.selected = value; }); changed(); },
    removeSelected() {
      if (!items.some(it => it.selected)) return;
      pushHistory();
      items = items.filter(it => !it.selected);
      anchor = null;
      changed();
    },
    rotateSelected(delta = 90) {
      if (!items.some(it => it.selected)) return;
      pushHistory();
      items.forEach(it => { if (it.selected) it.rotate = (it.rotate + delta + 360) % 360; });
      changed();
    },
    reverse() {
      if (items.length < 2) return;
      pushHistory();
      items.reverse();
      changed();
    },
  };
}
