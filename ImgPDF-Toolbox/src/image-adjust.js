// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/image-adjust.js
// Descripción: Operaciones de ImageMagick de las herramientas de ajuste de imagen: voltear y
//              espejar, ajustes de color (brillo, contraste, saturación, gris y sepia) y
//              nitidez (enfocar, suavizar y reducir ruido). Valida y acota cada parámetro y
//              devuelve la lista de argumentos. No depende de Electron, por lo que puede
//              probarse aislada.
// ═════════════════════════════════════════════════════════════════════════════

// ── Utilidades ───────────────────────────────────────────────────────────────

// Número entero acotado a [min, max]; si no es un número, el valor por defecto.
function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

// ── Voltear y espejar ────────────────────────────────────────────────────────
// «horizontal» refleja de izquierda a derecha (espejo) y «vertical», de arriba abajo.

const FLIP_OPS = { horizontal: ['-flop'], vertical: ['-flip'] };

function flipOps(direction) {
  const ops = FLIP_OPS[direction];
  if (!ops) throw new Error('Dirección no válida.');
  return ops;
}

// ── Ajustes de color ─────────────────────────────────────────────────────────
// brightness y contrast: −100 a 100 (0 = sin cambio). saturation: 0 a 200 % (100 = sin
// cambio; solo con tono «color»). tone: 'color' | 'gray' | 'sepia'.

const TONES = ['color', 'gray', 'sepia'];

function cleanAdjust({ brightness = 0, contrast = 0, saturation = 100, tone = 'color' } = {}) {
  return {
    brightness: clampInt(brightness, -100, 100, 0),
    contrast:   clampInt(contrast,   -100, 100, 0),
    saturation: clampInt(saturation,  0,   200, 100),
    tone:       TONES.includes(tone) ? tone : 'color',
  };
}

function adjustOps(params) {
  const { brightness, contrast, saturation, tone } = cleanAdjust(params);
  const ops = [];
  if (brightness || contrast) ops.push('-brightness-contrast', `${brightness}x${contrast}`);
  if (tone === 'color' && saturation !== 100) ops.push('-modulate', `100,${saturation},100`);
  if (tone === 'gray')  ops.push('-colorspace', 'Gray');
  if (tone === 'sepia') ops.push('-sepia-tone', '80%');
  return ops;
}

// Verdadero si los ajustes dejarían la imagen igual.
const isNeutralAdjust = params => adjustOps(params).length === 0;

// ── Nitidez y ruido ──────────────────────────────────────────────────────────
// effect: 'sharpen' (máscara de enfoque), 'soften' (desenfoque gaussiano) o 'denoise'
// (reducción de ruido por ondículas, conserva mejor los bordes que un desenfoque).
// level: 'low' | 'medium' | 'high'.

const SHARPEN_OPS = {
  sharpen: { low: ['-unsharp', '0x0.8+0.6+0.02'], medium: ['-unsharp', '0x1.2+1+0.02'], high: ['-unsharp', '0x1.6+1.6+0.02'] },
  soften:  { low: ['-blur', '0x0.8'],             medium: ['-blur', '0x1.5'],            high: ['-blur', '0x3'] },
  denoise: { low: ['-wavelet-denoise', '1.5%'],   medium: ['-wavelet-denoise', '3%'],    high: ['-wavelet-denoise', '6%'] },
};

// Sufijo del archivo de salida de cada efecto.
const SHARPEN_SUFFIX = { sharpen: '-enfocada', soften: '-suavizada', denoise: '-sin-ruido' };

function sharpenOps({ effect = 'sharpen', level = 'medium' } = {}) {
  const ops = SHARPEN_OPS[effect]?.[level];
  if (!ops) throw new Error('Efecto o intensidad no válidos.');
  return ops;
}

module.exports = {
  flipOps, adjustOps, cleanAdjust, isNeutralAdjust, sharpenOps, SHARPEN_SUFFIX,
};
