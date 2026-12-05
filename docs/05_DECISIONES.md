# ⚖️ DECISIONES — Decisiones de arquitectura

> [!NOTE]
> Decisiones **permanentes** y su razón. Antes de cambiar una de ellas, revisar el motivo. Para el estado actual del proyecto, ver [09_MEMORIA.md](09_MEMORIA.md).

Formato: **Decisión** · **Razón** · **Consecuencias**. Las decisiones sustituidas no se borran: se marcan como *Reemplazada*.

---

## 🖥️ ADR-001 — Aplicación de escritorio con Electron
**Decisión:** construir una aplicación de escritorio Windows con Electron.
**Razón:** el producto promete privacidad total; todo debe ejecutarse en el equipo del usuario, con acceso a archivos y a programas externos.
**Consecuencias:** instalador grande (~175 MB); distribución mediante instalador NSIS; sin versión web.

## 🧰 ADR-002 — Ghostscript e ImageMagick como programas externos
**Decisión:** delegar el procesamiento en Ghostscript (PDF) e ImageMagick (imágenes), invocados como procesos, en lugar de reimplementar o enlazar librerías.
**Razón:** son maduras y cubren cientos de formatos; su licencia (Ghostscript AGPL) se respeta al invocarlas como programas independientes.
**Consecuencias:** hay que detectarlas o instalarlas al arrancar; el instalador puede incluir sus instaladores; las diferencias de versión se tratan en `src/process-runner.js`.

## 🧱 ADR-003 — Interfaz sin framework ni empaquetador
**Decisión:** HTML, CSS y JavaScript plano con scripts globales cargados en orden desde `index.html`.
**Razón:** simplicidad, cero configuración de build, arranque rápido y fácil mantenimiento por una sola persona.
**Consecuencias:** todo es global; los nombres deben ser únicos; el orden de los `<script>` importa; la reutilización se logra con componentes en `core/`.

## 🗂️ ADR-004 — Separación en `src/` y `renderer/core` + `renderer/modules`
**Decisión:** dividir el código monolítico original en un proceso principal por áreas (`src/ipc-*.js`) y un renderer con núcleo (`core/`) y una herramienta por archivo (`modules/`).
**Razón:** el archivo único era inmanejable y propenso a errores.
**Consecuencias:** cada función nueva exige handler + envoltorio en `preload.js`; se hizo en una rama por el tamaño del cambio.

## 🛡️ ADR-005 — Aislamiento de contexto y API plana
**Decisión:** `contextIsolation: true`, `nodeIntegration: false` y un objeto `window.api` con una función por canal IPC.
**Razón:** el renderer no debe tener acceso a Node ni al sistema.
**Consecuencias:** toda capacidad nueva se declara explícitamente en el preload.

## 🪜 ADR-006 — Estructura de pasos uniforme
**Decisión:** toda herramienta se presenta como pasos numerados (Archivos → Carpeta de salida → Configuración → Vista previa) generados por `organizeModule`.
**Razón:** que el usuario aprenda una vez y use todas; y que las herramientas nuevas sean baratas de construir.
**Consecuencias:** los pasos no se ocultan de forma condicional; las plantillas son listas planas de bloques.

## ⏱️ ADR-007 — Progreso real y cancelación
**Decisión:** todas las operaciones cuentan sus unidades de antemano (páginas o imágenes) e informan avance real; todas son cancelables.
**Razón:** un porcentaje inventado no es confiable y las tareas pueden ser largas.
**Consecuencias:** los handlers rechazan con el mensaje de cancelación; los trabajos de Ghostscript de una llamada leen las líneas `Page N` (nunca usar `-q` ahí).

## 🕶️ ADR-008 — Testar rasteriza a propósito
**Decisión:** Testar convierte cada página en imagen y pinta los cuadros sobre los píxeles.
**Razón:** que el contenido tapado **no se pueda recuperar** del archivo exportado (un cuadro negro sobre texto vectorial no oculta nada).
**Consecuencias:** el PDF resultante no tiene texto seleccionable; la calidad depende del DPI elegido (por eso se ofrecen hasta 600 DPI y PNG sin pérdida).

## 💾 ADR-009 — Sesiones con avance guardado (Testar y Firmar)
**Decisión:** un motor común (`src/page-tool.js`) guarda cada sesión en `userData` de forma atómica y la autoguarda.
**Razón:** recuperar el trabajo tras un cierre accidental o un corte de luz.
**Consecuencias:** quedan páginas rasterizadas del documento original en `userData` hasta que la sesión se descarta (ver [06_SEGURIDAD.md](06_SEGURIDAD.md)).

## 🔑 ADR-010 — Firmas cifradas con contraseña
**Decisión:** las firmas se guardan en una bóveda cifrada con AES-256-GCM, clave derivada con scrypt, y se eliminan tras 5 contraseñas erróneas en 10 minutos.
**Razón:** la firma es un dato sensible; debe protegerse aunque alguien acceda a la carpeta de datos.
**Consecuencias:** si se olvida la contraseña hay que empezar de nuevo; la bóveda se bloquea por inactividad.

## 💎 ADR-011 — Valores por defecto sin pérdida de calidad
**Decisión:** 300 DPI y calidad 100 % por defecto en todas las herramientas que los ofrecen, con perfiles homogéneos (72/150/200/300/400/600 DPI; 100/75/50/25 %).
**Razón:** el usuario no debe degradar sus archivos por no cambiar una opción.
**Consecuencias:** los archivos pesan más por defecto; la reducción de peso es una elección explícita (Comprimir).

## 👁️ ADR-012 — Vista previa real con los mismos argumentos
**Decisión:** las vistas previas ejecutan el mismo proceso que el resultado final, mediante funciones constructoras de argumentos compartidas.
**Razón:** que lo que se ve sea lo que se obtiene (compresión incluida).
**Consecuencias:** hay un pequeño costo de procesamiento al ajustar opciones; las peticiones se serializan y se aplica una espera.

## 🔁 ADR-013 — Rotar no recomprime
**Decisión:** el PDF se gira con `pdf-lib` (solo cambia `/Rotate`); el JPG, cambiando únicamente su orientación EXIF; el PNG, en píxeles (sin pérdida).
**Razón:** girar no debe tocar la calidad ni el contenido. La versión anterior rasterizaba el PDF a 200 DPI.
**Consecuencias:** `pdf-lib` es la primera dependencia de ejecución; los PDF protegidos deben desbloquearse antes; un visor que ignore EXIF mostraría el JPG sin girar.

## 🖼️ ADR-014 — Miniaturas generadas por el proceso principal
**Decisión:** las miniaturas de las listas de imágenes se generan con ImageMagick (PNG reducido en carpeta temporal, con caché por archivo y fecha).
**Razón:** abrir decenas de fotos grandes directamente en la interfaz sería lento y consumiría mucha memoria; además HEIC o TIFF no se muestran en el navegador.
**Consecuencias:** hay archivos temporales; las miniaturas se piden de una en una.

## 🎨 ADR-015 — Quitar fondo solo por color
**Decisión:** Quitar fondo trabaja con colores de fondo (varios, con tolerancia) y un pincel de retoque; no usa IA.
**Razón:** mantener el producto ligero y sin dependencias; los fondos uniformes cubren la mayoría de los casos.
**Consecuencias:** no recorta siluetas sobre fondos complejos; el retoque a mano se aplica solo a la primera imagen de un lote.

## ↔️ ADR-016 — Dos modos de ancho: Contenedor y Canvas
**Decisión:** un selector en la cabecera alterna entre un ancho cómodo de lectura y todo el ancho con 2.5 % de margen; se recuerda la elección.
**Razón:** quien necesita ver mejor los visores puede ampliar el espacio sin perder la lectura cómoda para el resto.
**Consecuencias:** los visores y la columna de vista previa deben escalar con el ancho disponible.

## 🌿 ADR-017 — Flujo de Git
**Decisión:** commits directos a `main` y etiqueta por versión; rama solo para reestructuraciones grandes. Los archivos de contexto de trabajo no se suben.
**Razón:** historial simple y lineal para un proyecto mantenido por una persona.
**Consecuencias:** cada versión se etiqueta `vX.Y.Z`; el Release de GitHub es una decisión aparte.

## 🔎 ADR-018 — OCR con el Tesseract integrado en Ghostscript
**Decisión:** incluir OCR en la versión 3.1.0 usando los dispositivos `pdfocr8/24/32`, `ocr` y `hocr` de Ghostscript, que ya traen Tesseract.
**Razón:** se probó con Ghostscript 10.08: reconoce español con ñ y acentos y genera un PDF con texto buscable, **sin instalar nada más**. Solo hacen falta los archivos de idioma (`.traineddata`), que se incluyen en el instalador (`spa` y `eng`).
**Consecuencias:** hay que detectar que el Ghostscript instalado tenga esos dispositivos; el OCR vuelve a rasterizar la página a la resolución elegida (300 DPI por defecto); los idiomas adicionales son archivos de datos, no programas. *Reemplaza la decisión anterior de aplazar el OCR.* **Implementación (3.1.0):** Ghostscript lee los idiomas de una sola carpeta (`TESSDATA_PREFIX`), así que cada modelo tiene la suya en `userData/tessdata/<fast|best>` y los incluidos se copian ahí la primera vez; las imágenes se pasan a PDF con su resolución como densidad para no ampliarlas; el PDF reconocido se puede recomprimir con `pdfwrite`, que conserva la capa de texto.

## 🧰 ADR-019 — Solo Ghostscript e ImageMagick para las funciones nuevas
**Decisión:** toda función nueva se construye con Ghostscript e ImageMagick. La única excepción es `pdf-lib` (ya incluida), reservada a ediciones estructurales que **no deben reprocesar** el contenido del PDF: giro de páginas, reordenar, quitar y extraer páginas (Organizar páginas, desde 3.0.0) y metadatos.
**Razón:** mantener el producto ligero, sin dependencias nuevas que instalar ni mantener. Ghostscript reescribe el PDF completo al guardar, lo que alteraría el contenido; `pdf-lib` edita solo la estructura.
**Consecuencias:** cualquier dependencia nueva requiere una nueva decisión que justifique por qué no basta con los dos motores.

## 📝 ADR-025 — Texto estructurado aproximado para Markdown y HTML
**Decisión (3.8.3):** «Extraer texto» ofrece Markdown y HTML además de `.txt`. La estructura se reconstruye con reglas sobre el texto de `txtwrite` (`src/text-structure.js`): renglones repetidos **en la misma posición** arriba o abajo en al menos la mitad de las páginas, y que casi no aparecen en medio de ellas, se quitan (desde la 3.8.5); los renglones de un párrafo se unen salvo que el anterior cierre una oración y sea corto; son títulos las líneas cortas en mayúsculas (Libro, Título, Capítulo, Sección, Transitorios) y los apartados numerados cortos que no terminan en punto; son incisos los que empiezan con romanos (con Bis, Ter…), letras, números o viñetas; los artículos llevan su encabezado en negritas y las notas de reforma del DOF van aparte.
**Razón:** el uso principal es convertir leyes, normas y reportes a Markdown para leerlos o dárselos a una IA. Ghostscript no entrega la estructura del documento (el PDF casi nunca la trae etiquetada) y agregar una biblioteca de análisis de diseño contradice ADR-019.
**Consecuencias:** es una aproximación: en PDF con varias columnas, tablas o diseño libre puede marcar mal un título o unir dos párrafos; la interfaz lo dice. El `.txt` sigue siendo el texto tal cual. Markdown y HTML se guardan en UTF-8 sin BOM; el `.txt`, con BOM para el Bloc de notas.

## 🔤 ADR-024 — Archivos de fuente en Editar PDF con @pdf-lib/fontkit
**Decisión (3.7.1):** se agrega `@pdf-lib/fontkit` 1.1.1 (MIT, del mismo autor de `pdf-lib`, sin más dependencia que `pako`) para que el texto de Editar PDF use, además de las fuentes estándar, las fuentes TrueType u OpenType del equipo y las descargadas de Google Fonts. La fuente se incrusta solo con las letras usadas; antes se genera ese recorte y se vuelve a leer: si sale dañado (pasa con algunas fuentes, p. ej. Noto Sans o Great Vibes), se incrusta la fuente completa, y si tampoco se puede usar, el texto pasa a Helvetica y se avisa en el resultado. Se desactivan las ligaduras y formas contextuales, igual que en la vista previa.
**Razón:** las 14 fuentes estándar solo cubren WinAnsi: el griego, el cirílico o el chino salían como «?» y no había forma de usar la tipografía institucional. Es una biblioteca de JavaScript que va dentro de la app: no se instala aparte como Ghostscript o ImageMagick. *Excepción a ADR-019.*
**Consecuencias:** el instalador crece unos pocos MB. Con la fuente completa el PDF pesa más (cientos de KB) y algunos extractores de texto no recuperan bien lo escrito. Las colecciones `.ttc` y las fuentes WOFF no se admiten. Con un archivo de fuente, la negrita y la cursiva las da el archivo elegido (otra variante), no las casillas. Rellenar formulario sigue con Helvetica.

## ✏️ ADR-023 — Editar PDF sobre el original con pdf-lib y fuentes estándar
**Decisión (3.7.0):** el editor reutiliza el visor y las sesiones de Testar y Firmar (`registerPageTool` con `exportPdf` y el modo `items` de `core/page-editor.js`), pero guarda dibujando con `pdf-lib` sobre el PDF original: texto, rectángulos, elipses, líneas, flechas, resaltado (modo de fusión «multiplicar») e imágenes. Los elementos se guardan como fracciones de la página tal como se ve y una matriz de transformación los lleva al espacio sin girar del MediaBox, así que las páginas giradas se editan igual. El texto usa las 14 fuentes estándar del PDF (Helvetica, Times y Courier con sus variantes), que cubren el español sin incrustar archivos. El corrector tapa con el color del papel; con «borrado real», solo esa página se rasteriza a 200 DPI con las zonas pintadas y se le dibujan encima los elementos. Rellenar formularios también usa `pdf-lib` (con Helvetica para las apariencias) y puede aplanar.
**Razón:** ni Ghostscript ni `pdf-lib` permiten editar el texto existente en su sitio; tapar y escribir encima, conservando el resto del PDF intacto y el texto nuevo como texto, es lo más útil sin un motor de edición (MuPDF obligaría a una licencia AGPL y a una dependencia grande). Incrustar fuentes del sistema o de Google Fonts requiere `@pdf-lib/fontkit`: se resolvió en ADR-024.
**Consecuencias:** un carácter fuera del juego WinAnsi (por ejemplo, chino) se cambia por «?» y se avisa. Una página con borrado real pierde su texto seleccionable (se avisa en la opción y en el resultado). Tapar sin borrado real deja el texto original debajo, recuperable con un extractor de texto.

## 📤 ADR-022 — Extraer imágenes de un PDF sin reprocesarlo
**Decisión (3.6.0):** las imágenes incrustadas se leen con `pdf-lib` (recursos de cada página y de los formularios anidados) y se decodifican con el `zlib` de Node, sin dependencias nuevas: las JPEG (`DCTDecode`) se guardan tal cual y las comprimidas con Flate o sin comprimir se pasan a píxeles (predictor PNG, 1 a 16 bits, gris, RGB, CMYK, ICC y paletas, con su máscara de transparencia) y ImageMagick las escribe en PNG. El texto se extrae con el dispositivo `txtwrite` de Ghostscript. Comparar imágenes usa una máscara de diferencia por canal (`-compose difference`, umbral y apertura morfológica) en lugar de `magick compare`. Se amplía así la excepción de `pdf-lib` de ADR-019, ahora también para leer.
**Razón:** Ghostscript no tiene un dispositivo que entregue las imágenes originales (solo rasteriza páginas) y rasterizar perdería la resolución y recomprimiría las fotos. `magick compare` termina con código 1 cuando las imágenes difieren, que el ejecutor de procesos trataría como error, y marca como diferencias el ruido de volver a guardar un JPG.
**Consecuencias:** no se extraen las imágenes «inline» del contenido de página (suelen ser diminutas) ni las codificadas como fax (CCITT), JBIG2 o LZW, ni los espacios de color Lab, Separation o DeviceN: se cuentan como no compatibles. Un PDF cifrado se descarta con el aviso de desbloquearlo. Una imagen usada en varias páginas se guarda una sola vez, con el número de la primera página donde aparece.

## 📐 ADR-021 — Maquetación de PDF con pdf-lib
**Decisión (3.4.0):** páginas por hoja y cuadernillo incrustan cada página como objeto de formulario (`embedPages`) y la dibujan escalada en su celda; márgenes y tamaño ajustan MediaBox y CropBox (y escalan con `page.scale`). Ghostscript solo mide el contenido (`-sDEVICE=bbox -dUseCropBox`) y dibuja las vistas previas. Se amplía así la excepción de `pdf-lib` de ADR-019.
**Razón:** con Ghostscript habría que rasterizar o recurrir a PostScript; con `pdf-lib` el contenido sigue siendo vectorial y el texto seleccionable, sin dependencias nuevas.
**Consecuencias:** en las hojas de Páginas por hoja no se conservan enlaces ni campos de formulario (sí en Márgenes y tamaño). Se pasa explícito el recuadro visible al incrustar, porque `pdf-lib` asume un MediaBox con origen en (0, 0), y se aplica el `/Rotate` de cada página al dibujarla. Recortar márgenes oculta lo recortado pero no lo borra.

## 🕵️ ADR-020 — Privacidad sin recomprimir y sin dejar copias
**Decisión (3.3.0):** los metadatos de los JPG y WebP se quitan editando sus bloques (segmentos del JPG, bloques RIFF del WebP), sin decodificar la imagen: todo, conservando el perfil de color y un EXIF mínimo con la orientación, o solo el directorio GPS, que se pone a cero en su sitio. Los demás formatos pasan por ImageMagick; HEIC se guarda como JPG porque ImageMagick no lo escribe (falla sin dar error). Los metadatos de PDF se editan con `pdf-lib` y, al guardar, se eliminan los objetos a los que ya no llega nada desde el catálogo ni desde Info. Aplanar usa Ghostscript (`pdfwrite` con `-dPrinted=false` y `/PreserveAnnotTypes [/Link]`).
**Razón:** quitar datos no debe costar calidad, y `pdf-lib` conserva todos los objetos que lee: sin la limpieza, el Info o el XMP anteriores seguirían dentro del archivo aunque nadie los usara. Ghostscript ya dibuja la apariencia de campos y anotaciones al escribir el PDF; la lista de tipos conservados mantiene vivos los enlaces.
**Consecuencias:** las vistas previas añadidas tras el fin de imagen de algunos teléfonos se descartan (pueden llevar su propia ubicación). En PNG, ImageMagick guarda cada etiqueta EXIF como texto y `-strip` descartaría el perfil de color, así que las etiquetas se retiran una a una. Editar los metadatos retira el XMP, por lo que un PDF/A deja de cumplir el estándar (se avisa). Aplanar reescribe el PDF con Ghostscript.
