// ═════════════════════════════════════════════════════════════════════════════
// Archivo:     renderer/modules/redact.js
// Descripción: Módulo «Testar»: oculta datos de un PDF o de una imagen dibujando cuadros
//              negros sobre un visor. El avance se guarda solo en disco para retomarlo tras
//              un cierre accidental o un corte de luz. Al exportar, cada página se convierte
//              en imagen (PNG o JPG), suelta o dentro de un PDF, de modo que el contenido
//              bajo los cuadros se elimina de verdad y no puede recuperarse. La mecánica del
//              visor, el autoguardado y la exportación viven en core/page-tool.js.
// ═════════════════════════════════════════════════════════════════════════════

async function renderRedact(ctx = {}) {
  const isPdfCtx = ctx.context !== 'image';

  const configHtml = `<div class="option-group wide">
    <div class="rd-notice">
      <div class="rd-notice-title">${icon('alert', 14)} Borrado definitivo y metadatos</div>
      <p class="rd-notice-text">${isPdfCtx
        ? 'Al exportar, cada página se convierte en imagen: el texto y las imágenes bajo cada cuadro desaparecen de verdad (a diferencia del Corrector simple de Editar PDF). El texto del archivo final no podrá seleccionarse.'
        : 'Al exportar, los cuadros se funden con los píxeles de la imagen y los metadatos EXIF/GPS se descartan: lo tapado no se puede recuperar.'}</p>
      <p class="rd-notice-text">${isPdfCtx
        ? 'Antes de compartir el PDF, revisa y limpia sus metadatos ocultos (autor, programa, fechas).'
        : 'Si quieres comprobar que no queden propiedades ocultas, revisa el resultado en Metadatos y GPS.'}</p>
      <button class="btn-secondary btn-sm rd-goto-meta" id="rd-goto-meta" type="button">${iconLabel(isPdfCtx ? 'file-info' : 'map-pin', isPdfCtx ? 'Ir a Metadatos' : 'Ir a Metadatos y GPS', 14)}</button>
    </div>
  </div>`;

  const previewTopHtml = `<div class="rd-bar">
    <button class="btn-secondary btn-sm" id="rd-add-box" type="button" disabled title="Coloca un cuadro en el centro de la página para moverlo con el teclado o el ratón">${iconLabel('redact', 'Agregar cuadro', 14)}</button>
    <span class="rd-bar-hint">Arrastra sobre la página para tapar un dato; al exportar se elimina de forma definitiva.</span>
  </div>`;

  return renderPageTool(ctx, {
    // ── Identidad ──────────────────────────────────────────────────────────────
    id: 'redact', api: 'redact', progress: 'redact',
    title: 'Testar', titleIcon: 'redact', previewTitle: 'Área de trabajo',
    fillColor: true,
    splitExport: true,

    // ── Textos ─────────────────────────────────────────────────────────────────
    description: isPdf => isPdf
      ? 'Elimina de verdad datos sensibles con cuadros opacos (negro puro por defecto). Al exportar, cada página se convierte en imagen y lo tapado desaparece de forma definitiva. Tu avance se guarda solo.'
      : 'Elimina de verdad datos sensibles con cuadros opacos (negro puro por defecto) fundidos sobre la imagen, de modo que lo tapado no se puede recuperar. Tu avance se guarda solo.',
    itemNoun: 'cuadro(s)',
    runLabel: 'Exportar testado', doneTitle: 'Archivo testado',
    pdfHint: 'Cada página se guarda como imagen dentro de un PDF: bajo los cuadros no queda texto ni imagen que recuperar.',
    infoIdle: 'Abre un archivo y arrastra sobre la página para dibujar un cuadro (o usa «Agregar cuadro»).',
    emptyActionHint: 'Dibuja al menos un cuadro sobre la página.',
    kbdHint: 'Teclado sobre la página: Flechas para mover (Mayús = más rápido) · Supr para quitar · Esc para deseleccionar · Ctrl+Z / Ctrl+Y para deshacer o rehacer.',
    removeLabel: 'Quitar cuadro', removeTitle: 'Quita el cuadro seleccionado',

    // ── Editor: cuadros opacos que se dibujan arrastrando ──────────────────────
    editorMode: 'box', editorEmptyText: 'Selecciona un archivo para empezar a testar',
    configHtml,
    previewTopHtml,
    setup(ctrl) {
      const $ = ctrl.$;
      $('rd-add-box')?.addEventListener('click', () => {
        if (!ctrl.editor?.hasPage()) return;
        ctrl.editor.addItem({ w: 0.3, h: 0.05 });
        document.querySelector('#redact-stage .ptool-scroll')?.focus({ preventScroll: true });
      });
      $('rd-goto-meta')?.addEventListener('click', () => {
        const outputs = ctrl.getLastOutputs?.() || [];
        const targetExt = isPdfCtx ? FILE_KINDS.pdf.extensions : FILE_KINDS.photo.extensions;
        const files = outputs.filter(f => targetExt.includes(f.split('.').pop().toLowerCase()));
        goToModule(isPdfCtx ? 'pdf-tools' : 'image-tools', isPdfCtx ? 'pdf-metadata' : 'image-metadata', { files });
      });
      return {
        onState: () => {
          ctrl.syncUi();
          const addBtn = $('rd-add-box');
          if (addBtn) addBtn.disabled = !ctrl.editor?.hasPage();
        },
      };
    },
    exportNotes: async () => isPdfCtx
      ? ['Revisa el PDF página por página y usa la herramienta Metadatos para borrar autor, fechas o propiedades ocultas antes de compartirlo.']
      : ['Los cuadros quedaron fundidos en la imagen y los metadatos EXIF/GPS se descartaron. Revisa el resultado antes de compartirlo.'],

    // ── Atajo al Testar del otro tipo de archivo ───────────────────────────────
    // Lleva el archivo recién exportado si es del tipo que abre el destino (p. ej. el PDF
    // testado, para revisarlo o testarlo más); si no, abre el módulo vacío.
    shortcut: isPdf => ({
      label: isPdf ? 'Ir a Testar en imágenes' : 'Ir a Testar en PDF',
      go: outputs => {
        const target = isPdf ? 'imageAny' : 'pdf';
        const files = outputs.filter(f => FILE_KINDS[target].extensions.includes(f.split('.').pop().toLowerCase()));
        goToModule(isPdf ? 'image-tools' : 'pdf-tools', 'redact', { files });
      },
    }),
  });
}
