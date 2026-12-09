<div align="center">

# 🗃️ ImgPDF Toolbox

**Convierte, organiza y protege tus PDFs e imágenes — todo en tu equipo, sin subir nada a internet.**

[![Versión](https://img.shields.io/github/v/tag/enfcarloseligio/ImgPDF-Toolbox?label=versi%C3%B3n&color=0A66C2)](https://github.com/enfcarloseligio/ImgPDF-Toolbox/tags)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-06B6D4)](LICENSE)
![Plataforma: Windows](https://img.shields.io/badge/plataforma-Windows-0F172A)
![Electron](https://img.shields.io/badge/Electron-33-475569)
![Privacidad](https://img.shields.io/badge/privacidad-100%25%20local-16A34A)
![Motores](https://img.shields.io/badge/motores-Ghostscript%20%2B%20ImageMagick-06B6D4)
![Documentación](https://img.shields.io/badge/documentaci%C3%B3n-en%20espa%C3%B1ol-F59E0B)

[✨ Características](#-características) · [🧰 Herramientas](#-herramientas) · [📸 Capturas](#-capturas) · [📥 Instalación](#-instalación) · [🔧 Desarrollo](#-desarrollo) · [🧭 Hoja de ruta](#-hoja-de-ruta) · [📖 Guía de usuario](docs/guia/herramientas-pdf.md) · [📚 Documentación](#-documentación)

![Pantalla de inicio de ImgPDF Toolbox](docs/img/inicio.png)

</div>

> [!IMPORTANT]
> 🔒 **Tus archivos nunca salen de tu computadora.** Suite de escritorio ligera y de código abierto para convertir, manipular y optimizar **PDFs e imágenes**. Todo el procesamiento ocurre en tu equipo con [Ghostscript](https://www.ghostscript.com) e [ImageMagick](https://imagemagick.org). Sin cuentas, sin servidores y sin telemetría.

## 🧠 Cómo funciona

```mermaid
flowchart LR
  A["📂 Tus archivos<br/>PDF e imágenes"] --> B["🗃️ ImgPDF Toolbox"]
  B --> C["📄 Ghostscript<br/>(PDF)"]
  B --> D["🖼️ ImageMagick<br/>(imágenes)"]
  C --> E["📁 Tu carpeta<br/>de salida"]
  D --> E
```

---

## ✨ Características

### 🧭 Flujo de trabajo

- 📊 **Progreso real:** cada operación muestra el archivo en curso y cuántas páginas lleva procesadas del total, con opción de cancelar.
- 🗂️ **Menú por temas:** las herramientas de cada categoría se agrupan en cuatro temas (en PDF: Organizar, Convertir, Editar y Seguridad), de lo más usado a lo menos usado, y, con una herramienta abierta, el menú se compacta en una barra.
- 🎯 **Menú a tu medida:** dentro de cada tema, las herramientas que más abres pasan a la izquierda; el orden se guarda solo en tu equipo y se restablece en Ayuda (F1).
- 🪜 **Flujo uniforme:** todas las herramientas siguen el mismo orden (archivos → carpeta de salida → configuración → vista previa) y una barra de acción siempre visible.
- 🖱️ **Arrastrar y soltar con posición:** suelta archivos donde quieras insertarlos en la lista; también puedes reordenarla con el asa o las flechas.
- 🧩 **Opciones que aprovechan el ancho:** los grupos de opciones se acomodan en la misma fila y se reacomodan al achicar la ventana.
- ↔️ **Contenedor o Canvas:** un selector en la cabecera alterna entre un ancho cómodo de lectura y todo el ancho de la ventana (con un pequeño margen lateral) para ver mejor los visores; se recuerda entre sesiones.
- 💾 **Configuración recordada** por herramienta y última carpeta de salida.
- 🏷️ **Versión a la vista:** la versión de la aplicación aparece en la pantalla de inicio, junto al título y en el pie.
- 🔎 **Buscador de herramientas (Ctrl+K):** escribe parte del nombre o de lo que quieres hacer y abre la herramienta con Enter.
- ❓ **Ayuda (F1):** atajos de teclado, versión, enlaces a la documentación y botón para **buscar actualizaciones** en GitHub. Al abrir, la app también lo revisa y, si hay una versión nueva, lo indica en gris junto a su versión en la cabecera; esa revisión se puede apagar en la Ayuda.

### 💎 Calidad y vistas previas

- 🎚️ **Calidad sin pérdida cuando la necesitas:** todas las herramientas con resolución ofrecen 72, 150, 200, 300, 400 y 600 DPI, y las de calidad 100, 75, 50 y 25 %, con 300 DPI y 100 % por defecto. IMG → PDF puede conservar los píxeles exactos de la imagen, PDF → IMG permite elegir la calidad del JPG y el recorte puede guardarse con la calidad original.
- 🔍 **Vista previa real** de marcas de agua y foliado: la página de tu archivo con la marca aplicada con el mismo proceso que el resultado final, con navegación entre páginas.
- 👁️ **Vista previa del resultado** también en Convertir, Redimensionar, Comprimir imágenes y Rotar: se aplica el mismo proceso a la primera imagen y se ve el formato, el tamaño y el peso antes y después.
- 🖼️ **Imágenes en miniatura:** las listas de imágenes muestran miniaturas con su tamaño y peso, y el tamaño final al redimensionar o rotar; si mezclas horizontales y verticales, las minoritarias se resaltan. Se reordenan con flechas o arrastrando.
- 🔄 **Rotar y voltear sin recomprimir:** el PDF conserva su contenido y el JPG sus datos intactos (cambia solo su orientación).
- 🕵️ **Revisa antes de compartir:** las herramientas de privacidad muestran primero lo que guarda cada archivo (ubicación de una foto, autor de un PDF, campos de un formulario) y después lo quitan.

### 🛠️ Herramientas destacadas

- 🪄 **Quitar fondo avanzado:** varios colores de fondo (gotero o selector HEX, RGB y HSL), tolerancia y un pincel para restaurar o borrar a mano.
- ✂️ **Edición de imágenes:** convierte entre formatos, recorta con un editor visual y proporciones estándar, redimensiona y comprime.
- 🔁 **Flujo de firma en un paso:** convierte un PDF a imágenes y lo vuelve a armar en PDF —junto, por página o por rangos— con el formato y la resolución que elijas.
- ✍️ **Firmar con firmas protegidas:** dibuja o carga tu firma, guárdala cifrada con contraseña y colócala con un clic sobre el PDF, con visor y avance guardado.
- ⬛ **Testar con avance guardado:** oculta datos con cuadros (negro puro por defecto, con color a elegir) sobre un visor; el trabajo se guarda solo para retomarlo tras un cierre inesperado.
- 🔤 **Tipografías propias:** fuentes del sistema o del catálogo de Google Fonts para marcas de texto y folios.
- 🩺 **Dependencias asistidas:** detecta ImageMagick y Ghostscript y ofrece instalarlos. La pantalla **Actualizar** comprueba si hay versiones nuevas de ImageMagick, de Ghostscript y de la propia ImgPDF Toolbox.

---

## 🧰 Herramientas

> [!TIP]
> 📖 **¿Cómo se usa cada una?** La [guía de usuario](docs/guia/herramientas-pdf.md) explica paso a paso todas las herramientas: [📄 Herramientas PDF](docs/guia/herramientas-pdf.md) · [🖼️ Herramientas de imágenes](docs/guia/herramientas-imagenes.md). Cada nombre de las tablas lleva a su página.

### 📄 Herramientas PDF

El menú agrupa las herramientas en cuatro temas, de lo más usado a lo menos usado: **Organizar**, **Convertir**, **Editar** y **Seguridad**.

| Grupo | Herramienta | Qué hace |
|---|---|---|
| 🗂️ Organizar | 🔗 [**Unir PDFs**](docs/guia/pdf/unir-pdfs.md) | Fusiona varios documentos en el orden exacto que definas. |
| 🗂️ Organizar | ✂️ [**Separar PDF**](docs/guia/pdf/separar-pdf.md) | Una página por archivo, bloques de N páginas o rangos personalizados (`1-5, 8, 10-12`), validados contra el total de páginas. |
| 🗂️ Organizar | 🧩 [**Organizar páginas**](docs/guia/pdf/organizar-paginas.md) | Muestra las páginas en miniaturas para reordenarlas (arrastrando, con flechas o con el teclado), girarlas o quitarlas, **insertar páginas en blanco o de otro PDF**, y guarda todas en el nuevo orden o solo las seleccionadas. Las páginas se copian sin reprocesar, sin perder calidad. |
| 🔄 Convertir | 🖼️ [**PDF → IMG**](docs/guia/pdf/pdf-a-imagenes.md) | Exporta cada página como PNG o JPG con resolución (DPI), calidad JPG y fondo configurables. |
| 🔄 Convertir | 🖼️ [**Extraer imágenes**](docs/guia/pdf/extraer-imagenes.md) | Guarda las fotos, logotipos y escaneos incrustados en el PDF, en su resolución original y cada uno una sola vez aunque se repita: las JPEG tal cual están dentro (sin recomprimir) y las demás como PNG, con su transparencia. El panel cuenta las imágenes de cada PDF antes de procesar; las de menos de 50 px se pueden omitir. |
| 🔄 Convertir | 📝 [**Extraer texto**](docs/guia/pdf/extraer-texto.md) | Guarda el texto de un PDF digital o ya pasado por OCR como `.txt`, **Markdown** o **HTML**, en un archivo o uno por página. En Markdown y HTML reconstruye títulos, párrafos, incisos y artículos y quita los encabezados repetidos: ideal para pasar leyes y normas a Markdown. Avisa si un PDF casi no tiene texto (un escaneo) y sugiere el OCR. |
| 🔄 Convertir | 🔎 [**OCR**](docs/guia/comunes/ocr.md) | Reconoce el texto de PDFs escaneados y genera un PDF que se ve igual pero con texto buscable y seleccionable, un `.txt` o ambos. Idiomas a elegir: español e inglés incluidos y cualquiera de los 123 idiomas y 37 escrituras de Tesseract, que se buscan y descargan desde la app, modelo rápido o preciso, 150–600 DPI, grises o color, compresión que conserva el texto y una prueba con la primera página antes de procesar todo. |
| 🔄 Convertir | 🗜️ [**Comprimir**](docs/guia/pdf/comprimir-pdf.md) | Reduce el peso con seis perfiles de resolución (72, 150, 200, 300, 400 y 600 DPI: pantalla, digital, estándar, impresión, alta definición y máxima). Nunca amplía las imágenes. |
| 🔄 Convertir | ◐ [**Grises / B y N**](docs/guia/pdf/grises-y-blanco-y-negro.md) | Escala de grises que conserva el texto y los vectores, o blanco y negro puro (1 bit) a la resolución elegida, ideal para escaneos ligeros. |
| 🔄 Convertir | 📑 [**Estándares**](docs/guia/pdf/estandares-pdf.md) | Convierte a PDF/A-1b, 2b, 3b y 4, PDF/X-1a y X-3, PDF/UA-1 y PDF/E-1. |
| ✏️ Editar | ✏️ [**Editar PDF**](docs/guia/pdf/editar-pdf.md) | Agrega sobre las páginas **texto** (Helvetica, Times, Courier, las fuentes de tu equipo o de Google Fonts, con tamaño, color, negrita, cursiva y alineación), **correcciones** (tapa con blanco, negro, `#202020`, el color del papel o el que elijas y escribe encima; con «borrado real», lo tapado desaparece del archivo), **imágenes**, rectángulos, elipses, líneas, flechas y **resaltado**, con colores de un clic y las propiedades junto a la página; las flechas y líneas se giran arrastrando sus extremos. El texto agregado sigue siendo texto (se puede seleccionar y buscar) y el resto del PDF no se reprocesa. Deshacer, rehacer, copiar a todas las páginas y avance guardado solo. |
| ✏️ Editar | 💧 [**Marca de texto**](docs/guia/comunes/marca-de-agua-texto.md) | Marca de agua de texto: tipografía y peso, orientación, color, opacidad, mosaico y posición. |
| ✏️ Editar | 🏷️ [**Marca de imagen**](docs/guia/comunes/marca-de-agua-imagen.md) | Marca de agua con logo o firma: tamaño, opacidad, ángulo, mosaico y márgenes. |
| ✏️ Editar | 🔄 [**Rotar**](docs/guia/comunes/rotar.md) | Gira todas las páginas, solo pares o solo impares, sin recomprimir: el PDF conserva su contenido y el JPG sus datos intactos (cambia solo su orientación). |
| ✏️ Editar | 🔢 [**Foliar**](docs/guia/pdf/foliar.md) | Numeración de páginas, folios consecutivos o con prefijo, sellos de recibido con fecha; tipografía, peso y cursiva a elegir. |
| ✏️ Editar | 📝 [**Rellenar formulario**](docs/guia/pdf/rellenar-formulario.md) | Lista los campos de un PDF con formulario (texto, casillas, opciones y listas) por página, guarda lo escrito y, si quieres, lo aplana para que ya no se pueda editar. |
| ✏️ Editar | 🧾 [**Crear formulario**](docs/guia/pdf/crear-formulario.md) | Agrega a un PDF campos para llenar (respuesta corta o larga, casillas, opción única y listas) que se guardan como campos reales: se llenan aquí, en Acrobat, en el navegador o en cualquier lector |
| ✏️ Editar | 🔲 [**Páginas por hoja**](docs/guia/pdf/paginas-por-hoja.md) | Acomoda 2, 4, 6, 9 o 16 páginas en cada hoja (como el original, Carta, A4, Oficio o A3), eligiendo sola la orientación que deja las páginas más grandes; márgenes, orden por filas o columnas y marco opcional. También arma **cuadernillos** para imprimir a doble cara y doblar. Las páginas siguen siendo vectoriales; vista previa hoja por hoja. |
| ✏️ Editar | ⛶ [**Márgenes y tamaño**](docs/guia/pdf/margenes-y-tamano.md) | Recorta el blanco alrededor del contenido de cada página, cambia las páginas a Carta (por omisión), A4, Oficio, A3 o A5 escalando el contenido, o agrega un margen para encuadernar. Conserva enlaces y formularios; vista previa página por página. |
| 🔐 Seguridad | 🔓 [**Desbloquear**](docs/guia/pdf/desbloquear.md) | Quita restricciones de propietario o abre PDFs con contraseña conocida. |
| 🔐 Seguridad | 🔒 [**Bloquear**](docs/guia/pdf/bloquear.md) | Bloquea con una contraseña de permisos y, si quieres, otra para abrir; decide si se puede imprimir, copiar, modificar o comentar. |
| 🔐 Seguridad | ✍️ [**Firmar**](docs/guia/pdf/firmar.md) | Dibuja tu firma a mano (color y grosor) o carga un PNG con transparencia, guárdala con un nombre y colócala con un clic sobre las páginas: se mueve, se gira (arrastrando en círculo la bolita de arriba o con grados exactos), se redimensiona manteniendo su proporción y se copia a todas las páginas; la siguiente firma toma el último tamaño y giro. Las firmas se guardan cifradas con una contraseña segura (que puedes cambiar) y solo se ven por su nombre hasta que las colocas; con 5 contraseñas erróneas en 10 minutos se eliminan. El avance del documento se guarda solo. Exporta como PDF completo, por bloques o por rangos, o como imágenes. |
| 🔐 Seguridad | ⬛ [**Testar**](docs/guia/comunes/testar.md) | Oculta datos con cuadros sobre un visor de páginas (negro puro por defecto, con color a elegir y resoluciones de hasta 600 DPI), con deshacer, zoom y copia de un cuadro a todas las páginas. El avance se guarda solo y se puede retomar. Exporta cada página como imagen (PNG o JPG), suelta o dentro de un PDF, por lo que el contenido tapado no se puede recuperar. |
| 🔐 Seguridad | 📎 [**Aplanar**](docs/guia/pdf/aplanar.md) | Fija los formularios rellenados y, si quieres, las anotaciones (notas, resaltados, sellos, trazos) como parte de la página: se ven igual, pero ya no se pueden editar. Los enlaces se conservan. Antes muestra cuántos campos y anotaciones tiene cada PDF. |
| 🔐 Seguridad | 🏷️ [**Metadatos**](docs/guia/pdf/metadatos-pdf.md) | Muestra lo que guarda cada PDF (título, autor, programas, fechas, bloque XMP) y lo borra todo o edita solo los campos que cambies, sin reprocesar las páginas. Al guardar se descartan las copias antiguas que quedaban dentro del archivo. Avisa si un PDF/A dejaría de cumplir el estándar. |
| 🔐 Seguridad | 🔁 [**Flujo de firma**](docs/guia/pdf/flujo-de-firma.md) | Convierte el PDF a imágenes (PNG o JPG, DPI y fondo a elegir) y lo vuelve a armar en PDF en un solo paso: un solo PDF, uno por página o uno por cada N páginas. Cada PDF lleva el número de su primera página (`pp-001`, `pp-003`…), de modo que una hoja fuera de orden se nota al instante. |

### 🖼️ Herramientas de imágenes

El menú agrupa las herramientas en cuatro temas, de lo más usado a lo menos usado: **Convertir**, **Editar**, **Crear** y **Seguridad**.

| Grupo | Herramienta | Qué hace |
|---|---|---|
| 🔄 Convertir | 📄 [**IMG → PDF**](docs/guia/imagenes/img-a-pdf.md) | Convierte PNG y JPG a PDF. «Original» conserva los píxeles sin recomprimir; el resto aplica compresión proporcional. Un PDF por imagen, todas en un solo PDF o por rangos (un PDF cada N imágenes, nombrado con su primera imagen). |
| 🔄 Convertir | 🗜️ [**Comprimir**](docs/guia/imagenes/comprimir.md) | Cuatro niveles de compresión (95, 75, 50 y 25), vista previa con peso antes y después, conversión opcional a WebP o JPG, límite de tamaño y limpieza de metadatos. Omite lo que no se puede reducir más. |
| 🔄 Convertir | 🔀 [**Convertir**](docs/guia/imagenes/convertir.md) | Cambia el formato entre PNG, JPG, WebP, AVIF, JPEG XL, TIFF, BMP, GIF e ICO (con tamaños de icono). Controla calidad, modo sin pérdida, fondo de la transparencia y metadatos. Lee además HEIC, SVG y otros. |
| 🔄 Convertir | 🔎 [**OCR**](docs/guia/comunes/ocr.md) | La misma herramienta para fotos o escaneos en imagen (PNG, JPG, TIFF y más): genera un PDF con texto buscable o un `.txt`. |
| ✏️ Editar | 📐 [**Recortar**](docs/guia/imagenes/recortar.md) | Editor visual: mueve y redimensiona el recuadro con 8 asas, dibuja uno nuevo o escribe X, Y, ancho y alto. Proporciones 1:1, 5:4, 4:3, 3:2 y 16:9 con su versión vertical (4:5, 3:4, 2:3, 9:16) y proporción personalizada. Guarda con la calidad original o comprimida. |
| ✏️ Editar | 📏 [**Redimensionar**](docs/guia/imagenes/redimensionar.md) | Por píxeles exactos, por porcentaje o limitando el lado mayor; manteniendo la proporción o libre (puede deformar), con opción de no ampliar. |
| ✏️ Editar | 🪄 [**Quitar fondo**](docs/guia/imagenes/quitar-fondo.md) | Vuelve transparente un fondo de color uniforme, desde los bordes o en toda la imagen. Admite varios colores de fondo (gotero o selector con HEX, RGB y HSL), tolerancia, vista previa en vivo con zoom y un pincel para restaurar o borrar a mano. Está pensado para fondos lisos; no recorta siluetas sobre fondos complejos. |
| ✏️ Editar | 🔄 [**Rotar**](docs/guia/comunes/rotar.md) | Gira imágenes en lote sin recomprimir: el PNG se gira en píxeles y el JPG solo cambia su orientación, con vista previa. |
| ✏️ Editar | 🎚️ [**Ajustes de color**](docs/guia/imagenes/ajustes-de-color.md) | Brillo, contraste y saturación con deslizadores, o tono en escala de grises o sepia; vista previa con selector «Después / Antes». |
| ✏️ Editar | 🪞 [**Voltear**](docs/guia/imagenes/voltear.md) | Espeja de izquierda a derecha o voltea de arriba abajo, en lote. Los JPG no se recomprimen: solo cambia su orientación, como en Rotar. |
| ✏️ Editar | 💧 [**Marca de texto**](docs/guia/comunes/marca-de-agua-texto.md) / [**Marca de imagen**](docs/guia/comunes/marca-de-agua-imagen.md) | Las mismas marcas de agua, aplicadas a imágenes. |
| ✏️ Editar | 🔍 [**Nitidez y ruido**](docs/guia/imagenes/nitidez-y-ruido.md) | Enfocar, suavizar o reducir el ruido (por ondículas, conserva los bordes) con tres intensidades y comparación con el original. |
| 🧩 Crear | 🖼️ [**Collage**](docs/guia/imagenes/collage.md) | Junta varias imágenes en una rejilla en el orden de la lista: columnas automáticas o fijas, cada imagen completa o rellenando su celda, separación, fondo (también transparente) y PNG o JPG. Como **hoja de contactos**, lleva el nombre de cada archivo. |
| 🧩 Crear | 🎞️ [**GIF animado**](docs/guia/imagenes/gif-animado.md) | Convierte una lista ordenada de imágenes en un GIF o WebP animado: duración de cada imagen, repetición, tamaño y fondo; la vista previa reproduce la animación. |
| 🧩 Crear | 🔲 [**Marco y esquinas**](docs/guia/imagenes/marco-y-esquinas.md) | Borde del color que elijas, esquinas redondeadas y sombra suave, en lote, con comparación «Antes / Después». |
| 🧩 Crear | 🧱 [**Mosaicos**](docs/guia/imagenes/mosaicos.md) | Corta cada imagen en piezas iguales (carrusel de 3, 2 × 2, 3 × 3 o columnas y filas a elegir), numeradas en orden de lectura; la vista previa muestra las líneas de corte. |
| 🧩 Crear | 🧿 [**Juego de iconos**](docs/guia/imagenes/juego-de-iconos.md) | Desde un logotipo genera en una carpeta los iconos de un sitio web (`favicon.ico`, PNG, Apple, Android, `site.webmanifest` y las etiquetas del `<head>`), de Windows (`.ico` de 16 a 256 px), de las tiendas de apps y las fotos de perfil de redes; ajusta o recorta imágenes no cuadradas, con fondo y margen. Vista previa en círculo y a 48, 32 y 16 px. |
| 🧩 Crear | 🔬 [**Comparar**](docs/guia/imagenes/comparar.md) | Compara la primera imagen con cada una de las demás y marca en rojo lo que cambió, con el porcentaje de píxeles distintos; sensibilidad exacta, normal (ignora el ruido de volver a guardar un JPG) o tolerante; solo las diferencias o las dos imágenes y las diferencias juntas. Si los tamaños no coinciden, escala la segunda. |
| 🔐 Seguridad | ⬛ [**Testar**](docs/guia/comunes/testar.md) | El mismo testado con cuadros negros, aplicado a una imagen; exporta como imagen o como PDF. |
| 🔐 Seguridad | 📍 [**Metadatos y GPS**](docs/guia/imagenes/metadatos-y-gps.md) | Muestra lo que guarda cada foto (ubicación, fecha de toma, cámara, número de serie, autor) y la guarda sin todos sus metadatos o solo sin la ubicación. Los JPG y WebP no se recomprimen y conservan su orientación y perfil de color; las fotos HEIC se guardan como JPG. |

---

## 📸 Capturas

| PDF → Imágenes | Marca de agua de texto |
|---|---|
| ![PDF a imágenes](docs/img/pdf-a-imagenes.png) | ![Marca de agua de texto](docs/img/marca-de-agua.png) |

| Recortar imagen | Convertir imágenes |
|---|---|
| ![Recortar imagen](docs/img/recortar-imagen.jpg) | ![Convertir imágenes](docs/img/convertir-imagenes.png) |

---

## 📥 Instalación

> [!NOTE]
> **Requisitos:** Windows 10 u 11.

1. 📦 **Descarga** el instalador desde la sección [Releases](https://github.com/enfcarloseligio/ImgPDF-Toolbox/releases) y ejecútalo.
2. 🔎 **Primer arranque:** al abrir la aplicación se comprueba si **ImageMagick** y **Ghostscript** están instalados. Si falta alguno, la propia app te guía: abre el asistente de instalación (si el instalador viene incluido) o recurre a `winget`.
3. 🔁 **Si la validación sigue marcando error** aunque ya instalaste ambos programas, usa el botón **Reiniciar aplicación** que aparece en el panel (o ciérrala y ábrela de nuevo) para que detecte los cambios.

> [!TIP]
> Ghostscript no está en el repositorio de `winget`; si la instalación automática no es posible, descárgalo desde [su sitio oficial](https://www.ghostscript.com/releases/gsdnld.html).

---

## 🔧 Desarrollo

### 📋 Requisitos

- **[Node.js](https://nodejs.org/) 18 o superior** (se recomienda la versión LTS). Incluye `npm`.
- **[Git](https://git-scm.com/downloads)**.
- **[ImageMagick](https://imagemagick.org)** y **[Ghostscript](https://www.ghostscript.com)**. Si no los tienes, la aplicación lo detecta al arrancar y te guía para instalarlos.

Comprueba las versiones:

```powershell
node --version
```

```powershell
npm --version
```

```powershell
git --version
```

### 🚀 Primera vez en un equipo nuevo

> [!IMPORTANT]
> El proyecto Electron está en una carpeta **anidada**: el repositorio contiene una carpeta llamada igual (`ImgPDF-Toolbox/ImgPDF-Toolbox`). Los comandos de `npm` se ejecutan dentro de la segunda.

**Paso 1 — Clona el repositorio:**

```powershell
git clone https://github.com/enfcarloseligio/ImgPDF-Toolbox.git
```

**Paso 2 — Entra a la carpeta del repositorio:**

```powershell
cd ImgPDF-Toolbox
```

**Paso 3 — Entra a la carpeta del proyecto Electron:**

```powershell
cd ImgPDF-Toolbox
```

**Paso 4 — Instala las dependencias:**

```powershell
npm install
```

**Paso 5 — Inicia la aplicación:**

```powershell
npm start
```

Al abrirse, la aplicación comprueba si **ImageMagick** y **Ghostscript** están instalados y, si falta alguno, ofrece instalarlo.

### 🔁 Día a día

Desde la carpeta del proyecto Electron (`ImgPDF-Toolbox/ImgPDF-Toolbox`):

```powershell
git pull
```

```powershell
npm install
```

```powershell
npm start
```

> [!TIP]
> `npm install` solo hace falta si cambiaron las dependencias; es seguro ejecutarlo siempre.

### 📦 Generar el instalador de Windows

Desde la carpeta del proyecto Electron:

```powershell
npm run build
```

El instalador (`ImgPDF Toolbox Setup X.Y.Z.exe`) se crea en la carpeta `dist/`.

> [!IMPORTANT]
> Antes de empaquetar, `npm run build` comprueba que estén instaladas todas las dependencias (`npm ls --omit=dev`) y se detiene si falta alguna. En un equipo recién sincronizado, ejecuta primero `npm ci`.

### 🧩 Instaladores incluidos (opcional)

Para que el instalador de la aplicación lleve consigo los de ImageMagick y Ghostscript, coloca los `.exe` en `ImgPDF-Toolbox/extraResources/` antes de compilar (la carpeta está excluida de Git por su tamaño). Los nombres son genéricos (definidos en `src/ipc-system.js`): para actualizar un instalador basta con reemplazar el archivo por la versión nueva, con el mismo nombre.

| Herramienta | Archivo esperado | Qué versión descargar |
|---|---|---|
| ImageMagick | `ImageMagick.exe` | Windows, «Win64 Dynamic Q16-HDRI» (por ejemplo `ImageMagick-7.1.2-36-Q16-HDRI-x64-dll.exe`) |
| Ghostscript | `Ghostscript.exe` | «Ghostscript for Windows (64 bit)», AGPL Release (por ejemplo 10.08.0) |
| Idiomas del OCR | `tessdata/spa.traineddata` y `tessdata/eng.traineddata` | Modelo rápido de [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) |

---

## 📁 Estructura del proyecto

```
ImgPDF-Toolbox/
├── ImgPDF-Toolbox/            # Proyecto Electron
│   ├── main.js                # Arranque del proceso principal
│   ├── preload.js             # Puente seguro hacia el renderer (window.api)
│   ├── src/                   # Lógica del proceso principal
│   │   ├── process-runner.js  #   Ejecución y cancelación de Ghostscript / ImageMagick
│   │   ├── progress.js        #   Progreso real por página
│   │   ├── page-tool.js       #   Motor común de Testar y Firmar (sesiones, autoguardado, exportación)
│   │   ├── background-removal.js #   Argumentos de Quitar fondo (colores y retoque)
│   │   ├── lossless-rotate.js #   Giro, volteo y espejo de JPG sin recomprimir (orientación EXIF)
│   │   ├── image-adjust.js    #   Argumentos de Voltear, Ajustes de color y Nitidez
│   │   ├── image-metadata.js  #   Resumen de metadatos de imágenes y limpieza de JPG y WebP sin recomprimir
│   │   ├── pdf-metadata.js    #   Metadatos, formularios y anotaciones de PDF con pdf-lib
│   │   ├── pdf-layout.js      #   Páginas por hoja, cuadernillo, márgenes y tamaño de página con pdf-lib
│   │   ├── image-compose.js   #   Argumentos de Collage, Mosaicos, GIF animado y Marco
│   │   ├── image-utilities.js #   Argumentos de Comparar y Juego de iconos
│   │   ├── pdf-editor.js      #   Elementos de Editar PDF y su dibujo vectorial con pdf-lib
│   │   ├── pdf-forms.js       #   Lectura y llenado de formularios de PDF
│   │   ├── pdf-images.js      #   Lectura de las imágenes incrustadas en un PDF con pdf-lib
│   │   ├── font-resolver.js   #   Variante de una fuente según peso y cursiva (familia, peso, ancho)
│   │   └── ipc-*.js           #   Handlers por área (sistema, conversiones, PDF, páginas de PDF, OCR, privacidad y maquetación de PDF, anotaciones, imágenes, composición, extracción y utilidades, testado, firma, flujo, vista previa)
│   └── renderer/              # Interfaz (HTML, CSS y JS sin framework)
│       ├── core/              #   Estado, iconos, layout por pasos, lotes, miniaturas de imágenes y de páginas de PDF, vistas previas, zoom, selector de color, editor de recorte, visor de páginas, panel de firma, utilidades, vistas
│       ├── modules/           #   Una herramienta por archivo
│       ├── styles/            #   global.css, modules.css, views.css
│       └── assets/            #   Iconos SVG, tipografías e icono de la app
├── docs/                      # Documentación (00_LEEME … 09_MEMORIA) e imágenes del README
└── LICENSE
```

---

## 🧭 Hoja de ruta

```mermaid
flowchart LR
  E1["✅ 1.x<br/>Imagen ↔ PDF"] --> E2["✅ 2.x<br/>Imagen y firma"]
  E2 --> E3["✅ 3.x<br/>Suite PDF<br/>(actual: 3.10.17)"]
  E3 --> E4["🏁 4.0.0<br/>Consolidación"]
```

| Etapa | Versiones | Qué trae | Estado |
|---|---|---|---|
| 1️⃣ **Imagen ↔ PDF** | 1.0.0 – 1.4.1 (sep–oct 2026) | El objetivo inicial: convertir imágenes a PDF y PDF a imágenes para preparar documentos para firmar; unir y separar PDF, marcas de agua, fuentes, interfaz por categorías y rediseño por pasos | ✅ |
| 2️⃣ **Herramientas de imagen y firma** | 2.0.0 – 2.3.2 (oct–dic 2026) | Convertir, recortar, redimensionar y comprimir imágenes, quitar fondo (también avanzado), Testar, Firmar y flujo de firma con bóveda protegida, miniaturas y modo Canvas | ✅ |
| 3️⃣ **Suite PDF completa** | 3.0.0 – 3.10.17 (dic 2026) | Organizar y proteger, OCR, ajustes de imagen, privacidad y metadatos, maquetación, composición, extracción, Editar PDF y formularios, buscador y ayuda | ✅ Actual |
| 4️⃣ **Consolidación y madurez** | 4.0.0 | Seguridad, pruebas automáticas, accesibilidad, rendimiento y firma del instalador | 🔜 |

### Versiones desde la 2.3.0

| Versión | Tema | Estado |
|---|---|---|
| 2.3.0 | 🚀 Quitar fondo avanzado, miniaturas, vistas previas, Canvas, Rotar sin pérdida | ✅ Publicada |
| 2.3.1 | 🩹 Estabilización: detección fiable de ImageMagick tras instalarlo | ✅ Publicada |
| 2.3.2 | 🧽 Pulido: conteo de páginas en Separar PDF, validaciones, teclado y uniformidad | ✅ Publicada |
| 3.0.0 | 📄 PDF esencial: menú por temas, organizar páginas, proteger con contraseña, escala de grises y blanco y negro | ✅ Publicada |
| 3.1.0 | 🔎 OCR: texto buscable con el Tesseract integrado en Ghostscript | ✅ Publicada |
| 3.2.0 | 🎨 Ajustes de imagen: color, voltear, enfocar y reducir ruido | ✅ Publicada |
| 3.2.1 | 🔎 OCR: catálogo completo de idiomas con buscador | ✅ Publicada |
| 3.3.0 | 🔒 Privacidad y metadatos: metadatos de PDF, EXIF y GPS de fotos, aplanar formularios | ✅ Publicada |
| 3.4.0 | 📐 Maquetación de PDF: varias páginas por hoja, cuadernillo, márgenes y tamaño de página; versión visible en la app | ✅ Publicada |
| 3.5.0 | 🧩 Composición de imágenes: collage, mosaicos, GIF, marcos | ✅ Publicada |
| 3.6.0 | 🧰 Extracción y utilidades: imágenes y texto de un PDF, comparar imágenes, juego de iconos | ✅ Publicada |
| 3.6.1 | ♿ Pulido: arranque más rápido, accesibilidad (contraste, foco, lectores de pantalla), la app nunca queda trabada si una operación falla, ventana protegida y una sola copia abierta | ✅ Publicada |
| 3.7.0 | ✏️ Editar PDF, rellenar formularios, insertar páginas, buscador (Ctrl+K), ayuda (F1) y aviso de versiones | ✅ Publicada |
| 3.7.1 | 🔤 Fuentes del equipo y de Google Fonts en Editar PDF, descarga de Google Fonts corregida y Firmar con giro, exportación por rangos y contraseña segura | ✅ Publicada |
| 3.8.0 | 🔔 Actualizar avisa si hay una versión nueva de la app; Testar pasa a Privacidad en PDF e imágenes; comprobación de dependencias antes de empaquetar | ✅ Publicada |
| 3.8.1 | 🧭 Menú en cuatro temas por categoría, de lo más usado a lo menos usado, y giro de la firma arrastrando una bolita | ✅ Publicada |
| 3.8.2 | 🎯 Menú personalizado: las herramientas que más usas pasan a la izquierda de su tema | ✅ Publicada |
| 3.8.3 | 📝 Extraer texto como Markdown o HTML; el recuadro de la firma gira con ella | ✅ Publicada |
| 3.8.4 | 🔔 Al abrir, la app avisa en la cabecera si hay una versión nueva | ✅ Publicada |
| 3.8.5 | 🩹 Extraer texto en Markdown y HTML más preciso (encabezados por posición, títulos que terminan en dos puntos) | ✅ Publicada |
| 3.9.0 | ✏️ Editar PDF más fácil: propiedades junto a la página, colores de un clic y flechas que se giran desde sus extremos | ✅ Publicada |
| 3.9.1 | 🩹 Editar PDF compacto: se escribe directo sobre la página, botones N y C, alineación con íconos (con justificado) y el corrector solo con sus opciones | ✅ Publicada |
| 3.10.0 | 📋 Crear formulario: respuesta corta o larga, casillas, opción única y listas como campos reales del PDF | ✅ Publicada |
| 3.10.1 | 🎨 Base común más clara y accesible: más espacio para la vista previa, contraste AA en textos y bordes, progreso con porcentaje, carpeta del resultado a la vista y nombres para lectores de pantalla | ✅ Publicada |
| 3.10.2 | 🎨 Formularios más claros: grupos y opciones visibles al crear, buscador y filtro por página al rellenar, listas que admiten otra respuesta y aviso al aplanar | ✅ Publicada |
| 3.10.3 | 🎨 Firmar y Testar más claros: la página a la vista, contraseña visible a voluntad, colocar con el teclado, aviso de qué falta para exportar, recordatorio de metadatos y división del PDF en Testar | ✅ Publicada |
| 3.10.4 | 🎨 Unir y Separar más claros: páginas de cada archivo y total, PDF protegidos marcados, reordenar con el teclado, y antes de separar cuántos archivos saldrán, con sus nombres y rangos revisados al escribir | ✅ Publicada |
| 3.10.5 | 🎨 Organizar páginas más clara: barra agrupada que activa solo lo que aplica, Deshacer, tamaño de miniaturas, casilla, giro y página original visibles en cada miniatura, botón que dice cuántas páginas saldrán y aviso de PDF protegidos | ✅ Publicada |
| 3.10.6 | 🎨 Comprimir PDF e imágenes más claros: niveles con nombres de uso y uno recomendado, archivos primero, páginas y peso de cada PDF, PDF protegidos marcados, ahorro por archivo y total (y aviso si crece), opciones avanzadas de imágenes plegadas y botón que dice cuántos archivos | ✅ Publicada |
| 3.10.7 | 🎨 PDF → IMG e IMG → PDF más claros: resolución con nombres de uso, PNG o JPG explicados, cuántas imágenes o PDF saldrán y con qué nombres, PDF protegidos marcados con atajo a Desbloquear, aviso de lotes pesados, grupos de N con botones rápidos y paso directo entre las dos | ✅ Publicada |
| 3.10.8 | 🎨 OCR y Extraer texto más claros: resultado y formatos explicados por su uso, opciones de calidad del OCR plegadas con su resumen, páginas y peso de cada PDF, protegidos con atajo a Desbloquear, prueba de la primera página recomendada y paso directo escaneo → OCR → Extraer texto | ✅ Publicada |
| 3.10.9 | 🎨 Extraer imágenes, Grises / B y N y Estándares más claros: cuántas imágenes saldrán antes de extraer, grises o blanco y negro explicados por su uso (con paso a OCR), los tres PDF/A más usados a la vista con cuándo usarlos y qué cambia, páginas y peso de cada PDF y protegidos con atajo a Desbloquear | ✅ Publicada |
| **3.10.10** | 🎨 Marca texto, Marca imagen y Foliar más claros: cuadrícula de posición con teclado igual en las tres, sugerencias de texto y colores de un clic, tamaños de logotipo con nombre y aviso de JPG sin transparencia, formatos de folio con ejemplo (folio arriba a la derecha por omisión), tipografía y márgenes plegados, páginas y peso de cada PDF y protegidos con atajo a Desbloquear | ✅ Publicada |
| **3.10.11** | 🎨 Menú de PDF reordenado por uso (Convertir empieza por PDF → IMG; Editar, por Editar PDF y las marcas de agua; Seguridad, por Desbloquear y Bloquear), nombres más claros («Marca de texto», «Marca de imagen» y «Bloquear», antes «Proteger»), confirmación antes de restablecer el orden del menú (F1) y Rotar, Márgenes y tamaño y Páginas por hoja más claros: páginas y peso de cada PDF con atajo a Desbloquear, resumen con la terminación de salida, botón que dice qué va a hacer, Carta como tamaño por omisión y opciones poco usadas de Páginas por hoja plegadas | ✅ Publicada |
| **3.10.12** | 🎨 Bloquear, Desbloquear, Metadatos, Aplanar y Flujo de firma más claros: qué protege cada una y qué no, atajos de permisos y fortaleza de contraseña en Bloquear (las contraseñas no se guardan), Desbloquear recibe el PDF desde «Ir a Desbloquear» y distingue restricciones de contraseña para abrir, Metadatos avisa qué datos se exponen, Aplanar explica qué cambia, Flujo de firma pone primero cómo entregar el resultado y ofrece OCR al terminar | ✅ Publicada |
| **3.10.13** | 🎨 Recortar, Redimensionar y Voltear más claros: dimensiones, peso y formato de cada imagen, proporciones de recorte por uso (perfil, Instagram, historia, portada, pasaporte) y recuadro que se mueve y cambia de tamaño con el teclado, tamaños por uso al redimensionar (redes, correo, web, impresión) con «no ampliar» activado por omisión y explicación de voltear frente a rotar | ✅ Publicada |
| **3.10.14** | 🎨 Ajustes de color, Nitidez y ruido y Quitar fondo más claros: ajustes rápidos por uso (foto oscura, documento escaneado, foto deslavada; foto borrosa, poca luz, texto), aviso de halos al enfocar en alto, Quitar fondo en tres pasos (gotero, tolerancia con atajos, pincel) avisando que es para fondos lisos y guarda en PNG, dimensiones, peso y formato de cada imagen y botón Restablecer | ✅ Publicada |
| **3.10.15** | 🎨 Convertir imágenes y Metadatos y GPS más claros: formatos por uso (web, compatible con todo, transparencia, icono, animación, impresión) con aviso previo si se pierde la transparencia o la animación y nota para HEIC de iPhone, aviso destacado cuando una foto dice dónde se tomó, quitar todo como lo recomendado para compartir y dimensiones, peso y formato de cada imagen | ✅ Publicada |
| **3.10.16** | 🎨 Collage y GIF animado más claros: formatos de collage por uso (publicación cuadrada, historia vertical, hoja de contactos), «Completa» frente a «Rellenar la celda» explicado, duraciones de animación por uso, GIF frente a WebP animado, aviso de peso, vista previa que se pausa, lista que se reordena con Ctrl + flechas y resumen con el tamaño final y el nombre real de salida | ✅ Publicada |
| **3.10.17** | 🎨 Marco y esquinas, Mosaicos, Juego de iconos y Comparar más claros (cierre del plan 3.10.x de experiencia de usuario): estilos de marco y atajos de mosaicos por uso, tamaños de iconos según la documentación oficial con aviso si la imagen no es cuadrada o es menor a 1024 px, umbral de Comparar explicado, Restablecer en las cuatro y peso de cada imagen también en Recortar | ✅ Publicada |
| 4.0.0 | 🏁 Consolidación: seguridad, pruebas automáticas, accesibilidad y rendimiento | 🔜 |

El plan detallado, tarea por tarea, está en [`docs/08_TAREAS.md`](docs/08_TAREAS.md).

---

## 🔒 Privacidad

ImgPDF Toolbox no usa servidores propios, no recopila datos ni requiere cuenta. Las únicas conexiones de red son opcionales y puntuales: al abrir, consultar en GitHub si hay una versión nueva de ImgPDF Toolbox (solo la lista de versiones; se apaga en la Ayuda), consultar la última versión publicada de ImageMagick y Ghostscript, descargar una tipografía de Google Fonts cuando la eliges y descargar un idioma del OCR (del repositorio oficial de Tesseract) cuando lo pides. Los documentos nunca salen de tu equipo: el reconocimiento de texto también es local.

---

## 📜 Créditos y licencias

| Componente | Licencia y uso |
|---|---|
| 💻 **Código** | Licencia [MIT](LICENSE) |
| 📄 **[Ghostscript](https://www.ghostscript.com)** | © Artifex Software, licencia AGPL v3. La aplicación lo invoca como programa externo |
| 🖼️ **[ImageMagick](https://imagemagick.org)** | Licencia propia de ImageMagick, basada en Apache 2.0. La aplicación lo invoca como programa externo |
| 🔣 **Iconos de la interfaz** | Diseño propio, incluidos en `renderer/assets/svg/` |
| 🔤 **Tipografías** | Plus Jakarta Sans, Open Sans y Roboto, empaquetadas con la aplicación |

---

## 📚 Documentación

> [!NOTE]
> 📖 **Para quien usa la app:** la [guía de usuario](docs/guia/herramientas-pdf.md) explica cada herramienta paso a paso ([PDF](docs/guia/herramientas-pdf.md) · [imágenes](docs/guia/herramientas-imagenes.md)).

La documentación del proyecto está en la carpeta [`docs/`](docs/00_LEEME.md), en español y numerada en orden de lectura:

| | Documento | | Documento |
|---|---|---|---|
| 📘 | [Requisitos](docs/01_REQUISITOS.md) | 🔐 | [Seguridad](docs/06_SEGURIDAD.md) |
| 🏗️ | [Arquitectura](docs/02_ARQUITECTURA.md) | 🧪 | [Plan de pruebas](docs/07_PLAN_DE_PRUEBAS.md) |
| 🎨 | [Diseño](docs/03_DISEÑO.md) | 📋 | [Tareas](docs/08_TAREAS.md) |
| 📜 | [Reglas](docs/04_REGLAS.md) | 🧠 | [Memoria](docs/09_MEMORIA.md) |
| ⚖️ | [Decisiones](docs/05_DECISIONES.md) | 📚 | [Índice](docs/00_LEEME.md) |

---

## 👤 Autor

<div align="center">

**Juan Carlos De La Cruz Eligio** · [@enfcarloseligio](https://enfcarloseligio.com/)

*Hecho con cariño para que tus documentos se queden en tu equipo.* 🗃️

</div>
