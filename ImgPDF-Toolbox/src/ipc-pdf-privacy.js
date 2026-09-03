// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-pdf-privacy.js
// Descripción: Handlers IPC de privacidad en PDF: consulta de metadatos y contenido
//              interactivo, edición o borrado de metadatos con pdf-lib (sin reprocesar las
//              páginas) y aplanado de formularios y anotaciones con Ghostscript, que pasa su
//              apariencia al contenido de la página para que ya no se puedan editar.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain } = require('electron');
const path = require('path');
const fs   = require('fs');
const { resetCancelled, getIsCancelled, findGhostscript, getUniqueFilePath } = require('./process-runner');
const { countUnits, UNREADABLE_PDF, createProgress, runGsWithProgress } = require('./progress');
const { readPdfDetails, applyPdfMetadata } = require('./pdf-metadata');

const sizeOf = file => (fs.existsSync(file) ? fs.statSync(file).size : 0);

// ── Consulta ─────────────────────────────────────────────────────────────────

// Metadatos, XMP, conformidad PDF/A, campos de formulario y anotaciones de un PDF.
ipcMain.handle('pdf-details', async (_, file) => {
  try {
    return { ok: true, ...(await readPdfDetails(fs.readFileSync(file))) };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

// ── Metadatos ────────────────────────────────────────────────────────────────

const METADATA_SUFFIX = { clear: '-sin-metadatos', edit: '-metadatos' };

// mode 'clear' quita todas las propiedades; 'edit' aplica changes (ver src/pdf-metadata.js).
ipcMain.handle('pdf-metadata', async (event, { files, mode, changes = {}, outputDir }) => {
  resetCancelled();
  if (!METADATA_SUFFIX[mode]) return files.map(file => ({ file, ok: false, error: 'Modo no válido.' }));
  const results  = [];
  const progress = createProgress(event, 'pdf-metadata', { totalFiles: files.length, totalPages: files.length, unit: 'archivos' });
  progress.start();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    try {
      const out = getUniqueFilePath(path.join(outputDir, `${path.basename(file, path.extname(file))}${METADATA_SUFFIX[mode]}.pdf`));
      fs.writeFileSync(out, await applyPdfMetadata(fs.readFileSync(file), { mode, changes }));
      results.push({ file, out, ok: true, sizeBefore: sizeOf(file), sizeAfter: sizeOf(out) });
      progress.tick({ currentFile: i + 1, currentFileName: path.basename(file), currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
    } catch (e) {
      results.push({ file, ok: false, error: String(e.message || e) });
    }
  }

  progress.done();
  return results;
});

// ── Aplanar ──────────────────────────────────────────────────────────────────

// Ghostscript ya dibuja los campos de formulario en la página al escribir el PDF y conserva el
// resto de anotaciones. Con «all», solo se conservan los enlaces: el resto (notas, resaltados,
// sellos, firmas dibujadas…) pasa también al contenido. Printed=false toma la apariencia que se
// ve en pantalla, para no perder anotaciones marcadas como «no imprimir».
const FLATTEN = {
  forms: { suffix: '-aplanado',  args: [] },
  all:   { suffix: '-aplanado',  args: ['-c', '/PreserveAnnotTypes [/Link] def', '-f'] },
};

ipcMain.handle('flatten-pdf', async (event, { files, what = 'all', outputDir }) => {
  resetCancelled();
  const mode = FLATTEN[what];
  if (!mode) return files.map(file => ({ file, ok: false, error: 'Opción no válida.' }));
  const gs = findGhostscript();
  const results  = [];
  const units    = await countUnits(gs, files);
  const progress = createProgress(event, 'flatten', { totalFiles: files.length, totalPages: units.reduce((n, u) => n + u.pages, 0) });
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    const out = getUniqueFilePath(path.join(outputDir, `${path.basename(file, path.extname(file))}${mode.suffix}.pdf`));
    try {
      await runGsWithProgress(gs, [
        '-dBATCH', '-dNOPAUSE', '-dSAFER', '-sDEVICE=pdfwrite', '-dPrinted=false',
        `-sOutputFile=${out}`, ...mode.args, file,
      ], {
        onPage: page => progress.tick({
          currentFile: fi + 1, currentFileName: path.basename(file),
          currentPage: page, currentFilePages: units[fi].pages, currentOut: path.basename(out),
        }),
      });
      results.push({ file, out, ok: true, sizeBefore: sizeOf(file), sizeAfter: sizeOf(out) });
    } catch (e) {
      results.push({ file, ok: false, error: String(e.message || e) });
      if (getIsCancelled()) break;
    }
  }

  progress.done();
  return results;
});
