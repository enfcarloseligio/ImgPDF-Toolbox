<div align="center">

# 🔎 OCR: texto buscable

**Reconoce el texto de un escaneo o una foto para poder buscarlo, seleccionarlo y copiarlo.**

[📄 Herramientas PDF](../herramientas-pdf.md) · [🖼️ Herramientas de imágenes](../herramientas-imagenes.md)

</div>

> [!TIP]
> 📍 **Dónde está:** **Herramientas PDF › Convertir › OCR** · **Herramientas Imágenes › Convertir › OCR**. También puedes pulsar `Ctrl+K` y escribir «ocr».

![OCR: texto buscable en ImgPDF Toolbox](../img/ocr.webp)

## 🎯 Para qué sirve

Un PDF escaneado o una foto de un documento son solo imágenes: no puedes buscar una palabra ni copiar un párrafo. El OCR (reconocimiento óptico de caracteres) lee el texto y genera un **PDF que se ve igual, pero con texto buscable y seleccionable**, un archivo `.txt`, o ambos. Todo se procesa en tu equipo con el motor Tesseract integrado en Ghostscript.

**Úsala cuando…**

- Recibiste un oficio escaneado y necesitas copiar un párrafo.
- Quieres buscar un nombre dentro de un expediente digitalizado.
- Vas a usar [Extraer texto](../pdf/extraer-texto.md) y el PDF es un escaneo.

## 🪜 Paso a paso

1. Agrega tus PDF escaneados o imágenes (PNG, JPG, TIFF y más).
2. Marca los **idiomas** que aparecen en el documento (español e inglés vienen incluidos).
3. Elige el **resultado**. El modelo, la resolución y el color están en **Calidad y PDF resultante** (plegado; su cabecera resume lo elegido).
4. Recomendado antes de un lote largo: pulsa **Probar primera página** para revisar la calidad.
5. Elige la **carpeta de salida** (la app recuerda la última que usaste).
6. Pulsa el botón, que dice cuánto se va a reconocer (**Reconocer 1 PDF (3 págs.)**, por ejemplo). Al terminar, **Abrir en Extraer texto** lleva el PDF buscable a esa herramienta.

## ⚙️ Opciones

| Opción | Qué hace |
|---|---|
| **Resultado** | **PDF buscable** (recomendado: se ve igual que el original y puedes buscar, copiar o pasarlo a Extraer texto), **Solo texto** (`.txt`) o **PDF y texto**. |
| **Idiomas del documento** | Marca solo los que aparecen. Puedes **buscar y descargar** cualquiera de los 123 idiomas y 37 escrituras de Tesseract desde la propia herramienta. |
| **Modelo** | **Rápido** (recomendado, bueno para la mayoría de los documentos) o **Preciso** (más lento, para letra pequeña o escaneos difíciles; se descarga la primera vez, con conexión). |
| **Resolución del reconocimiento** | De 150 a 600 DPI. **300 DPI** es el equilibrio recomendado entre precisión y velocidad. |
| **PDF resultante** | En escala de grises o a color. |
| **Reducir el peso** | Comprime las imágenes del PDF (JPEG) y conserva el texto reconocido. |

## 💡 Consejos

- Cada idioma de más hace el reconocimiento más lento y puede confundirlo: marca solo los necesarios.
- Un escaneo derecho y nítido se reconoce mucho mejor. Si salió chueco o de cabeza, corrígelo antes con [Rotar](rotar.md).

## ⚠️ Ten en cuenta

> [!IMPORTANT]
> El OCR puede equivocarse con letra manuscrita, sellos o escaneos borrosos: revisa los datos importantes (nombres, cifras, CURP) antes de copiarlos.
>
> Un PDF protegido con contraseña para abrir aparece marcado como **«Protegido o dañado»**: el botón **Ir a Desbloquear** te lleva a [Desbloquear](../pdf/desbloquear.md).

---

<div align="center">

[📄 Herramientas PDF](../herramientas-pdf.md) · [🖼️ Herramientas de imágenes](../herramientas-imagenes.md)

</div>
