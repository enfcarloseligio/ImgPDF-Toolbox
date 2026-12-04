// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-annotations.js
// Descripción: Handlers IPC de anotaciones sobre documentos: marca de agua de texto,
//              foliado/numeración y marca de agua de imagen.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app } = require('electron');
const path = require('path');
const fs   = require('fs');
const {
  run,
  resetCancelled,
  getIsCancelled,
  findGhostscript,
  getUniqueFilePath,
} = require('./process-runner');
const { countUnits, UNREADABLE_PDF, createProgress } = require('./progress');
const { resolveFont } = require('./font-resolver');

// ── Helpers compartidos ──────────────────────────────────────────────────────

function positionToGravity(position) {
  const map = {
    top_left:      'NorthWest',
    top_center:    'North',
    top_right:     'NorthEast',
    mid_left:      'West',
    center:        'Center',
    mid_right:     'East',
    bottom_left:   'SouthWest',
    bottom_center: 'South',
    bottom_right:  'SouthEast',
  };
  return map[position] || 'SouthEast';
}

function buildFolioText({ mode, prefix, suffix, separator, digits, startNum,
  pageNum, totalPages, dateFormat, customDate, useToday }) {

  const pad = n => String(n).padStart(digits, '0');

  const getDate = () => {
    if (useToday) return new Date();
    if (customDate) return new Date(customDate + 'T12:00:00');
    return new Date();
  };

  const formatDate = (d) => {
    const meses = ['enero','febrero','marzo','abril','mayo','junio',
                   'julio','agosto','septiembre','octubre','noviembre','diciembre'];
    const mc    = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    const dd    = String(d.getDate()).padStart(2,'0');
    const mm    = String(d.getMonth()+1).padStart(2,'0');
    const yy    = d.getFullYear();
    switch (dateFormat) {
      case 'DD/MM/AAAA':    return `${dd}/${mm}/${yy}`;
      case 'AAAA-MM-DD':    return `${yy}-${mm}-${dd}`;
      case 'D de Mes AAAA': return `${d.getDate()} de ${meses[d.getMonth()]} de ${yy}`;
      case 'Mes D AAAA':    return `${meses[d.getMonth()]} ${d.getDate()}, ${yy}`;
      case 'DD-MMM-AAAA':   return `${dd}-${mc[d.getMonth()]}-${yy}`;
      default:              return `${dd}/${mm}/${yy}`;
    }
  };

  const n = startNum + pageNum - 1;
  switch (mode) {
    case 'pagina':        return `${prefix || 'Página'} ${pageNum}`;
    case 'pagina-total':  return `${prefix || 'Página'} ${pageNum} ${suffix || 'de'} ${totalPages}`;
    case 'folio':         return `${prefix || 'FOLIO:'} ${pad(n)}`;
    case 'folio-prefijo': return `${prefix}${separator}${pad(n)}${suffix}`;
    case 'folio-abierto': return (prefix || 'EXP-{n}-2026').replace('{n}', pad(n));
    case 'recibido':      return `${prefix || 'RECIBIDO:'} ${formatDate(getDate())}`;
    default:              return `${pageNum}`;
  }
}

// ── Anotaciones sobre una imagen ya rasterizada ──────────────────────────────
// Cada función dibuja una anotación sobre una imagen. exec(cmd) ejecuta un comando de
// ImageMagick (cadena): el procesamiento real pasa su ejecutor cancelable y la vista previa
// el suyo, de modo que ambos producen exactamente el mismo resultado.

// Marca de agua de texto: una palabra (con posición) o un mosaico repetido. Devuelve la fuente usada.
async function applyTextWatermark(exec, tempDir, inputImg, outputTarget, width, height, p) {
  const gravityMap = {
    center:       'Center',
    top_left:     'NorthWest',
    top_right:    'NorthEast',
    bottom_left:  'SouthWest',
    bottom_right: 'SouthEast',
  };
  const gravity   = gravityMap[p.position] || 'Center';
  const alphaVal  = Math.round((p.opacity / 100) * 255);
  const hexAlpha  = alphaVal.toString(16).padStart(2, '0');
  const fillColor = `${p.color}${hexAlpha}`;
  const safeText  = p.text.replace(/"/g, '\\"');

  const scriptFile = path.join(tempDir, `script_${Math.random().toString(36).slice(2)}.mgk`);
  const lines = [];

  lines.push(`-read`);
  lines.push(`"${inputImg.replace(/\\/g, '/')}"`);

  // El archivo de fuente es un único peso: se usa la variante de su familia que corresponde al peso pedido
  const font = resolveFont({ fontPath: p.fontPath, weight: p.fontWeight });
  if (font.path) {
    lines.push(`-font`);
    lines.push(`"${font.path.replace(/\\/g, '/').replace(/"/g, '\\"')}"`);
  }
  lines.push(`-pointsize`);
  lines.push(`${p.fontSize}`);
  lines.push(`-fill`);
  lines.push(`"${fillColor}"`);

  if (p.repeatMode === 'single') {
    lines.push(`-gravity`);
    lines.push(`${gravity}`);
    lines.push(`-annotate`);
    lines.push(`${p.angle}x${p.angle}+0+0`);
    lines.push(`"${safeText}"`);
  } else {
    lines.push(`-gravity`);
    lines.push(`NorthWest`);
    const gapH = Math.max(80, parseInt(p.repeatGapH) || 200);
    const gapV = Math.max(50, parseInt(p.repeatGapV) || 150);
    const cols = Math.ceil(width / gapH) + 2;
    const rows = Math.ceil(height / gapV) + 2;

    for (let r = -2; r < rows; r++) {
      for (let c = -2; c < cols; c++) {
        const x = Math.round(c * gapH);
        const y = Math.round(r * gapV);
        const signX = x >= 0 ? `+${x}` : `${x}`;
        const signY = y >= 0 ? `+${y}` : `${y}`;
        lines.push(`-annotate`);
        lines.push(`${p.angle}x${p.angle}${signX}${signY}`);
        lines.push(`"${safeText}"`);
      }
    }
  }

  lines.push(`-write`);
  lines.push(`"${outputTarget.replace(/\\/g, '/')}"`);

  fs.writeFileSync(scriptFile, lines.join('\n'), 'utf8');
  await exec(`magick -script "${scriptFile.replace(/\\/g, '/')}"`);
  try { fs.unlinkSync(scriptFile); } catch (_) {}
  return font;
}

// Folio o sello: el texto ya generado (textFile) se estampa con la tipografía, el color y la
// posición elegidos. Devuelve la fuente usada.
async function annotateFolioImage(exec, tempImg, outTarget, textFile, p) {
  const gravity  = positionToGravity(p.position);
  // El archivo de fuente es un único peso y estilo: se usa la variante de su familia que
  // corresponde al peso y a la cursiva pedidos
  const font     = resolveFont({ fontPath: p.fontPath, weight: p.fontWeight, italic: p.italic });
  // ImageMagick descarta las barras invertidas de la ruta (y vuelve en silencio a Arial)
  const fontFlag = font.path ? `-font "${font.path.replace(/\\/g, '/')}"` : '';
  await exec(
    `magick "${tempImg}" ` +
    `${fontFlag} ` +
    `-pointsize ${p.fontSize} -fill "${p.color}" ` +
    `-gravity ${gravity} ` +
    `-annotate ${p.angle}x${p.angle}+${p.marginX}+${p.marginY} "@${textFile}" ` +
    `"${outTarget}"`
  );
  return font;
}

// Marca de agua de imagen (logo o firma): una vez con posición o en mosaico
async function applyImageMark(exec, inputPath, outputPath, docW, docH, p) {
  const gravity = positionToGravity(p.position);
  const markW = Math.round((p.sizePercent / 100) * docW);

  const tempMark = inputPath + '_mark_resized.png';
  await exec(`magick "${p.markFile}" -resize ${markW}x -alpha set -channel Alpha -evaluate multiply ${(p.opacity/100).toFixed(2)} "${tempMark}"`);

  if (p.repeatMode === 'single') {
    await exec(
      `magick "${inputPath}" "${tempMark}" ` +
      `-gravity ${gravity} -geometry +${p.marginX}+${p.marginY} ` +
      `${p.angle !== 0 ? `-rotate ${p.angle}` : ''} ` +
      `-composite "${outputPath}"`
    );
  } else {
    const tilePath    = inputPath + '_tile.png';
    const patternPath = inputPath + '_pattern.png';

    await exec(`magick -size ${p.repeatGapH}x${p.repeatGapV} xc:none "${tempMark}" -gravity Center -composite "${tilePath}"`);

    await exec(`magick -size ${docW}x${docH} "tile:${tilePath}" "${patternPath}"`);

    if (p.angle !== 0) {
      const rotPath = inputPath + '_pattern_rot.png';
      await exec(`magick "${patternPath}" -background none -rotate ${p.angle} -gravity center -extent ${docW}x${docH} "${rotPath}"`);
      await exec(`magick "${inputPath}" "${rotPath}" -composite "${outputPath}"`);
      try { fs.unlinkSync(rotPath); } catch (_) {}
    } else {
      await exec(`magick "${inputPath}" "${patternPath}" -composite "${outputPath}"`);
    }

    try { fs.unlinkSync(tilePath); } catch (_) {}
    try { fs.unlinkSync(patternPath); } catch (_) {}
  }

  try { fs.unlinkSync(tempMark); } catch (_) {}
}

// Totales de progreso a partir de los archivos y sus unidades (páginas de PDF; 1 por imagen).
function progressTotals(files, units) {
  const isPdf = f => path.extname(f).toLowerCase() === '.pdf';
  return {
    totalFiles: files.length,
    totalPages: units.reduce((n, u) => n + u.pages, 0),
    unit: files.every(isPdf) ? 'páginas' : files.some(isPdf) ? 'elementos' : 'archivos',
  };
}

// ── Marca de agua de texto ───────────────────────────────────────────────────

ipcMain.handle('watermark-text', async (event, {
  files, text, fontPath, fontSize, fontWeight = 400,
  opacity, angle, position, color,
  repeatMode = 'single', repeatGapH = 200, repeatGapV = 150,
  outputDir
}) => {
  resetCancelled();
  const results = [];

  const tempDir = path.join(app.getPath('temp'), `imgpdf_wm_${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const units    = await countUnits(findGhostscript(), files);
  const progress = createProgress(event, 'watermark', progressTotals(files, units));
  progress.start();

  const params = { text, fontPath, fontWeight, fontSize, opacity, angle, position, color, repeatMode, repeatGapH, repeatGapV };
  const applyWatermark = (inputImg, outputTarget, width, height) =>
    applyTextWatermark(run, tempDir, inputImg, outputTarget, width, height, params);

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    const ext   = path.extname(file).toLowerCase();
    const name  = path.basename(file, ext);
    const isPdf = ext === '.pdf';
    const info  = { currentFile: fi + 1, currentFileName: path.basename(file) };

    if (!isPdf) {
      let width = 1200, height = 800;
      try {
        const info = await run(`magick identify -format "%wx%h" "${file}"`);
        const m = info.match(/(\d+)x(\d+)/);
        if (m) { width = parseInt(m[1], 10); height = parseInt(m[2], 10); }
      } catch (_) {}

      const out = getUniqueFilePath(path.join(outputDir, `${name}-wm${ext}`));
      try {
        await applyWatermark(file, out, width, height);
        progress.tick({ ...info, currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
        results.push({ file, out, ok: true });
      } catch (e) {
        results.push({ file, ok: false, error: String(e) });
      }
    } else {
      try {
        const totalPages = units[fi]?.pages || 0;
        const pageParts  = [];

        for (let i = 1; i <= totalPages; i++) {
          if (getIsCancelled()) break;
          const tempImg = path.join(tempDir, `pag${String(i).padStart(3, '0')}.png`);
          const tempPdf = path.join(tempDir, `pag${String(i).padStart(3, '0')}.pdf`);

          await run(`magick -density 200 "${file}[${i - 1}]" "${tempImg}"`);

          let width = 1654, height = 2339;
          try {
            const info = await run(`magick identify -format "%wx%h" "${tempImg}"`);
            const m = info.match(/(\d+)x(\d+)/);
            if (m) { width = parseInt(m[1], 10); height = parseInt(m[2], 10); }
          } catch (_) {}

          await applyWatermark(tempImg, tempPdf, width, height);
          pageParts.push(tempPdf);
          progress.tick({ ...info, currentPage: i, currentFilePages: totalPages, currentOut: path.basename(tempPdf) });
        }

        if (!getIsCancelled() && pageParts.length > 0) {
          progress.stage('Ensamblando el PDF final…', info);
          const gs     = findGhostscript();
          const out    = getUniqueFilePath(path.join(outputDir, `${name}-wm.pdf`));
          const inputs = pageParts.map(p => `"${p}"`).join(' ');
          await run(`${gs} -dBATCH -dNOPAUSE -q -sDEVICE=pdfwrite -dSAFER -sOutputFile="${out}" ${inputs}`);
          results.push({ file, out, ok: true });
        }
      } catch (e) {
        results.push({ file, ok: false, error: String(e) });
        if (getIsCancelled()) break;
      }
    }
  }

  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}

  progress.done();
  return results;
});

// ── Foliado y numeración ─────────────────────────────────────────────────────

ipcMain.handle('apply-folio', async (event, {
  files, mode, prefix, suffix, separator, digits, startNum,
  italic, dateFormat, customDate, useToday,
  fontSize, fontWeight, color, position, angle,
  marginX, marginY, fontPath, outputDir
}) => {
  resetCancelled();
  const results = [];
  const folioStyle = { fontPath, fontWeight, italic, fontSize, color, position, angle, marginX, marginY };

  let globalPageOffset = 0;

  const units    = await countUnits(findGhostscript(), files);
  const progress = createProgress(event, 'folio', progressTotals(files, units));
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    const info = { currentFile: fi + 1, currentFileName: path.basename(file) };
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    try {
      const totalPages = units[fi]?.pages || 0;
      const tempDir    = path.join(app.getPath('temp'), `imgpdf_folio_${Date.now()}`);
      fs.mkdirSync(tempDir, { recursive: true });
      const pageParts  = [];

      const textDir = path.join(tempDir, 'texts');
      fs.mkdirSync(textDir, { recursive: true });

      for (let i = 1; i <= totalPages; i++) {
        if (getIsCancelled()) break;

        const folioText = buildFolioText({
          mode, prefix, suffix, separator, digits,
          startNum: startNum + globalPageOffset,
          pageNum: i, totalPages,
          dateFormat, customDate, useToday
        });

        const textFile = path.join(textDir, `p${i}.txt`);
        fs.writeFileSync(textFile, folioText, 'utf8');

        const tempImg = path.join(tempDir, `pag${String(i).padStart(3,'0')}.png`);
        const tempPdf = path.join(tempDir, `pag${String(i).padStart(3,'0')}.pdf`);

        await run(`magick -density 200 "${file}[${i-1}]" "${tempImg}"`);
        await annotateFolioImage(run, tempImg, tempPdf, textFile, folioStyle);
        pageParts.push(tempPdf);
        progress.tick({ ...info, currentPage: i, currentFilePages: totalPages, currentOut: path.basename(tempPdf) });
      }

      globalPageOffset += totalPages;

      if (!getIsCancelled() && pageParts.length > 0) {
        progress.stage('Ensamblando el PDF final…', info);
        const gs     = findGhostscript();
        const name   = path.basename(file, '.pdf');
        const out    = getUniqueFilePath(path.join(outputDir, `${name}-foliado.pdf`));
        const inputs = pageParts.map(p => `"${p}"`).join(' ');
        await run(`${gs} -dBATCH -dNOPAUSE -q -sDEVICE=pdfwrite -dSAFER -sOutputFile="${out}" ${inputs}`);
        results.push({ file, out, ok: true });
      }

      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}

    } catch (e) {
      results.push({ file, ok: false, error: String(e) });
      if (getIsCancelled()) break;
    }
  }
  progress.done();
  return results;
});

// ── Marca de agua de imagen ──────────────────────────────────────────────────

ipcMain.handle('watermark-image', async (event, {
  files, markFile, sizePercent, opacity, position,
  angle, repeatMode, repeatGapH, repeatGapV, marginX, marginY,
  outputDir
}) => {
  resetCancelled();
  const results = [];

  async function getImageSize(imgPath) {
    try {
      const out = await run(`magick identify -format "%wx%h" "${imgPath}"`);
      const m   = out.match(/(\d+)x(\d+)/);
      if (m) return { w: parseInt(m[1]), h: parseInt(m[2]) };
    } catch (_) {}
    return { w: 1654, h: 2339 };
  }

  const markParams = { markFile, sizePercent, opacity, position, angle, repeatMode, repeatGapH, repeatGapV, marginX, marginY };
  const applyMark = (inputPath, outputPath, docW, docH) =>
    applyImageMark(run, inputPath, outputPath, docW, docH, markParams);

  const units    = await countUnits(findGhostscript(), files);
  const progress = createProgress(event, 'watermark-image', progressTotals(files, units));
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    const ext   = path.extname(file).toLowerCase();
    const name  = path.basename(file, ext);
    const isPdf = ext === '.pdf';
    const info  = { currentFile: fi + 1, currentFileName: path.basename(file) };

    if (!isPdf) {
      const out  = getUniqueFilePath(path.join(outputDir, `${name}-wmi${ext}`));
      const dims = await getImageSize(file);
      try {
        await applyMark(file, out, dims.w, dims.h);
        progress.tick({ ...info, currentPage: 1, currentFilePages: 1, currentOut: path.basename(out) });
        results.push({ file, out, ok: true });
      } catch (e) {
        results.push({ file, ok: false, error: String(e) });
      }
    } else {
      try {
        const totalPages = units[fi]?.pages || 0;
        const tempDir    = path.join(app.getPath('temp'), `imgpdf_wmi_${Date.now()}`);
        fs.mkdirSync(tempDir, { recursive: true });
        const pageParts  = [];

        for (let i = 1; i <= totalPages; i++) {
          if (getIsCancelled()) break;
          const tempImg  = path.join(tempDir, `pag${String(i).padStart(3,'0')}.png`);
          const tempWm   = path.join(tempDir, `pag${String(i).padStart(3,'0')}_wm.png`);
          const tempPdf  = path.join(tempDir, `pag${String(i).padStart(3,'0')}.pdf`);

          await run(`magick -density 200 "${file}[${i-1}]" "${tempImg}"`);
          const dims = await getImageSize(tempImg);
          await applyMark(tempImg, tempWm, dims.w, dims.h);
          await run(`magick "${tempWm}" "${tempPdf}"`);
          pageParts.push(tempPdf);
          progress.tick({ ...info, currentPage: i, currentFilePages: totalPages, currentOut: path.basename(tempPdf) });
        }

        if (!getIsCancelled() && pageParts.length > 0) {
          progress.stage('Ensamblando el PDF final…', info);
          const gs     = findGhostscript();
          const out    = getUniqueFilePath(path.join(outputDir, `${name}-wmi.pdf`));
          const inputs = pageParts.map(p => `"${p}"`).join(' ');
          await run(`${gs} -dBATCH -dNOPAUSE -q -sDEVICE=pdfwrite -dSAFER -sOutputFile="${out}" ${inputs}`);
          results.push({ file, out, ok: true });
        }

        try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}

      } catch (e) {
        results.push({ file, ok: false, error: String(e) });
        if (getIsCancelled()) break;
      }
    }
  }
  progress.done();
  return results;
});

// ── Exportaciones ────────────────────────────────────────────────────────────
// Las usa la vista previa real (src/ipc-preview.js).

module.exports = { buildFolioText, applyTextWatermark, annotateFolioImage, applyImageMark };
