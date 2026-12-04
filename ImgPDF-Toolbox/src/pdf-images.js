// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-images.js
// Descripción: Lectura de las imágenes incrustadas en un PDF, sin reprocesar las páginas.
//              Recorre los recursos de cada página (también los de los formularios XObject
//              anidados) con pdf-lib y entrega cada imagen una sola vez: las JPEG (DCTDecode) y
//              JPEG 2000 tal como están guardadas, y las comprimidas con Flate (o sin
//              comprimir) como píxeles crudos en gris, RGB o CMYK, con su máscara de
//              transparencia si la tienen. No depende de Electron.
// ═════════════════════════════════════════════════════════════════════════════

const zlib = require('zlib');
const { PDFDocument, PDFName, PDFArray, PDFDict, PDFNumber, PDFRawStream, PDFRef, PDFString, PDFHexString, PDFBool } = require('pdf-lib');

// ── Lectura de valores del diccionario ──────────────────────────────────────

const N = name => PDFName.of(name);

// Resuelve una referencia indirecta al objeto que apunta.
const resolve = (ctx, obj) => (obj instanceof PDFRef ? ctx.lookup(obj) : obj);

function num(ctx, dict, key, fallback = 0) {
  const v = resolve(ctx, dict.get(N(key)));
  return v instanceof PDFNumber ? v.asNumber() : fallback;
}

// Lista de nombres de un valor que puede ser un nombre o un arreglo de nombres (/Filter).
function names(ctx, value) {
  const v = resolve(ctx, value);
  if (!v) return [];
  if (v instanceof PDFName) return [v.decodeText()];
  if (v instanceof PDFArray) return v.asArray().map(x => resolve(ctx, x)).filter(x => x instanceof PDFName).map(x => x.decodeText());
  return [];
}

function numberArray(ctx, value) {
  const v = resolve(ctx, value);
  return v instanceof PDFArray ? v.asArray().map(x => resolve(ctx, x)).map(x => (x instanceof PDFNumber ? x.asNumber() : 0)) : null;
}

// ── Espacios de color ────────────────────────────────────────────────────────
// Devuelve { kind: 'gray'|'rgb'|'cmyk'|'indexed', channels, base?, hival?, palette? } o
// { unsupported } para los que no se pueden pasar a píxeles sin un motor de color
// (Lab, Separation, DeviceN, Pattern).

const DEVICE = { DeviceGray: 'gray', CalGray: 'gray', DeviceRGB: 'rgb', CalRGB: 'rgb', DeviceCMYK: 'cmyk' };
const CHANNELS = { gray: 1, rgb: 3, cmyk: 4 };

function colorSpaceOf(ctx, value) {
  const v = resolve(ctx, value);
  if (!v) return null;
  if (v instanceof PDFName) {
    const kind = DEVICE[v.decodeText()];
    return kind ? { kind, channels: CHANNELS[kind] } : { unsupported: v.decodeText() };
  }
  if (!(v instanceof PDFArray)) return { unsupported: 'desconocido' };
  const [family, ...args] = v.asArray().map(x => resolve(ctx, x));
  const type = family instanceof PDFName ? family.decodeText() : '';

  if (DEVICE[type]) return { kind: DEVICE[type], channels: CHANNELS[DEVICE[type]] };

  if (type === 'ICCBased') {
    const stream = args[0];
    const dict = stream?.dict;
    const n = dict ? num(ctx, dict, 'N', 3) : 3;
    const kind = { 1: 'gray', 3: 'rgb', 4: 'cmyk' }[n];
    return kind ? { kind, channels: n } : { unsupported: 'ICCBased' };
  }

  if (type === 'Indexed') {
    const base = colorSpaceOf(ctx, args[0]);
    if (!base || base.unsupported || base.kind === 'indexed') return { unsupported: 'Indexed' };
    const hival = args[1] instanceof PDFNumber ? args[1].asNumber() : 255;
    const lookup = args[2];
    let palette = null;
    if (lookup instanceof PDFString || lookup instanceof PDFHexString) palette = Buffer.from(lookup.asBytes());
    else if (lookup instanceof PDFRawStream) palette = decodeStream(ctx, lookup);
    if (!palette) return { unsupported: 'Indexed' };
    return { kind: 'indexed', channels: 1, base, hival, palette };
  }

  return { unsupported: type || 'desconocido' };
}

// ── Decodificación de flujos ─────────────────────────────────────────────────

// Deshace el predictor PNG (Predictor ≥ 10) de un flujo Flate: cada fila empieza con un byte
// que indica el filtro aplicado (ninguno, Sub, Up, Average o Paeth).
function undoPngPredictor(data, columns, colors, bpc) {
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
  const rowBytes = Math.ceil((columns * colors * bpc) / 8);
  const rows = Math.floor(data.length / (rowBytes + 1));
  const out = Buffer.alloc(rows * rowBytes);
  const prev = Buffer.alloc(rowBytes);
  for (let r = 0; r < rows; r++) {
    const filter = data[r * (rowBytes + 1)];
    const row = data.subarray(r * (rowBytes + 1) + 1, (r + 1) * (rowBytes + 1));
    const cur = out.subarray(r * rowBytes, (r + 1) * rowBytes);
    for (let i = 0; i < rowBytes; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let x = row[i];
      if (filter === 1) x += a;
      else if (filter === 2) x += b;
      else if (filter === 3) x += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        x += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = x & 0xff;
    }
    cur.copy(prev);
  }
  return out;
}

// Contenido decodificado de un flujo sin filtro o con Flate (con su predictor, si lo tiene).
// Devuelve null si usa otro filtro.
function decodeStream(ctx, stream) {
  const filters = names(ctx, stream.dict.get(N('Filter')));
  const raw = Buffer.from(stream.contents);
  if (!filters.length) return raw;
  if (filters.length !== 1 || filters[0] !== 'FlateDecode') return null;
  let data;
  try {
    data = zlib.inflateSync(raw, { finishFlush: zlib.constants.Z_SYNC_FLUSH });
  } catch (_) {
    return null;
  }
  const parms = resolve(ctx, stream.dict.get(N('DecodeParms')));
  const dict = parms instanceof PDFArray ? resolve(ctx, parms.get(0)) : parms;
  if (dict instanceof PDFDict) {
    const predictor = num(ctx, dict, 'Predictor', 1);
    if (predictor >= 10) {
      return undoPngPredictor(data, num(ctx, dict, 'Columns', 1), num(ctx, dict, 'Colors', 1), num(ctx, dict, 'BitsPerComponent', 8));
    }
    if (predictor === 2) return null;   // Predictor TIFF: casi no se usa en imágenes de PDF
  }
  return data;
}

// ── Paso a píxeles de 8 bits ─────────────────────────────────────────────────

// Lee las muestras de una fila empaquetada a bpc bits (1, 2, 4, 8 o 16) como enteros.
function unpackSamples(data, width, height, components, bpc) {
  const perRow = width * components;
  const rowBytes = Math.ceil((perRow * bpc) / 8);
  const out = new Uint16Array(perRow * height);
  for (let y = 0; y < height; y++) {
    const base = y * rowBytes;
    for (let i = 0; i < perRow; i++) {
      let v;
      if (bpc === 8) v = data[base + i];
      else if (bpc === 16) v = (data[base + i * 2] << 8) | data[base + i * 2 + 1];
      else {
        const bit = i * bpc;
        v = (data[base + (bit >> 3)] >> (8 - bpc - (bit & 7))) & ((1 << bpc) - 1);
      }
      out[y * perRow + i] = v || 0;
    }
  }
  return out;
}

// Convierte las muestras al rango 0–255 aplicando el arreglo /Decode (p. ej. [1 0] invierte).
function samplesToBytes(samples, components, bpc, decode) {
  const max = (1 << bpc) - 1;
  const out = Buffer.alloc(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const c = i % components;
    let t = samples[i] / max;
    if (decode && decode.length >= 2 * components) {
      const d0 = decode[2 * c], d1 = decode[2 * c + 1];
      t = d0 + t * (d1 - d0);
    }
    out[i] = Math.max(0, Math.min(255, Math.round(t * 255)));
  }
  return out;
}

// Píxeles crudos de una imagen sin compresión con pérdida: { format, width, height, data }.
function rawPixels(ctx, stream, data) {
  const dict = stream.dict;
  const width = num(ctx, dict, 'Width'), height = num(ctx, dict, 'Height');
  const decode = numberArray(ctx, dict.get(N('Decode')));
  const isMask = resolve(ctx, dict.get(N('ImageMask')));

  if (isMask instanceof PDFBool && isMask.asBoolean()) {
    const samples = unpackSamples(data, width, height, 1, 1);
    return { format: 'gray', width, height, data: samplesToBytes(samples, 1, 1, decode) };
  }

  const cs = colorSpaceOf(ctx, dict.get(N('ColorSpace')));
  if (!cs || cs.unsupported) return { unsupported: `espacio de color ${cs?.unsupported || 'sin definir'}` };
  const bpc = num(ctx, dict, 'BitsPerComponent', 8);
  if (![1, 2, 4, 8, 16].includes(bpc)) return { unsupported: `${bpc} bits por componente` };

  if (cs.kind === 'indexed') {
    const idx = unpackSamples(data, width, height, 1, bpc);
    const ch = cs.base.channels;
    const px = Buffer.alloc(width * height * ch);
    for (let i = 0; i < idx.length; i++) {
      const k = Math.min(idx[i], cs.hival);
      cs.palette.copy(px, i * ch, k * ch, k * ch + ch);
    }
    return { format: cs.base.kind, width, height, data: px };
  }

  const samples = unpackSamples(data, width, height, cs.channels, bpc);
  return { format: cs.kind, width, height, data: samplesToBytes(samples, cs.channels, bpc, decode) };
}

// ── Recorrido de páginas ─────────────────────────────────────────────────────

// Llama a visit(ref, stream, page) por cada imagen de los recursos (y de los formularios anidados).
function walkResources(ctx, resources, page, visit, seenForms) {
  const res = resolve(ctx, resources);
  if (!(res instanceof PDFDict)) return;
  const xobjects = resolve(ctx, res.get(N('XObject')));
  if (!(xobjects instanceof PDFDict)) return;
  for (const [, ref] of xobjects.entries()) {
    const stream = resolve(ctx, ref);
    if (!(stream instanceof PDFRawStream)) continue;
    const subtype = resolve(ctx, stream.dict.get(N('Subtype')));
    const kind = subtype instanceof PDFName ? subtype.decodeText() : '';
    if (kind === 'Image') visit(ref, stream, page);
    else if (kind === 'Form') {
      const key = ref instanceof PDFRef ? ref.toString() : null;
      if (key && seenForms.has(key)) continue;
      if (key) seenForms.add(key);
      walkResources(ctx, stream.dict.get(N('Resources')), page, visit, seenForms);
    }
  }
}

// ── API ──────────────────────────────────────────────────────────────────────

// Abre el PDF. Lanza un error con code 'ENCRYPTED' si está cifrado (pdf-lib no descifra).
async function openPdf(bytes) {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  if (doc.isEncrypted) {
    const err = new Error('El PDF está protegido: desbloquéalo primero.');
    err.code = 'ENCRYPTED';
    throw err;
  }
  return doc;
}

// Describe una imagen sin decodificarla: { width, height, type, reason? } donde type es
// 'jpg' (se guarda tal cual), 'jp2', 'raw' (píxeles) o 'unsupported'.
function describeImage(ctx, stream) {
  const dict = stream.dict;
  const filters = names(ctx, dict.get(N('Filter')));
  const width = num(ctx, dict, 'Width'), height = num(ctx, dict, 'Height');
  const smask = resolve(ctx, dict.get(N('SMask')));
  const hasAlpha = smask instanceof PDFRawStream;
  if (filters.length === 1 && filters[0] === 'DCTDecode') return { width, height, type: 'jpg', hasAlpha };
  if (filters.length === 1 && filters[0] === 'JPXDecode') return { width, height, type: 'jp2', hasAlpha };
  if (!filters.length || (filters.length === 1 && filters[0] === 'FlateDecode')) return { width, height, type: 'raw', hasAlpha };
  const reason = { CCITTFaxDecode: 'fax (CCITT)', JBIG2Decode: 'JBIG2', LZWDecode: 'LZW', RunLengthDecode: 'RunLength' }[filters[filters.length - 1]] || filters.join(' + ');
  return { width, height, type: 'unsupported', reason };
}

// Lista las imágenes del PDF, una por objeto (aunque se repita en varias páginas), en orden de
// aparición: [{ ref, stream, page, index, width, height, type, hasAlpha, reason }].
async function listPdfImages(bytes) {
  const doc = await openPdf(bytes);
  const ctx = doc.context;
  const seen = new Set();
  const images = [];
  const pages = doc.getPages();
  pages.forEach((page, pi) => {
    let index = 0;
    walkResources(ctx, page.node.Resources(), pi + 1, (ref, stream, pageNo) => {
      const key = ref instanceof PDFRef ? ref.toString() : `inline_${images.length}`;
      if (seen.has(key)) return;
      seen.add(key);
      index++;
      images.push({ ref, stream, page: pageNo, index, ...describeImage(ctx, stream) });
    }, new Set());
  });
  return { doc, pages: pages.length, images };
}

// Contenido listo para guardar de una imagen de listPdfImages:
//   { file: { ext, data } }                        JPEG o JPEG 2000 sin recomprimir
//   { pixels: { format, width, height, data } }    para escribirse con ImageMagick
//   + alpha: { width, height, data } (gris) si tiene máscara de transparencia legible
//   { unsupported: motivo }
function imageContent(doc, image) {
  const ctx = doc.context;
  if (image.type === 'unsupported') return { unsupported: image.reason };
  let result;
  if (image.type === 'jpg' || image.type === 'jp2') {
    result = { file: { ext: image.type, data: Buffer.from(image.stream.contents) } };
  } else {
    const data = decodeStream(ctx, image.stream);
    if (!data) return { unsupported: 'flujo dañado o con un filtro no compatible' };
    const pixels = rawPixels(ctx, image.stream, data);
    if (pixels.unsupported) return { unsupported: pixels.unsupported };
    const expected = pixels.width * pixels.height * ({ gray: 1, rgb: 3, cmyk: 4 }[pixels.format]);
    if (pixels.data.length < expected) return { unsupported: 'datos incompletos' };
    result = { pixels };
  }

  // Máscara de transparencia (SMask) en gris de 8 bits y del mismo tamaño
  const smask = resolve(ctx, image.stream.dict.get(N('SMask')));
  if (smask instanceof PDFRawStream) {
    const data = decodeStream(ctx, smask);
    if (data) {
      const mask = rawPixels(ctx, smask, data);
      if (!mask.unsupported && mask.format === 'gray' && mask.width === image.width && mask.height === image.height) {
        result.alpha = mask;
      }
    }
  }
  return result;
}

module.exports = { listPdfImages, imageContent, undoPngPredictor, unpackSamples, samplesToBytes };
