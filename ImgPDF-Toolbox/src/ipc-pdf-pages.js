// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-pdf-pages.js
// Descripción: Páginas de un PDF como unidades: miniaturas de todas las páginas (Ghostscript,
//              con caché por archivo) y armado de un PDF nuevo con las páginas elegidas, en
//              el orden y con el giro indicados (pdf-lib copia las páginas sin reprocesar su
//              contenido, ver ADR-019). Lo usan «Organizar páginas» y el componente de
//              miniaturas de páginas (renderer/core/page-thumbs.js).
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app } = require('electron');
const { execFile } = require('child_process');
const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');
const { PDFDocument, degrees } = require('pdf-lib');
const { findGhostscript, getUniqueFilePath } = require('./process-runner');

// ── Miniaturas de páginas ────────────────────────────────────────────────────
// Se dibujan todas las páginas a baja resolución en una sola llamada a Ghostscript. La
// carpeta depende de la ruta, el tamaño y la fecha del archivo: si el PDF no cambia, se
// reutiliza. No se registra como proceso actual (como las vistas previas), así que nunca
// interfiere con la cancelación de una operación en curso.

const THUMB_DPI = 36;   // Una hoja A4 queda en unos 300 × 420 px

function thumbsDir(file) {
  const stat = fs.statSync(file);
  const key  = crypto.createHash('sha1').update(`${file}|${stat.size}|${stat.mtimeMs}`).digest('hex');
  return path.join(app.getPath('temp'), 'imgpdf_page_thumbs', key);
}

function renderThumbs(gs, file, dir) {
  return new Promise((resolve, reject) => {
    execFile(gs, [
      '-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=png16m', `-r${THUMB_DPI}`,
      '-dTextAlphaBits=4', '-dGraphicsAlphaBits=4',
      `-sOutputFile=${path.join(dir, 'p-%04d.png')}`, file,
    ], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, out, stderr) =>
      err ? reject(new Error(String(stderr || err.message))) : resolve(`${out}\n${stderr}`));
  });
}

ipcMain.handle('pdf-page-thumbnails', async (_, file) => {
  try {
    if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Archivo no encontrado' };
    const gs    = findGhostscript().replace(/^"|"$/g, '');
    const dir   = thumbsDir(file);
    const meta  = path.join(dir, 'meta.json');
    const list  = pages => Array.from({ length: pages }, (_, i) => path.join(dir, `p-${String(i + 1).padStart(4, '0')}.png`));

    if (fs.existsSync(meta)) {
      try {
        const { pages } = JSON.parse(fs.readFileSync(meta, 'utf8'));
        const thumbs = list(pages);
        if (thumbs.every(t => fs.existsSync(t))) return { ok: true, pages, thumbs };
      } catch (_) { /* caché dañada: se regenera */ }
    }

    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    // Con un PDF protegido Ghostscript termina sin error pero sin páginas: solo lo avisa en el texto
    const log = await renderThumbs(gs, file, dir);
    // Ghostscript escribe una imagen por página: su número es el total de páginas
    const pages = fs.readdirSync(dir).filter(f => /^p-\d{4,}\.png$/.test(f)).length;
    if (!pages) {
      const encrypted = /password/i.test(log);
      return { ok: false, error: encrypted ? 'PDF protegido: desbloquéalo primero' : 'No se pudieron dibujar las páginas' };
    }
    const thumbs = list(pages);
    fs.writeFileSync(meta, JSON.stringify({ pages }));
    return { ok: true, pages, thumbs };
  } catch (e) {
    const encrypted = /password|encrypt/i.test(String(e));
    return { ok: false, error: encrypted ? 'PDF protegido: desbloquéalo primero' : String(e.message || e) };
  }
});

// ── Armar un PDF con páginas elegidas ────────────────────────────────────────
// pages: [{ n, rotate }] en el orden final; n es el número de página original (1…total) y
// rotate, el giro que se suma al que ya tiene la página (0, 90, 180 o 270). Una misma
// página puede repetirse. Los marcadores y los formularios del original no se copian.

ipcMain.handle('organize-pdf', async (_, { file, pages, outputDir, suffix = 'organizado' }) => {
  try {
    if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Archivo no encontrado' };
    if (!outputDir || !fs.existsSync(outputDir)) return { ok: false, error: 'Carpeta de salida no válida' };
    if (!Array.isArray(pages) || !pages.length) return { ok: false, error: 'No hay páginas que guardar' };

    let src;
    try { src = await PDFDocument.load(fs.readFileSync(file)); }
    catch (e) {
      return { ok: false, error: /encrypt/i.test(String(e)) ? 'PDF protegido: desbloquéalo primero' : `No se pudo leer el PDF: ${e.message}` };
    }

    const total = src.getPageCount();
    const valid = pages.every(p => Number.isInteger(p?.n) && p.n >= 1 && p.n <= total && [0, 90, 180, 270].includes(p.rotate || 0));
    if (!valid) return { ok: false, error: 'La lista de páginas no es válida para este PDF' };

    const doc    = await PDFDocument.create();
    const copied = await doc.copyPages(src, pages.map(p => p.n - 1));
    copied.forEach((page, i) => {
      const extra = pages[i].rotate || 0;
      if (extra) page.setRotation(degrees((page.getRotation().angle + extra) % 360));
      doc.addPage(page);
    });
    const title = src.getTitle(), author = src.getAuthor();
    if (title)  doc.setTitle(title);
    if (author) doc.setAuthor(author);

    const safeSuffix = String(suffix).replace(/[^\w-]/g, '') || 'organizado';
    const out = getUniqueFilePath(path.join(outputDir, `${path.basename(file, path.extname(file))}-${safeSuffix}.pdf`));
    fs.writeFileSync(out, await doc.save());
    return { ok: true, out, pages: pages.length };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});
