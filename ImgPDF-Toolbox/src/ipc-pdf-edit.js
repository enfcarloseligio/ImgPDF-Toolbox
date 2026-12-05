// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-pdf-edit.js
// Descripción: Handlers IPC de edición de PDF sin reprocesar el contenido: lectura y llenado
//              de formularios (src/pdf-forms.js) y el editor «Editar PDF» (src/pdf-editor.js),
//              que reutiliza las sesiones de las herramientas de páginas (src/page-tool.js)
//              para mostrar y autoguardar, pero exporta dibujando con pdf-lib sobre el PDF
//              original, y «Crear formulario» (src/pdf-form-builder.js), que agrega campos
//              reales con el mismo visor. Escribe siempre un archivo nuevo; el original no se
//              modifica.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain } = require('electron');
const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');
const { getUniqueFilePath, runSpawn, findGhostscript, getIsCancelled } = require('./process-runner');
const { readFormFields, fillForm } = require('./pdf-forms');
const { registerPageTool, sanitizePages, magick, pngSize } = require('./page-tool');
const { cleanEditItem, applyEdits } = require('./pdf-editor');
const { cleanFormItem, createFormFields } = require('./pdf-form-builder');

const fail = e => ({ ok: false, error: String(e && e.message ? e.message : e) });
const baseOf = file => path.basename(file, path.extname(file));

// ── Formularios ──────────────────────────────────────────────────────────────

ipcMain.handle('pdf-form-fields', async (_, file) => {
  try {
    if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Archivo no encontrado' };
    return { ok: true, ...(await readFormFields(fs.readFileSync(file))) };
  } catch (e) {
    return fail(e);
  }
});

ipcMain.handle('pdf-form-fill', async (_, { file, values = {}, flatten = false, outputDir }) => {
  try {
    if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Archivo no encontrado' };
    if (!outputDir || !fs.existsSync(outputDir)) return { ok: false, error: 'Carpeta de salida no válida' };
    const res = await fillForm(fs.readFileSync(file), values, { flatten });
    const out = getUniqueFilePath(path.join(outputDir, `${baseOf(file)}-${flatten ? 'rellenado-aplanado' : 'rellenado'}.pdf`));
    fs.writeFileSync(out, res.bytes);
    return { ok: true, out, changed: res.changed, problems: res.problems, sizeAfter: fs.statSync(out).size };
  } catch (e) {
    return fail(e);
  }
});

// ── Editar PDF ───────────────────────────────────────────────────────────────

const EDIT_DPI_ERASE = 200;   // resolución de una página cuyo contenido se borra de verdad

// Página tal como se ve, en PNG, con las zonas de los correctores «borrar de verdad» pintadas
// de su color (los rectángulos se redondean hacia afuera para no dejar bordes del texto).
async function rasterizeWithErase(file, index, rects, tempDir) {
  const gs = findGhostscript().replace(/^"|"$/g, '');
  const out = path.join(tempDir, `erase-${index + 1}.png`);
  await runSpawn(gs, [
    '-dNOPAUSE', '-dBATCH', '-dQUIET', '-dSAFER', '-sDEVICE=png16m', `-r${EDIT_DPI_ERASE}`,
    '-dTextAlphaBits=4', '-dGraphicsAlphaBits=4', `-dFirstPage=${index + 1}`, `-dLastPage=${index + 1}`,
    `-sOutputFile=${out}`, file,
  ], { maxStdout: 0 });
  const { width, height } = pngSize(out);
  const draw = rects.flatMap(r => [
    '-fill', r.fill, '-draw',
    `rectangle ${Math.floor(r.x * width)},${Math.floor(r.y * height)} ${Math.ceil((r.x + r.w) * width) - 1},${Math.ceil((r.y + r.h) * height) - 1}`,
  ]);
  await magick([out, '-stroke', 'none', ...draw, out]);
  return fs.readFileSync(out);
}

const editTool = registerPageTool({
  channel:       'pedit',
  moduleId:      'edit-pdf',
  dirName:       'edit-sessions',
  suffix:        '-editado',
  emptyMessage:  'Agrega al menos un elemento antes de guardar.',
  sanitizeItems: (items, pageCount) => sanitizePages(items, pageCount, cleanEditItem),
  composeArgs:   () => [],
  exportPdf: async ({ session, items, outputDir, base, tempDir, sessionDir, progress }) => {
    const assets = path.join(sessionDir, 'assets');
    const total = Object.keys(items).length;
    let done = 0;
    const res = await applyEdits(fs.readFileSync(session.source), items, {
      loadImage: async asset => fs.readFileSync(path.join(assets, asset)),
      rasterizePage: (index, rects) => rasterizeWithErase(session.source, index, rects, tempDir),
      onPage: index => {
        if (getIsCancelled()) throw new Error('Cancelado');
        progress.tick({ currentFile: 1, currentFileName: path.basename(session.source), currentPage: ++done, currentFilePages: total, currentOut: `página ${index + 1}` });
      },
    });
    const out = getUniqueFilePath(path.join(outputDir, `${base}.pdf`));
    fs.writeFileSync(out, res.bytes);
    lastEditNotes = { unsupportedChars: res.unsupportedChars, rasterized: res.rasterized, fontFallbacks: res.fontFallbacks };
    return [out];
  },
});

// Avisos de la última exportación (caracteres sin fuente, páginas convertidas en imagen,
// fuentes que no se pudieron incrustar)
let lastEditNotes = { unsupportedChars: [], rasterized: 0, fontFallbacks: [] };
ipcMain.handle('pedit-export-notes', () => lastEditNotes);

// Carpeta de las imágenes insertadas de una sesión (para mostrarlas en el visor).
ipcMain.handle('pedit-assets-dir', (_, { id }) => {
  if (!/^[a-f0-9]{16}$/.test(String(id))) return { ok: false, error: 'Sesión no válida' };
  return { ok: true, dir: path.join(editTool.sessionDir(id), 'assets') };
});

// Copia una imagen a la sesión como PNG (o JPG, si ya lo es) y devuelve su nombre interno,
// ruta y proporción. Los formatos que pdf-lib no incrusta (WebP, HEIC, SVG…) pasan por
// ImageMagick; los metadatos se descartan.
ipcMain.handle('pedit-add-image', async (_, { id, file }) => {
  try {
    if (!/^[a-f0-9]{16}$/.test(String(id))) return { ok: false, error: 'Sesión no válida' };
    if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Imagen no encontrada' };
    const dir = path.join(editTool.sessionDir(id), 'assets');
    fs.mkdirSync(dir, { recursive: true });
    const hash = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
    const isJpg = /\.jpe?g$/i.test(file);
    const asset = `${hash}.${isJpg ? 'jpg' : 'png'}`;
    const out = path.join(dir, asset);
    if (!fs.existsSync(out)) {
      const isSvg = /\.svg$/i.test(file);
      await magick([...(isSvg ? ['-background', 'none', '-density', '300'] : []), `${file}[0]`, '-auto-orient', '-strip',
        ...(isJpg ? ['-quality', '92'] : []), out]);
    }
    const [w, h] = (await magick([out, '-format', '%w %h', 'info:'])).trim().split(/\s+/).map(Number);
    return { ok: true, asset, path: out, aspect: w / h };
  } catch (e) {
    return fail(e);
  }
});

// ── Crear formulario ─────────────────────────────────────────────────────────

// Campos que cambiaron de nombre en la última exportación (ya existían en el PDF)
let lastFormNotes = { created: 0, renamed: [] };

registerPageTool({
  channel:       'pform',
  moduleId:      'create-form',
  dirName:       'form-sessions',
  suffix:        '-formulario',
  emptyMessage:  'Agrega al menos un campo antes de guardar.',
  sanitizeItems: (items, pageCount) => sanitizePages(items, pageCount, cleanFormItem),
  composeArgs:   () => [],
  exportPdf: async ({ session, items, outputDir, base, progress }) => {
    const total = Object.keys(items).length;
    let done = 0;
    const res = await createFormFields(fs.readFileSync(session.source), items, {
      onPage: index => {
        if (getIsCancelled()) throw new Error('Cancelado');
        progress.tick({ currentFile: 1, currentFileName: path.basename(session.source), currentPage: ++done, currentFilePages: total, currentOut: `página ${index + 1}` });
      },
    });
    const out = getUniqueFilePath(path.join(outputDir, `${base}.pdf`));
    fs.writeFileSync(out, res.bytes);
    lastFormNotes = { created: res.created, renamed: res.renamed };
    return [out];
  },
});

ipcMain.handle('pform-export-notes', () => lastFormNotes);
