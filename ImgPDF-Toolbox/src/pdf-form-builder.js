// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/pdf-form-builder.js
// Descripción: Crea campos de formulario reales (AcroForm) sobre un PDF con pdf-lib: texto de
//              respuesta corta o larga, casillas (opción múltiple), botones de opción única
//              agrupados y listas desplegables. Cada campo se coloca en la página tal como se
//              ve (también en páginas giradas) y se puede llenar después en «Rellenar
//              formulario» o en cualquier lector de PDF. No depende de Electron.
// ═════════════════════════════════════════════════════════════════════════════

const { PDFDocument, PDFName, PDFHexString, StandardFonts, rgb, degrees } = require('pdf-lib');
const { displaySpace } = require('./pdf-editor');

const FIELD_TYPES = ['ftext', 'fcheck', 'fradio', 'fselect'];
const MAX_OPTIONS = 100;

const clamp = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : def;
};
const color = (c, def) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : def);
const hex = c => rgb(parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255);

// Nombre de campo válido: sin puntos (pdf-lib los toma como jerarquía) ni espacios sobrantes
const fieldName = (v, def) => String(v ?? '').replace(/[.\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || def;

// ── Validación de los elementos que llegan del editor ────────────────────────

function cleanFormItem(it) {
  if (!it || !FIELD_TYPES.includes(it.type)) return null;
  const x = clamp(it.x, 0, 1, 0), y = clamp(it.y, 0, 1, 0);
  const w = Math.min(clamp(it.w, 0, 1, 0), 1 - x), h = Math.min(clamp(it.h, 0, 1, 0), 1 - y);
  if (w < 0.002 || h < 0.002) return null;
  const base = {
    type: it.type, x, y, w, h,
    name: fieldName(it.name, 'Campo'),
    required: it.required === true,
    border: it.border === 'none' ? 'none' : color(it.border, '#000000'),
    background: it.background === 'none' ? 'none' : color(it.background, 'none') || 'none',
  };
  switch (it.type) {
    case 'ftext':   return { ...base, multiline: it.multiline === true, fontSize: clamp(it.fontSize, 0, 72, 0), maxLength: Math.round(clamp(it.maxLength, 0, 10000, 0)) };
    case 'fcheck':  return { ...base, checked: it.checked === true };
    case 'fradio':  return { ...base, value: fieldName(it.value, 'Opción'), checked: it.checked === true };
    case 'fselect': {
      const options = (Array.isArray(it.options) ? it.options : String(it.options ?? '').split(/\r?\n/))
        .map(o => String(o).replace(/[\r\n\t]/g, ' ').trim().slice(0, 120)).filter(Boolean);
      return { ...base, options: [...new Set(options)].slice(0, MAX_OPTIONS), editable: it.editable === true };
    }
    default: return null;
  }
}

// ── Creación de los campos ───────────────────────────────────────────────────

// Rectángulo del campo en el espacio sin girar de la página y giro de su contenido
function widgetBox(page, it) {
  const { width: W, height: H, matrix: [a, b, c, d, e, f] } = displaySpace(page);
  const left = it.x * W, bottom = (1 - it.y - it.h) * H, right = left + it.w * W, top = bottom + it.h * H;
  const pts = [[left, bottom], [right, bottom], [left, top], [right, top]].map(([px, py]) => [a * px + c * py + e, b * px + d * py + f]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys), rotate: degrees(rot) };
}

// Agrega los campos ({ índice de página: [elemento] }) y devuelve { bytes, created, renamed }.
// Los elementos con el mismo nombre y tipo forman un solo campo (un texto repetido en varias
// páginas comparte su valor; los botones de opción con el mismo grupo se excluyen entre sí).
// Si el nombre ya lo usa un campo del PDF o uno de otro tipo, se le agrega un número.
async function createFormFields(sourceBytes, itemsByPage, { onPage = () => {} } = {}) {
  const doc = await PDFDocument.load(sourceBytes, { updateMetadata: false });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const existing = new Set(form.getFields().map(f => f.getName()));
  const made = new Map();       // nombre final → { type, field }
  const finalName = new Map();  // «tipo|nombre pedido» → nombre final
  const renamed = [];
  let created = 0;

  const nameFor = it => {
    const key = `${it.type}|${it.name}`;
    if (finalName.has(key)) return finalName.get(key);
    let name = it.name, n = 2;
    while (existing.has(name) || (made.has(name) && made.get(name).type !== it.type)) name = `${it.name} ${n++}`;
    if (name !== it.name) renamed.push(`${it.name} → ${name}`);
    finalName.set(key, name);
    return name;
  };

  for (const [key, items] of Object.entries(itemsByPage)) {
    const page = pages[Number(key)];
    if (!page) continue;
    for (const it of items) {
      const name = nameFor(it);
      const box = widgetBox(page, it);
      const look = {
        ...box, font,
        textColor: rgb(0, 0, 0),
        borderColor: it.border === 'none' ? undefined : hex(it.border),
        borderWidth: it.border === 'none' ? 0 : 1,
        backgroundColor: it.background === 'none' ? undefined : hex(it.background),
      };
      let entry = made.get(name);
      if (!entry) {
        const field = it.type === 'ftext' ? form.createTextField(name)
          : it.type === 'fcheck' ? form.createCheckBox(name)
          : it.type === 'fradio' ? form.createRadioGroup(name)
          : form.createDropdown(name);
        entry = { type: it.type, field };
        made.set(name, entry);
        created++;
        // Nombre alternativo (/TU) para lectores de pantalla y descripción emergente (ISO 32000 / WCAG PDF12)
        if (PDFHexString?.fromText) field.acroField.dict.set(PDFName.of('TU'), PDFHexString.fromText(name));
        if (it.required) field.enableRequired();
        if (it.type === 'ftext') {
          if (it.multiline) field.enableMultiline();
          if (it.fontSize) field.setFontSize(it.fontSize);
          if (it.maxLength) field.setMaxLength(it.maxLength);
        }
        if (it.type === 'fselect') {
          field.addOptions(it.options.length ? it.options : [' ']);
          if (it.editable) field.enableEditing();
        }
      }
      const { field } = entry;
      if (it.type === 'fradio') {
        field.addOptionToPage(it.value, page, look);
        if (it.checked) field.select(it.value);
      } else {
        field.addToPage(page, look);
        if (it.type === 'fcheck' && it.checked) field.check();
      }
    }
    onPage(Number(key));
  }
  form.updateFieldAppearances(font);
  return { bytes: await doc.save(), created, renamed };
}

module.exports = { cleanFormItem, createFormFields, FIELD_TYPES };
