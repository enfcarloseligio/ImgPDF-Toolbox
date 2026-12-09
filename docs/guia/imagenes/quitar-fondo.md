<div align="center">

# 🪄 Quitar fondo

**Vuelve transparente un fondo de color liso.**

[🖼️ Herramientas de imágenes](../herramientas-imagenes.md)

</div>

> [!TIP]
> 📍 **Dónde está:** **Herramientas Imágenes › Editar › Quitar fondo**. También puedes pulsar `Ctrl+K` y escribir «quitar fondo».

![Quitar fondo en ImgPDF Toolbox](../img/quitar-fondo.webp)

## 🎯 Para qué sirve

Elimina un fondo de color uniforme (blanco, de estudio o pantalla verde) y lo deja transparente. Funciona muy bien con fondos lisos; **no recorta siluetas sobre fondos complejos** (una persona en la calle, por ejemplo).

**Úsala cuando…**

- Tienes tu firma escaneada sobre papel blanco y la quieres usar en [Firmar](../pdf/firmar.md) o como [Marca de agua de imagen](../comunes/marca-de-agua-imagen.md).
- Un logotipo viene con fondo blanco y lo necesitas transparente.

## 🪜 Paso a paso

1. Abre una imagen. La lista muestra sus dimensiones, su peso y su formato.
2. Elige el **método** y, en **1. Colores de fondo**, el color con el gotero sobre la vista previa (el valor HEX, RGB o HSL está en **Elegir color manualmente**, plegado).
3. En **2. Tolerancia**, elige un atajo (Fondo liso 8 %, Foto de producto 12 % —recomendado— o Sombras suaves 24 %) o mueve el deslizador hasta que el fondo desaparezca sin comerse el dibujo.
4. En **3. Vista previa y retoque**, corrige a mano con el **pincel** para restaurar o borrar zonas. **Restablecer** vuelve a los valores iniciales.
5. Elige la **carpeta de salida** (la app recuerda la última que usaste).
6. Pulsa el botón (**Quitar fondo a 1 imagen**, por ejemplo). Sale como `-sinfondo.png`.

## ⚙️ Opciones

| Opción | Qué hace |
|---|---|
| **Desde los bordes** (recomendado) | Quita solo el fondo conectado con los bordes; respeta el mismo color dentro de la figura. |
| **Todo el color** | Quita ese color en toda la imagen, también dentro de la figura. |
| **Colores de fondo** | Uno o varios, con gotero o valor HEX, RGB o HSL. |
| **Tolerancia** | Cuanto mayor, más tonos parecidos al fondo se eliminan. Atajos: 8 %, 12 % (recomendado) y 24 %. |
| **Suavizar el borde** | Evita un contorno dentado alrededor de la figura. |
| **Pincel: restaurar / borrar** | Corrige a mano, con el tamaño de pincel que elijas. |

## 💡 Consejos

- Si el fondo tiene dos tonos (por ejemplo, una sombra), agrega los dos colores en lugar de subir mucho la tolerancia.
- Usa el zoom de la vista previa para revisar los bordes.

## ⚠️ Ten en cuenta

> [!IMPORTANT]
> El resultado se guarda en **PNG** para conservar la transparencia: un JPG no puede tener fondo transparente.

---

<div align="center">

[← Redimensionar](redimensionar.md) · [🖼️ Herramientas de imágenes](../herramientas-imagenes.md) · [Rotar →](../comunes/rotar.md)

</div>
