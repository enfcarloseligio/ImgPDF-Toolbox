// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     src/text-structure.js
// Descripción: Reconstruye la estructura del texto que Ghostscript (txtwrite) extrae de un PDF
//              —títulos, párrafos, incisos y notas de reforma— y la escribe como Markdown o
//              HTML. Quita los encabezados y pies que se repiten en las páginas y une los
//              renglones de un mismo párrafo. Es una aproximación pensada para documentos como
//              leyes, normas y reportes. Sin Electron: se puede probar con node.
// ═════════════════════════════════════════════════════════════════════════════

'use strict';

// ── Patrones ─────────────────────────────────────────────────────────────────

const LETRAS        = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g;
const MAYUSCULAS    = /[A-ZÁÉÍÓÚÜÑ]/g;
const FIN_ORACION   = /[.;:!?)»"]$/;
const NUM_PAGINA    = /^(p[áa]g(ina)?\.?\s*)?\d{1,4}(\s*(de|\/)\s*\d{1,4})?$/i;
const NOTA_REFORMA  = /\b(reformad[oa]s?|adicionad[oa]s?|derogad[oa]s?|recorrid[oa]s?|fe de erratas)\b.*\bDOF\s+\d{2}-\d{2}-\d{4}/i;
const SUFIJO        = '(?:\\s+(?:Bis|bis|BIS|Ter|ter|TER|Qu[áa]ter|qu[áa]ter|Quintus)(?:\\s*\\d+)?)?';
const ARTICULO      = new RegExp(`^((?:ART[ÍI]CULO|Art[íi]culo)\\s+\\d+[A-Za-zº°]*(?:\\.?${SUFIJO})\\s*(?:\\.-|\\.–|\\.|-|–))\\s*(.*)$`);
const INCISO        = new RegExp(`^((?:[IVXLC]{1,7}${SUFIJO}|[a-zñ]|\\d{1,3})[.)]|\\([a-zñ\\d]{1,4}\\)|[-•·▪◦])\\s+(\\S.*)$`);
const NUMERADO      = /^(\d{1,2}(?:\.\d{1,2}){0,3})\.?\s+(\S.*)$/;
const CLAVE_TITULO  = /^(LIBRO|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N|TRANSITORIOS?|ANEXO|AP[ÉE]NDICE)\b/i;

// ── Utilidades ───────────────────────────────────────────────────────────────

const limpia = t => t.replace(/\s+/g, ' ').trim();
const normaliza = t => limpia(t).toLowerCase().replace(/\d+/g, '#');

function esMayusculas(t) {
  const letras = (t.match(LETRAS) || []).length;
  return letras >= 3 && (t.match(MAYUSCULAS) || []).length / letras >= 0.9;
}

// Renglones que se repiten arriba o abajo en al menos la mitad de las páginas (encabezados y
// pies: nombre del documento, institución, «Últimas reformas…», número de página).
// Un renglón que también aparece en medio de las páginas es texto del documento, no encabezado;
// se toleran pocas apariciones (p. ej. el título en la primera página).
// Además, un encabezado o pie ocupa siempre el mismo lugar: se cuenta cada renglón junto con su
// posición desde arriba (a0…a5) o desde abajo (z0…z3).
function renglonesRepetidos(paginas) {
  if (paginas.length < 3) return new Set();
  const cuenta = new Map(), enMedio = new Map();
  for (const lineas of paginas) {
    const llenas = lineas.map(limpia).filter(Boolean).map(normaliza);
    const vistos = new Set();
    llenas.slice(0, 6).forEach((n, i) => vistos.add(`a${i}|${n}`));
    llenas.slice(-4).forEach((n, i, arr) => vistos.add(`z${arr.length - 1 - i}|${n}`));
    vistos.forEach(k => cuenta.set(k, (cuenta.get(k) || 0) + 1));
    llenas.slice(6, -4).forEach(n => enMedio.set(n, (enMedio.get(n) || 0) + 1));
  }
  const minimo = Math.max(3, Math.ceil(paginas.length * 0.5));
  const tolerancia = Math.max(1, Math.floor(paginas.length * 0.1));
  const fuera = new Set();
  for (const [k, n] of cuenta) {
    const t = k.slice(k.indexOf('|') + 1);
    if (n >= minimo && (enMedio.get(t) || 0) <= tolerancia) fuera.add(t);
  }
  return fuera;
}

// Longitud típica de un renglón lleno (percentil 85): un renglón mucho más corto que termina en
// punto suele cerrar un párrafo.
function largoTipico(paginas) {
  const largos = paginas.flat().map(l => limpia(l).length).filter(n => n > 20).sort((a, b) => a - b);
  return largos.length ? largos[Math.floor(largos.length * 0.85)] : 80;
}

// ── Clasificación de un renglón ──────────────────────────────────────────────

function clasifica(t) {
  if (NOTA_REFORMA.test(t) && t.length <= 220) return { type: 'note', text: t };
  if (t.length <= 110 && esMayusculas(t)) {
    const clave = (t.match(CLAVE_TITULO) || [])[1] || '';
    const nivel = /^(LIBRO|T[ÍI]TULO|TRANSITORIO|ANEXO|AP[ÉE]NDICE)/i.test(clave) ? 2 : /^SECCI/i.test(clave) ? 4 : 3;
    return { type: 'heading', level: nivel, text: t, keyword: Boolean(clave) };
  }
  const art = t.match(ARTICULO);
  if (art) return { type: 'para', lead: limpia(art[1]), text: art[2] };
  const num = t.match(NUMERADO);
  if (num && t.length <= 90 && !/[.;,:]$/.test(t) && /^[A-ZÁÉÍÓÚÑ¿¡]/.test(num[2])) {
    const nivel = Math.min(1 + num[1].split('.').length, 4);
    return { type: 'heading', level: nivel, text: t, numbered: true };
  }
  const inc = t.match(INCISO);
  if (inc) return { type: 'item', marker: inc[1], text: inc[2] };
  return { type: 'line', text: t };
}

// ── Estructura ───────────────────────────────────────────────────────────────

// paginas: textos de cada página (como los entrega txtwrite). Devuelve bloques:
// { type: 'heading'|'para'|'item'|'note'|'page', level?, lead?, marker?, text, page? }
// repetidos: renglones a quitar ya calculados (p. ej. sobre todo el documento al procesar una sola página).
function estructura(paginas, { marcarPaginas = false, repetidos: dados = null } = {}) {
  const lineasPorPagina = paginas.map(p => String(p).replace(/\f/g, '').split(/\r?\n/));
  const repetidos = dados || renglonesRepetidos(lineasPorPagina);
  const tipico = largoTipico(lineasPorPagina);
  const bloques = [];
  let actual = null;      // bloque al que se pueden sumar renglones (párrafo o inciso)
  let previo = '';        // último renglón sumado

  const cierra = () => { actual = null; previo = ''; };

  lineasPorPagina.forEach((lineas, i) => {
    if (marcarPaginas) { bloques.push({ type: 'page', page: i + 1 }); cierra(); }
    for (const cruda of lineas) {
      const t = limpia(cruda);
      if (!t) {
        // Renglón vacío: corta el párrafo solo si el anterior terminó una oración
        if (FIN_ORACION.test(previo)) cierra();
        continue;
      }
      if (repetidos.has(normaliza(t)) || NUM_PAGINA.test(t)) continue;

      const c = clasifica(t);
      const anterior = bloques[bloques.length - 1];
      // Segundo renglón de una nota de reforma («XXVIII) DOF 10-06-2011», «DOF 21-12-2021»)
      if (/\bDOF\s+\d{2}-\d{2}-\d{4}/.test(t) && t.length <= 80 && (anterior?.type === 'note' || anterior?.type === 'para' && /\b(publicada|notificada|DOF)\b\s*$/i.test(anterior.text))) {
        if (anterior.type === 'para') anterior.type = 'note';
        anterior.text = `${anterior.text} ${t}`;
        cierra();
        continue;
      }
      // «TÍTULO PRIMERO» seguido de su nombre en otro renglón («Disposiciones Generales»)
      if (c.type === 'line' && anterior?.type === 'heading' && anterior.keyword && !anterior.named
          && t.length <= 90 && !/[.;,]$/.test(t) && /^[A-ZÁÉÍÓÚÑ]/.test(t)) {
        anterior.text = `${anterior.text}. ${t}`;
        anterior.named = true;
        cierra();
        continue;
      }
      // Un apartado numerado que sigue en el renglón de abajo era un párrafo, no un título
      if (c.type === 'line' && anterior?.type === 'heading' && anterior.numbered && /^[a-zñáéíóú(]/.test(t)) {
        Object.assign(anterior, { type: 'para', text: `${anterior.text} ${t}` });
        delete anterior.level;
        delete anterior.numbered;
        actual = anterior;
        previo = t;
        continue;
      }
      if (c.type === 'line') {
        const corto = previo && previo.length < tipico * 0.6 && FIN_ORACION.test(previo);
        const sigue = actual && !corto && (!FIN_ORACION.test(previo) || /^[a-zñáéíóú(]/.test(t));
        if (sigue) {
          // Une el renglón; una palabra cortada con guion al final se junta sin espacio
          actual.text = /[a-zñáéíóú]-$/.test(actual.text) && /^[a-zñáéíóú]/.test(t)
            ? actual.text.slice(0, -1) + t
            : `${actual.text} ${t}`;
        } else {
          actual = { type: 'para', text: t };
          bloques.push(actual);
        }
        previo = t;
        continue;
      }
      // Un título de palabra clave («TÍTULO PRIMERO») toma el renglón corto que lo nombra
      const ultimo = bloques[bloques.length - 1];
      if (c.type === 'heading' && !c.keyword && ultimo?.type === 'heading' && ultimo.keyword && !ultimo.named && t.length <= 90) {
        ultimo.text = `${ultimo.text}. ${t}`;
        ultimo.named = true;
        cierra();
        continue;
      }
      if (c.type === 'para' && ultimo?.type === 'heading' && ultimo.keyword && !ultimo.named) {
        ultimo.named = true;
      }
      bloques.push(c);
      actual = c.type === 'para' || c.type === 'item' ? c : null;
      previo = c.type === 'heading' || c.type === 'note' ? '' : t;
    }
  });
  // Un renglón de título en mayúsculas sin palabra clave seguido de otro: «Disposiciones generales»
  return bloques.filter(b => b.type === 'page' || limpia(b.text || '') || b.lead);
}

// ── Markdown ─────────────────────────────────────────────────────────────────

const escapaMd = t => t.replace(/([\\`*_[\]<>|])/g, '\\$1');
const inicioSeguro = t => t.replace(/^(\d+)\. /, '$1\\. ').replace(/^([#>+-])/, '\\$1');

function aMarkdown(bloques, titulo) {
  const out = [`# ${escapaMd(titulo)}`, ''];
  let enLista = false;
  for (const b of bloques) {
    if (b.type !== 'item' && enLista) { out.push(''); enLista = false; }
    if (b.type === 'page') out.push(`<!-- Página ${b.page} -->`, '');
    else if (b.type === 'heading') out.push(`${'#'.repeat(b.level)} ${escapaMd(b.text)}`, '');
    else if (b.type === 'note') out.push(`*${escapaMd(b.text)}*`, '');
    else if (b.type === 'item') { out.push(`- **${escapaMd(b.marker)}** ${escapaMd(b.text)}`); enLista = true; }
    else out.push((b.lead ? `**${escapaMd(b.lead)}** ` : '') + inicioSeguro(escapaMd(b.text)), '');
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

// ── HTML ─────────────────────────────────────────────────────────────────────

const escapaHtml = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ESTILO_HTML = [
  'body{font-family:system-ui,"Segoe UI",Roboto,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#1F2937}',
  'h1,h2,h3,h4{line-height:1.3;color:#0F172A}',
  'ul.incisos{list-style:none;padding-left:1.25rem}',
  'ul.incisos li{margin:.35rem 0}',
  '.nota{color:#6B7280;font-style:italic;font-size:.9em}',
  '.pagina{color:#9CA3AF;font-size:.8em;text-align:right;border-top:1px solid #E5E7EB;margin:2rem 0 1rem;padding-top:.25rem}',
].join('\n');

function aHtml(bloques, titulo) {
  const out = [];
  let enLista = false;
  for (const b of bloques) {
    if (b.type !== 'item' && enLista) { out.push('</ul>'); enLista = false; }
    if (b.type === 'page') out.push(`<p class="pagina">Página ${b.page}</p>`);
    else if (b.type === 'heading') out.push(`<h${b.level}>${escapaHtml(b.text)}</h${b.level}>`);
    else if (b.type === 'note') out.push(`<p class="nota">${escapaHtml(b.text)}</p>`);
    else if (b.type === 'item') {
      if (!enLista) { out.push('<ul class="incisos">'); enLista = true; }
      out.push(`  <li><strong>${escapaHtml(b.marker)}</strong> ${escapaHtml(b.text)}</li>`);
    } else out.push(`<p>${b.lead ? `<strong>${escapaHtml(b.lead)}</strong> ` : ''}${escapaHtml(b.text)}</p>`);
  }
  if (enLista) out.push('</ul>');
  return [
    '<!DOCTYPE html>', '<html lang="es">', '<head>', '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapaHtml(titulo)}</title>`, `<style>\n${ESTILO_HTML}\n</style>`, '</head>', '<body>',
    `<h1>${escapaHtml(titulo)}</h1>`, ...out, '</body>', '</html>', '',
  ].join('\n');
}

// ── API ──────────────────────────────────────────────────────────────────────

// paginas: textos por página; formato: 'md' | 'html'; titulo: nombre del documento.
function textoEstructurado(paginas, formato, titulo, opciones = {}) {
  const bloques = estructura(paginas, opciones);
  return formato === 'html' ? aHtml(bloques, titulo) : aMarkdown(bloques, titulo);
}

// Renglones repetidos de un documento completo, para procesar después sus páginas por separado
const repetidosDe = paginas => renglonesRepetidos(paginas.map(p => String(p).replace(/\f/g, '').split(/\r?\n/)));

module.exports = { textoEstructurado, estructura, aMarkdown, aHtml, renglonesRepetidos, repetidosDe };
