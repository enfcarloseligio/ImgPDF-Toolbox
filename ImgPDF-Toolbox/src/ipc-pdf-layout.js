// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-pdf-layout.js
// Descripción: Handlers IPC de maquetación de PDF: varias páginas por hoja y cuadernillo,
//              márgenes y tamaño de página (recortar márgenes en blanco, cambiar a un tamaño
//              estándar o agregar margen) y la vista previa de una hoja o página del resultado.
//              La maquetación la hace src/pdf-layout.js con pdf-lib; Ghostscript mide el
//              contenido de cada página (dispositivo bbox) y dibuja las vistas previas.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs   = require('fs');
const { runSpawn, resetCancelled, getIsCancelled, findGhostscript, getUniqueFilePath } = require('./process-runner');
const { createProgress } = require('./progress');
const { buildNup, addMargins, resizePages, cropToContent } = require('./pdf-layout');

const sizeOf = file => (fs.existsSync(file) ? fs.statSync(file).size : 0);
const gsPath = () => findGhostscript().replace(/^"|"$/g, '');

// ── Contenido de cada página (Ghostscript bbox) ──────────────────────────────

// Argumentos del dispositivo bbox: mide lo que se dibuja en cada página dentro de su recuadro
// visible (-dUseCropBox), ya girada como se ve.
const bboxArgs = (file, first, last) => [
  '-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=bbox', '-dUseCropBox',
  ...(first ? [`-dFirstPage=${first}`, `-dLastPage=${last}`] : []), file,
];

// Interpreta la salida de bbox: un recuadro { x1, y1, x2, y2 } por página, o null si está en blanco.
function parseBounds(text) {
  return [...String(text).matchAll(/%%HiResBoundingBox:\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)/g)]
    .map(m => {
      const [x1, y1, x2, y2] = m.slice(1).map(Number);
      return x2 - x1 > 0.5 && y2 - y1 > 0.5 ? { x1, y1, x2, y2 } : null;
    });
}

// Recuadros de contenido de todas las páginas (cancelable, para el lote).
async function contentBounds(file) {
  const { stdout, stderr } = await runSpawn(gsPath(), bboxArgs(file));
  return parseBounds(`${stdout}\n${stderr}`);
}

// Recuadro de contenido de una sola página (vista previa; no interfiere con la cancelación).
function pageBounds(file, page) {
  return new Promise((resolve, reject) => {
    execFile(gsPath(), bboxArgs(file, page, page), { windowsHide: true }, (err, out, stderr) =>
      err ? reject(new Error(String(stderr || err.message))) : resolve(parseBounds(`${out}\n${stderr}`)));
  });
}

// ── Operaciones ──────────────────────────────────────────────────────────────

// Aplica la herramienta a un PDF. onlyPage (1…) produce solo esa hoja o página (vista previa).
// Devuelve { bytes, count } con count = hojas o páginas del resultado completo.
async function applyLayout(tool, file, params, onlyPage = null) {
  const bytes = fs.readFileSync(file);
  if (tool === 'nup') {
    const r = await buildNup(bytes, params, onlyPage);
    return { bytes: r.bytes, count: r.sheets };
  }
  if (tool !== 'format') throw new Error('Herramienta de maquetación desconocida.');
  if (params.action === 'resize')  return withCount(await resizePages(bytes, params, onlyPage), bytes);
  if (params.action === 'margins') return withCount(await addMargins(bytes, params, onlyPage), bytes);
  if (params.action === 'crop') {
    const bounds = onlyPage ? [] : await contentBounds(file);
    if (onlyPage) bounds[onlyPage - 1] = (await pageBounds(file, onlyPage))[0] || null;
    return withCount(await cropToContent(bytes, { bounds, padding: params.padding }, onlyPage), bytes);
  }
  throw new Error('Acción no válida.');
}

// En la vista previa de una sola página, el total es el número de páginas del original.
async function withCount(result, original) {
  if (result.pages !== 1) return { bytes: result.bytes, count: result.pages };
  const { PDFDocument } = require('pdf-lib');
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  return { bytes: result.bytes, count: doc.getPageCount() };
}

const SUFFIX = { nup: '-por-hoja', booklet: '-cuadernillo', crop: '-recortado', resize: '-tamano', margins: '-margenes' };

// Lote: aplica la herramienta a cada PDF y guarda el resultado con un sufijo.
async function runBatch(event, moduleId, files, tool, params, outputDir) {
  resetCancelled();
  const results  = [];
  const progress = createProgress(event, moduleId, { totalFiles: files.length, totalPages: files.length, unit: 'archivos' });
  progress.start();
  const suffix = tool === 'nup' ? SUFFIX[params.booklet ? 'booklet' : 'nup'] : SUFFIX[params.action] || '-maquetado';

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    try {
      const out = getUniqueFilePath(path.join(outputDir, `${path.basename(file, path.extname(file))}${suffix}.pdf`));
      const { bytes } = await applyLayout(tool, file, params);
      fs.writeFileSync(out, bytes);
      results.push({ file, out, ok: true, sizeBefore: sizeOf(file), sizeAfter: sizeOf(out) });
      progress.tick({ currentFile: i + 1, currentFileName: path.basename(file), currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
    } catch (e) {
      results.push({ file, ok: false, error: String(e.message || e) });
      if (getIsCancelled()) break;
    }
  }

  progress.done();
  return results;
}

ipcMain.handle('pdf-nup', (event, { files, outputDir, ...params }) =>
  runBatch(event, 'pdf-nup', files, 'nup', params, outputDir));

ipcMain.handle('pdf-page-format', (event, { files, outputDir, ...params }) =>
  runBatch(event, 'pdf-page-format', files, 'format', params, outputDir));

// ── Vista previa ─────────────────────────────────────────────────────────────

// Arma solo la hoja o página pedida del resultado y la dibuja en PNG (lado mayor ≈ 900 px).
// Devuelve { ok, path, page, count, widthPt, heightPt }.
let previewCounter = 0;
ipcMain.handle('pdf-layout-preview', async (_, { tool, file, params = {}, page = 1 }) => {
  try {
    const dir = path.join(app.getPath('temp'), 'imgpdf_layout_preview');
    fs.mkdirSync(dir, { recursive: true });
    const id = `${Date.now()}_${previewCounter++}`;
    const { bytes, count } = await applyLayout(tool, file, params, Math.max(1, Number(page) || 1));
    const pdf = path.join(dir, `prev_${id}.pdf`);
    const png = path.join(dir, `prev_${id}.png`);
    fs.writeFileSync(pdf, bytes);

    const { PDFDocument } = require('pdf-lib');
    const one = (await PDFDocument.load(bytes)).getPage(0);
    const { width, height } = one.getCropBox();
    const shown = one.getRotation().angle % 180 ? { width: height, height: width } : { width, height };
    const dpi = Math.max(20, Math.min(150, Math.round(900 * 72 / Math.max(shown.width, shown.height))));

    await new Promise((resolve, reject) => execFile(gsPath(), [
      '-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=png16m', `-r${dpi}`, '-dUseCropBox',
      '-dTextAlphaBits=4', '-dGraphicsAlphaBits=4', `-sOutputFile=${png}`, pdf,
    ], { windowsHide: true }, (err, out, stderr) => (err ? reject(new Error(String(stderr || err.message))) : resolve())));
    fs.rm(pdf, { force: true }, () => {});

    return { ok: true, path: png, page: Math.min(Math.max(1, Number(page) || 1), count), count, widthPt: shown.width, heightPt: shown.height };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});
