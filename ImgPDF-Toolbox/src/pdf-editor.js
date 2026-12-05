// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-editor.js
// Descripción: Elementos de «Editar PDF» y su dibujo vectorial con pdf-lib sobre el PDF
//              original: texto, corrector (rectángulo del color del fondo con texto
//              opcional), imágenes, rectángulos, elipses, líneas, flechas y resaltado. Los
//              elementos se guardan como fracciones de la página tal como se ve (con su giro);
//              una matriz de transformación los lleva al espacio de la página, así que las
//              páginas giradas 90°, 180° o 270° se editan igual que las demás. El texto usa
//              una de las 14 fuentes estándar del PDF o un archivo TTF/OTF (fuentes del equipo
//              o descargadas de Google Fonts), que se incrusta con @pdf-lib/fontkit solo con
//              las letras usadas (o completo, si el recorte de esa fuente sale defectuoso). No
//              depende de Electron.
// ═════════════════════════════════════════════════════════════════════════════

const {
  PDFDocument, StandardFonts, rgb, degrees, BlendMode, PDFName,
  pushGraphicsState, popGraphicsState, concatTransformationMatrix,
} = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');
const fs = require('fs');

// ── Validación de elementos ──────────────────────────────────────────────────

const TYPES = ['text', 'whiteout', 'image', 'rect', 'ellipse', 'line', 'arrow', 'highlight'];
const FONTS = ['sans', 'serif', 'mono', 'file'];
const FONT_FILE = /\.(ttf|otf)$/i;   // font: 'file' lleva la ruta de un archivo de fuente
const ALIGNS = ['left', 'center', 'right', 'justify'];

const clamp = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : def;
};
const color = (c, def) => (/^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c).toLowerCase() : def);

// Valida un elemento; devuelve el elemento limpio o null. Las fracciones se recortan a la página.
function cleanEditItem(it) {
  if (!it || !TYPES.includes(it.type)) return null;
  const x = clamp(it.x, 0, 1, 0), y = clamp(it.y, 0, 1, 0);
  const w = Math.min(clamp(it.w, 0, 1, 0), 1 - x), h = Math.min(clamp(it.h, 0, 1, 0), 1 - y);
  const isLine = it.type === 'line' || it.type === 'arrow';
  if (!isLine && (w < 0.001 || h < 0.001)) return null;
  if (isLine && w < 0.001 && h < 0.001) return null;
  const base = { type: it.type, x, y, w, h };
  const fileFont = it.font === 'file' && typeof it.fontFile === 'string' && FONT_FILE.test(it.fontFile);
  const textProps = () => ({
    text: String(it.text ?? '').slice(0, 5000),
    font: FONTS.includes(it.font) && (it.font !== 'file' || fileFont) ? it.font : 'sans',
    ...(fileFont ? { fontFile: it.fontFile, fontName: String(it.fontName || '').slice(0, 80) } : {}),
    size: clamp(it.size, 4, 144, 12),
    color: color(it.color, '#000000'),
    bold: it.bold === true, italic: it.italic === true,
    align: ALIGNS.includes(it.align) ? it.align : 'left',
  });
  switch (it.type) {
    case 'text':      return { ...base, ...textProps() };
    case 'whiteout':  return { ...base, ...textProps(), fill: color(it.fill, '#ffffff'), erase: it.erase === true };
    case 'image':     return typeof it.asset === 'string' && /^[\w.-]+$/.test(it.asset) ? { ...base, asset: it.asset, opacity: clamp(it.opacity, 0.05, 1, 1) } : null;
    case 'highlight': return { ...base, fill: color(it.fill, '#fde047'), opacity: clamp(it.opacity, 0.1, 0.8, 0.4) };
    case 'rect':
    case 'ellipse':   return { ...base, stroke: color(it.stroke, '#dc2626'), strokeWidth: clamp(it.strokeWidth, 0, 20, 2), fill: it.fill === 'none' ? 'none' : color(it.fill, 'none') || 'none', opacity: clamp(it.opacity, 0.05, 1, 1) };
    case 'line':
    case 'arrow':     return { ...base, stroke: color(it.stroke, '#dc2626'), strokeWidth: clamp(it.strokeWidth, 0.5, 20, 2), dir: it.dir === 'up' ? 'up' : 'down', flip: it.flip === true, opacity: clamp(it.opacity, 0.05, 1, 1) };
    default:          return null;
  }
}

// ── Geometría de la página ───────────────────────────────────────────────────

// Tamaño de la página tal como se ve (con su giro) y matriz que lleva ese espacio (origen
// abajo a la izquierda, en puntos) al espacio sin girar del MediaBox.
function displaySpace(page) {
  const { x, y, width: w, height: h } = page.getMediaBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  switch (rot) {
    case 90:  return { width: h, height: w, matrix: [0, 1, -1, 0, x + w, y] };
    case 180: return { width: w, height: h, matrix: [-1, 0, 0, -1, x + w, y + h] };
    case 270: return { width: h, height: w, matrix: [0, -1, 1, 0, x, y + h] };
    default:  return { width: w, height: h, matrix: [1, 0, 0, 1, x, y] };
  }
}

// Rectángulo en puntos (origen abajo a la izquierda) de un elemento en fracciones.
const toBox = (it, W, H) => ({ left: it.x * W, bottom: (1 - it.y - it.h) * H, width: it.w * W, height: it.h * H, top: (1 - it.y) * H });

const hex = c => rgb(parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255);

// ── Texto ────────────────────────────────────────────────────────────────────

const FONT_NAMES = {
  sans:  ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'],
  serif: ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'],
  mono:  ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'],
};

// Primeros bytes de un archivo de fuente que fontkit incrusta: TrueType (00 01 00 00 o «true»)
// u OpenType con contornos CFF («OTTO»). WOFF, WOFF2 y colecciones TTC no se admiten.
function fontKind(bytes) {
  if (bytes.length < 12) return null;
  const tag = bytes.subarray(0, 4).toString('latin1');
  if (bytes.readUInt32BE(0) === 0x00010000 || tag === 'true') return 'truetype';
  return tag === 'OTTO' ? 'cff' : null;
}

// Sustituciones de glifos que se desactivan: con ligaduras y formas contextuales (p. ej. en
// fuentes caligráficas) pdf-lib calcula mal los anchos y el texto copiado del PDF sale alterado.
const FONT_FEATURES = { liga: false, clig: false, dlig: false, calt: false, rlig: false, hlig: false, salt: false };

// Bytes del recorte de una fuente con los glifos de sample, generado igual que lo hace pdf-lib
function encodeSubset(font, sample) {
  const subset = font.createSubset();
  font.layout(sample, FONT_FEATURES).glyphs.forEach(g => subset.includeGlyph(g));
  return new Promise((resolve, reject) => {
    const parts = [];
    const stream = subset.encodeStream();
    stream.on('data', d => parts.push(Buffer.from(d)));
    stream.on('end', () => resolve(Buffer.concat(parts)));
    stream.on('error', reject);
  });
}

// Con algunas fuentes TrueType el recorte de fontkit sale dañado (glifos vacíos o cuadros en
// lugar de letras). Se detecta volviendo a leer el recorte: si no se puede, está dañado.
async function subsetWorks(bytes, sample) {
  try {
    const font = fontkit.create(bytes);
    const back = fontkit.create(await encodeSubset(font, sample));
    for (let id = 0; id < back.numGlyphs; id++) back.getGlyph(id).path;   // lee cada contorno
    return true;
  } catch (_) {
    return false;
  }
}

// Incrusta un archivo de fuente para el texto sample (todo lo que se escribirá con ella). Se
// prefiere el recorte (solo las letras usadas, PDF ligero); si sale dañado, la fuente completa.
// Se mide el texto de prueba para descubrir antes de dibujar si la fuente no se puede usar.
async function embedFontFile(doc, file, sample) {
  const bytes = fs.readFileSync(file);
  const kind = fontKind(bytes);
  if (!kind) throw new Error('formato de fuente no admitido');
  doc.registerFontkit(fontkit);
  const subset = kind === 'cff' || await subsetWorks(bytes, sample);
  const font = await doc.embedFont(bytes, { subset, features: FONT_FEATURES });
  font.widthOfTextAtSize(sample, 12);
  return font;
}

// Fuente de un elemento de texto: estándar (no se incrusta archivo) o archivo TTF/OTF. Cada
// una se carga una sola vez. Un archivo que no existe o no se puede leer se sustituye por la
// fuente estándar Sans y se anota en fallbacks. samples: texto que usa cada archivo.
function fontLoader(doc, fallbacks, samples) {
  const cache = new Map();
  const standard = async it => {
    const name = FONT_NAMES[it.font === 'file' ? 'sans' : it.font][(it.bold ? 1 : 0) + (it.italic ? 2 : 0)];
    if (!cache.has(name)) cache.set(name, await doc.embedFont(StandardFonts[name]));
    return cache.get(name);
  };
  return async it => {
    if (it.font !== 'file') return standard(it);
    const key = `file:${it.fontFile}`;
    if (!cache.has(key)) {
      try { cache.set(key, await embedFontFile(doc, it.fontFile, samples.get(it.fontFile) || it.text || ' ')); }
      catch (_) { cache.set(key, null); fallbacks.add(it.fontName || it.fontFile); }
    }
    return cache.get(key) || standard(it);
  };
}

// Sustituye por «?» los caracteres que la fuente no puede dibujar: las estándar lanzan un
// error al codificarlos; en un archivo de fuente se comprueba que tenga el glifo.
function encodable(font, text, problems) {
  const glyphs = font.embedder?.font;
  const has = glyphs && typeof glyphs.hasGlyphForCodePoint === 'function'
    ? ch => /\s/.test(ch) || glyphs.hasGlyphForCodePoint(ch.codePointAt(0))
    : ch => { try { font.encodeText(ch); return true; } catch (_) { return false; } };
  let out = '';
  for (const ch of text) {
    if (has(ch)) out += ch;
    else { out += '?'; problems.add(ch); }
  }
  return out;
}

// Parte un párrafo en líneas que caben en maxWidth (por palabras; una palabra más larga que
// la línea se corta por caracteres).
function wrapParagraph(font, size, text, maxWidth) {
  const words = text.split(/(\s+)/);
  const lines = [];
  let line = '';
  const width = t => font.widthOfTextAtSize(t, size);
  for (const word of words) {
    const candidate = line + word;
    if (width(candidate) <= maxWidth || !line.trim()) {
      if (width(candidate) <= maxWidth) { line = candidate; continue; }
      // Palabra sola más ancha que la línea: se corta
      let piece = '';
      for (const ch of word) {
        if (width(piece + ch) > maxWidth && piece) { lines.push(piece); piece = ''; }
        piece += ch;
      }
      line = piece;
    } else {
      lines.push(line.trimEnd());
      line = word.trimStart();
    }
  }
  lines.push(line.trimEnd());
  return lines;
}

const TEXT_PADDING = 2;   // margen interior del cuadro de texto, en puntos

async function drawText(page, it, box, getFont, problems) {
  if (!it.text.trim()) return;
  const font = await getFont(it);
  const size = it.size, lineHeight = size * 1.2;
  const maxWidth = Math.max(box.width - 2 * TEXT_PADDING, size);
  const paragraphs = encodable(font, it.text, problems).split(/\r?\n/);
  const ascent = font.heightAtSize(size, { descender: false });
  let baseline = box.top - TEXT_PADDING - ascent;
  const textColor = hex(it.color);
  for (const paragraph of paragraphs) {
    const lines = wrapParagraph(font, size, paragraph, maxWidth);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isLast = i === lines.length - 1;
      // Justificado: reparte el espacio sobrante entre palabras, salvo en la última línea del párrafo
      if (it.align === 'justify' && !isLast) {
        const words = line.trim().split(/\s+/).filter(Boolean);
        if (words.length > 1) {
          const wordsWidth = words.reduce((acc, word) => acc + font.widthOfTextAtSize(word, size), 0);
          const gap = (maxWidth - wordsWidth) / (words.length - 1);
          if (gap > 0) {
            let cx = box.left + TEXT_PADDING;
            for (const word of words) {
              page.drawText(word, { x: cx, y: baseline, size, font, color: textColor });
              cx += font.widthOfTextAtSize(word, size) + gap;
            }
            baseline -= lineHeight;
            continue;
          }
        }
      }
      const w = font.widthOfTextAtSize(line, size);
      const x = it.align === 'center' ? box.left + (box.width - w) / 2
              : it.align === 'right' ? box.left + box.width - TEXT_PADDING - w
              : box.left + TEXT_PADDING;
      page.drawText(line, { x, y: baseline, size, font, color: textColor });
      baseline -= lineHeight;
    }
  }
}

// ── Formas e imágenes ────────────────────────────────────────────────────────

function drawShape(page, it, box) {
  const stroke = it.strokeWidth > 0 ? { borderColor: hex(it.stroke), borderWidth: it.strokeWidth, borderOpacity: it.opacity } : {};
  const fill = it.fill && it.fill !== 'none' ? { color: hex(it.fill), opacity: it.opacity } : {};
  if (it.type === 'rect') {
    page.drawRectangle({ x: box.left, y: box.bottom, width: box.width, height: box.height, ...stroke, ...fill });
  } else {
    page.drawEllipse({ x: box.left + box.width / 2, y: box.bottom + box.height / 2, xScale: box.width / 2, yScale: box.height / 2, ...stroke, ...fill });
  }
}

function drawLineItem(page, it, box) {
  // dir 'down': de arriba-izquierda a abajo-derecha; 'up': de abajo-izquierda a arriba-derecha.
  // flip: la flecha apunta al extremo izquierdo (se invierten inicio y final)
  let start = it.dir === 'up' ? { x: box.left, y: box.bottom } : { x: box.left, y: box.top };
  let end   = it.dir === 'up' ? { x: box.left + box.width, y: box.top } : { x: box.left + box.width, y: box.bottom };
  if (it.flip) [start, end] = [end, start];
  const style = { thickness: it.strokeWidth, color: hex(it.stroke), opacity: it.opacity, lineCap: 1 };
  page.drawLine({ start, end, ...style });
  if (it.type === 'arrow') {
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const len = Math.max(6, it.strokeWidth * 4);
    for (const side of [-1, 1]) {
      const a = angle + Math.PI + side * Math.PI / 7;
      page.drawLine({ start: end, end: { x: end.x + len * Math.cos(a), y: end.y + len * Math.sin(a) }, ...style });
    }
  }
}

// ── Exportación ──────────────────────────────────────────────────────────────

// Dibuja los elementos de una página. loadImage(asset) → bytes PNG o JPG.
async function drawPageItems(doc, page, items, { getFont, loadImage, imageCache, problems }) {
  const { width: W, height: H, matrix } = displaySpace(page);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix));
  for (const it of items) {
    const box = toBox(it, W, H);
    switch (it.type) {
      case 'whiteout':
        page.drawRectangle({ x: box.left, y: box.bottom, width: box.width, height: box.height, color: hex(it.fill) });
        await drawText(page, it, box, getFont, problems);
        break;
      case 'text':
        await drawText(page, it, box, getFont, problems);
        break;
      case 'highlight':
        page.drawRectangle({ x: box.left, y: box.bottom, width: box.width, height: box.height, color: hex(it.fill), opacity: it.opacity, blendMode: BlendMode.Multiply });
        break;
      case 'rect':
      case 'ellipse':
        drawShape(page, it, box);
        break;
      case 'line':
      case 'arrow':
        drawLineItem(page, it, box);
        break;
      case 'image': {
        if (!imageCache.has(it.asset)) {
          const bytes = await loadImage(it.asset);
          const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
          imageCache.set(it.asset, isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes));
        }
        page.drawImage(imageCache.get(it.asset), { x: box.left, y: box.bottom, width: box.width, height: box.height, opacity: it.opacity });
        break;
      }
      default:
        break;
    }
  }
  page.pushOperators(popGraphicsState());
}

// Aplica los elementos ({ índice de página: [elemento] }) al PDF y devuelve sus bytes.
//   loadImage(asset)            → bytes de una imagen insertada
//   rasterizePage(index, rects) → bytes PNG de la página tal como se ve, con los rectángulos
//                                 (fracciones) ya borrados; solo para correctores con erase
async function applyEdits(sourceBytes, itemsByPage, { loadImage, rasterizePage, onPage = () => {} }) {
  const doc = await PDFDocument.load(sourceBytes, { updateMetadata: false });
  const fallbacks = new Set();
  const samples = new Map();
  for (const items of Object.values(itemsByPage)) {
    for (const it of items) if (it.font === 'file') samples.set(it.fontFile, (samples.get(it.fontFile) || '') + it.text);
  }
  const getFont = fontLoader(doc, fallbacks, samples);
  const imageCache = new Map();
  const problems = new Set();
  const pages = doc.getPages();
  let rasterized = 0;

  for (const [key, items] of Object.entries(itemsByPage)) {
    const page = pages[Number(key)];
    if (!page) continue;
    const erase = items.filter(it => it.type === 'whiteout' && it.erase);
    if (erase.length) {
      // Borrado real: la página se sustituye por su imagen con las zonas ya en blanco
      const png = await doc.embedPng(await rasterizePage(Number(key), erase));
      const { width: W, height: H, matrix } = displaySpace(page);
      page.node.set(PDFName.of('Contents'), doc.context.obj([]));
      page.node.delete(PDFName.of('Annots'));
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix));
      page.drawImage(png, { x: 0, y: 0, width: W, height: H });
      page.pushOperators(popGraphicsState());
      rasterized++;
    }
    await drawPageItems(doc, page, items, { getFont, loadImage, imageCache, problems });
    onPage(Number(key));
  }
  return { bytes: await doc.save(), unsupportedChars: [...problems], rasterized, fontFallbacks: [...fallbacks] };
}

module.exports = { cleanEditItem, applyEdits, displaySpace, wrapParagraph, TYPES };
