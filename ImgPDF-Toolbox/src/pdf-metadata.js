// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-metadata.js
// Descripción: Metadatos y contenido interactivo de un PDF con pdf-lib: lectura (propiedades
//              del documento, XMP, conformidad PDF/A, campos de formulario y anotaciones por
//              tipo) y edición o borrado de las propiedades sin reprocesar las páginas. Al
//              guardar se descartan los objetos que ya nadie usa, para que no queden copias
//              antiguas de los metadatos dentro del archivo. No depende de Electron, por lo
//              que puede probarse aislada.
// ═════════════════════════════════════════════════════════════════════════════

const {
  PDFDocument, PDFName, PDFHexString, PDFString, PDFDict, PDFArray, PDFRef, PDFStream, PDFRawStream,
  decodePDFRawStream, EncryptedPDFError,
} = require('pdf-lib');

// ── Campos ───────────────────────────────────────────────────────────────────

// Propiedades del diccionario Info que se leen y editan: clave interna → nombre PDF y tipo.
const FIELDS = {
  title:        { key: 'Title',        type: 'text' },
  author:       { key: 'Author',       type: 'text' },
  subject:      { key: 'Subject',      type: 'text' },
  keywords:     { key: 'Keywords',     type: 'text' },
  creator:      { key: 'Creator',      type: 'text' },
  producer:     { key: 'Producer',     type: 'text' },
  creationDate: { key: 'CreationDate', type: 'date' },
  modDate:      { key: 'ModDate',      type: 'date' },
};

// Abre un PDF sin modificar sus metadatos al cargarlo (pdf-lib, por omisión, cambia el
// productor y la fecha de modificación). Los PDF cifrados no se pueden leer.
async function loadPdf(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    if (e instanceof EncryptedPDFError) throw new Error('El PDF está protegido: desbloquéalo primero.');
    throw new Error('No se pudo leer el PDF: si está protegido, desbloquéalo primero.');
  }
}

// Diccionario Info del documento, o null si no tiene.
function infoDict(doc) {
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  return info instanceof PDFDict ? info : null;
}

// Contenido del flujo XMP del catálogo como texto, o '' si no tiene.
function xmpText(doc) {
  const stream = doc.context.lookup(doc.catalog.get(PDFName.of('Metadata')));
  if (!(stream instanceof PDFStream)) return '';
  try {
    const raw = stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : stream.getContents();
    return Buffer.from(raw).toString('utf8');
  } catch {
    return '';
  }
}

// ── Lectura ──────────────────────────────────────────────────────────────────

// Fecha a texto ISO, o '' si no es válida.
const isoDate = d => (d instanceof Date && !isNaN(d) ? d.toISOString() : '');

// Lee las propiedades, el XMP y el contenido interactivo:
// { pages, metadata: { title, …, creationDate (ISO) }, hasXmp, pdfa ('2B'…|null),
//   fields (n.º de campos de formulario), annotations: { Highlight: 3, … } (sin enlaces ni
//   campos), links }.
async function readPdfDetails(bytes) {
  const doc = await loadPdf(bytes);
  const metadata = {};
  const text = v => (v == null ? '' : String(v));
  metadata.title        = text(doc.getTitle());
  metadata.author       = text(doc.getAuthor());
  metadata.subject      = text(doc.getSubject());
  metadata.keywords     = text(doc.getKeywords());
  metadata.creator      = text(doc.getCreator());
  metadata.producer     = text(doc.getProducer());
  metadata.creationDate = isoDate(doc.getCreationDate());
  metadata.modDate      = isoDate(doc.getModificationDate());

  const xmp = xmpText(doc);
  const part = xmp.match(/pdfaid:part\s*=\s*["'](\d)["']|<pdfaid:part>(\d)</);
  const conf = xmp.match(/pdfaid:conformance\s*=\s*["'](\w)["']|<pdfaid:conformance>(\w)</);
  const pdfa = part ? `${part[1] || part[2]}${conf ? (conf[1] || conf[2]).toUpperCase() : ''}` : null;

  // Anotaciones por tipo; los widgets son los campos de formulario y los enlaces se cuentan aparte
  const annotations = {};
  let links = 0, widgets = 0;
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const annot = doc.context.lookup(annots.get(i));
      if (!(annot instanceof PDFDict)) continue;
      const subtype = String(annot.get(PDFName.of('Subtype')) || '').replace(/^\//, '');
      if (subtype === 'Link') links++;
      else if (subtype === 'Widget') widgets++;
      else if (subtype && subtype !== 'Popup') annotations[subtype] = (annotations[subtype] || 0) + 1;
    }
  }
  let fields = 0;
  if (doc.catalog.get(PDFName.of('AcroForm'))) {
    try { fields = doc.getForm().getFields().length; } catch { fields = widgets; }
  }

  return { pages: doc.getPageCount(), metadata, hasXmp: !!xmp, pdfa, fields, widgets, annotations, links };
}

// ── Limpieza de objetos sin uso ──────────────────────────────────────────────

// Elimina del documento los objetos a los que ya no llega nada desde el catálogo ni desde
// Info: versiones anteriores de los metadatos, flujos XMP retirados, etc. pdf-lib conserva
// todos los objetos que lee, aunque nadie los use, y los volvería a escribir.
function pruneUnreachable(doc) {
  const { context } = doc;
  const reachable = new Set();
  const stack = [context.trailerInfo.Root, context.trailerInfo.Info];
  while (stack.length) {
    const obj = stack.pop();
    if (!obj) continue;
    if (obj instanceof PDFRef) {
      const key = obj.toString();
      if (reachable.has(key)) continue;
      reachable.add(key);
      stack.push(context.lookup(obj));
    } else if (obj instanceof PDFDict) {
      for (const [, value] of obj.entries()) stack.push(value);
    } else if (obj instanceof PDFArray) {
      for (let i = 0; i < obj.size(); i++) stack.push(obj.get(i));
    } else if (obj instanceof PDFStream) {
      stack.push(obj.dict);
    }
  }
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!reachable.has(ref.toString())) context.delete(ref);
  }
}

// ── Escritura ────────────────────────────────────────────────────────────────

// Valor PDF de un campo: texto Unicode o fecha; null si el valor está vacío.
function pdfValue(type, value) {
  if (value == null || String(value).trim() === '') return null;
  if (type === 'date') {
    const date = new Date(value);
    if (isNaN(date)) throw new Error(`Fecha no válida: ${value}`);
    return PDFString.fromDate(date);
  }
  return PDFHexString.fromText(String(value));
}

// Aplica los metadatos y devuelve el PDF resultante.
// mode 'clear': quita todas las propiedades y el XMP.
// mode 'edit':  changes = { title: 'Nuevo', author: '' … }; solo se tocan las claves
//               presentes, y un valor vacío quita esa propiedad. El XMP se retira para que
//               los lectores no muestren valores antiguos (los PDF/A pierden así su conformidad).
async function applyPdfMetadata(bytes, { mode, changes = {} }) {
  const doc = await loadPdf(bytes);
  const { context } = doc;

  if (doc.catalog.get(PDFName.of('Metadata'))) doc.catalog.delete(PDFName.of('Metadata'));

  if (mode === 'clear') {
    context.trailerInfo.Info = undefined;
  } else if (mode === 'edit') {
    let info = infoDict(doc);
    if (!info) {
      info = context.obj({});
      context.trailerInfo.Info = context.register(info);
    }
    for (const [name, value] of Object.entries(changes)) {
      const field = FIELDS[name];
      if (!field) continue;
      const pdf = pdfValue(field.type, value);
      if (pdf) info.set(PDFName.of(field.key), pdf);
      else info.delete(PDFName.of(field.key));
    }
  } else {
    throw new Error('Modo de metadatos no válido.');
  }

  pruneUnreachable(doc);
  return doc.save({ updateFieldAppearances: false });
}

module.exports = { readPdfDetails, applyPdfMetadata, pruneUnreachable, FIELDS };
