import { jsPDF } from 'jspdf';
import {
  ConversionProgressState,
  ConversionResult,
  ImageFit,
  ImageItem,
  PDFMargin,
  PDFOrientation,
  PDFPageSize,
  PDFSettingsState,
} from '../types';
import { prepareImageForPDF } from './imageProcessor';

// Standard dimensions in millimeters [width, height] in portrait
const STANDARD_SIZES: Record<Exclude<PDFPageSize, 'original'>, [number, number]> = {
  a4: [210, 297],
  a3: [297, 420],
  a5: [148, 210],
  letter: [215.9, 279.4],
  legal: [215.9, 355.6],
};

const MARGIN_SIZES_MM: Record<PDFMargin, number> = {
  none: 0,
  small: 5,
  medium: 12,
  large: 20,
};

// 96 DPI pixel to mm conversion factor (25.4 mm / 96 px)
const PX_TO_MM = 25.4 / 96;

/**
 * Determine page dimensions [width, height] in mm for a given image
 */
function resolvePageDimensions(
  pageSize: PDFPageSize,
  orientation: PDFOrientation,
  imgPxWidth: number,
  imgPxHeight: number
): { width: number; height: number; pageOrientation: 'p' | 'l' } {
  if (pageSize === 'original') {
    const mmW = Math.max(10, imgPxWidth * PX_TO_MM);
    const mmH = Math.max(10, imgPxHeight * PX_TO_MM);
    const isLandscape = mmW > mmH;
    return {
      width: mmW,
      height: mmH,
      pageOrientation: isLandscape ? 'l' : 'p',
    };
  }

  const [baseW, baseH] = STANDARD_SIZES[pageSize];
  let isLandscape = false;

  if (orientation === 'auto') {
    isLandscape = imgPxWidth > imgPxHeight;
  } else if (orientation === 'landscape') {
    isLandscape = true;
  } else {
    isLandscape = false;
  }

  return {
    width: isLandscape ? Math.max(baseW, baseH) : Math.min(baseW, baseH),
    height: isLandscape ? Math.min(baseW, baseH) : Math.max(baseW, baseH),
    pageOrientation: isLandscape ? 'l' : 'p',
  };
}

/**
 * Crop image on canvas for "Fill Page" to ensure it fits perfectly within bounds
 */
async function cropImageForFill(
  dataUrl: string,
  imgW: number,
  imgH: number,
  targetAspect: number,
  format: 'JPEG' | 'PNG'
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();

    // 10s fallback
    const timeoutId = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
      resolve(dataUrl);
    }, 10000);

    img.onload = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;

      try {
        const srcAspect = imgW / imgH;
        let sx = 0;
        let sy = 0;
        let sWidth = imgW;
        let sHeight = imgH;

        if (srcAspect > targetAspect) {
          // Image is wider than container: crop horizontal sides
          sWidth = imgH * targetAspect;
          sx = (imgW - sWidth) / 2;
        } else {
          // Image is taller than container: crop top/bottom
          sHeight = imgW / targetAspect;
          sy = (imgH - sHeight) / 2;
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sWidth));
        canvas.height = Math.max(1, Math.round(sHeight));
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          img.src = '';
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
        const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
        const croppedUrl = canvas.toDataURL(mime, 0.90);

        canvas.width = 0;
        canvas.height = 0;
        img.src = '';
        resolve(croppedUrl);
      } catch {
        img.src = '';
        resolve(dataUrl);
      }
    };

    img.onerror = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
      img.src = '';
      resolve(dataUrl);
    };

    img.src = dataUrl;
  });
}

/**
 * Calculate image placement inside the page based on Fit mode and Margins
 */
async function calculatePlacement(
  pageW: number,
  pageH: number,
  marginMm: number,
  imgPxW: number,
  imgPxH: number,
  fit: ImageFit,
  originalDataUrl: string,
  format: 'JPEG' | 'PNG'
): Promise<{ x: number; y: number; width: number; height: number; finalDataUrl: string }> {
  const availW = Math.max(1, pageW - marginMm * 2);
  const availH = Math.max(1, pageH - marginMm * 2);

  if (fit === 'fill') {
    const targetAspect = availW / availH;
    const croppedDataUrl = await cropImageForFill(originalDataUrl, imgPxW, imgPxH, targetAspect, format);
    return {
      x: marginMm,
      y: marginMm,
      width: availW,
      height: availH,
      finalDataUrl: croppedDataUrl,
    };
  }

  if (fit === 'original') {
    // Convert px to mm
    let targetW = imgPxW * PX_TO_MM;
    let targetH = imgPxH * PX_TO_MM;

    // If it exceeds printable area, scale proportionally so it fits inside
    if (targetW > availW || targetH > availH) {
      const scale = Math.min(availW / targetW, availH / targetH);
      targetW *= scale;
      targetH *= scale;
    }

    const x = marginMm + (availW - targetW) / 2;
    const y = marginMm + (availH - targetH) / 2;

    return {
      x,
      y,
      width: targetW,
      height: targetH,
      finalDataUrl: originalDataUrl,
    };
  }

  // Default: 'fit' (Fit to Page)
  const scale = Math.min(availW / imgPxW, availH / imgPxH);
  const renderW = imgPxW * scale;
  const renderH = imgPxH * scale;
  const x = marginMm + (availW - renderW) / 2;
  const y = marginMm + (availH - renderH) / 2;

  return {
    x,
    y,
    width: renderW,
    height: renderH,
    finalDataUrl: originalDataUrl,
  };
}

/**
 * Generate PDF from images according to user settings
 */
export async function generatePDF(
  images: ImageItem[],
  settings: PDFSettingsState,
  onProgress?: (progress: ConversionProgressState) => void
): Promise<ConversionResult> {
  if (!images || images.length === 0) {
    throw new Error('Please upload at least one image before converting.');
  }

  const total = images.length;
  const marginMm = MARGIN_SIZES_MM[settings.margin];

  // Helper for progress updates
  const updateProgress = (current: number, statusText: string) => {
    if (onProgress) {
      const percent = Math.round((current / total) * 100);
      onProgress({
        isConverting: true,
        current,
        total,
        percent,
        statusText,
      });
    }
  };

  updateProgress(0, `Preparing ${total} image${total > 1 ? 's' : ''}...`);

  // First image determines initial jsPDF document setup
  const firstPrep = await prepareImageForPDF(images[0], settings.quality);
  const firstPageDim = resolvePageDimensions(
    settings.pageSize,
    settings.orientation,
    firstPrep.width,
    firstPrep.height
  );

  const doc = new jsPDF({
    orientation: firstPageDim.pageOrientation,
    unit: 'mm',
    format: [firstPageDim.width, firstPageDim.height],
    compress: true,
  });

  for (let i = 0; i < total; i++) {
    const item = images[i];
    updateProgress(i, `Converting image ${i + 1} of ${total}: ${item.name}...`);

    // Prepare rotated, scaled data URL
    const prep = i === 0 ? firstPrep : await prepareImageForPDF(item, settings.quality);

    const pageDim = resolvePageDimensions(
      settings.pageSize,
      settings.orientation,
      prep.width,
      prep.height
    );

    // If not first page, add new page with exact dimension & orientation
    if (i > 0) {
      doc.addPage([pageDim.width, pageDim.height], pageDim.pageOrientation);
    }

    // Calculate image placement within margins and fit mode
    const placement = await calculatePlacement(
      pageDim.width,
      pageDim.height,
      marginMm,
      prep.width,
      prep.height,
      settings.imageFit,
      prep.dataUrl,
      prep.format
    );

    // Add image to PDF
    doc.addImage(
      placement.finalDataUrl,
      prep.format,
      placement.x,
      placement.y,
      placement.width,
      placement.height,
      undefined,
      'FAST'
    );

    // Give browser event loop a breath between large images
    await new Promise((resolve) => setTimeout(resolve, 15));
  }

  updateProgress(total, 'Finalizing PDF document...');

  // Normalize file name
  let rawName = (settings.fileName || 'images-to-pdf').trim();
  if (!rawName) rawName = 'images-to-pdf';
  if (!rawName.toLowerCase().endsWith('.pdf')) {
    rawName += '.pdf';
  }

  const pdfBlob = doc.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);

  if (onProgress) {
    onProgress({
      isConverting: false,
      current: total,
      total,
      percent: 100,
      statusText: 'PDF created successfully!',
    });
  }

  return {
    blob: pdfBlob,
    url: pdfUrl,
    fileName: rawName,
    fileSize: pdfBlob.size,
    pageCount: total,
  };
}
