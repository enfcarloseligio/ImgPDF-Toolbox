// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/image-metadata.js
// Descripción: Metadatos de imágenes: resumen legible de lo que guarda una foto (ubicación GPS,
//              fecha de toma, cámara, número de serie, autor…) a partir de la salida de
//              ImageMagick, y limpieza sin pérdida de JPG y WebP. Se quitan los bloques de
//              metadatos sin tocar los datos de la imagen: todo (EXIF, XMP, IPTC, comentarios y,
//              en JPG, vistas previas añadidas al final) o solo la ubicación GPS. La orientación
//              se conserva para que la foto se siga viendo derecha. No depende de Electron, por
//              lo que puede probarse aislada.
// ═════════════════════════════════════════════════════════════════════════════

const { readSegments, findExif, findOrientationField, minimalExif } = require('./lossless-rotate');

// ── Resumen de metadatos ─────────────────────────────────────────────────────

// Formato de `magick identify` que devuelve todo lo necesario en una sola llamada:
// etiquetas EXIF, comentario, perfiles incrustados y orientación, separados por SEP.
const SEP = '\u0001';
const IDENTIFY_FORMAT = `%[EXIF:*]${SEP}%c${SEP}%[profiles]${SEP}%[orientation]`;

// Etiquetas que se muestran con nombre propio. sensitive marca las que identifican a una
// persona, un equipo o un lugar.
const FIELDS = [
  { label: 'Fecha de toma',    tags: ['DateTimeOriginal', 'DateTimeDigitized', 'DateTime'] },
  { label: 'Cámara',           tags: ['Make', 'Model'], join: ' ' },
  { label: 'Lente',            tags: ['LensModel'] },
  { label: 'Número de serie',  tags: ['BodySerialNumber', 'SerialNumber', 'LensSerialNumber'], sensitive: true },
  { label: 'Propietario',      tags: ['CameraOwnerName'], sensitive: true },
  { label: 'Autor',            tags: ['Artist'], sensitive: true },
  { label: 'Derechos de autor', tags: ['Copyright'] },
  { label: 'Descripción',      tags: ['ImageDescription', 'UserComment'] },
  { label: 'Programa',         tags: ['Software'] },
];

// Etiquetas técnicas que no aportan información sobre la persona y no se cuentan como «otras».
const TECHNICAL = /^(ExifOffset|GPSInfo|InteroperabilityOffset|Orientation|Thumbnail\.|XResolution|YResolution|ResolutionUnit|YCbCrPositioning|ExifVersion|FlashPixVersion|ColorSpace|ComponentsConfiguration|PixelXDimension|PixelYDimension|ExifImageWidth|ExifImageLength)/;

// Valor racional EXIF («3012/100») a número.
function rational(text) {
  const [n, d] = String(text).split('/').map(Number);
  return d ? n / d : n;
}

// Coordenada EXIF («19/1,25/1,3012/100» y referencia N/S/E/W) a grados decimales.
function gpsDecimal(value, ref) {
  if (!value) return null;
  const [deg = 0, min = 0, sec = 0] = String(value).split(',').map(rational);
  if (![deg, min, sec].every(Number.isFinite)) return null;
  const sign = /^[SW]/i.test(String(ref || '').trim()) ? -1 : 1;
  return sign * (deg + min / 60 + sec / 3600);
}

// Interpreta la salida de IDENTIFY_FORMAT y devuelve un resumen:
// { location: { lat, lon, altitude } | null, fields: [{ label, value, sensitive }],
//   otherTags, hasXmp, hasIptc, hasIcc, comment, orientation, hasAny }.
function summarizeMetadata(output) {
  const [exifText = '', comment = '', profiles = '', orientation = ''] = String(output).split(SEP);
  const exif = {};
  for (const line of exifText.split(/\r?\n/)) {
    const m = line.match(/^exif:([^=]+)=(.*)$/);
    if (m && m[2].trim()) exif[m[1]] = m[2].trim();
  }

  const lat = gpsDecimal(exif.GPSLatitude, exif.GPSLatitudeRef);
  const lon = gpsDecimal(exif.GPSLongitude, exif.GPSLongitudeRef);
  const hasGps = Object.keys(exif).some(k => k.startsWith('GPS') && k !== 'GPSInfo');
  const location = hasGps
    ? { lat, lon, altitude: exif.GPSAltitude ? Math.round(rational(exif.GPSAltitude)) : null }
    : null;

  const used = new Set();
  const fields = [];
  for (const f of FIELDS) {
    const values = f.tags.filter(t => exif[t]).map(t => { used.add(t); return exif[t]; });
    if (!values.length) continue;
    // Muchas cámaras repiten la marca en el modelo («Canon» + «Canon EOS R6»)
    const value = f.join
      ? values.filter((v, i) => !values.some((w, j) => j !== i && w.length > v.length && w.toLowerCase().includes(v.toLowerCase()))).join(f.join)
      : values[0];
    fields.push({ label: f.label, value, sensitive: !!f.sensitive });
  }

  const otherTags = Object.keys(exif)
    .filter(k => !used.has(k) && !k.startsWith('GPS') && !TECHNICAL.test(k)).length;
  const list = profiles.split(',').map(p => p.trim().toLowerCase()).filter(Boolean);
  const summary = {
    location,
    fields,
    otherTags,
    hasXmp:  list.includes('xmp'),
    hasIptc: list.includes('iptc') || list.includes('8bim'),
    hasIcc:  list.includes('icc') || list.includes('icm'),
    comment: comment.trim(),
    orientation: orientation.trim(),
  };
  summary.hasAny = !!(location || fields.length || otherTags || summary.hasXmp || summary.hasIptc || summary.comment);
  return summary;
}

// ── Estructura del JPG ───────────────────────────────────────────────────────

// Posición siguiente al fin de imagen (EOI) del JPG principal. Recorre los segmentos y los
// datos comprimidos de cada barrido (donde 0xFF va seguido de 0x00 o de un reinicio RSTn).
// Lo que haya después (vistas previas de algunos teléfonos, con sus propios metadatos) no
// forma parte de la imagen.
function jpegEnd(buf) {
  let pos = 2;
  while (pos + 4 <= buf.length) {
    if (buf[pos] !== 0xFF) throw new Error('Estructura de JPG no válida.');
    const marker = buf[pos + 1];
    if (marker === 0xFF) { pos++; continue; }                   // Relleno entre segmentos
    if (marker === 0xD9) return pos + 2;
    const length = buf.readUInt16BE(pos + 2);
    pos += 2 + length;
    if (marker !== 0xDA) continue;
    // Datos comprimidos del barrido hasta el siguiente marcador real
    while (pos + 1 < buf.length) {
      if (buf[pos] === 0xFF) {
        const next = buf[pos + 1];
        if (next !== 0x00 && !(next >= 0xD0 && next <= 0xD7) && next !== 0xFF) break;
      }
      pos++;
    }
  }
  return buf.length;
}

const isApp     = m => m >= 0xE0 && m <= 0xEF;
const startsWith = (buf, seg, text) => buf.toString('latin1', seg.start + 4, seg.start + 4 + text.length) === text;
const isXmp     = (buf, seg) => seg.marker === 0xE1 && startsWith(buf, seg, 'http://ns.adobe.com/');
const isIcc     = (buf, seg) => seg.marker === 0xE2 && startsWith(buf, seg, 'ICC_PROFILE\0');

// Segmentos que se conservan al quitar todos los metadatos: JFIF (APP0), perfil de color ICC
// (APP2) y Adobe (APP14, necesario para interpretar bien los colores). Los demás APPn (EXIF,
// XMP, IPTC, MPF…) y los comentarios se descartan.
function keepWhenStripping(buf, seg) {
  if (seg.marker === 0xFE) return false;
  if (!isApp(seg.marker)) return true;
  return seg.marker === 0xE0 || seg.marker === 0xEE || isIcc(buf, seg);
}

// Une la cabecera filtrada con el resto de la imagen (desde el primer barrido hasta EOI).
function rebuild(buf, segments, keep, extra = null) {
  const last  = segments.length ? segments[segments.length - 1].end : 2;
  const end   = jpegEnd(buf);
  const parts = [buf.subarray(0, 2)];
  let inserted = !extra;
  for (const seg of segments) {
    if (!keep(seg)) continue;
    parts.push(buf.subarray(seg.start, seg.end));
    if (!inserted && seg.marker === 0xE0) { parts.push(extra); inserted = true; }
  }
  if (!inserted) parts.splice(1, 0, extra);
  parts.push(buf.subarray(last, end));
  return Buffer.concat(parts);
}

// ── Limpieza sin pérdida ─────────────────────────────────────────────────────

// Quita todos los metadatos del JPG sin recomprimirlo. Si la foto estaba girada por EXIF se
// deja un EXIF mínimo con solo la orientación, para que se siga viendo igual.
function stripJpegMetadata(buf) {
  const segments = readSegments(buf);
  const exif = findExif(buf, segments);
  const field = exif ? findOrientationField(buf, exif) : null;
  const orientation = field && field.value >= 2 && field.value <= 8 ? field.value : 1;
  const extra = orientation !== 1 ? minimalExif(orientation) : null;
  return rebuild(buf, segments, seg => keepWhenStripping(buf, seg), extra);
}

// Tamaño en bytes de cada tipo de dato TIFF (BYTE, ASCII, SHORT, LONG, RATIONAL…).
const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
const TAG_GPS_IFD = 0x8825;

// Borra en su sitio el directorio GPS de un bloque EXIF (estructura TIFF que empieza en tiff y
// termina en end): pone a cero sus entradas y valores y quita del IFD0 la entrada que apunta a
// él (desplazando las siguientes). El bloque conserva su tamaño, por lo que ningún otro
// desplazamiento cambia. Devuelve true si había GPS.
function eraseGpsIfd(out, tiff, end) {
  const bom  = out.toString('latin1', tiff, tiff + 2);
  if (bom !== 'II' && bom !== 'MM') return false;
  const little = bom === 'II';
  const u16 = p => (little ? out.readUInt16LE(p) : out.readUInt16BE(p));
  const u32 = p => (little ? out.readUInt32LE(p) : out.readUInt32BE(p));
  const inSeg = (p, n) => p >= tiff && p + n <= end;

  const ifd0 = tiff + u32(tiff + 4);
  if (!inSeg(ifd0, 2)) return false;
  const count = u16(ifd0);
  if (!inSeg(ifd0, 2 + count * 12 + 4)) return false;

  let index = -1;
  for (let i = 0; i < count; i++) if (u16(ifd0 + 2 + i * 12) === TAG_GPS_IFD) { index = i; break; }
  if (index < 0) return false;

  // Valores y entradas del directorio GPS
  const gps = tiff + u32(ifd0 + 2 + index * 12 + 8);
  if (inSeg(gps, 2)) {
    const n = u16(gps);
    if (inSeg(gps, 2 + n * 12 + 4)) {
      for (let i = 0; i < n; i++) {
        const entry = gps + 2 + i * 12;
        const size = (TYPE_SIZE[u16(entry + 2)] || 1) * u32(entry + 4);
        const data = tiff + u32(entry + 8);
        if (size > 4 && inSeg(data, size)) out.fill(0, data, data + size);
      }
      out.fill(0, gps, gps + 2 + n * 12 + 4);
    }
  }

  // Entrada del IFD0: se desplazan las siguientes y se reubica el puntero al siguiente IFD
  const entries = ifd0 + 2;
  const nextIfd = out.subarray(entries + count * 12, entries + count * 12 + 4).toString('latin1');
  out.copy(out, entries + index * 12, entries + (index + 1) * 12, entries + count * 12);
  if (little) out.writeUInt16LE(count - 1, ifd0); else out.writeUInt16BE(count - 1, ifd0);
  out.write(nextIfd, entries + (count - 1) * 12, 'latin1');
  out.fill(0, entries + (count - 1) * 12 + 4, entries + count * 12 + 4);
  return true;
}

// Quita la ubicación del JPG sin recomprimirlo: el directorio GPS del EXIF, los bloques XMP
// que mencionan coordenadas y las vistas previas añadidas tras el fin de la imagen (pueden
// llevar su propia ubicación). El resto de metadatos se conserva.
function removeJpegGps(buf) {
  const out = Buffer.from(buf);
  const segments = readSegments(out);
  const exif = findExif(out, segments);
  if (exif) eraseGpsIfd(out, exif.start + 10, exif.end);
  const keep = seg => !(isXmp(out, seg) && GPS_TEXT.test(out.toString('latin1', seg.start, seg.end)))
    && !(seg.marker === 0xE2 && startsWith(out, seg, 'MPF\0'));
  return rebuild(out, segments, keep);
}

// Texto que delata coordenadas dentro de un bloque XMP.
const GPS_TEXT = /GPS(Latitude|Longitude)/i;

// ── WebP sin recomprimir ─────────────────────────────────────────────────────

// Un WebP es un contenedor RIFF de bloques: la imagen (VP8, VP8L o ALPH/ANIM…), el perfil de
// color (ICCP) y los metadatos (EXIF y XMP), con indicadores en VP8X. Los metadatos se quitan
// rehaciendo la lista de bloques, sin tocar la imagen.
const WEBP_FLAG_EXIF = 0x08;
const WEBP_FLAG_XMP  = 0x04;

// Bloques del WebP: [{ id, start, end }] (end incluye el byte de relleno de los impares).
function webpChunks(buf) {
  if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') {
    throw new Error('El archivo no es un WebP válido.');
  }
  const chunks = [];
  let pos = 12;
  while (pos + 8 <= buf.length) {
    const size = buf.readUInt32LE(pos + 4);
    const end  = Math.min(buf.length, pos + 8 + size + (size % 2));
    chunks.push({ id: buf.toString('latin1', pos, pos + 4), start: pos, end });
    pos = end;
  }
  return chunks;
}

// Inicio de la estructura TIFF dentro de un bloque EXIF (algunos programas anteponen «Exif\0\0»).
const webpTiffStart = (buf, chunk) =>
  chunk.start + 8 + (buf.toString('latin1', chunk.start + 8, chunk.start + 14) === 'Exif\0\0' ? 6 : 0);

// Bloque RIFF con su cabecera y relleno.
function riffChunk(id, payload) {
  const head = Buffer.alloc(8);
  head.write(id, 0, 'latin1');
  head.writeUInt32LE(payload.length, 4);
  return Buffer.concat([head, payload, Buffer.alloc(payload.length % 2)]);
}

// Quita los metadatos del WebP sin recomprimirlo. mode «all»: EXIF y XMP (si la imagen estaba
// girada por EXIF se deja uno mínimo con la orientación); «gps»: borra el directorio GPS del
// EXIF y el XMP si menciona coordenadas.
function cleanWebp(buf, mode) {
  const out = Buffer.from(buf);
  const chunks = webpChunks(out);
  const vp8x = chunks.find(c => c.id === 'VP8X');
  if (!vp8x) return out;                                   // Formato simple: no admite metadatos
  const exif = chunks.find(c => c.id === 'EXIF');
  const xmp  = chunks.find(c => c.id === 'XMP ');

  let extra = null;
  let dropXmp = false, dropExif = false;
  if (mode === 'gps') {
    if (exif) eraseGpsIfd(out, webpTiffStart(out, exif), exif.end);
    dropXmp = !!xmp && GPS_TEXT.test(out.toString('latin1', xmp.start, xmp.end));
  } else {
    dropXmp = !!xmp;
    dropExif = !!exif;
    // findOrientationField espera un segmento JPG: el TIFF empieza 10 bytes después de start
    const field = exif ? findOrientationField(out, { start: webpTiffStart(out, exif) - 10, end: exif.end }) : null;
    if (field && field.value >= 2 && field.value <= 8) extra = riffChunk('EXIF', minimalExif(field.value).subarray(10));
  }

  const parts = chunks
    .filter(c => !(dropExif && c.id === 'EXIF') && !(dropXmp && c.id === 'XMP '))
    .map(c => out.subarray(c.start, c.end));
  if (extra) parts.push(extra);

  // Indicadores de VP8X: el primer byte de sus datos
  const flagsAt = vp8x.start + 8;
  let flags = out[flagsAt];
  if (dropXmp) flags &= ~WEBP_FLAG_XMP;
  if (dropExif && !extra) flags &= ~WEBP_FLAG_EXIF;
  out[flagsAt] = flags;

  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...parts]);
  const head = Buffer.alloc(8);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

module.exports = { summarizeMetadata, IDENTIFY_FORMAT, gpsDecimal, stripJpegMetadata, removeJpegGps, cleanWebp, jpegEnd };
