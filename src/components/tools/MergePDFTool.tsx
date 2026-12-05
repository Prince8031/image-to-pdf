import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Combine,
  FileText,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import {
  createSamplePDFFile,
  inspectPDFFile,
  mergePDFs,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface MergePDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const MergePDFTool: React.FC<MergePDFToolProps> = ({ onToast }) => {
  const [files, setFiles] = useState<PDFFileItem[]>([]);
  const [outputName, setOutputName] = useState('merged-document');
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [result, setResult] = useState<ToolOutputFile | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const addMoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;

    const valid: PDFFileItem[] = [];
    for (const file of arr) {
      try {
        const inspected = await inspectPDFFile(file);
        valid.push(inspected);
      } catch (err) {
        onToast('warning', err instanceof Error ? err.message : `Skipped ${file.name}`);
      }
    }

    if (valid.length > 0) {
      setFiles((prev) => [...prev, ...valid]);
      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }
      onToast(
        'success',
        valid.length === 1 ? `Added "${valid[0].name}"` : `Added ${valid.length} PDF files`
      );
    }
  };

  const handleLoadSamples = async () => {
    try {
      setIsLoadingSample(true);
      const [pdf1, pdf2] = await Promise.all([
        createSamplePDFFile('primary'),
        createSamplePDFFile('secondary'),
      ]);
      await handleFilesSelected([pdf1, pdf2]);
    } catch {
      onToast('error', 'Unable to create sample PDFs.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const moveFile = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return;
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      onToast('warning', 'Add at least 2 PDF files to merge.');
      return;
    }

    try {
      setIsProcessing(true);
      setProgress({ percent: 5, status: 'Preparing PDF files...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await mergePDFs(files, outputName, (percent, status) => {
        setProgress({ percent, status });
      });

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', `Merged ${files.length} PDFs (${out.pageCount} pages total)!`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to merge PDFs.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setFiles([]);
    setOutputName('merged-document');
  };

  const totalPages = files.reduce((sum, f) => sum + f.pageCount, 0);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="space-y-6">
      {files.length === 0 ? (
        <PDFDropzone
          multiple
          inputId="merge-pdf-file-input"
          title="Drop 2 or more PDF files here"
          subtitle="Combine reports, invoices, or scans in any order — 100% client-side"
          buttonLabel="Choose PDF Files"
          sampleLabel="Try With 2 Sample PDFs"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSamples}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Selected PDFs ({files.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalPages} total {totalPages === 1 ? 'page' : 'pages'} • {formatBytes(totalSize)} • Drag or use arrows to reorder
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={addMoreInputRef}
                type="file"
                multiple
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => addMoreInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add More PDFs</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Sortable PDF List */}
          <div className="space-y-2.5">
            {files.map((item, idx) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveFile(dragIndex, idx);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all ${
                  dragIndex === idx
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 opacity-70'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 hover:border-indigo-300 dark:hover:border-indigo-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="text-slate-400 cursor-grab hidden sm:block">
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-white truncate flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{item.name}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} • {formatBytes(item.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveFile(idx, idx - 1)}
                    disabled={idx === 0}
                    aria-label={`Move ${item.name} up`}
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFile(idx, idx + 1)}
                    disabled={idx === files.length - 1}
                    aria-label={`Move ${item.name} down`}
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Output Name + Merge Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="merge-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="merge-output-name"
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
              id="merge-pdf-action-button"
              onClick={handleMerge}
              disabled={files.length < 2 || isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Combine className="w-5 h-5" />
              <span>{isProcessing ? 'Merging PDFs...' : `Merge ${files.length} PDFs`}</span>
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
          headline="PDFs Merged Successfully!"
          subtitle={`Combined ${files.length} files into one clean ${result.pageCount}-page document.`}
          onReset={handleReset}
          resetLabel="Merge New Files"
        />
      )}
    </div>
  );
};
