// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-utilities.js
// Descripción: Handlers IPC de extracción y utilidades: extraer las imágenes incrustadas en
//              un PDF (sin reprocesar las JPEG), extraer su texto con el dispositivo txtwrite
//              de Ghostscript (como .txt, Markdown o HTML), comparar imágenes marcando las
//              diferencias y generar un juego de iconos, más la vista previa de las dos últimas.
//              Los argumentos de ImageMagick están en src/image-utilities.js, la lectura del PDF
//              en src/pdf-images.js y la estructura del texto en src/text-structure.js.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app } = require('electron');
const path = require('path');
const fs   = require('fs');
const { runSpawn, magickBin, findGhostscript, resetCancelled, getIsCancelled, getUniqueFilePath } = require('./process-runner');
const { countUnits, UNREADABLE_PDF, createProgress, runGsWithProgress } = require('./progress');
const { listPdfImages, imageContent } = require('./pdf-images');
const { textoEstructurado, repetidosDe } = require('./text-structure');
const {
  compareOptions, compareInputArgs, differenceMaskArgs, maskPercentArgs, highlightArgs, sideBySideArgs,
  iconOptions, masterArgs, resizeArgs, icoArgs, iconFiles, webManifest, headSnippet, iconPreviewParts,
} = require('./image-utilities');

// ── Utilidades ───────────────────────────────────────────────────────────────

const magick = async args => (await runSpawn(magickBin(), args, { maxStdout: 1024 * 1024 })).stdout;
const sizeOf = file => (fs.existsSync(file) ? fs.statSync(file).size : 0);
const baseOf = file => path.basename(file, path.extname(file));
const pad = (n, len) => String(n).padStart(len, '0');
const MIN_IMAGE_SIDE = 50;                       // lado mínimo de una imagen para no considerarla un adorno
const BOM = Buffer.from([0xEF, 0xBB, 0xBF]);     // marca UTF-8 para que el Bloc de notas reconozca los acentos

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
const removeDir = dir => fs.rm(dir, { recursive: true, force: true }, () => {});

// Carpeta de salida libre: «nombre», o «nombre-2», «nombre-3»… si ya existe.
function freeDir(parent, name) {
  for (let n = 1; ; n++) {
    const dir = path.join(parent, n === 1 ? name : `${name}-${n}`);
    if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); return dir; }
  }
}

// ── Imágenes de un PDF ───────────────────────────────────────────────────────

// Resumen de las imágenes de un PDF para el panel de revisión.
ipcMain.handle('pdf-images-scan', async (_, file) => {
  try {
    const { pages, images } = await listPdfImages(fs.readFileSync(file));
    const small = images.filter(i => Math.min(i.width, i.height) < MIN_IMAGE_SIDE).length;
    return {
      ok: true, pages, total: images.length, small,
      jpg: images.filter(i => i.type === 'jpg').length,
      other: images.filter(i => i.type === 'raw' || i.type === 'jp2').length,
      unsupported: images.filter(i => i.type === 'unsupported').length,
    };
  } catch (e) {
    return { ok: false, error: e.code === 'ENCRYPTED' ? UNREADABLE_PDF : String(e.message || e) };
  }
});

// Guarda una imagen como PNG con ImageMagick a partir de su contenido (archivo o píxeles) y su
// máscara de transparencia, si la tiene.
async function writePng(content, tmp, out) {
  let input;
  if (content.file) {
    input = path.join(tmp, `src.${content.file.ext}`);
    fs.writeFileSync(input, content.file.data);
    input = [`${input}[0]`];
  } else {
    const { format, width, height, data } = content.pixels;
    const raw = path.join(tmp, 'src.raw');
    fs.writeFileSync(raw, data);
    input = ['-size', `${width}x${height}`, '-depth', '8', `${format}:${raw}`];
  }
  let alpha = [];
  if (content.alpha) {
    const rawAlpha = path.join(tmp, 'alpha.raw');
    fs.writeFileSync(rawAlpha, content.alpha.data);
    alpha = ['-colorspace', 'sRGB', '-alpha', 'off',
      '(', '-size', `${content.alpha.width}x${content.alpha.height}`, '-depth', '8', `gray:${rawAlpha}`, ')',
      '-compose', 'CopyOpacity', '-composite'];
  }
  await magick([...input, ...alpha, '-colorspace', 'sRGB', out]);
}

ipcMain.handle('extract-pdf-images', async (event, { files, mode = 'original', skipSmall = true, outputDir }) => {
  resetCancelled();
  const results = [];
  const scans = [];
  for (const file of files) {
    try { scans.push(await listPdfImages(fs.readFileSync(file))); }
    catch (e) { scans.push({ error: e.code === 'ENCRYPTED' ? UNREADABLE_PDF : String(e.message || e) }); }
  }
  const keep = img => !skipSmall || Math.min(img.width, img.height) >= MIN_IMAGE_SIDE;
  const total = scans.reduce((n, s) => n + (s.images ? s.images.filter(keep).length : 0), 0);
  const progress = createProgress(event, 'extract-images', { totalFiles: files.length, totalPages: Math.max(1, total), unit: 'imágenes' });
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi], scan = scans[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (scan.error) { results.push({ file, ok: false, error: scan.error }); continue; }

    const images = scan.images.filter(keep);
    const skippedSmall = scan.images.length - images.length;
    if (!images.length) {
      results.push({ file, ok: false, error: scan.images.length
        ? `Solo tiene imágenes muy pequeñas (menos de ${MIN_IMAGE_SIDE} px); desactiva «Omitir imágenes pequeñas» para extraerlas.`
        : 'No tiene imágenes incrustadas: su contenido es texto o dibujo vectorial. Para guardar las páginas como imagen usa «PDF → IMG».' });
      continue;
    }

    const dir = freeDir(outputDir, `${baseOf(file)}-imagenes`);
    const tmp = tempDir('pdfimg');
    let saved = 0;
    const formats = {};
    const unsupported = [];
    try {
      for (let ii = 0; ii < images.length; ii++) {
        if (getIsCancelled()) break;
        const img = images[ii];
        const name = `pagina${pad(img.page, 3)}-${pad(img.index, 2)}`;
        const content = imageContent(scan.doc, img);
        if (content.unsupported) {
          unsupported.push(`página ${img.page}: ${content.unsupported}`);
        } else if (content.file && content.file.ext === 'jpg' && !content.alpha && mode === 'original') {
          fs.writeFileSync(path.join(dir, `${name}.jpg`), content.file.data);
          formats.jpg = (formats.jpg || 0) + 1; saved++;
        } else {
          try {
            await writePng(content, tmp, path.join(dir, `${name}.png`));
            formats.png = (formats.png || 0) + 1; saved++;
          } catch (e) {
            if (getIsCancelled()) break;
            unsupported.push(`página ${img.page}: no se pudo convertir`);
          }
        }
        progress.tick({ currentFile: fi + 1, currentFileName: path.basename(file), currentPage: ii + 1, currentFilePages: images.length, currentOut: `${name}…` });
      }
    } finally {
      removeDir(tmp);
    }

    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!saved) {
      removeDir(dir);
      results.push({ file, ok: false, error: `Sus imágenes usan formatos que no se pueden extraer (${unsupported.slice(0, 3).join('; ')}).` });
      continue;
    }
    results.push({ file, ok: true, out: dir, count: saved, formats, skippedSmall, unsupported });
  }

  progress.done();
  return results;
});

// ── Texto de un PDF ──────────────────────────────────────────────────────────

// format: 'txt' (texto tal cual, con BOM para el Bloc de notas), 'md' (Markdown) o 'html'. En
// Markdown y HTML se reconstruyen títulos, párrafos e incisos y se quitan encabezados y pies
// repetidos (src/text-structure.js).
ipcMain.handle('extract-pdf-text', async (event, { files, mode = 'single', pageHeaders = true, format = 'txt', outputDir }) => {
  resetCancelled();
  const ext = ['md', 'html'].includes(format) ? format : 'txt';
  const gs = findGhostscript();
  const results  = [];
  const units    = await countUnits(gs, files);
  const progress = createProgress(event, 'extract-text', { totalFiles: files.length, totalPages: units.reduce((n, u) => n + u.pages, 0) });
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    const tmp = tempDir('pdftext');
    try {
      // Un archivo por página (UTF-8): así se pueden separar o rotular las páginas
      await runGsWithProgress(gs, [
        '-dBATCH', '-dNOPAUSE', '-dSAFER', '-sDEVICE=txtwrite', '-dTextFormat=3',
        `-sOutputFile=${path.join(tmp, 'p%04d.txt')}`, file,
      ], {
        onPage: page => progress.tick({
          currentFile: fi + 1, currentFileName: path.basename(file),
          currentPage: page, currentFilePages: units[fi].pages, currentOut: `${baseOf(file)}.${ext}`,
        }),
      });
      const pages = fs.readdirSync(tmp).filter(f => /^p\d{4}\.txt$/.test(f)).sort()
        .map(f => fs.readFileSync(path.join(tmp, f), 'utf8').replace(/\f/g, '').replace(/\s+$/, ''));
      const chars = pages.reduce((n, t) => n + t.replace(/\s/g, '').length, 0);

      let out;
      const titulo = baseOf(file);
      if (ext !== 'txt') {
        // Markdown o HTML: UTF-8 sin BOM (los editores y los navegadores lo leen sin problema)
        if (mode === 'pages') {
          out = freeDir(outputDir, `${titulo}-texto`);
          const repetidos = repetidosDe(pages);
          pages.forEach((text, i) => fs.writeFileSync(path.join(out, `pagina-${pad(i + 1, 3)}.${ext}`),
            textoEstructurado([text], ext, `${titulo} · página ${i + 1}`, { repetidos }), 'utf8'));
        } else {
          out = getUniqueFilePath(path.join(outputDir, `${titulo}.${ext}`));
          fs.writeFileSync(out, textoEstructurado(pages, ext, titulo, { marcarPaginas: pageHeaders }), 'utf8');
        }
      } else if (mode === 'pages') {
        out = freeDir(outputDir, `${baseOf(file)}-texto`);
        pages.forEach((text, i) => fs.writeFileSync(path.join(out, `pagina-${pad(i + 1, 3)}.txt`), Buffer.concat([BOM, Buffer.from(`${text}\n`, 'utf8')])));
      } else {
        const body = pages.map((text, i) => (pageHeaders ? `===== Página ${i + 1} =====\n\n${text}` : text)).join('\n\n');
        out = getUniqueFilePath(path.join(outputDir, `${baseOf(file)}.txt`));
        fs.writeFileSync(out, Buffer.concat([BOM, Buffer.from(`${body}\n`, 'utf8')]));
      }
      results.push({ file, ok: true, out, pages: pages.length, chars, empty: chars < pages.length * 5, sizeAfter: mode === 'pages' ? 0 : sizeOf(out) });
    } catch (e) {
      results.push({ file, ok: false, error: String(e.message || e) });
      if (getIsCancelled()) break;
    } finally {
      removeDir(tmp);
    }
  }

  progress.done();
  return results;
});

// ── Comparar imágenes ────────────────────────────────────────────────────────

// Compara la imagen b con la referencia ya preparada (refPrepared, de tamaño size). Escribe en
// out las diferencias resaltadas (o las tres imágenes juntas) y devuelve el % de píxeles distintos.
async function compareWith(refPrepared, size, b, o, tmp, out, maxSide = 0) {
  const prepared = path.join(tmp, 'b.png'), mask = path.join(tmp, 'mask.png'), marked = path.join(tmp, 'marked.png');
  await magick(compareInputArgs(b, prepared, { size, maxSide }));
  await magick(differenceMaskArgs(refPrepared, prepared, o, mask));
  const percent = parseFloat(await magick(maskPercentArgs(mask))) || 0;
  await magick(highlightArgs(refPrepared, mask, o.output === 'side' ? marked : out));
  if (o.output === 'side') await magick(sideBySideArgs(refPrepared, prepared, marked, out));
  return percent;
}

ipcMain.handle('compare-images', async (event, { files, outputDir, ...opts }) => {
  resetCancelled();
  const o = compareOptions(opts);
  if (files.length < 2) return [{ file: files[0], ok: false, error: 'Agrega al menos dos imágenes.' }];
  const [reference, ...others] = files;
  const results = [];
  const progress = createProgress(event, 'compare-images', { totalFiles: others.length, totalPages: others.length, unit: 'comparaciones' });
  progress.start();
  const tmp = tempDir('compare');
  try {
    const ref = path.join(tmp, 'a.png');
    await magick(compareInputArgs(reference, ref));
    const size = await imageSize(ref);
    for (let i = 0; i < others.length; i++) {
      const file = others[i];
      if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
      const out = getUniqueFilePath(path.join(outputDir, `${baseOf(reference)}-vs-${baseOf(file)}-diferencias.png`));
      try {
        const original = await imageSize(file);
        const percent = await compareWith(ref, size, file, o, tmp, out);
        const { width, height } = await imageSize(out);
        results.push({ file, ok: true, out, percent, resized: original.width !== size.width || original.height !== size.height, width, height, sizeAfter: sizeOf(out) });
      } catch (e) {
        fs.rm(out, { force: true }, () => {});
        results.push({ file, ok: false, error: String(e.message || e) });
        if (getIsCancelled()) break;
      }
      progress.tick({ currentFile: i + 1, currentFileName: path.basename(file), currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
    }
  } catch (e) {
    results.push({ file: reference, ok: false, error: String(e.message || e) });
  } finally {
    removeDir(tmp);
  }
  progress.done();
  return results;
});

// ── Juego de iconos ──────────────────────────────────────────────────────────

ipcMain.handle('make-icons', async (event, { files, outputDir, ...opts }) => {
  resetCancelled();
  const o = iconOptions(opts);
  const list = iconFiles(o.sets);
  const results = [];
  const progress = createProgress(event, 'icon-set', { totalFiles: files.length, totalPages: files.length * list.length, unit: 'iconos' });
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    const tmp = tempDir('icons');
    let dir = null;
    try {
      const master = path.join(tmp, 'master.png');
      await magick(masterArgs(file, master, o));
      dir = freeDir(outputDir, `${baseOf(file)}-iconos`);
      for (let k = 0; k < list.length; k++) {
        if (getIsCancelled()) break;
        const item = list[k], out = path.join(dir, item.name);
        await magick(item.kind === 'ico' ? icoArgs(master, item.sizes, out) : resizeArgs(master, item.size, out, { opaque: item.opaque }));
        progress.tick({ currentFile: fi + 1, currentFileName: path.basename(file), currentPage: k + 1, currentFilePages: list.length, currentOut: item.name });
      }
      if (getIsCancelled()) { removeDir(dir); results.push({ file, ok: false, error: 'Cancelado' }); break; }
      let count = list.length;
      if (o.sets.includes('web')) {
        const isSvg = /\.svg$/i.test(file);
        if (isSvg) { fs.copyFileSync(file, path.join(dir, 'icon.svg')); count++; }
        fs.writeFileSync(path.join(dir, 'site.webmanifest'), webManifest(baseOf(file)));
        fs.writeFileSync(path.join(dir, 'etiquetas-head.html'), headSnippet(isSvg));
        count += 2;
      }
      results.push({ file, ok: true, out: dir, count, sets: o.sets });
    } catch (e) {
      if (dir) removeDir(dir);
      results.push({ file, ok: false, error: String(e.message || e) });
      if (getIsCancelled()) break;
    } finally {
      removeDir(tmp);
    }
  }

  progress.done();
  return results;
});

// ── Vista previa ─────────────────────────────────────────────────────────────
// Comparar: las diferencias de la primera imagen con la segunda, reducidas a 900 px.
// Iconos: el icono grande, en círculo y a 48, 32 y 16 px. Devuelve { ok, path, width, height, info }.

let previewCounter = 0;
ipcMain.handle('utility-preview', async (_, { tool, files = [], params = {} }) => {
  const tmp = tempDir('utilprev');
  try {
    const dir = path.join(app.getPath('temp'), 'imgpdf_utility_preview');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `${tool}_${Date.now()}_${previewCounter++}.png`);
    let info = {};

    if (tool === 'compare') {
      if (files.length < 2) throw new Error('Agrega al menos dos imágenes.');
      const o = compareOptions(params);
      const ref = path.join(tmp, 'a.png');
      await magick(compareInputArgs(files[0], ref, { maxSide: 900 }));
      const size = await imageSize(ref);
      const [a, b] = await Promise.all([imageSize(files[0]), imageSize(files[1])]);
      info = { percent: await compareWith(ref, size, files[1], o, tmp, out), resized: a.width !== b.width || a.height !== b.height };
    } else if (tool === 'icons') {
      if (!files.length) throw new Error('Sin imágenes.');
      const o = iconOptions(params);
      const master = path.join(tmp, 'master.png');
      await magick(masterArgs(files[0], master, o, 512));
      const parts = iconPreviewParts(master, tmp);
      for (const step of parts.steps) await magick(step);
      await magick(parts.strip(out));
      info = { files: iconFiles(o.sets).length + (o.sets.includes('web') ? 2 : 0) };
    } else {
      throw new Error('Vista previa desconocida.');
    }

    const { width, height } = await imageSize(out);
    return { ok: true, path: out, width, height, bytes: sizeOf(out), info };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally {
    removeDir(tmp);
  }
});
