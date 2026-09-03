// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/image-compose.js
// Descripción: Argumentos de ImageMagick de las herramientas de composición de imágenes:
//              collage y hoja de contactos (montage), división en mosaicos, GIF o WebP animado
//              y marco con borde, esquinas redondeadas y sombra. Valida y acota cada opción.
//              No depende de Electron, por lo que puede probarse aislada.
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades ───────────────────────────────────────────────────────────────

// Entero acotado entre min y max; fallback si no es un número.
function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

// Color aceptado por ImageMagick: #RGB, #RRGGBB, «none» (transparente), o el color por omisión.
function cleanColor(value, fallback = '#FFFFFF') {
  const v = String(value || '').trim();
  if (v === 'none' || /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return v;
  return fallback;
}

// Primer fotograma de un archivo, ya orientado según EXIF (los corchetes evitan que un nombre
// con «[…]» se interprete como selección de fotogramas).
const firstFrame = file => [`${file}[0]`, '-auto-orient'];

// Texto para -label de montage: % introduce escapes de ImageMagick y se duplica.
const labelText = text => String(text).replace(/%/g, '%%');

// ── Collage y hoja de contactos ──────────────────────────────────────────────

// Columnas de la rejilla: las pedidas o, en automático, las de una rejilla casi cuadrada.
function collageColumns(count, cols) {
  const n = clampInt(cols, 0, 12, 0);
  return n || Math.max(1, Math.ceil(Math.sqrt(count)));
}

// Opciones normalizadas del collage.
function collageOptions(o = {}) {
  return {
    cols:       clampInt(o.cols, 0, 12, 0),
    cell:       clampInt(o.cell, 80, 2000, 400),
    gap:        clampInt(o.gap, 0, 100, 10),
    fit:        o.fit === 'cover' ? 'cover' : 'contain',
    background: cleanColor(o.background),
    labels:     !!o.labels,
  };
}

// Celda del collage: «contain» ajusta la imagen dentro de la celda sin recortar; «cover» la
// ajusta hasta cubrir la celda y recorta al centro. Se prepara antes y montage solo acomoda.
function cellArgs(file, cell, fit, out) {
  const box = `${cell}x${cell}`;
  return fit === 'cover'
    ? [...firstFrame(file), '-resize', `${box}^`, '-gravity', 'center', '-extent', box, '-depth', '8', out]
    : [...firstFrame(file), '-resize', box, '-depth', '8', out];
}

// Argumentos de montage. inputs: [{ path, label }] con las celdas ya preparadas.
function montageArgs(inputs, opts, out) {
  const o = collageOptions(opts);
  const cols = collageColumns(inputs.length, o.cols);
  const labelArgs = o.labels ? ['-font', 'Arial', '-pointsize', String(Math.max(11, Math.round(o.cell / 22))), '-fill', '#334155'] : [];
  const images = inputs.flatMap(i => [...(o.labels ? ['-label', labelText(i.label)] : []), `${i.path}[0]`]);
  return [
    'montage', ...labelArgs, ...images,
    '-tile', `${cols}x`, '-geometry', `${o.cell}x${o.cell}+${o.gap}+${o.gap}>`,
    '-background', o.background, '-depth', '8', out,
  ];
}

// ── Mosaicos ─────────────────────────────────────────────────────────────────

function tileOptions(o = {}) {
  return { cols: clampInt(o.cols, 1, 12, 3), rows: clampInt(o.rows, 1, 12, 1) };
}

// Divide la imagen en cols × rows piezas iguales; pattern lleva %02d para el número de pieza.
function tileArgs(file, pattern, opts) {
  const { cols, rows } = tileOptions(opts);
  return [...firstFrame(file), '-crop', `${cols}x${rows}@`, '+repage', '+adjoin', '-scene', '1', pattern];
}

// Vista previa de los mosaicos: la imagen reducida con las líneas de corte dibujadas.
function tilePreviewArgs(file, { width, height }, opts, out, maxSide = 900) {
  const { cols, rows } = tileOptions(opts);
  const s = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * s)), h = Math.max(1, Math.round(height * s));
  const lines = [];
  for (let c = 1; c < cols; c++) { const x = Math.round(c * w / cols); lines.push(`line ${x},0 ${x},${h}`); }
  for (let r = 1; r < rows; r++) { const y = Math.round(r * h / rows); lines.push(`line 0,${y} ${w},${y}`); }
  return [
    ...firstFrame(file), '-resize', `${w}x${h}!`,
    ...(lines.length ? ['-stroke', '#FFFFFF', '-strokewidth', '3', '-draw', lines.join(' '),
                        '-stroke', '#0A66C2', '-strokewidth', '1', '-draw', lines.join(' ')] : []),
    out,
  ];
}

// ── GIF y WebP animado ───────────────────────────────────────────────────────

function animationOptions(o = {}) {
  return {
    delay:      clampInt(o.delay, 2, 1000, 50),         // Centésimas de segundo por cuadro
    loop:       o.loop === 'once' ? 1 : 0,               // 0 = repetir siempre
    size:       clampInt(o.size, 0, 2000, 480),          // Lado mayor; 0 = el de la primera imagen
    background: cleanColor(o.background),
    format:     o.format === 'webp' ? 'webp' : 'gif',
  };
}

// Lienzo común: el tamaño de la primera imagen, reducido a size en su lado mayor.
function animationCanvas(first, size) {
  const s = size ? Math.min(1, size / Math.max(first.width, first.height)) : 1;
  return { width: Math.max(1, Math.round(first.width * s)), height: Math.max(1, Math.round(first.height * s)) };
}

// Cada cuadro se ajusta al lienzo sin deformarse y se centra sobre el fondo.
function animationArgs(files, opts, canvas, out) {
  const o = animationOptions(opts);
  const box = `${canvas.width}x${canvas.height}`;
  const frames = files.flatMap(f => ['(', ...firstFrame(f), '-resize', box, '-background', o.background,
    '-gravity', 'center', '-extent', box, ')']);
  const tail = o.format === 'gif'
    ? ['-layers', 'Optimize']
    : ['-quality', '90', '-define', 'webp:method=4'];
  return ['-delay', String(o.delay), '-loop', String(o.loop), ...frames, ...tail, out];
}

// ── Marco, borde y esquinas ──────────────────────────────────────────────────

function frameOptions(o = {}) {
  return {
    border:     clampInt(o.border, 0, 400, 20),
    color:      cleanColor(o.color, '#FFFFFF'),
    radius:     clampInt(o.radius, 0, 1000, 0),
    shadow:     !!o.shadow,
    background: cleanColor(o.background, 'none'),        // Fondo de esquinas y sombra
  };
}

// true si el resultado necesita transparencia (esquinas redondeadas o sombra sobre fondo transparente).
function frameNeedsAlpha(opts) {
  const o = frameOptions(opts);
  return o.background === 'none' && (o.radius > 0 || o.shadow);
}

// Argumentos del marco para una imagen de tamaño { width, height } (ya orientada). Si el
// formato de salida no admite transparencia, se aplana sobre el fondo (o blanco).
function frameArgs(file, { width, height }, opts, outFormat, out) {
  const o = frameOptions(opts);
  const r = Math.min(o.radius, Math.floor(Math.min(width, height) / 2));
  const W = width + 2 * o.border, H = height + 2 * o.border;
  const R = r ? r + o.border : 0;

  // Imagen con las esquinas recortadas (máscara de rectángulo redondeado)
  const rounded = r
    ? ['(', ...firstFrame(file), '(', '+clone', '-alpha', 'extract', '-fill', 'black', '-colorize', '100',
       '-fill', 'white', '-draw', `roundrectangle 0,0 ${width - 1},${height - 1} ${r},${r}`, ')',
       '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', ')']
    : ['(', ...firstFrame(file), ')'];

  // Marco: rectángulo (redondeado) del color del borde, con la imagen centrada encima
  const framed = o.border
    ? ['-size', `${W}x${H}`, 'xc:none', '-fill', o.color,
       '-draw', R ? `roundrectangle 0,0 ${W - 1},${H - 1} ${R},${R}` : `rectangle 0,0 ${W - 1},${H - 1}`,
       ...rounded, '-gravity', 'center', '-compose', 'over', '-composite']
    : rounded;

  const shadow = o.shadow
    ? ['(', '+clone', '-background', 'black', '-shadow', '45x10+0+8', ')', '+swap', '-background', 'none',
       '-layers', 'merge', '+repage']
    : [];

  const alphaFormats = new Set(['png', 'webp', 'avif', 'gif', 'tiff', 'jxl']);
  const flattenOn = o.background !== 'none' ? o.background : (alphaFormats.has(outFormat) ? null : '#FFFFFF');
  const flatten = flattenOn ? ['-background', flattenOn, '-alpha', 'remove', '-alpha', 'off'] : [];
  return [...framed, ...shadow, ...flatten, '-depth', '8', out];
}

module.exports = {
  clampInt, cleanColor, collageColumns, collageOptions, cellArgs, montageArgs,
  tileOptions, tileArgs, tilePreviewArgs,
  animationOptions, animationCanvas, animationArgs,
  frameOptions, frameNeedsAlpha, frameArgs,
};
