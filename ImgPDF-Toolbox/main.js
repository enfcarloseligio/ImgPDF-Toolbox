// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     main.js
// Descripción: Punto de entrada del proceso principal de Electron. Registra los handlers IPC
//              de src/ y crea la ventana principal al estar la aplicación lista.
// ═════════════════════════════════════════════════════════════════════════════

const { app, BrowserWindow } = require('electron');
const { createWindow } = require('./src/window');

// ── Registro de handlers IPC ───────────────────────────────────────────────────
// Deben registrarse antes de crear la ventana para que el renderer los encuentre.
require('./src/store');
require('./src/ipc-system');
require('./src/ipc-conversions');
require('./src/ipc-pdf-ops');
require('./src/ipc-pdf-pages');
require('./src/ipc-ocr');
require('./src/ipc-pdf-privacy');
require('./src/ipc-pdf-layout');
require('./src/ipc-pdf-edit');
require('./src/ipc-annotations');
require('./src/ipc-images');
require('./src/ipc-compose');
require('./src/ipc-utilities');
require('./src/ipc-redact');
require('./src/ipc-flow');
require('./src/ipc-sign');
require('./src/ipc-preview');

// ── Una sola copia abierta ─────────────────────────────────────────────────────
// Dos copias compartirían la configuración y las carpetas temporales. Si ya hay una abierta,
// la segunda se cierra y la primera pasa al frente.

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
}

// ── Ciclo de vida de la aplicación ─────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});