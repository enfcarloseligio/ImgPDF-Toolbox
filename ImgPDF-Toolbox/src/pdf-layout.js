// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-layout.js
// Descripción: Maquetación de PDF con pdf-lib, sin reprocesar el contenido: varias páginas
//              por hoja y cuadernillo (cada página se incrusta como objeto vectorial y se dibuja
//              escalada en su celda), cambio de tamaño de página, márgenes añadidos y recorte a
//              un recuadro (las páginas conservan contenido, enlaces y formularios; solo cambian
//              sus recuadros y su escala). No depende de Electron, por lo que puede probarse
//              aislada.
// ═════════════════════════════════════════════════════════════════════════════

const { PDFDocument, PDFName, PDFArray, PDFNumber, PDFDict, degrees, rgb } = require('pdf-lib');

// ── Tamaños y medidas ────────────────────────────────────────────────────────

const MM = 72 / 25.4;   // Puntos por milímetro

// Tamaños de hoja en puntos, en vertical: [ancho, alto].
const PAGE_SIZES = {
  a4:     [595.28, 841.89],
  letter: [612, 792],
  legal:  [612, 1008],
  a3:     [841.89, 1190.55],
  a5:     [419.53, 595.28],
};

// Rejillas posibles para cada número de páginas por hoja: [columnas, filas].
const GRIDS = {
  2:  [[2, 1], [1, 2]],
  4:  [[2, 2]],
  6:  [[3, 2], [2, 3]],
  9:  [[3, 3]],
  16: [[4, 4]],
};

// Abre un PDF sin cambiar sus metadatos; los cifrados no se pueden leer.
async function loadPdf(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error('No se pudo leer el PDF: si está protegido, desbloquéalo primero.');
  }
}

// Giro de la página en 0, 90, 180 o 270 (sentido horario, como /Rotate).
const rotationOf = page => (((page.getRotation().angle || 0) % 360) + 360) % 360;

// Recuadro visible de la página (CropBox, o MediaBox si no tiene) en su espacio de usuario.
function visibleBox(page) {
  const { x, y, width, height } = page.getCropBox();
  return { x, y, width, height };
}

// Tamaño con el que se ve la página, una vez aplicado su giro: { width, height }.
function shownSize(page) {
  const box = visibleBox(page);
  return rotationOf(page) % 180 ? { width: box.height, height: box.width } : { width: box.width, height: box.height };
}

// Tamaño de hoja elegido (clave de PAGE_SIZES) o, con «original», el de la primera página.
function sheetBase(size, firstPage) {
  if (PAGE_SIZES[size]) return PAGE_SIZES[size];
  const { width, height } = shownSize(firstPage);
  return [Math.min(width, height), Math.max(width, height)];
}

// ── Varias páginas por hoja y cuadernillo ────────────────────────────────────

// Elige orientación de la hoja y rejilla para que las páginas salgan lo más grandes posible.
// Devuelve { width, height, cols, rows, cellW, cellH }.
function chooseLayout({ base, perSheet, page, margin, gap }) {
  let best = null;
  for (const [w, h] of [[base[0], base[1]], [base[1], base[0]]]) {
    for (const [cols, rows] of GRIDS[perSheet]) {
      const cellW = (w - 2 * margin - (cols - 1) * gap) / cols;
      const cellH = (h - 2 * margin - (rows - 1) * gap) / rows;
      if (cellW <= 0 || cellH <= 0) continue;
      const scale = Math.min(cellW / page.width, cellH / page.height);
      if (!best || scale > best.scale + 1e-6) best = { width: w, height: h, cols, rows, cellW, cellH, scale };
    }
  }
  if (!best) throw new Error('Los márgenes no dejan espacio para las páginas.');
  return best;
}

// Orden de las páginas en cada hoja. Devuelve una lista de hojas; cada hoja es la lista de
// índices de página (0…n-1, o null para un hueco en blanco) en el orden de sus celdas.
//   Varias por hoja: de perSheet en perSheet.
//   Cuadernillo: dos por cara, impuestas para imprimir a doble cara y doblar por la mitad; el
//   total se completa con páginas en blanco hasta un múltiplo de 4.
function sheetPlan(pageCount, { perSheet, booklet }) {
  if (booklet) {
    const total = Math.ceil(pageCount / 4) * 4;
    const at = i => (i < pageCount ? i : null);
    const sides = [];
    for (let s = 0; s < total / 4; s++) {
      sides.push([at(total - 1 - 2 * s), at(2 * s)]);           // Frente: última libre | primera libre
      sides.push([at(2 * s + 1), at(total - 2 - 2 * s)]);       // Reverso
    }
    return sides;
  }
  const sheets = [];
  for (let i = 0; i < pageCount; i += perSheet) {
    sheets.push(Array.from({ length: perSheet }, (_, k) => (i + k < pageCount ? i + k : null)));
  }
  return sheets;
}

// Posición de la celda k en la rejilla según el orden de lectura: por filas (Z) o por columnas (N).
function cellOf(k, { cols, rows }, order) {
  return order === 'columns' ? { col: Math.floor(k / rows), row: k % rows } : { col: k % cols, row: Math.floor(k / cols) };
}

// Dibuja una página incrustada dentro del rectángulo (x, y, w, h) de la hoja, escalada para
// caber y centrada, aplicando su giro /Rotate (drawPage gira en sentido antihorario).
function drawFitted(sheet, embedded, rotation, { x, y, w, h }) {
  const pw = embedded.width, ph = embedded.height;
  const shownW = rotation % 180 ? ph : pw;
  const shownH = rotation % 180 ? pw : ph;
  const s = Math.min(w / shownW, h / shownH);
  const left = x + (w - shownW * s) / 2;
  const bottom = y + (h - shownH * s) / 2;
  const origin = {
    0:   { x: left,              y: bottom },
    90:  { x: left,              y: bottom + pw * s },
    180: { x: left + pw * s,     y: bottom + ph * s },
    270: { x: left + ph * s,     y: bottom },
  }[rotation];
  sheet.drawPage(embedded, { ...origin, xScale: s, yScale: s, rotate: degrees(-rotation) });
  return { x: left, y: bottom, width: shownW * s, height: shownH * s };
}

// Arma el PDF con varias páginas por hoja o en cuadernillo.
// opts: { perSheet (2|4|6|9|16), booklet, size ('original'|clave de PAGE_SIZES), margin (mm),
//         order ('rows'|'columns'), borders }. onlySheet (1…) arma solo esa hoja (vista previa).
// Devuelve { bytes, sheets, width, height }.
async function buildNup(bytes, opts, onlySheet = null) {
  const src = await loadPdf(bytes);
  const pages = src.getPages();
  if (!pages.length) throw new Error('El PDF no tiene páginas.');
  const booklet = !!opts.booklet;
  const perSheet = booklet ? 2 : Number(opts.perSheet);
  if (!GRIDS[perSheet]) throw new Error('Número de páginas por hoja no válido.');

  const margin = Math.max(0, Number(opts.margin) || 0) * MM;
  const gap = booklet ? 0 : margin;                         // En el cuadernillo el pliegue va al centro
  const layout = chooseLayout({ base: sheetBase(opts.size, pages[0]), perSheet, page: shownSize(pages[0]), margin, gap });
  if (booklet && layout.cols !== 2) {                         // El cuadernillo siempre dobla en vertical
    layout.cols = 2; layout.rows = 1;
    if (layout.width < layout.height) [layout.width, layout.height] = [layout.height, layout.width];
    layout.cellW = (layout.width - 2 * margin) / 2;
    layout.cellH = layout.height - 2 * margin;
  }

  const plan = sheetPlan(pages.length, { perSheet, booklet });
  const wanted = onlySheet ? [plan[Math.min(Math.max(onlySheet, 1), plan.length) - 1]] : plan;

  // Se incrustan una sola vez las páginas que se usan, con su recuadro visible
  const used = [...new Set(wanted.flat().filter(i => i !== null))];
  const out = await PDFDocument.create();
  const embeddedList = await out.embedPages(used.map(i => pages[i]), used.map(i => {
    const b = visibleBox(pages[i]);
    return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height };
  }));
  const embedded = new Map(used.map((i, k) => [i, embeddedList[k]]));

  for (const slots of wanted) {
    const sheet = out.addPage([layout.width, layout.height]);
    slots.forEach((index, k) => {
      if (index === null) return;
      const { col, row } = cellOf(k, layout, opts.order);
      const cell = {
        x: margin + col * (layout.cellW + gap),
        y: layout.height - margin - (row + 1) * layout.cellH - row * gap,
        w: layout.cellW, h: layout.cellH,
      };
      const placed = drawFitted(sheet, embedded.get(index), rotationOf(pages[index]), cell);
      if (opts.borders) {
        sheet.drawRectangle({ ...placed, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5 });
      }
    });
  }

  return { bytes: await out.save(), sheets: plan.length, width: layout.width, height: layout.height };
}

// ── Recuadros de las páginas ─────────────────────────────────────────────────

// Fija MediaBox y CropBox de la página al recuadro dado y quita los recuadros de impresión
// (TrimBox, BleedBox, ArtBox), que dejarían de ser coherentes.
function setBoxes(page, { x, y, width, height }) {
  page.setMediaBox(x, y, width, height);
  page.setCropBox(x, y, width, height);
  for (const key of ['TrimBox', 'BleedBox', 'ArtBox']) page.node.delete(PDFName.of(key));
}

// Recuadro en el espacio de la página a partir de márgenes medidos tal como se ve la página
// (arriba, derecha, abajo, izquierda), teniendo en cuenta su giro. Con /Rotate 90 (horario),
// el borde superior de la página queda a la derecha, el izquierdo arriba, y así sucesivamente.
function insetForRotation(rotation, { top, right, bottom, left }) {
  switch (rotation) {
    case 90:  return { top: right,  right: bottom, bottom: left,  left: top };
    case 180: return { top: bottom, right: left,   bottom: top,   left: right };
    case 270: return { top: left,   right: top,    bottom: right, left: bottom };
    default:  return { top, right, bottom, left };
  }
}

// Agrega un margen en blanco (mm) alrededor de cada página sin cambiar el tamaño del contenido.
async function addMargins(bytes, { margin }, onlyPage = null) {
  const doc = await pickPages(await loadPdf(bytes), onlyPage);
  const m = Math.max(0, Number(margin) || 0) * MM;
  for (const page of doc.getPages()) {
    const b = visibleBox(page);
    setBoxes(page, { x: b.x - m, y: b.y - m, width: b.width + 2 * m, height: b.height + 2 * m });
  }
  return { bytes: await doc.save(), pages: doc.getPageCount() };
}

// Cambia el tamaño de cada página al tamaño elegido (en la orientación de cada página): el
// contenido se escala para caber y queda centrado. pdf-lib escala también enlaces y campos.
async function resizePages(bytes, { size }, onlyPage = null) {
  if (!PAGE_SIZES[size]) throw new Error('Tamaño de página no válido.');
  const doc = await pickPages(await loadPdf(bytes), onlyPage);
  for (const page of doc.getPages()) {
    const rotation = rotationOf(page);
    const shown = shownSize(page);
    const [a, b] = PAGE_SIZES[size];
    // Tamaño de destino tal como se verá; en el espacio de la página se intercambia si está girada
    let [tw, th] = shown.width > shown.height ? [b, a] : [a, b];
    if (rotation % 180) [tw, th] = [th, tw];
    const box = visibleBox(page);
    const s = Math.min(tw / box.width, th / box.height);
    page.scale(s, s);                                        // Escala contenido, anotaciones y recuadros
    const x = box.x * s - (tw - box.width * s) / 2;
    const y = box.y * s - (th - box.height * s) / 2;
    setBoxes(page, { x, y, width: tw, height: th });
  }
  return { bytes: await doc.save(), pages: doc.getPageCount() };
}

// Recorta cada página a su recuadro de contenido más un margen (mm). bounds[i] es el recuadro
// de contenido de la página i tal como se ve, medido desde la esquina inferior izquierda
// ({ x1, y1, x2, y2 } en puntos, como lo da el dispositivo bbox de Ghostscript) o null si la
// página está en blanco (se deja igual).
async function cropToContent(bytes, { bounds, padding = 0 }, onlyPage = null) {
  const doc = await loadPdf(bytes);
  const pad = Math.max(0, Number(padding) || 0) * MM;
  doc.getPages().forEach((page, i) => {
    const bb = bounds[i];
    if (!bb) return;
    const shown = shownSize(page);
    // Márgenes que sobran alrededor del contenido, tal como se ve, sin salirse de la página
    const inset = {
      left:   Math.max(0, bb.x1 - pad),
      bottom: Math.max(0, bb.y1 - pad),
      right:  Math.max(0, shown.width - bb.x2 - pad),
      top:    Math.max(0, shown.height - bb.y2 - pad),
    };
    const r = insetForRotation(rotationOf(page), inset);
    const b = visibleBox(page);
    const width = b.width - r.left - r.right, height = b.height - r.top - r.bottom;
    if (width < 1 || height < 1) return;
    setBoxes(page, { x: b.x + r.left, y: b.y + r.bottom, width, height });
  });
  return { bytes: await (await pickPages(doc, onlyPage)).save(), pages: onlyPage ? 1 : doc.getPageCount() };
}

// Documento con solo la página onlyPage (1…), para la vista previa; sin onlyPage, el mismo.
async function pickPages(doc, onlyPage) {
  if (!onlyPage) return doc;
  const out = await PDFDocument.create();
  const index = Math.min(Math.max(onlyPage, 1), doc.getPageCount()) - 1;
  const [copy] = await out.copyPages(doc, [index]);
  out.addPage(copy);
  return out;
}

module.exports = {
  PAGE_SIZES, MM, sheetPlan, chooseLayout, buildNup, addMargins, resizePages, cropToContent, rotationOf,
};
