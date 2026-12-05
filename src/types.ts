export type ImageRotation = 0 | 90 | 180 | 270;

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  previewUrl: string;
  width: number;
  height: number;
  rotation: ImageRotation;
}

export type PDFPageSize = 'a4' | 'a3' | 'a5' | 'letter' | 'legal' | 'original';
export type PDFOrientation = 'auto' | 'portrait' | 'landscape';
export type ImageFit = 'fit' | 'fill' | 'original';
export type PDFMargin = 'none' | 'small' | 'medium' | 'large';
export type PDFQuality = 'low' | 'medium' | 'high';

export interface PDFSettingsState {
  pageSize: PDFPageSize;
  orientation: PDFOrientation;
  imageFit: ImageFit;
  margin: PDFMargin;
  quality: PDFQuality;
  fileName: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export interface ConversionProgressState {
  isConverting: boolean;
  current: number;
  total: number;
  percent: number;
  statusText: string;
}

export interface ConversionResult {
  blob: Blob;
  url: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
}

export type PDFToolId =
  | 'merge-pdf'
  | 'compress-pdf'
  | 'split-pdf'
  | 'pdf-to-image'
  | 'rotate-pdf'
  | 'watermark-pdf'
  | 'protect-pdf'
  | 'add-page-numbers'
  | 'delete-pdf-pages'
  | 'organize-pdf'
  | 'sign-pdf'
  | 'ocr-pdf';

export interface PDFFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  pageCount: number;
}

export interface ToolOutputFile {
  blob: Blob;
  url: string;
  fileName: string;
  fileSize: number;
  pageCount?: number;
  mimeType: string;
}

export interface RenderedPageImage {
  pageNumber: number;
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  size: number;
}

export type CompressionLevel = 'lossless' | 'balanced' | 'maximum';
export type WatermarkPosition = 'diagonal' | 'center' | 'top' | 'bottom' | 'tiled';
export type SplitMode = 'range' | 'fixed' | 'all';
export type ExportImageFormat = 'jpeg' | 'png';

export type PageNumberVerticalPos = 'top' | 'bottom';
export type PageNumberHorizontalPos = 'left' | 'center' | 'right';
export type PageNumberFormat = 'number' | 'page-n' | 'n-of-total' | 'page-n-of-total';

export type OCRLanguage = 'eng' | 'hin' | 'eng+hin';

export interface OCRPageResult {
  pageNumber: number;
  text: string;
  confidence: number;
}

