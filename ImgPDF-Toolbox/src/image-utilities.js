// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/image-utilities.js
// Descripción: Argumentos de ImageMagick (en lista, sin shell) de las utilidades de imagen:
//              comparar dos imágenes marcando las diferencias y generar un juego de iconos
//              (favicon, Windows, apps móviles y redes sociales) a partir de una imagen.
//              No depende de Electron.
// ═════════════════════════════════════════════════════════════════════════════

// ── Comparar imágenes ────────────────────────────────────────────────────────

// Umbral de diferencia por canal (en %) y limpieza de la máscara: la apertura morfológica quita
// los puntos sueltos que deja recomprimir un JPG sin borrar los cambios reales.
const SENSITIVITY = {
  exact:    { threshold: 0,  clean: null },
  normal:   { threshold: 10, clean: 'Square:1' },
  tolerant: { threshold: 20, clean: 'Disk:2' },
};
const HIGHLIGHT = '#D0021B';

function compareOptions({ sensitivity = 'normal', output = 'highlight' } = {}) {
  const key = sensitivity in SENSITIVITY ? sensitivity : 'normal';
  return {
    sensitivity: key,
    ...SENSITIVITY[key],
    output: ['highlight', 'side'].includes(output) ? output : 'highlight',
  };
}

// Prepara una imagen para compararla: orientada, sin transparencia (sobre blanco) y, si se da
// size, escalada exactamente a ese tamaño. maxSide limita el lado mayor (vista previa).
function compareInputArgs(file, out, { size = null, maxSide = 0 } = {}) {
  return [
    `${file}[0]`, '-auto-orient',
    ...(size ? ['-resize', `${size.width}x${size.height}!`] : []),
    ...(maxSide ? ['-resize', `${maxSide}x${maxSide}>`] : []),
    '-background', 'white', '-alpha', 'remove', '-alpha', 'off', '-colorspace', 'sRGB', out,
  ];
}

// Máscara de diferencias: blanco donde algún canal difiere más que el umbral, sin puntos sueltos.
function differenceMaskArgs(a, b, { threshold, clean }, out) {
  return [a, b, '-compose', 'difference', '-composite', '-separate', '-evaluate-sequence', 'max',
    '-threshold', `${threshold}%`, ...(clean ? ['-morphology', 'Open', clean] : []), out];
}

// Porcentaje de píxeles diferentes de la máscara.
const maskPercentArgs = mask => [mask, '-format', '%[fx:mean*100]', 'info:'];

// Imagen de referencia aclarada con las diferencias en rojo (engrosadas para que se vean).
function highlightArgs(reference, mask, out) {
  return [reference, '-fill', 'white', '-colorize', '65%',
    '(', mask, '-morphology', 'Dilate', 'Disk:2', '-background', HIGHLIGHT, '-alpha', 'shape', ')',
    '-compose', 'over', '-composite', out];
}

// Las dos imágenes y las diferencias, una junto a otra, con un margen blanco.
function sideBySideArgs(a, b, highlight, out) {
  return [a, b, highlight, '-bordercolor', 'white', '-border', '12', '-gravity', 'center', '+append',
    '-bordercolor', 'white', '-border', '12', out];
}

// ── Juego de iconos ──────────────────────────────────────────────────────────

const ICON_SETS = {
  web:     { label: 'Sitio web' },
  windows: { label: 'Windows' },
  apps:    { label: 'Apps móviles' },
  social:  { label: 'Redes sociales' },
};
const BACKGROUNDS = ['none', '#FFFFFF', '#000000'];

function iconOptions({ sets = ['web'], fit = 'contain', background = 'none', padding = 0 } = {}) {
  const list = (Array.isArray(sets) ? sets : []).filter(s => s in ICON_SETS);
  return {
    sets: list.length ? list : ['web'],
    fit: fit === 'cover' ? 'cover' : 'contain',
    background: BACKGROUNDS.includes(background) ? background : 'none',
    padding: [0, 10, 20].includes(Number(padding)) ? Number(padding) : 0,
  };
}

// Imagen maestra cuadrada (size × size) de la que salen todos los tamaños. Las SVG se leen a
// mayor densidad para que no se vean borrosas; «cover» recorta al centro y «contain» ajusta la
// imagen completa sobre el fondo; padding deja un margen alrededor (en %).
function masterArgs(file, out, { fit, background, padding }, size = 1024) {
  const inner = Math.round(size * (1 - (2 * padding) / 100));
  const isSvg = /\.svg$/i.test(file);
  return [
    ...(isSvg ? ['-density', '512', '-background', 'none'] : []),
    `${file}[0]`, '-auto-orient', '-background', background,
    ...(fit === 'cover'
      ? ['-resize', `${inner}x${inner}^`, '-gravity', 'center', '-extent', `${inner}x${inner}`]
      : ['-resize', `${inner}x${inner}`]),
    '-gravity', 'center', '-extent', `${size}x${size}`, out,
  ];
}

// Un tamaño PNG de la maestra; opaque=true lo pone sobre blanco (Apple no admite transparencia).
function resizeArgs(master, size, out, { opaque = false } = {}) {
  return [master, '-resize', `${size}x${size}`, ...(opaque ? ['-background', 'white', '-alpha', 'remove', '-alpha', 'off'] : []),
    '-strip', out];
}

// Archivo .ico con varios tamaños dentro.
function icoArgs(master, sizes, out) {
  return [master, '-define', `icon:auto-resize=${sizes.join(',')}`, out];
}

// Archivos de cada juego: { name, size, kind: 'png'|'ico', sizes?, opaque? }.
function iconFiles(sets) {
  const files = [];
  if (sets.includes('web')) {
    files.push(
      { name: 'favicon.ico', kind: 'ico', sizes: [48, 32, 16] },
      { name: 'favicon-16x16.png', size: 16 },
      { name: 'favicon-32x32.png', size: 32 },
      { name: 'apple-touch-icon.png', size: 180, opaque: true },
      { name: 'icon-192.png', size: 192 },
      { name: 'icon-512.png', size: 512 },
    );
  }
  if (sets.includes('windows')) files.push({ name: 'app-windows.ico', kind: 'ico', sizes: [256, 128, 64, 48, 32, 24, 16] });
  if (sets.includes('apps')) {
    files.push({ name: 'ios-1024.png', size: 1024, opaque: true }, { name: 'android-512.png', size: 512 });
    [48, 72, 96, 144, 192].forEach(size => files.push({ name: `android-${size}.png`, size }));
  }
  if (sets.includes('social')) files.push({ name: 'perfil-400.png', size: 400 }, { name: 'perfil-800.png', size: 800 });
  return files;
}

// Manifiesto web y etiquetas <head> para el juego «Sitio web».
function webManifest(name) {
  return JSON.stringify({
    name, short_name: name,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    display: 'standalone',
  }, null, 2);
}

function headSnippet(withSvg) {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    ...(withSvg ? ['<link rel="icon" href="/icon.svg" type="image/svg+xml">'] : []),
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '',
  ].join('\n');
}

// Vista previa: el icono a 128 px, recortado en círculo (como lo muestran las redes) y a 48,
// 32 y 16 px a tamaño real, sobre un fondo gris claro.
function iconPreviewParts(master, dir) {
  const p = name => `${dir}/${name}.png`;
  return {
    steps: [
      [master, '-resize', '128x128', p('i128')],
      [p('i128'), '(', '-size', '128x128', 'xc:none', '-fill', 'white', '-draw', 'circle 64,64 64,1', ')',
        '-compose', 'DstIn', '-composite', p('circle')],
      [master, '-resize', '48x48', p('i48')],
      [master, '-resize', '32x32', p('i32')],
      [master, '-resize', '16x16', p('i16')],
    ],
    strip: out => [p('i128'), p('circle'), p('i48'), p('i32'), p('i16'),
      '-background', '#ECEFF3', '-alpha', 'remove', '-alpha', 'off', '-bordercolor', '#ECEFF3', '-border', '10',
      '-gravity', 'center', '+append', '-border', '10', out],
  };
}

module.exports = {
  compareOptions, compareInputArgs, differenceMaskArgs, maskPercentArgs, highlightArgs, sideBySideArgs,
  ICON_SETS, iconOptions, masterArgs, resizeArgs, icoArgs, iconFiles, webManifest, headSnippet, iconPreviewParts,
};
