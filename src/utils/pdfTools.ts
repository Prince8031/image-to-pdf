import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import JSZip from 'jszip';
import {
  CompressionLevel,
  ExportImageFormat,
  PDFFileItem,
  PageNumberFormat,
  PageNumberHorizontalPos,
  PageNumberVerticalPos,
  RenderedPageImage,
  SplitMode,
  ToolOutputFile,
  WatermarkPosition,
} from '../types';
import { rasterizePDFPagesForCompression, renderPDFPagesToImages } from './pdfRenderer';

/**
 * Strip `.pdf` extension safely for building output filenames
 */
export function stripPdfExtension(name: string): string {
  return name.replace(/\.pdf$/i, '').trim() || 'document';
}

/**
 * Trigger an immediate browser download for a Blob or URL
 */
export function triggerDownload(url: string, fileName: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Validate and inspect an uploaded PDF file to get its page count
 */
export async function inspectPDFFile(file: File): Promise<PDFFileItem> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error(`"${file.name}" is not a valid PDF file.`);
  }
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  const buffer = await file.arrayBuffer();
  try {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const pageCount = doc.getPageCount();
    if (pageCount === 0) {
      throw new Error(`"${file.name}" has no readable pages.`);
    }
    return {
      id: 'pdf_' + Math.random().toString(36).substring(2, 10),
      file,
      name: file.name,
      size: file.size,
      pageCount,
    };
  } catch (err) {
    throw new Error(
      err instanceof Error && err.message.includes('encrypted')
        ? `"${file.name}" is password-protected and cannot be opened without unlocking first.`
        : `Unable to read "${file.name}". Please ensure it is a valid, uncorrupted PDF.`
    );
  }
}

/**
 * Parse a 1-indexed page range expression like "1-3, 5, 7-9" into sorted unique 1-based page numbers
 */
export function parsePageRangeExpression(input: string, maxPages: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Please enter at least one page number or range (e.g., 1-3, 5).');
  }

  const pages = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [rawStart, rawEnd] = part.split('-').map((s) => s.trim());
      const start = Number(rawStart);
      const end = Number(rawEnd);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end > maxPages ||
        start > end
      ) {
        throw new Error(
          `Invalid range "${part}". Enter values between 1 and ${maxPages}.`
        );
      }
      for (let i = start; i <= end; i++) {
        pages.add(i);
      }
    } else {
      const num = Number(part);
      if (!Number.isInteger(num) || num < 1 || num > maxPages) {
        throw new Error(
          `Invalid page "${part}". Enter page numbers between 1 and ${maxPages}.`
        );
      }
      pages.add(num);
    }
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  if (sorted.length === 0) {
    throw new Error('No valid pages matched your selection.');
  }
  return sorted;
}

/**
 * Helper to create a clean ToolOutputFile from Uint8Array PDF bytes
 */
function buildPdfOutput(bytes: Uint8Array, fileName: string, pageCount: number): ToolOutputFile {
  const finalName = fileName.toLowerCase().endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    fileName: finalName,
    fileSize: blob.size,
    pageCount,
    mimeType: 'application/pdf',
  };
}

/**
 * 1. MERGE PDF
 * Combine multiple PDF documents in order into a single PDF
 */
export async function mergePDFs(
  items: PDFFileItem[],
  outputFileName: string,
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  if (items.length < 2) {
    throw new Error('Please upload at least 2 PDF files to merge.');
  }

  const mergedDoc = await PDFDocument.create();
  let totalPages = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(
      Math.round((i / items.length) * 85),
      `Merging file ${i + 1} of ${items.length}: ${item.name}...`
    );

    const buffer = await item.file.arrayBuffer();
    const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const indices = srcDoc.getPageIndices();
    const copiedPages = await mergedDoc.copyPages(srcDoc, indices);
    copiedPages.forEach((page) => mergedDoc.addPage(page));
    totalPages += copiedPages.length;
  }

  onProgress?.(92, 'Finalizing merged PDF...');
  const pdfBytes = await mergedDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Merged PDF ready!');

  return buildPdfOutput(pdfBytes, outputFileName || 'merged-document.pdf', totalPages);
}

/**
 * 2. COMPRESS PDF
 * Supports lossless object-stream optimization as well as balanced & maximum page recompression
 */
export async function compressPDF(
  file: File,
  level: CompressionLevel,
  outputFileName: string,
  onProgress?: (percent: number, status: string) => void
): Promise<{
  output: ToolOutputFile;
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
  usedFallbackLossless: boolean;
}> {
  const originalSize = file.size;
  const rawBuffer = await file.arrayBuffer();

  // Always build lossless optimized version first so we have a guaranteed clean baseline
  onProgress?.(15, 'Optimizing PDF internal structure...');
  const srcDoc = await PDFDocument.load(rawBuffer, { ignoreEncryption: true });
  const pageCount = srcDoc.getPageCount();

  // Strip verbose metadata while keeping clean structure
  srcDoc.setCreator('ImageToPDF');
  srcDoc.setProducer('ImageToPDF Client-Side Optimizer');

  const losslessBytes = await srcDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    objectsPerTick: 100,
  });

  if (level === 'lossless') {
    onProgress?.(100, 'Lossless optimization complete!');
    const output = buildPdfOutput(
      losslessBytes,
      outputFileName || `${stripPdfExtension(file.name)}-compressed.pdf`,
      pageCount
    );
    const savedPercent = Math.max(
      0,
      Math.round(((originalSize - output.fileSize) / originalSize) * 100)
    );
    return {
      output,
      originalSize,
      compressedSize: output.fileSize,
      savedPercent,
      usedFallbackLossless: false,
    };
  }

  // Balanced or Maximum compression: rasterize pages into compact JPEGs
  const scale = level === 'balanced' ? 1.35 : 0.95;
  const jpegQuality = level === 'balanced' ? 0.68 : 0.45;

  const rasterized = await rasterizePDFPagesForCompression(
    file,
    scale,
    jpegQuality,
    (current, total) => {
      const pct = 20 + Math.round((current / total) * 65);
      onProgress?.(pct, `Compressing page ${current} of ${total}...`);
    }
  );

  onProgress?.(88, 'Rebuilding compressed PDF...');
  const compressedDoc = await PDFDocument.create();
  for (const pageData of rasterized) {
    const jpgImage = await compressedDoc.embedJpg(pageData.jpegBytes);
    const page = compressedDoc.addPage([pageData.pointWidth, pageData.pointHeight]);
    page.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: pageData.pointWidth,
      height: pageData.pointHeight,
    });
  }

  const rasterBytes = await compressedDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Compression complete!');

  // Pick whichever is smaller so tiny vector PDFs don't accidentally bloat
  const useLossless = losslessBytes.byteLength < rasterBytes.byteLength;
  const bestBytes = useLossless ? losslessBytes : rasterBytes;

  const output = buildPdfOutput(
    bestBytes,
    outputFileName || `${stripPdfExtension(file.name)}-compressed.pdf`,
    pageCount
  );
  const savedPercent = Math.max(
    0,
    Math.round(((originalSize - output.fileSize) / originalSize) * 100)
  );

  return {
    output,
    originalSize,
    compressedSize: output.fileSize,
    savedPercent,
    usedFallbackLossless: useLossless,
  };
}

/**
 * 3. SPLIT PDF
 * Extract custom page ranges, split every N pages, or split into individual page PDFs
 */
export async function splitPDF(
  file: File,
  options: {
    mode: SplitMode;
    rangeExpression?: string;
    pagesPerFile?: number;
    outputBaseName?: string;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<{
  primaryDownload: ToolOutputFile;
  individualFiles: ToolOutputFile[];
}> {
  const buffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const baseName = stripPdfExtension(options.outputBaseName || file.name);

  let groups: Array<{ label: string; pageNumbers: number[] }> = [];

  if (options.mode === 'range') {
    const selected = parsePageRangeExpression(options.rangeExpression || '', totalPages);
    groups = [{ label: `${baseName}-extracted.pdf`, pageNumbers: selected }];
  } else if (options.mode === 'fixed') {
    const chunkSize = Math.max(1, Math.min(totalPages, Math.floor(options.pagesPerFile || 1)));
    let partIdx = 1;
    for (let start = 1; start <= totalPages; start += chunkSize) {
      const end = Math.min(totalPages, start + chunkSize - 1);
      const nums: number[] = [];
      for (let p = start; p <= end; p++) nums.push(p);
      groups.push({
        label: `${baseName}-part-${partIdx}-p${start}${end > start ? `-${end}` : ''}.pdf`,
        pageNumbers: nums,
      });
      partIdx++;
    }
  } else {
    // 'all': every page into its own PDF
    for (let p = 1; p <= totalPages; p++) {
      groups.push({
        label: `${baseName}-page-${p}.pdf`,
        pageNumbers: [p],
      });
    }
  }

  const individualFiles: ToolOutputFile[] = [];

  for (let i = 0; i < groups.length; i++) {
    const grp = groups[i];
    onProgress?.(
      Math.round(((i + 1) / groups.length) * 85),
      `Creating split file ${i + 1} of ${groups.length}...`
    );

    const newDoc = await PDFDocument.create();
    const zeroBased = grp.pageNumbers.map((n) => n - 1);
    const copied = await newDoc.copyPages(srcDoc, zeroBased);
    copied.forEach((p) => newDoc.addPage(p));
    const bytes = await newDoc.save({ useObjectStreams: true });
    individualFiles.push(buildPdfOutput(bytes, grp.label, copied.length));
  }

  if (individualFiles.length === 1) {
    onProgress?.(100, 'Split PDF ready!');
    return {
      primaryDownload: individualFiles[0],
      individualFiles,
    };
  }

  // Bundle multiple split PDFs into a convenient ZIP archive
  onProgress?.(92, 'Packaging split PDFs into ZIP...');
  const zip = new JSZip();
  for (const out of individualFiles) {
    zip.file(out.fileName, out.blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipUrl = URL.createObjectURL(zipBlob);
  onProgress?.(100, 'Split archive ready!');

  return {
    primaryDownload: {
      blob: zipBlob,
      url: zipUrl,
      fileName: `${baseName}-split.zip`,
      fileSize: zipBlob.size,
      pageCount: individualFiles.length,
      mimeType: 'application/zip',
    },
    individualFiles,
  };
}

/**
 * 4. PDF TO JPG / PNG
 * Convert selected or all PDF pages into downloadable JPG/PNG images + optional ZIP archive
 */
export async function convertPDFToImages(
  file: File,
  options: {
    format: ExportImageFormat;
    scale: number;
    quality: number;
    pageSelection: 'all' | 'range';
    rangeExpression?: string;
    totalPages: number;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<RenderedPageImage[]> {
  const pageNumbers =
    options.pageSelection === 'range'
      ? parsePageRangeExpression(options.rangeExpression || '', options.totalPages)
      : Array.from({ length: options.totalPages }, (_, i) => i + 1);

  const baseName = stripPdfExtension(file.name);
  const ext = options.format === 'png' ? 'png' : 'jpg';

  const rendered = await renderPDFPagesToImages(file, pageNumbers, {
    format: options.format,
    scale: options.scale,
    quality: options.quality,
    onProgress: (curr, total) => {
      onProgress?.(
        Math.round((curr / total) * 100),
        `Exporting page ${curr} of ${total} as ${ext.toUpperCase()}...`
      );
    },
  });

  return rendered.map((item) => ({
    pageNumber: item.pageNumber,
    blob: item.blob,
    url: URL.createObjectURL(item.blob),
    fileName: `${baseName}-page-${item.pageNumber}.${ext}`,
    width: item.width,
    height: item.height,
    size: item.blob.size,
  }));
}

/**
 * Package exported page images into a single ZIP download
 */
export async function bundleImagesToZip(
  images: RenderedPageImage[],
  basePdfName: string
): Promise<ToolOutputFile> {
  const zip = new JSZip();
  for (const img of images) {
    zip.file(img.fileName, img.blob);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    fileName: `${stripPdfExtension(basePdfName)}-images.zip`,
    fileSize: blob.size,
    pageCount: images.length,
    mimeType: 'application/zip',
  };
}

/**
 * 5. ROTATE PDF
 * Apply per-page rotation deltas (0, 90, 180, 270) while preserving original vector content
 */
export async function rotatePDF(
  file: File,
  pageRotations: Record<number, number>, // 1-indexed pageNumber -> clockwise degrees delta
  outputFileName: string,
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  onProgress?.(20, 'Loading PDF pages...');
  const buffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    const delta = pageRotations[pageNum] || 0;
    if (delta % 360 !== 0) {
      const current = page.getRotation().angle;
      const next = (((current + delta) % 360) + 360) % 360;
      page.setRotation(degrees(next));
    }
  });

  onProgress?.(85, 'Saving rotated PDF...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Rotated PDF ready!');

  return buildPdfOutput(
    pdfBytes,
    outputFileName || `${stripPdfExtension(file.name)}-rotated.pdf`,
    pages.length
  );
}

/**
 * Parse hex color (#RRGGBB) to normalized RGB values 0..1
 */
function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

/**
 * 6. ADD WATERMARK
 * Stamp customizable text watermark onto all or selected pages of a PDF
 */
export async function addWatermarkToPDF(
  file: File,
  options: {
    text: string;
    fontSize: number;
    opacity: number; // 0.05 - 1.0
    colorHex: string;
    position: WatermarkPosition;
    pageSelection: 'all' | 'range';
    rangeExpression?: string;
    outputFileName?: string;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  const cleanText = options.text.trim();
  if (!cleanText) {
    throw new Error('Please enter watermark text.');
  }

  onProgress?.(15, 'Loading PDF document...');
  const buffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages =
    options.pageSelection === 'range'
      ? new Set(parsePageRangeExpression(options.rangeExpression || '', totalPages))
      : new Set(Array.from({ length: totalPages }, (_, i) => i + 1));

  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { r, g, b } = hexToRgbNormalized(options.colorHex);
  const color = rgb(r, g, b);

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (!targetPages.has(pageNum)) continue;

    onProgress?.(
      20 + Math.round(((i + 1) / totalPages) * 65),
      `Watermarking page ${pageNum} of ${totalPages}...`
    );

    const page = pages[i];
    const { width, height } = page.getSize();
    const fontSize = Math.max(12, Math.min(120, options.fontSize));
    const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    if (options.position === 'tiled') {
      const stepX = Math.max(textWidth + 70, width / 2.6);
      const stepY = Math.max(textHeight + 90, height / 3.5);
      for (let y = 40; y < height; y += stepY) {
        for (let x = 20; x < width; x += stepX) {
          page.drawText(cleanText, {
            x,
            y,
            size: Math.max(12, fontSize * 0.65),
            font,
            color,
            opacity: options.opacity,
            rotate: degrees(35),
          });
        }
      }
    } else if (options.position === 'diagonal') {
      const angleDeg = 42;
      const rad = (angleDeg * Math.PI) / 180;
      const cx = width / 2;
      const cy = height / 2;
      // Center rotated text neatly at page center
      const x = cx - (textWidth / 2) * Math.cos(rad) + (textHeight / 2) * Math.sin(rad);
      const y = cy - (textWidth / 2) * Math.sin(rad) - (textHeight / 2) * Math.cos(rad);
      page.drawText(cleanText, {
        x,
        y,
        size: fontSize,
        font,
        color,
        opacity: options.opacity,
        rotate: degrees(angleDeg),
      });
    } else if (options.position === 'center') {
      page.drawText(cleanText, {
        x: (width - textWidth) / 2,
        y: (height - textHeight) / 2,
        size: fontSize,
        font,
        color,
        opacity: options.opacity,
      });
    } else if (options.position === 'top') {
      page.drawText(cleanText, {
        x: (width - textWidth) / 2,
        y: height - textHeight - 36,
        size: fontSize,
        font,
        color,
        opacity: options.opacity,
      });
    } else {
      // bottom
      page.drawText(cleanText, {
        x: (width - textWidth) / 2,
        y: 36,
        size: fontSize,
        font,
        color,
        opacity: options.opacity,
      });
    }
  }

  onProgress?.(90, 'Finalizing watermarked PDF...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Watermark applied successfully!');

  return buildPdfOutput(
    pdfBytes,
    options.outputFileName || `${stripPdfExtension(file.name)}-watermarked.pdf`,
    totalPages
  );
}

/**
 * 7. PROTECT PDF
 * Encrypt PDF using real AES-256 encryption with user/owner passwords & permissions
 */
export async function protectPDF(
  file: File,
  options: {
    userPassword: string;
    ownerPassword?: string;
    allowPrinting: boolean;
    allowCopying: boolean;
    allowModifying: boolean;
    outputFileName?: string;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  if (!options.userPassword || options.userPassword.length < 1) {
    throw new Error('Please enter a password to protect the PDF.');
  }

  onProgress?.(25, 'Loading PDF document...');
  const buffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = pdfDoc.getPageCount();

  onProgress?.(60, 'Encrypting PDF with AES-256...');
  pdfDoc.encrypt({
    userPassword: options.userPassword,
    ownerPassword: options.ownerPassword?.trim() || options.userPassword,
    algorithm: 'AES-256',
    permissions: {
      printing: options.allowPrinting ? 'highResolution' : false,
      copying: options.allowCopying,
      modifying: options.allowModifying,
      annotating: options.allowModifying,
      fillingForms: options.allowModifying,
      contentAccessibility: true,
      documentAssembly: options.allowModifying,
    },
  });

  onProgress?.(88, 'Writing encrypted PDF file...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: false });
  onProgress?.(100, 'PDF protected successfully!');

  return buildPdfOutput(
    pdfBytes,
    options.outputFileName || `${stripPdfExtension(file.name)}-protected.pdf`,
    totalPages
  );
}

/**
 * Generate a real multi-page sample PDF file on the fly so users can test any PDF tool immediately
 */
export async function createSamplePDFFile(variant: 'primary' | 'secondary' = 'primary'): Promise<File> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  const pagesConfig =
    variant === 'primary'
      ? [
          {
            title: 'ImageToPDF Sample Report',
            subtitle: 'Page 1 — Executive Summary',
            accent: rgb(0.31, 0.27, 0.9),
            body: [
              'This multi-page sample PDF was generated locally in your browser.',
              'Use it to test Merge, Compress, Split, PDF to JPG/PNG, Rotate,',
              'Watermark, and AES-256 Password Protection with zero server uploads.',
            ],
          },
          {
            title: 'Visual Layout & Metrics',
            subtitle: 'Page 2 — Quarterly Overview',
            accent: rgb(0.49, 0.23, 0.93),
            body: [
              'Client-side processing ensures sensitive documents never leave',
              'your device. Every page preserves crisp typography and vector shapes.',
              'Try rotating this page or extracting pages 1-2 with Split PDF.',
            ],
          },
          {
            title: 'Appendix & Verification',
            subtitle: 'Page 3 — Document Checklist',
            accent: rgb(0.06, 0.72, 0.5),
            body: [
              '1. 100% browser-based PDF assembly and editing.',
              '2. Supports desktop and mobile touch workflows.',
              '3. Compatible with Adobe Acrobat, Chrome, Safari, and Preview.',
            ],
          },
        ]
      : [
          {
            title: 'Supplemental Attachment',
            subtitle: 'Attachment Page 1 — Notes',
            accent: rgb(0.15, 0.39, 0.92),
            body: [
              'Second sample PDF document ready for merging.',
              'Reorder files freely before combining them into a single PDF.',
            ],
          },
          {
            title: 'Supplemental Attachment',
            subtitle: 'Attachment Page 2 — Sign-off',
            accent: rgb(0.58, 0.2, 0.92),
            body: [
              'End of second sample PDF. Merged documents preserve every page',
              'dimension and original vector content.',
            ],
          },
        ];

  for (let i = 0; i < pagesConfig.length; i++) {
    const cfg = pagesConfig[i];
    const page = doc.addPage([595.28, 841.89]); // A4 in points
    const { width, height } = page.getSize();

    // Subtle header banner
    page.drawRectangle({
      x: 0,
      y: height - 140,
      width,
      height: 140,
      color: cfg.accent,
    });

    page.drawText(cfg.title, {
      x: 48,
      y: height - 72,
      size: 26,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText(cfg.subtitle, {
      x: 48,
      y: height - 104,
      size: 13,
      font: fontRegular,
      color: rgb(0.92, 0.93, 1),
    });

    // Decorative card block
    page.drawRectangle({
      x: 48,
      y: height - 340,
      width: width - 96,
      height: 160,
      color: rgb(0.96, 0.97, 0.99),
      borderColor: rgb(0.85, 0.87, 0.93),
      borderWidth: 1,
    });

    cfg.body.forEach((line, lineIdx) => {
      page.drawText(line, {
        x: 68,
        y: height - 225 - lineIdx * 28,
        size: 13,
        font: fontRegular,
        color: rgb(0.15, 0.19, 0.28),
      });
    });

    // Simple visual bars for graphic richness (helpful for compression & image export preview)
    const barHeights = [70, 125, 95, 150, 110];
    barHeights.forEach((bh, bIdx) => {
      page.drawRectangle({
        x: 68 + bIdx * 92,
        y: 230,
        width: 58,
        height: bh,
        color: cfg.accent,
        opacity: 0.25 + bIdx * 0.14,
      });
    });

    // Footer
    page.drawText(`ImageToPDF • Sample Document • Page ${i + 1} of ${pagesConfig.length}`, {
      x: 48,
      y: 44,
      size: 10,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.58),
    });
  }

  const bytes = await doc.save({ useObjectStreams: true });
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const fileName = variant === 'primary' ? 'sample-report.pdf' : 'sample-attachment.pdf';
  return new File([copy], fileName, { type: 'application/pdf' });
}

/**
 * Format page number string according to chosen style
 */
export function formatPageNumberLabel(
  displayNumber: number,
  totalDisplayPages: number,
  format: PageNumberFormat
): string {
  switch (format) {
    case 'page-n':
      return `Page ${displayNumber}`;
    case 'n-of-total':
      return `${displayNumber} / ${totalDisplayPages}`;
    case 'page-n-of-total':
      return `Page ${displayNumber} of ${totalDisplayPages}`;
    case 'number':
    default:
      return `${displayNumber}`;
  }
}

/**
 * 8. ADD PAGE NUMBERS
 * Stamp customizable page numbers onto all or selected pages with position, margin, font size, color, and starting number
 */
export async function addPageNumbersToPDF(
  file: File,
  options: {
    verticalPos: PageNumberVerticalPos;
    horizontalPos: PageNumberHorizontalPos;
    fontSize: number;
    colorHex: string;
    startNumber: number;
    margin: number; // points (pt)
    format: PageNumberFormat;
    pageSelection: 'all' | 'range';
    rangeExpression?: string;
    outputFileName?: string;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  onProgress?.(15, 'Loading PDF document...');
  const buffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPageList =
    options.pageSelection === 'range'
      ? parsePageRangeExpression(options.rangeExpression || '', totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { r, g, b } = hexToRgbNormalized(options.colorHex);
  const color = rgb(r, g, b);
  const fontSize = Math.max(8, Math.min(48, options.fontSize));
  const margin = Math.max(8, Math.min(120, options.margin));
  const startNum = Math.max(0, Math.floor(options.startNumber));
  const totalDisplay = startNum + targetPageList.length - 1;

  for (let idx = 0; idx < targetPageList.length; idx++) {
    const pageNum = targetPageList[idx];
    const page = pages[pageNum - 1];
    if (!page) continue;

    onProgress?.(
      20 + Math.round(((idx + 1) / targetPageList.length) * 68),
      `Numbering page ${pageNum} of ${totalPages}...`
    );

    const { width, height } = page.getSize();
    const displayNum = startNum + idx;
    const label = formatPageNumberLabel(displayNum, totalDisplay, options.format);
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    let x = margin;
    if (options.horizontalPos === 'center') {
      x = (width - textWidth) / 2;
    } else if (options.horizontalPos === 'right') {
      x = Math.max(8, width - margin - textWidth);
    }

    const y =
      options.verticalPos === 'top'
        ? Math.max(8, height - margin - textHeight)
        : Math.min(height - textHeight - 8, margin);

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color,
    });
  }

  onProgress?.(92, 'Saving numbered PDF...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Page numbers added successfully!');

  return buildPdfOutput(
    pdfBytes,
    options.outputFileName || `${stripPdfExtension(file.name)}-numbered.pdf`,
    totalPages
  );
}

/**
 * 9. DELETE PDF PAGES
 * Remove selected 1-indexed pages and generate a clean updated PDF with remaining pages
 */
export async function deletePDFPages(
  file: File,
  pagesToDelete: number[],
  outputFileName: string,
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  if (pagesToDelete.length === 0) {
    throw new Error('Please select at least one page to delete.');
  }

  onProgress?.(15, 'Loading PDF document...');
  const buffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  const deleteSet = new Set(pagesToDelete);
  const keepIndices: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    if (!deleteSet.has(i + 1)) {
      keepIndices.push(i);
    }
  }

  if (keepIndices.length === 0) {
    throw new Error('Cannot delete every page. At least 1 page must remain in the PDF.');
  }

  onProgress?.(55, `Building updated PDF with ${keepIndices.length} remaining pages...`);
  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, keepIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));

  onProgress?.(88, 'Saving updated PDF...');
  const pdfBytes = await newDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Selected pages deleted successfully!');

  return buildPdfOutput(
    pdfBytes,
    outputFileName || `${stripPdfExtension(file.name)}-edited.pdf`,
    keepIndices.length
  );
}

/**
 * 10. ORGANIZE PDF
 * Build a new PDF following an arbitrary sequence of 1-indexed source page numbers (supports reorder, duplicate, and removal)
 */
export async function organizePDFPages(
  file: File,
  orderedSourcePageNumbers: number[],
  outputFileName: string,
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  if (orderedSourcePageNumbers.length === 0) {
    throw new Error('Your organized document must contain at least 1 page.');
  }

  onProgress?.(15, 'Loading source PDF...');
  const buffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const maxPage = srcDoc.getPageCount();

  for (const num of orderedSourcePageNumbers) {
    if (!Number.isInteger(num) || num < 1 || num > maxPage) {
      throw new Error(`Invalid source page number ${num}.`);
    }
  }

  const newDoc = await PDFDocument.create();

  // Copy one-by-one so duplicate references create distinct clean pages
  for (let i = 0; i < orderedSourcePageNumbers.length; i++) {
    const srcIndex = orderedSourcePageNumbers[i] - 1;
    onProgress?.(
      20 + Math.round(((i + 1) / orderedSourcePageNumbers.length) * 65),
      `Assembling page ${i + 1} of ${orderedSourcePageNumbers.length}...`
    );
    const [copied] = await newDoc.copyPages(srcDoc, [srcIndex]);
    newDoc.addPage(copied);
  }

  onProgress?.(90, 'Finalizing organized PDF...');
  const pdfBytes = await newDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Organized PDF ready!');

  return buildPdfOutput(
    pdfBytes,
    outputFileName || `${stripPdfExtension(file.name)}-organized.pdf`,
    orderedSourcePageNumbers.length
  );
}

/**
 * 11. SIGN PDF
 * Stamp a PNG signature image onto selected PDF pages at exact normalized UI coordinates
 * xRatio, yRatio are top-left normalized (0..1) relative to page width & height
 */
export async function signPDF(
  file: File,
  options: {
    signaturePngBytes: Uint8Array;
    xRatio: number; // 0..1 from left edge
    yRatio: number; // 0..1 from top edge
    widthRatio: number; // 0.05..0.95 of page width
    pageSelection: 'current' | 'all' | 'last' | 'range';
    currentPage?: number;
    rangeExpression?: string;
    outputFileName?: string;
  },
  onProgress?: (percent: number, status: string) => void
): Promise<ToolOutputFile> {
  if (!options.signaturePngBytes || options.signaturePngBytes.byteLength === 0) {
    throw new Error('Please create or upload a signature first.');
  }

  onProgress?.(15, 'Loading PDF document...');
  const buffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  let targetPages: number[];
  if (options.pageSelection === 'all') {
    targetPages = Array.from({ length: totalPages }, (_, i) => i + 1);
  } else if (options.pageSelection === 'last') {
    targetPages = [totalPages];
  } else if (options.pageSelection === 'range') {
    targetPages = parsePageRangeExpression(options.rangeExpression || '', totalPages);
  } else {
    const p = Math.max(1, Math.min(totalPages, options.currentPage || 1));
    targetPages = [p];
  }

  onProgress?.(35, 'Embedding signature...');
  const sigImage = await pdfDoc.embedPng(options.signaturePngBytes);
  const sigAspect = sigImage.height / Math.max(1, sigImage.width);

  for (let i = 0; i < targetPages.length; i++) {
    const pageNum = targetPages[i];
    const page = pages[pageNum - 1];
    if (!page) continue;

    onProgress?.(
      40 + Math.round(((i + 1) / targetPages.length) * 45),
      `Signing page ${pageNum} of ${totalPages}...`
    );

    const { width, height } = page.getSize();
    const drawW = Math.max(24, Math.min(width * 0.92, width * options.widthRatio));
    const drawH = drawW * sigAspect;

    // Convert top-left UI normalized coordinates to bottom-left PDF coordinates
    const rawX = options.xRatio * width;
    const rawTopY = options.yRatio * height;
    const clampedX = Math.max(4, Math.min(width - drawW - 4, rawX));
    const pdfY = Math.max(4, Math.min(height - drawH - 4, height - rawTopY - drawH));

    page.drawImage(sigImage, {
      x: clampedX,
      y: pdfY,
      width: drawW,
      height: drawH,
    });
  }

  onProgress?.(92, 'Saving signed PDF...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.(100, 'Signed PDF ready!');

  return buildPdfOutput(
    pdfBytes,
    options.outputFileName || `${stripPdfExtension(file.name)}-signed.pdf`,
    totalPages
  );
}

