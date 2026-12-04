# 🧠 MEMORIA — Estado actual del proyecto

> [!NOTE]
> Foto del momento: qué está hecho, qué falta y qué sigue. Se **actualiza al cerrar cada sesión de trabajo importante**. El plan completo está en [08_TAREAS](08_TAREAS.md) y las decisiones permanentes en [05_DECISIONES](05_DECISIONES.md).

**📅 Última actualización:** 4 de diciembre de 2026

## 📍 Estado actual

| | |
|---|---|
| 🏷️ **Versión publicada** | **2.3.1** (etiqueta `v2.3.1` en `main`) |
| 📦 **Instalador** | `ImgPDF-Toolbox/dist/ImgPDF Toolbox Setup 2.3.1.exe` (sin firmar) |
| 🚢 **Release de GitHub** | ⏳ aún no publicado |
| 🌿 **Ramas** | solo `main` |
| ➡️ **Siguiente versión** | 🧽 2.3.2 (pulido menor) → 📄 3.0.0 (PDF esencial) |

## 🗺️ Hoja de ruta

El detalle por tarea está en [08_TAREAS](08_TAREAS.md). Resumen:

`2.3.2` 🧽 pulido menor → `3.0.0` 📄 PDF esencial → `3.1.0` 🔎 OCR → `3.2.0` 🎨 ajustes de imagen → `3.3.0` 🔒 privacidad y metadatos → `3.4.0` 📐 maquetación de PDF → `3.5.0` 🧩 composición de imágenes → `3.6.0` 🧰 extracción y utilidades → `4.0.0` 🏁 consolidación.

> [!IMPORTANT]
> Toda la ruta se hace con **Ghostscript** e **ImageMagick**. El OCR usa el Tesseract que ya trae Ghostscript (probado con 10.08, en español).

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

**2.3.2 (pulido menor):** se pidió a una revisión externa una lista de mejoras menores; falta decidir cuáles entran (T-182-2). Sigue pendiente la instalación limpia en un equipo sin las herramientas (T-182-1).

## ⚠️ Problemas y límites conocidos

- 🎨 Quitar fondo solo maneja fondos de color (sin IA); el retoque con pincel se aplica solo a la primera imagen de un lote.
- 🎞️ Los GIF animados conservan sus fotogramas solo al convertir a GIF o WebP; HEIC es de solo lectura.
- 🔁 Un JPG girado cambia solo su etiqueta de orientación: un visor muy antiguo que la ignore lo mostraría sin girar.
- 🔁 Un JPG con EXIF sin orientación pierde ese EXIF al girarse (se sustituye por uno mínimo).
- 🔐 Los PDF protegidos deben desbloquearse antes de girarlos.
- 🖱️ Sin probar con mouse real ni con archivos del Explorador: arrastre del pincel, reordenar miniaturas y soltar archivos.
- 🛡️ Riesgos de seguridad abiertos: ver [06_SEGURIDAD](06_SEGURIDAD.md) (se cierran en la 4.0.0).
- ✍️ El instalador no está firmado (aviso de SmartScreen).

## 📎 Archivos de apoyo

- 🎨 `identidad enfcarloseligio.md`: identidad visual (colores, tipografías, botones).
- 🔣 `ICONOS.txt`: dónde se usa cada icono y cómo reemplazarlo.
- 📦 `extraResources/`: instaladores de Ghostscript e ImageMagick (no versionados); deben existir con los nombres definidos en `src/ipc-system.js`. Desde la 3.1.0 incluirá también `tessdata/` con los idiomas del OCR.

## ➡️ Siguiente paso

Elegir las mejoras menores de la 2.3.2 y cerrarla. Luego iniciar 3.0.0 con la reorganización del menú PDF (T-190-0).

## 🔄 Cómo mantener este archivo

Al cerrar una sesión importante: actualizar la fecha, mover lo terminado a «Completado», dejar claro cuál es la tarea actual y el siguiente paso, y anotar los problemas nuevos.
