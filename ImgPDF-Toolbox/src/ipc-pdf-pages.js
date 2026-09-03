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

// pages: [{ source, n, rotate }] (source = índice en sources; 0, el PDF principal) o
// [{ blank: true, rotate }]. Una página en blanco toma el tamaño de la página anterior del
// resultado (o de la siguiente, si es la primera); sin páginas vecinas, A4.
const A4 = [595.28, 841.89];

ipcMain.handle('organize-pdf', async (_, { file, sources = [file], pages, outputDir, suffix = 'organizado' }) => {
  try {
    const files = Array.isArray(sources) && sources[0] === file ? sources : [file];
    if (files.some(f => typeof f !== 'string' || !fs.existsSync(f))) return { ok: false, error: 'Archivo no encontrado' };
    if (!outputDir || !fs.existsSync(outputDir)) return { ok: false, error: 'Carpeta de salida no válida' };
    if (!Array.isArray(pages) || !pages.length) return { ok: false, error: 'No hay páginas que guardar' };

    const docs = [];
    for (const f of files) {
      try { docs.push(await PDFDocument.load(fs.readFileSync(f))); }
      catch (e) {
        const name = path.basename(f);
        return { ok: false, error: /encrypt/i.test(String(e)) ? `«${name}» está protegido: desbloquéalo primero` : `No se pudo leer «${name}»: ${e.message}` };
      }
    }
    const src = docs[0];

    const validRotate = p => [0, 90, 180, 270].includes(p?.rotate || 0);
    const valid = pages.every(p => validRotate(p) && (p.blank === true
      || (Number.isInteger(p?.source ?? 0) && docs[p.source ?? 0] && Number.isInteger(p?.n) && p.n >= 1 && p.n <= docs[p.source ?? 0].getPageCount())));
    if (!valid) return { ok: false, error: 'La lista de páginas no es válida para este PDF' };

    // Copia las páginas de cada archivo de una vez (pdf-lib comparte así los recursos repetidos)
    const doc = await PDFDocument.create();
    const copiedBySource = new Map();
    for (let s = 0; s < docs.length; s++) {
      const wanted = pages.filter(p => !p.blank && (p.source ?? 0) === s);
      if (!wanted.length) continue;
      const copied = await doc.copyPages(docs[s], wanted.map(p => p.n - 1));
      copiedBySource.set(s, copied);
    }
    const cursor = new Map();
    const placed = pages.map(p => {
      if (p.blank) return null;
      const s = p.source ?? 0, k = cursor.get(s) || 0;
      cursor.set(s, k + 1);
      return copiedBySource.get(s)[k];
    });
    const neighborSize = i => {
      for (let j = i - 1; j >= 0; j--) if (placed[j]) return placed[j].getSize();
      for (let j = i + 1; j < placed.length; j++) if (placed[j]) return placed[j].getSize();
      return { width: A4[0], height: A4[1] };
    };
    pages.forEach((p, i) => {
      let page = placed[i];
      if (!page) {
        const { width, height } = neighborSize(i);
        page = doc.addPage([width, height]);
      } else {
        doc.addPage(page);
      }
      const extra = p.rotate || 0;
      if (extra) page.setRotation(degrees((page.getRotation().angle + extra) % 360));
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
