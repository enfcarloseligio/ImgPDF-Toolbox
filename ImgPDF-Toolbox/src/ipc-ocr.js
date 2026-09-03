// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-ocr.js
// Descripción: OCR con el Tesseract integrado en Ghostscript (ADR-018): comprobación de los
//              dispositivos de OCR, idiomas instalados y su descarga, prueba con la primera
//              página y conversión de PDFs o imágenes escaneadas en PDF con texto buscable
//              y/o archivo de texto. Los idiomas son archivos .traineddata (catálogo completo
//              en src/ocr-languages.js): español e inglés (modelo rápido) vienen en el
//              instalador; los demás y el modelo preciso se descargan del repositorio oficial
//              de Tesseract a userData/tessdata/<modelo>.
// ═════════════════════════════════════════════════════════════════════════════

const { ipcMain, app, net } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs   = require('fs');
const os   = require('os');
const {
  runSpawn,
  resetCancelled,
  getIsCancelled,
  findGhostscript,
  magickBin,
  getUniqueFilePath,
} = require('./process-runner');
const { countUnits, UNREADABLE_PDF, createProgress, runGsWithProgress } = require('./progress');
const { OCR_LANGUAGES } = require('./ocr-languages');

// ── Catálogo de idiomas y modelos ────────────────────────────────────────────
// Las escrituras completas llevan el prefijo «script/» (p. ej. script/Latin) y viven en esa
// subcarpeta, tanto en el repositorio como en la carpeta de cada modelo.

const LANGUAGE_CODES = OCR_LANGUAGES.map(l => l.code);
const languageFile = (dir, code) => path.join(dir, ...`${code}.traineddata`.split('/'));
const BUNDLED = ['spa', 'eng'];                                      // Incluidos (modelo rápido)
const MODELS  = { fast: 'tessdata_fast', best: 'tessdata_best' };    // Repositorios de Tesseract
const OCR_DPI = [150, 200, 300, 400, 600];

// ── Carpetas de idiomas ──────────────────────────────────────────────────────
// Ghostscript lee los idiomas de una sola carpeta (TESSDATA_PREFIX), así que cada modelo
// tiene la suya en userData; los idiomas incluidos se copian ahí la primera vez.

function bundledDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'bin', 'tessdata')
    : path.join(__dirname, '..', 'extraResources', 'tessdata');
}

function modelDir(model) {
  return path.join(app.getPath('userData'), 'tessdata', model);
}

function installedLanguages(model) {
  const dir = modelDir(model);
  fs.mkdirSync(dir, { recursive: true });
  if (model === 'fast') {
    for (const code of BUNDLED) {
      const src = path.join(bundledDir(), `${code}.traineddata`);
      const dst = path.join(dir, `${code}.traineddata`);
      if (!fs.existsSync(dst) && fs.existsSync(src)) fs.copyFileSync(src, dst);
    }
  }
  return LANGUAGE_CODES.filter(code => fs.existsSync(languageFile(dir, code)));
}

// Entorno de Ghostscript con la carpeta de idiomas del modelo
function ocrEnv(model) {
  return { ...process.env, TESSDATA_PREFIX: modelDir(model) };
}

// ── Comprobación de los dispositivos de OCR ──────────────────────────────────
// Ghostscript solo trae OCR si se compiló con Tesseract (las versiones oficiales de Windows
// desde la 9.53 lo incluyen). Se consulta una vez con «gs -h».

let devicesCache = null;
function ocrAvailable() {
  if (devicesCache) return devicesCache;
  devicesCache = new Promise(resolve => {
    execFile(findGhostscript().replace(/^"|"$/g, ''), ['-h'], { windowsHide: true }, (err, out) => {
      if (err) { devicesCache = null; return resolve(false); }
      resolve(/\bpdfocr8\b/.test(out) && /\bpdfocr24\b/.test(out) && /\bocr\b/.test(out));
    });
  });
  return devicesCache;
}

ipcMain.handle('ocr-status', async () => {
  try {
    const installed = { fast: installedLanguages('fast'), best: installedLanguages('best') };
    return {
      ok: true,
      available: await ocrAvailable(),
      // fastBytes y bestBytes: tamaño de la descarga (null si el modelo no lo tiene)
      languages: OCR_LANGUAGES.map(l => ({
        code: l.code, name: l.name, script: l.script, keywords: l.keywords || '',
        fastBytes: l.fast, bestBytes: l.best,
        bundled: BUNDLED.includes(l.code),
        fast: installed.fast.includes(l.code),
        best: installed.best.includes(l.code),
      })),
    };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

// ── Descarga de idiomas ──────────────────────────────────────────────────────
// Solo códigos del catálogo y por https desde los repositorios oficiales de Tesseract. Son
// archivos de datos, no programas. Lo descargado debe medir exactamente lo que publica el
// repositorio (tamaños del catálogo); se escribe primero como .part para no dejar un idioma
// a medias si la descarga se corta.

ipcMain.handle('ocr-download-language', async (_, { code, model }) => {
  const entry = OCR_LANGUAGES.find(l => l.code === code);
  const expected = entry?.[model];
  if (!entry || !MODELS[model]) return { ok: false, error: 'Idioma o modelo no válido' };
  if (!expected) return { ok: false, error: 'Este idioma no tiene modelo preciso' };
  const url = `https://github.com/tesseract-ocr/${MODELS[model]}/raw/main/${code}.traineddata`;
  const dir = modelDir(model);
  const target = languageFile(dir, code);
  const part = `${target}.part`;
  try {
    const res = await net.fetch(url);
    if (!res.ok) return { ok: false, error: `El servidor respondió ${res.status}` };
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length !== expected) return { ok: false, error: 'El archivo descargado no coincide con el publicado; inténtalo de nuevo' };
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(part, data);
    fs.renameSync(part, target);
    return { ok: true, bytes: data.length };
  } catch (e) {
    fs.rmSync(part, { force: true });
    return { ok: false, error: `No se pudo descargar: ${e.message || e}` };
  }
});

// ── Utilidades de la conversión ──────────────────────────────────────────────

// Valida los parámetros comunes; devuelve un mensaje de error o null.
function checkParams({ langs, model, dpi }) {
  if (!MODELS[model]) return 'Modelo no válido';
  if (!OCR_DPI.includes(dpi)) return 'Resolución no válida';
  if (!Array.isArray(langs) || !langs.length || !langs.every(c => LANGUAGE_CODES.includes(c))) return 'Elige al menos un idioma';
  const installed = installedLanguages(model);
  const missing = langs.filter(c => !installed.includes(c));
  if (missing.length) {
    const names = missing.map(c => OCR_LANGUAGES.find(l => l.code === c).name).join(', ');
    return `Falta descargar ${names} para el modelo ${model === 'best' ? 'preciso' : 'rápido'}`;
  }
  return null;
}

// Una imagen se convierte primero en PDF con la resolución del OCR como densidad: así
// Ghostscript la vuelve a dibujar con sus mismos píxeles, sin ampliarla ni reducirla.
async function asPdf(file, dpi, tempDir) {
  if (path.extname(file).toLowerCase() === '.pdf') return file;
  const out = path.join(tempDir, `imagen-${Date.now()}.pdf`);
  await runSpawn(magickBin(), [file, '-auto-orient', '-units', 'PixelsPerInch', '-density', String(dpi), out]);
  return out;
}

// Comprime las imágenes del PDF con OCR (JPEG a la misma resolución); la capa de texto se
// conserva porque pdfwrite copia el texto invisible tal cual.
function compressArgs(dpi) {
  return ['Color', 'Gray'].flatMap(t => [
    `-dDownsample${t}Images=true`, `-d${t}ImageResolution=${dpi}`, `-d${t}ImageDownsampleThreshold=1.0`,
  ]);
}

function gsExe() { return findGhostscript().replace(/^"|"$/g, ''); }

// ── Prueba con la primera página ─────────────────────────────────────────────
// Reconoce solo la primera página y devuelve el texto, para revisar la calidad antes de
// procesar documentos largos. No se registra como proceso actual.

ipcMain.handle('ocr-preview', async (_, { file, langs, model = 'fast', dpi = 300 }) => {
  const problem = checkParams({ langs, model, dpi });
  if (problem) return { ok: false, error: problem };
  if (typeof file !== 'string' || !fs.existsSync(file)) return { ok: false, error: 'Archivo no encontrado' };
  if (!(await ocrAvailable())) return { ok: false, error: 'El Ghostscript instalado no incluye OCR' };

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'imgpdf-ocr-'));
  try {
    const input = await asPdf(file, dpi, tempDir);
    const txt = path.join(tempDir, 'prueba.txt');
    const started = Date.now();
    await new Promise((resolve, reject) => execFile(gsExe(), [
      '-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=ocr', `-r${dpi}`, '-dFirstPage=1', '-dLastPage=1',
      `-sOCRLanguage=${langs.join('+')}`, `-sOutputFile=${txt}`, input,
    ], { windowsHide: true, env: ocrEnv(model), maxBuffer: 4 * 1024 * 1024 }, (err, out, errOut) =>
      err ? reject(new Error(String(errOut || err.message))) : resolve()));
    if (!fs.existsSync(txt)) return { ok: false, error: UNREADABLE_PDF };
    return { ok: true, text: fs.readFileSync(txt, 'utf8').trim(), ms: Date.now() - started };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally {
    fs.rm(tempDir, { recursive: true, force: true }, () => {});
  }
});

// ── Conversión ───────────────────────────────────────────────────────────────
// output: 'pdf' (PDF con texto buscable), 'txt' (solo texto) o 'both'. color: 'gray' usa
// pdfocr8 (más ligero) y 'color', pdfocr24. compress recomprime las imágenes del PDF.

ipcMain.handle('ocr-files', async (event, { files, langs, model = 'fast', dpi = 300, output = 'pdf', color = 'gray', compress = true, outputDir }) => {
  resetCancelled();
  const problem = checkParams({ langs, model, dpi })
    || (!['pdf', 'txt', 'both'].includes(output) ? 'Resultado no válido' : null)
    || (!outputDir || !fs.existsSync(outputDir) ? 'Carpeta de salida no válida' : null)
    || (!(await ocrAvailable()) ? 'El Ghostscript instalado no incluye OCR' : null);
  if (problem) return files.map(file => ({ file, ok: false, error: problem }));

  const gs = findGhostscript();
  const env = ocrEnv(model);
  const results = [];
  const units    = await countUnits(gs, files);
  const progress = createProgress(event, 'ocr', { totalFiles: files.length, totalPages: units.reduce((n, u) => n + u.pages, 0) });
  progress.start();

  for (let fi = 0; fi < files.length; fi++) {
    const file = files[fi];
    if (getIsCancelled()) { results.push({ file, ok: false, error: 'Cancelado' }); break; }
    if (!units[fi]?.pages) { results.push({ file, ok: false, error: UNREADABLE_PDF }); continue; }

    const name    = path.basename(file, path.extname(file));
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'imgpdf-ocr-'));
    const onPage  = page => progress.tick({
      currentFile: fi + 1, currentFileName: path.basename(file),
      currentPage: page, currentFilePages: units[fi]?.pages,
    });
    const outs = [];

    try {
      const input = await asPdf(file, dpi, tempDir);
      const common = ['-dBATCH', '-dNOPAUSE', '-dSAFER', `-r${dpi}`, `-sOCRLanguage=${langs.join('+')}`];

      if (output === 'txt') {
        const txt = getUniqueFilePath(path.join(outputDir, `${name}-ocr.txt`));
        await runGsWithProgress(gs, [...common, '-sDEVICE=ocr', `-sOutputFile=${txt}`, input], { onPage, env });
        if (!fs.existsSync(txt)) throw new Error('No se pudo reconocer el texto');
        outs.push(txt);
      } else {
        const ocrPdf = path.join(tempDir, 'ocr.pdf');
        await runGsWithProgress(gs, [...common, `-sDEVICE=${color === 'color' ? 'pdfocr24' : 'pdfocr8'}`, `-sOutputFile=${ocrPdf}`, input], { onPage, env });
        if (!fs.existsSync(ocrPdf) || !fs.statSync(ocrPdf).size) throw new Error('No se pudo reconocer el texto');
        if (getIsCancelled()) throw new Error('Cancelado');

        const pdf = getUniqueFilePath(path.join(outputDir, `${name}-ocr.pdf`));
        if (compress) {
          await runSpawn(gs, ['-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/printer',
            ...compressArgs(dpi), `-sOutputFile=${pdf}`, ocrPdf], { maxStdout: 0 });
        } else {
          fs.copyFileSync(ocrPdf, pdf);
        }
        outs.push(pdf);

        if (output === 'both') {
          // El texto se toma del PDF ya reconocido: no se repite el OCR
          const txt = getUniqueFilePath(path.join(outputDir, `${name}-ocr.txt`));
          await runSpawn(gs, ['-dBATCH', '-dNOPAUSE', '-dSAFER', '-q', '-sDEVICE=txtwrite', `-sOutputFile=${txt}`, pdf], { maxStdout: 0 });
          outs.push(txt);
        }
      }
      results.push({ file, ok: true, outs, sizeBefore: fs.statSync(file).size, sizeAfter: outs[0] && path.extname(outs[0]) === '.pdf' ? fs.statSync(outs[0]).size : null });
    } catch (e) {
      outs.forEach(o => fs.rmSync(o, { force: true }));
      results.push({ file, ok: false, error: getIsCancelled() ? 'Cancelado' : String(e.message || e) });
      if (getIsCancelled()) break;
    } finally {
      fs.rm(tempDir, { recursive: true, force: true }, () => {});
    }
  }

  progress.done();
  return results;
});
