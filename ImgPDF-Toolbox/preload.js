// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     preload.js
// Descripción: Puente seguro (contextBridge) entre el proceso principal y el renderer.
//              Expone window.api con un wrapper por cada canal IPC y la suscripción a los
//              eventos de progreso emitidos por el proceso principal.
// ═════════════════════════════════════════════════════════════════════════════

const { contextBridge, ipcRenderer, webUtils } = require('electron');

// ── API expuesta al renderer (window.api) ──────────────────────────────────────
// Cada método invoca el canal IPC del mismo nombre registrado en src/.

contextBridge.exposeInMainWorld('api', {
  // Utilidades de archivos y sistema
  getFilePath:           (file)       => webUtils?.getPathForFile ? webUtils.getPathForFile(file) : file.path,
  selectFiles:           (filters)    => ipcRenderer.invoke('select-files', filters),
  selectFolder:          ()           => ipcRenderer.invoke('select-folder'),
  appVersion:            ()           => ipcRenderer.invoke('app-version'),
  openUrl:               (url)        => ipcRenderer.invoke('open-url', url),
  openFolder:            (dir)        => ipcRenderer.invoke('open-folder', dir),
  playBeep:              ()           => ipcRenderer.invoke('play-beep'),
  cancelOperation:       ()           => ipcRenderer.invoke('cancel-operation'),
  // Persistencia de preferencias
  storeGet:              (key)        => ipcRenderer.invoke('store-get', key),
  storeSet:              (key, val)   => ipcRenderer.invoke('store-set', key, val),
  // Herramientas externas (ImageMagick y Ghostscript)
  checkTools:            ()           => ipcRenderer.invoke('check-tools'),
  installTool:           (tool)       => ipcRenderer.invoke('install-tool', tool),
  restartApp:            ()           => ipcRenderer.invoke('restart-app'),
  checkUpdates:          ()           => ipcRenderer.invoke('check-updates'),
  upgradeTool:           (tool)       => ipcRenderer.invoke('upgrade-tool', tool),
  // Conversión y operaciones sobre PDF
  convertImgToPdf:       (opts)       => ipcRenderer.invoke('convert-img-to-pdf', opts),
  convertPdfToImg:       (opts)       => ipcRenderer.invoke('convert-pdf-to-img', opts),
  mergePdfs:             (opts)       => ipcRenderer.invoke('merge-pdfs', opts),
  getPdfInfo:            (file)       => ipcRenderer.invoke('get-pdf-info', file),
  // Páginas de un PDF: miniaturas y armado de un PDF con las páginas elegidas
  pdfPageThumbnails:     (file)       => ipcRenderer.invoke('pdf-page-thumbnails', file),
  organizePdf:           (opts)       => ipcRenderer.invoke('organize-pdf', opts),
  // OCR: estado e idiomas, descarga de idiomas, prueba con la primera página y conversión
  ocrStatus:             ()           => ipcRenderer.invoke('ocr-status'),
  ocrDownloadLanguage:   (opts)       => ipcRenderer.invoke('ocr-download-language', opts),
  ocrPreview:            (opts)       => ipcRenderer.invoke('ocr-preview', opts),
  ocrFiles:              (opts)       => ipcRenderer.invoke('ocr-files', opts),
  splitPdf:              (opts)       => ipcRenderer.invoke('split-pdf', opts),
  // Herramientas de imagen
  getImageInfo:          (file)       => ipcRenderer.invoke('get-image-info', file),
  getImagePreview:       (file)       => ipcRenderer.invoke('get-image-preview', file),
  imageThumbnail:        (file)       => ipcRenderer.invoke('image-thumbnail', file),
  imageOutputPreview:    (opts)       => ipcRenderer.invoke('image-output-preview', opts),
  getImagePixel:         (opts)       => ipcRenderer.invoke('get-image-pixel', opts),
  listImageFormats:      ()           => ipcRenderer.invoke('list-image-formats'),
  convertImages:         (opts)       => ipcRenderer.invoke('convert-images', opts),
  resizeImages:          (opts)       => ipcRenderer.invoke('resize-images', opts),
  compressImages:        (opts)       => ipcRenderer.invoke('compress-images', opts),
  // Voltear y espejar, ajustes de color y nitidez
  flipImages:            (opts)       => ipcRenderer.invoke('flip-images', opts),
  adjustImages:          (opts)       => ipcRenderer.invoke('adjust-images', opts),
  sharpenImages:         (opts)       => ipcRenderer.invoke('sharpen-images', opts),
  // Versiones nuevas de la aplicación (consulta manual a GitHub)
  checkAppUpdate:        ()           => ipcRenderer.invoke('check-app-update'),
  // Composición: collage, mosaicos, animación (con vista previa) y marco
  makeCollage:           (opts)       => ipcRenderer.invoke('make-collage', opts),
  makeTiles:             (opts)       => ipcRenderer.invoke('make-tiles', opts),
  makeAnimation:         (opts)       => ipcRenderer.invoke('make-animation', opts),
  composePreview:        (opts)       => ipcRenderer.invoke('compose-preview', opts),
  frameImages:           (opts)       => ipcRenderer.invoke('frame-images', opts),
  // Utilidades de imagen: comparar, juego de iconos y su vista previa
  compareImages:         (opts)       => ipcRenderer.invoke('compare-images', opts),
  makeIcons:             (opts)       => ipcRenderer.invoke('make-icons', opts),
  utilityPreview:        (opts)       => ipcRenderer.invoke('utility-preview', opts),
  // Metadatos de imágenes: resumen (ubicación, cámara, autor…) y limpieza
  imageMetadata:         (file)       => ipcRenderer.invoke('image-metadata', file),
  cleanImageMetadata:    (opts)       => ipcRenderer.invoke('clean-image-metadata', opts),
  cropImage:             (opts)       => ipcRenderer.invoke('crop-image', opts),
  removeBackground:      (opts)       => ipcRenderer.invoke('remove-background', opts),
  removeBackgroundPreview: (opts)     => ipcRenderer.invoke('remove-background-preview', opts),

  // Testar (cuadros negros con avance guardado)
  redactListSessions:    ()           => ipcRenderer.invoke('redact-list-sessions'),
  redactFindSession:     (opts)       => ipcRenderer.invoke('redact-find-session', opts),
  redactLoadSession:     (opts)       => ipcRenderer.invoke('redact-load-session', opts),
  redactOpen:            (opts)       => ipcRenderer.invoke('redact-open', opts),
  redactSave:            (opts)       => ipcRenderer.invoke('redact-save', opts),
  redactDiscard:         (opts)       => ipcRenderer.invoke('redact-discard', opts),
  redactExport:          (opts)       => ipcRenderer.invoke('redact-export', opts),
  // Vista previa real de marcas y foliado
  previewAnnotation:     (opts)       => ipcRenderer.invoke('preview-annotation', opts),
  signFlow:              (opts)       => ipcRenderer.invoke('sign-flow', opts),
  // Firmar (firmas dibujadas sobre un PDF, con avance guardado)
  signerListSessions:    ()           => ipcRenderer.invoke('signer-list-sessions'),
  signerFindSession:     (opts)       => ipcRenderer.invoke('signer-find-session', opts),
  signerLoadSession:     (opts)       => ipcRenderer.invoke('signer-load-session', opts),
  signerOpen:            (opts)       => ipcRenderer.invoke('signer-open', opts),
  signerSave:            (opts)       => ipcRenderer.invoke('signer-save', opts),
  signerDiscard:         (opts)       => ipcRenderer.invoke('signer-discard', opts),
  signerExport:          (opts)       => ipcRenderer.invoke('signer-export', opts),
  signerVaultStatus:     ()           => ipcRenderer.invoke('signer-vault-status'),
  signerVaultCreate:     (opts)       => ipcRenderer.invoke('signer-vault-create', opts),
  signerVaultUnlock:     (opts)       => ipcRenderer.invoke('signer-vault-unlock', opts),
  signerVaultChangePassword: (opts)   => ipcRenderer.invoke('signer-vault-change-password', opts),
  signerPasswordCheck:   (opts)       => ipcRenderer.invoke('signer-password-check', opts),
  signerVaultLock:       ()           => ipcRenderer.invoke('signer-vault-lock'),
  signerVaultReset:      ()           => ipcRenderer.invoke('signer-vault-reset'),
  signerSignaturesList:  ()           => ipcRenderer.invoke('signer-signatures-list'),
  signerSignaturesImages: ()          => ipcRenderer.invoke('signer-signatures-images'),
  signerSignaturesSave:  (opts)       => ipcRenderer.invoke('signer-signatures-save', opts),
  signerSignaturesImport: (opts)      => ipcRenderer.invoke('signer-signatures-import', opts),
  signerSignaturesDelete: (opts)      => ipcRenderer.invoke('signer-signatures-delete', opts),

  // Fuentes tipográficas
  getSystemFonts:        ()           => ipcRenderer.invoke('get-system-fonts'),
  getFontInfo:           (file)       => ipcRenderer.invoke('get-font-info', file),
  getGoogleFontsCatalog: ()           => ipcRenderer.invoke('get-google-fonts-catalog'),
  downloadGoogleFont:    (opts)       => ipcRenderer.invoke('download-google-font', opts),
  getDownloadedFonts:    ()           => ipcRenderer.invoke('get-downloaded-fonts'),
  // Compresión, rotación, marcas de agua y desbloqueo
  compressPdf:           (opts)       => ipcRenderer.invoke('compress-pdf', opts),
  rotateFiles:           (opts)       => ipcRenderer.invoke('rotate-files', opts),
  watermarkText:         (opts)       => ipcRenderer.invoke('watermark-text', opts),
  unlockPdf:             (opts)       => ipcRenderer.invoke('unlock-pdf', opts),
  // Protección con contraseña y escala de grises / blanco y negro
  protectPdf:            (opts)       => ipcRenderer.invoke('protect-pdf', opts),
  grayscalePdf:          (opts)       => ipcRenderer.invoke('grayscale-pdf', opts),
  // Privacidad: metadatos y contenido interactivo del PDF, edición o borrado de metadatos y aplanado
  pdfDetails:            (file)       => ipcRenderer.invoke('pdf-details', file),
  pdfMetadata:           (opts)       => ipcRenderer.invoke('pdf-metadata', opts),
  flattenPdf:            (opts)       => ipcRenderer.invoke('flatten-pdf', opts),
  // Edición de PDF: formularios
  pdfFormFields:         (file)       => ipcRenderer.invoke('pdf-form-fields', file),
  pdfFormFill:           (opts)       => ipcRenderer.invoke('pdf-form-fill', opts),
  // Edición de PDF: editor sobre el visor de páginas (sesiones como Testar y Firmar)
  peditListSessions:     ()           => ipcRenderer.invoke('pedit-list-sessions'),
  peditFindSession:      (opts)       => ipcRenderer.invoke('pedit-find-session', opts),
  peditLoadSession:      (opts)       => ipcRenderer.invoke('pedit-load-session', opts),
  peditOpen:             (opts)       => ipcRenderer.invoke('pedit-open', opts),
  peditSave:             (opts)       => ipcRenderer.invoke('pedit-save', opts),
  peditDiscard:          (opts)       => ipcRenderer.invoke('pedit-discard', opts),
  peditExport:           (opts)       => ipcRenderer.invoke('pedit-export', opts),
  peditExportNotes:      ()           => ipcRenderer.invoke('pedit-export-notes'),
  peditAssetsDir:        (opts)       => ipcRenderer.invoke('pedit-assets-dir', opts),
  peditAddImage:         (opts)       => ipcRenderer.invoke('pedit-add-image', opts),
  pformListSessions:     ()           => ipcRenderer.invoke('pform-list-sessions'),
  pformFindSession:      (opts)       => ipcRenderer.invoke('pform-find-session', opts),
  pformLoadSession:      (opts)       => ipcRenderer.invoke('pform-load-session', opts),
  pformOpen:             (opts)       => ipcRenderer.invoke('pform-open', opts),
  pformSave:             (opts)       => ipcRenderer.invoke('pform-save', opts),
  pformDiscard:          (opts)       => ipcRenderer.invoke('pform-discard', opts),
  pformExport:           (opts)       => ipcRenderer.invoke('pform-export', opts),
  pformExportNotes:      ()           => ipcRenderer.invoke('pform-export-notes'),
  // Extracción: imágenes incrustadas (con su resumen) y texto de un PDF
  pdfImagesScan:         (file)       => ipcRenderer.invoke('pdf-images-scan', file),
  extractPdfImages:      (opts)       => ipcRenderer.invoke('extract-pdf-images', opts),
  extractPdfText:        (opts)       => ipcRenderer.invoke('extract-pdf-text', opts),
  // Maquetación: páginas por hoja y cuadernillo, márgenes y tamaño, y su vista previa
  pdfNup:                (opts)       => ipcRenderer.invoke('pdf-nup', opts),
  pdfPageFormat:         (opts)       => ipcRenderer.invoke('pdf-page-format', opts),
  pdfLayoutPreview:      (opts)       => ipcRenderer.invoke('pdf-layout-preview', opts),
  // Foliado, marca de agua de imagen y estándares PDF
  applyFolio:            (opts)       => ipcRenderer.invoke('apply-folio', opts),
  watermarkImage:        (opts)       => ipcRenderer.invoke('watermark-image', opts),
  convertPdfStandard:    (opts)       => ipcRenderer.invoke('convert-pdf-standard', opts),

  // Suscripción a los eventos de progreso emitidos por el proceso principal.
  // Devuelve una función que cancela la suscripción.
  onProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('progress', listener);
    return () => ipcRenderer.removeListener('progress', listener);
  },
});