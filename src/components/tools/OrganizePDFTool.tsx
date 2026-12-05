import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Copy,
  FileText,
  GripVertical,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  createSamplePDFFile,
  inspectPDFFile,
  organizePDFPages,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface OrganizePDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

interface OrganizedPageSlot {
  slotId: string;
  sourcePage: number;
}

export const OrganizePDFTool: React.FC<OrganizePDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<number, PageThumbnail>>({});
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [thumbProgress, setThumbProgress] = useState({ current: 0, total: 0 });
  const [slots, setSlots] = useState<OrganizedPageSlot[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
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

  const buildInitialSlots = (pageCount: number): OrganizedPageSlot[] =>
    Array.from({ length: pageCount }, (_, idx) => ({
      slotId: `slot_${idx + 1}_${Math.random().toString(36).slice(2, 7)}`,
      sourcePage: idx + 1,
    }));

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
      setSlots(buildInitialSlots(inspected.pageCount));
      setOutputName(`${stripPdfExtension(inspected.name)}-organized`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      setLoadingThumbs(true);
      setThumbProgress({ current: 0, total: Math.min(inspected.pageCount, 50) });
      try {
        const { thumbnails: thumbs } = await renderPDFThumbnails(file, {
          maxPages: 50,
          targetWidth: 220,
          onProgress: (current, total) => setThumbProgress({ current, total }),
        });
        const map: Record<number, PageThumbnail> = {};
        thumbs.forEach((t) => {
          map[t.pageNumber] = t;
        });
        setThumbnails(map);
      } catch {
        setThumbnails({});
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

  const moveSlot = (from: number, to: number) => {
    if (to < 0 || to >= slots.length || from === to) return;
    setSlots((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const duplicateSlot = (index: number) => {
    setSlots((prev) => {
      const target = prev[index];
      const copy: OrganizedPageSlot = {
        slotId: `dup_${target.sourcePage}_${Math.random().toString(36).slice(2, 8)}`,
        sourcePage: target.sourcePage,
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    onToast('info', `Duplicated page ${slots[index]?.sourcePage}`);
  };

  const removeSlot = (index: number) => {
    if (slots.length <= 1) {
      onToast('warning', 'At least 1 page must remain in your PDF.');
      return;
    }
    setSlots((prev) => prev.filter((_, idx) => idx !== index));
  };

  const reverseOrder = () => {
    setSlots((prev) => [...prev].reverse());
    onToast('info', 'Reversed page order');
  };

  const resetOrder = () => {
    if (!pdfItem) return;
    setSlots(buildInitialSlots(pdfItem.pageCount));
    onToast('info', 'Restored original page order');
  };

  const handleSave = async () => {
    if (!pdfItem || slots.length === 0) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 10, status: 'Organizing PDF pages...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const orderedSourcePages = slots.map((s) => s.sourcePage);
      const out = await organizePDFPages(
        pdfItem.file,
        orderedSourcePages,
        outputName,
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', `Organized PDF (${out.pageCount} pages) downloaded!`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to organize PDF.');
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
    setThumbnails({});
    setSlots([]);
    setOutputName('');
  };

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="organize-pdf-file-input"
          title="Drop your PDF to organize pages"
          subtitle="Drag-and-drop to reorder, duplicate important pages, or remove extras"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* Header & Toolbar */}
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
                  {slots.length} {slots.length === 1 ? 'page' : 'pages'} in new order (source:{' '}
                  {pdfItem.pageCount}) • {formatBytes(pdfItem.size)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={reverseOrder}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Reverse Order</span>
              </button>
              <button
                type="button"
                onClick={resetOrder}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Order</span>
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

          {/* Draggable Thumbnails Grid */}
          {loadingThumbs ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">
                Rendering draggable pages ({thumbProgress.current} of {thumbProgress.total})...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {slots.map((slot, idx) => {
                const thumb = thumbnails[slot.sourcePage];
                return (
                  <div
                    key={slot.slotId}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveSlot(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`rounded-2xl border p-3 flex flex-col justify-between transition-all ${
                      dragIndex === idx
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 opacity-60 scale-95'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 hover:border-indigo-400'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab" />
                        <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                          #{idx + 1}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-700/70 px-1.5 py-0.5 rounded">
                        Orig p.{slot.sourcePage}
                      </span>
                    </div>

                    <div className="aspect-[3/4] rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-700/60 overflow-hidden flex items-center justify-center p-1.5 mb-3 cursor-grab">
                      {thumb ? (
                        <img
                          src={thumb.dataUrl}
                          alt={`Position ${idx + 1} (Original page ${slot.sourcePage})`}
                          className="max-w-full max-h-full object-contain pointer-events-none"
                        />
                      ) : (
                        <span className="text-xs font-mono text-slate-400">
                          Page {slot.sourcePage}
                        </span>
                      )}
                    </div>

                    {/* Controls: Move Left, Move Right, Duplicate, Delete */}
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() => moveSlot(idx, idx - 1)}
                        disabled={idx === 0}
                        title="Move earlier"
                        aria-label={`Move page ${idx + 1} left`}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlot(idx, idx + 1)}
                        disabled={idx === slots.length - 1}
                        title="Move later"
                        aria-label={`Move page ${idx + 1} right`}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSlot(idx)}
                        title="Duplicate page"
                        aria-label={`Duplicate page ${idx + 1}`}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 cursor-pointer flex items-center justify-center"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(idx)}
                        disabled={slots.length <= 1}
                        title="Remove page"
                        aria-label={`Remove page ${idx + 1}`}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Output Name + Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="organize-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="organize-output-name"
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
              id="organize-pdf-action-button"
              onClick={handleSave}
              disabled={isProcessing || slots.length === 0}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <LayoutGrid className="w-5 h-5" />
              <span>{isProcessing ? 'Organizing PDF...' : 'Save Organized PDF'}</span>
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
          headline="PDF Organized Successfully!"
          subtitle={`Created your new ${result.pageCount}-page PDF in the updated sequence.`}
          onReset={handleResetAll}
          resetLabel="Organize Another PDF"
        />
      )}
    </div>
  );
};
