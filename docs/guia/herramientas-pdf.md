<div align="center">

# 📄 Herramientas PDF

**26 herramientas para organizar, editar, convertir, firmar y proteger tus PDF, sin que salgan de tu computadora.**

[🖼️ Herramientas de imágenes](herramientas-imagenes.md) · [📘 README](../../README.md) · [📚 Documentación](../00_LEEME.md)

</div>

## 🧭 Cómo se usan

Casi todas las herramientas siguen el mismo camino, de arriba abajo:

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

## 🗂️ Las herramientas

### 🗂️ Organizar

_Juntar, partir y reordenar páginas._

| Herramienta | Qué hace |
|---|---|
| 🔗 [**Unir PDFs**](pdf/unir-pdfs.md) | Junta varios PDF en uno solo, en el orden que elijas. |
| ✂️ [**Separar PDF**](pdf/separar-pdf.md) | Parte un PDF en varios: página por página, en bloques o por rangos. |
| 🧩 [**Organizar páginas**](pdf/organizar-paginas.md) | Reordena, gira, quita o extrae páginas viendo sus miniaturas; inserta páginas en blanco o de otro PDF. |

### 🔄 Convertir

_Cambiar de formato, aligerar, reconocer texto y extraer contenido._

| Herramienta | Qué hace |
|---|---|
| 🗜️ [**Comprimir PDF**](pdf/comprimir-pdf.md) | Reduce el peso de tus PDF con seis niveles, del más ligero al de más detalle. |
| 🖼️ [**PDF → IMG**](pdf/pdf-a-imagenes.md) | Exporta cada página como imagen PNG o JPG. |
| 🔎 [**OCR: texto buscable**](comunes/ocr.md) | Reconoce el texto de un escaneo para poder buscarlo, seleccionarlo y copiarlo. |
| 📝 [**Extraer texto**](pdf/extraer-texto.md) | Guarda el texto de un PDF como .txt, Markdown o página web. |
| 🖼️ [**Extraer imágenes**](pdf/extraer-imagenes.md) | Guarda las fotos, logotipos y escaneos que contiene un PDF, en su resolución original. |
| ◐ [**Grises / B y N**](pdf/grises-y-blanco-y-negro.md) | Quita el color: escala de grises o blanco y negro puro. |
| 📑 [**Estándares PDF**](pdf/estandares-pdf.md) | Convierte a PDF/A, PDF/X, PDF/UA o PDF/E. |

### ✏️ Editar

_Escribir, girar, anotar, numerar y acomodar las páginas._

| Herramienta | Qué hace |
|---|---|
| ✏️ [**Editar PDF**](pdf/editar-pdf.md) | Agrega texto, correcciones, imágenes, formas, flechas y resaltado sobre las páginas. |
| 📝 [**Rellenar formulario**](pdf/rellenar-formulario.md) | Llena los campos de un PDF con formulario y, si quieres, fija lo escrito. |
| 🧾 [**Crear formulario**](pdf/crear-formulario.md) | Agrega a un PDF campos para llenar: respuesta corta o larga, casillas, opción única y listas. |
| 🔄 [**Rotar**](comunes/rotar.md) | Gira todas las páginas, solo las pares o solo las impares, sin recomprimir. |
| 🔢 [**Foliar**](pdf/foliar.md) | Numera páginas, pone folios consecutivos o sellos de recibido con fecha. |
| 💧 [**Marca de agua de texto**](comunes/marca-de-agua-texto.md) | Estampa un texto («COPIA», «CONFIDENCIAL»…) con la fuente, color, ángulo y posición que elijas. |
| 🏷️ [**Marca de agua de imagen**](comunes/marca-de-agua-imagen.md) | Superpone un logotipo o sello sobre cada página. |
| ⛶ [**Márgenes y tamaño**](pdf/margenes-y-tamano.md) | Recorta el blanco sobrante, pasa las páginas a un tamaño estándar o agrega margen. |
| 🔲 [**Páginas por hoja**](pdf/paginas-por-hoja.md) | Acomoda 2 a 16 páginas en cada hoja o arma un cuadernillo para imprimir y doblar. |

### 🔐 Seguridad

_Firmar, proteger y ocultar datos._

| Herramienta | Qué hace |
|---|---|
| ✍️ [**Firmar**](pdf/firmar.md) | Dibuja o carga tu firma, guárdala protegida y colócala con un clic. |
| 🔒 [**Proteger**](pdf/proteger.md) | Cifra con contraseña y decide si se puede imprimir, copiar, modificar o comentar. |
| 🔓 [**Desbloquear**](pdf/desbloquear.md) | Quita restricciones o abre un PDF del que conoces la contraseña. |
| ⬛ [**Testar**](comunes/testar.md) | Oculta datos sensibles con cuadros negros; lo tapado se elimina de verdad. |
| 🏷️ [**Metadatos del PDF**](pdf/metadatos-pdf.md) | Revisa y borra o corrige el autor, los programas y las fechas que guarda un PDF. |
| 📎 [**Aplanar**](pdf/aplanar.md) | Fija formularios y comentarios como parte de la página para que ya no se editen. |
| 🔁 [**Flujo de firma**](pdf/flujo-de-firma.md) | Convierte el PDF a imágenes y lo vuelve a armar en PDF en un solo paso. |

## 🤔 ¿Qué herramienta uso?

| Necesito… | Usa |
|---|---|
| Que mi PDF pese menos | [Comprimir PDF](pdf/comprimir-pdf.md) o, si es un escaneo de texto, [Grises / B y N](pdf/grises-y-blanco-y-negro.md) |
| Juntar varios archivos en uno | [Unir PDFs](pdf/unir-pdfs.md) |
| Quitar, mover o agregar páginas | [Organizar páginas](pdf/organizar-paginas.md) |
| Copiar o buscar texto en un escaneo | [OCR](comunes/ocr.md) |
| Corregir un dato o escribir sobre el PDF | [Editar PDF](pdf/editar-pdf.md) |
| Llenar una solicitud en PDF | [Rellenar formulario](pdf/rellenar-formulario.md) |
| Hacer un formato en PDF que otros puedan llenar | [Crear formulario](pdf/crear-formulario.md) |
| Poner mi firma | [Firmar](pdf/firmar.md) |
| Ocultar datos personales antes de compartir | [Testar](comunes/testar.md) y después [Metadatos del PDF](pdf/metadatos-pdf.md) |
| Numerar o foliar un expediente | [Foliar](pdf/foliar.md) |
| Entregar en PDF/A | [Estándares PDF](pdf/estandares-pdf.md) |
| Que nadie pueda abrir o imprimir el PDF sin contraseña | [Proteger](pdf/proteger.md) |
| Una página como imagen | [PDF → IMG](pdf/pdf-a-imagenes.md) |

## ⌨️ Atajos útiles

| Tecla | Qué hace |
|---|---|
| `Ctrl + K` | Abre el buscador de herramientas |
| `F1` | Abre la Ayuda: atajos, versión, documentación y búsqueda de versiones nuevas |

---

<div align="center">

[🖼️ Herramientas de imágenes →](herramientas-imagenes.md)

</div>
