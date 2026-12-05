import React, { useState, useEffect } from 'react';
import { Download, FileText, Layers, Scissors, Trash2 } from 'lucide-react';
import { PDFFileItem, SplitMode, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  createSamplePDFFile,
  inspectPDFFile,
  splitPDF,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface SplitPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const SplitPDFTool: React.FC<SplitPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [mode, setMode] = useState<SplitMode>('range');
  const [rangeExpression, setRangeExpression] = useState('1-2');
  const [pagesPerFile, setPagesPerFile] = useState(1);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [result, setResult] = useState<{
    primaryDownload: ToolOutputFile;
    individualFiles: ToolOutputFile[];
  } | null>(null);

  const cleanupResult = (
    res: { primaryDownload: ToolOutputFile; individualFiles: ToolOutputFile[] } | null
  ) => {
    if (!res) return;
    URL.revokeObjectURL(res.primaryDownload.url);
    res.individualFiles.forEach((f) => {
      if (f.url !== res.primaryDownload.url) URL.revokeObjectURL(f.url);
    });
  };

  useEffect(() => {
    return () => cleanupResult(result);
  }, [result]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const file = Array.from(incoming)[0];
    if (!file) return;

    try {
      const inspected = await inspectPDFFile(file);
      cleanupResult(result);
      setResult(null);
      setPdfItem(inspected);
      setRangeExpression(inspected.pageCount > 1 ? `1-${Math.min(2, inspected.pageCount)}` : '1');
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      // Render up to 16 thumbnails in background for easy visual page reference
      renderPDFThumbnails(file, { maxPages: 16, targetWidth: 180 })
        .then(({ thumbnails: thumbs }) => setThumbnails(thumbs))
        .catch(() => setThumbnails([]));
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

  const togglePageInRange = (pageNum: number) => {
    setMode('range');
    const currentNums = new Set<number>();
    const parts = rangeExpression.split(',').map((s) => s.trim()).filter(Boolean);
    parts.forEach((p) => {
      if (p.includes('-')) {
        const [a, b] = p.split('-').map(Number);
        if (Number.isInteger(a) && Number.isInteger(b)) {
          for (let i = Math.min(a, b); i <= Math.max(a, b); i++) currentNums.add(i);
        }
      } else {
        const n = Number(p);
        if (Number.isInteger(n)) currentNums.add(n);
      }
    });

    if (currentNums.has(pageNum)) {
      currentNums.delete(pageNum);
    } else {
      currentNums.add(pageNum);
    }

    const sorted = Array.from(currentNums).sort((a, b) => a - b);
    setRangeExpression(sorted.join(', '));
  };

  const handleSplit = async () => {
    if (!pdfItem) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 10, status: 'Preparing split...' });
      cleanupResult(result);
      setResult(null);

      const res = await splitPDF(
        pdfItem.file,
        {
          mode,
          rangeExpression,
          pagesPerFile,
          outputBaseName: stripPdfExtension(pdfItem.name),
        },
        (percent, status) => setProgress({ percent, status })
      );

      setResult(res);
      triggerDownload(res.primaryDownload.url, res.primaryDownload.fileName);
      onToast(
        'success',
        res.individualFiles.length === 1
          ? 'Extracted PDF ready!'
          : `Split into ${res.individualFiles.length} PDF files!`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to split PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    cleanupResult(result);
    setResult(null);
    setPdfItem(null);
    setThumbnails([]);
  };

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="split-pdf-file-input"
          title="Drop your PDF to split"
          subtitle="Extract specific page ranges or split every page into separate PDFs"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* File Bar */}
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

          {/* Split Mode Tabs */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <Layers className="w-4 h-4 text-indigo-500" />
              Split Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl">
              {(
                [
                  { id: 'range', label: 'Extract Page Range' },
                  { id: 'fixed', label: 'Split Every N Pages' },
                  { id: 'all', label: 'Split All Pages' },
                ] as { id: SplitMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    mode === item.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode-Specific Controls */}
          {mode === 'range' && (
            <div className="space-y-3">
              <label
                htmlFor="split-range-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Pages to Extract (1 to {pdfItem.pageCount})
              </label>
              <input
                id="split-range-input"
                type="text"
                value={rangeExpression}
                onChange={(e) => setRangeExpression(e.target.value)}
                placeholder={`e.g. 1-${Math.min(2, pdfItem.pageCount)}, ${pdfItem.pageCount}`}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use commas and hyphens (for example <span className="font-mono">1-3, 5</span>) or click page previews below to toggle them.
              </p>
            </div>
          )}

          {mode === 'fixed' && (
            <div className="space-y-2 max-w-xs">
              <label
                htmlFor="split-fixed-count"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Pages Per Split File
              </label>
              <input
                id="split-fixed-count"
                type="number"
                min={1}
                max={pdfItem.pageCount}
                value={pagesPerFile}
                onChange={(e) =>
                  setPagesPerFile(
                    Math.max(1, Math.min(pdfItem.pageCount, Number(e.target.value) || 1))
                  )
                }
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Creates {Math.ceil(pdfItem.pageCount / Math.max(1, pagesPerFile))} separate PDF file(s).
              </p>
            </div>
          )}

          {mode === 'all' && (
            <p className="text-sm text-slate-600 dark:text-slate-300 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl p-4">
              Every page ({pdfItem.pageCount} total) will be saved as an individual PDF file, packaged in a single ZIP download with individual download links below.
            </p>
          )}

          {/* Optional Page Thumbnails Reference */}
          {thumbnails.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Page Preview {pdfItem.pageCount > thumbnails.length ? `(First ${thumbnails.length} of ${pdfItem.pageCount})` : ''}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {thumbnails.map((thumb) => (
                  <button
                    key={thumb.pageNumber}
                    type="button"
                    onClick={() => togglePageInRange(thumb.pageNumber)}
                    className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1.5 hover:border-indigo-500 transition-all cursor-pointer text-left"
                    title={`Click to toggle Page ${thumb.pageNumber}`}
                  >
                    <img
                      src={thumb.dataUrl}
                      alt={`Page ${thumb.pageNumber}`}
                      className="w-full aspect-[3/4] object-contain bg-white rounded-lg"
                    />
                    <span className="block text-center text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-1">
                      Page {thumb.pageNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Split Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              id="split-pdf-action-button"
              onClick={handleSplit}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Scissors className="w-5 h-5" />
              <span>{isProcessing ? 'Splitting PDF...' : 'Split PDF'}</span>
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
        <div className="space-y-4">
          <ToolResultCard
            output={result.primaryDownload}
            headline="PDF Split Successfully!"
            subtitle={
              result.individualFiles.length === 1
                ? 'Your extracted PDF document is ready.'
                : `Created ${result.individualFiles.length} PDF files bundled in a ZIP archive.`
            }
            onReset={handleReset}
            resetLabel="Split Another PDF"
          />

          {result.individualFiles.length > 1 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                Individual Split PDFs ({result.individualFiles.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {result.individualFiles.map((file) => (
                  <div
                    key={file.fileName}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        {file.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} •{' '}
                        {formatBytes(file.fileSize)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerDownload(file.url, file.fileName)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
