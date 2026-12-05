import { createWorker } from 'tesseract.js';
import { OCRLanguage, OCRPageResult } from '../types';
import { renderPDFPagesToImages } from './pdfRenderer';
import { parsePageRangeExpression } from './pdfTools';

const SUPPORTED_OCR_LANGUAGES = new Set<string>(['eng', 'hin', 'eng+hin']);

export interface OCRProgressInfo {
  percent: number;
  status: string;
}

/**
 * 12. OCR PDF
 * Runs 100% client-side WebAssembly OCR (Tesseract.js) on PDF pages rendered via pdf.js.
 * Supports English ('eng'), Hindi ('hin'), and bilingual English + Hindi ('eng+hin').
 */
export async function extractTextFromPDFWithOCR(
  file: File,
  options: {
    language: OCRLanguage;
    pageSelection: 'all' | 'range';
    rangeExpression?: string;
    totalPages: number;
  },
  onProgress?: (progress: OCRProgressInfo) => void
): Promise<{
  pages: OCRPageResult[];
  combinedText: string;
  averageConfidence: number;
}> {
  if (!SUPPORTED_OCR_LANGUAGES.has(options.language)) {
    throw new Error(
      `Unsupported OCR language "${options.language}". Please choose English, Hindi, or English + Hindi.`
    );
  }

  const pageNumbers =
    options.pageSelection === 'range'
      ? parsePageRangeExpression(options.rangeExpression || '', options.totalPages)
      : Array.from({ length: options.totalPages }, (_, i) => i + 1);

  if (pageNumbers.length === 0) {
    throw new Error('No pages selected for OCR extraction.');
  }

  onProgress?.({
    percent: 5,
    status: `Rendering ${pageNumbers.length} PDF ${
      pageNumbers.length === 1 ? 'page' : 'pages'
    } for OCR...`,
  });

  // Step 1: Render pages to crisp 2x PNGs locally using pdf.js
  let renderedPages: Array<{ pageNumber: number; blob: Blob; width: number; height: number }>;
  try {
    renderedPages = await renderPDFPagesToImages(file, pageNumbers, {
      format: 'png',
      scale: 2.0,
      quality: 1.0,
      onProgress: (curr, total) => {
        onProgress?.({
          percent: 5 + Math.round((curr / total) * 20),
          status: `Preparing page ${curr} of ${total} for OCR...`,
        });
      },
    });
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Unable to render PDF pages for OCR: ${err.message}`
        : 'This PDF appears unreadable or corrupted and could not be rendered for OCR.'
    );
  }

  if (renderedPages.length === 0) {
    throw new Error('No readable pages could be rendered from this PDF.');
  }

  // Step 2: Initialize local Tesseract.js WASM worker
  const langLabel =
    options.language === 'eng'
      ? 'English'
      : options.language === 'hin'
      ? 'Hindi'
      : 'English + Hindi';

  onProgress?.({
    percent: 28,
    status: `Loading ${langLabel} OCR engine locally...`,
  });

  let activePageIndex = 0;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  try {
    worker = await createWorker(options.language, 1, {
      logger: (m) => {
        if (!onProgress) return;
        const rawProgress = typeof m.progress === 'number' ? m.progress : 0;

        if (m.status === 'recognizing text') {
          const perPageSpan = 65 / renderedPages.length;
          const basePct = 32 + activePageIndex * perPageSpan;
          const pct = Math.min(98, Math.round(basePct + rawProgress * perPageSpan));
          onProgress({
            percent: pct,
            status: `Recognizing text on page ${renderedPages[activePageIndex]?.pageNumber ?? activePageIndex + 1} (${activePageIndex + 1} of ${renderedPages.length})...`,
          });
        } else if (m.status) {
          onProgress({
            percent: Math.min(32, 26 + Math.round(rawProgress * 6)),
            status: `Initializing ${langLabel} OCR: ${m.status}...`,
          });
        }
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    throw new Error(
      msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')
        ? `Unable to download the ${langLabel} OCR language pack. Please check your internet connection and try again.`
        : `Could not initialize the ${langLabel} OCR engine (${msg || 'unsupported environment'}).`
    );
  }

  const pageResults: OCRPageResult[] = [];

  try {
    for (let i = 0; i < renderedPages.length; i++) {
      activePageIndex = i;
      const item = renderedPages[i];
      const {
        data: { text, confidence },
      } = await worker.recognize(item.blob);

      pageResults.push({
        pageNumber: item.pageNumber,
        text: text.trim(),
        confidence: Math.round(confidence || 0),
      });
    }
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `OCR failed while reading document: ${err.message}`
        : 'OCR could not extract text from this document.'
    );
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }

  const combinedText =
    pageResults.length === 1
      ? pageResults[0].text
      : pageResults
          .map(
            (p) =>
              `--- Page ${p.pageNumber} ---\n${p.text || '[No readable text detected on this page]'}`
          )
          .join('\n\n');

  const averageConfidence =
    pageResults.length > 0
      ? Math.round(
          pageResults.reduce((acc, p) => acc + p.confidence, 0) / pageResults.length
        )
      : 0;

  onProgress?.({ percent: 100, status: 'OCR extraction complete!' });

  return {
    pages: pageResults,
    combinedText,
    averageConfidence,
  };
}

/**
 * Trigger a browser download for a plain UTF-8 .txt file
 */
export function downloadTextFile(text: string, fileName: string) {
  const finalName = fileName.toLowerCase().endsWith('.txt') ? fileName : `${fileName}.txt`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
