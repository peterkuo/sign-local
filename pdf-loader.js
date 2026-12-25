'use strict';

// Local, zero-upload PDF loader backed by self-hosted pdfjs-dist v3.11.174 (Apache-2.0).
// Excluded from offline.html so the portable single-file build stays compact and CSP-safe.
(() => {
  let libPromise = null;

  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.setAttribute('src', './vendor/pdf.min.js');
      script.onload = () => {
        if (!window.pdfjsLib) {
          libPromise = null;
          return reject(new Error('PDF engine missing'));
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      script.onerror = () => {
        libPromise = null;
        reject(new Error('Failed to load local PDF engine'));
      };
      document.head.appendChild(script);
    });
    return libPromise;
  }

  window.loadPdfDocument = async function loadPdfDocument(arrayBuffer) {
    const pdfjsLib = await ensurePdfJs();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    return {
      numPages: pdf.numPages,
      async renderPageToCanvas(pageNum, targetWidth = 1240) {
        const page = await pdf.getPage(pageNum);
        const unscaled = page.getViewport({ scale: 1 });
        const scale = Math.min(3, Math.max(1.2, targetWidth / unscaled.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        return {
          canvas,
          aspect: unscaled.width / unscaled.height
        };
      },
      destroy() {
        try { pdf.destroy(); } catch { /* ignore cleanup error */ }
      }
    };
  };
})();
