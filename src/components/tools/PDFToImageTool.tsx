import React, { useState, useEffect } from 'react';
import {
  Archive,
  Download,
  FileImage,
  FileText,
  ImageDown,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ExportImageFormat,
  PDFFileItem,
  RenderedPageImage,
  ToastMessage,
  ToolOutputFile,
} from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import {
  bundleImagesToZip,
  convertPDFToImages,
  createSamplePDFFile,
  inspectPDFFile,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar } from './ToolShell';

interface PDFToImageToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const PDFToImageTool: React.FC<PDFToImageToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [format, setFormat] = useState<ExportImageFormat>('jpeg');
  const [scale, setScale] = useState<number>(1.5);
  const [quality, setQuality] = useState<number>(0.9);
  const [pageSelection, setPageSelection] = useState<'all' | 'range'>('all');
  const [rangeExpression, setRangeExpression] = useState('1-2');
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [exportedImages, setExportedImages] = useState<RenderedPageImage[]>([]);
  const [zipArchive, setZipArchive] = useState<ToolOutputFile | null>(null);

  const cleanupOutputs = (imgs: RenderedPageImage[], zip: ToolOutputFile | null) => {
    imgs.forEach((img) => URL.revokeObjectURL(img.url));
    if (zip) URL.revokeObjectURL(zip.url);
  };

  useEffect(() => {
    return () => cleanupOutputs(exportedImages, zipArchive);
  }, [exportedImages, zipArchive]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const file = Array.from(incoming)[0];
    if (!file) return;

    try {
      const inspected = await inspectPDFFile(file);
      cleanupOutputs(exportedImages, zipArchive);
      setExportedImages([]);
      setZipArchive(null);
      setPdfItem(inspected);
      setRangeExpression(inspected.pageCount > 1 ? `1-${Math.min(2, inspected.pageCount)}` : '1');
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to load PDF.');
    }
  };

  const handleLoadSample = async () => {
    try {
      setIsLoadingSample(true);
      const sample = await createSamplePDFFile('primary');
      await handleFilesSelected([sample]);
    } catch {
      onToast('error', 'Failed to generate sample PDF.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleConvert = async () => {
    if (!pdfItem) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 5, status: 'Rendering PDF pages...' });
      cleanupOutputs(exportedImages, zipArchive);
      setExportedImages([]);
      setZipArchive(null);

      const images = await convertPDFToImages(
        pdfItem.file,
        {
          format,
          scale,
          quality,
          pageSelection,
          rangeExpression,
          totalPages: pdfItem.pageCount,
        },
        (percent, status) => setProgress({ percent, status })
      );

      setExportedImages(images);

      if (images.length === 1) {
        triggerDownload(images[0].url, images[0].fileName);
      } else if (images.length > 1) {
        const zip = await bundleImagesToZip(images, pdfItem.name);
        setZipArchive(zip);
      }

      onToast(
        'success',
        `Exported ${images.length} ${format === 'png' ? 'PNG' : 'JPG'} ${
          images.length === 1 ? 'image' : 'images'
        }!`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to convert PDF to images.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    cleanupOutputs(exportedImages, zipArchive);
    setExportedImages([]);
    setZipArchive(null);
    setPdfItem(null);
  };

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="pdf-to-image-file-input"
          title="Drop your PDF to export as JPG or PNG"
          subtitle="High-resolution page rendering processed 100% locally in your browser"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* File Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {pdfItem.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {pdfItem.pageCount} {pdfItem.pageCount === 1 ? 'page' : 'pages'} •{' '}
                  {formatBytes(pdfItem.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Change File</span>
            </button>
          </div>

          {/* Export Settings Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Image Format */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                <FileImage className="w-3.5 h-3.5 text-indigo-500" />
                Output Format
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                {(['jpeg', 'png'] as ExportImageFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-2 px-3 text-xs font-bold rounded-lg uppercase transition-all cursor-pointer ${
                      format === fmt
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution Scale */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Resolution (DPI)
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                {[
                  { value: 1, label: '1x' },
                  { value: 1.5, label: '1.5x HD' },
                  { value: 2, label: '2x Ultra' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setScale(opt.value)}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      scale === opt.value
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pages Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Pages to Export
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPageSelection('all')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    pageSelection === 'all'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  All ({pdfItem.pageCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPageSelection('range')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    pageSelection === 'range'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Custom Range
                </button>
              </div>
            </div>
          </div>

          {/* Conditional Range / Quality Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {format === 'jpeg' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <span>JPG Quality</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">
                    {Math.round(quality * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            )}

            {pageSelection === 'range' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="pdf-to-img-range"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  Page Range (1–{pdfItem.pageCount})
                </label>
                <input
                  id="pdf-to-img-range"
                  type="text"
                  value={rangeExpression}
                  onChange={(e) => setRangeExpression(e.target.value)}
                  placeholder="1-2, 4"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              id="pdf-to-image-action-button"
              onClick={handleConvert}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <ImageDown className="w-5 h-5" />
              <span>
                {isProcessing
                  ? 'Exporting Images...'
                  : `Convert to ${format === 'png' ? 'PNG' : 'JPG'}`}
              </span>
            </button>
          </div>
        </div>
      )}

      <ToolProgressBar
        isProcessing={isProcessing}
        percent={progress.percent}
        status={progress.status}
      />

      {/* Exported Image Gallery */}
      {exportedImages.length > 0 && (
        <div
          id="pdf-to-image-results"
          className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-200 dark:border-emerald-800/80 p-5 sm:p-7 shadow-lg space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Exported {exportedImages.length}{' '}
                {exportedImages.length === 1 ? 'Image' : 'Images'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download individual pages or grab everything at once as a ZIP archive.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {zipArchive && (
                <button
                  type="button"
                  id="download-all-images-zip"
                  onClick={() => triggerDownload(zipArchive.url, zipArchive.fileName)}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-sm shadow-md shadow-indigo-500/25 transition-all cursor-pointer inline-flex items-center gap-2"
                >
                  <Archive className="w-4 h-4" />
                  <span>Download All ZIP ({formatBytes(zipArchive.fileSize)})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm border border-slate-200 dark:border-slate-700 cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Convert Another</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {exportedImages.map((img) => (
              <div
                key={img.pageNumber}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 overflow-hidden flex flex-col"
              >
                <div className="p-3 bg-slate-100/80 dark:bg-slate-950/60 flex items-center justify-center">
                  <img
                    src={img.url}
                    alt={`Page ${img.pageNumber}`}
                    className="max-h-56 w-auto object-contain rounded-lg shadow-xs bg-white"
                  />
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                      Page {img.pageNumber}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {img.width}×{img.height} • {formatBytes(img.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerDownload(img.url, img.fileName)}
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
