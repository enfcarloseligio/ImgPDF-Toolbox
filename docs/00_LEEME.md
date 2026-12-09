<div align="center">

# 📚 Documentación de ImgPDF Toolbox

**Convierte, organiza y protege tus PDFs e imágenes — todo en tu equipo, sin subir nada a internet.**

![Versión](https://img.shields.io/badge/versi%C3%B3n-3.10.17-0A66C2)
![Plataforma](https://img.shields.io/badge/plataforma-Windows-0F172A)
![Privacidad](https://img.shields.io/badge/privacidad-100%25%20local-16A34A)
![Motores](https://img.shields.io/badge/motores-Ghostscript%20%2B%20ImageMagick-06B6D4)
![Docs](https://img.shields.io/badge/docs-en%20espa%C3%B1ol-F59E0B)

</div>

---

> [!NOTE]
> Los archivos están numerados en **orden de lectura**: de lo más estable (qué y cómo es el producto) a lo más cambiante (qué se hace y en qué estado está).

## 🧭 Mapa de la documentación

| N.º | Documento | ❓ Responde a | 🕒 Cuándo consultarlo |
|:---:|---|---|---|
| 00 | 📚 [LEEME](00_LEEME.md) | Dónde está cada cosa | Al llegar al proyecto |
| 01 | 📘 [REQUISITOS](01_REQUISITOS.md) | **Qué** construimos y **por qué** | Antes de proponer o priorizar una función |
| 02 | 🏗️ [ARQUITECTURA](02_ARQUITECTURA.md) | **Cómo** funciona por dentro | Antes de tocar código o añadir una herramienta |
| 03 | 🎨 [DISEÑO](03_DISEÑO.md) | Cómo debe **verse y sentirse** | Antes de crear o cambiar interfaz |
| 04 | 📜 [REGLAS](04_REGLAS.md) | Las **reglas** de desarrollo | Siempre, antes de programar |
| 05 | ⚖️ [DECISIONES](05_DECISIONES.md) | Decisiones **permanentes** y su razón | Antes de cambiar algo estructural |
| 06 | 🔐 [SEGURIDAD](06_SEGURIDAD.md) | Requisitos y **riesgos** de seguridad | Antes de tocar datos, archivos o procesos |
| 07 | 🧪 [PLAN DE PRUEBAS](07_PLAN_DE_PRUEBAS.md) | Qué significa que algo **funciona** | Antes de publicar cada versión |
| 08 | 📋 [TAREAS](08_TAREAS.md) | El **plan**: versiones, tareas y orden | Para elegir la siguiente tarea |
| 09 | 🧠 [MEMORIA](09_MEMORIA.md) | El **estado de hoy** y el siguiente paso | Al empezar y al cerrar una sesión |

## 🔀 Cómo se relacionan

```mermaid
flowchart TD
  R["📘 Requisitos<br/>qué y por qué"] --> A["🏗️ Arquitectura<br/>cómo"]
  R --> D["🎨 Diseño<br/>cómo se ve"]
  A --> G["📜 Reglas"]
  D --> G
  G --> X["⚖️ Decisiones<br/>lo permanente"]
  G --> S["🔐 Seguridad"]
  R --> T["📋 Tareas<br/>el plan"]
  T --> P["🧪 Plan de pruebas<br/>cómo comprobar"]
  T --> M["🧠 Memoria<br/>el estado de hoy"]
```

## 🗂️ Dónde va cada cosa

| Si quieres… | Mira en |
|---|---|
| 🗺️ La **planificación de versiones** y sus tareas | [08 TAREAS](08_TAREAS.md) (detalle) · [01 REQUISITOS](01_REQUISITOS.md) (solo un resumen) |
| 📍 En qué punto estamos **hoy** | [09 MEMORIA](09_MEMORIA.md) (no lleva el plan: enlaza a TAREAS) |
| 🧱 Lo que **no debe cambiar** sin pensarlo | [05 DECISIONES](05_DECISIONES.md) |
| ✅ Saber si una tarea **quedó bien** | [07 PLAN DE PRUEBAS](07_PLAN_DE_PRUEBAS.md) |
| 📖 Cómo se **usa** cada herramienta | [Guía de usuario](guia/herramientas-pdf.md) |

## 📖 Guía de usuario

Para quien **usa** la app (no para quien la programa): qué hace cada herramienta y cómo se usa, paso a paso. Está en [`guia/`](guia/herramientas-pdf.md):

| Índice | Contenido |
|---|---|
| 📄 [Herramientas PDF](guia/herramientas-pdf.md) | Las 25 herramientas de PDF por grupo, con una página para cada una en `guia/pdf/` |
| 🖼️ [Herramientas de imágenes](guia/herramientas-imagenes.md) | Las 21 herramientas de imagen por grupo, con una página para cada una en `guia/imagenes/` |

Las cinco herramientas que están en las dos categorías (Rotar, OCR, las dos marcas de agua y Testar) tienen una sola página en `guia/comunes/`, enlazada desde los dos índices. Cada página enlaza de vuelta a su índice y a la herramienta anterior y siguiente, y muestra una captura de la herramienta (`guia/img/`, en WebP).

> [!IMPORTANT]
> Al cambiar una herramienta (opciones, textos o botones), se actualiza también su página de la guía y, si cambia cómo se ve, su captura.

## 🚀 Empezar rápido

1. 📘 Lee **REQUISITOS** para entender el producto.
2. 🏗️ Lee **ARQUITECTURA** y 📜 **REGLAS** antes de tocar código.
3. 📋 Elige la siguiente tarea en **TAREAS** y revisa 🧠 **MEMORIA** para ver el estado.
4. 🧪 Al terminar, recorre el apartado correspondiente del **PLAN DE PRUEBAS**.

## 📎 Otros archivos de apoyo (en la raíz del repositorio)

- 📄 `README.md` — presentación pública, instalación y lista de herramientas.
- 🎨 `identidad enfcarloseligio.md` — identidad visual original.
- 🔣 `ICONOS.txt` — dónde se usa cada icono y cómo reemplazarlo.
- 🖼️ `docs/img/` — capturas del README.
- 📖 `docs/guia/` — guía de usuario (ver arriba).
