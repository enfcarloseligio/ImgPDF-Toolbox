// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/ipc-system.js
// Descripción: Handlers IPC de sistema: diálogos de archivos, verificación, instalación y
//              actualización de ImageMagick y Ghostscript, gestión de fuentes (del sistema
//              y catálogo de Google Fonts) y consulta de versiones nuevas de la aplicación.
// ═════════════════════════════════════════════════════════════════════════════

const { app, ipcMain, dialog, shell, net } = require('electron');
const fs     = require('fs');
const os     = require('os');
const path   = require('path');
const https  = require('https');
const {
  run,
  cancelCurrentOperation,
  programFilesDirs,
  findGhostscript,
  ensureImageMagickInPath,
  wingetAvailable,
} = require('./process-runner');

// ── Entorno de herramientas ──────────────────────────────────────────────────
// Expone ImageMagick en el PATH del proceso desde el arranque, aunque se haya
// instalado después de abrir la terminal o el editor que lanzó la aplicación.
ensureImageMagickInPath();

// ── Diálogos y shell ─────────────────────────────────────────────────────────

ipcMain.handle('select-files', async (event, filters) => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: filters || [{ name: 'Todos los archivos', extensions: ['*'] }]
  });
  return canceled ? [] : filePaths;
});

ipcMain.handle('select-folder', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  return canceled ? null : filePaths[0];
});

// Versión de la aplicación (la de package.json), para mostrarla en la interfaz
ipcMain.handle('app-version', () => app.getVersion());

ipcMain.handle('open-url',  async (_, url) => shell.openExternal(url));

// ── Versiones nuevas de la aplicación ────────────────────────────────────────
// Consulta las etiquetas vX.Y.Z del repositorio público en GitHub (no requiere publicar
// Release). Solo se ejecuta cuando la persona lo pide o activa la revisión al abrir: la app
// funciona sin conexión y no envía nada más que la petición de la lista de etiquetas.

const APP_REPOSITORY = 'enfcarloseligio/ImgPDF-Toolbox';
const APP_REPOSITORY_URL = `https://github.com/${APP_REPOSITORY}`;

const parseVersion = text => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(text).trim());
  return m ? m.slice(1).map(Number) : null;
};

ipcMain.handle('check-app-update', async () => {
  const current = app.getVersion();
  try {
    const res = await net.fetch(`https://api.github.com/repos/${APP_REPOSITORY}/tags?per_page=100`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ImgPDF-Toolbox' },
    });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
    const versions = (await res.json()).map(t => parseVersion(t.name)).filter(Boolean).sort(compareVersions);
    const latest = versions.length ? versions[versions.length - 1] : null;
    const mine = parseVersion(current);
    const newer = Boolean(latest && mine && compareVersions(latest, mine) > 0);
    return { ok: true, current, latest: latest ? latest.join('.') : current, newer, url: APP_REPOSITORY_URL };
  } catch (e) {
    return { ok: false, current, url: APP_REPOSITORY_URL, error: `No se pudo consultar GitHub (${String(e.message || e)}). Revisa la conexión a internet.` };
  }
});
ipcMain.handle('play-beep', () => shell.beep());

ipcMain.handle('open-folder', async (_, dirPath) => {
  if (dirPath && fs.existsSync(dirPath)) {
    await shell.openPath(dirPath);
    return true;
  }
  return false;
});

ipcMain.handle('cancel-operation', () => {
  cancelCurrentOperation();
  return true;
});

// ── Verificar herramientas ───────────────────────────────────────────────────

async function detectTools() {
  const result = { imageMagick: false, ghostscript: false, imVersion: '', gsVersion: '', winget: false };

  ensureImageMagickInPath();

  try {
    const imOut = await run('magick -version');
    const match = imOut.match(/ImageMagick\s+([\d.\-]+)/);
    result.imageMagick = true;
    result.imVersion = match ? match[1] : 'Detectado';
  } catch (_) {}

  try {
    const gsOut = await run(`${findGhostscript()} --version`);
    result.ghostscript = true;
    result.gsVersion = gsOut.trim();
  } catch (_) {}

  result.winget = await wingetAvailable();
  return result;
}

ipcMain.handle('check-tools', () => detectTools());

// ── Reiniciar la aplicación ──────────────────────────────────────────────────

// Relanza la app para que el proceso herede el PATH y las rutas recién instaladas.
ipcMain.handle('restart-app', () => {
  app.relaunch();
  app.exit(0);
});

// ── Instalar herramientas ────────────────────────────────────────────────────

// Comprueba si la herramienta quedó instalada sin depender del PATH del proceso, que no
// se refresca tras instalar: ImageMagick por su clave de registro o su carpeta y, como
// último recurso, ejecutando `magick -version`; Ghostscript por su carpeta en Program Files.
async function isToolInstalled(tool) {
  if (tool === 'imagemagick') {
    if (ensureImageMagickInPath()) return true;
    try { await run('magick -version'); return true; }
    catch (_) { return false; }
  }
  return programFilesDirs().some(root => {
    try {
      const gs = path.join(root, 'gs');
      return fs.existsSync(gs) && fs.readdirSync(gs).length > 0;
    } catch (_) { return false; }
  });
}

ipcMain.handle('install-tool', async (_, tool) => {
  const baseDir = app.isPackaged
    ? path.join(process.resourcesPath, 'bin')
    : path.join(__dirname, '..', 'extraResources');

  // Instaladores locales (carpeta extraResources/). Se abren en modo normal (con
  // asistente y UAC): la instalación silenciosa suele fallar por políticas de seguridad.
  // Los nombres son genéricos para actualizar un instalador con solo reemplazar el archivo:
  // ImageMagick, la versión «Win64 Dynamic Q16-HDRI»; Ghostscript, la de 64 bits (AGPL).
  const localInstallers = {
    imagemagick: { file: 'ImageMagick.exe' },
    ghostscript: { file: 'Ghostscript.exe' },
  };

  const selected = localInstallers[tool];
  if (!selected) return { ok: false, error: 'Herramienta desconocida' };

  const installerPath = path.join(baseDir, selected.file);

  if (fs.existsSync(installerPath)) {
    try {
      // Start-Process -Verb RunAs: pide permisos de administrador y espera a que el asistente termine
      const psPath = installerPath.replace(/'/g, "''");
      await run(`powershell -NoProfile -Command "Start-Process -FilePath '${psPath}' -Verb RunAs -Wait"`);
    } catch (e) {
      return { ok: false, error: `No se pudo abrir el instalador (¿se canceló el permiso de administrador?): ${e.toString()}` };
    }
    // El asistente puede cerrarse sin instalar: comprobar que realmente quedó instalado
    // (para ImageMagick, isToolInstalled también lo deja en el PATH: disponible sin reiniciar)
    if (!(await isToolInstalled(tool))) return { ok: false, cancelled: true, error: 'La instalación no se completó.' };
    return { ok: true, source: 'local' };
  }

  const hasWinget = await wingetAvailable();
  if (!hasWinget) return { ok: false, noWinget: true, error: 'winget no disponible en este sistema.' };

  const wingetCmds = {
    imagemagick: 'winget install --id ImageMagick.ImageMagick -e --accept-source-agreements --accept-package-agreements',
    ghostscript: 'winget install --id ArtifexSoftware.GhostScript -e --accept-source-agreements --accept-package-agreements',
  };

  try {
    await run(wingetCmds[tool]);
    ensureImageMagickInPath();
    return { ok: true, source: 'winget' };
  } catch (e) {
    return { ok: false, error: e.toString() };
  }
});

// ── Actualizar herramientas ──────────────────────────────────────────────────
// La comprobación compara la versión instalada con la última release oficial
// publicada en GitHub. No depende de winget: Ghostscript no está en su repositorio
// y winget puede fallar por certificados de la fuente msstore.

const RELEASE_SOURCES = {
  imagemagick: {
    api:  'https://api.github.com/repos/ImageMagick/ImageMagick/releases/latest',
    page: 'https://imagemagick.org/script/download.php',
    // Etiqueta "7.1.2-34" → [7, 1, 2, 34]
    parseTag: tag => (tag.match(/\d+/g) || []).map(Number),
  },
  ghostscript: {
    api:  'https://api.github.com/repos/ArtifexSoftware/ghostpdl-downloads/releases/latest',
    page: 'https://www.ghostscript.com/releases/gsdnld.html',
    // Etiqueta "gs10080" → [10, 8, 0]
    parseTag: tag => {
      const m = tag.match(/gs(\d+?)(\d{2})(\d)$/);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [];
    },
  },
};

// Consulta una URL de la API de GitHub y devuelve el JSON (rechaza por error HTTP o timeout).
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'ImgPDF-Toolbox', Accept: 'application/vnd.github+json' } }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    });
    req.setTimeout(10000, () => req.destroy(new Error('Tiempo de espera agotado')));
    req.on('error', reject);
  });
}

// Compara dos listas numéricas de versión: devuelve >0 si a es mayor que b.
function compareVersions(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

// Estado de una herramienta: not-installed | up-to-date | available | unknown
async function checkToolUpdate(key, installedVersion) {
  const source = RELEASE_SOURCES[key];
  if (!installedVersion) return { status: 'not-installed', page: source.page };
  try {
    const release = await fetchJson(source.api);
    const latest  = source.parseTag(release.tag_name || '');
    const current = (installedVersion.match(/\d+/g) || []).map(Number);
    if (!latest.length) throw new Error('Etiqueta de versión no reconocida');
    return {
      status:    compareVersions(latest, current) > 0 ? 'available' : 'up-to-date',
      installed: installedVersion,
      latest:    release.name || release.tag_name,
      latestTag: release.tag_name,
      page:      source.page,
    };
  } catch (e) {
    return { status: 'unknown', installed: installedVersion, page: source.page, error: e.message };
  }
}

ipcMain.handle('check-updates', async () => {
  const tools = await detectTools();
  const [imagemagick, ghostscript] = await Promise.all([
    checkToolUpdate('imagemagick', tools.imageMagick ? tools.imVersion : ''),
    checkToolUpdate('ghostscript', tools.ghostscript ? tools.gsVersion : ''),
  ]);
  return { imagemagick, ghostscript };
});

// Aplica la actualización: ImageMagick vía winget (fuente propia, sin msstore);
// Ghostscript no está en winget, por lo que se remite a su página oficial.
ipcMain.handle('upgrade-tool', async (_, tool) => {
  const source = RELEASE_SOURCES[tool];
  if (!source) return { ok: false, error: 'Herramienta desconocida' };
  if (tool !== 'imagemagick' || !(await wingetAvailable())) return { ok: false, manual: true, url: source.page };

  try {
    await run('winget upgrade --id ImageMagick.ImageMagick -e --source winget --accept-package-agreements --accept-source-agreements');
    ensureImageMagickInPath();
    return { ok: true };
  } catch (e) {
    return { ok: false, manual: true, url: source.page, error: e.toString() };
  }
});

// ── Fuentes del sistema ──────────────────────────────────────────────────────

ipcMain.handle('get-system-fonts', async () => {
  const fontDirs = [
    'C:\\Windows\\Fonts',
    path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts'),
  ];
  const validExts = ['.ttf', '.otf', '.TTF', '.OTF'];
  const fonts = [];

  for (const dir of fontDirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const ext = path.extname(file);
        if (!validExts.includes(ext)) continue;
        const fullPath = path.join(dir, file);
        const name = path.basename(file, ext)
          .replace(/[-_]/g, ' ')
          .replace(/([a-z])([A-Z])/g, '$1 $2');
        fonts.push({ name, path: fullPath, file });
      }
    } catch (_) {}
  }

  return fonts.sort((a, b) => a.name.localeCompare(b.name));
});

// Familia, peso y cursiva de un archivo de fuente (para ajustar los controles al elegirla)
ipcMain.handle('get-font-info', (_, file) => {
  const info = require('./font-resolver').fontInfo(file);
  return info ? { ok: true, ...info } : { ok: false };
});

// ── Catálogo de Google Fonts ─────────────────────────────────────────────────

ipcMain.handle('get-google-fonts-catalog', async () => {
  const cachePath = path.join(app.getPath('userData'), 'gf-catalog-cache.json');

  if (fs.existsSync(cachePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (Array.isArray(data) && data.length > 500) return { ok: true, families: data };
    } catch (_) {}
  }

  const fetchJson = (url) => new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*'
      }
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchJson(res.headers.location));
      }
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });

  try {
    const fonts = await fetchJson('https://api.fontsource.org/v1/fonts');
    const families = fonts.map(f => f.family).sort((a, b) => a.localeCompare(b));
    fs.writeFileSync(cachePath, JSON.stringify(families), 'utf8');
    return { ok: true, families };
  } catch (_) {
    return { ok: false, families: [] };
  }
});

// ── Descargar fuente de Google Fonts ─────────────────────────────────────────

// Primeros bytes de un archivo de fuente que ImageMagick, Ghostscript y pdf-lib pueden leer:
// TrueType (00 01 00 00 o «true») u OpenType con contornos CFF («OTTO»). WOFF y WOFF2 son
// formatos web comprimidos y no sirven aunque lleven extensión .ttf.
function isDesktopFont(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(4);
    fs.readSync(fd, head, 0, 4, 0);
    fs.closeSync(fd);
    const tag = head.toString('latin1');
    return head.readUInt32BE(0) === 0x00010000 || tag === 'true' || tag === 'OTTO';
  } catch (_) {
    return false;
  }
}

// Fuentes de Google Fonts ya descargadas (válidas), para ofrecerlas sin volver a descargarlas.
// El archivo se llama Familia_Peso.ttf (p. ej. Open_Sans_400.ttf).
ipcMain.handle('get-downloaded-fonts', () => {
  const dir = path.join(app.getPath('userData'), 'fonts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => /^[\w-]+_\d{3}\.ttf$/.test(f) && isDesktopFont(path.join(dir, f)))
    .map(f => {
      const [, family, weight] = /^(.+)_(\d{3})\.ttf$/.exec(f);
      return { name: `${family.replace(/_/g, ' ')} ${weight}`, path: path.join(dir, f) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
});

ipcMain.handle('download-google-font', async (_, { family, weight = 400 }) => {
  const fontsDir = path.join(app.getPath('userData'), 'fonts');
  if (!fs.existsSync(fontsDir)) fs.mkdirSync(fontsDir, { recursive: true });

  const cleanFamily = String(family || '').trim();
  if (!cleanFamily) return { ok: false, error: 'Escribe el nombre de una familia.' };
  const safeName    = `${cleanFamily.replace(/\s+/g, '_')}_${weight}`;
  const fontPath    = path.join(fontsDir, `${safeName}.ttf`);

  // Una fuente en caché solo se reutiliza si es TTF u OTF (versiones anteriores podían guardar WOFF)
  if (fs.existsSync(fontPath)) {
    if (isDesktopFont(fontPath)) return { ok: true, path: fontPath };
    try { fs.unlinkSync(fontPath); } catch (_) {}
  }

  const getRequest = (targetUrl, headers = {}) => new Promise((resolve, reject) => {
    https.get(targetUrl, { headers }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(getRequest(res.headers.location, headers));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode}`)); }
      resolve(res);
    }).on('error', reject);
  });

  const readText = async (url, headers) => {
    const res = await getRequest(url, headers);
    let text = '';
    res.setEncoding('utf8');
    for await (const chunk of res) text += chunk;
    return text;
  };

  const saveTo = (res, file) => new Promise((resolve, reject) => {
    const out = fs.createWriteStream(file);
    res.pipe(out);
    out.on('finish', () => out.close(resolve));
    out.on('error', reject);
  });

  const weightNames = {
    100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular',
    500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'
  };
  const wName = weightNames[weight] || 'Regular';

  const slug   = cleanFamily.toLowerCase().replace(/[\s-]/g, '');
  const pascal = cleanFamily.replace(/\s+/g, '');

  // Orígenes, del más fiable al último recurso. La API css2 de Google Fonts entrega a un cliente
  // que no es un navegador el archivo TTF estático del peso pedido.
  const css2 = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(cleanFamily).replace(/%20/g, '+')}:wght@${weight}`;
  const candidates = [
    { type: 'css', url: css2, headers: { 'User-Agent': 'ImgPDF-Toolbox' } },
    { type: 'ttf', url: `https://raw.githubusercontent.com/google/fonts/main/ofl/${slug}/${pascal}-${wName}.ttf` },
    { type: 'ttf', url: `https://raw.githubusercontent.com/google/fonts/main/apache/${slug}/${pascal}-${wName}.ttf` },
    { type: 'ttf', url: `https://raw.githubusercontent.com/google/fonts/main/ufl/${slug}/${pascal}-${wName}.ttf` },
    { type: 'ttf', url: `https://raw.githubusercontent.com/google/fonts/main/ofl/${slug}/${pascal}-Regular.ttf` },
    { type: 'ttf', url: `https://raw.githubusercontent.com/google/fonts/main/apache/${slug}/${pascal}-Regular.ttf` },
  ];

  const tmpPath = `${fontPath}.part`;
  for (const candidate of candidates) {
    try {
      let url = candidate.url;
      if (candidate.type === 'css') {
        const css = await readText(candidate.url, candidate.headers);
        const match = css.match(/url\((https?:\/\/[^)]+)\)\s*format\('(?:truetype|opentype)'\)/i);
        if (!match) continue;
        url = match[1];
      }
      await saveTo(await getRequest(url), tmpPath);
      if (isDesktopFont(tmpPath) && fs.statSync(tmpPath).size >= 1024) {
        fs.renameSync(tmpPath, fontPath);
        return { ok: true, path: fontPath };
      }
    } catch (_) { /* se prueba el siguiente origen */ }
    try { fs.unlinkSync(tmpPath); } catch (_) {}
  }

  return {
    ok: false,
    error: `No se encontró la variante ${weight} (${wName}) de "${cleanFamily}". Revisa el nombre exacto de la familia en fonts.google.com o elige otro peso.`
  };
});