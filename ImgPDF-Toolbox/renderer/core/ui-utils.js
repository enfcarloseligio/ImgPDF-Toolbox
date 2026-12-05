// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/ui-utils.js
// Descripción: Utilidades de interfaz compartidas por los módulos: manejo de rutas,
//              persistencia de configuración, botones de opción, cuadros de resultado,
//              listas de archivos (simple y ordenable), drag & drop, carpeta de salida y
//              selector de fuentes (sistema y Google Fonts).
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades generales ────────────────────────────────────────────────────

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function basename(filePath) {
  return (filePath || '').replace(/\\/g, '/').split('/').pop();
}

// Convierte una ruta de Windows en una URL file:/// válida (espacios, # y ?) para <img>.
function toFileUrl(filePath) {
  return 'file:///' + encodeURI(filePath.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

// Peso legible: «1.5 MB», «320 KB»…
function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function dirname(filePath) {
  const norm = (filePath || '').replace(/\\/g, '/');
  return norm.substring(0, norm.lastIndexOf('/'));
}

// Escapa un texto para usarlo dentro de un atributo HTML (p. ej. value="…" con comillas).
// Texto legible de un error, sin el prefijo que agrega Electron a los fallos de un canal IPC.
function errorText(e) {
  return String(e?.message || e || 'Error desconocido')
    .replace(/^Error invoking remote method '[^']+':\s*/, '').replace(/^Error:\s*/, '');
}

// Muestra u oculta un bloque de la plantilla; si el bloque es lo único de su paso, oculta el
// paso completo (para no dejar una tarjeta vacía con su título).
function setBlockVisible(id, visible) {
  const block = document.getElementById(id);
  if (!block) return;
  const step = block.closest('.step');
  const target = step && step.querySelectorAll('.option-group').length <= 1 ? step : block;
  target.style.display = visible ? '' : 'none';
}

// Escapa texto para insertarlo como contenido HTML (nombres de archivo, mensajes de error).
function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function escapeAttr(text) {
  return String(text ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Valor de un <input type="number">: acepta 0, acota a sus atributos min y max y, si el
// campo está vacío o no es un número, devuelve el valor por defecto.
function numInputValue(input, fallback) {
  const value = parseFloat(input.value);
  if (Number.isNaN(value)) return fallback;
  const min = input.min === '' ? -Infinity : parseFloat(input.min);
  const max = input.max === '' ?  Infinity : parseFloat(input.max);
  return Math.min(max, Math.max(min, value));
}

// ── Persistencia de configuración por módulo ────────────────────────────────

async function saveModuleConfig(moduleId, config) {
  try {
    const key      = `moduleConfig_${moduleId}`;
    const existing = await window.api.storeGet(key) || {};
    await window.api.storeSet(key, { ...existing, ...config });
  } catch (_) {}
}

async function loadModuleConfig(moduleId, defaults = {}) {
  try {
    const key    = `moduleConfig_${moduleId}`;
    const stored = await window.api.storeGet(key);
    if (!stored) return { ...defaults };
    return { ...defaults, ...stored };
  } catch (_) {
    return { ...defaults };
  }
}

// ── Botones de opción ───────────────────────────────────────────────────────

// options: [{ label, value, icon?, swatch? }]
//   icon:   nombre de un icono de assets/svg/
//   swatch: muestra un punto con el color indicado en value
function optButtons(container, options, defaultVal, cb, onSave) {
  if (!container) return;
  container.innerHTML = '';
  container.setAttribute('role', 'group');
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.type        = 'button';
    btn.className   = 'opt-btn' + (opt.value === defaultVal ? ' active' : '');
    btn.setAttribute('aria-pressed', String(opt.value === defaultVal));
    if (opt.icon)   btn.insertAdjacentHTML('beforeend', icon(opt.icon, 16) + ' ');
    if (opt.swatch) btn.insertAdjacentHTML('beforeend', `<span class="swatch" style="background:${opt.value}"></span>`);
    btn.appendChild(document.createTextNode(opt.label));
    btn.addEventListener('click', () => {
      container.querySelectorAll('.opt-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      cb(opt.value);
      if (onSave) onSave(opt.value);
    });
    container.appendChild(btn);
  });
}

// ── Cuadros de resultado y progreso ─────────────────────────────────────────

const RESULT_ICONS = { success: 'check-circle', error: 'x-circle', warning: 'alert', info: 'info' };

function resultBox(type, title, items = [], canOpenFolder = false) {
  const id  = canOpenFolder && state.outputDir ? `open-dir-${Date.now()}` : null;
  const dir = id ? `<div class="result-dir">Carpeta: ${escapeHtml(state.outputDir)}</div>` : '';
  const btn = id ? `<button class="btn-open-dir" type="button" id="${id}" title="${escapeAttr(state.outputDir)}">${iconLabel('folder-open', 'Abrir carpeta de salida')}</button>` : '';
  const html = `<div class="result-box ${type}">
    <div class="result-title">${icon(RESULT_ICONS[type], 16)} ${title}</div>
    ${items.map(i => `<div class="result-item">${i}</div>`).join('')}
    ${dir}
    ${btn}
  </div>`;
  if (id) {
    requestAnimationFrame(() => {
      document.getElementById(id)?.addEventListener('click', () => {
        window.api.openFolder(state.outputDir);
      });
    });
  }
  return html;
}

function progressBar(pct = 40) {
  return `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>`;
}

// ── Panel de progreso real ───────────────────────────────────────────────────
// Muestra el avance enviado por el proceso principal (evento 'progress'): archivo en
// curso, páginas procesadas del total y salida generada. Lo usan todas las herramientas.

function createProgressPanel(containerId) {
  const box = () => document.getElementById(containerId);

  return {
    handle(data) {
      const el = box();
      if (!el) return;
      const unit = data.unit || 'páginas';

      if (data.phase === 'start' || !el.querySelector('.progress-fill')) {
        el.style.display = 'flex';
        el.innerHTML = `
          <div class="progress-head">
            <span class="progress-label">Preparando…</span>
            <span class="progress-count">0 / ${data.totalPages || 0} ${unit}</span>
          </div>
          <div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Progreso de la operación"><div class="progress-fill" style="width:0%"></div></div>
          <div class="progress-detail"></div>`;
        if (data.phase === 'start') return;
      }

      const total = data.totalPages || 0;
      const done  = data.globalPage || 0;
      const pct   = data.phase === 'done' ? 100 : (total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0);

      el.querySelector('.progress-fill').style.width = `${pct}%`;
      el.querySelector('.progress-bar')?.setAttribute('aria-valuenow', String(pct));
      el.querySelector('.progress-count').textContent = total > 0 ? `${pct}% · ${done} / ${total} ${unit}` : `${done} / ${total} ${unit}`;

      if (data.phase === 'done') {
        el.querySelector('.progress-label').textContent = 'Completado';
        return;
      }

      el.querySelector('.progress-label').textContent = data.stage
        || `Procesando ${data.currentFileName || ''} (${data.currentFile}/${data.totalFiles})`;

      const parts = [];
      if (data.currentOut) parts.push(`→ ${data.currentOut}`);
      if (unit === 'páginas' && data.currentFilePages) parts.push(`página ${data.currentPage} de ${data.currentFilePages}`);
      el.querySelector('.progress-detail').textContent = parts.join('  ·  ');
    },

    hide() {
      const el = box();
      if (el) { el.style.display = 'none'; el.innerHTML = ''; }
    },
  };
}

// Ejecuta task() mostrando en containerId el progreso real emitido por el módulo indicado.
// Se suscribe antes de iniciar y siempre se desuscribe al terminar (también si falla).
// Nunca lanza: si la operación falla devuelve una lista con un resultado de error que también
// lleva ok: false y error, para que funcionen igual las herramientas que esperan una lista de
// resultados y las que esperan un solo objeto, y la interfaz salga siempre del modo «procesando».
async function runWithProgress(moduleId, containerId, task) {
  const panel = createProgressPanel(containerId);
  const unsubscribe = window.api.onProgress(data => {
    if (data.module === moduleId) panel.handle(data);
  });
  try {
    return await task();
  } catch (e) {
    const error = errorText(e);
    return Object.assign([{ file: '', ok: false, error }], { ok: false, error });
  } finally {
    unsubscribe();
    panel.hide();
  }
}

// ── Zona de archivos estándar ────────────────────────────────────────────────
// Todas las herramientas usan la misma caja de entrada, con la misma estructura y los
// mismos textos: «Seleccionar PDF» (admite uno), «Seleccionar PDFs» (varios),
// «Seleccionar imagen» e «Seleccionar imágenes».

const FILE_KINDS = {
  pdf:   { one: 'PDF',    many: 'PDFs',     none: 'Ningún PDF seleccionado',      extensions: ['pdf'],                dialogName: 'PDF' },
  image: { one: 'imagen', many: 'imágenes', none: 'Ninguna imagen seleccionada', extensions: ['png', 'jpg', 'jpeg'], dialogName: 'Imágenes' },
  // Herramientas de imagen que aceptan todos los formatos que ImageMagick puede leer
  imageAny: { one: 'imagen', many: 'imágenes', none: 'Ninguna imagen seleccionada', dialogName: 'Imágenes',
              extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'avif', 'heic', 'heif', 'ico', 'jxl', 'svg'] },
  // Fotos: formatos que pueden guardar metadatos de cámara y ubicación (EXIF, XMP)
  photo: { one: 'imagen', many: 'imágenes', none: 'Ninguna imagen seleccionada', dialogName: 'Fotos',
           extensions: ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'avif', 'heic', 'heif', 'jxl'] },
};

// Contador de la zona: «0 PDFs», «1 PDF», «3 imágenes»…
function fileCountText(count, kind = 'pdf') {
  const k = FILE_KINDS[kind];
  return `${count} ${count === 1 ? k.one : k.many}`;
}

// Aviso de lista vacía acorde al tipo de archivo de la zona.
function fileEmptyHtml(kind = 'pdf') {
  return `<span class="file-empty">${FILE_KINDS[kind].none}</span>`;
}

// Diálogo de selección filtrado por tipo (extensions permite restringir aún más).
function pickFiles(kind = 'pdf', extensions = FILE_KINDS[kind].extensions) {
  return window.api.selectFiles([{ name: FILE_KINDS[kind].dialogName, extensions }]);
}

// HTML de la caja de archivos. Los ids se pasan explícitos porque cada módulo enlaza sus
// eventos por id. Sin badge no se muestra contador (p. ej. Separar PDF).
function fileZoneHtml({ zone, pick, clear, badge, list, kind = 'pdf', multiple = true }) {
  const noun = FILE_KINDS[kind][multiple ? 'many' : 'one'];
  return `<div class="file-zone" id="${zone}" data-kind="${kind}">
      ${badge ? `<div class="file-zone-header"><span class="file-count-badge" id="${badge}">${fileCountText(0, kind)}</span></div>` : ''}
      <div class="btn-row">
        <button class="btn-secondary" type="button" id="${pick}">${icon('folder-open', 16)} Seleccionar ${noun}</button>
        <button class="btn-secondary" type="button" id="${clear}" style="display:none">${icon('trash', 16)} Limpiar</button>
        <span class="drop-hint">O arrastra y suelta aquí</span>
      </div>
      <div class="file-list" id="${list}">${fileEmptyHtml(kind)}</div>
    </div>`;
}

// ── Fila de carpeta de salida ───────────────────────────────────────────────

function outputDirRow(id) {
  const saved = state.outputDir || 'No seleccionada';
  return `<div class="output-row">
    <button class="btn-secondary btn-sm" type="button" id="${id}-pick">${iconLabel('folder', 'Seleccionar carpeta')}</button>
    <span class="output-path" id="${id}-path" title="${escapeAttr(saved)}">${escapeHtml(saved)}</span>
  </div>`;
}

// ── Lista simple (sin orden, sin drag) ──────────────────────────────────────
function renderFileList(containerId, files, onRemove) {
  const list = document.getElementById(containerId);
  if (!list) return;
  const kind = list.closest('.file-zone')?.dataset.kind;
  list.classList.remove('igal', 'is-sortable');
  if (!files.length) {
    list.innerHTML = fileEmptyHtml(kind);
    return;
  }
  // Las imágenes se muestran en miniaturas (core/image-gallery.js)
  if (kind === 'image' || kind === 'imageAny') return renderImageGallery(list, files, { onRemove });
  list.innerHTML = files.map((f, i) => `
    <div class="file-item">
      <span class="file-name">${icon('file', 14)} ${escapeHtml(basename(f))}</span>
      <button class="file-remove" type="button" data-idx="${i}" title="Quitar" aria-label="Quitar ${escapeAttr(basename(f))}">${icon('close', 14)}</button>
    </div>`).join('');
  list.querySelectorAll('.file-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      if (onRemove) onRemove(files[parseInt(btn.dataset.idx)]);
    });
  });
}

// ── renderOrderedFileList ────────────────────────────────────────────────────
// Lista con flechas ↑↓, drag-handle, soporte de teclado (Ctrl+↑ / Ctrl+↓ y Supr) y botón eliminar.
// Soporta archivos duplicados (mismo path en varias posiciones) y metadatos opcionales por fila.
function renderOrderedFileList(containerId, files, onChange, options = {}) {
  const { showDrag = true, showArrows = true, renderMeta = null } = options;
  const list = document.getElementById(containerId);
  if (!list) return;

  const parentZone = list.closest('.file-zone');
  const dropScope  = parentZone || list;
  if (parentZone) parentZone.classList.remove('drag-active');

  list.classList.remove('igal', 'is-sortable');
  if (!files.length) {
    list.innerHTML = fileEmptyHtml(parentZone?.dataset.kind);
    return;
  }
  // Las imágenes se muestran en miniaturas, ordenables (core/image-gallery.js)
  if (parentZone?.dataset.kind === 'image' || parentZone?.dataset.kind === 'imageAny') {
    return renderImageGallery(list, files, { onChange });
  }

  // Devuelve el foco al control equivalente tras reordenar o quitar con teclado
  const restoreFocus = (targetIndex, preferredSelector) => {
    requestAnimationFrame(() => {
      const targetList = document.getElementById(containerId);
      if (!targetList) return;
      const rows = targetList.querySelectorAll('.file-item');
      if (!rows.length) {
        targetList.closest('.file-zone')?.querySelector('button')?.focus();
        return;
      }
      const row = rows[Math.max(0, Math.min(targetIndex, rows.length - 1))];
      if (!row) return;
      const preferred = row.querySelector(preferredSelector);
      const fallback = row.querySelector('.btn-order:not(:disabled), .file-remove');
      (preferred && !preferred.disabled ? preferred : fallback)?.focus();
    });
  };

  list.innerHTML = '';

  files.forEach((f, i) => {
    const item = document.createElement('div');
    item.className = 'file-item';
    item.dataset.index = i;
    const name = basename(f);
    const posLabel = `(${i + 1} de ${files.length})`;

    const dragHtml = showDrag
      ? `<span class="file-drag-handle" draggable="true" title="Arrastrar para reordenar" aria-hidden="true">${icon('drag-handle', 14)}</span>`
      : '';

    const metaHtml = typeof renderMeta === 'function' ? (renderMeta(f, i) || '') : '';

    const arrowsHtml = showArrows
      ? `<button class="btn-order btn-order-up" type="button" title="Subir (Ctrl+↑)" aria-label="Subir ${escapeAttr(name)} ${posLabel}" ${i === 0 ? 'disabled' : ''}>${icon('arrow-up', 14)}</button>
         <button class="btn-order btn-order-down" type="button" title="Bajar (Ctrl+↓)" aria-label="Bajar ${escapeAttr(name)} ${posLabel}" ${i === files.length - 1 ? 'disabled' : ''}>${icon('arrow-down', 14)}</button>`
      : '';

    item.innerHTML = `
      <div style="display:flex;align-items:center;overflow:hidden;flex:1;gap:0.35rem;min-width:0">
        ${dragHtml}
        <span class="file-order" style="font-weight:600;font-size:0.8rem;color:var(--primary);min-width:1.2rem">${i + 1}.</span>
        <span class="file-name" title="${escapeAttr(f)}">${icon('file', 14)} ${escapeHtml(name)}</span>
      </div>
      ${metaHtml ? `<div class="file-meta">${metaHtml}</div>` : ''}
      <div class="file-actions" style="display:flex;align-items:center;gap:0.35rem;margin-left:0.5rem">
        ${arrowsHtml}
        <button class="file-remove" type="button" title="Quitar (Supr)" aria-label="Quitar ${escapeAttr(name)} ${posLabel}">${icon('close', 14)}</button>
      </div>`;

    const handle  = item.querySelector('.file-drag-handle');
    const btnUp   = item.querySelector('.btn-order-up');
    const btnDown = item.querySelector('.btn-order-down');
    const btnRm   = item.querySelector('.file-remove');

    const moveUp = () => {
      if (i <= 0) return;
      [files[i - 1], files[i]] = [files[i], files[i - 1]];
      onChange(files);
      restoreFocus(i - 1, '.btn-order-up');
    };

    const moveDown = () => {
      if (i >= files.length - 1) return;
      [files[i], files[i + 1]] = [files[i + 1], files[i]];
      onChange(files);
      restoreFocus(i + 1, '.btn-order-down');
    };

    const removeItem = () => {
      files.splice(i, 1);
      onChange(files);
      restoreFocus(Math.min(i, files.length - 1), '.file-remove');
    };

    if (btnUp) {
      btnUp.addEventListener('click', e => {
        e.stopPropagation();
        moveUp();
      });
    }
    if (btnDown) {
      btnDown.addEventListener('click', e => {
        e.stopPropagation();
        moveDown();
      });
    }

    btnRm.addEventListener('click', e => {
      e.stopPropagation();
      removeItem();
    });

    item.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.altKey) && e.key === 'ArrowUp' && showArrows) {
        e.preventDefault();
        moveUp();
      } else if ((e.ctrlKey || e.altKey) && e.key === 'ArrowDown' && showArrows) {
        e.preventDefault();
        moveDown();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        removeItem();
      }
    });

    if (handle) {
      handle.addEventListener('dragstart', e => {
        orderedDragFrom = i;
        item.style.opacity = '0.4';
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(i));
      });

      handle.addEventListener('dragend', () => {
        orderedDragFrom = null;
        item.style.opacity = '1';
        clearDropIndicator(dropScope);
      });
    }

    list.appendChild(item);
  });

  // Reordenamiento interno: el punto de inserción se calcula con la posición del cursor.
  // Se asignan como propiedades para no acumular listeners en cada renderizado.
  list.ondragover = e => {
    if (orderedDragFrom === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    showDropIndicator(dropScope, getDropIndex(dropScope, e));
  };

  list.ondragleave = e => {
    if (!list.contains(e.relatedTarget)) clearDropIndicator(dropScope);
  };

  list.ondrop = e => {
    if (orderedDragFrom === null) return;
    e.preventDefault();
    let target = getDropIndex(dropScope, e);
    clearDropIndicator(dropScope);
    const from = orderedDragFrom;
    orderedDragFrom = null;
    if (target === null) return;
    if (from < target) target -= 1;
    if (target === from) return;
    const [moved] = files.splice(from, 1);
    files.splice(target, 0, moved);
    onChange(files);
  };
}

// ── Posición de inserción al soltar ──────────────────────────────────────────
// Índice del que se está arrastrando en la lista ordenable (null si no hay arrastre interno).
let orderedDragFrom = null;

// Calcula en qué posición de la lista se insertará lo que se suelte:
//  - sobre la lista: antes del primer elemento cuya mitad queda por debajo del cursor;
//  - fuera de la lista pero dentro del recuadro: al final;
//  - lista vacía: null (el consumidor añade al final).
function getDropIndex(zone, e) {
  const list  = zone.querySelector('.file-list');
  const items = list ? Array.from(list.querySelectorAll('.file-item')) : [];
  if (!items.length) return null;

  const box = list.getBoundingClientRect();
  const inside = e.clientX >= box.left && e.clientX <= box.right &&
                 e.clientY >= box.top  && e.clientY <= box.bottom;
  if (!inside) return items.length;

  for (let i = 0; i < items.length; i++) {
    const r = items[i].getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) return i;
  }
  return items.length;
}

// Marca con una línea la posición donde se insertará el elemento.
function showDropIndicator(zone, index) {
  clearDropIndicator(zone);
  const items = zone.querySelectorAll('.file-list .file-item');
  if (index === null || !items.length) return;
  if (index < items.length) items[index].classList.add('drop-before');
  else items[items.length - 1].classList.add('drop-after');
}

function clearDropIndicator(zone) {
  zone.querySelectorAll('.drop-before, .drop-after')
    .forEach(el => el.classList.remove('drop-before', 'drop-after'));
}

// Devuelve una copia de list con items insertados en index (undefined/null = al final).
function insertAt(list, items, index) {
  const i = index == null ? list.length : Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, i), ...items, ...list.slice(i)];
}

// ── Drag & drop externo (desde el SO hacia la zona) ─────────────────────────
// Implementación minimalista: no debe usarse stopPropagation() en dragover/drop,
// ya que rompe el DataTransfer de Chromium y solo entrega 1 archivo al soltar varios.
// onDrop(paths, index): index es la posición de inserción según dónde se suelta
// (undefined = al final). Solo reacciona a archivos externos, no al reordenamiento interno.
function bindDragDrop(zoneId, extensions, onDrop) {
  const zone = document.getElementById(zoneId);
  if (!zone) return;
  zone.dataset.dropZone = '';   // las protecciones globales de app.js no tocan el arrastre aquí

  const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files');

  zone.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    zone.classList.add('drag-active');
    showDropIndicator(zone, getDropIndex(zone, e));
  });

  zone.addEventListener('dragleave', e => {
    if (zone.contains(e.relatedTarget)) return;
    zone.classList.remove('drag-active');
    clearDropIndicator(zone);
  });

  zone.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    zone.classList.remove('drag-active');
    const index = getDropIndex(zone, e);
    clearDropIndicator(zone);

    const dropped = Array.from(e.dataTransfer.files).map(f => window.api.getFilePath(f)).filter(Boolean);
    const paths = dropped.filter(p => extensions.includes(p.split('.').pop().toLowerCase()));
    const rejected = dropped.length - paths.length;

    if (paths.length) {
      onDrop(paths, index ?? undefined);
      if (rejected > 0) notify.warning(`${rejected} archivo(s) omitido(s): solo se aceptan ${extensions.join(', ').toUpperCase()}.`);
    } else {
      notify.warning(`Tipo de archivo no admitido. Formatos aceptados: ${extensions.join(', ').toUpperCase()}.`);
    }
  });
}

// ── Selección de carpeta de salida ──────────────────────────────────────────

async function pickOutputDir(pathLabelId) {
  const dir = await window.api.selectFolder();
  if (dir) {
    setOutputDir(dir);
    const el = document.getElementById(pathLabelId);
    if (el) el.textContent = dir;
  }
  return dir || null;
}

async function checkDefaultOutputDir(filePath, labelId) {
  if (!state.outputDir && filePath) {
    const dir = dirname(filePath);
    setOutputDir(dir);
    const el = document.getElementById(labelId);
    if (el) el.textContent = dir;
  }
}

// ── Helper compartido: selector de fuente (sistema + Google Fonts) ─────────
// opts: { pickerId, fontSource, getFontWeight, systemFonts[], gfCatalog[],
//         onFontPath(path), onFontsLoaded?(fonts), onPreview? }
function buildFontPicker(opts) {
  const picker = document.getElementById(opts.pickerId);
  if (!picker) return;

  const baseCatalog = [
    'Roboto', 'Roboto Condensed', 'Roboto Mono', 'Roboto Serif', 'Roboto Slab', 'Roboto Flex',
    'Open Sans', 'Open Sans Condensed',
    'Lato', 'Montserrat', 'Montserrat Alternates',
    'Poppins', 'Oswald', 'Inter', 'Inter Tight',
    'Raleway', 'Nunito', 'Nunito Sans', 'Ubuntu', 'Ubuntu Condensed', 'Ubuntu Mono',
    'Rubik', 'Rubik Mono One', 'Playfair Display', 'Lora',
    'Noto Sans', 'Noto Serif', 'PT Sans', 'PT Serif',
    'Kanit', 'Merriweather', 'Merriweather Sans', 'Bebas Neue',
    'Cabin', 'Fira Sans', 'Fira Code', 'Fira Mono',
    'Barlow', 'Barlow Condensed', 'Quicksand', 'Work Sans',
    'Inconsolata', 'Titillium Web', 'Mukta', 'Heebo', 'DM Sans', 'DM Serif Display',
    'Source Sans Pro', 'Source Code Pro', 'Source Serif Pro',
    'Cinzel', 'Caveat', 'Comfortaa', 'Pacifico', 'Lobster', 'Dancing Script'
  ];

  if (!opts.gfCatalog.length) {
    opts.gfCatalog.push(...baseCatalog);
    (async () => {
      try {
        if (window.api?.getGoogleFontsCatalog) {
          const res = await window.api.getGoogleFontsCatalog();
          if (res?.ok && res.families?.length) {
            opts.gfCatalog.length = 0;
            opts.gfCatalog.push(...Array.from(new Set([...baseCatalog, ...res.families])).sort((a,b) => a.localeCompare(b)));
          }
        }
      } catch (_) {}
    })();
  }

  if (opts.fontSource === 'system') {
    picker.innerHTML = `<p style="font-size:0.78rem;color:var(--text-muted)">${iconLabel('loader', 'Cargando fuentes del sistema...', 14)}</p>`;

    const cached = opts.systemFonts?.length ? opts.systemFonts : null;
    (cached ? Promise.resolve(cached) : window.api.getSystemFonts()).then(fonts => {
      if (!cached && opts.onFontsLoaded) opts.onFontsLoaded(fonts);
      if (!fonts.length) {
        picker.innerHTML = `<p style="font-size:0.78rem;color:var(--text-muted)">No se encontraron fuentes instaladas.</p>`;
        return;
      }
      picker.innerHTML = `
        <div style="display:flex;gap:0.5rem;align-items:center">
          <input type="text" id="${opts.pickerId}-search" class="num-input"
            style="width:240px;text-align:left" placeholder="Buscar fuente..." aria-label="Buscar fuente del sistema">
          <span style="font-size:0.78rem;color:var(--text-muted)">${fonts.length} fuentes detectadas</span>
        </div>
        <select id="${opts.pickerId}-select" size="5" aria-label="Fuente tipográfica del sistema"
          style="width:100%;margin-top:0.4rem;border:1px solid var(--border-control);
                 border-radius:6px;padding:0.35rem 0.5rem;font-size:0.83rem;
                 background:var(--bg);color:var(--deep)">
        </select>`;

      // Sin elegir nada se usa la fuente predeterminada (Arial); la lista solo cambia de fuente
      // cuando el usuario elige una. Buscar filtra la lista sin alterar la fuente elegida.
      let current = null;
      const select = document.getElementById(`${opts.pickerId}-select`);
      const renderOptions = list => {
        select.innerHTML = '<option value="">Predeterminada (Arial)</option>' +
          list.map(f => `<option value="${escapeAttr(f.path)}"${f.path === current ? ' selected' : ''}>${f.name}</option>`).join('');
        if (!current) select.value = '';
      };
      renderOptions(fonts);

      opts.onFontPath(null);
      if (opts.onPreview) opts.onPreview();

      document.getElementById(`${opts.pickerId}-search`).addEventListener('input', e => {
        const q = e.target.value.toLowerCase();
        renderOptions(fonts.filter(f => f.name.toLowerCase().includes(q)));
      });

      select.addEventListener('change', e => {
        current = e.target.value || null;
        opts.onFontPath(current);
        if (opts.onFontChosen) opts.onFontChosen(current);
        if (opts.onPreview) opts.onPreview();
      });
    });

  } else {
    picker.innerHTML = `
      <div class="result-box info" style="margin-bottom:0.6rem">
        <div class="result-title">${iconLabel('info', 'Catálogo de Google Fonts')}</div>
        <div class="result-item">Escribe la familia deseada y selecciónala de la lista.</div>
      </div>
      <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
        <div style="position:relative;width:320px">
          <input type="text" id="${opts.pickerId}-gf-family" class="num-input"
            style="width:100%;text-align:left;height:36px;padding:0.38rem 0.75rem;font-size:0.84rem"
            placeholder="Buscar familia tipográfica..." aria-label="Buscar familia en Google Fonts" autocomplete="off">
          <div id="${opts.pickerId}-gf-suggestions" style="
            display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:99999;
            background:#fff;border:1px solid var(--border);border-radius:6px;
            box-shadow:0 8px 20px rgba(0,0,0,0.1);max-height:220px;overflow-y:auto"></div>
        </div>
        <button class="btn-secondary btn-sm" type="button" id="${opts.pickerId}-gf-load"
          style="height:36px;padding:0 0.9rem">Cargar fuente</button>
        <span id="${opts.pickerId}-gf-status" style="font-size:0.76rem;color:var(--text-muted)"></span>
      </div>`;

    const familyInput   = document.getElementById(`${opts.pickerId}-gf-family`);
    const suggestionsEl = document.getElementById(`${opts.pickerId}-gf-suggestions`);
    const statusEl      = document.getElementById(`${opts.pickerId}-gf-status`);

    async function triggerDownload(familyName) {
      const family = (familyName || familyInput.value).trim();
      if (!family) { notify.warning('Escribe o selecciona una familia.'); return; }
      statusEl.innerHTML = iconLabel('loader', 'Descargando...', 14);
      statusEl.style.color = 'var(--warning-text)';
      const dl = await window.api.downloadGoogleFont({ family, weight: opts.getFontWeight ? opts.getFontWeight() : opts.fontWeight });
      if (dl.ok) {
        opts.onFontPath(dl.path);
        statusEl.innerHTML = iconLabel('check-circle', `${escapeAttr(family)} lista`, 14);
        statusEl.style.color = 'var(--success-text)';
        notify.success(`Fuente "${family}" cargada.`);
        if (opts.onPreview) opts.onPreview();
      } else {
        statusEl.innerHTML = iconLabel('x-circle', 'Error', 14);
        statusEl.style.color = 'var(--error)';
        notify.error(dl.error || `No se pudo cargar "${family}".`);
      }
    }

    function showSuggestions() {
      const q = familyInput.value.toLowerCase().trim();
      if (!q) { suggestionsEl.style.display = 'none'; return; }
      const matches = opts.gfCatalog.filter(f => f.toLowerCase().includes(q)).slice(0, 15);
      if (!matches.length) { suggestionsEl.style.display = 'none'; return; }
      suggestionsEl.innerHTML = matches.map(f =>
        `<div class="gf-item-row" data-family="${f}"
          style="padding:0.45rem 0.85rem;font-size:0.83rem;color:var(--deep);cursor:pointer;
                 border-bottom:1px solid rgba(0,0,0,0.05)">${f}</div>`
      ).join('');
      suggestionsEl.style.display = 'block';
      suggestionsEl.querySelectorAll('.gf-item-row').forEach(item => {
        item.addEventListener('mouseenter', () => { item.style.background = 'var(--primary-soft)'; item.style.color = 'var(--primary)'; });
        item.addEventListener('mouseleave', () => { item.style.background = ''; item.style.color = 'var(--deep)'; });
        item.addEventListener('mousedown', e => {
          e.preventDefault();
          familyInput.value = item.dataset.family;
          suggestionsEl.style.display = 'none';
          triggerDownload(item.dataset.family);
        });
      });
    }

    familyInput.addEventListener('input', showSuggestions);
    familyInput.addEventListener('focus', showSuggestions);
    familyInput.addEventListener('blur', () => { setTimeout(() => { suggestionsEl.style.display = 'none'; }, 200); });
    document.getElementById(`${opts.pickerId}-gf-load`).addEventListener('click', () => triggerDownload());
  }
}

// ── Herramientas homólogas (PDF ↔ imagen) ────────────────────────────────────

// Botón de la barra de acción que lleva a la misma herramienta de la otra categoría.
// P es el prefijo de ids del módulo; kind, el tipo del módulo actual ('pdf' | 'image');
// label, el nombre de la herramienta (p. ej. «Rotar» → «Ir a Rotar en imágenes»).
function counterpartButtonHtml(P, kind, label) {
  const target = kind === 'image' ? 'en PDF' : 'en imágenes';
  return `<button class="btn-secondary" type="button" id="goto-${P}" style="width:auto">${iconLabel('arrow-right', `Ir a ${label} ${target}`)}</button>`;
}

// Enlaza el botón anterior: abre targetModule en la categoría contraria a kind.
function bindCounterpart(P, kind, targetModule) {
  document.getElementById(`goto-${P}`)?.addEventListener('click', () =>
    goToModule(kind === 'image' ? 'pdf-tools' : 'image-tools', targetModule));
}

// ── Resolución y calidad estándar ────────────────────────────────────────────

// Resoluciones comunes a todas las herramientas, con el mismo formato que los perfiles de
// Comprimir PDF: nombre en el botón y, debajo, los DPI con una sugerencia de uso. profile es
// el perfil de Ghostscript equivalente. Por defecto: 300 DPI.
const DPI_PROFILES = [
  { dpi: 72,  profile: 'screen',   icon: 'monitor',   label: 'Pantalla',        hint: 'Mínimo peso. Ideal para envío por correo o mensajería.' },
  { dpi: 150, profile: 'ebook',    icon: 'book',      label: 'Digital',         hint: 'Balance entre peso y calidad. Para leer en pantalla y compartir.' },
  { dpi: 200, profile: 'standard', icon: 'file',      label: 'Estándar',        hint: 'Buena nitidez con peso moderado. Para documentos de uso diario.' },
  { dpi: 300, profile: 'printer',  icon: 'printer',   label: 'Impresión',       hint: 'Alta calidad. Para documentos que se imprimirán. Recomendado.' },
  { dpi: 400, profile: 'prepress', icon: 'award',     label: 'Alta definición', hint: 'Máxima fidelidad. Para planos, letra pequeña y archivo institucional.' },
  { dpi: 600, profile: 'archive',  icon: 'crosshair', label: 'Máxima',          hint: 'Detalle extremo. Archivos muy pesados; para escaneo de precisión.' },
];

// Niveles de calidad (compresión con pérdida) comunes a todas las herramientas. Por defecto: 100 %.
const QUALITY_PROFILES = [
  { value: 100, icon: 'award',   label: 'Máxima', hint: '100% — Sin pérdida visual. Mayor peso.' },
  { value: 75,  icon: 'printer', label: 'Alta',   hint: '75% — La diferencia casi no se nota y el archivo pesa menos.' },
  { value: 50,  icon: 'book',    label: 'Media',  hint: '50% — Buen ahorro de peso; se nota al ampliar.' },
  { value: 25,  icon: 'monitor', label: 'Baja',   hint: '25% — Peso mínimo; la pérdida de detalle es evidente.' },
];

const DPI_VALUES     = DPI_PROFILES.map(p => p.dpi);
const QUALITY_VALUES = QUALITY_PROFILES.map(p => p.value);
const DEFAULT_DPI_VALUE     = 300;
const DEFAULT_QUALITY_VALUE = 100;

// Opciones para profilePicker / optButtons.
const dpiOptions = () => DPI_PROFILES.map(p => ({ icon: p.icon, label: p.label, value: p.dpi, hint: `${p.dpi} DPI — ${p.hint}` }));
const qualityOptions = () => QUALITY_PROFILES.map(p => ({ icon: p.icon, label: p.label, value: p.value, hint: p.hint }));

// Botones de opciones con una línea de explicación debajo (el hint de la opción activa), como
// los perfiles de Comprimir PDF. El párrafo se crea tras el contenedor si aún no existe.
function profilePicker(container, options, current, onChange, onSave) {
  if (!container) return;
  let hintEl = container.nextElementSibling;
  if (!hintEl?.classList.contains('profile-hint')) {
    hintEl = document.createElement('p');
    hintEl.className = 'option-hint profile-hint';
    container.after(hintEl);
  }
  const show = v => { const o = options.find(x => x.value === v); hintEl.textContent = o?.hint || ''; };
  optButtons(container, options, current, v => { onChange(v); show(v); }, onSave);
  show(current);
}

// Ajusta un valor guardado (de versiones anteriores) al más cercano de la lista.
const snapTo = (value, list, fallback) => {
  const n = Number(value);
  if (!n) return fallback;
  return list.reduce((best, v) => (Math.abs(v - n) < Math.abs(best - n) ? v : best), list[0]);
};
const snapDpi     = v => snapTo(v, DPI_VALUES, DEFAULT_DPI_VALUE);
const snapQuality = v => snapTo(v, QUALITY_VALUES, DEFAULT_QUALITY_VALUE);

// Niveles de compresión de imágenes (Comprimir y Recortar), alineados con la escala de calidad
// 95 / 75 / 50 / 25. En PNG, además de la calidad, se reduce el número de colores.
const IMAGE_LEVELS = [
  { value: 'high',     icon: 'award',   label: 'Alta calidad',      hint: 'Calidad 95: la diferencia casi no se nota. En PNG la compresión es sin pérdida.' },
  { value: 'balanced', icon: 'printer', label: 'Equilibrada',       hint: 'Calidad 75: equilibrio entre peso y calidad. En PNG reduce a 256 colores.' },
  { value: 'medium',   icon: 'book',    label: 'Reducida',          hint: 'Calidad 50: ahorro notable de peso. En PNG reduce a 128 colores.' },
  { value: 'max',      icon: 'monitor', label: 'Máxima compresión', hint: 'Calidad 25: el menor peso posible. En PNG reduce a 64 colores; se nota en degradados.' },
];

// ── Campos etiquetados accesibles ────────────────────────────────────────────
// Genera un campo de formulario con su <label for="id"> asociado explícitamente (WCAG 4.1.2).
function labeledFieldHtml({ id, label, inputHtml, hint = '' }) {
  const hintHtml = hint ? `<p class="option-hint">${escapeHtml(hint)}</p>` : '';
  return `<div class="option-group"><label for="${escapeAttr(id)}">${escapeHtml(label)}</label>${inputHtml}${hintHtml}</div>`;
}
