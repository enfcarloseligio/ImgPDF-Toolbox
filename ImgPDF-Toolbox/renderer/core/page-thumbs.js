// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/page-thumbs.js
// Descripción: Rejilla de miniaturas de las páginas de un PDF. Cada tarjeta muestra la
//              página con su número original y permite seleccionarla (clic; Mayús+clic para
//              un rango), girarla, quitarla y moverla con flechas o arrastrando. También se
//              maneja con teclado: Espacio selecciona, Supr quita, R gira y Ctrl+← / Ctrl+→
//              mueven. También admite páginas insertadas: en blanco o de otros PDF (cada una
//              guarda el índice de su archivo de origen). La rejilla no procesa el PDF: solo
//              lleva la lista de páginas que la herramienta envía después al proceso principal.
// ═════════════════════════════════════════════════════════════════════════════

// ── Componente ───────────────────────────────────────────────────────────────

// container: elemento donde se dibuja la rejilla.
// onChange(): se llama tras cualquier cambio (orden, selección, giro o páginas quitadas).
function createPageGrid(container, { onChange = () => {} } = {}) {
  let items  = [];      // [{ source, n, src, rotate, selected, blank?, from? }] en el orden actual
  let anchor = null;    // Última tarjeta seleccionada con clic (inicio de un rango con Mayús)
  let drag   = null;    // Índice de la tarjeta que se está arrastrando

  container.classList.add('pgrid');
  container.setAttribute('role', 'listbox');
  container.setAttribute('aria-multiselectable', 'true');
  container.setAttribute('aria-label', 'Páginas del PDF');

  const changed = (focusIndex = null) => {
    render();
    if (focusIndex !== null) container.querySelector(`.pgrid-card[data-index="${focusIndex}"]`)?.focus();
    onChange();
  };

  // ── Operaciones sobre la lista ─────────────────────────────────────────────
  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    changed(to);
  };
  const rotate = (i, delta = 90) => {
    items[i].rotate = (items[i].rotate + delta + 360) % 360;
    changed(i);
  };
  const remove = i => {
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

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  // Nombre de una tarjeta: «Página 3», «Página en blanco» o «otro.pdf · pág. 2».
  const cardName = it => (it.blank ? 'Página en blanco' : it.source ? `${it.from} · pág. ${it.n}` : `Página ${it.n}`);

  // Posición donde se insertan páginas nuevas: después de la última seleccionada, o al final.
  const insertIndex = () => {
    const last = items.map(it => it.selected).lastIndexOf(true);
    return last >= 0 ? last + 1 : items.length;
  };

  function render() {
    if (!items.length) {
      container.innerHTML = '<p class="pgrid-empty">Sin páginas. Selecciona un PDF o restablece las páginas.</p>';
      return;
    }
    container.innerHTML = items.map((it, i) => `
      <div class="pgrid-card${it.selected ? ' is-selected' : ''}" data-index="${i}" draggable="true" tabindex="0"
        role="option" aria-selected="${it.selected}" aria-label="Posición ${i + 1}, ${escapeAttr(cardName(it))}${it.rotate ? `, girada ${it.rotate}°` : ''}">
        <div class="pgrid-thumb">
          ${it.blank
            ? `<div class="pgrid-blank" style="transform:rotate(${it.rotate}deg)"></div>`
            : `<img src="${escapeAttr(toFileUrl(it.src))}" alt="" draggable="false" style="transform:rotate(${it.rotate}deg)">`}
          <span class="pgrid-order">${i + 1}</span>
          <span class="pgrid-check">${icon('check', 14)}</span>
          <button class="pgrid-btn pgrid-remove" type="button" tabindex="-1" title="Quitar página">${icon('close', 14)}</button>
          <div class="pgrid-tools">
            <button class="pgrid-btn pgrid-prev"   type="button" tabindex="-1" title="Mover antes" ${i === 0 ? 'disabled' : ''}>${icon('back', 14)}</button>
            <button class="pgrid-btn pgrid-rotate" type="button" tabindex="-1" title="Girar 90°">${icon('rotate', 14)}</button>
            <button class="pgrid-btn pgrid-next"   type="button" tabindex="-1" title="Mover después" ${i === items.length - 1 ? 'disabled' : ''}>${icon('arrow-right', 14)}</button>
          </div>
        </div>
        <div class="pgrid-label${it.source || it.blank ? ' is-inserted' : ''}" title="${escapeAttr(cardName(it))}">${escapeHtml(cardName(it))}${it.rotate ? ` · ${it.rotate}°` : ''}</div>
      </div>`).join('');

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
    load(thumbs) {
      items = thumbs.map((src, i) => ({ source: 0, n: i + 1, src, rotate: 0, selected: false }));
      anchor = null;
      changed();
    },
    clear() { items = []; anchor = null; changed(); },
    // Inserta una página en blanco después de la última seleccionada (o al final).
    insertBlank() {
      const at = insertIndex();
      items.splice(at, 0, { blank: true, source: 0, n: 0, rotate: 0, selected: false });
      changed(at);
    },
    // Inserta las páginas de otro PDF (source = su índice en la lista de archivos de la
    // herramienta; thumbs, sus miniaturas en orden) después de la última seleccionada.
    insertPages(source, thumbs, name) {
      const at = insertIndex();
      items.splice(at, 0, ...thumbs.map((src, k) => ({ source, from: name, n: k + 1, src, rotate: 0, selected: false })));
      changed(at);
    },
    // Páginas en el orden actual, como las espera el proceso principal:
    // [{ source, n, rotate }] o [{ blank: true, rotate }]
    getPages:    ()  => items.map(pageSpec),
    getSelected: ()  => items.filter(it => it.selected).map(pageSpec),
    count:         () => items.length,
    selectedCount: () => items.filter(it => it.selected).length,
    selectAll(value = true) { items.forEach(it => { it.selected = value; }); changed(); },
    removeSelected() { items = items.filter(it => !it.selected); anchor = null; changed(); },
    rotateSelected(delta = 90) {
      items.forEach(it => { if (it.selected) it.rotate = (it.rotate + delta + 360) % 360; });
      changed();
    },
    reverse() { items.reverse(); changed(); },
  };
}
