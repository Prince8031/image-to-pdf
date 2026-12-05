import {
  Combine,
  Minimize2,
  Scissors,
  ImageDown,
  RotateCw,
  Stamp,
  Lock,
  Hash,
  FileX2,
  LayoutGrid,
  PenTool,
  ScanText,
  type LucideIcon,
} from 'lucide-react';
import { PDFToolId } from '../../types';

export interface PDFToolMeta {
  id: PDFToolId;
  title: string;
  shortTitle: string;
  description: string;
  actionLabel: string;
  icon: LucideIcon;
  gradient: string;
}

export const PDF_TOOLS: PDFToolMeta[] = [
  {
    id: 'merge-pdf',
    title: 'Merge PDF',
    shortTitle: 'Merge',
    description:
      'Combine multiple PDF files into one organized document. Drag or reorder files in your preferred sequence.',
    actionLabel: 'Merge PDFs',
    icon: Combine,
    gradient: 'from-indigo-600 to-violet-600',
  },
  {
    id: 'compress-pdf',
    title: 'Compress PDF',
    shortTitle: 'Compress',
    description:
      'Reduce PDF file size right in your browser with lossless, balanced, or maximum compression options.',
    actionLabel: 'Compress PDF',
    icon: Minimize2,
    gradient: 'from-violet-600 to-purple-600',
  },
  {
    id: 'split-pdf',
    title: 'Split PDF',
    shortTitle: 'Split',
    description:
      'Extract specific page ranges, split every N pages, or separate every page into its own PDF file.',
    actionLabel: 'Split PDF',
    icon: Scissors,
    gradient: 'from-blue-600 to-indigo-600',
  },
  {
    id: 'pdf-to-image',
    title: 'PDF to JPG/PNG',
    shortTitle: 'PDF to Image',
    description:
      'Convert PDF pages into crisp high-resolution JPG or PNG images. Download individually or as a ZIP archive.',
    actionLabel: 'Convert to Images',
    icon: ImageDown,
    gradient: 'from-indigo-500 to-purple-600',
  },
  {
    id: 'rotate-pdf',
    title: 'Rotate PDF',
    shortTitle: 'Rotate',
    description:
      'Preview page thumbnails and rotate individual pages or the entire document by 90°, 180°, or 270°.',
    actionLabel: 'Rotate PDF',
    icon: RotateCw,
    gradient: 'from-purple-600 to-indigo-600',
  },
  {
    id: 'watermark-pdf',
    title: 'Add Watermark',
    shortTitle: 'Watermark',
    description:
      'Stamp customizable text watermarks with live preview, custom opacity, color, font size, and layout.',
    actionLabel: 'Add Watermark',
    icon: Stamp,
    gradient: 'from-indigo-600 to-fuchsia-600',
  },
  {
    id: 'protect-pdf',
    title: 'Protect PDF',
    shortTitle: 'Protect',
    description:
      'Encrypt your PDF locally with AES-256 password protection and granular print, copy, and edit permissions.',
    actionLabel: 'Protect PDF',
    icon: Lock,
    gradient: 'from-violet-600 to-indigo-700',
  },
  {
    id: 'add-page-numbers',
    title: 'Add Page Numbers',
    shortTitle: 'Page Numbers',
    description:
      'Insert page numbers with top/bottom & left/center/right alignment, starting number, margin, and live preview.',
    actionLabel: 'Add Page Numbers',
    icon: Hash,
    gradient: 'from-indigo-600 to-blue-600',
  },
  {
    id: 'delete-pdf-pages',
    title: 'Delete PDF Pages',
    shortTitle: 'Delete Pages',
    description:
      'Preview page thumbnails, select unwanted pages with select-all & undo controls, and download the cleaned PDF.',
    actionLabel: 'Delete Pages',
    icon: FileX2,
    gradient: 'from-purple-600 to-fuchsia-600',
  },
  {
    id: 'organize-pdf',
    title: 'Organize PDF',
    shortTitle: 'Organize',
    description:
      'Drag and drop thumbnails to reorder pages, duplicate important pages, or rearrange your PDF effortlessly.',
    actionLabel: 'Organize PDF',
    icon: LayoutGrid,
    gradient: 'from-indigo-500 to-violet-600',
  },
  {
    id: 'sign-pdf',
    title: 'Sign PDF',
    shortTitle: 'Sign',
    description:
      'Draw, type, or upload a signature, resize and drag it onto your page preview, and sign selected pages.',
    actionLabel: 'Sign PDF',
    icon: PenTool,
    gradient: 'from-violet-600 to-purple-700',
  },
  {
    id: 'ocr-pdf',
    title: 'OCR PDF',
    shortTitle: 'OCR',
    description:
      'Extract searchable text from scanned PDF pages locally using OCR with English and Hindi support.',
    actionLabel: 'Run OCR',
    icon: ScanText,
    gradient: 'from-blue-600 to-violet-600',
  },
];

export function getPDFToolMeta(id: PDFToolId): PDFToolMeta {
  return PDF_TOOLS.find((t) => t.id === id) || PDF_TOOLS[0];
}
