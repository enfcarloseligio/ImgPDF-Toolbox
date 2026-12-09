// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/core/views.js
// Descripción: Vistas principales de la aplicación (inicio, categorías y actualización) y su
//              enrutador showView(). Cada vista reemplaza el contenido de #view-container.
// ═════════════════════════════════════════════════════════════════════════════

// ── Catálogo de módulos por categoría ───────────────────────────────────────
// Cada categoría agrupa sus herramientas por tema; el menú muestra un bloque por grupo.
// `modules` (lista plana) se deriva de los grupos para los conteos y búsquedas.

const CATEGORIES = {
  'pdf-tools': {
    title: 'Herramientas PDF',
    desc:  'Operaciones sobre documentos PDF: unir, separar, comprimir y más',
    icon:  'pdf-tools',
    groups: [
      { title: 'Organizar', modules: [
        { id: 'merge',            label: 'Unir PDFs',    desc: 'Fusiona en orden',                icon: 'merge' },
        { id: 'split',            label: 'Separar PDF',  desc: 'Páginas, bloques o rangos',       icon: 'scissors' },
        { id: 'organize',         label: 'Organizar páginas', desc: 'Reordena, gira, quita o extrae', icon: 'pages' },
      ] },
      { title: 'Convertir', modules: [
        { id: 'pdf-to-img',       label: 'PDF → IMG',        desc: 'Extrae páginas como imagen',            icon: 'pdf-file' },
        { id: 'extract-images',   label: 'Extraer imágenes', desc: 'Fotos y logos del PDF, sin recomprimir', icon: 'extract-images' },
        { id: 'extract-text',     label: 'Extraer texto',    desc: 'El texto del PDF en .txt, MD o HTML',   icon: 'text-file' },
        { id: 'ocr',              label: 'OCR',              desc: 'Texto buscable en escaneos',            icon: 'ocr' },
        { id: 'compress',         label: 'Comprimir',        desc: 'Reduce el peso del PDF',                icon: 'compress' },
        { id: 'pdf-grayscale',    label: 'Grises / B y N',   desc: 'Quita el color o pasa a 1 bit',         icon: 'contrast' },
        { id: 'pdf-standards',    label: 'Estándares',       desc: 'PDF/A, PDF/X, PDF/UA',                  icon: 'clipboard-check' },
      ] },
      { title: 'Editar', modules: [
        { id: 'edit-pdf',         label: 'Editar PDF',       desc: 'Texto, correcciones, imágenes y formas', icon: 'edit-pdf' },
        { id: 'watermark',        label: 'Marca de texto',   desc: 'Marca de agua de texto, diagonal o posicionado', icon: 'droplet' },
        { id: 'watermark-image',  label: 'Marca de imagen',  desc: 'Marca de agua con logo o firma sobre documentos', icon: 'tag' },
        { id: 'rotate',           label: 'Rotar',            desc: 'Gira páginas de PDF',                   icon: 'rotate' },
        { id: 'folio',            label: 'Foliar',           desc: 'Numeración y sellos',                   icon: 'hash' },
        { id: 'fill-form',        label: 'Rellenar formulario', desc: 'Llena los campos de un PDF',         icon: 'form' },
        { id: 'create-form',      label: 'Crear formulario', desc: 'Campos para llenar en tu PDF',          icon: 'form-create' },
        { id: 'nup',              label: 'Páginas por hoja', desc: 'Varias por hoja o cuadernillo',         icon: 'nup' },
        { id: 'page-format',      label: 'Márgenes y tamaño', desc: 'Recortar, Carta/A4 o margen',          icon: 'page-size' },
      ] },
      { title: 'Seguridad', modules: [
        { id: 'unlock',           label: 'Desbloquear',      desc: 'Elimina restricciones PDF',             icon: 'unlock' },
        { id: 'protect',          label: 'Bloquear',         desc: 'Contraseña y permisos',                 icon: 'lock' },
        { id: 'sign',             label: 'Firmar',           desc: 'Dibuja y coloca tu firma',              icon: 'sign' },
        { id: 'redact',           label: 'Testar',           desc: 'Oculta datos con cuadros negros',       icon: 'redact' },
        { id: 'flatten',          label: 'Aplanar',          desc: 'Fija formularios y comentarios',        icon: 'layers' },
        { id: 'pdf-metadata',     label: 'Metadatos',        desc: 'Autor, programa y fechas',              icon: 'file-info' },
        { id: 'sign-flow',        label: 'Flujo de firma',   desc: 'PDF → imágenes → PDF, por rangos',      icon: 'convert' },
      ] },
    ],
  },
  'image-tools': {
    title: 'Herramientas Imágenes',
    desc:  'Procesa, ajusta y convierte tus imágenes',
    icon:  'image-tools',
    groups: [
      { title: 'Convertir', modules: [
        { id: 'img-to-pdf',       label: 'IMG → PDF',    desc: 'Convierte imágenes a PDF',        icon: 'image-file' },
        { id: 'compress-images',  label: 'Comprimir',    desc: 'Reduce el peso de las imágenes',  icon: 'compress' },
        { id: 'convert-images',   label: 'Convertir',    desc: 'PNG, JPG, WebP, AVIF y más',      icon: 'convert' },
        { id: 'ocr',              label: 'OCR',          desc: 'Escaneo a PDF con texto',         icon: 'ocr' },
      ] },
      { title: 'Editar', modules: [
        { id: 'crop-image',       label: 'Recortar',     desc: 'Libre o con proporciones',        icon: 'crop' },
        { id: 'resize-images',    label: 'Redimensionar', desc: 'Por píxeles o porcentaje',       icon: 'resize' },
        { id: 'remove-bg',        label: 'Quitar fondo', desc: 'Por color, con vista previa',     icon: 'wand' },
        { id: 'rotate',           label: 'Rotar',        desc: 'Gira imágenes',                   icon: 'rotate' },
        { id: 'adjust-images',    label: 'Ajustes de color', desc: 'Brillo, contraste, gris, sepia', icon: 'sliders' },
        { id: 'flip-images',      label: 'Voltear',      desc: 'Espejo o de arriba abajo',        icon: 'flip-h' },
        { id: 'watermark',        label: 'Marca de texto',   desc: 'Marca de agua de texto, diagonal o posicionado', icon: 'droplet' },
        { id: 'watermark-image',  label: 'Marca de imagen',  desc: 'Marca de agua con logo o firma sobre imágenes',  icon: 'tag' },
        { id: 'sharpen-images',   label: 'Nitidez y ruido',  desc: 'Enfocar, suavizar, quitar grano', icon: 'focus' },
      ] },
      { title: 'Crear', modules: [
        { id: 'collage',          label: 'Collage',      desc: 'Varias imágenes en una',          icon: 'collage' },
        { id: 'gif',              label: 'GIF animado',  desc: 'Animación con varias imágenes',   icon: 'film' },
        { id: 'frame-images',     label: 'Marco y esquinas', desc: 'Borde, esquinas y sombra',    icon: 'frame' },
        { id: 'tiles',            label: 'Mosaicos',     desc: 'Divide en piezas iguales',        icon: 'tiles' },
        { id: 'icon-set',         label: 'Juego de iconos', desc: 'Favicon, Windows, apps y redes', icon: 'app-icons' },
        { id: 'compare-images',   label: 'Comparar',     desc: 'Marca lo que cambió entre dos', icon: 'compare' },
      ] },
      { title: 'Seguridad', modules: [
        { id: 'redact',           label: 'Testar',       desc: 'Oculta datos con cuadros negros', icon: 'redact' },
        { id: 'image-metadata',   label: 'Metadatos y GPS', desc: 'Ubicación, cámara y autor',    icon: 'map-pin' },
      ] },
    ],
  },
};

Object.values(CATEGORIES).forEach(cat => { cat.modules = cat.groups.flatMap(g => g.modules); });

// ── Orden personalizado del menú ─────────────────────────────────────────────
// Los temas no se mueven. Dentro de cada tema, las herramientas se acomodan de izquierda a
// derecha según cuántas veces las ha abierto la persona en esta categoría; sin uso o con
// empate se respeta el orden de CATEGORIES. Solo se guarda el conteo, en settings.json.

const TOOL_USAGE_KEY = 'toolUsage';
let toolUsage = {};
window.api.storeGet(TOOL_USAGE_KEY)
  .then(v => { if (v && typeof v === 'object') toolUsage = v; })
  .catch(() => { /* sin conteo guardado: orden por omisión */ });

function toolUseCount(categoryKey, modId) {
  return Number(toolUsage[categoryKey]?.[modId]) || 0;
}

// Herramientas de un tema, de la más usada a la menos usada (empate: orden por omisión)
function modulesByUse(categoryKey, group) {
  return group.modules
    .map((m, i) => ({ m, i, n: toolUseCount(categoryKey, m.id) }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map(x => x.m);
}

function recordToolUse(categoryKey, modId) {
  const cat = toolUsage[categoryKey] || (toolUsage[categoryKey] = {});
  cat[modId] = toolUseCount(categoryKey, modId) + 1;
  window.api.storeSet(TOOL_USAGE_KEY, toolUsage).catch(() => { /* el conteo es opcional */ });
}

// Vuelve al orden por omisión (Ayuda › Orden del menú)
function resetToolUsage() {
  toolUsage = {};
  return window.api.storeSet(TOOL_USAGE_KEY, {});
}

// ── Home ─────────────────────────────────────────────────────────────────────

function renderHome() {
  const container = document.getElementById('view-container');

  const cards = [
    {
      category: 'pdf-tools',
      title:    'Herramientas PDF',
      desc:     'Operaciones sobre documentos PDF: unir, separar, comprimir y más',
      icon:     'pdf-tools',
      count:    CATEGORIES['pdf-tools'].modules.length,
    },
    {
      category: 'image-tools',
      title:    'Herramientas Imágenes',
      desc:     'Procesa, ajusta y convierte tus imágenes',
      icon:     'image-tools',
      count:    CATEGORIES['image-tools'].modules.length,
    },
    {
      category: 'update',
      title:    'Actualizar',
      desc:     'Mantén al día la app y sus dependencias',
      icon:     'update',
      count:    3,
      unit:     ['programa', 'programas'],
    },
  ];

  container.innerHTML = `
    <div class="home-view">
      <div class="home-grid">
        ${cards.map(c => `
          <button class="home-card" data-category="${c.category}">
            <div class="home-card-icon">${icon(c.icon, 48)}</div>
            <div class="home-card-title">${c.title}</div>
            <div class="home-card-desc">${c.desc}</div>
            <div class="home-card-count">${c.count} ${(c.unit || ['herramienta', 'herramientas'])[c.count === 1 ? 0 : 1]}</div>
          </button>
        `).join('')}
      </div>
    </div>`;

  container.querySelectorAll('.home-card').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.isProcessing) {
        notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de vista.');
        return;
      }
      showView(btn.dataset.category);
    });
  });
}

// ── Vista de categoría (PDF o Imágenes) ──────────────────────────────────────

function renderCategoryView(categoryKey) {
  const container = document.getElementById('view-container');
  const cat = CATEGORIES[categoryKey];
  if (!cat) {
    container.innerHTML = `<p class="workspace-placeholder">Categoría "${categoryKey}" no encontrada.</p>`;
    return;
  }

  container.innerHTML = `
    <div class="category-view">
      <div class="category-header">
        <button class="btn-back" id="btn-back" title="Volver al inicio">
          ${icon('back', 18)}
          <span>Volver</span>
        </button>
        <div class="category-title-block">
          <div class="category-title-icon">${icon(cat.icon, 32)}</div>
          <div>
            <h2 class="category-title">${cat.title}</h2>
            <p class="category-desc">${cat.desc}</p>
          </div>
        </div>
      </div>

      <nav class="menu-groups" aria-label="${cat.title}">
        ${cat.groups.map(g => `
          <section class="menu-group">
            <h3 class="menu-group-title">${g.title}</h3>
            <div class="menu-grid">
              ${modulesByUse(categoryKey, g).map(m => `
                <button class="card-btn" data-module="${m.id}">
                  <span class="card-icon">${icon(m.icon, 28)}</span>
                  <span class="card-title">${m.label}</span>
                  <span class="card-desc">${m.desc}</span>
                </button>
              `).join('')}
            </div>
          </section>
        `).join('')}
      </nav>

      <section class="workspace" id="workspace">
        <p class="workspace-placeholder">Selecciona una opción para comenzar</p>
      </section>
    </div>`;

  // Botón volver
  document.getElementById('btn-back').addEventListener('click', () => {
    if (state.isProcessing) {
      notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de vista.');
      return;
    }
    showView('home');
  });

  // Botones de módulos
  container.querySelectorAll('.card-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.isProcessing) {
        notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de módulo.');
        return;
      }
      openModule(categoryKey, btn.dataset.module);
    });
  });
}

// Activa un módulo dentro de la vista de categoría ya renderizada. `ctx` permite pasar
// datos al módulo (p. ej. `files` para precargar su lista de archivos).
function openModule(categoryKey, modId, ctx = {}) {
  const container = document.getElementById('view-container');
  container.querySelectorAll('.card-btn').forEach(b => b.classList.toggle('active', b.dataset.module === modId));
  container.querySelector('.category-view').classList.add('module-active');
  setActiveModule(modId);
  // Se cuenta el uso, pero el menú no se reacomoda hasta volver a entrar a la categoría
  recordToolUse(categoryKey, modId);
  loadModule(modId, { context: categoryKey === 'image-tools' ? 'image' : 'pdf', ...ctx });
}

// Salta a un módulo de otra categoría (p. ej. de PDF → IMG a IMG → PDF) conservando el flujo de trabajo.
function goToModule(categoryKey, modId, ctx = {}) {
  if (state.isProcessing) {
    notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de módulo.');
    return;
  }
  if (state.currentView !== categoryKey) showView(categoryKey);
  openModule(categoryKey, modId, ctx);
}

// ── Vista Update ─────────────────────────────────────────────────────────────

function renderUpdateView() {
  const container = document.getElementById('view-container');

  container.innerHTML = `
    <div class="category-view">
      <div class="category-header">
        <button class="btn-back" id="btn-back" title="Volver al inicio">
          ${icon('back', 18)}
          <span>Volver</span>
        </button>
        <div class="category-title-block">
          <div class="category-title-icon">${icon('update', 32)}</div>
          <div>
            <h2 class="category-title">Actualizar</h2>
            <p class="category-desc">Busca versiones nuevas de ImgPDF Toolbox y de sus dependencias</p>
          </div>
        </div>
      </div>

      <section class="workspace active" id="workspace"></section>
    </div>`;

  document.getElementById('btn-back').addEventListener('click', () => {
    if (state.isProcessing) {
      notify.warning('Hay una operación en curso. Espera o cancélala antes de cambiar de vista.');
      return;
    }
    showView('home');
  });

  // Cargar el módulo de update dentro del workspace
  if (typeof renderUpdate === 'function') {
    renderUpdate();
  } else {
    document.getElementById('workspace').innerHTML =
      `<p class="workspace-placeholder">Módulo de actualización no disponible.</p>`;
  }
}

// ── Router ───────────────────────────────────────────────────────────────────

function showView(viewName) {
  state.currentView = viewName;

  if (viewName === 'home') {
    renderHome();
  } else if (viewName === 'pdf-tools' || viewName === 'image-tools') {
    renderCategoryView(viewName);
  } else if (viewName === 'update') {
    renderUpdateView();
  } else {
    renderHome();
  }
}