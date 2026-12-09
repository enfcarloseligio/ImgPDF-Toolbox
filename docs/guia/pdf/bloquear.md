<div align="center">

# 🔒 Bloquear

**Bloquea tus PDF con contraseña y decide qué se puede hacer con ellos.**

[📄 Herramientas PDF](../herramientas-pdf.md)

</div>

> [!TIP]
> 📍 **Dónde está:** **Herramientas PDF › Seguridad › Bloquear**. También puedes pulsar `Ctrl+K` y escribir «bloquear».

![Bloquear en ImgPDF Toolbox](../img/bloquear.webp)

## 🎯 Para qué sirve

Agrega una contraseña de **permisos** (obligatoria) y, si quieres, otra para **abrir** el documento. Con los permisos decides si quien lo abra puede imprimir, copiar, modificar o comentar.

## 🪜 Paso a paso

1. Agrega tus PDF con **Seleccionar** o arrastrándolos a la zona de archivos.
2. Escribe la **contraseña de permisos** y, si la necesitas, la **contraseña para abrir** (el indicador te dice si es débil, media o fuerte; **Mostrar** deja ver lo escrito).
3. Elige un atajo de permisos (**Solo lectura**, **Permitir imprimir** —recomendado—, **Imprimir y comentar** o **Todo excepto modificar**) o marca uno por uno lo que **permites**.
4. Revisa el resumen y el recuadro **Qué protege y qué no**.
5. Elige la **carpeta de salida** (la app recuerda la última que usaste).
6. Pulsa el botón, que dice cuántos PDF se van a bloquear (**Bloquear 1 PDF**, por ejemplo). Salen con la terminación `-protegido.pdf`.

## ⚙️ Opciones

| Opción | Qué hace |
|---|---|
| **Contraseña de permisos** | Obligatoria. Quien la conozca podrá quitar el bloqueo con [Desbloquear](desbloquear.md). |
| **Contraseña para abrir** | Opcional. Sin ella el PDF no se abre. Debe ser distinta de la de permisos. |
| **Imprimir** | Permite imprimir el documento. |
| **Copiar texto e imágenes** | Permite seleccionar y copiar el contenido. |
| **Modificar y reorganizar páginas** | Permite cambiar el documento. |
| **Comentar y rellenar formularios** | Permite anotar y llenar campos. |

## ⚠️ Ten en cuenta

> [!IMPORTANT]
> Guarda tus contraseñas: **no se pueden recuperar**. La app no las guarda en ningún lado.
>
> Usa cifrado RC4 de 128 bits. Los lectores de PDF habituales respetan los permisos, pero otras herramientas pueden ignorarlos: para información sensible, usa la **contraseña para abrir**.

---

<div align="center">

[← Desbloquear](desbloquear.md) · [📄 Herramientas PDF](../herramientas-pdf.md) · [Firmar →](firmar.md)

</div>
