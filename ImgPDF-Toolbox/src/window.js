// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/window.js
// Descripción: Creación y configuración de la ventana principal (BrowserWindow) con
//              aislamiento de contexto y sin integración de Node en el renderer.
// ═════════════════════════════════════════════════════════════════════════════

const { BrowserWindow } = require('electron');
const path = require('path');
const fs   = require('fs');

// ── Ventana principal ──────────────────────────────────────────────────────────
// Crea el BrowserWindow, aplica el icono si existe y carga renderer/index.html. La ventana se
// muestra cuando ya tiene contenido, con el fondo del splash, para no destellar en blanco.

const SPLASH_BACKGROUND = '#172540';

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'renderer', 'assets', 'icon.ico');
  const pagePath = path.join(__dirname, '..', 'renderer', 'index.html');

  const win = new BrowserWindow({
    width: 980, height: 700, minWidth: 820, minHeight: 620,
    autoHideMenuBar: true,
    show: false,
    backgroundColor: SPLASH_BACKGROUND,
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.once('ready-to-show', () => win.show());
  lockNavigation(win);
  win.loadFile(pagePath);
  return win;
}

// ── Navegación bloqueada ───────────────────────────────────────────────────────
// La ventana solo muestra la interfaz de la app: soltar un archivo fuera de una zona de carga o
// cualquier enlace no la reemplazan, y no se abren ventanas nuevas. Los enlaces externos se abren
// en el navegador mediante el canal open-url.

function lockNavigation(win) {
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

// ── Exportaciones ──────────────────────────────────────────────────────────────

module.exports = { createWindow };