// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/page-editor.js
// Descripción: Visor y editor de elementos sobre páginas para «Testar», «Firmar» y «Editar
//              PDF». Muestra una página (imagen) con zoom y permite colocar, mover,
//              redimensionar, borrar, copiar a todas las páginas y deshacer/rehacer. Admite tres
//              modos: «box» (cuadros negros que se dibujan arrastrando, de forma libre),
//              «stamp» (firmas que se colocan con un clic y conservan su proporción) e «items»
//              (elementos de distintos tipos —texto, formas, imágenes— que el módulo define y
//              dibuja; la herramienta activa decide qué crea el arrastre). Guarda los elementos
//              como fracciones (0–1) de la página, de modo que no dependen del zoom ni de la
//              resolución de exportación.
// ═════════════════════════════════════════════════════════════════════════════

// ── Constantes ───────────────────────────────────────────────────────────────

const PAGE_MIN_SIZE    = 0.004;   // Tamaño mínimo de un elemento, como fracción de la página
const PAGE_MIN_DRAW    = 4;       // Arrastre mínimo, en píxeles de pantalla, para crear un cuadro
const PAGE_STAMP_WIDTH = 0.28;    // Ancho inicial de una firma, como fracción del ancho de página
const PAGE_HISTORY     = 200;     // Pasos máximos de deshacer
const PAGE_ZOOMS       = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const PAGE_HANDLES     = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const PAGE_CORNERS     = ['nw', 'ne', 'se', 'sw'];   // Las firmas solo se redimensionan por las esquinas

// ── Editor ───────────────────────────────────────────────────────────────────

// Crea el editor dentro de stage. Opciones:
//   mode          'box' (por defecto) o 'stamp'
//   onChange(all) se llama cuando cambian los elementos (para guardar el avance)
//   onState()     se llama cuando cambia la selección, el historial, el zoom o la página
//   getStamp()    (modo stamp) firma activa { sig, aspect } o null; aspect = ancho/alto en píxeles
//   resolveSrc(sig)  (modo stamp) URL de la imagen de una firma
//   onNeedStamp() (modo stamp) se llama al hacer clic sin firma activa
//   getTool()     (modo items) herramienta activa { type, defaults, clickSize? } o null para
//                 seleccionar; clickSize { w, h } crea el elemento con un clic sin arrastrar
//   renderContent(item, { width, height })  (modo items) HTML del contenido de un elemento;
//                 width y height son el tamaño en pantalla de la página, en píxeles
//   onEditText(item)  (modo items) doble clic sobre un elemento
function createPageEditor(stage, {
  mode = 'box', onChange = () => {}, onState = () => {},
  getStamp = () => null, resolveSrc = () => '', onNeedStamp = () => {},
  getTool = () => null, renderContent = () => '', onEditText = () => {},
  emptyText = 'Selecciona un archivo para empezar',
} = {}) {
  const stamps = mode === 'stamp';
  const items  = mode === 'items';

  stage.innerHTML = `
    <div class="ptool-empty">${emptyText}</div>
    <div class="ptool-scroll" tabindex="0" hidden>
      <div class="ptool-page">
        <img class="ptool-img" alt="" draggable="false">
        <div class="ptool-items"></div>
      </div>
    </div>`;

  const empty   = stage.querySelector('.ptool-empty');
  const scroll  = stage.querySelector('.ptool-scroll');
  const pageEl  = stage.querySelector('.ptool-page');
  const img     = stage.querySelector('.ptool-img');
  const layer   = stage.querySelector('.ptool-items');

  let all = {};            // índice de página → [{ id, x, y, w, h, sig?, ar? }]
  let page = -1;           // Página mostrada
  let sel = null;          // Id del elemento seleccionado
  let zoom = 1;            // 1 = ajustado al ancho del visor
  let nextId = 1;
  let undoStack = [];
  let redoStack = [];
  let drag = null;         // Gesto en curso
  let editingId = null;    // Modo items: id del elemento cuyo texto se edita sobre la página
  let editBefore = null;   // Instantánea previa a la edición de texto en curso
  let stampMemory = null;  // Modo stamp: último tamaño (fracción del ancho) y giro ajustados en el
                           // documento; la siguiente firma se coloca con ellos

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const list  = () => (all[page] = all[page] || []);
  const find  = id => list().find(b => b.id === id);

  // ── Historial ──────────────────────────────────────────────────────────────
  const snapshot = () => JSON.stringify(all);

  function pushHistory(before) {
    undoStack.push(before);
    if (undoStack.length > PAGE_HISTORY) undoStack.shift();
    redoStack = [];
  }

  function restore(json) {
    all = JSON.parse(json);
    if (sel && !find(sel)) sel = null;
    render();
    onChange(getAll());
    onState();
  }

  // ── Dibujo ─────────────────────────────────────────────────────────────────

  // Ajusta el ancho de la página al zoom actual. Con zoom 1 cabe justo en el visor.
  function applySize() {
    const available = Math.max(scroll.clientWidth - 24, 120);
    pageEl.style.width = `${Math.round(available * zoom)}px`;
    // El contenido de los elementos (p. ej. el tamaño del texto) depende del tamaño en pantalla
    if (items && !drag && editingId === null) render();
  }

  // ── Edición directa de texto sobre la página (modo items) ──────────────────
  function finishTextEdit({ refocus = false } = {}) {
    if (editingId === null) return;
    const before = editBefore;
    editingId = null;
    editBefore = null;
    if (before !== null && snapshot() !== before) {
      pushHistory(before);
      onChange(getAll());
    }
    render();
    onState();
    if (refocus) scroll.focus({ preventScroll: true });
  }

  function startTextEdit(id, { selectAll = false } = {}) {
    if (!items) return;
    const b = find(id);
    if (!b) return;
    if (editingId !== null && editingId !== id) finishTextEdit();
    sel = id;
    editingId = id;
    editBefore = snapshot();
    render();
    onState();
    const ta = layer.querySelector(`[data-id="${id}"] .pe-text-editor`);
    if (!ta) { editingId = null; editBefore = null; return; }
    ta.focus({ preventScroll: true });
    if (selectAll) ta.select();
    else {
      const end = ta.value.length;
      ta.setSelectionRange(end, end);
    }
  }

  // ── Líneas y flechas: se editan desde sus dos extremos ─────────────────────
  // Un segmento se guarda como recuadro (x, y, w, h) más dir ('down': de arriba-izquierda a
  // abajo-derecha; 'up': de abajo-izquierda a arriba-derecha) y flip (la punta va en el extremo
  // izquierdo). p1 es el inicio y p2 el final (donde va la punta de una flecha).
  const isSegment = b => items && (b.type === 'line' || b.type === 'arrow');

  function segmentPoints(b) {
    const izq = { x: b.x, y: b.dir === 'up' ? b.y + b.h : b.y };
    const der = { x: b.x + b.w, y: b.dir === 'up' ? b.y : b.y + b.h };
    return b.flip ? { p1: der, p2: izq } : { p1: izq, p2: der };
  }

  function setSegment(b, p1, p2) {
    const flip = p1.x > p2.x;
    const izq = flip ? p2 : p1, der = flip ? p1 : p2;
    Object.assign(b, { x: Math.min(p1.x, p2.x), y: Math.min(p1.y, p2.y), w: Math.abs(p2.x - p1.x), h: Math.abs(p2.y - p1.y), dir: izq.y <= der.y ? 'down' : 'up', flip });
  }

  // Tiradores en los extremos, en la esquina del recuadro donde cae cada uno
  function segmentHandles(b) {
    const { p1, p2 } = segmentPoints(b);
    const esquina = p => `${p.y > b.y + b.h / 2 ? 's' : 'n'}${p.x > b.x + b.w / 2 ? 'e' : 'w'}`;
    return [['p1', p1], ['p2', p2]].map(([h, p]) =>
      `<span class="ptool-handle ptool-end ptool-h-${esquina(p)}" data-handle="${h}" title="Arrastra para mover este extremo"></span>`).join('');
  }

  function render() {
    if (page < 0) { layer.innerHTML = ''; return; }
    const pageSize = { width: img.clientWidth, height: img.clientHeight };
    layer.innerHTML = list().map(b => {
      const selected = b.id === sel;
      const handles = stamps || b.keepAspect ? PAGE_CORNERS : PAGE_HANDLES;
      // Sin imagen (las firmas están bloqueadas) la firma colocada se ve como un marcador
      const src = stamps ? resolveSrc(b.sig) : '';
      // Una firma girada gira con su recuadro, esquinas y tirador: así se ve hacia dónde quedó
      const turn = stamps && b.rot ? `;transform:rotate(${b.rot}deg)` : '';
      const editing = items && b.id === editingId;
      const content = items ? renderContent(b, pageSize, { editing })
        : !stamps ? '' : src ? `<img src="${src}" alt="" draggable="false">` : '<span class="ptool-locked">Firma bloqueada</span>';
      const kind = stamps ? ' is-stamp' : items ? ` is-item is-${b.type}` : '';
      return `<div class="ptool-item${kind}${selected ? ' is-selected' : ''}${editing ? ' is-editing' : ''}" data-id="${b.id}"
        style="left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%${turn}">
        ${content}
        ${selected ? (isSegment(b) ? segmentHandles(b) : handles.map(h => `<span class="ptool-handle ptool-h-${h}" data-handle="${h}"></span>`).join('')) : ''}
        ${selected && stamps && src ? '<span class="ptool-rotate" data-rotate title="Arrastra en círculo para girar la firma (con Mayús, de 15° en 15°)"></span>' : ''}
      </div>`;
    }).join('');
    if (editingId !== null) {
      const ta = layer.querySelector(`[data-id="${editingId}"] .pe-text-editor`);
      if (ta) {
        ta.addEventListener('input', () => {
          const b = find(editingId);
          if (!b) return;
          b.text = ta.value;
          onChange(getAll());
        });
        ta.addEventListener('blur', () => {
          if (editingId !== null) finishTextEdit();
        });
      }
    }
  }

  // Posición del puntero como fracción de la página
  function pointInPage(e) {
    const r = img.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
  }

  // ── Gestos ─────────────────────────────────────────────────────────────────

  // Redimensiona una firma desde una esquina manteniendo su proporción (b.ar = ancho / alto en
  // fracciones de página). La esquina opuesta permanece fija.
  function resizeStamp(b, s, handle, p) {
    const west = handle.includes('w'), north = handle.includes('n');
    const ax = west ? s.x + s.w : s.x, ay = north ? s.y + s.h : s.y;
    const maxW = west ? ax : 1 - ax, maxH = north ? ay : 1 - ay;
    const w = clamp(Math.abs(p.x - ax), PAGE_MIN_SIZE, Math.min(maxW, maxH * b.ar));
    const h = w / b.ar;
    b.x = west ? ax - w : ax; b.y = north ? ay - h : ay; b.w = w; b.h = h;
  }

  // Ángulo del puntero alrededor del centro de la firma, en grados (0 = arriba, sentido del reloj)
  function pointerAngle(e) {
    return Math.atan2(e.clientX - drag.cx, drag.cy - e.clientY) * 180 / Math.PI;
  }

  // Giro con el tirador: suma al giro inicial lo que el puntero ha rodado desde que se tomó.
  // Con Mayús va de 15° en 15°; sin ella se imanta a 0°, 90°, 180° y 270° a menos de 4°.
  function applyRotate(e) {
    const b = find(drag.id);
    if (!b) return;
    let rot = (drag.start.rot || 0) + pointerAngle(e) - drag.a0;
    if (e.shiftKey) rot = Math.round(rot / 15) * 15;
    else if (Math.abs(rot - Math.round(rot / 90) * 90) < 4) rot = Math.round(rot / 90) * 90;
    b.rot = Math.round(((((rot + 180) % 360) + 360) % 360 - 180) * 10) / 10;
    const el = layer.querySelector(`[data-id="${b.id}"]`);
    if (el) el.style.transform = b.rot ? `rotate(${b.rot}deg)` : '';
  }

  // Firma girada: lleva el puntero al marco de la firma sin girar (alrededor del centro inicial),
  // para que las esquinas giradas sigan funcionando como esquinas.
  function unrotatePoint(p, s, rot) {
    const W = img.clientWidth, H = img.clientHeight, a = -rot * Math.PI / 180;
    const cx = (s.x + s.w / 2) * W, cy = (s.y + s.h / 2) * H;
    const dx = p.x * W - cx, dy = p.y * H - cy;
    return { x: (cx + dx * Math.cos(a) - dy * Math.sin(a)) / W, y: (cy + dx * Math.sin(a) + dy * Math.cos(a)) / H };
  }

  // Tras redimensionar una firma girada, la desplaza para que la esquina opuesta se quede donde
  // estaba en pantalla (al cambiar el tamaño cambia el centro de giro).
  function keepRotatedAnchor(b, s, rot) {
    const W = img.clientWidth, H = img.clientHeight, a = rot * Math.PI / 180;
    const dcx = ((s.x + s.w / 2) - (b.x + b.w / 2)) * W, dcy = ((s.y + s.h / 2) - (b.y + b.h / 2)) * H;
    // d = (I − R)·(centro inicial − centro nuevo)
    const dx = dcx - (dcx * Math.cos(a) - dcy * Math.sin(a));
    const dy = dcy - (dcx * Math.sin(a) + dcy * Math.cos(a));
    b.x += dx / W; b.y += dy / H;
  }

  function applyDrag(e) {
    if (drag.mode === 'rotate') { applyRotate(e); return; }
    let p = pointInPage(e);
    const b = find(drag.id);
    if (!b) return;
    const s = drag.start;
    const turned = stamps && b.rot && drag.mode !== 'move' && drag.mode !== 'draw';
    if (turned) p = unrotatePoint(p, s, b.rot);

    if (drag.mode === 'draw') {
      if (isSegment(b)) {
        // Líneas y flechas: del punto donde empezó el trazo (inicio) al puntero (final)
        setSegment(b, { x: drag.ax, y: drag.ay }, p);
      } else {
        b.x = Math.min(drag.ax, p.x); b.y = Math.min(drag.ay, p.y);
        b.w = Math.abs(p.x - drag.ax); b.h = Math.abs(p.y - drag.ay);
      }
    } else if (drag.mode === 'p1' || drag.mode === 'p2') {
      // Un extremo sigue al puntero y el otro se queda donde estaba
      const { p1, p2 } = segmentPoints(s);
      if (drag.mode === 'p1') setSegment(b, p, p2);
      else setSegment(b, p1, p);
    } else if (drag.mode === 'move') {
      b.x = clamp(s.x + (p.x - drag.ax), 0, 1 - s.w);
      b.y = clamp(s.y + (p.y - drag.ay), 0, 1 - s.h);
    } else if (stamps || b.keepAspect) {
      resizeStamp(b, s, drag.mode, p);
      if (turned) keepRotatedAnchor(b, s, b.rot);
    } else {
      // Redimensionado libre: cada borde sigue al puntero sin cruzar el borde opuesto
      let l = s.x, r = s.x + s.w, t = s.y, bt = s.y + s.h;
      if (drag.mode.includes('w')) l  = clamp(p.x, 0, r - PAGE_MIN_SIZE);
      if (drag.mode.includes('e')) r  = clamp(p.x, l + PAGE_MIN_SIZE, 1);
      if (drag.mode.includes('n')) t  = clamp(p.y, 0, bt - PAGE_MIN_SIZE);
      if (drag.mode.includes('s')) bt = clamp(p.y, t + PAGE_MIN_SIZE, 1);
      b.x = l; b.y = t; b.w = r - l; b.h = bt - t;
    }
    // Al mover un extremo cambian la dirección y el lugar de los tiradores: se redibuja todo
    if (drag.mode === 'p1' || drag.mode === 'p2') { render(); return; }
    // Se actualiza solo el elemento en curso para que el gesto sea fluido
    const el = layer.querySelector(`[data-id="${b.id}"]`);
    if (el) Object.assign(el.style, { left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });
    // Las líneas cambian de dirección mientras se trazan: se vuelve a dibujar su contenido
    const content = el && items && drag.mode === 'draw' ? el.querySelector('.pe-content') : null;
    if (content) content.outerHTML = renderContent(b, { width: img.clientWidth, height: img.clientHeight });
  }

  function startDrag(e, gesture, id) {
    e.preventDefault();
    scroll.focus({ preventScroll: true });
    try { pageEl.setPointerCapture(e.pointerId); } catch (_) { /* puntero no capturable: el gesto continúa sin captura */ }
    const p = pointInPage(e);
    drag = { mode: gesture, id, before: snapshot(), ax: p.x, ay: p.y, start: id ? { ...find(id) } : null };
  }

  // Coloca una firma centrada en el punto del clic y empieza a arrastrarla para ajustarla
  function placeStamp(e, stamp) {
    startDrag(e, 'move', null);                        // La instantánea del historial se toma antes de añadirla
    const pageAspect = img.naturalWidth / img.naturalHeight || 1;
    let w = stampMemory?.w ?? PAGE_STAMP_WIDTH, h = w * pageAspect / stamp.aspect;
    if (h > 0.5) { h = 0.5; w = h * stamp.aspect / pageAspect; }
    const b = {
      id: nextId++, sig: stamp.sig, w, h, ar: w / h,
      x: clamp(drag.ax - w / 2, 0, 1 - w), y: clamp(drag.ay - h / 2, 0, 1 - h),
      ...(stampMemory?.rot ? { rot: stampMemory.rot } : {}),
    };
    list().push(b);
    sel = b.id;
    drag.id = b.id;
    drag.start = { ...b };
    render();
  }

  pageEl.addEventListener('pointerdown', e => {
    if (page < 0 || e.button !== 0) return;
    if (e.target.closest('.pe-text-editor')) return;
    const handle = e.target.closest('.ptool-handle')?.dataset.handle;
    const itemEl = e.target.closest('.ptool-item');
    if (editingId !== null) {
      finishTextEdit();
      // Un clic fuera de cualquier elemento cierra la edición sin dibujar uno nuevo
      if (!handle && !itemEl) return;
    }

    if (e.target.closest('[data-rotate]') && itemEl) {
      // Tirador de giro: el centro de la firma en pantalla es el eje del gesto
      startDrag(e, 'rotate', Number(itemEl.dataset.id));
      const r = itemEl.getBoundingClientRect();
      drag.cx = r.left + r.width / 2;
      drag.cy = r.top + r.height / 2;
      drag.a0 = pointerAngle(e);
      itemEl.classList.add('is-rotating');
    } else if (handle && itemEl) {
      startDrag(e, handle, Number(itemEl.dataset.id));
    } else if (itemEl) {
      sel = Number(itemEl.dataset.id);
      render();
      onState();
      startDrag(e, 'move', sel);
    } else if (stamps) {
      const stamp = getStamp();
      if (stamp) placeStamp(e, stamp);
      else onNeedStamp();
    } else if (items) {
      const tool = getTool();
      if (!tool) {
        // Sin herramienta de dibujo, un clic en una zona libre quita la selección
        sel = null;
        render();
        onState();
        return;
      }
      startDrag(e, 'draw', null);
      const b = { id: nextId++, type: tool.type, ...tool.defaults, x: drag.ax, y: drag.ay, w: 0, h: 0, clickSize: tool.clickSize || null };
      list().push(b);
      sel = b.id;
      drag.id = b.id;
      render();
    } else {
      // Arrastre sobre una zona libre: se dibuja un cuadro nuevo
      startDrag(e, 'draw', null);                      // La instantánea del historial se toma antes de añadirlo
      const b = { id: nextId++, x: drag.ax, y: drag.ay, w: 0, h: 0 };
      list().push(b);
      sel = b.id;
      drag.id = b.id;
      render();
    }
  });

  pageEl.addEventListener('pointermove', e => { if (drag) applyDrag(e); });

  function endDrag(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    try { pageEl.releasePointerCapture(e.pointerId); } catch (_) { /* ya liberado */ }

    // Un clic sin arrastre no deja un cuadro vacío; en el modo items, los elementos con
    // tamaño por omisión (texto, corrector) se crean con ese tamaño en el punto del clic
    if (d.mode === 'draw') {
      const b = find(d.id);
      const rect = img.getBoundingClientRect();
      const isLine = b && (b.type === 'line' || b.type === 'arrow');
      const tooSmall = !b || (isLine
        ? Math.hypot(b.w * rect.width, b.h * rect.height) < PAGE_MIN_DRAW * 2
        : b.w * rect.width < PAGE_MIN_DRAW || b.h * rect.height < PAGE_MIN_DRAW);
      if (tooSmall && b?.clickSize) {
        b.w = Math.min(b.clickSize.w, 1 - b.x);
        b.h = Math.min(b.clickSize.h, 1 - b.y);
      } else if (tooSmall) {
        all[page] = list().filter(x => x.id !== d.id);
        sel = null;
      }
      if (b) delete b.clickSize;
    }
    // Una firma redimensionada fija el tamaño de las siguientes que se coloquen
    if (stamps && d.mode !== 'move' && d.mode !== 'draw') {
      const b = find(d.id);
      if (b) stampMemory = { w: b.w, rot: b.rot || 0 };
    }
    render();
    if (snapshot() !== d.before) {
      pushHistory(d.before);
      onChange(getAll());
    }
    onState();
    // Al crear un recuadro de texto se abre la escritura directa con el texto inicial seleccionado
    if (items && d.mode === 'draw') {
      const created = find(d.id);
      if (created && created.type === 'text') startTextEdit(created.id, { selectAll: true });
    }
  }
  pageEl.addEventListener('pointerup', endDrag);
  pageEl.addEventListener('pointercancel', endDrag);
  pageEl.addEventListener('dblclick', e => {
    if (e.target.closest('.pe-text-editor')) return;
    const itemEl = e.target.closest('.ptool-item');
    if (items && itemEl) onEditText(find(Number(itemEl.dataset.id)));
  });

  // ── Teclado ────────────────────────────────────────────────────────────────
  scroll.addEventListener('keydown', e => {
    if (editingId !== null) {
      if (e.key === 'Escape') { e.preventDefault(); finishTextEdit({ refocus: true }); }
      return;
    }
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); e.shiftKey ? api.redo() : api.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && key === 'y') { e.preventDefault(); api.redo(); return; }
    if (key === 'escape') { sel = null; render(); onState(); return; }
    if (sel === null) return;

    if (items && (key === 'enter' || key === 'f2')) {
      const b = find(sel);
      if (b) { e.preventDefault(); onEditText(b); }
      return;
    }
    if (key === 'delete' || key === 'backspace') { e.preventDefault(); api.removeSelected(); return; }

    const step = e.shiftKey ? 0.01 : 0.002;
    const move = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[key];
    const b = move && find(sel);
    if (!b) return;
    e.preventDefault();
    pushHistory(snapshot());
    b.x = clamp(b.x + move[0], 0, 1 - b.w);
    b.y = clamp(b.y + move[1], 0, 1 - b.h);
    render();
    onChange(getAll());
    onState();
  });

  new ResizeObserver(applySize).observe(scroll);

  // ── Exportación de los elementos ───────────────────────────────────────────
  // Objeto { índice: [{ x, y, w, h, sig? }] } sin ids internos ni páginas vacías; en el modo
  // items, cada elemento con todas sus propiedades
  function getAll() {
    const out = {};
    for (const [i, list] of Object.entries(all)) {
      if (!list.length) continue;
      out[i] = items
        ? list.map(({ id, ar, clickSize, ...rest }) => rest)
        : list.map(({ x, y, w, h, sig, rot }) => (sig ? { x, y, w, h, sig, ...(rot ? { rot } : {}) } : { x, y, w, h }));
    }
    return out;
  }

  // ── API pública ────────────────────────────────────────────────────────────
  const api = {
    // Inicia una sesión con los elementos guardados (o vacía) y reinicia el historial
    open(items = {}) {
      editingId = null; editBefore = null;
      all = {};
      for (const [i, boxes] of Object.entries(items)) all[i] = boxes.map(b => ({ id: nextId++, ...b, ar: b.w / b.h }));
      sel = null; undoStack = []; redoStack = []; page = -1;
      stampMemory = null;   // Cada documento empieza con el tamaño y el giro por omisión
    },

    // Muestra una página; url es la imagen rasterizada
    showPage(index, url) {
      finishTextEdit();
      page = index;
      sel = null;
      empty.hidden = true;
      scroll.hidden = false;
      img.src = url;
      applySize();
      scroll.scrollTo(0, 0);
      render();
      onState();
    },

    // Vuelve a dibujar la página actual (p. ej. al cambiar la biblioteca de firmas)
    refresh() { render(); },

    startTextEdit,
    finishTextEdit,

    // Elemento seleccionado (copia) o null
    getSelected() {
      const b = sel !== null && find(sel);
      return b ? { ...b } : null;
    },

    // Cambia propiedades del elemento seleccionado. history = false agrupa una edición continua
    // (p. ej. escribir) en el paso de deshacer que se abrió con la primera.
    updateSelected(patch, { history = true } = {}) {
      if (editingId !== null) finishTextEdit();
      const b = sel !== null && find(sel);
      if (!b) return;
      if (history) pushHistory(snapshot());
      Object.assign(b, patch);
      if (b.keepAspect && b.h) b.ar = b.w / b.h;
      if (stamps) stampMemory = { w: b.w, rot: b.rot || 0 };
      render();
      onChange(getAll());
      onState();
    },

    // Abre un paso de deshacer para una edición continua (antes de llamar a updateSelected con
    // history: false)
    beginEdit() { if (sel !== null) pushHistory(snapshot()); },

    // Agrega un elemento a la página actual, centrado si no trae posición, y lo selecciona
    addItem(item) {
      if (page < 0) return;
      finishTextEdit();
      pushHistory(snapshot());
      const b = { id: nextId++, ...item };
      if (b.x === undefined) b.x = clamp(0.5 - b.w / 2, 0, 1 - b.w);
      if (b.y === undefined) b.y = clamp(0.5 - b.h / 2, 0, 1 - b.h);
      if (b.keepAspect) b.ar = b.w / b.h;
      list().push(b);
      sel = b.id;
      render();
      onChange(getAll());
      onState();
    },

    clear() {
      editingId = null; editBefore = null;
      page = -1; all = {}; sel = null; undoStack = []; redoStack = [];
      scroll.hidden = true;
      empty.hidden = false;
      img.removeAttribute('src');
      layer.innerHTML = '';
      onState();
    },

    hasPage: () => page >= 0,
    getAll,
    countPage: () => (page >= 0 ? list().length : 0),
    countAll:  () => Object.values(getAll()).reduce((n, l) => n + l.length, 0),
    hasSelection: () => sel !== null,
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,

    undo() {
      finishTextEdit();
      if (!undoStack.length) return;
      redoStack.push(snapshot());
      restore(undoStack.pop());
    },

    redo() {
      finishTextEdit();
      if (!redoStack.length) return;
      undoStack.push(snapshot());
      restore(redoStack.pop());
    },

    removeSelected() {
      finishTextEdit();
      if (sel === null) return;
      pushHistory(snapshot());
      all[page] = list().filter(b => b.id !== sel);
      sel = null;
      render();
      onChange(getAll());
      onState();
    },

    // Quita todos los elementos de la página actual
    clearPage() {
      finishTextEdit();
      if (page < 0 || !list().length) return;
      pushHistory(snapshot());
      all[page] = [];
      sel = null;
      render();
      onChange(getAll());
      onState();
    },

    // Quita de todas las páginas las firmas de una firma de la biblioteca que se eliminó
    removeSignature(sig) {
      let changed = false;
      for (const i of Object.keys(all)) {
        const kept = all[i].filter(b => b.sig !== sig);
        if (kept.length !== all[i].length) { all[i] = kept; changed = true; }
      }
      if (!changed) return;
      if (sel && !find(sel)) sel = null;
      render();
      onChange(getAll());
      onState();
    },

    // Copia el elemento seleccionado a la misma posición en el resto de páginas (encabezados,
    // pies de página, sellos y firmas que se repiten)
    copySelectedToAll(pageCount) {
      const b = sel !== null && find(sel);
      if (!b) return 0;
      pushHistory(snapshot());
      let copied = 0;
      for (let i = 0; i < pageCount; i++) {
        if (i === page) continue;
        (all[i] = all[i] || []).push({ ...b, id: nextId++ });
        copied++;
      }
      onChange(getAll());
      onState();
      return copied;
    },

    // Zoom como múltiplo del ajuste al ancho. step = +1 / -1 recorre los niveles; 0 ajusta.
    zoomBy(step) {
      if (step === 0) zoom = 1;
      else {
        const i = PAGE_ZOOMS.findIndex(z => z >= zoom - 1e-6);
        zoom = PAGE_ZOOMS[clamp((i < 0 ? PAGE_ZOOMS.length - 1 : i) + step, 0, PAGE_ZOOMS.length - 1)];
      }
      applySize();
      onState();
    },
    getZoom: () => zoom,
  };

  return api;
}
