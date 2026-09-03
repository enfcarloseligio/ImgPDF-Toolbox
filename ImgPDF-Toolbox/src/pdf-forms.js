// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-forms.js
// Descripción: Lectura y llenado de los formularios de un PDF (AcroForm) con pdf-lib: lista
//              los campos con su tipo, valor actual, opciones y página, y guarda los valores
//              nuevos regenerando la apariencia de cada campo; opcionalmente aplana el
//              formulario para que ya no se pueda editar. No depende de Electron.
// ═════════════════════════════════════════════════════════════════════════════

const {
  PDFDocument, PDFName, PDFRef, StandardFonts,
  PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList, PDFButton, PDFSignature,
} = require('pdf-lib');

// ── Lectura ──────────────────────────────────────────────────────────────────

// Nombre legible de un campo: el último tramo de su nombre completo, sin índices
// («topmostSubform[0].Page1[0].Nombre[0]» → «Nombre»), con guiones bajos como espacios.
function friendlyName(full) {
  const last = String(full).split('.').pop().replace(/\[\d+\]/g, '').replace(/_/g, ' ').trim();
  return last || full;
}

// Página (1, 2…) de la primera aparición visible del campo, o null.
function fieldPage(doc, field) {
  const pages = doc.getPages();
  const refs = pages.map(p => p.ref.toString());
  for (const widget of field.acroField.getWidgets()) {
    const p = widget.dict.get(PDFName.of('P'));
    if (p instanceof PDFRef) {
      const i = refs.indexOf(p.toString());
      if (i >= 0) return i + 1;
    }
  }
  // Sin /P: se busca el widget entre las anotaciones de cada página
  for (let i = 0; i < pages.length; i++) {
    const annots = pages[i].node.Annots();
    if (!annots) continue;
    const ids = annots.asArray().map(a => a.toString());
    if (field.acroField.getWidgets().some(w => ids.includes(doc.context.getObjectRef(w.dict)?.toString()))) return i + 1;
  }
  return null;
}

// Descripción de un campo para la interfaz, o null si no se puede llenar (botones, firmas).
function describeField(doc, field) {
  const base = { name: field.getName(), label: friendlyName(field.getName()), page: fieldPage(doc, field), readOnly: field.isReadOnly() };
  if (field instanceof PDFTextField) {
    return { ...base, type: 'text', value: field.getText() || '', multiline: field.isMultiline(), maxLength: field.getMaxLength() ?? null };
  }
  if (field instanceof PDFCheckBox) return { ...base, type: 'checkbox', value: field.isChecked() };
  if (field instanceof PDFRadioGroup) return { ...base, type: 'radio', value: field.getSelected() || '', options: field.getOptions() };
  if (field instanceof PDFDropdown) return { ...base, type: 'dropdown', value: (field.getSelected() || [])[0] || '', options: field.getOptions(), editable: field.isEditable() };
  if (field instanceof PDFOptionList) return { ...base, type: 'list', value: field.getSelected() || [], options: field.getOptions(), multiple: field.isMultiselect() };
  if (field instanceof PDFButton || field instanceof PDFSignature) return null;
  return null;
}

async function openPdf(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const err = new Error(/encrypt/i.test(String(e)) ? 'El PDF está protegido: desbloquéalo primero.' : `No se pudo leer el PDF: ${e.message}`);
    err.code = /encrypt/i.test(String(e)) ? 'ENCRYPTED' : 'UNREADABLE';
    throw err;
  }
}

// Campos del PDF en el orden del formulario: { pages, fields: [...], skipped }.
// skipped cuenta los botones y firmas digitales, que no se llenan aquí.
async function readFormFields(bytes) {
  const doc = await openPdf(bytes);
  const all = doc.getForm().getFields();
  const fields = all.map(f => describeField(doc, f)).filter(Boolean);
  return { pages: doc.getPageCount(), fields, skipped: all.length - fields.length };
}

// ── Llenado ──────────────────────────────────────────────────────────────────

// Aplica values ({ nombre completo: valor }) y devuelve los bytes del PDF. Con flatten, los
// campos pasan a ser parte de la página. Las apariencias se regeneran con Helvetica, que
// cubre el español (acentos, ñ, ¿ ¡); un carácter fuera de ese juego se informa por campo.
async function fillForm(bytes, values = {}, { flatten = false } = {}) {
  const doc = await openPdf(bytes);
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const problems = [];
  let changed = 0;

  for (const [name, value] of Object.entries(values)) {
    let field;
    try { field = form.getField(name); } catch (_) { continue; }
    if (field.isReadOnly()) continue;
    try {
      if (field instanceof PDFTextField) {
        const text = String(value ?? '');
        // Lanza si hay un carácter que Helvetica no tiene (los saltos de línea se revisan aparte)
        text.split(/\r?\n/).forEach(line => font.encodeText(line));
        const max = field.getMaxLength();
        field.setText(max ? text.slice(0, max) : text);
      } else if (field instanceof PDFCheckBox) {
        if (value) field.check(); else field.uncheck();
      } else if (field instanceof PDFRadioGroup) {
        if (value) field.select(String(value)); else field.clear();
      } else if (field instanceof PDFDropdown) {
        if (value) field.select(String(value)); else field.clear();
      } else if (field instanceof PDFOptionList) {
        const list = (Array.isArray(value) ? value : [value]).filter(Boolean).map(String);
        if (list.length) field.select(list); else field.clear();
      } else {
        continue;
      }
      changed++;
    } catch (e) {
      problems.push(`${friendlyName(name)}: ${/WinAnsi|cannot encode/i.test(String(e)) ? 'tiene caracteres que la fuente del formulario no admite' : e.message}`);
    }
  }

  form.updateFieldAppearances(font);
  if (flatten) form.flatten();
  return { bytes: await doc.save(), changed, problems };
}

module.exports = { readFormFields, fillForm, friendlyName };
