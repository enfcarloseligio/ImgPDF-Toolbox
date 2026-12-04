// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/process-runner.js
// Descripción: Ejecución de procesos externos (Ghostscript, ImageMagick, winget):
//              exec y spawn con decodificación tolerante, registro del proceso activo y
//              cancelación del árbol de procesos. Incluye utilidades de sistema: localizar
//              Ghostscript e ImageMagick, generar nombres de archivo únicos y detectar winget.
// ═════════════════════════════════════════════════════════════════════════════

const { exec, execFileSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// ── Estado compartido de procesos ────────────────────────────────────────────

let currentProcess = null;
let isCancelled = false;

function resetCancelled() { isCancelled = false; }
function getIsCancelled() { return isCancelled; }
function setCancelled(v)  { isCancelled = v; }

/**
 * Registra un proceso como "el actual" para que killCurrentProcess
 * pueda alcanzarlo con taskkill /T /F.
 */
function registerProcess(proc) {
  currentProcess = proc;
}

/**
 * Limpia el proceso actual solo si coincide con el que se pasa.
 * Evita pisar a otro proceso registrado después.
 */
function clearProcess(proc) {
  if (currentProcess === proc) currentProcess = null;
}

// ── run — exec con encoding tolerante ────────────────────────────────────────

function run(cmd) {
  return new Promise((resolve, reject) => {
    currentProcess = exec(cmd, {
      maxBuffer: 1024 * 1024 * 50,
      encoding: 'buffer'
    }, (error, stdout, stderr) => {
      currentProcess = null;
      if (error) {
        if (isCancelled) return reject('Operación cancelada por el usuario.');
        const rawErr = (stderr && stderr.length)
          ? stderr
          : (error.message ? Buffer.from(error.message) : Buffer.from(''));
        let decoded = '';
        try {
          decoded = new TextDecoder('utf-8', { fatal: true }).decode(rawErr);
        } catch (_) {
          decoded = new TextDecoder('windows-1252').decode(rawErr);
        }
        reject(decoded.trim());
      } else {
        let decoded = '';
        try {
          decoded = new TextDecoder('utf-8', { fatal: true }).decode(stdout);
        } catch (_) {
          decoded = new TextDecoder('windows-1252').decode(stdout);
        }
        resolve(decoded.trim());
      }
    });
  });
}

// ── runSpawn — ejecución con streaming, sin límite de buffer ─────────────────

function runSpawn(bin, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const cleanBin = bin.replace(/^"|"$/g, '');
    // opts.env: entorno del proceso (p. ej. TESSDATA_PREFIX para el OCR de Ghostscript)
    const proc = spawn(cleanBin, args, { windowsHide: true, ...(opts.env ? { env: opts.env } : {}) });
    currentProcess = proc;

    let stdout = '';
    let stderr = '';
    let stderrBuffer = '';
    let stdoutBytes = 0;

    const MAX_STDOUT = opts.maxStdout ?? (1024 * 1024);

    // Entrega la salida estándar línea por línea (útil para leer el avance de Ghostscript)
    let stdoutLineBuffer = '';

    proc.stdout.on('data', chunk => {
      if (opts.onStdout) {
        const lines = (stdoutLineBuffer + chunk.toString('utf8')).split(/\r?\n/);
        stdoutLineBuffer = lines.pop() || '';
        for (const line of lines) {
          if (line.trim()) opts.onStdout(line.trim());
        }
      }
      stdoutBytes += chunk.length;
      if (MAX_STDOUT === 0) return;
      if (stdoutBytes > MAX_STDOUT) {
        if (stdout && !stdout.endsWith('[... truncado ...]')) {
          stdout += '\n[... salida truncada ...]';
        }
        return;
      }
      stdout += chunk.toString('utf8');
    });

    proc.stderr.on('data', chunk => {
      const text = chunk.toString('utf8');
      stderr += text;
      stderrBuffer += text;
      if (opts.onStderr) {
        const lines = stderrBuffer.split(/\r?\n/);
        stderrBuffer = lines.pop() || '';
        for (const line of lines) {
          if (line.trim()) opts.onStderr(line.trim());
        }
      }
    });

    proc.on('error', err => {
      currentProcess = null;
      if (isCancelled) return reject('Operación cancelada por el usuario.');
      reject(err.message || String(err));
    });

    proc.on('close', code => {
      currentProcess = null;

      if (opts.onStdout && stdoutLineBuffer.trim()) opts.onStdout(stdoutLineBuffer.trim());

      if (opts.onStderr && stderrBuffer.trim()) {
        opts.onStderr(stderrBuffer.trim());
      }

      if (isCancelled) return reject('Operación cancelada por el usuario.');
      if (code !== 0) {
        const msg = stderr.trim() || `Proceso terminó con código ${code}`;
        return reject(msg);
      }
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

// ── Cancelación ──────────────────────────────────────────────────────────────

function killCurrentProcess() {
  if (!currentProcess) return;
  const pid = currentProcess.pid;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
    } else {
      currentProcess.kill('SIGTERM');
    }
  } catch (_) {}
  currentProcess = null;
}

function cancelCurrentOperation() {
  isCancelled = true;
  killCurrentProcess();
}

// ── Utilidades de sistema ────────────────────────────────────────────────────

// Carpetas de Program Files del equipo, tomadas de las variables de entorno (la unidad
// del sistema no siempre es C:). ProgramW6432 apunta a la de 64 bits aunque el proceso
// sea de 32.
function programFilesDirs() {
  const dirs = [
    process.env.ProgramW6432,
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    'C:\Program Files',
    'C:\Program Files (x86)',
  ].filter(Boolean);
  return [...new Set(dirs.map(d => path.resolve(d)))];
}

function findGhostscript() {
  for (const root of programFilesDirs()) {
    const base = path.join(root, 'gs');
    if (!fs.existsSync(base)) continue;
    for (const sub of fs.readdirSync(base)) {
      const p64 = path.join(base, sub, 'bin', 'gswin64c.exe');
      const p32 = path.join(base, sub, 'bin', 'gswin32c.exe');
      if (fs.existsSync(p64)) return `"${p64}"`;
      if (fs.existsSync(p32)) return `"${p32}"`;
    }
  }
  return 'gswin64c';
}

// Carpeta de ImageMagick según el registro: su instalador escribe BinPath en
// HKLM\SOFTWARE\ImageMagick\Current, también cuando se elige una carpeta distinta.
function imageMagickDirFromRegistry() {
  try {
    const out = execFileSync('reg', ['query', 'HKLM\SOFTWARE\ImageMagick\Current', '/v', 'BinPath'],
      { encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
    const match = out.match(/BinPath\s+REG_\w+\s+(.+)/);
    const dir = match && match[1].trim();
    return dir && fs.existsSync(path.join(dir, 'magick.exe')) ? dir : null;
  } catch (_) { return null; }
}

// Carpeta de ImageMagick buscada en Program Files (instalaciones sin clave de registro).
function imageMagickDirFromProgramFiles() {
  for (const root of programFilesDirs()) {
    try {
      const match = fs.readdirSync(root)
        .filter(d => d.startsWith('ImageMagick') && fs.existsSync(path.join(root, d, 'magick.exe')))
        .sort()
        .pop();
      if (match) return path.join(root, match);
    } catch (_) {}
  }
  return null;
}

// Devuelve la carpeta de instalación de ImageMagick (la que contiene magick.exe) o null.
// No depende del PATH del proceso: este se hereda al abrir la app y no incluye las
// herramientas instaladas después, hasta reiniciar la sesión o el equipo. Una vez
// encontrada, la carpeta se guarda mientras siga existiendo magick.exe.
let imageMagickDirCache = null;

function findImageMagickDir() {
  if (imageMagickDirCache && fs.existsSync(path.join(imageMagickDirCache, 'magick.exe'))) return imageMagickDirCache;
  imageMagickDirCache = imageMagickDirFromRegistry() || imageMagickDirFromProgramFiles();
  return imageMagickDirCache;
}

// Garantiza que magick.exe sea invocable: antepone su carpeta al PATH del proceso si falta.
function ensureImageMagickInPath() {
  const dir = findImageMagickDir();
  if (!dir) return false;
  const entries = (process.env.PATH || '').split(path.delimiter).map(p => p.toLowerCase());
  if (!entries.includes(dir.toLowerCase())) process.env.PATH = dir + path.delimiter + (process.env.PATH || '');
  return true;
}

// Ruta ejecutable de ImageMagick: la detectada (registro o Program Files) o, si no, 'magick' del PATH.
// Se usa con runSpawn (argumentos como lista, sin pasar por el shell).
function magickBin() {
  const dir = findImageMagickDir();
  return dir ? path.join(dir, 'magick.exe') : 'magick';
}

function getUniqueFilePath(targetPath) {
  if (!fs.existsSync(targetPath)) return targetPath;
  const dir  = path.dirname(targetPath);
  const ext  = path.extname(targetPath);
  const base = path.basename(targetPath, ext);
  let counter = 1, candidate;
  do { candidate = path.join(dir, `${base} (${counter++})${ext}`); }
  while (fs.existsSync(candidate));
  return candidate;
}

async function wingetAvailable() {
  try { await run('winget --version'); return true; }
  catch (_) { return false; }
}

module.exports = {
  run,
  runSpawn,
  registerProcess,
  clearProcess,
  killCurrentProcess,
  cancelCurrentOperation,
  resetCancelled,
  getIsCancelled,
  setCancelled,
  programFilesDirs,
  findGhostscript,
  findImageMagickDir,
  ensureImageMagickInPath,
  magickBin,
  getUniqueFilePath,
  wingetAvailable,
};