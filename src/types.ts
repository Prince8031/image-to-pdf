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
