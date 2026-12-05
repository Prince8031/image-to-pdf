import React, { useState, useEffect } from 'react';
import {
  FileText,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  createSamplePDFFile,
  inspectPDFFile,
  rotatePDF,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface RotatePDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const RotatePDFTool: React.FC<RotatePDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [outputName, setOutputName] = useState('');
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [result, setResult] = useState<ToolOutputFile | null>(null);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const file = Array.from(incoming)[0];
    if (!file) return;

    try {
      const inspected = await inspectPDFFile(file);
      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }
      setPdfItem(inspected);
      setRotations({});
      setOutputName(`${stripPdfExtension(inspected.name)}-rotated`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      setLoadingThumbs(true);
      try {
        const { thumbnails: thumbs } = await renderPDFThumbnails(file, {
          maxPages: 30,
          targetWidth: 220,
        });
        setThumbnails(thumbs);
      } catch {
        setThumbnails([]);
      } finally {
        setLoadingThumbs(false);
      }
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

  const rotatePage = (pageNum: number, delta: number) => {
    setRotations((prev) => {
      const next = (((prev[pageNum] || 0) + delta) % 360 + 360) % 360;
      return { ...prev, [pageNum]: next };
    });
  };

  const rotateAllPages = (delta: number) => {
    if (!pdfItem) return;
    setRotations((prev) => {
      const updated: Record<number, number> = { ...prev };
      for (let p = 1; p <= pdfItem.pageCount; p++) {
        updated[p] = (((updated[p] || 0) + delta) % 360 + 360) % 360;
      }
      return updated;
    });
  };

  const resetRotations = () => {
    setRotations({});
  };

  const handleSave = async () => {
    if (!pdfItem) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 15, status: 'Applying page rotations...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await rotatePDF(pdfItem.file, rotations, outputName, (percent, status) =>
        setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', 'Rotated PDF saved and downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to rotate PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setPdfItem(null);
    setThumbnails([]);
    setRotations({});
    setOutputName('');
  };

  const rotatedCount = (Object.values(rotations) as number[]).filter(
    (deg) => deg % 360 !== 0
  ).length;

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="rotate-pdf-file-input"
          title="Drop your PDF to rotate pages"
          subtitle="Rotate individual pages or the whole document losslessly in your browser"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* Header & Bulk Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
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
                  {formatBytes(pdfItem.size)} • {rotatedCount} modified
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="rotate-all-left"
                onClick={() => rotateAllPages(-90)}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>All Left (-90°)</span>
              </button>
              <button
                type="button"
                id="rotate-all-right"
                onClick={() => rotateAllPages(90)}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>All Right (+90°)</span>
              </button>
              <button
                type="button"
                onClick={() => rotateAllPages(180)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Flip 180°
              </button>
              {rotatedCount > 0 && (
                <button
                  type="button"
                  onClick={resetRotations}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Reset All
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Change File</span>
              </button>
            </div>
          </div>

          {/* Page Thumbnails Grid */}
          {loadingThumbs ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">Rendering page previews...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: Math.min(pdfItem.pageCount, 30) }, (_, idx) => {
                const pageNum = idx + 1;
                const deg = rotations[pageNum] || 0;
                const thumb = thumbnails.find((t) => t.pageNumber === pageNum);

                return (
                  <div
                    key={pageNum}
                    className={`rounded-2xl border p-3 flex flex-col justify-between transition-all ${
                      deg !== 0
                        ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Page {pageNum}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                          deg !== 0
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {deg}°
                      </span>
                    </div>

                    <div className="aspect-[3/4] rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-700/60 overflow-hidden flex items-center justify-center p-2 mb-3">
                      {thumb ? (
                        <img
                          src={thumb.dataUrl}
                          alt={`Page ${pageNum}`}
                          className="max-w-full max-h-full object-contain transition-transform duration-200"
                          style={{ transform: `rotate(${deg}deg)` }}
                        />
                      ) : (
                        <FileText className="w-8 h-8 text-slate-300" />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => rotatePage(pageNum, -90)}
                        className="py-1.5 px-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-600 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        aria-label={`Rotate page ${pageNum} left`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>-90°</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => rotatePage(pageNum, 90)}
                        className="py-1.5 px-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-600 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        aria-label={`Rotate page ${pageNum} right`}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>+90°</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {pdfItem.pageCount > 30 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing previews for the first 30 pages. Bulk rotation buttons apply to all {pdfItem.pageCount} pages.
            </p>
          )}

          {/* Output Name + Save */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="rotate-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="rotate-output-name"
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-l-xl px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
                <span className="bg-slate-200 dark:bg-slate-700 border border-l-0 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-3 py-2.5 text-sm font-mono rounded-r-xl">
                  .pdf
                </span>
              </div>
            </div>

            <button
              type="button"
              id="rotate-pdf-action-button"
              onClick={handleSave}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <RotateCw className="w-5 h-5" />
              <span>{isProcessing ? 'Saving PDF...' : 'Save Rotated PDF'}</span>
            </button>
          </div>
        </div>
      )}

      <ToolProgressBar
        isProcessing={isProcessing}
        percent={progress.percent}
        status={progress.status}
      />

      {result && (
        <ToolResultCard
          output={result}
          headline="PDF Rotated Successfully!"
          subtitle="All page rotations have been applied losslessly."
          onReset={handleReset}
          resetLabel="Rotate Another PDF"
        />
      )}
    </div>
  );
};
