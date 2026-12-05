import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure local bundled worker for 100% client-side offline operation
if (typeof pdfWorkerUrl === 'string' && pdfWorkerUrl.length > 0) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface PageThumbnail {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Load a PDF with pdf.js from a File or Uint8Array
 */
async function openPdfJsDocument(data: ArrayBuffer | Uint8Array) {
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
  });
  const pdf = await loadingTask.promise;
  return { pdf, loadingTask };
}

/**
 * Render a single page of a pdf.js document to an offscreen canvas and return Blob or DataURL
 */
async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  await page.render({
    canvas,
    viewport,
    background: '#ffffff',
  }).promise;

  page.cleanup();

  return { canvas, width: canvas.width, height: canvas.height };
}

/**
 * Generate thumbnails for PDF pages (useful for Rotate, Split, Watermark previews)
 */
export async function renderPDFThumbnails(
  file: File,
  options?: { maxPages?: number; targetWidth?: number; onProgress?: (current: number, total: number) => void }
): Promise<{ pageCount: number; thumbnails: PageThumbnail[] }> {
  const buffer = await file.arrayBuffer();
  const { pdf, loadingTask } = await openPdfJsDocument(buffer);

  try {
    const pageCount = pdf.numPages;
    const limit = options?.maxPages ? Math.min(pageCount, options.maxPages) : pageCount;
    const targetWidth = options?.targetWidth ?? 280;
    const thumbnails: PageThumbnail[] = [];

    for (let i = 1; i <= limit; i++) {
      const page = await pdf.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, Math.max(0.25, targetWidth / baseViewport.width));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));

      await page.render({
        canvas,
        viewport,
        background: '#ffffff',
      }).promise;

      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      thumbnails.push({
        pageNumber: i,
        dataUrl,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
      options?.onProgress?.(i, limit);
    }

    return { pageCount, thumbnails };
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Render selected pages of a PDF to high-resolution JPG or PNG Blobs
 */
export async function renderPDFPagesToImages(
  file: File,
  pageNumbers: number[],
  options: {
    format: 'jpeg' | 'png';
    scale: number;
    quality: number; // 0.1 - 1.0 for JPEG
    onProgress?: (current: number, total: number) => void;
  }
): Promise<Array<{ pageNumber: number; blob: Blob; width: number; height: number }>> {
  const buffer = await file.arrayBuffer();
  const { pdf, loadingTask } = await openPdfJsDocument(buffer);

  try {
    const results: Array<{ pageNumber: number; blob: Blob; width: number; height: number }> = [];
    const total = pageNumbers.length;
    const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';

    for (let idx = 0; idx < total; idx++) {
      const pageNum = pageNumbers[idx];
      if (pageNum < 1 || pageNum > pdf.numPages) continue;

      const { canvas, width, height } = await renderPageToCanvas(pdf, pageNum, options.scale);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else reject(new Error(`Failed to export page ${pageNum} as image.`));
          },
          mime,
          options.format === 'jpeg' ? options.quality : undefined
        );
      });

      canvas.width = 0;
      canvas.height = 0;

      results.push({ pageNumber: pageNum, blob, width, height });
      options.onProgress?.(idx + 1, total);

      // Yield to event loop between pages
      await new Promise((r) => setTimeout(r, 10));
    }

    return results;
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Render each page of a PDF to JPEG Uint8Array bytes + original PDF point dimensions
 * Used by Compress PDF (Balanced & Maximum modes)
 */
export async function rasterizePDFPagesForCompression(
  file: File,
  scale: number,
  jpegQuality: number,
  onProgress?: (current: number, total: number) => void
): Promise<Array<{ jpegBytes: Uint8Array; pointWidth: number; pointHeight: number }>> {
  const buffer = await file.arrayBuffer();
  const { pdf, loadingTask } = await openPdfJsDocument(buffer);

  try {
    const total = pdf.numPages;
    const pages: Array<{ jpegBytes: Uint8Array; pointWidth: number; pointHeight: number }> = [];

    for (let i = 1; i <= total; i++) {
      const page = await pdf.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const pointWidth = baseViewport.width;
      const pointHeight = baseViewport.height;

      const scaledViewport = page.getViewport({ scale });
      // Cap maximum pixel dimension to keep memory safe on mobile browsers
      const maxDim = 2200;
      let finalScale = scale;
      if (scaledViewport.width > maxDim || scaledViewport.height > maxDim) {
        const ratio = Math.min(maxDim / scaledViewport.width, maxDim / scaledViewport.height);
        finalScale = scale * ratio;
      }

      const viewport = page.getViewport({ scale: finalScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));

      await page.render({
        canvas,
        viewport,
        background: '#ffffff',
      }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to compress page ${i}.`))),
          'image/jpeg',
          jpegQuality
        );
      });

      const jpegBytes = new Uint8Array(await blob.arrayBuffer());
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      pages.push({ jpegBytes, pointWidth, pointHeight });
      onProgress?.(i, total);
      await new Promise((r) => setTimeout(r, 10));
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
