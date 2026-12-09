# 🧪 PLAN DE PRUEBAS

> [!NOTE]
> Define qué significa que algo **funciona**. Hoy el proyecto no tiene pruebas automáticas: este plan es la lista de comprobación manual que se recorre **antes de publicar cada versión**. Al terminar una tarea, recorrer al menos su apartado y el de regresión.

## ℹ️ Cómo usarlo

1. Preparar una carpeta de pruebas con: PDFs de 1, 3 y 10 páginas (uno con texto, uno escaneado, uno protegido), imágenes PNG, JPG (con y sin EXIF), WebP, HEIC y SVG, y una imagen vertical entre varias horizontales.
2. Probar siempre con una carpeta de salida nueva para detectar archivos a medias.
3. Marcar cada punto; lo que falle se registra en [09_MEMORIA.md](09_MEMORIA.md) y se corrige antes de publicar.

---

## 🚀 1. Arranque e instalación

- [ ] La pantalla de inicio detecta Ghostscript e ImageMagick instalados y permite entrar.
- [ ] Sin alguna de las dos: ofrece instalar; el instalador se abre con permisos de administrador.
- [ ] Tras instalar ambas, la validación las marca como instaladas (**regresión 2.2.3**).
- [ ] Si la validación falla tras instalar, aparece el aviso con el botón «Reiniciar aplicación», que reinicia y las detecta.
- [ ] «Continuar sin instalar» permite entrar sin las herramientas y las funciones afectadas avisan.
- [ ] La barra de estado de herramientas de la cabecera refleja el estado real.
- [ ] El menú de cada categoría muestra cuatro temas (PDF: Organizar, Convertir, Editar y Seguridad; imágenes: Convertir, Editar, Crear y Seguridad) con todas sus herramientas (25 y 21) (3.8.1).
- [ ] Al abrir varias veces una herramienta y volver a entrar a la categoría, pasa al principio de su tema; mientras el menú está a la vista no se mueve; el orden se conserva al reiniciar y «Restablecer el orden original» (Ayuda, F1) lo regresa (3.8.2).
- [ ] Extraer texto en Markdown y en HTML de una ley o una NOM: títulos, artículos, incisos y notas de reforma reconocibles, sin el encabezado que se repite en cada página; el HTML abre en el navegador (3.8.3).
- [ ] Editar PDF: el panel de propiedades está debajo de las herramientas; las muestras cambian el color del elemento seleccionado (una de relleno activa el relleno); una flecha trazada de derecha a izquierda apunta a la izquierda y sus extremos se arrastran; el PDF guardado se ve igual que el editor (3.9.0).
- [ ] Base común (3.10.1): en 1366×768 la vista previa se ve sin desplazar tanto; el progreso muestra porcentaje y Cancelar; el resultado dice la carpeta; arrastrar un archivo no admitido avisa; con Tab se recorre todo con foco visible; el indicador de ImageMagick y Ghostscript abre Actualizar con Enter.
- [ ] Crear formulario (3.10.0): colocar respuesta corta, larga, casilla, dos botones de opción única y una lista; guardar; abrir el resultado en Rellenar formulario, en el navegador y en Acrobat; llenar y guardar. Los botones del mismo grupo se excluyen entre sí.
- [ ] Editar PDF (3.9.1): el texto se escribe directo en su recuadro; N, C y los cuatro íconos de alineación funcionan y el justificado sale igual en el PDF; el corrector muestra solo sus opciones; una sesión guardada en 3.9.0 se abre igual.
- [ ] Al girar una firma, el recuadro punteado, las esquinas y la bolita giran con ella; al agrandarla desde una esquina, la opuesta no se mueve (3.8.3).
- [ ] **Actualizar** muestra ImgPDF Toolbox con su versión; «Buscar actualizaciones» informa de la app, ImageMagick y Ghostscript, y si hay una versión nueva de la app ofrece «Descargar ImgPDF Toolbox» (3.8.0).

## 🧱 2. Estructura general (todas las herramientas)

- [ ] Los pasos aparecen en orden: Archivos → Carpeta de salida → Configuración → Vista previa.
- [ ] Textos homogéneos: «Seleccionar PDF/PDFs/imagen/imágenes» y «Seleccionar carpeta».
- [ ] Seleccionar y arrastrar y soltar (varios archivos a la vez; desde el Explorador).
- [ ] El botón de acción se habilita solo con archivos y carpeta de salida válidos.
- [ ] Progreso real (archivo en curso y páginas) y botón **Cancelar** que detiene sin dejar archivos a medias.
- [ ] El resultado muestra éxito y errores por archivo, con «Abrir carpeta de salida».
- [ ] La configuración de cada herramienta se recuerda al volver a abrirla.
- [ ] Los atajos «Ir a … PDF/imagen» abren la herramienta homóloga de la otra categoría (Rotar, Marca de texto, Marca de imagen, Comprimir, PDF ↔ IMG, Testar).

## 💎 3. Resolución y calidad

- [ ] Todas las herramientas con DPI ofrecen 72, 150, 200, 300, 400 y 600, con 300 seleccionado en una instalación nueva.
- [ ] Todas las de calidad ofrecen 100, 75, 50 y 25 %, con 100 % seleccionado en una instalación nueva.
- [ ] Cada perfil muestra su explicación debajo.
- [ ] Una configuración guardada con valores antiguos (p. ej. 95 o 85) se ajusta al valor más cercano sin romper.
- [ ] PNG a 100 % no pierde calidad; JPG a 100 % usa la máxima calidad.

## 📄 4. Herramientas PDF

| Herramienta | Comprobar |
|---|---|
| **PDF → IMG** | PNG y JPG; DPI y fondo; un PDF de varias páginas genera una imagen por página |
| **Unir** | Orden exacto, reordenar con flechas y arrastre |
| **Separar** | Una página por archivo, bloques de N y rangos (`1-5, 8, 10-12`); cuenta bien las páginas; rechaza página 0, rangos invertidos y páginas fuera del documento |
| **Organizar páginas** | Miniaturas de todas las páginas; seleccionar (clic y Mayús+clic), mover con flechas, arrastre y Ctrl+← / Ctrl+→, girar (botón y R), quitar (botón y Supr); «Todas, en este orden» y «Solo las seleccionadas»; el resultado conserva texto seleccionable y peso; un PDF protegido muestra aviso |
| **Comprimir** | Los 6 perfiles; el resultado pesa menos y se abre; un PDF con imágenes de baja resolución no se amplía |
| **Foliar** | Vista previa fiel; prefijo, consecutivo y sello de recibido con fecha; fuente y peso |
| **Marca de texto / de imagen** | Vista previa fiel; mosaico, ángulo, opacidad, posición; navegar entre páginas |
| **Rotar** | Todas / pares / impares; el PDF conserva texto seleccionable y peso; vista previa coincide con el resultado |
| **Desbloquear** | Quita restricciones; abre con contraseña conocida |
| **Bloquear** (antes Proteger) | Sin contraseña de permisos o con las dos iguales no deja ejecutar; con contraseña de apertura el PDF la pide; los permisos desmarcados se respetan en el lector |
| **OCR** | Prueba con la primera página; PDF con texto buscable que se ve igual al original; `.txt`; «PDF y texto»; varios idiomas; el buscador de idiomas muestra la lista completa al hacer clic, filtra al escribir sin distinguir acentos («nahuatl» lleva a la escritura latina) y descarga con clic o con Enter; un idioma ya instalado no aparece en la lista; una escritura completa (`script/…`) se descarga y funciona; descargar el modelo preciso; imagen escaneada desde la categoría de imágenes; un PDF protegido avisa; un Ghostscript sin OCR muestra el aviso y no deja ejecutar |
| **Metadatos (PDF)** | El panel muestra título, autor, programas, fechas y XMP de cada PDF y resume el lote; «Borrar todo» deja el PDF sin Info ni XMP y sin restos en el archivo; «Editar» sin cambios no deja ejecutar, aplica solo los campos marcados y un campo vaciado quita el dato; con varios PDFs solo se rellenan los valores comunes; aviso de PDF/A; un PDF protegido da el aviso |
| **Aplanar** | El panel cuenta campos y anotaciones por tipo; «Formularios y anotaciones» deja solo los enlaces; «Solo formularios» conserva las demás anotaciones; lo rellenado (texto y casillas) se ve igual tras aplanar; un PDF sin nada que aplanar lo indica |
| **Editar PDF** | Texto (fuente, tamaño, color, negrita, cursiva, alineación) seleccionable en el resultado; fuentes del equipo y de Google Fonts (descargar desde el panel) se ven igual en el visor y en el PDF, con griego o cirílico si la fuente los tiene; una fuente que no se puede incrustar pasa a Helvetica con aviso; corrector con color tomado de la página; «borrado real» quita el texto tapado y avisa; imágenes con proporción; rectángulo, elipse, línea, flecha y resaltado; páginas giradas 90/180/270° quedan igual que en el visor; deshacer, rehacer, copiar a todas las páginas y recuperación del avance |
| **Rellenar formulario** | Campos por página (texto de una y varias líneas, casillas, opciones, listas desplegables y múltiples); acentos, ñ y ¿ ¡; caracteres fuera de la fuente se avisan por campo; aplanar deja 0 campos con el texto visible; PDF sin campos remite a Editar PDF |
| **Organizar: insertar** | Página en blanco con el tamaño de la vecina y páginas de otro PDF después de la última seleccionada (o al final); el texto de las páginas insertadas se conserva |
| **Buscador y Ayuda** | Ctrl+K filtra sin acentos y abre con Enter; Esc cierra; F1 abre la Ayuda; Alt+← vuelve; «Buscar actualizaciones» consulta GitHub al pulsarlo; al abrir la app también lo revisa (activado por omisión, se apaga en Ayuda) y, si hay versión nueva, la cabecera muestra «(nueva versión disponible)», que lleva a Actualizar (3.8.4) |
| **Extraer imágenes** | El panel cuenta imágenes, JPEG, otras, pequeñas y no compatibles; las JPEG salen idénticas byte a byte; una imagen repetida en varias páginas sale una vez; PNG con transparencia (SMask) conserva el canal alfa; «Todo en PNG»; un PDF sin imágenes da un aviso que remite a «PDF → IMG»; PDF protegido se descarta con aviso |
| **Extraer texto** | `.txt` en UTF-8 con BOM (acentos, ñ, ¿ ¡); páginas rotuladas o un archivo por página; un PDF sin texto avisa que use OCR; PDF protegido se descarta con aviso |
| **Páginas por hoja** | 2, 4, 6, 9 y 16 por hoja; orientación elegida sola; tamaños original, A4, Carta, Oficio y A3; márgenes; por filas y por columnas; marco; páginas giradas y apaisadas caben derechas; cuadernillo con 7 páginas → caras (blanco, 1), (2, 7), (6, 3), (4, 5); navegación de la vista previa; texto seleccionable en el resultado |
| **Márgenes y tamaño** | Recortar deja el margen elegido alrededor del contenido (también en páginas giradas y con MediaBox desplazado); una página en blanco no cambia; Cambiar tamaño respeta la orientación de cada página y centra; Agregar margen crece la página sin achicar el contenido; los enlaces siguen funcionando |
| **Versión visible** | Splash, cabecera y pie muestran la versión de `package.json` |
| **Grises / B y N** | Escala de grises: sin color y con texto seleccionable; Blanco y negro: 1 bit a la resolución elegida |
| **Estándares** | Convierte a PDF/A, PDF/X, PDF/UA, PDF/E y el resultado abre |
| **Todas (PDF protegido)** | Un PDF con contraseña de apertura da el aviso «desbloquéalo primero» y no genera una página en blanco |
| **Testar** | Dibujar, mover, redimensionar, deshacer, copiar a todas las páginas; **el texto bajo el cuadro no es recuperable**; color de cuadro (negro por defecto y botón «Negro (predeterminado)»); avance guardado y recuperación tras cerrar |
| **Flujo de firma** | Un solo PDF, uno por página, por rangos; nombres `pp-001`, `pp-003`… |
| **Firmar** | Dibujar y cargar PNG con transparencia; guardar con nombre; contraseña segura (reglas marcadas al escribir); cambiar contraseña; bóveda con contraseña débil pide cambiarla antes de usar las firmas; 5 intentos fallidos eliminan las firmas; colocar, mover, redimensionar y girar (el PDF sale igual que el visor); la siguiente firma toma el último tamaño y giro sin cambiar las ya colocadas; exportar completo, por bloques y por rangos (`1-2, 4` da dos PDF y omite la página 3) |

## 🖼️ 5. Herramientas de imagen

| Herramienta | Comprobar |
|---|---|
| **IMG → PDF** | Original (sin pérdida) y niveles; un PDF por imagen, uno solo o por rangos; miniaturas reordenables con flechas y arrastre |
| **Convertir** | Todos los formatos; calidad, modo sin pérdida, fondo de la transparencia, metadatos, tamaños de ICO; vista previa con peso antes/después |
| **Recortar** | 8 asas, dibujar, valores numéricos, proporciones y orientación; zoom; salida original o comprimida |
| **Redimensionar** | Píxeles, porcentaje, lado mayor; con y sin proporción; «no ampliar»; la miniatura muestra el tamaño final correcto |
| **Comprimir** | Los 4 niveles; PNG reduce colores según nivel; omite lo que no se puede reducir |
| **Quitar fondo** | Esquina automática; varios colores (gotero y selector HEX/RGB/HSL); «Desde los bordes» y «Todo el color»; tolerancia; suavizado; pincel restaurar y borrar con deshacer; el retoque solo afecta a la primera imagen |
| **Voltear** | Espejo y volteo; JPG con orientación EXIF sin recomprimir (datos de imagen idénticos); PNG en píxeles; llega con los archivos desde Rotar y viceversa |
| **Ajustes de color** | Brillo, contraste y saturación (deslizador y número); gris y sepia (la saturación se desactiva); sin cambios no deja ejecutar; «Restablecer»; «Antes / Después» |
| **Nitidez y ruido** | Enfocar, suavizar y reducir ruido en baja, media y alta; «Antes / Después» |
| **Metadatos y GPS** | El panel muestra ubicación (resaltada), fecha, cámara, número de serie y autor de cada foto y cuenta cuántas tienen GPS; «Todos los metadatos» en JPG: píxeles idénticos, se conservan orientación y perfil de color; «Solo la ubicación» en JPG conserva fecha y cámara; PNG conserva el perfil de color; WebP (con y sin pérdida) sin recomprimir y con píxeles idénticos; HEIC sale como JPG |
| **Collage** | Al menos 2 imágenes; orden de la lista; columnas automáticas y fijas; «Completa» y «Rellenar la celda»; hoja de contactos con nombres; fondos (transparente en PNG, blanco en JPG); imágenes verticales, horizontales y de distinto tamaño |
| **Mosaicos** | Atajos y columnas × filas a mano; la vista previa marca los cortes; piezas numeradas de izquierda a derecha y de arriba abajo; no sobrescribe piezas existentes |
| **GIF animado** | Al menos 2 imágenes; duración, «Siempre» y «Una vez»; tamaños; imágenes de otra forma se centran sobre el fondo; GIF y WebP animado; la vista previa se reproduce |
| **Marco y esquinas** | Sin opciones no deja ejecutar; borde con el selector de color; esquinas y sombra transparentes (JPG pasa a PNG) o sobre blanco; «Antes / Después» |
| **Comparar** | Al menos 2 imágenes; idénticas dan 0 %; un cambio pequeño se marca en rojo sin el ruido de recompresión del JPG en «Normal»; tamaños distintos se escalan y se avisa; «Las dos y diferencias»; la vista previa usa las dos primeras |
| **Juego de iconos** | Sin ningún uso marcado no deja ejecutar; `favicon.ico` con 16, 32 y 48 px y `app-windows.ico` con 7 tamaños; `apple-touch-icon` e `ios-1024` sin transparencia; SVG de origen se copia como `icon.svg`; ajustar o recortar, fondo y margen; vista previa en círculo y a tamaño real |
| **Rotar** | PNG sin pérdida; JPG sin recomprimir (los datos de imagen no cambian; se ve girado en visor y navegador); la miniatura intercambia ancho y alto con 90° y 270° |
| **Testar / Marcas** | Igual que sus equivalentes de PDF |

## 🧩 6. Listas de imágenes en miniatura

- [ ] Aparecen miniatura, nombre, tamaño en píxeles y peso de cada imagen (también HEIC, TIFF y SVG).
- [ ] Una imagen vertical entre horizontales (o al revés) queda resaltada con su etiqueta.
- [ ] La × quita una imagen; con muchas imágenes la lista se desplaza.
- [ ] Con 30 imágenes grandes la ventana no se bloquea.
- [ ] En Redimensionar y Rotar, el tamaño final se actualiza al cambiar las opciones.

## 🔍 7. Vistas previas y zoom

- [ ] Las de salida (marcas, foliado, Convertir, Redimensionar, Comprimir, Rotar, Quitar fondo) se actualizan solas al cambiar opciones y muestran aviso mientras se genera.
- [ ] Mismo alto mínimo y máximo en marcas, Quitar fondo, Recortar, Testar y Firmar; títulos «Vista previa del resultado» y «Área de trabajo».
- [ ] Zoom `−` `+` `Restablecer` funciona en todas; el gotero y las asas siguen siendo exactos con zoom.
- [ ] Sin archivo, la vista previa lo indica (o usa una hoja de muestra donde corresponde).

## ↔️ 8. Ancho de la aplicación y responsive

- [ ] El selector Contenedor / Canvas cambia el ancho y se recuerda al reiniciar.
- [ ] Canvas deja un margen lateral de 2.5 % y los visores aprovechan el ancho.
- [ ] Probar en: **820 px** (mínimo), **1140 px**, **1440 px**, **1920 px** y Canvas en pantalla grande.
- [ ] Los grupos de opciones se reacomodan sin desbordarse; la columna de vista previa pasa debajo cuando falta espacio.

## 📦 9. Empaquetado

- [ ] `npm run build` termina sin errores.
- [ ] Si falta una dependencia en `node_modules`, `npm run build` se detiene antes de empaquetar (`prebuild`, 3.8.0) y el instalador abre sin el error «Cannot find module».
- [ ] El instalador instala, abre y la aplicación funciona sin Node ni el repositorio (incluye `src/` y `pdf-lib`).
- [ ] Los instaladores de Ghostscript e ImageMagick incluidos se ejecutan desde la aplicación instalada.
- [ ] El icono aparece correcto en el menú Inicio, en Aplicaciones y en la barra de tareas.
- [ ] Desinstalar elimina la aplicación.

## 🔁 10. Regresión (corregido anteriormente)

- [ ] La validación de Ghostscript tras instalar ya no falla (ruta de Program Files).
- [ ] Rotar un PDF **no** rasteriza ni pierde texto.
- [ ] Las herramientas con zonas de imágenes soltando varios archivos a la vez cargan todos.
- [ ] ImageMagick se detecta tras instalarlo desde la app, sin reiniciar el equipo (2.3.1).
- [ ] Separar PDF cuenta todas las páginas de un PDF de varias (2.3.2).

---

## 🚢 11. Lista de publicación

Se recorre **una vez por versión**, después de las pruebas anteriores y antes de anunciar la versión.

**Funcionalidad**
- [ ] Las tareas de la versión están completas y probadas.
- [ ] Los apartados 1 a 10 de este plan pasan (incluida la regresión).
- [ ] Estados de carga, vacío y error revisados en lo nuevo.

**Interfaz**
- [ ] Probada en 820 px, 1140 px, 1440 px, 1920 px y en modo Canvas.
- [ ] Teclado y foco visibles en los controles nuevos.

**Seguridad**
- [ ] Sin archivos privados en lo que se sube (`git diff --cached --name-only`).
- [ ] Entradas nuevas validadas en el proceso principal.
- [ ] Riesgos nuevos anotados en [06_SEGURIDAD](06_SEGURIDAD.md).

**Código**
- [ ] La sintaxis de todos los archivos pasa la revisión.
- [ ] `npm run build` termina sin errores.

**Entrega**
- [ ] Número de versión subido en `package.json`; README y `docs/` actualizados ([09_MEMORIA](09_MEMORIA.md) incluida).
- [ ] Commit directo a `main`, etiqueta `vX.Y.Z` creada y subida.
- [ ] Instalador generado e **instalado desde cero** en un equipo limpio, y probado.
- [ ] Notas de la versión escritas y Release publicado (decisión del autor).

---

## 🤖 Pruebas automáticas (futuro)

La lógica que no depende de Electron se puede probar con `node --test`:

- `src/background-removal.js` — construcción de argumentos, varios colores, trazos.
- `src/lossless-rotate.js` — orientación EXIF, JPG con y sin EXIF, comparación con ImageMagick.
- Conversiones de color de `core/color-picker.js` (HEX ↔ RGB ↔ HSL).
