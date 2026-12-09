# 📘 REQUISITOS — Documento de requisitos del producto (PRD)

> [!NOTE]
> Define **qué** construimos y **por qué**. El **cómo** está en [02_ARQUITECTURA.md](02_ARQUITECTURA.md).

## 🧭 Producto

**ImgPDF Toolbox** — aplicación de escritorio para Windows que reúne en un solo lugar las tareas más comunes con **PDFs e imágenes**: convertir, unir, separar, comprimir, rotar, marcar, foliar, testar, firmar y más. Todo se procesa **en el equipo del usuario** con [Ghostscript](https://www.ghostscript.com) e [ImageMagick](https://imagemagick.org).

- **Versión actual:** 2.3.0
- **Autor:** Juan Carlos De La Cruz Eligio (@enfcarloseligio)
- **Licencia:** MIT

## 😣 Problema

Quien trabaja con documentos necesita, a diario, tareas pequeñas pero frecuentes: reducir el peso de un PDF, convertir páginas a imagen, ocultar datos sensibles, estampar un folio, firmar, redimensionar fotos. Las opciones habituales tienen inconvenientes:

- Los sitios web **suben los archivos a servidores ajenos**, algo inaceptable con documentos oficiales, médicos o con datos personales.
- Las suites comerciales son **pesadas, de pago y complejas** para tareas simples.
- Las herramientas de línea de comandos son potentes pero **inaccesibles** para la mayoría.

## 👥 Usuarios objetivo

| Perfil | Necesidad principal |
|---|---|
| Personal administrativo y de oficina | Unir, separar, foliar, firmar y testar documentos con rapidez y sin enviarlos a internet |
| Profesionales de la salud, legal y educación | Ocultar datos personales (testado), proteger la privacidad y comprimir expedientes |
| Diseñadores, analistas y creadores de contenido | Convertir, redimensionar, comprimir y limpiar imágenes por lote |
| Cualquier persona con archivos sensibles | Una herramienta que **nunca saque sus archivos del equipo** |

## 🎯 Objetivo

Ofrecer una caja de herramientas **ligera, privada, uniforme y fácil de usar**, en español, donde cada tarea siga el mismo flujo (archivos → carpeta de salida → configuración → vista previa) y muestre progreso real.

## 🧰 Funciones principales (estado actual)

### 📄 Herramientas PDF
PDF → IMG · Unir · Separar · Comprimir · Foliar · Marca de texto · Marca de imagen · Rotar · Desbloquear · Bloquear · Estándares (PDF/A, PDF/X, PDF/UA, PDF/E) · Testar · Flujo de firma · Firmar

### 🖼️ Herramientas de imagen
IMG → PDF · Convertir · Recortar · Redimensionar · Comprimir · Quitar fondo (varios colores y pincel de retoque) · Rotar · Testar · Marca de texto · Marca de imagen

### ⚙️ Transversales
- Progreso real con cancelación en todas las operaciones.
- Vista previa real del resultado donde aplica, con zoom.
- Listas de imágenes en miniaturas con tamaño, peso y tamaño final.
- Resolución (72–600 DPI, 300 por defecto) y calidad (100/75/50/25 %, 100 por defecto) unificadas.
- Modo de ancho **Contenedor** o **Canvas**.
- Detección e instalación asistida de Ghostscript e ImageMagick.
- Avance guardado en Testar y Firmar; firmas protegidas con contraseña.
- Configuración recordada por herramienta.

## 🧱 Principios de producto

1. **Privacidad primero:** ningún archivo sale del equipo. Sin cuentas, sin telemetría.
2. **Calidad sin sorpresas:** los valores por defecto no degradan los archivos (300 DPI, 100 %). Si una operación no necesita recomprimir, no recomprime (p. ej. Rotar).
3. **Uniformidad:** misma estructura, mismos textos, mismos controles en todas las herramientas.
4. **Transparencia:** el usuario ve lo que va a obtener (vista previa real) y lo que ocurre (progreso real).
5. **Español claro:** interfaz, mensajes y documentación en español profesional.
6. **Solo Ghostscript e ImageMagick:** toda función nueva se construye con estos dos motores, sin dependencias adicionales (ver [05_DECISIONES](05_DECISIONES.md) ADR-019).

## 🚫 Fuera de alcance

- Edición del contenido de un PDF (cambiar texto existente, maquetar).
- Versiones para macOS o Linux (el producto es Windows-first).
- Sincronización en la nube, cuentas de usuario o colaboración.
- Segmentación de imágenes con IA (Quitar fondo solo trabaja con colores).
- Aplicación móvil.

## 🗺️ Hoja de ruta

Resumida aquí y detallada en [08_TAREAS](08_TAREAS.md). Cada número mayor es una etapa:

| Etapa | Versiones | Qué trae | Estado |
|---|---|---|---|
| 1️⃣ **Imagen ↔ PDF** | 1.0.0 – 1.4.1 (sep–oct 2026) | El objetivo inicial: convertir imágenes a PDF y PDF a imágenes para preparar documentos para firmar; unir y separar PDF, marcas de agua, fuentes, interfaz por categorías y rediseño por pasos | ✅ |
| 2️⃣ **Herramientas de imagen y firma** | 2.0.0 – 2.3.2 (oct–dic 2026) | Convertir, recortar, redimensionar y comprimir imágenes, quitar fondo (también avanzado), Testar, Firmar y flujo de firma con bóveda protegida, miniaturas y modo Canvas | ✅ |
| 3️⃣ **Suite PDF completa** | 3.0.0 – 3.10.17 (dic 2026) | Organizar y proteger, OCR, ajustes de imagen, privacidad y metadatos, maquetación, composición, extracción, Editar PDF y formularios, buscador y ayuda | ✅ Actual |
| 4️⃣ **Consolidación y madurez** | 4.0.0 | Seguridad, pruebas automáticas, accesibilidad, rendimiento y firma del instalador | 🔜 |

Versiones desde la 2.3.0:

| Versión | Tema | Estado |
|---|---|---|
| 2.3.0 | 🚀 Quitar fondo avanzado, miniaturas, vistas previas, Canvas | ✅ Publicada |
| 2.3.1 | 🩹 Estabilización y pruebas reales | ✅ Publicada |
| 3.0.0 | 📄 PDF esencial: organizar páginas, proteger, escala de grises | ✅ Publicada |
| 3.1.0 | 🔎 OCR: texto buscable con el Tesseract integrado en Ghostscript | ✅ Publicada |
| 3.2.0 | 🎨 Ajustes de imagen: color, voltear, enfocar y reducir ruido | ✅ Publicada |
| 3.3.0 | 🔒 Privacidad y metadatos | ✅ Publicada |
| 3.4.0 | 📐 Maquetación de PDF: varias páginas por hoja, márgenes y tamaño de página | ✅ Publicada |
| 3.5.0 | 🧩 Composición de imágenes: collage, mosaicos, GIF, marcos | ✅ Publicada |
| 3.6.0 | 🧰 Extracción y utilidades: imágenes y texto de un PDF, comparar imágenes, juego de iconos | ✅ Publicada |
| 3.6.1 | ♿ Pulido de accesibilidad, estabilidad y arranque | ✅ Publicada |
| 3.7.0 | ✏️ Editar PDF, rellenar formularios, insertar páginas, buscador, ayuda y aviso de versiones | ✅ Publicada |
| 3.7.1 | 🔤 Fuentes en Editar PDF, Google Fonts corregido y mejoras de Firmar | ✅ Publicada |
| 3.8.0 | 🔔 Aviso de versión de la app en Actualizar, Testar en Privacidad (PDF e imágenes) y comprobación antes de empaquetar | ✅ Publicada |
| 3.8.1 | 🧭 Menú en cuatro temas por categoría, de lo más usado a lo menos usado, y giro de la firma arrastrando | ✅ Publicada |
| 3.8.2 | 🎯 Menú personalizado: dentro de cada tema, las herramientas que más abre cada persona pasan a la izquierda | ✅ Publicada |
| 3.8.3 | 📝 Extraer texto como Markdown o HTML (además de .txt) y recuadro de la firma que gira con ella | ✅ Publicada |
| 3.8.4 | 🔔 Al abrir, la app revisa si hay versión nueva y lo avisa junto a su versión en la cabecera | ✅ Publicada |
| 3.8.5 | 🩹 Extraer texto en Markdown y HTML: ya no se pierden renglones que parecían encabezados ni salen como título los apartados que terminan en dos puntos | ✅ Publicada |
| 3.9.0 | ✏️ Editar PDF más fácil: propiedades junto a la página, colores de un clic (también para el corrector y el resaltado) y flechas y líneas que se giran desde sus extremos | ✅ Publicada |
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
| 3.10.10 | 🎨 Marca texto, Marca imagen y Foliar más claros: cuadrícula de posición con teclado igual en las tres, sugerencias de texto y colores de un clic, tamaños de logotipo con nombre y aviso de JPG sin transparencia, formatos de folio con ejemplo (folio arriba a la derecha por omisión), tipografía y márgenes plegados, páginas y peso de cada PDF y protegidos con atajo a Desbloquear | ✅ Publicada |
| 3.10.11 | 🎨 Menú de PDF reordenado por uso (Convertir empieza por PDF → IMG; Editar, por Editar PDF y las marcas de agua; Seguridad, por Desbloquear y Bloquear), nombres más claros («Marca de texto», «Marca de imagen» y «Bloquear», antes «Proteger»), confirmación antes de restablecer el orden del menú (F1) y Rotar, Márgenes y tamaño y Páginas por hoja más claros: páginas y peso de cada PDF con atajo a Desbloquear, resumen con la terminación de salida, botón que dice qué va a hacer, Carta como tamaño por omisión y opciones poco usadas de Páginas por hoja plegadas | ✅ Publicada |
| 3.10.12 | 🎨 Bloquear, Desbloquear, Metadatos, Aplanar y Flujo de firma más claros: qué protege cada una y qué no, atajos de permisos y fortaleza de contraseña en Bloquear (las contraseñas no se guardan), Desbloquear recibe el PDF desde «Ir a Desbloquear» y distingue restricciones de contraseña para abrir, Metadatos avisa qué datos se exponen, Aplanar explica qué cambia, Flujo de firma pone primero cómo entregar el resultado y ofrece OCR al terminar | ✅ Publicada |
| 3.10.13 | 🎨 Recortar, Redimensionar y Voltear más claros: dimensiones, peso y formato de cada imagen, proporciones de recorte por uso (perfil, Instagram, historia, portada, pasaporte) y recuadro que se mueve y cambia de tamaño con el teclado, tamaños por uso al redimensionar (redes, correo, web, impresión) con «no ampliar» activado por omisión y explicación de voltear frente a rotar | ✅ Publicada |
| 3.10.14 | 🎨 Ajustes de color, Nitidez y ruido y Quitar fondo más claros: ajustes rápidos por uso (foto oscura, documento escaneado, foto deslavada; foto borrosa, poca luz, texto), aviso de halos al enfocar en alto, Quitar fondo en tres pasos (gotero, tolerancia con atajos, pincel) avisando que es para fondos lisos y guarda en PNG, dimensiones, peso y formato de cada imagen y botón Restablecer | ✅ Publicada |
| 3.10.15 | 🎨 Convertir imágenes y Metadatos y GPS más claros: formatos por uso (web, compatible con todo, transparencia, icono, animación, impresión) con aviso previo si se pierde la transparencia o la animación y nota para HEIC de iPhone, aviso destacado cuando una foto dice dónde se tomó, quitar todo como lo recomendado para compartir y dimensiones, peso y formato de cada imagen | ✅ Publicada |
| 3.10.16 | 🎨 Collage y GIF animado más claros: formatos de collage por uso (publicación cuadrada, historia vertical, hoja de contactos), «Completa» frente a «Rellenar la celda» explicado, duraciones de animación por uso, GIF frente a WebP animado, aviso de peso, vista previa que se pausa, lista que se reordena con Ctrl + flechas y resumen con el tamaño final y el nombre real de salida | ✅ Publicada |
| 3.10.17 | 🎨 Marco y esquinas, Mosaicos, Juego de iconos y Comparar más claros (cierre del plan 3.10.x de experiencia de usuario): estilos de marco y atajos de mosaicos por uso, tamaños de iconos según la documentación oficial con aviso si la imagen no es cuadrada o es menor a 1024 px, umbral de Comparar explicado, Restablecer en las cuatro y peso de cada imagen también en Recortar | ✅ Publicada |
| 4.0.0 | 🏁 Consolidación: seguridad, pruebas automáticas, accesibilidad y rendimiento | 🔜 |

## 🏆 Criterios de éxito

Una persona sin conocimientos técnicos debe poder, sin ayuda:

1. Instalar la aplicación y que detecte (o instale) Ghostscript e ImageMagick.
2. Elegir un archivo, una carpeta de salida y una opción, y obtener el resultado esperado.
3. Ver una vista previa fiel antes de procesar, donde aplique.
4. Cancelar una operación en curso sin dejar archivos a medias.
5. Reanudar un testado o una firma tras un cierre inesperado.
6. Confiar en que ningún archivo salió de su equipo.

## 📊 Métricas de calidad

- Cero pérdida de calidad innecesaria en las operaciones que no lo requieren.
- Cada herramienta nueva sigue la estructura de pasos y reutiliza los componentes comunes.
- Las pruebas manuales de [07_PLAN_DE_PRUEBAS.md](07_PLAN_DE_PRUEBAS.md) pasan antes de publicar cada versión.
