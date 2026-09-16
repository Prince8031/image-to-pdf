import { ImageItem, ImageRotation, PDFQuality } from '../types';

export const SUPPORTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function isSupportedImage(file: File): boolean {
  if (!file) return false;
  const type = file.type.toLowerCase();
  if (SUPPORTED_MIME_TYPES.includes(type)) return true;
  // Also check extension fallback in case OS didn't set mime type
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp';
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Load image file and return ImageItem metadata + preview URL
 */
export async function processUploadedFile(file: File): Promise<ImageItem> {
  return new Promise((resolve, reject) => {
    if (!isSupportedImage(file)) {
      return reject(new Error(`Unsupported format: "${file.name}". Only JPG, PNG, and WEBP are supported.`));
    }

    const previewUrl = URL.createObjectURL(file);
    const img = new Image();

    // 15-second timeout to prevent getting stuck if image decoding stalls
    const timeoutId = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(previewUrl);
      reject(new Error(`Loading timed out for "${file.name}". Please check the file.`));
    }, 15000);

    img.onload = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
      resolve({
        id: 'img_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now(),
        file,
        name: file.name,
        size: file.size,
        type: file.type || 'image/jpeg',
        previewUrl,
        width: img.naturalWidth || img.width || 800,
        height: img.naturalHeight || img.height || 600,
        rotation: 0,
      });
    };

    img.onerror = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(previewUrl);
      reject(new Error(`Failed to load "${file.name}". The image file may be corrupt or unreadable.`));
    };

    img.src = previewUrl;
  });
}

/**
 * Get quality configuration for downscaling and compression
 */
function getQualityConfig(quality: PDFQuality): { maxDimension: number; compressionQuality: number } {
  switch (quality) {
    case 'low':
      return { maxDimension: 1280, compressionQuality: 0.55 };
    case 'medium':
      return { maxDimension: 2200, compressionQuality: 0.78 };
    case 'high':
    default:
      return { maxDimension: 3400, compressionQuality: 0.90 };
  }
}

/**
 * Prepare an image for jsPDF insertion:
 * - Rotates according to item.rotation
 * - Scales down if exceeding maxDimension for memory safety and smaller PDF size
 * - Returns a processed dataURL and effective dimensions (width, height in px)
 */
export async function prepareImageForPDF(
  item: ImageItem,
  quality: PDFQuality
): Promise<{ dataUrl: string; width: number; height: number; format: 'JPEG' | 'PNG' }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    // 20-second timeout guard to ensure no conversion hangs indefinitely
    const timeoutId = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
      reject(new Error(`Processing timed out for "${item.name}".`));
    }, 20000);

    img.onload = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;

      try {
        const { maxDimension, compressionQuality } = getQualityConfig(quality);
        const rotation = item.rotation;

        // Determine effective natural dimensions after rotation
        const isSwapped = rotation === 90 || rotation === 270;
        const naturalEffectiveW = isSwapped ? img.naturalHeight : img.naturalWidth;
        const naturalEffectiveH = isSwapped ? img.naturalWidth : img.naturalHeight;

        // Calculate scaling factor to avoid browser memory crash on large images
        let scale = 1;
        const maxCurrent = Math.max(naturalEffectiveW, naturalEffectiveH);
        if (maxCurrent > maxDimension) {
          scale = maxDimension / maxCurrent;
        }

        const targetW = Math.max(1, Math.round(naturalEffectiveW * scale));
        const targetH = Math.max(1, Math.round(naturalEffectiveH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d', { willReadFrequently: false });

        if (!ctx) {
          throw new Error('Canvas context initialization failed.');
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Move to center of canvas to rotate around center
        ctx.translate(targetW / 2, targetH / 2);
        ctx.rotate((rotation * Math.PI) / 180);

        // Draw image centered
        const drawW = isSwapped ? targetH : targetW;
        const drawH = isSwapped ? targetW : targetH;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

        // If original file was PNG, keep PNG; otherwise JPEG
        const isPng = item.type === 'image/png';
        const exportFormat: 'JPEG' | 'PNG' = isPng ? 'PNG' : 'JPEG';
        const mime = isPng ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, isPng ? undefined : compressionQuality);

        // Explicit cleanup to release GPU and CPU memory
        canvas.width = 0;
        canvas.height = 0;
        img.src = '';

        resolve({
          dataUrl,
          width: targetW,
          height: targetH,
          format: exportFormat,
        });
      } catch (err) {
        img.src = '';
        reject(err instanceof Error ? err : new Error(`Failed to process canvas for ${item.name}`));
      }
    };

    img.onerror = () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
      img.src = '';
      reject(new Error(`Could not load image "${item.name}" for PDF processing.`));
    };

    img.src = item.previewUrl;
  });
}
