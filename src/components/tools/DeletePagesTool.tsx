import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  FileText,
  Loader2,
  RotateCcw,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  createSamplePDFFile,
  deletePDFPages,
  inspectPDFFile,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface DeletePagesToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const DeletePagesTool: React.FC<DeletePagesToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [thumbProgress, setThumbProgress] = useState({ current: 0, total: 0 });
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [history, setHistory] = useState<number[][]>([]);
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

  const updateSelection = (nextSelection: number[]) => {
    setHistory((prev) => [...prev.slice(-19), selectedPages]);
    setSelectedPages(nextSelection);
  };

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
      setSelectedPages([]);
      setHistory([]);
      setOutputName(`${stripPdfExtension(inspected.name)}-edited`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      setLoadingThumbs(true);
      setThumbProgress({ current: 0, total: Math.min(inspected.pageCount, 50) });
      try {
        const { thumbnails: thumbs } = await renderPDFThumbnails(file, {
          maxPages: 50,
          targetWidth: 220,
          onProgress: (current, total) => setThumbProgress({ current, total }),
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

  const togglePage = (pageNum: number) => {
    if (selectedPages.includes(pageNum)) {
      updateSelection(selectedPages.filter((p) => p !== pageNum));
    } else {
      updateSelection([...selectedPages, pageNum].sort((a, b) => a - b));
    }
  };

  const handleSelectAll = () => {
    if (!pdfItem) return;
    const all = Array.from({ length: pdfItem.pageCount }, (_, i) => i + 1);
    updateSelection(all);
  };

  const handleClearSelection = () => {
    if (selectedPages.length === 0) return;
    updateSelection([]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setSelectedPages(previous);
  };

  const handleDeletePages = async () => {
    if (!pdfItem) return;

    if (selectedPages.length === 0) {
      onToast('warning', 'Select at least one page to delete.');
      return;
    }

    if (selectedPages.length >= pdfItem.pageCount) {
      onToast('error', 'Cannot delete all pages. Keep at least 1 page in your PDF.');
      return;
    }

    try {
      setIsProcessing(true);
      setProgress({ percent: 15, status: 'Removing selected pages...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await deletePDFPages(
        pdfItem.file,
        selectedPages,
        outputName,
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast(
        'success',
        `Deleted ${selectedPages.length} ${
          selectedPages.length === 1 ? 'page' : 'pages'
        }! Updated PDF downloaded.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetAll = () => {
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setPdfItem(null);
    setThumbnails([]);
    setSelectedPages([]);
    setHistory([]);
    setOutputName('');
  };

  const remainingCount = pdfItem ? pdfItem.pageCount - selectedPages.length : 0;

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="delete-pages-pdf-file-input"
          title="Drop your PDF to delete pages"
          subtitle="Select unwanted pages visually and download a clean updated PDF"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* Header + Bulk Selection Controls */}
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
                  {pdfItem.pageCount} total •{' '}
                  <span className="text-rose-600 dark:text-rose-400 font-bold">
                    {selectedPages.length} marked to delete
                  </span>{' '}
                  • {remainingCount} remaining
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="delete-select-all"
                onClick={handleSelectAll}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-indigo-500" />
                <span>Select All</span>
              </button>
              <button
                type="button"
                id="delete-undo-button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                id="delete-reset-selection"
                onClick={handleClearSelection}
                disabled={selectedPages.length === 0}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Change File</span>
              </button>
            </div>
          </div>

          {selectedPages.length >= pdfItem.pageCount && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
              All pages are currently selected. Uncheck at least one page so the output PDF is not empty.
            </div>
          )}

          {/* Thumbnails Grid */}
          {loadingThumbs ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">
                Rendering page thumbnails ({thumbProgress.current} of {thumbProgress.total})...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {Array.from({ length: pdfItem.pageCount }, (_, idx) => {
                const pageNum = idx + 1;
                const isSelected = selectedPages.includes(pageNum);
                const thumb = thumbnails.find((t) => t.pageNumber === pageNum);

                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => togglePage(pageNum)}
                    aria-pressed={isSelected}
                    className={`group relative text-left rounded-2xl border-2 p-2.5 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-400'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Page {pageNum}
                      </span>
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 group-hover:text-indigo-500" />
                      )}
                    </div>

                    <div className="relative aspect-[3/4] rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-700/60 overflow-hidden flex items-center justify-center p-1.5">
                      {thumb ? (
                        <img
                          src={thumb.dataUrl}
                          alt={`Page ${pageNum}`}
                          className={`max-w-full max-h-full object-contain transition-opacity ${
                            isSelected ? 'opacity-35 grayscale' : 'opacity-100'
                          }`}
                        />
                      ) : (
                        <div className="text-xs font-mono text-slate-400">Page {pageNum}</div>
                      )}

                      {isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-md flex items-center gap-1">
                            <Trash2 className="w-3 h-3" /> Delete
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Output Name + Delete Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="delete-pages-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="delete-pages-output-name"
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
              id="delete-pages-action-button"
              onClick={handleDeletePages}
              disabled={
                isProcessing ||
                selectedPages.length === 0 ||
                selectedPages.length >= pdfItem.pageCount
              }
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Trash2 className="w-5 h-5" />
              <span>
                {isProcessing
                  ? 'Deleting Pages...'
                  : `Delete ${selectedPages.length} Selected ${
                      selectedPages.length === 1 ? 'Page' : 'Pages'
                    }`}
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

      {result && (
        <ToolResultCard
          output={result}
          headline="Pages Deleted Successfully!"
          subtitle={`Your updated PDF now has ${result.pageCount} ${
            result.pageCount === 1 ? 'page' : 'pages'
          }.`}
          onReset={handleResetAll}
          resetLabel="Edit Another PDF"
        />
      )}
    </div>
  );
};
