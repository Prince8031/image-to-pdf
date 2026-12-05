import React, { useState, useEffect } from 'react';
import { FileText, Gauge, Minimize2, Sparkles, Trash2 } from 'lucide-react';
import { CompressionLevel, PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import {
  compressPDF,
  createSamplePDFFile,
  inspectPDFFile,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface CompressPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

const LEVELS: Array<{
  id: CompressionLevel;
  label: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'lossless',
    label: 'Lossless Structure',
    badge: '100% Vector Text',
    description: 'Rebuilds PDF object streams and strips metadata bloat without touching image pixels.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    badge: 'Recommended',
    description: 'Great balance of crisp readability and strong file-size reduction for scans & image-heavy PDFs.',
  },
  {
    id: 'maximum',
    label: 'Maximum',
    badge: 'Smallest Size',
    description: 'Aggressive compression ideal for email attachments and quick sharing.',
  },
];

export const CompressPDFTool: React.FC<CompressPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [level, setLevel] = useState<CompressionLevel>('balanced');
  const [outputName, setOutputName] = useState('');
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [result, setResult] = useState<{
    output: ToolOutputFile;
    originalSize: number;
    compressedSize: number;
    savedPercent: number;
    usedFallbackLossless: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.output.url);
    };
  }, [result]);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const file = Array.from(incoming)[0];
    if (!file) return;

    try {
      const inspected = await inspectPDFFile(file);
      if (result) {
        URL.revokeObjectURL(result.output.url);
        setResult(null);
      }
      setPdfItem(inspected);
      setOutputName(`${stripPdfExtension(inspected.name)}-compressed`);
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

  const handleCompress = async () => {
    if (!pdfItem) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 5, status: 'Analyzing PDF...' });

      if (result) {
        URL.revokeObjectURL(result.output.url);
        setResult(null);
      }

      const res = await compressPDF(pdfItem.file, level, outputName, (percent, status) => {
        setProgress({ percent, status });
      });

      setResult(res);
      triggerDownload(res.output.url, res.output.fileName);
      onToast(
        'success',
        res.savedPercent > 0
          ? `Compressed PDF by ${res.savedPercent}%!`
          : 'PDF optimized and downloaded!'
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to compress PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result) {
      URL.revokeObjectURL(result.output.url);
      setResult(null);
    }
    setPdfItem(null);
    setOutputName('');
  };

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="compress-pdf-file-input"
          title="Drop your PDF to compress"
          subtitle="Optimize file size locally in your browser without uploading to any server"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* Selected File Summary */}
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
                  {pdfItem.pageCount} {pdfItem.pageCount === 1 ? 'page' : 'pages'} • Original size:{' '}
                  {formatBytes(pdfItem.size)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Change File</span>
            </button>
          </div>

          {/* Compression Level Picker */}
          <div className="space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <Gauge className="w-4 h-4 text-indigo-500" />
              Compression Level
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {LEVELS.map((opt) => {
                const active = level === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLevel(opt.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      active
                        ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/40 shadow-sm'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-300 dark:hover:border-indigo-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {opt.label}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Output Name & Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="compress-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="compress-output-name"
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
              id="compress-pdf-action-button"
              onClick={handleCompress}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Minimize2 className="w-5 h-5" />
              <span>{isProcessing ? 'Compressing...' : 'Compress PDF'}</span>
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
          output={result.output}
          headline="PDF Compressed Successfully!"
          subtitle={
            result.usedFallbackLossless
              ? 'Your PDF was already compact vector content, so we automatically chose the smaller lossless build.'
              : 'Your optimized PDF is ready and downloaded.'
          }
          extraMetrics={
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Original
                </p>
                <p className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white font-mono mt-0.5">
                  {formatBytes(result.originalSize)}
                </p>
              </div>
              <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-3.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Optimized
                </p>
                <p className="text-sm sm:text-base font-extrabold text-indigo-700 dark:text-indigo-300 font-mono mt-0.5">
                  {formatBytes(result.compressedSize)}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1">
                  <Sparkles className="w-3 h-3" /> Saved
                </p>
                <p className="text-sm sm:text-base font-extrabold text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                  {result.savedPercent}%
                </p>
              </div>
            </div>
          }
          onReset={handleReset}
          resetLabel="Compress Another"
        />
      )}
    </div>
  );
};
