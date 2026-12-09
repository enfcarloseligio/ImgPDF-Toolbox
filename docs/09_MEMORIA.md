# 🧠 MEMORIA — Estado actual del proyecto

> [!NOTE]
> Foto del momento: qué está hecho, qué falta y qué sigue. Se **actualiza al cerrar cada sesión de trabajo importante**. El plan completo está en [08_TAREAS](08_TAREAS.md) y las decisiones permanentes en [05_DECISIONES](05_DECISIONES.md).

**📅 Última actualización:** 9 de diciembre de 2026

## 📍 Estado actual

| | |
|---|---|
| 🏷️ **Versión publicada** | **3.10.17** (etiqueta `v3.10.17` en `main`) |
| 📦 **Instalador** | `ImgPDF-Toolbox/dist/ImgPDF Toolbox Setup 3.10.17.exe` (sin firmar) |
| 🚢 **Release de GitHub** | ⏳ aún no publicado |
| 🌿 **Ramas** | solo `main` |
| ➡️ **Siguiente versión** | 🏁 4.0.0 (consolidación); en investigación, editar lo que ya trae el PDF (T-390-5) |

## 🗺️ Hoja de ruta

El detalle por tarea está en [08_TAREAS](08_TAREAS.md). Cada número mayor es una etapa: `1.x` imagen ↔ PDF (el objetivo inicial), `2.x` herramientas de imagen y firma, `3.x` suite PDF completa (actual: 3.10.17) y, a continuación:

`4.0.0` 🏁 consolidación (seguridad, pruebas automáticas, accesibilidad, rendimiento y firma del instalador).

> [!IMPORTANT]
> Toda la ruta se hace con **Ghostscript** e **ImageMagick** (más `pdf-lib` para editar la estructura sin reprocesar, ADR-019, y `@pdf-lib/fontkit` para incrustar archivos de fuente, ADR-024). El OCR usa el Tesseract que ya trae Ghostscript (probado con 10.08, en español).

## ✅ Completado en 3.10.17

- 🏁 **Marco y esquinas, Mosaicos, Juego de iconos y Comparar** (última parte del plan 3.10.x): estilos de marco por uso (Captura para presentación recomendado) con aviso de JPG que pasa a PNG; atajos de mosaicos por uso (Carrusel de 3 recomendado) con aviso de piezas menores a 320 px y conteo de archivos; Juego de iconos recomienda 1024×1024 o SVG con tamaños oficiales (web.dev, Microsoft, Apple, Android) y avisa si la imagen no es cuadrada o es menor; Comparar explica el umbral y avisa si las medidas difieren. Restablecer, opciones plegadas, resumen con nombres reales y `ctx.files` en las cuatro. Se corrigió `info.size` → `info.bytes` (el peso salía «0 B») en las cuatro y en Recortar (publicada así desde la 3.10.13). Valores por omisión, `src/` y nombres de salida sin cambios. Probado con Playwright: marco 1120×760, 3 piezas de 360×720, 8 archivos de iconos (favicon a 512, manifiesto y etiquetas), imagen de diferencias.

## ✅ Completado en 3.10.16

- 🖼️ **Collage y GIF animado:** formatos rápidos de collage por uso (Rejilla automática, Publicación cuadrada 2×2, Historia vertical de 1 columna —opción nueva de columnas—, Hoja de contactos), opciones secundarias plegadas con resumen y aviso de transparente + JPG; duraciones de animación por uso (0.2, 0.5 recomendado, 1 y 2 s), GIF (recomendado) frente a WebP animado, aviso de peso, pausa de la vista previa sin tocar `core/compose-preview.js` y Restablecer. Las dos reordenan la lista con Ctrl + flechas (`stopPropagation`), resumen con columnas, filas, tamaño estimado y nombre real (`-collage`, `-animado`), botón con el número de imágenes y `ctx.files`. Sin correcciones. Valores por omisión, `src/` y nombres de salida sin cambios. Probado con Playwright con cuatro imágenes: collage 2×2 de 1040×1040, GIF de 4 cuadros a 480×320, y Ctrl+→ reordena sin salir de la herramienta.

## ✅ Completado en 3.10.15

- 🔀 **Convertir imágenes y Metadatos y GPS:** dimensiones, peso y formato por imagen (`getImageInfo` + `formatBytes`), resumen con la salida real (Convertir conserva el nombre con la nueva extensión; Metadatos `-sin-metadatos` / `-sin-ubicacion`), `ctx.files` y Restablecer en Convertir. Convertir: formatos por uso con «Para web: WebP (recomendado)» como siempre, avisos de pérdida de transparencia (JPG, BMP) y de animación (GIF) y nota HEIC; opciones de salida plegadas. Metadatos y GPS: aviso «Esta foto dice dónde se tomó», «Todos los metadatos (recomendado para compartir)» y nota de lo que se conserva (orientación, perfil de color; JPG y WebP sin recomprimir). Sin correcciones: se aplicaron las tres lecciones (sufijos reales, atajos, funciones globales). La escena de captura de Convertir ya no pulsa «Alta» (quedó plegado). Valores por omisión, `src/` y nombres de salida sin cambios. Probado con Playwright: JPG → WebP y una foto con GPS, marca y autor (puestos con ExifTool) queda sin los tres y con el mismo peso.

## ✅ Completado en 3.10.14

- 🎚️ **Ajustes de color, Nitidez y ruido y Quitar fondo:** dimensiones, peso y formato por imagen (`getImageInfo`), resumen con el nombre real de salida (`-ajustada`, `-enfocada`/`-suavizada`/`-sin-ruido`, `-sinfondo.png`), botón que dice qué va a hacer y `ctx.files`. Ajustes de color: cinco ajustes rápidos por uso y «Color (recomendado)». Nitidez y ruido: cuatro ajustes rápidos, aviso al enfocar en alto y Restablecer. Quitar fondo: aviso «solo fondos lisos» y PNG, pasos numerados, atajos de tolerancia 8/12/24 % y Restablecer. Se corrigió `fmtSize` (no existe) por `formatBytes` en los tres módulos: rompía la pantalla al cargar una imagen. Valores por omisión, `src/` y nombres de salida sin cambios. Probado con Playwright: Foto oscura aclara (media 0.60 → 0.79), `-enfocada`, logotipo con transparencia.

## ✅ Completado en 3.10.13

- 🖼️ **Recortar, Redimensionar y Voltear:** la lista muestra dimensiones, peso y formato de cada imagen (`getImageInfo`), resumen previo con el nombre de salida y botón que dice qué va a hacer; reciben `ctx.files`. Recortar: proporciones por uso (Libre recomendado, Original, Perfil 1:1, Instagram 4:5, Historia 9:16, Portada 16:9, Foto 4:3, Cámara 3:2, Pasaporte MX 3.5×4.5 —medida de los consulados, documento del consulado en Frankfurt— y Personalizada), posición exacta y calidad plegadas, y el recuadro (`core/crop-editor.js`) se mueve con flechas y cambia de tamaño con Alt o Ctrl + flechas (Mayús: 10 px); Se agregó `stopPropagation` porque Alt+← es también el atajo global para volver y sacaba de la herramienta. Redimensionar: tamaños por uso (1080, 1200, 1920 recomendado y 3000 px de lado mayor) y «No ampliar» activado por omisión (lo guardado se respeta). Voltear: «Espejar (horizontal, recomendado)» y recuadro «Voltear o rotar». Se corrigieron los nombres que anunciaban los resúmenes (`-recortada`, `-redimensionada`) por los reales (`-recorte`, `-redim`). `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768: recorte 1:1 a 1280×1280, 1920×1280 → 1200×800, 1080 sin ampliar, espejo de JPG sin recomprimir.

## ✅ Completado en 3.10.12

- 🔐 **Bloquear, Desbloquear, Metadatos, Aplanar y Flujo de firma:** las cinco muestran páginas y peso por PDF, resumen lo que saldrá y su botón dice qué va a hacer. Bloquear: etiquetas para las dos contraseñas, Mostrar, indicador de fortaleza calculado en el momento (las contraseñas no se guardan: solo los permisos), atajos «Solo lectura», «Permitir imprimir» (recomendado), «Imprimir y comentar» y «Todo excepto modificar» y bloque «Qué protege y qué no». Desbloquear recibe `ctx.files` (el PDF llega con «Ir a Desbloquear»), muestra si cada PDF abre sin contraseña y ofrece «Usar contraseña conocida». Metadatos, Aplanar y Flujo de firma también reciben `ctx.files`; Metadatos cuenta cuántos PDF exponen autor, programa o fechas; Aplanar explica qué cambia; Flujo de firma pone primero «Cómo entregar el resultado» con rangos de 2 a 5 páginas, pliega «Calidad e imagen» y ofrece «Pasar por OCR» al terminar. Valores por omisión, `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768 y revisado por dentro con pypdf: el bloqueado no abre sin contraseña y sí con la de apertura, el desbloqueado sale sin cifrar, no quedan metadatos ni XMP, el formulario aplanado pasa de 8 campos a 0 y el flujo de firma queda sin texto seleccionable; ninguna contraseña en `settings.json`.

## ✅ Completado en 3.10.11

- 🧭 **Menú de PDF por uso y nombres claros** (pedido del usuario, contrastado con iLovePDF, Smallpdf, PDF24 y Acrobat): Convertir empieza por PDF → IMG, Extraer imágenes y Extraer texto; Editar, por Editar PDF, Marca de texto y Marca de imagen, y Rotar va antes que Foliar; Seguridad, por Desbloquear y Bloquear. «Marca texto» → «Marca de texto», «Marca imagen» → «Marca de imagen» y «Proteger» → «Bloquear» (con descripciones de «marca de agua»). Los `id` no cambian, así que el orden personal y las configuraciones guardadas se conservan. La página de la guía `pdf/proteger.md` pasa a `pdf/bloquear.md`.
- ❓ **F1 › Restablecer orden** pide confirmación en un diálogo nativo (`.confirm-dialog`, foco en Cancelar; Esc o clic fuera cancelan).
- 🎨 **Rotar, Márgenes y tamaño y Páginas por hoja:** páginas y peso de cada PDF con aviso de protegidos y atajo a Desbloquear, resumen con la terminación de salida (`-rot90`, `-recortado`, `-tamano`, `-margenes`, `-por-hoja`, `-cuadernillo`) y botón que dice qué va a hacer; Márgenes y tamaño y Páginas por hoja ponen Carta antes que A4 (Márgenes abre en Carta: los guardados se respetan); Páginas por hoja pliega márgenes, orden y marco y calcula hojas y caras del cuadernillo. `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768 (las cinco salidas y la confirmación de F1). Las capturas de la guía ocultan ahora cualquier ruta de disco, no solo las de `C:\Users`.

## ✅ Completado en 3.10.10

- 🎨 **Marca texto, Marca imagen y Foliar:** cada módulo tiene una cuadrícula de posición 3×3 con teclado (Marca texto usa 5 de las 9 posiciones, las que admite su proceso), pliega tipografía, tamaño, orientación o márgenes en un bloque con resumen, muestra páginas y peso por PDF con aviso de protegidos y atajo a Desbloquear, resume lo que saldrá (`-wm`, `-wmi`, `-foliado`) y su botón dice qué va a hacer. Valores por omisión nuevos (los guardados se respetan): Marca texto gris `#64748B` al 25 % (antes rojo al 50 %), Marca imagen al 35 % (antes 70 %) y Foliar en la esquina superior derecha (antes inferior derecha). Se cambió la etiqueta «trámites en México» por «expedientes»: la regla de la esquina superior derecha solo se encontró en un documento del Gobierno de Chihuahua, no en uno federal. `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768 (PDF, imagen y logotipo).

## ✅ Completado en 3.10.9

- 🎨 **Extraer imágenes, Grises / B y N y Estándares:** las tres muestran páginas y peso por PDF (`get-pdf-info`), marcan los protegidos o dañados con atajo a Desbloquear, resumen lo que saldrá y su botón dice qué va a hacer. Extraer imágenes cuenta antes cuántas imágenes saldrán y cuántas se omiten, y ofrece pasar a PDF → IMG. Grises / B y N explica cada modo por su uso, define su resolución en lenguaje de uso en el módulo (sin tocar `DPI_PROFILES`), anuncia la terminación (`-grises.pdf` / `-byn.pdf`) y tras blanco y negro ofrece OCR. Estándares deja a la vista PDF/A-2b (recomendado), 1b y 3b y pliega PDF/A-4, PDF/X, PDF/UA y PDF/E, con «cuándo usarlo» y «qué puede cambiar» (se quitó una mención a lineamientos del AGN sin fuente verificada). Configuración guardada, `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768.

## ✅ Completado en 3.10.8

- 🎨 **OCR y Extraer texto:** OCR nombra el resultado por su uso («PDF buscable» recomendado), pliega modelo, resolución, color y compresión en «Calidad y PDF resultante» con resumen (se abre solo si falta descargar el modelo Preciso), muestra páginas y peso por PDF (solo en la categoría PDF), marca los protegidos con atajo a Desbloquear, avisa sin conexión y en lotes largos, recibe `ctx.files` y al terminar ofrece abrir los PDF buscables en Extraer texto. `language-picker.js` deja de recortar su buscador. Extraer texto explica sus formatos por uso (Markdown para IA u Obsidian), resume qué se extraerá, marca los protegidos y, si un PDF sale casi sin texto, ofrece abrirlo en OCR. Configuración guardada, `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768 el camino escaneo → OCR → Extraer texto (Markdown).

## ✅ Completado en 3.10.7

- 🎨 **PDF → IMG e IMG → PDF:** PDF → IMG define su resolución en lenguaje de uso (`P2I_DPI_PROFILES`, mismos valores DPI; 300 sigue por omisión, como «Imprimir / firmar»), explica PNG y JPG, pliega el fondo en «Fondo de página» con resumen, muestra páginas y peso por PDF (`get-pdf-info`), marca los protegidos o dañados con atajo a Desbloquear, anuncia cuántas imágenes saldrán con sus nombres (`-pp-001`) y avisa de lotes pesados. IMG → PDF explica sus tres modos con la lista de archivos y páginas que saldrán, suma botones rápidos para grupos de N y protege Cancelar del doble clic. Los botones dicen qué se va a crear y cada herramienta lleva su resultado a la otra (`ctx.files`). Configuración guardada, `src/` y nombres de salida sin cambios. Probado con Playwright a 1366×768 (PDF de 3 páginas con uno protegido, paso a IMG → PDF y grupos de 2).

## ✅ Completado en 3.10.6

- 🎨 **Comprimir PDF e imágenes:** los dos módulos definen sus niveles en lenguaje de uso (`COMPRESS_PROFILES` en `compress.js` y `LEVELS` en `compress-images.js`) con las mismas claves de antes, así que la configuración guardada y `src/` no cambian; `DPI_PROFILES` e `IMAGE_LEVELS` de `ui-utils.js` siguen igual para las demás herramientas. Comprimir PDF pone los archivos antes del nivel, toma «Digital» (`ebook`) como valor por omisión, muestra páginas y peso por archivo (`get-pdf-info` devuelve ahora también `bytes`), marca los PDF protegidos o dañados, y en el resultado da el ahorro por archivo y total, avisa si un archivo crece y separa la cancelación. Comprimir imágenes pliega formato, límite y metadatos en «Opciones avanzadas» con un resumen en la cabecera. Los botones dicen cuántos archivos se procesarán. Probado con Playwright a 1366×768 (lote de PDF con uno protegido; JPG y PNG a WebP).

## ✅ Completado en 3.10.5

- 🎨 **Organizar páginas:** `createPageGrid` (`core/page-thumbs.js`) suma historial de deshacer (`undo`/`canUndo`, 30 pasos; `load(thumbs, { recordHistory })` para Restablecer), tamaño de miniaturas (`setSize`: sm/md/lg, guardado como `thumbSize` en la configuración del módulo), casilla de selección visible, insignia de giro, «Orig. pág. N» cuando la página cambió de lugar, carga diferida de miniaturas, desplazamiento automático al arrastrar cerca de los bordes y atajos Ctrl+Z, Ctrl+A y Esc. La barra se agrupa (selección, edición, insertar, deshacer y menú «Más» con Invertir y Restablecer) y activa solo lo que aplica; el botón principal dice cuántas páginas saldrán; aviso de PDF protegido o dañado y de documentos de 100 páginas o más. Nombres de salida y guardado sin cambios. Probado con Playwright (girar, mover, deshacer, insertar, invertir, guardar todas y extraer, PDF protegido) a 1366×768.

## ✅ Completado en 3.10.4

- 🎨 **Unir y Separar:** `renderOrderedFileList` (compartida) acepta `renderMeta` por fila, reordena con Ctrl+↑/↓ y quita con Supr conservando el foco; Unir muestra páginas por archivo y total (con `getPdfInfo`), marca los PDF protegidos o dañados y explica por qué no se puede unir; Separar anuncia cuántos archivos saldrán con sus nombres y páginas, valida los rangos al escribir (fuera del documento, invertidos, formato) y avisa de las páginas que quedan fuera. Lighthouse 100/100 en Unir, Separar, Imagen a PDF y Collage; pruebas reales de unión y de los tres modos de separación.

## ✅ Completado en 3.10.3

- 🎨 **Firmar y Testar:** en Firmar el lienzo de dibujo se pliega (`sg-toggle-draw`) para dejar la página a la vista, los campos de contraseña tienen «mostrar» y hay «Colocar en página» con el teclado; en Testar, aviso de borrado definitivo frente al Corrector, recordatorio y atajo a Metadatos, color plegado (negro puro), `splitExport` activado y botón para agregar un cuadro con el teclado. En `core/page-tool.js` (compartido con Editar PDF y Crear formulario): `aria-label` en los botones del visor, `action-hint` que explica por qué no se puede exportar, `kbdHint` opcional y la división del PDF solo con archivos PDF. Lighthouse 100/100 en las cuatro herramientas con visor; prueba completa de firma (bóveda, firma, colocación y exportación) y de testado (sin texto recuperable).

## ✅ Completado en 3.10.2

- 🎨 **Formularios:** Crear formulario muestra en el visor el grupo y la opción de cada botón y casilla (casilla «Mostrar nombres y opciones», solo en pantalla), el grupo activo antes de colocar, etiquetas `<label for>` y muestras de 24 px, enlace a Editar PDF y atajo «Probar en Rellenar formulario»; al guardar, cada campo lleva `/TU` (nombre para lectores de pantalla, técnica PDF12 de WCAG). Rellenar formulario: etiquetas legibles, buscador y filtro por página, listas editables cuando el campo lo permite, asociación correcta de casillas y grupos de opción, bordes con 3:1 y aviso al aplanar. Lighthouse 100/100 en las dos, con y sin archivo.

## ✅ Completado en 3.10.1

- 🎨 **Base común:** tokens de contraste AA en `global.css` (`--text`, `--text-muted`, `--border-control`, `--success`, `--warning`, `--error`), `.sr-only`, foco visible y objetivos de 24 px o más; menos espacio vertical en `.app-container`, `.step`, `.file-zone` y `.action-bar` (`modules.css`); en `ui-utils.js`, `aria-label` en los botones de orden y quitar, `buildFontPicker` con nombres accesibles, `createProgressPanel` con `role="progressbar"` y porcentaje, `resultBox` con la carpeta de destino, avisos de archivos omitidos al arrastrar y la utilidad `labeledFieldHtml` (campo con etiqueta asociada) para las siguientes partes; `batch.js` explica por qué el botón principal está deshabilitado; el indicador de ImageMagick y Ghostscript del encabezado es un `<button>` y Buscar usa su texto visible como nombre. Lighthouse: 100/100 en el inicio y en 37 de las 42 herramientas; las 5 restantes (Foliar, Marca texto, Marca imagen, Recortar, Quitar fondo) tienen campos propios sin etiqueta que se corrigen en sus partes.

## ✅ Completado en 3.10.0

- 🧾 **Crear formulario** (`renderer/modules/create-form.js`, canal `pform` en `src/ipc-pdf-edit.js`, sesiones en `form-sessions`): reutiliza el visor y el autoguardado de las herramientas de páginas con el editor en modo `items`. Tipos `ftext` (corta o larga con `multiline`), `fcheck`, `fradio` (un elemento por botón; `name` es el grupo y `value` la opción) y `fselect`. `src/pdf-form-builder.js` valida (`cleanFormItem`) y crea los campos con pdf-lib (`createFormFields`): mismo nombre y tipo = un solo campo con varios widgets; un nombre que ya existe en el PDF se numera; en páginas giradas el rectángulo pasa por `displaySpace` y el widget lleva su giro. Probado: el resultado se lee y se llena en «Rellenar formulario».

## ✅ Completado en 3.9.1

- 🩹 **Editar PDF compacto**: la barra de propiedades es de una fila y se oculta sin selección; el texto se edita en su recuadro (`page-editor.js`); botones N/C con `aria-pressed`; alineación con íconos `align-*.svg` y `justify`, que `drawText` de `src/pdf-editor.js` reparte entre palabras salvo en la última línea de cada párrafo; el corrector conserva su tipo interno `whiteout` y las sesiones anteriores con texto.

## ✅ Completado en 3.9.0

- ✏️ **Editar PDF:** el panel de propiedades va en `previewTopHtml` (debajo de las herramientas) y ya no en `configHtml`; `colorField` acepta muestras (`EDIT_SWATCHES`); líneas y flechas guardan `flip` (punta en el extremo izquierdo) y se editan con los tiradores `p1`/`p2` de `core/page-editor.js` (`segmentPoints`, `setSegment`, `segmentHandles`); `src/pdf-editor.js` respeta `flip` al exportar.

## ✅ Completado en 3.8.5

- 🩹 `renglonesRepetidos` (`src/text-structure.js`) cuenta cada renglón con su posición (`a0`…`a5` desde arriba, `z0`…`z3` desde abajo) y descarta los que aparecen en medio de las páginas más de un 10 %; los apartados numerados que terminan en «:» no son títulos. Encontrado con el PDF tipo norma de los recursos genéricos del contexto.

## ✅ Completado en 3.8.4

- 🔔 **Revisión de versión al abrir, activada por omisión** (`autoUpdateCheck` en `core/help.js`; solo `autoUpdateCheck: false` la apaga) y **aviso en la cabecera** (`#brand-update` en `index.html`, `showUpdateNotice`), que lleva a Actualizar. Lo actualizan también la búsqueda de Ayuda y la de Actualizar. Pendiente: Release de GitHub con el instalador para descargarlo directo (T-384-3).

## ✅ Completado en 3.8.3

- 📝 **Extraer texto** en `.txt`, Markdown o HTML (`format` en `extract-pdf-text`; estructura en `src/text-structure.js`, ADR-025). En «un archivo por página», los encabezados repetidos se calculan sobre todo el documento (`repetidosDe`).
- 🔄 **Firma girada:** el `.ptool-item` completo lleva el `transform` (antes solo la imagen); `unrotatePoint` lleva el puntero al marco sin girar y `keepRotatedAnchor` mantiene fija la esquina opuesta al redimensionar.

## ✅ Completado en 3.8.2

- 🎯 **Menú según el uso** (`core/views.js`): `recordToolUse` cuenta cada apertura en `openModule` (clave `toolUsage` de `settings.json`, por categoría) y `modulesByUse` ordena cada tema al dibujar la categoría; empate u omisión, orden de `CATEGORIES`. Los temas no se mueven y nada se reacomoda mientras el menú está a la vista. Ayuda (F1) › «Orden del menú» lo restablece (`resetToolUsage`).

## ✅ Completado en 3.8.1

- 🗂️ **Menú en cuatro temas** por categoría, de lo más usado a lo menos usado (`CATEGORIES` en `core/views.js`). Se investigaron los menús de iLovePDF, Smallpdf, Acrobat, PDF24 e iLoveIMG y se validó que las 25 y 21 herramientas quedaran intactas.
- 🔄 **Girar la firma arrastrando** (`core/page-editor.js`, gesto `rotate`): bolita sobre un palito encima de la firma seleccionada; Mayús de 15° en 15°; se ajusta sola a 0°, 90° y 180°.
- 📖 La guía toma el menú de `menu.py` (scripts del contexto): índices, navegación y «Dónde está» salen del mismo orden.

## ✅ Completado en 3.8.0

- 🔔 **Actualizar** muestra también ImgPDF Toolbox (versión instalada y la más reciente en GitHub, con la consulta `check-app-update` de Ayuda) y ofrece «Descargar ImgPDF Toolbox» si hay una nueva. La tarjeta de inicio dice «Mantén al día la app y sus dependencias» (3 programas).
- 🗂️ **Menú simétrico:** Testar pasa a **Privacidad** en PDF e imágenes; «Anotar y ocultar» (imágenes) se divide en **Anotar** y **Privacidad** (`CATEGORIES` en `core/views.js`).
- 🔁 Botones a la herramienta de la otra categoría: «Ir a … en PDF» / «… en imágenes» (`counterpartButtonHtml` y el atajo de Testar).
- 📦 `"prebuild": "npm ls --omit=dev"`: `npm run build` se detiene si falta una dependencia.

## ✅ Documentación (5 de diciembre de 2026)

- 📖 **Guía de usuario** en [`guia/`](guia/herramientas-pdf.md): índices de PDF e imágenes («Cómo se usan», tablas por grupo, «¿Qué herramienta uso?») y una página por herramienta (20 de PDF, 16 de imágenes y 5 compartidas en `guia/comunes/`), con los textos y botones reales de cada módulo. El README enlaza cada herramienta a su página.
- 📸 **Capturas del README** tomadas de la 3.7.1 con Playwright (`_electron`, carpeta de datos aparte), con archivos de ejemplo neutros.
- 🗺️ **Ruta por etapas** documentada en el README, [01_REQUISITOS](01_REQUISITOS.md), [04_REGLAS](04_REGLAS.md) y [08_TAREAS](08_TAREAS.md).

## ✅ Completado en 3.7.1

- 🔤 **Fuentes:** Google Fonts descarga el TTF del peso pedido (antes WOFF o variable) y **Editar PDF** usa fuentes del equipo y de Google Fonts con `@pdf-lib/fontkit` (ADR-024): recorte comprobado, fuente completa si el recorte sale dañado y Helvetica con aviso como último recurso.
- ✍️ **Firmar:** giro de la firma, tamaño y giro recordados para la siguiente, exportación por bloques o rangos (`splitExport` en `src/page-tool.js` y `core/page-tool.js`) y contraseña segura con cambio de contraseña (`changePassword` y `passwordProblems` en `src/signature-vault.js`).

## ✅ Completado en 3.7.0

- ✏️ **Editar PDF** (`src/pdf-editor.js`, `src/ipc-pdf-edit.js`, `renderer/modules/edit-pdf.js`, ADR-023): texto, corrector con borrado real opcional, imágenes, formas, flechas y resaltado, dibujados con `pdf-lib` sobre el original; páginas giradas resueltas con una matriz de transformación. Reutiliza las sesiones de `registerPageTool` (nueva opción `exportPdf`) y `renderPageTool` (`vectorExport`, `configHtml`, `exportNotes`) con el modo `items` de `core/page-editor.js`.
- 📝 **Rellenar formulario** (`src/pdf-forms.js`): campos por página y aplanado opcional.
- 📄 **Organizar páginas:** insertar páginas en blanco o de otro PDF.
- 🔎 **Buscador (Ctrl+K)**, ❓ **Ayuda (F1)** y 🔔 **consulta de versiones** en GitHub (manual; revisión al abrir opcional).

## ✅ Completado en 3.6.1

- ♿ Pulido a partir de una auditoría de rendimiento, accesibilidad, buenas prácticas e instalación (detalle en [08_TAREAS](08_TAREAS.md), T-1151-1 a 8): la app nunca queda trabada si una operación falla, ventana protegida y una sola copia abierta, arranque sin pausas fijas, contraste AA con las tintas de estado de la identidad, foco visible, ARIA y botones de 24 px.
- Ayudas nuevas en `core/ui-utils.js`: `errorText`, `escapeHtml` y `setBlockVisible`.

## ✅ Completado en 3.6.0

- 📤 Nuevo grupo **Extraer** en PDF y **Utilidades** en imágenes (`src/pdf-images.js`, `src/image-utilities.js`, `src/ipc-utilities.js`, ADR-022):
  - 🖼️ **Extraer imágenes:** JPEG sin recomprimir, el resto a PNG con su transparencia; una vez por objeto; panel con el conteo por PDF.
  - 📝 **Extraer texto:** `txtwrite` página por página; un `.txt` rotulado o uno por página; aviso si el PDF es un escaneo sin texto.
  - 🔬 **Comparar:** la primera imagen contra cada una de las demás, diferencias en rojo y porcentaje; sensibilidad con limpieza del ruido de JPG.
  - 🧿 **Juego de iconos:** sitio web (favicon, Apple, Android, manifiesto y etiquetas), Windows, apps móviles y redes.
- 👁️ `createComposePreview` acepta `request` para usar otro canal de vista previa (`utility-preview`).

## ✅ Completado en 3.5.0

- 🧩 Nuevo grupo **Componer** en imágenes (`src/image-compose.js`, `src/ipc-compose.js`):
  - 🖼️ **Collage y hoja de contactos:** las celdas se preparan antes (orientar y ajustar o recortar) y `montage` solo las acomoda.
  - 🧱 **Mosaicos:** `-crop CxR@`, piezas numeradas desde 01 sin sobrescribir.
  - 🎞️ **GIF o WebP animado:** lienzo de la primera imagen; las demás se ajustan y centran sobre el fondo.
  - 🔲 **Marco y esquinas:** borde redondeado concéntrico, máscara de esquinas y sombra; JPG con transparencia pasa a PNG.
- 👁️ Vista previa común `core/compose-preview.js` (la animación se reproduce) y `resultLine` en `setupBatchTool`.

## ✅ Completado en 3.4.0

- 🔲 **Páginas por hoja** (grupo Maquetar): 2, 4, 6, 9 o 16 por hoja, con orientación y rejilla elegidas para que las páginas salgan lo más grandes posible; tamaño original, A4, Carta, Oficio o A3; márgenes, orden y marco. **Cuadernillo** impuesto para doble cara. Las páginas se incrustan como objetos vectoriales (`src/pdf-layout.js`, ADR-021).
- ⛶ **Márgenes y tamaño:** recortar márgenes en blanco (medidos con el dispositivo bbox de Ghostscript), cambiar a un tamaño estándar escalando el contenido, o agregar margen. Conserva enlaces y formularios.
- 👁️ Vista previa hoja por hoja (`core/layout-preview.js`) que arma solo la hoja pedida.
- 🏷️ La versión de la app se ve en el splash, junto al título y en el pie (`data-app-version`).

## ✅ Completado en 3.3.0

- 🏷️ **Metadatos del PDF** (grupo Privacidad): muestra título, autor, programas, fechas y XMP de cada PDF; «Borrar todo» o «Editar campos» (solo se aplican los cambiados; vaciar uno lo quita). Con `pdf-lib`, sin reprocesar, y eliminando los objetos sin uso para que no queden copias antiguas. Avisa si un PDF/A dejaría de cumplir el estándar.
- 📍 **Metadatos y GPS** (imágenes, Anotar y ocultar): ubicación en coordenadas, fecha, cámara, número de serie, autor y cuántas fotos del lote tienen GPS; quita todo o solo la ubicación. Los JPG y WebP no se recomprimen (`src/image-metadata.js`): se conservan orientación y perfil de color y, en JPG, se descartan las vistas previas añadidas tras el fin de imagen. PNG sin `-strip` para no perder el perfil de color; HEIC sale como JPG.
- 📎 **Aplanar** (grupo Privacidad): formularios y anotaciones, o solo formularios; los enlaces se conservan. Cuenta campos y anotaciones por tipo antes de procesar.
- 🧩 Panel común `core/file-inspector.js` y ADR-020.

## ✅ Completado en 3.2.1

- 🌐 **Idiomas del OCR:** los 160 modelos de Tesseract (123 idiomas y 37 escrituras) con nombre en español y tamaño, en `src/ocr-languages.js` (generado desde la API de GitHub de `tessdata_fast` y `tessdata_best`; se excluyen `osd`, `equ` y `frk`).
- 🔍 **Buscador** (`core/language-picker.js`): lista completa al hacer clic, filtro al escribir sin acentos, palabras clave (lenguas indígenas → escritura latina) y teclado.
- 🛡️ Las descargas deben medir exactamente lo publicado en el repositorio.

## ✅ Completado en 3.2.0

- 🪞 **Voltear y espejar** junto a Rotar (se pasan los archivos entre las dos). Los JPG cambian solo su orientación EXIF: comprobado con las 8 orientaciones, sin un píxel de diferencia con ImageMagick y con los datos de imagen idénticos.
- 🎚️ **Ajustes de color:** brillo, contraste, saturación, escala de grises y sepia.
- 🔍 **Nitidez y ruido:** enfocar, suavizar y reducir ruido en tres intensidades.
- 👁️ La vista previa del resultado tiene un selector «Después / Antes» para comparar con el original.

## ✅ Completado en 3.1.0

- 🔎 **OCR** en PDF e imágenes con el Tesseract de Ghostscript: PDF con texto buscable, `.txt` o ambos; prueba con la primera página; aviso si el Ghostscript no trae OCR.
- 🌐 **Idiomas:** español e inglés incluidos (modelo rápido); portugués, francés, alemán, italiano y catalán, y el modelo preciso, se descargan desde la app.
- 🗜️ El PDF reconocido se comprime sin perder la capa de texto (en la prueba, de 2.3 MB a 248 KB).
- 📦 Instaladores internos con nombres genéricos (`Ghostscript.exe`, `ImageMagick.exe`): se actualizan reemplazando el archivo. Hoy: Ghostscript 10.08.0 e ImageMagick 7.1.2-36.

## ✅ Completado en 3.0.0

- 🗂️ **Menú por temas** en las dos categorías; con una herramienta abierta, barra compacta por grupos.
- 🧩 **Organizar páginas** con miniaturas (`core/page-thumbs.js`, reutilizable): reordenar, girar, quitar y extraer, sin reprocesar (`pdf-lib`).
- 🔒 **Bloquear PDF** (antes Proteger): contraseña de permisos y de apertura, permisos de imprimir, copiar, modificar y comentar (RC4 de 128 bits).
- ◐ **Grises / B y N:** escala de grises que conserva el texto, o blanco y negro de 1 bit para escaneos.
- 🛡️ Un PDF protegido o dañado ya no se «convierte» en una página en blanco: las herramientas lo descartan con aviso.
- 🧪 Probado en la app real con Playwright y verificando los PDF resultantes (orden, giro, cifrado y color).

## ✅ Completado en 2.3.2

- 🔢 **Separar PDF** contaba 1 página en PDFs de varias (`magick identify` con ImageMagick 7.1.2); ahora cuenta con Ghostscript.
- 🧽 **Las 11 mejoras menores** de la revisión externa: estado de herramientas tras instalar, Rotar imagen sin «Páginas a rotar», campos numéricos que aceptan 0 y respetan sus límites, Foliar con Google Fonts, textos con comillas, validación de rangos en Separar, calidad estándar en IMG → PDF, Estándares PDF con teclado, descripciones e iconos uniformes.
- 🧪 Probado en la app real con un script de Playwright (fuera del repositorio): sin errores de consola.

## ✅ Completado en 2.3.1

- 🧪 **Uso real** de la 2.3.0 (firmas, reportes y flujo diario) sin fallas.
- 🩺 **ImageMagick tras instalarlo:** ya no pide reiniciar el equipo. Las rutas de búsqueda estaban mal escritas (`'C:\Program Files'` se leía como `C:Program Files`) y solo funcionaban si la app arrancaba con `C:\` como carpeta actual. Ahora se busca por el registro (`HKLM\SOFTWARE\ImageMagick\Current`), luego en Program Files según las variables de entorno y, al cerrarse el instalador, con `magick -version`.

## ✅ Completado en 2.3.0

- 🎨 **Quitar fondo:** varios colores, selector HEX/RGB/HSL, gotero con muestras y pincel para restaurar o borrar.
- ⬛ **Testar:** color de los cuadros (negro puro por defecto).
- 📐 **Resolución y calidad** unificadas: 72–600 DPI (300 por defecto) y 100/75/50/25 % (100 por defecto).
- 🗜️ **Comprimir:** imágenes y Recortar con cuatro niveles; PDF con perfiles de 200, 400 y 600 DPI.
- 🖼️ **Miniaturas** en las listas de imágenes con tamaño, peso, tamaño final y resalte de la orientación minoritaria.
- 🔍 **Vista previa del resultado** en Convertir, Redimensionar, Comprimir imágenes y Rotar; zoom en todas.
- ↔️ **Contenedor / Canvas** y vistas previas homologadas.
- 🔗 **Atajos** entre herramientas homólogas de PDF e imagen.
- 🔁 **Rotar sin recomprimir:** PDF con `pdf-lib`, JPG por orientación EXIF.
- 🩺 **Instalación:** corrección de la validación de Ghostscript y aviso de reinicio.

## 🎯 Tarea actual

Ninguna en curso. Falta T-1100-7 (OCR con escaneos reales) y las pruebas manuales de [08_TAREAS](08_TAREAS.md#-pruebas-manuales-pendientes).

## ⚠️ Problemas y límites conocidos

- 🎨 Quitar fondo solo maneja fondos de color (sin IA); el retoque con pincel se aplica solo a la primera imagen de un lote.
- 🎞️ Los GIF animados conservan sus fotogramas solo al convertir a GIF o WebP; HEIC es de solo lectura.
- 🔁 Un JPG girado cambia solo su etiqueta de orientación: un visor muy antiguo que la ignore lo mostraría sin girar.
- 🔁 Un JPG con EXIF sin orientación pierde ese EXIF al girarse (se sustituye por uno mínimo).
- 🔐 Los PDF protegidos deben desbloquearse antes de girarlos.
- 🖱️ Sin probar con mouse real ni con archivos del Explorador: arrastre del pincel, reordenar miniaturas y soltar archivos.
- 🛡️ Riesgos de seguridad abiertos: ver [06_SEGURIDAD](06_SEGURIDAD.md) (se cierran en la 4.0.0).
- ✍️ El instalador no está firmado (aviso de SmartScreen).
- 📐 Las hojas de Páginas por hoja no conservan enlaces ni campos de formulario; recortar márgenes oculta lo recortado sin borrarlo.
- 🕵️ Editar o borrar metadatos de un PDF/A le quita la conformidad (se avisa). En AVIF, TIFF, JPEG XL y HEIC, «Solo la ubicación» quita los bloques EXIF y XMP completos (en JPG, WebP y PNG se conservan las demás etiquetas). Las pruebas de EXIF se hicieron con un JPG armado a mano: falta probar con fotos reales de teléfono (T-1120-4).

## 📎 Archivos de apoyo

- 🎨 `identidad enfcarloseligio.md`: identidad visual (colores, tipografías, botones).
- 🔣 `ICONOS.txt`: dónde se usa cada icono y cómo reemplazarlo.
- 📦 `extraResources/`: instaladores de Ghostscript e ImageMagick (no versionados); con nombres genéricos `Ghostscript.exe` e `ImageMagick.exe` (se actualizan reemplazando el archivo; hoy Ghostscript 10.08.0 e ImageMagick 7.1.2-36). También `tessdata/spa.traineddata` y `tessdata/eng.traineddata` (modelo rápido de `tessdata_fast`), los idiomas incluidos del OCR.

## ➡️ Siguiente paso

Probar con material real: Extraer imágenes con PDFs del trabajo (T-1150-5), collage y GIF con muchas fotos grandes (T-1140-5), un cuadernillo impreso (T-1130-4), fotos de teléfono (T-1120-4) y escaneos para el OCR (T-1100-7). Después iniciar 4.0.0 (consolidación). El aviso de CyberCapture de Avast en cada versión nueva se resuelve firmando el instalador (T-200-8).

## 🔄 Cómo mantener este archivo

Al cerrar una sesión importante: actualizar la fecha, mover lo terminado a «Completado», dejar claro cuál es la tarea actual y el siguiente paso, y anotar los problemas nuevos.
