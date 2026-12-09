<div align="center">

# 🖼️ Herramientas de imágenes

**21 herramientas para convertir, editar, ajustar, componer y proteger tus imágenes, sin que salgan de tu computadora.**

[📄 Herramientas PDF](herramientas-pdf.md) · [📘 README](../../README.md) · [📚 Documentación](../00_LEEME.md)

</div>

## 🧭 Cómo se usan

Casi todas las herramientas de imagen siguen el mismo camino, de arriba abajo:

```mermaid
flowchart LR
  A["📂 Archivos"] --> B["📁 Carpeta<br/>de salida"] --> C["⚙️ Opciones"] --> D["👁️ Vista<br/>previa"] --> E["▶️ Botón<br/>de acción"]
```

1. **Abre la herramienta** desde el menú o con `Ctrl+K` (escribe parte de su nombre o de lo que quieres hacer y pulsa `Enter`).
2. **Agrega tus archivos** con **Seleccionar** o arrastrándolos. Puedes soltarlos justo donde quieras en la lista y reordenarla con las flechas o el asa.
3. **Elige la carpeta de salida.** El resultado se guarda ahí con un nombre nuevo.
4. **Ajusta las opciones.** La app recuerda tu configuración de cada herramienta.
5. **Revisa la vista previa**, donde la haya: muestra tu propio archivo procesado igual que el resultado final.
6. **Pulsa el botón de acción.** La barra de progreso indica el archivo y la página en curso; puedes **cancelar** en cualquier momento.

> [!NOTE]
> 🔒 **Todo se procesa en tu computadora** y el archivo original **nunca se modifica**: siempre se crea uno nuevo.

> [!TIP]
> 🎯 **El menú se acomoda a ti.** Los temas siempre están en el mismo lugar, pero dentro de cada uno las herramientas que más abres pasan a la izquierda (el cambio se ve al volver a entrar a la categoría). El orden de esta guía es el original; puedes volver a él en **Ayuda (`F1`) › Orden del menú**.

> [!TIP]
> Las listas de imágenes muestran **miniaturas** con su tamaño y peso. Si mezclas fotos horizontales y verticales, las que son minoría se resaltan para que las revises.

## 🗂️ Las herramientas

### 🔄 Convertir

_Pasar a PDF, cambiar de formato, aligerar y reconocer texto._

| Herramienta | Qué hace |
|---|---|
| 📄 [**IMG → PDF**](imagenes/img-a-pdf.md) | Convierte imágenes en PDF: una por archivo, todas juntas o por rangos, sin perder calidad. |
| 🗜️ [**Comprimir**](imagenes/comprimir.md) | Reduce el peso de tus imágenes y muestra el antes y el después. |
| 🔀 [**Convertir**](imagenes/convertir.md) | Cambia el formato entre PNG, JPG, WebP, AVIF, JPEG XL, TIFF, BMP, GIF e ICO; también lee HEIC y SVG. |
| 🔎 [**OCR**](comunes/ocr.md) | Convierte la foto de un documento en un PDF con texto buscable o en un .txt. |

### ✏️ Editar

_Recortar, cambiar el tamaño, quitar el fondo, girar, ajustar y poner marcas de agua._

| Herramienta | Qué hace |
|---|---|
| 📐 [**Recortar**](imagenes/recortar.md) | Recorta con un editor visual, libre o con proporciones estándar (1:1, 4:3, 16:9…). |
| 📏 [**Redimensionar**](imagenes/redimensionar.md) | Cambia el tamaño por píxeles, por porcentaje o limitando el lado mayor. |
| 🪄 [**Quitar fondo**](imagenes/quitar-fondo.md) | Vuelve transparente un fondo de color liso, con pincel para retocar a mano. |
| 🔄 [**Rotar**](comunes/rotar.md) | Gira imágenes en lote sin recomprimirlas. |
| 🎚️ [**Ajustes de color**](imagenes/ajustes-de-color.md) | Brillo, contraste y saturación, o escala de grises y sepia. |
| 🪞 [**Voltear**](imagenes/voltear.md) | Espeja de izquierda a derecha o voltea de arriba abajo, en lote. |
| 💧 [**Marca de texto**](comunes/marca-de-agua-texto.md) | La misma marca de agua de texto, aplicada a imágenes. |
| 🏷️ [**Marca de imagen**](comunes/marca-de-agua-imagen.md) | La misma marca de agua con logotipo, aplicada a imágenes. |
| 🔍 [**Nitidez y ruido**](imagenes/nitidez-y-ruido.md) | Enfoca, suaviza o quita el grano de una foto. |

### 🧩 Crear

_Componer varias imágenes, animarlas, enmarcarlas, partirlas o compararlas._

| Herramienta | Qué hace |
|---|---|
| 🖼️ [**Collage**](imagenes/collage.md) | Junta varias imágenes en una rejilla o en una hoja de contactos. |
| 🎞️ [**GIF animado**](imagenes/gif-animado.md) | Convierte una serie de imágenes en un GIF o WebP animado. |
| 🔲 [**Marco y esquinas**](imagenes/marco-y-esquinas.md) | Agrega borde, esquinas redondeadas y sombra. |
| 🧱 [**Mosaicos**](imagenes/mosaicos.md) | Corta una imagen en piezas iguales, por ejemplo para un carrusel. |
| 🧿 [**Juego de iconos**](imagenes/juego-de-iconos.md) | Genera desde un logotipo los iconos para web, Windows, apps y redes. |
| 🔬 [**Comparar**](imagenes/comparar.md) | Marca en rojo lo que cambió entre dos imágenes. |

### 🔐 Seguridad

_Ocultar datos y quitar lo que tus fotos dicen de ti._

| Herramienta | Qué hace |
|---|---|
| ⬛ [**Testar**](comunes/testar.md) | El mismo testado, aplicado a una imagen; exporta como imagen o como PDF. |
| 📍 [**Metadatos y GPS**](imagenes/metadatos-y-gps.md) | Revisa y quita la ubicación, la cámara y otros datos ocultos de tus fotos. |

## 🤔 ¿Qué herramienta uso?

| Necesito… | Usa |
|---|---|
| Que mis fotos pesen menos | [Comprimir](imagenes/comprimir.md) |
| Pasar fotos o escaneos a PDF | [IMG → PDF](imagenes/img-a-pdf.md) |
| Cambiar una imagen a JPG, PNG o WebP | [Convertir](imagenes/convertir.md) |
| Una imagen cuadrada para redes | [Recortar](imagenes/recortar.md) con proporción 1:1 |
| Que todas las imágenes tengan el mismo ancho | [Redimensionar](imagenes/redimensionar.md) |
| Quitar el fondo blanco de un logotipo o firma | [Quitar fondo](imagenes/quitar-fondo.md) |
| Leer el texto de la foto de un documento | [OCR](comunes/ocr.md) |
| Quitar la ubicación antes de publicar una foto | [Metadatos y GPS](imagenes/metadatos-y-gps.md) |
| Ocultar datos en una captura de pantalla | [Testar](comunes/testar.md) |
| Los iconos de un sitio web o una app | [Juego de iconos](imagenes/juego-de-iconos.md) |

## ⌨️ Atajos útiles

| Tecla | Qué hace |
|---|---|
| `Ctrl + K` | Abre el buscador de herramientas |
| `F1` | Abre la Ayuda: atajos, versión, documentación y búsqueda de versiones nuevas |

---

<div align="center">

[← 📄 Herramientas PDF](herramientas-pdf.md)

</div>
