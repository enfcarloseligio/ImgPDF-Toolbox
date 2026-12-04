// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-compose.js
// Descripción: Handlers IPC de composición de imágenes: collage y hoja de contactos (varias
//              imágenes en una), división en mosaicos (una imagen en varias piezas) y GIF o
//              WebP animado (una lista ordenada de imágenes), con su vista previa. Usan
//              ImageMagick con argumentos en lista; los argumentos están en src/image-compose.js.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app } = require('electron');
const path = require('path');
const fs   = require('fs');
const { runSpawn, magickBin, resetCancelled, getIsCancelled, getUniqueFilePath } = require('./process-runner');
const { createProgress } = require('./progress');
const {
  collageOptions, collageColumns, cellArgs, montageArgs,
  tileOptions, tileArgs, tilePreviewArgs,
  animationOptions, animationCanvas, animationArgs,
} = require('./image-compose');

// ── Utilidades ───────────────────────────────────────────────────────────────

const magick = async args => (await runSpawn(magickBin(), args, { maxStdout: 1024 * 1024 })).stdout;
const sizeOf = file => (fs.existsSync(file) ? fs.statSync(file).size : 0);
const extOf  = file => path.extname(file).toLowerCase().replace(/^\./, '').replace('jpeg', 'jpg').replace(/^tif$/, 'tiff');
const baseOf = file => path.basename(file, path.extname(file));

// Formato de las piezas de un mosaico: el de la imagen, salvo los que ImageMagick no escribe
// (HEIC) o que no son mapas de bits (SVG).
const pieceFormat = file => ({ heic: 'jpg', heif: 'jpg', svg: 'png' }[extOf(file)] || extOf(file));

// Tamaño ya orientado del primer fotograma: { width, height }.
async function imageSize(file) {
  const [width, height] = (await magick([`${file}[0]`, '-auto-orient', '-format', '%w %h', 'info:'])).trim().split(/\s+/).map(Number);
  return { width, height };
}

// Carpeta temporal propia de una operación (se borra al terminar).
function tempDir(prefix) {
  const dir = path.join(app.getPath('temp'), `imgpdf_${prefix}_${process.pid}_${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// ── Collage ──────────────────────────────────────────────────────────────────

// Prepara las celdas (una por imagen) y las acomoda con montage. onCell(i) informa del avance;
// cancelable es false en la vista previa, que no responde al botón Cancelar del lote.
async function buildCollage(files, opts, out, onCell = () => {}, cancelable = true) {
  const o = collageOptions(opts);
  const dir = tempDir('collage');
  try {
    const inputs = [];
    for (let i = 0; i < files.length; i++) {
      if (cancelable && getIsCancelled()) throw new Error('Cancelado');
      const cell = path.join(dir, `c${String(i).padStart(4, '0')}.png`);
      await magick(cellArgs(files[i], o.cell, o.fit, cell));
      inputs.push({ path: cell, label: path.basename(files[i]) });
      onCell(i);
    }
    // JPG no admite transparencia: el fondo transparente se vuelve blanco
    const background = o.background === 'none' && /\.jpe?g$/i.test(out) ? '#FFFFFF' : o.background;
    await magick(montageArgs(inputs, { ...opts, background }, out));
  } finally {
    fs.rm(dir, { recursive: true, force: true }, () => {});
  }
}

ipcMain.handle('make-collage', async (event, { files, outputDir, format = 'png', ...opts }) => {
  resetCancelled();
  const progress = createProgress(event, 'collage', { totalFiles: 1, totalPages: files.length, unit: 'imágenes' });
  progress.start();
  const ext = format === 'jpg' ? 'jpg' : 'png';
  const out = getUniqueFilePath(path.join(outputDir, `${baseOf(files[0])}-collage.${ext}`));
  try {
    await buildCollage(files, opts, out, i => progress.tick({
      currentFile: 1, currentFileName: path.basename(files[i]), currentPage: i + 1, currentFilePages: files.length, currentOut: path.basename(out),
    }));
    const { width, height } = await imageSize(out);
    progress.done();
    return [{ file: files[0], ok: true, out, width, height, sizeAfter: sizeOf(out) }];
  } catch (e) {
    progress.done();
    fs.rm(out, { force: true }, () => {});
    return [{ file: files[0], ok: false, error: String(e.message || e) }];
  }
});

// ── Mosaicos ─────────────────────────────────────────────────────────────────

// Nombre base libre para las piezas: «foto-pieza-01.jpg», o «foto-2-pieza-01.jpg» si ya existe.
function freeTileBase(outputDir, file, ext) {
  for (let n = 1; ; n++) {
    const base = n === 1 ? baseOf(file) : `${baseOf(file)}-${n}`;
    if (!fs.existsSync(path.join(outputDir, `${base}-pieza-01.${ext}`))) return base;
  }
}

ipcMain.handle('make-tiles', async (event, { files, outputDir, ...opts }) => {
  resetCancelled();
  const { cols, rows } = tileOptions(opts);
  const results  = [];
  const progress = createProgress(event, 'tiles', { totalFiles: files.length, totalPages: files.length, unit: 'imágenes' });
  progress.start();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    try {
      const ext = pieceFormat(file);
      const base = freeTileBase(outputDir, file, ext);
      await magick(tileArgs(file, path.join(outputDir, `${base}-pieza-%02d.${ext}`), { cols, rows }));
      const first = path.join(outputDir, `${base}-pieza-01.${ext}`);
      const { width, height } = await imageSize(first);
      results.push({ file, ok: true, out: first, pieces: cols * rows, width, height, sizeBefore: sizeOf(file), sizeAfter: sizeOf(first) });
      progress.tick({ currentFile: i + 1, currentFileName: path.basename(file), currentPage: 1, currentFilePages: 1, currentOut: `${base}-pieza-…` });
    } catch (e) {
      results.push({ file, ok: false, error: String(e.message || e) });
      if (getIsCancelled()) break;
    }
  }

  progress.done();
  return results;
});

// ── Animación ────────────────────────────────────────────────────────────────

async function buildAnimation(files, opts, out, maxSide = 0) {
  const o = animationOptions(opts);
  const size = maxSide ? Math.min(o.size || maxSide, maxSide) : o.size;
  const canvas = animationCanvas(await imageSize(files[0]), size);
  await magick(animationArgs(files, { ...opts, size }, canvas, out));
  return canvas;
}

ipcMain.handle('make-animation', async (event, { files, outputDir, ...opts }) => {
  resetCancelled();
  const o = animationOptions(opts);
  const progress = createProgress(event, 'animation', { totalFiles: 1, totalPages: 1, unit: 'animaciones' });
  progress.start();
  const out = getUniqueFilePath(path.join(outputDir, `${baseOf(files[0])}-animado.${o.format}`));
  try {
    const { width, height } = await buildAnimation(files, opts, out);
    progress.tick({ currentFile: 1, currentFileName: path.basename(files[0]), currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
    progress.done();
    return [{ file: files[0], ok: true, out, width, height, frames: files.length, sizeAfter: sizeOf(out) }];
  } catch (e) {
    progress.done();
    fs.rm(out, { force: true }, () => {});
    return [{ file: files[0], ok: false, error: String(e.message || e) }];
  }
});

// ── Vista previa ─────────────────────────────────────────────────────────────
// Genera una versión reducida del resultado: el collage con celdas más pequeñas, la primera
// imagen con las líneas de corte o la animación a 360 px como máximo.
// Devuelve { ok, path, width, height, bytes, info }.

let previewCounter = 0;
ipcMain.handle('compose-preview', async (_, { tool, files = [], params = {} }) => {
  try {
    if (!files.length) throw new Error('Sin imágenes.');
    const dir = path.join(app.getPath('temp'), 'imgpdf_compose_preview');
    fs.mkdirSync(dir, { recursive: true });
    const id = `${Date.now()}_${previewCounter++}`;
    let out, info = {};

    if (tool === 'collage') {
      const o = collageOptions(params);
      const cols = collageColumns(files.length, o.cols);
      const scale = Math.min(1, 900 / (cols * (o.cell + 2 * o.gap)));
      const small = { ...params, cell: Math.max(40, Math.round(o.cell * scale)), gap: Math.round(o.gap * scale) };
      out = path.join(dir, `collage_${id}.png`);
      await buildCollage(files, small, out, () => {}, false);
      // Tamaño del resultado real: cols × filas celdas con su separación
      const rows = Math.ceil(files.length / cols);
      info = { realWidth: cols * (o.cell + 2 * o.gap), realHeight: rows * (o.cell + 2 * o.gap), cols, rows };
    } else if (tool === 'tiles') {
      const size = await imageSize(files[0]);
      const { cols, rows } = tileOptions(params);
      out = path.join(dir, `tiles_${id}.png`);
      await magick(tilePreviewArgs(files[0], size, params, out));
      info = { pieces: cols * rows, pieceWidth: Math.floor(size.width / cols), pieceHeight: Math.floor(size.height / rows) };
    } else if (tool === 'animation') {
      const o = animationOptions(params);
      out = path.join(dir, `anim_${id}.${o.format}`);
      const real = animationCanvas(await imageSize(files[0]), o.size);
      await buildAnimation(files, params, out, 360);
      info = { frames: files.length, realWidth: real.width, realHeight: real.height, seconds: (files.length * o.delay) / 100 };
    } else {
      throw new Error('Vista previa desconocida.');
    }

    const { width, height } = await imageSize(out);
    return { ok: true, path: out, width, height, bytes: sizeOf(out), info };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});
