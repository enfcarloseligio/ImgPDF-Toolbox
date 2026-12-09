# 📋 TAREAS — Plan de trabajo y hoja de ruta

> [!NOTE]
> Se trabaja **una tarea a la vez**: implementar → probar ([07_PLAN_DE_PRUEBAS](07_PLAN_DE_PRUEBAS.md)) → revisar → marcar → siguiente.
> Cada versión cierra con: README actualizado, número de versión, etiqueta `vX.Y.Z`, subida a `main` e instalador. Ver [04_REGLAS](04_REGLAS.md).

> [!IMPORTANT]
> **Principio de la ruta:** todo lo nuevo se construye con **Ghostscript** e **ImageMagick**, sin dependencias nuevas. La única excepción es `pdf-lib` (ya incluida desde 2.3.0), solo para ediciones estructurales que **no deben reprocesar** el contenido del PDF (giro de páginas y metadatos). Ver [05_DECISIONES](05_DECISIONES.md) ADR-019.

**Leyenda:** ✅ hecho · ⏳ en curso · 🔜 pendiente · **Esfuerzo:** `S` pequeño · `M` medio · `L` grande

---

## 🗺️ Ruta por etapas

Numeración [Semantic Versioning](https://semver.org/lang/es/) `MAYOR.MENOR.PARCHE`: cada número mayor es una etapa, el menor una función nueva y el parche una corrección.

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

| Versión | Tema | Motor principal | Estado |
|---|---|---|---|
| 2.3.0 | 🚀 Quitar fondo avanzado, miniaturas, vistas previas, Canvas, Rotar sin pérdida | Ghostscript + ImageMagick | ✅ Publicada |
| 2.3.1 | 🩹 Estabilización: detección de ImageMagick tras instalarlo | — | ✅ Publicada |
| 2.3.2 | 🧽 Pulido menor y conteo de páginas en Separar PDF | — | ✅ Publicada |
| 3.0.0 | 📄 PDF esencial | Ghostscript + pdf-lib | ✅ Publicada |
| 3.1.0 | 🔎 OCR (texto buscable) | Ghostscript (Tesseract integrado) | ✅ Publicada |
| 3.2.0 | 🎨 Ajustes de imagen | ImageMagick | ✅ Publicada |
| 3.3.0 | 🔒 Privacidad y metadatos | ImageMagick + Ghostscript + pdf-lib | ✅ Publicada |
| 3.4.0 | 📐 Maquetación de PDF | pdf-lib + Ghostscript | ✅ Publicada |
| 3.5.0 | 🧩 Composición de imágenes | ImageMagick | ✅ Publicada |
| 3.6.0 | 🧰 Extracción y utilidades | pdf-lib + Ghostscript + ImageMagick | ✅ Publicada |
| 3.6.1 | ♿ Pulido: accesibilidad, estabilidad y arranque | — | ✅ Publicada |
| 3.7.0 | ✏️ Editar PDF, rellenar formularios, insertar páginas, ayuda y buscador | pdf-lib + Ghostscript | ✅ Publicada |
| 3.7.1 | 🔤 Fuentes en Editar PDF, Google Fonts corregido y mejoras de Firmar | pdf-lib + fontkit + ImageMagick | ✅ Publicada |
| 3.8.0 | 🔔 Aviso de versión de la app en Actualizar, Testar en Privacidad y comprobación antes de empaquetar | — | ✅ Publicada |
| 3.8.1 | 🧭 Menú en cuatro temas por categoría y giro de la firma arrastrando | — | ✅ Publicada |
| 3.8.2 | 🎯 Menú personalizado según el uso de cada persona | — | ✅ Publicada |
| 3.8.3 | 📝 Extraer texto como Markdown o HTML y recuadro girado de la firma | Ghostscript | ✅ Publicada |
| 3.8.4 | 🔔 Revisión de versión al abrir y aviso en la cabecera | — | ✅ Publicada |
| 3.8.5 | 🩹 Correcciones de Extraer texto en Markdown y HTML | — | ✅ Publicada |
| 3.9.0 | ✏️ Editar PDF más fácil (propiedades junto a la página, colores de un clic, flechas por extremos) | pdf-lib | ✅ Publicada |
| 3.9.1 | 🩹 Editar PDF compacto: se escribe directo sobre la página, botones N y C, alineación con íconos (con justificado) y el corrector solo con sus opciones | pdf-lib | ✅ Publicada |
| 3.10.0 | 📋 Crear formulario: respuesta corta o larga, casillas, opción única y listas como campos reales del PDF | pdf-lib | ✅ Publicada |
| 3.10.1 | 🎨 Base común más clara y accesible: más espacio para la vista previa, contraste AA en textos y bordes, progreso con porcentaje, carpeta del resultado a la vista y nombres para lectores de pantalla | — | ✅ Publicada |
| 3.10.2 | 🎨 Formularios más claros: grupos y opciones visibles al crear, buscador y filtro por página al rellenar, listas que admiten otra respuesta y aviso al aplanar | — | ✅ Publicada |
| 3.10.3 | 🎨 Firmar y Testar más claros: la página a la vista, contraseña visible a voluntad, colocar con el teclado, aviso de qué falta para exportar, recordatorio de metadatos y división del PDF en Testar | — | ✅ Publicada |
| 3.10.4 | 🎨 Unir y Separar más claros: páginas de cada archivo y total, PDF protegidos marcados, reordenar con el teclado, y antes de separar cuántos archivos saldrán, con sus nombres y rangos revisados al escribir | — | ✅ Publicada |
| 3.10.5 | 🎨 Organizar páginas más clara: barra agrupada que activa solo lo que aplica, Deshacer, tamaño de miniaturas, casilla, giro y página original visibles en cada miniatura, botón que dice cuántas páginas saldrán y aviso de PDF protegidos | — | ✅ Publicada |
| 3.10.6 | 🎨 Comprimir PDF e imágenes más claros: niveles con nombres de uso y uno recomendado, archivos primero, páginas y peso de cada PDF, PDF protegidos marcados, ahorro por archivo y total (y aviso si crece), opciones avanzadas de imágenes plegadas y botón que dice cuántos archivos | — | ✅ Publicada |
| 3.10.7 | 🎨 PDF → IMG e IMG → PDF más claros: resolución con nombres de uso, PNG o JPG explicados, cuántas imágenes o PDF saldrán y con qué nombres, PDF protegidos marcados con atajo a Desbloquear, aviso de lotes pesados, grupos de N con botones rápidos y paso directo entre las dos | — | ✅ Publicada |
| 3.10.8 | 🎨 OCR y Extraer texto más claros: resultado y formatos explicados por su uso, opciones de calidad del OCR plegadas con su resumen, páginas y peso de cada PDF, protegidos con atajo a Desbloquear, prueba de la primera página recomendada y paso directo escaneo → OCR → Extraer texto | — | ✅ Publicada |
| 3.10.9 | 🎨 Extraer imágenes, Grises / B y N y Estándares más claros: cuántas imágenes saldrán antes de extraer, grises o blanco y negro explicados por su uso (con paso a OCR), los tres PDF/A más usados a la vista con cuándo usarlos y qué cambia, páginas y peso de cada PDF y protegidos con atajo a Desbloquear | — | ✅ Publicada |
| 3.10.10 | 🎨 Marca texto, Marca imagen y Foliar más claros: cuadrícula de posición con teclado igual en las tres, sugerencias de texto y colores de un clic, tamaños de logotipo con nombre y aviso de JPG sin transparencia, formatos de folio con ejemplo (folio arriba a la derecha por omisión), tipografía y márgenes plegados, páginas y peso de cada PDF y protegidos con atajo a Desbloquear | — | ✅ Publicada |
| 3.10.11 | 🎨 Menú de PDF reordenado por uso (Convertir empieza por PDF → IMG; Editar, por Editar PDF y las marcas de agua; Seguridad, por Desbloquear y Bloquear), nombres más claros («Marca de texto», «Marca de imagen» y «Bloquear», antes «Proteger»), confirmación antes de restablecer el orden del menú (F1) y Rotar, Márgenes y tamaño y Páginas por hoja más claros: páginas y peso de cada PDF con atajo a Desbloquear, resumen con la terminación de salida, botón que dice qué va a hacer, Carta como tamaño por omisión y opciones poco usadas de Páginas por hoja plegadas | — | ✅ Publicada |
| 3.10.12 | 🎨 Bloquear, Desbloquear, Metadatos, Aplanar y Flujo de firma más claros: qué protege cada una y qué no, atajos de permisos y fortaleza de contraseña en Bloquear (las contraseñas no se guardan), Desbloquear recibe el PDF desde «Ir a Desbloquear» y distingue restricciones de contraseña para abrir, Metadatos avisa qué datos se exponen, Aplanar explica qué cambia, Flujo de firma pone primero cómo entregar el resultado y ofrece OCR al terminar | — | ✅ Publicada |
| 3.10.13 | 🎨 Recortar, Redimensionar y Voltear más claros: dimensiones, peso y formato de cada imagen, proporciones de recorte por uso (perfil, Instagram, historia, portada, pasaporte) y recuadro que se mueve y cambia de tamaño con el teclado, tamaños por uso al redimensionar (redes, correo, web, impresión) con «no ampliar» activado por omisión y explicación de voltear frente a rotar | — | ✅ Publicada |
| 3.10.14 | 🎨 Ajustes de color, Nitidez y ruido y Quitar fondo más claros: ajustes rápidos por uso (foto oscura, documento escaneado, foto deslavada; foto borrosa, poca luz, texto), aviso de halos al enfocar en alto, Quitar fondo en tres pasos (gotero, tolerancia con atajos, pincel) avisando que es para fondos lisos y guarda en PNG, dimensiones, peso y formato de cada imagen y botón Restablecer | — | ✅ Publicada |
| 3.10.15 | 🎨 Convertir imágenes y Metadatos y GPS más claros: formatos por uso (web, compatible con todo, transparencia, icono, animación, impresión) con aviso previo si se pierde la transparencia o la animación y nota para HEIC de iPhone, aviso destacado cuando una foto dice dónde se tomó, quitar todo como lo recomendado para compartir y dimensiones, peso y formato de cada imagen | — | ✅ Publicada |
| 3.10.16 | 🎨 Collage y GIF animado más claros: formatos de collage por uso (publicación cuadrada, historia vertical, hoja de contactos), «Completa» frente a «Rellenar la celda» explicado, duraciones de animación por uso, GIF frente a WebP animado, aviso de peso, vista previa que se pausa, lista que se reordena con Ctrl + flechas y resumen con el tamaño final y el nombre real de salida | — | ✅ Publicada |
| 3.10.17 | 🎨 Marco y esquinas, Mosaicos, Juego de iconos y Comparar más claros (cierre del plan 3.10.x de experiencia de usuario): estilos de marco y atajos de mosaicos por uso, tamaños de iconos según la documentación oficial con aviso si la imagen no es cuadrada o es menor a 1024 px, umbral de Comparar explicado, Restablecer en las cuatro y peso de cada imagen también en Recortar | — | ✅ Publicada |
| 4.0.0 | 🏁 Consolidación y madurez | — | 🔜 |

---

## 📜 Historial publicado

### 1️⃣ Imagen ↔ PDF

- ✅ **1.0.0** Imagen a PDF y PDF a imagen, unir y separar PDF, con arrastrar y soltar (el objetivo inicial: preparar documentos para firmar)
- ✅ **1.1.0** Reorganización del código de la aplicación
- ✅ **1.2.0** Marca de agua en mosaico, configuraciones guardadas y Google Fonts
- ✅ **1.3.0** Interfaz por categorías con rutas, tipografía responsive con fuentes empaquetadas, código modular y lista ordenable en PDF a imagen
- ✅ **1.4.0** Iconos SVG, gestión de herramientas, progreso real en todas las herramientas e inserción al soltar
- ✅ **1.4.1** Rediseño por pasos, calidad sin pérdida y paleta de identidad

### 2️⃣ Herramientas de imagen y firma

- ✅ **2.0.0** Herramientas de imagen (convertir, recortar, redimensionar, comprimir, quitar fondo)
- ✅ **2.0.1** Mejoras de flujo y calidad
- ✅ **2.1.0** Testar con avance guardado
- ✅ **2.2.0** Firmar, Flujo de firma, rangos en IMG → PDF y opciones adaptables
- ✅ **2.2.1** Firmas protegidas con contraseña y por nombre
- ✅ **2.2.2** Vista previa real y peso de fuente funcional
- ✅ **2.2.3** Validación de Ghostscript tras instalar, aviso de reinicio, iconos más definidos
- ✅ **2.3.0** Quitar fondo avanzado, miniaturas, vistas previas, modo Canvas, perfiles de DPI y calidad, Rotar sin pérdida
- ✅ **2.3.1** Detección de ImageMagick tras instalarlo desde la app, sin reiniciar el equipo
- ✅ **2.3.2** Conteo de páginas correcto en Separar PDF, validaciones de rangos y números, Estándares PDF con teclado y uniformidad de textos e iconos

### 3️⃣ Suite PDF completa

- ✅ **3.0.0** Menú por temas, Organizar páginas con miniaturas, Proteger con contraseña y permisos, Escala de grises y blanco y negro; los PDF ilegibles ya no se convierten en una página en blanco
- ✅ **3.1.0** OCR: PDF o imagen escaneada → PDF con texto buscable y/o `.txt`, idiomas descargables, modelo rápido o preciso; instaladores internos con nombres genéricos
- ✅ **3.2.0** Ajustes de imagen: Voltear y espejar (JPG sin recomprimir), Ajustes de color y Nitidez y ruido, con comparación «Antes / Después»
- ✅ **3.2.1** OCR: catálogo completo de Tesseract (123 idiomas y 37 escrituras) con buscador que muestra la lista al hacer clic y filtra al escribir; descargas validadas por tamaño exacto
- ✅ **3.3.0** Privacidad: Metadatos del PDF (borrar o editar sin reprocesar, sin dejar copias antiguas), Metadatos y GPS de fotos (JPG y WebP sin recomprimir) y Aplanar formularios y anotaciones; cada herramienta muestra primero lo que guarda cada archivo
- ✅ **3.4.0** Maquetación: Páginas por hoja (2 a 16, cuadernillo) y Márgenes y tamaño (recortar márgenes, A4/Carta…, agregar margen), con vista previa hoja por hoja; versión de la app visible en splash, cabecera y pie
- ✅ **3.5.0** Composición: Collage y hoja de contactos, Mosaicos, GIF o WebP animado y Marco y esquinas, con vista previa
- ✅ **3.6.0** Extracción y utilidades: Extraer imágenes y texto de un PDF, Comparar imágenes y Juego de iconos
- ✅ **3.6.1** Pulido a partir de una auditoría de rendimiento, accesibilidad y buenas prácticas
- ✅ **3.7.0** Editar PDF, Rellenar formulario, insertar páginas en Organizar, buscador (Ctrl+K), Ayuda (F1) y consulta de versiones
- ✅ **3.7.1** Fuentes del equipo y de Google Fonts en Editar PDF, descarga de Google Fonts corregida y Firmar con giro, tamaño recordado, exportación por bloques o rangos y contraseña segura
- ✅ **3.8.0** La pantalla Actualizar avisa si hay una versión nueva de la app; Testar pasa a Privacidad (PDF e imágenes) y «Anotar y ocultar» se divide en Anotar y Privacidad; botones «Ir a … en PDF / en imágenes»; comprobación de dependencias antes de empaquetar
- ✅ **3.8.1** Menú en cuatro temas por categoría (PDF: Organizar, Convertir, Editar y Seguridad; imágenes: Convertir, Editar, Crear y Seguridad), de lo más usado a lo menos usado, y giro de la firma arrastrando una bolita
- ✅ **3.8.2** Menú personalizado: dentro de cada tema, las herramientas que más abre cada persona pasan a la izquierda; se puede restablecer el orden original en Ayuda (F1)
- ✅ **3.8.3** Extraer texto como Markdown o HTML (títulos, párrafos, incisos y notas reconstruidos, sin encabezados repetidos) y recuadro de la firma que gira con ella
- ✅ **3.8.4** Al abrir, la app revisa si hay una versión nueva (se puede apagar en Ayuda) y lo avisa en gris junto a su versión en la cabecera; el aviso lleva a Actualizar
- ✅ **3.8.5** Extraer texto en Markdown y HTML: los encabezados y pies se reconocen por su posición fija (ya no se pierden renglones del cuerpo) y los apartados que terminan en dos puntos no salen como título
- ✅ **3.9.0** Editar PDF: propiedades junto a la página, colores de un clic (también corrector y resaltado) y flechas y líneas que se giran desde sus extremos
- ✅ **3.9.1** Editar PDF compacto: se escribe directo sobre la página, botones N y C, alineación con íconos (con justificado) y el corrector solo con sus opciones
- ✅ **3.10.0** Crear formulario: respuesta corta o larga, casillas, opción única y listas como campos reales del PDF
- ✅ **3.10.1** Base común más clara y accesible: más espacio para la vista previa, contraste AA en textos y bordes, progreso con porcentaje, carpeta del resultado a la vista y nombres para lectores de pantalla
- ✅ **3.10.2** Formularios más claros: grupos y opciones visibles al crear, buscador y filtro por página al rellenar, listas que admiten otra respuesta y aviso al aplanar
- ✅ **3.10.3** Firmar y Testar más claros: la página a la vista, contraseña visible a voluntad, colocar con el teclado, aviso de qué falta para exportar, recordatorio de metadatos y división del PDF en Testar
- ✅ **3.10.4** Unir y Separar más claros: páginas de cada archivo y total, PDF protegidos marcados, reordenar con el teclado, y antes de separar cuántos archivos saldrán, con sus nombres y rangos revisados al escribir
- ✅ **3.10.5** Organizar páginas más clara: barra agrupada que activa solo lo que aplica, Deshacer, tamaño de miniaturas, casilla, giro y página original visibles en cada miniatura, botón que dice cuántas páginas saldrán y aviso de PDF protegidos
- ✅ **3.10.6** Comprimir PDF e imágenes más claros: niveles con nombres de uso y uno recomendado, archivos primero, páginas y peso de cada PDF, PDF protegidos marcados, ahorro por archivo y total (y aviso si crece), opciones avanzadas de imágenes plegadas y botón que dice cuántos archivos
- ✅ **3.10.7** PDF → IMG e IMG → PDF más claros: resolución con nombres de uso, PNG o JPG explicados, cuántas imágenes o PDF saldrán y con qué nombres, PDF protegidos marcados con atajo a Desbloquear, aviso de lotes pesados, grupos de N con botones rápidos y paso directo entre las dos
- ✅ **3.10.8** OCR y Extraer texto más claros: resultado y formatos explicados por su uso, opciones de calidad del OCR plegadas con su resumen, páginas y peso de cada PDF, protegidos con atajo a Desbloquear, prueba de la primera página recomendada y paso directo escaneo → OCR → Extraer texto
- ✅ **3.10.9** Extraer imágenes, Grises / B y N y Estándares más claros: cuántas imágenes saldrán antes de extraer, grises o blanco y negro explicados por su uso (con paso a OCR), los tres PDF/A más usados a la vista con cuándo usarlos y qué cambia, páginas y peso de cada PDF y protegidos con atajo a Desbloquear
- ✅ **3.10.10** Marca texto, Marca imagen y Foliar más claros: cuadrícula de posición con teclado igual en las tres, sugerencias de texto y colores de un clic, tamaños de logotipo con nombre y aviso de JPG sin transparencia, formatos de folio con ejemplo (folio arriba a la derecha por omisión), tipografía y márgenes plegados, páginas y peso de cada PDF y protegidos con atajo a Desbloquear
- ✅ **3.10.11** Menú de PDF reordenado por uso (Convertir empieza por PDF → IMG; Editar, por Editar PDF y las marcas de agua; Seguridad, por Desbloquear y Bloquear), nombres más claros («Marca de texto», «Marca de imagen» y «Bloquear», antes «Proteger»), confirmación antes de restablecer el orden del menú (F1) y Rotar, Márgenes y tamaño y Páginas por hoja más claros: páginas y peso de cada PDF con atajo a Desbloquear, resumen con la terminación de salida, botón que dice qué va a hacer, Carta como tamaño por omisión y opciones poco usadas de Páginas por hoja plegadas
- ✅ **3.10.12** Bloquear, Desbloquear, Metadatos, Aplanar y Flujo de firma más claros: qué protege cada una y qué no, atajos de permisos y fortaleza de contraseña en Bloquear (las contraseñas no se guardan), Desbloquear recibe el PDF desde «Ir a Desbloquear» y distingue restricciones de contraseña para abrir, Metadatos avisa qué datos se exponen, Aplanar explica qué cambia, Flujo de firma pone primero cómo entregar el resultado y ofrece OCR al terminar
- ✅ **3.10.13** Recortar, Redimensionar y Voltear más claros: dimensiones, peso y formato de cada imagen, proporciones de recorte por uso (perfil, Instagram, historia, portada, pasaporte) y recuadro que se mueve y cambia de tamaño con el teclado, tamaños por uso al redimensionar (redes, correo, web, impresión) con «no ampliar» activado por omisión y explicación de voltear frente a rotar
- ✅ **3.10.14** Ajustes de color, Nitidez y ruido y Quitar fondo más claros: ajustes rápidos por uso (foto oscura, documento escaneado, foto deslavada; foto borrosa, poca luz, texto), aviso de halos al enfocar en alto, Quitar fondo en tres pasos (gotero, tolerancia con atajos, pincel) avisando que es para fondos lisos y guarda en PNG, dimensiones, peso y formato de cada imagen y botón Restablecer
- ✅ **3.10.15** Convertir imágenes y Metadatos y GPS más claros: formatos por uso (web, compatible con todo, transparencia, icono, animación, impresión) con aviso previo si se pierde la transparencia o la animación y nota para HEIC de iPhone, aviso destacado cuando una foto dice dónde se tomó, quitar todo como lo recomendado para compartir y dimensiones, peso y formato de cada imagen
- ✅ **3.10.16** Collage y GIF animado más claros: formatos de collage por uso (publicación cuadrada, historia vertical, hoja de contactos), «Completa» frente a «Rellenar la celda» explicado, duraciones de animación por uso, GIF frente a WebP animado, aviso de peso, vista previa que se pausa, lista que se reordena con Ctrl + flechas y resumen con el tamaño final y el nombre real de salida
- ✅ **3.10.17** Marco y esquinas, Mosaicos, Juego de iconos y Comparar más claros (cierre del plan 3.10.x de experiencia de usuario): estilos de marco y atajos de mosaicos por uso, tamaños de iconos según la documentación oficial con aviso si la imagen no es cuadrada o es menor a 1024 px, umbral de Comparar explicado, Restablecer en las cuatro y peso de cada imagen también en Recortar

---

## 🩹 Versión 2.3.1 — Estabilización (parche)

- [x] **T-181-1** Probar 2.3.0 con uso real (firmas, reportes y flujo diario) `S`
- [x] **T-181-2** Corregir lo que salga de las pruebas: ImageMagick no se detectaba tras instalarlo desde la app hasta reiniciar el equipo. Las rutas de búsqueda estaban mal escritas (`'C:\Program Files'` se leía como `C:Program Files`); ahora se busca por el registro (`HKLM\SOFTWARE\ImageMagick\Current`, `BinPath`), luego en Program Files según las variables de entorno y, al cerrarse el instalador, con `magick -version` como último recurso `M`

## 🧽 Versión 2.3.2 — Pulido menor (parche)

- [x] **T-182-2** Mejoras menores de la revisión externa de la 2.3.1 (las 11, verificadas en el código y probadas en la app) `M`
  - [x] Tras instalar desde la pantalla de inicio, la cabecera y «Actualizar» reflejan la herramienta instalada
  - [x] Rotar en modo imagen no muestra «Páginas a rotar»
  - [x] Campos numéricos aceptan 0 y se acotan a su mínimo y máximo (`numInputValue`): margen 0 en Foliar y Marca de imagen
  - [x] Foliar: sin `onFontChosen` duplicado; cambiar el peso recarga la variante de Google Fonts
  - [x] Textos con comillas se conservan al reabrir (`escapeAttr`); el color libre desmarca el predefinido en Marca de texto
  - [x] Separar PDF rechaza página 0, rangos invertidos y páginas fuera del documento
  - [x] IMG → PDF usa el selector de calidad estándar
  - [x] Estándares PDF se maneja con teclado (Tab, flechas, Enter y Espacio)
  - [x] Descripción en PDF → IMG, IMG → PDF y Separar; icono correcto en «Actualizar dependencias»; iconos SVG en lugar de ✓ ✗ ⚠
- [x] **T-182-5** Separar PDF contaba 1 página en PDFs de varias: usaba `magick identify`, que con ImageMagick 7.1.2 devuelve 1 (en un PDF real de 37 páginas). Ahora cuenta con Ghostscript, como el resto de herramientas `S`

## 🧪 Pruebas manuales pendientes

Se arrastran de versiones anteriores; se hacen con mouse real y en otro equipo.

- [ ] **T-P-1** Pincel de Quitar fondo (restaurar y borrar)
- [ ] **T-P-2** Arrastrar para reordenar miniaturas en IMG → PDF
- [ ] **T-P-3** Selector Contenedor / Canvas en distintos anchos
- [ ] **T-P-4** Soltar archivos desde el Explorador de Windows
- [ ] **T-P-5** Instalación limpia en un equipo sin Ghostscript ni ImageMagick (valida la corrección de la 2.3.1 sin reiniciar)
- [ ] **T-P-6** Icono de la aplicación en el menú Inicio tras una instalación real
- [ ] **T-P-7** Publicar el Release de GitHub con notas — decisión del autor

## 📄 Versión 3.0.0 — PDF esencial

**Preparación**
- [x] **T-190-0** Menú por temas en `core/views.js` (`CATEGORIES[…].groups`): PDF en Organizar, Convertir y optimizar, Anotar, Firmar y proteger; imágenes en Convertir y optimizar, Editar, Anotar y ocultar. Grupos en dos columnas en escritorio y barra compacta con la herramienta abierta `M`
- [x] **T-190-1** Componente de miniaturas de páginas de PDF: `core/page-thumbs.js` (`createPageGrid`) y `pdf-page-thumbnails` en `src/ipc-pdf-pages.js` (Ghostscript a 36 DPI, con caché por archivo) `M`

**Funciones**
- [x] **T-190-2** 🗂️ **Organizar páginas:** reordenar (arrastre, flechas, teclado), girar, quitar y extraer las seleccionadas. Con `pdf-lib`, sin reprocesar (ADR-019 ampliada) `L`
- [x] **T-190-3** 🔐 **Proteger PDF con contraseña:** contraseña de permisos obligatoria y de apertura opcional; permisos de imprimir, copiar, modificar y comentar. RC4 de 128 bits, el máximo de Ghostscript `M`
- [x] **T-190-4** ⚫ **Escala de grises** (pdfwrite, conserva texto) **o blanco y negro** (1 bit con TIFF G4 y vuelta a PDF con ImageMagick) `S`
- [x] **T-190-5** Un PDF ilegible (protegido o dañado) se descarta con aviso en Unir, Comprimir, Estándares, Foliar, Marcas, Proteger y Grises: antes Ghostscript lo convertía en una página en blanco sin dar error `S`

## 🔎 Versión 3.1.0 — OCR (texto buscable)

> [!TIP]
> El Ghostscript de Windows ya trae Tesseract integrado (dispositivos `pdfocr8`, `pdfocr24`, `pdfocr32`, `ocr` y `hocr`). Solo hacen falta los archivos de idioma. Probado con 10.08: texto en español con ñ y acentos reconocido correctamente.

- [x] **T-1100-1** Detectar si el Ghostscript instalado trae los dispositivos de OCR (`gs -h`) y avisar si no `S`
- [x] **T-1100-2** Idiomas `spa` y `eng` (modelo rápido) en `extraResources/tessdata`; se copian a `userData/tessdata/fast` y Ghostscript los lee con `TESSDATA_PREFIX` `S`
- [x] **T-1100-3** 🔎 **Herramienta OCR:** PDF o imagen → PDF con texto buscable (`pdfocr8` en grises o `pdfocr24` en color), 300 DPI por defecto, compresión opcional que conserva el texto y prueba con la primera página `L`
- [x] **T-1100-4** 📝 **Salida de texto `.txt`** (dispositivo `ocr`; con «PDF y texto» se extrae del PDF reconocido con `txtwrite`, sin repetir el OCR) `M`
- [x] **T-1100-5** Selector de idiomas (varios a la vez) y descarga de portugués, francés, alemán, italiano y catalán desde `tessdata_fast` `M`
- [x] **T-1100-6** Modelo rápido (incluido) o preciso (`tessdata_best`, se descarga por idioma) `S`
- [ ] **T-1100-7** Pruebas con escaneos reales: calidad, velocidad y consumo de memoria. Con un escaneo simulado (texto con ñ, acentos, ruido y giro leve) los dos modelos reconocieron todo sin errores `S`

## 🎨 Versión 3.2.0 — Ajustes de imagen

- [x] **T-1110-1** 🎚️ **Ajustes de color:** brillo, contraste, saturación, gris y sepia, con vista previa y «Antes / Después» `M`
- [x] **T-1110-2** 🔄 **Voltear y espejar** (junto a Rotar, enlazados en los dos sentidos). JPG sin recomprimir por orientación EXIF, comprobado con las 8 orientaciones contra ImageMagick `S`
- [x] **T-1110-3** 🔍 **Enfocar, suavizar y reducir ruido** (máscara de enfoque, desenfoque gaussiano y ondículas) con antes/después `M`

## 🔒 Versión 3.3.0 — Privacidad y metadatos

- [x] **T-1120-1** 🏷️ **Editar metadatos del PDF** (título, autor, asunto, palabras clave, programas, fechas) o borrarlos — con `pdf-lib`, sin reprocesar; al guardar se eliminan los objetos sin uso para no dejar copias antiguas; aviso si es PDF/A `M`
- [x] **T-1120-2** 🧹 **Ver y limpiar EXIF y GPS** de imágenes, mostrando primero lo que se quita (ubicación, fecha, cámara, número de serie, autor). JPG y WebP sin recomprimir (todo o solo GPS, conservando orientación y perfil de color); otros formatos con ImageMagick; HEIC sale como JPG `M`
- [x] **T-1120-3** 📎 **Aplanar formularios y anotaciones** de PDF — Ghostscript; los enlaces se conservan; cuenta campos y anotaciones por tipo antes de procesar `M`
- [ ] **T-1120-4** 📱 Probar Metadatos y GPS con fotos reales de teléfono (Android y iPhone, JPG y HEIC) y un formulario PDF real rellenado en Acrobat `S`

## 📐 Versión 3.4.0 — Maquetación de PDF

- [x] **T-1130-1** 📚 **Varias páginas por hoja (N-up) y cuadernillo** con vista previa hoja por hoja; orientación y rejilla automáticas; páginas vectoriales con `pdf-lib` `L`
- [x] **T-1130-2** ✂️ **Recortar márgenes y cambiar el tamaño de página** (A4, Carta…) y agregar margen; recorte medido con el dispositivo bbox de Ghostscript `M`
- [x] **T-1130-3** 🏷️ **Versión de la app visible** en splash, cabecera y pie `S`
- [ ] **T-1130-4** 🖨️ Imprimir un cuadernillo real a doble cara y comprobar el orden y el doblez; probar con PDFs reales del trabajo `S`

## 🧩 Versión 3.5.0 — Composición de imágenes

- [x] **T-1140-1** 🖼️ **Collage y hoja de contactos** (rejilla en el orden de la lista, completa o rellenando la celda, nombres de archivo) `L`
- [x] **T-1140-2** 🧱 **Dividir una imagen en mosaicos** (atajos y columnas × filas, vista previa con líneas de corte) `M`
- [x] **T-1140-3** 🎞️ **Crear GIF animado** desde una lista ordenada, también WebP animado `M`
- [x] **T-1140-4** 🔲 **Marco, borde y esquinas redondeadas**, con sombra opcional `S`
- [ ] **T-1140-5** 📷 Probar con fotos reales (muchas imágenes y de alta resolución: tiempo y memoria del collage y del GIF) `S`

## 🧰 Versión 3.6.0 — Extracción y utilidades

- [x] **T-1150-1** 🖼️ **Extraer imágenes de un PDF**: las JPEG sin recomprimir, el resto (Flate, con predictor PNG, paletas, máscaras y transparencia) como PNG; una vez por objeto; omite las menores de 50 px. No se extraen las imágenes «inline» del contenido de página ni los formatos fax, JBIG2 o LZW (se cuentan como no compatibles) `M`
- [x] **T-1150-2** 📝 **Extraer el texto de un PDF** (los que ya tienen capa de texto) — Ghostscript `txtwrite`, un archivo o uno por página, aviso si no hay texto `S`
- [x] **T-1150-3** 🔬 **Comparar dos imágenes** marcando diferencias: máscara de diferencia por canal con umbral y apertura morfológica (sin el código de salida de `compare`), porcentaje de píxeles distintos `M`
- [x] **T-1150-4** 🧿 **Generar un juego de iconos** (sitio web con manifiesto y etiquetas, Windows, apps móviles, redes) `S`
- [ ] **T-1150-5** 📄 Probar Extraer imágenes con PDFs reales del trabajo (escaneos, presentaciones exportadas, PDF con imágenes en CMYK) `S`

## ♿ Versión 3.6.1 — Pulido (auditoría de rendimiento, accesibilidad y buenas prácticas)

- [x] **T-1151-1** 🛟 Una operación que falla nunca deja la app en «Procesando…»: `runWithProgress` devuelve el error (lotes, OCR y demás herramientas), la vista previa y la prueba del OCR se recuperan, y un error no previsto se avisa y libera la navegación `S`
- [x] **T-1151-2** 🛡️ Ventana protegida: no navega fuera de la app ni abre ventanas (`will-navigate`, `setWindowOpenHandler`), un archivo soltado fuera de una zona no la reemplaza, y una sola copia abierta (`requestSingleInstanceLock`) `S`
- [x] **T-1151-3** 🚀 Arranque sin pausas fijas (botón «Entrar» a ~1.5 s, con el foco para entrar con Enter) y sin destello blanco (`show: false` + `ready-to-show` y fondo del splash) `S`
- [x] **T-1151-4** 🎨 Contraste AA: tintas de estado de la identidad para el texto (`--success-text`, `--warning-text`, `--error-text`), etiquetas de miniaturas, textos del splash, `.ptool-empty` y `.sigpad-hint` `M`
- [x] **T-1151-5** ⌨️ Foco visible en todos los controles (deslizadores, números, selector de fuente, tarjetas, botones de ícono) y botones de al menos 24 px `S`
- [x] **T-1151-6** 🔊 Lectores de pantalla: `aria-hidden` en los SVG, `aria-label` en botones de ícono, `aria-pressed` en opciones, `aria-live` en progreso, resultados, avisos y vistas previas; enlace del splash como `<a>` `M`
- [x] **T-1151-7** 🧽 Detalles: paso de revisión oculto sin archivos (Extraer imágenes, Aplanar y los dos Metadatos), la vista previa de Comparar respeta «Las dos y diferencias», el indicador de la cabecera abre «Actualizar», «2 dependencias», OCR limpia la prueba al cambiar la lista y permite copiar el texto, atajo a «PDF → IMG» y aviso de «Elige al menos un uso» en Juego de iconos `S`
- [x] **T-1151-8** 🧹 Nombres de archivo y mensajes de error escapados en el HTML; regla duplicada de `.file-remove` eliminada `S`

## ✏️ Versión 3.7.0 — Editar PDF, ayuda y buscador

> [!IMPORTANT]
> El editor **no convierte las páginas en imagen** (a diferencia de Testar y Firmar): reutiliza su visor para colocar los elementos y los dibuja con `pdf-lib` sobre el PDF original, que conserva su texto y sus vectores. Editar el texto original en su sitio (como en Word) no es posible con Ghostscript ni con `pdf-lib`; la corrección se hace tapando y escribiendo encima (ver ADR-019).

**✏️ Editar PDF** (grupo nuevo en PDF, sobre `core/page-editor.js` ampliado con tipos de elemento y un panel de propiedades)
- [x] **T-1160-1** 🔤 **Texto:** cuadros de texto con las fuentes estándar del PDF (Helvetica, Times, Courier; las del sistema requieren `@pdf-lib/fontkit`, ver ADR-023), tamaño, color, negrita, alineación y varias líneas; el texto se escribe en el panel de propiedades `L`
- [x] **T-1160-2** 🩹 **Corrector:** rectángulo del color del fondo (tomado de la página) con texto nuevo encima; opción de **borrar de verdad** lo tapado (esa página pasa por el proceso de Testar y queda como imagen), con aviso `M`
- [x] **T-1160-3** 🖼️ **Imágenes:** logos, sellos o fotos, con proporción y opacidad `S`
- [x] **T-1160-4** 🔷 **Formas y resaltado:** rectángulo, elipse, línea, flecha y resaltador translúcido, con color, grosor y relleno `M`
- [x] **T-1160-5** 💾 Guardar con `pdf-lib` (texto vectorial y seleccionable), autoguardado de la sesión y deshacer/rehacer como en Testar y Firmar `M`

**📝 Rellenar formularios**
- [x] **T-1160-6** Lista de campos del PDF (texto, casillas, opciones, listas) con su valor actual; rellenar y guardar con `pdf-lib`, y opción de aplanar al guardar `M`

**📄 Organizar páginas**
- [x] **T-1160-7** Insertar páginas en blanco (tamaño de la página vecina) o de otro PDF, en la posición elegida `M`

**🧭 Navegación y ayuda**
- [x] **T-1160-8** 🔎 **Buscador de herramientas** (Ctrl+K): escribir parte del nombre o de la descripción y abrir con Enter; flechas para elegir `M`
- [x] **T-1160-9** ❓ **Ayuda** (botón «?» en la cabecera y F1): atajos de teclado, versión, enlaces a la documentación y créditos `S`
- [x] **T-1160-10** 🔔 **Buscar actualizaciones de la app** desde Ayuda, consultando las etiquetas del repositorio en GitHub (no requiere publicar Release). Por privacidad es manual; la revisión al abrir la app es opcional y viene apagada `S`
- [x] **T-1160-11** ⌨️ Atajos: Ctrl+K (buscar), F1 (ayuda), Esc (cerrar diálogos), Ctrl+Z / Ctrl+Y (deshacer y rehacer en los editores), Supr (borrar el elemento seleccionado), Alt+← (volver) `S`

- [x] **T-1160-12** 🔤 Fuentes del sistema y de Google Fonts en Editar PDF: se resolvió en la 3.7.1 (T-1161-2) `M`
- [ ] **T-1160-13** 🧪 Probar Editar PDF y Rellenar formulario con PDFs reales del trabajo (formularios hechos en Acrobat y en Word, escaneos) `S`

## 🔤 Versión 3.7.1 — Fuentes en Editar PDF y mejoras de Firmar

**🔤 Fuentes**
- [x] **T-1161-1** 🩹 **Google Fonts:** se descarga el TTF estático del peso pedido desde la API `css2` y se comprueba que el archivo sea TTF u OTF. Antes llegaba en WOFF (Marca de texto y Foliar no podían usarlo) o como fuente variable (no se aplicaba el peso). Lo guardado mal se vuelve a descargar solo `S`
- [x] **T-1161-2** ✏️ **Editar PDF con archivos de fuente** (ADR-024): el selector de fuente ofrece las estándar, las del equipo, las de Google Fonts ya descargadas y «Descargar de Google Fonts…» (familia y peso). La vista previa usa el mismo archivo. Admite cualquier alfabeto que tenga la fuente `M`

**✍️ Firmar**
- [x] **T-1161-3** 🔄 **Girar la firma seleccionada:** ±90°, ±1°, grados exactos y «Enderezar»; se ve girada en el visor y sale igual en el PDF (ImageMagick la gira alrededor de su centro) `S`
- [x] **T-1161-4** 📐 **Tamaño y giro recordados:** la siguiente firma del documento se coloca con el último tamaño y giro ajustados; cambiar una firma no altera las ya colocadas. Cada documento empieza con los valores por omisión `S`
- [x] **T-1161-5** 📑 **Dividir la exportación:** documento completo, bloques fijos de N páginas o rangos (`1-3, 5`), un PDF por bloque o rango (`-pp-1-3`); las páginas fuera de los rangos no se procesan. La opción está en el motor de herramientas de página y la activa Firmar (`splitExport`) `M`
- [x] **T-1161-6** 🔐 **Contraseña segura y cambio de contraseña:** al menos 8 caracteres con mayúscula, minúscula, número y carácter especial, con la lista de reglas marcada mientras se escribe. «Cambiar contraseña» vuelve a cifrar cada firma con la clave nueva (escribe aparte y reemplaza al final). Una bóveda creada con una contraseña débil se desbloquea, pero sus firmas no se usan hasta cambiarla `M`

## 🔔 Versión 3.8.0 — Actualizar, menú y pulido

**🔔 Actualizar**
- [x] **T-380-1** La pantalla **Actualizar** muestra también **ImgPDF Toolbox**: versión instalada, la más reciente en GitHub (la misma consulta de etiquetas de Ayuda, `check-app-update`) y el enlace para descargarla. Hoy solo revisa ImageMagick y Ghostscript `S`

**🗂️ Menú**
- [x] **T-380-2** Grupos simétricos entre PDF e imágenes: **Testar** pasa a **Privacidad** en las dos categorías (en PDF salía de «Firmar y proteger») y «Anotar y ocultar» de imágenes se divide en **Anotar** (marcas de agua) y **Privacidad** (Testar, Metadatos y GPS). «PDF → IMG» (páginas completas) y «Extraer imágenes» (las imágenes que el PDF trae dentro) se quedan en Convertir y en Extraer: hacen cosas distintas. La [guía de usuario](guia/herramientas-pdf.md) ya usa los grupos nuevos `S`
- [x] **T-380-3** Textos de los botones que llevan a la misma herramienta de la otra categoría: hoy dicen, por ejemplo, «Ir a Marca texto imagen» (`counterpartButtonHtml` en `core/ui-utils.js`); deben decir «Ir a Marca texto en imágenes» o «… en PDF» `S`

**📦 Publicación**
- [x] **T-380-4** Comprobación antes de empaquetar: `"prebuild": "npm ls --omit=dev"` en `package.json`, para que `npm run build` falle si falta una dependencia (el primer instalador 3.7.1 de un equipo sin `npm ci` salió sin `@pdf-lib/fontkit`) `S`

**📚 Documentación**
- [x] **T-380-5** 📖 [Guía de usuario](guia/herramientas-pdf.md): índices de PDF e imágenes y una página por herramienta, enlazada desde el README `M`
- [x] **T-380-6** 📸 Capturas del README actualizadas a la 3.7.1 `S`
- [x] **T-380-7** Capturas dentro de la guía de usuario: una por herramienta (solo el área de la herramienta, en WebP, en `guia/img/`), con archivos de ejemplo neutros `M`

## 🧭 Versión 3.8.1 — Menú en cuatro temas y giro de la firma

A partir de la retroalimentación de quienes usan la app: «hay tantas cosas que es difícil saber dónde están» (8 grupos en PDF) y «girar la firma con grados no se siente natural».

- [x] **T-381-1** 🗂️ **Menú en cuatro temas por categoría**, de lo más usado a lo menos usado (grupos y herramientas): PDF en **Organizar, Convertir, Editar y Seguridad**; imágenes en **Convertir, Editar, Crear y Seguridad**. Las herramientas compartidas quedan en grupos del mismo nombre (Rotar y las marcas de agua en Editar, OCR en Convertir, Testar en Seguridad). Propuesta de experiencia de usuario basada en los menús de iLovePDF, Smallpdf, Acrobat, PDF24 e iLoveIMG; solo cambia `CATEGORIES` en `core/views.js` `S`
- [x] **T-381-2** 🔄 **Girar la firma arrastrando:** una bolita sobre un palito encima de la firma seleccionada; se arrastra en círculo, con `Mayús` de 15° en 15° y, sin ella, se ajusta sola a 0°, 90° y 180° al acercarse. Se puede deshacer y la siguiente firma recuerda el giro `S`

## 🎯 Versión 3.8.2 — Menú según el uso

- [x] **T-382-1** 🎯 **Orden personal dentro de cada tema:** las herramientas que más abre la persona pasan a la izquierda (conteo por categoría en `settings.json`, clave `toolUsage`; sin uso o con empate, el orden de `CATEGORIES`). Los temas no se mueven y el menú se reacomoda al volver a entrar a la categoría, nunca mientras se usa `S`
- [x] **T-382-2** ↩️ **Restablecer el orden original** desde Ayuda (F1) › Orden del menú `S`

## 📝 Versión 3.8.3 — Extraer texto en Markdown y HTML, y firma girada

- [x] **T-383-1** 📝 **Formato de Extraer texto:** `.txt` (como antes), **Markdown** o **HTML**. En Markdown y HTML se reconstruyen títulos (Libro, Título, Capítulo, Sección, Transitorios, líneas en mayúsculas y apartados numerados), párrafos unidos aunque el PDF los corte en renglones, incisos (I., II bis., a), 1), guiones), «**Artículo 5o.-**» en negritas y notas de reforma («Fracción reformada DOF…») en cursiva; se quitan los encabezados y pies que se repiten en las páginas (ADR-025, `src/text-structure.js`). Probado con la Ley General de Salud (Cámara de Diputados) y con un texto con formato de NOM `M`
- [x] **T-383-2** 🔄 **El recuadro de la firma gira con ella** (línea punteada, esquinas y bolita), así se ve su orientación; al cambiar el tamaño de una firma girada, la esquina opuesta se queda en su lugar `S`

## 🔔 Versión 3.8.4 — Aviso de versión nueva en la cabecera

- [x] **T-384-1** 🔔 **Revisión al abrir activada por omisión** (antes venía apagada): consulta la lista de versiones en GitHub al iniciar; se apaga en Ayuda (F1). Solo un «false» guardado en `autoUpdateCheck` la desactiva `S`
- [x] **T-384-2** 🏷️ **Aviso en la cabecera:** «(nueva versión disponible)» en gris junto a la versión; al pasar el mouse dice cuál es y al hacer clic abre Actualizar. Sin mensaje emergente. También se actualiza al buscar desde Ayuda o desde Actualizar `S`
- [ ] **T-384-3** 📦 **Descargar el instalador ya empaquetado:** publicar cada versión como Release de GitHub con su `ImgPDF Toolbox Setup X.Y.Z.exe` y que «Descargar ImgPDF Toolbox» lleve directo a él (decisión del autor: el Release se publica solo si él lo pide) `M`

## 🩹 Versión 3.8.5 — Correcciones de Extraer texto

- [x] **T-385-1** 🩹 Un renglón solo se quita como encabezado o pie si se repite **en la misma posición** (desde arriba o desde abajo) en al menos la mitad de las páginas y casi no aparece en medio de ellas; antes se podía perder un renglón del cuerpo que se repetía arriba en páginas cortas `S`
- [x] **T-385-2** 🩹 Un apartado numerado que termina en dos puntos («1.2 Es de observancia obligatoria para:») ya no sale como título `S`

## ✏️ Versión 3.9.0 — Editar PDF más completo

Retroalimentación: «no se siente como un editor de PDF». Lo que hoy falta, herramienta por herramienta:

Al revisarlo, el color, el grosor y el relleno ya existían, pero en un panel de la tarjeta «Configuración», lejos de la página, que no se encontraba. La versión los pone a la vista y completa lo que sí faltaba.

- [x] **T-390-1** 🎨 **Propiedades junto a la página:** el panel pasa de «Configuración» a la tarjeta «Página», debajo de las herramientas, y muestra el elemento seleccionado o los valores de la herramienta activa `S`
- [x] **T-390-2** ➡️ **Flechas y líneas desde sus extremos:** dos tiradores redondos; cada extremo se arrastra a cualquier lado (la punta de la flecha ya puede apuntar a la izquierda, `flip`), sin recuadro alrededor `M`
- [x] **T-390-3** 🖍️ **Colores de un clic** en cada campo: resaltado (amarillo, verde, rosa, azul), líneas y formas (rojo, negro, azul, verde), rellenos claros y texto; el selector libre sigue disponible. Elegir un relleno lo activa `S`
- [x] **T-390-4** ⬜ **Corrector:** blanco, negro puro y oscuro `#202020` de un clic, color libre y «Tomar el color de la página» `S`

## 🩹 Versión 3.9.1 — Editar PDF compacto

Retroalimentación sobre la 3.9.0: el panel de propiedades era muy grande y empujaba la página.

- [x] **T-391-1** 📏 Barra de propiedades de una sola fila, que se oculta en «Seleccionar» sin nada elegido `S`
- [x] **T-391-2** ⌨️ El texto se escribe directo en su recuadro (al crearlo, con doble clic, `Enter` o `F2`; `Esc` o clic fuera para terminar) `M`
- [x] **T-391-3** 🅽 Botones **N** (negrita) y *C* (cursiva) y alineación con íconos: izquierda, centro, derecha y **justificado**, también al exportar `S`
- [x] **T-391-4** ⚪ Muestras de color en círculo y colores por omisión revisados en editores de PDF conocidos `S`
- [x] **T-391-5** ⬜ El corrector muestra solo sus opciones (blanco, negro puro, `#202020`, crema y libre). Se queda el nombre **Corrector**: tapa, pero lo de abajo sigue en el archivo y se puede quitar; para ocultar de forma definitiva está **Testar** `S`

## 🔬 Investigación — Editar lo que ya trae el PDF

- [ ] **T-390-5** 🖱️ **Seleccionar lo que ya trae el PDF** (texto e imágenes existentes) para moverlo, borrarlo o cambiarlo. Requiere investigar qué se puede hacer con `pdf-lib` sin reprocesar el documento (los flujos de contenido no se separan por elemento) y documentarlo como decisión (ADR) antes de asignarle versión `L`

## 📋 Versión 3.10.0 — Crear formularios

Retroalimentación: «rellenar formulario también lo hace el navegador; me gustaría crear mis propios formularios».

- [x] **T-3100-1** 📋 **Crear formulario:** agregar a un PDF campos de texto de respuesta corta o larga, casillas de opción múltiple, opción única (botones de radio) y listas desplegables, con nombre, tamaño y posición; se guardan como campos reales del PDF (`pdf-lib`) `L`
- [x] **T-3100-2** 🔁 Que un formulario creado se pueda abrir después en **Rellenar formulario** y en cualquier lector de PDF `S`

## 🎨 Versiones 3.10.1 a 3.10.17 — Experiencia de usuario, herramienta por herramienta

Cada parte revisa una a tres herramientas con el mismo criterio que la barra de Editar PDF (3.9.1): controles compactos y en el orden en que se usan, nombres claros, valores por omisión investigados, coherencia entre herramientas y accesibilidad, sin romper sesiones, configuraciones ni archivos de salida. Cada cambio se documenta con los estándares y las fuentes en que se basa.

- [x] **3.10.1** Base común: tarjetas Archivos, Carpeta de salida y Configuración, barra de acción, progreso y resultado
- [x] **3.10.2** Crear formulario y Rellenar formulario
- [x] **3.10.3** Firmar y Testar
- [x] **3.10.4** Unir PDFs y Separar PDF
- [x] **3.10.5** Organizar páginas
- [x] **3.10.6** Comprimir PDF y Comprimir imágenes
- [x] **3.10.7** PDF → IMG e IMG → PDF
- [x] **3.10.8** OCR y Extraer texto
- [x] **3.10.9** Extraer imágenes, Grises / B y N y Estándares
- [x] **3.10.10** Marca texto, Marca imagen y Foliar
- [x] **3.10.11** Rotar, Márgenes y tamaño y Páginas por hoja, más el orden y los nombres del menú y la confirmación de F1
- [x] **3.10.12** Bloquear (antes Proteger), Desbloquear, Metadatos, Aplanar y Flujo de firma
- [x] **3.10.13** Recortar, Redimensionar y Voltear
- [x] **3.10.14** Ajustes de color, Nitidez y ruido y Quitar fondo
- [x] **3.10.15** Convertir imágenes y Metadatos y GPS
- [x] **3.10.16** Collage y GIF animado
- [x] **3.10.17** Marco y esquinas, Mosaicos, Juego de iconos y Comparar

## 🏁 Versión 4.0.0 — Consolidación y madurez

La versión mayor cierra la ruta: ninguna función nueva grande, sino **solidez**.

**🔐 Seguridad** (los 9 riesgos de [06_SEGURIDAD](06_SEGURIDAD.md))
- [ ] **T-200-1** Migrar todas las llamadas a `run()` con cadenas de shell a listas de argumentos `M`
- [ ] **T-200-2** Restringir `open-url` a dominios permitidos y `https` `S`
- [ ] **T-200-3** Añadir una política de contenido (CSP) a `index.html` `S`
- [ ] **T-200-4** Evaluar y activar `sandbox` del renderer `M`
- [ ] **T-200-5** Limitar las claves de `store-get` / `store-set` `S`
- [ ] **T-200-6** Limpieza automática de sesiones, vistas previas y miniaturas temporales `S`
- [ ] **T-200-7** Verificar la huella (hash) de los instaladores incluidos antes de ejecutarlos `S`
- [ ] **T-200-8** Firmar digitalmente el instalador (SmartScreen) `M`

**🧪 Calidad**
- [ ] **T-200-9** Pruebas automáticas con `node --test` de la lógica sin Electron (`background-removal`, `lossless-rotate`, conversiones de color, constructores de argumentos) `M`
- [ ] **T-200-14** Pruebas de extremo a extremo con Playwright para Electron (flujos críticos: instalar/detectar herramientas, convertir, comprimir, Testar y Firmar). Es una dependencia **solo de desarrollo**, no de ejecución, así que no afecta a la ADR-019 `M`
- [ ] **T-200-10** Auditoría de accesibilidad (teclado, foco, contraste) `M`
- [ ] **T-200-11** Revisión de rendimiento con lotes grandes (cientos de imágenes, PDFs de cientos de páginas) `M`

**📚 Producto**
- [ ] **T-200-12** Revisión final del menú y de la uniformidad de todas las herramientas `M`
- [ ] **T-200-13** Documentación final (README, capturas actualizadas y todos los documentos de `docs/`) `S`

---

## 🚫 Ideas descartadas o aplazadas

- Segmentación de fondo con IA (fuera de alcance; ver ADR-015).
- Versiones para macOS y Linux.
- Cuentas, nube o sincronización (contradicen el principio de privacidad).
