import React from 'react';
import {
  CheckCircle2,
  Download,
  PlusCircle,
  ExternalLink,
  FileText,
  Sparkles,
  X,
} from 'lucide-react';
import { ConversionResult } from '../types';
import { formatBytes } from '../utils/imageProcessor';

interface SuccessModalProps {
  result: ConversionResult | null;
  onDownloadAgain: () => void;
  onCreateNew: () => void;
  onClose: () => void;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  result,
  onDownloadAgain,
  onCreateNew,
  onClose,
}) => {
  if (!result) return null;

  return (
    <div
      id="success-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-title"
    >
      <div
        id="success-modal-card"
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Success Icon */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div>
            <h3
              id="success-title"
              className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              PDF Created Successfully!
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Your PDF is ready for download.
            </p>
          </div>
        </div>

        {/* File details card */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700/80 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <FileText className="w-6 h-6" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
              {result.fileName}
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span>{result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'}</span>
              <span>•</span>
              <span>{formatBytes(result.fileSize)}</span>
              <span>•</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Ready</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            id="download-pdf-primary-button"
            onClick={onDownloadAgain}
            className="w-full py-3.5 px-6 min-h-[48px] rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-base shadow-lg shadow-indigo-600/25 hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
          >
            <Download className="w-5 h-5" />
            <span>Download PDF</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Preview PDF</span>
            </a>

            <button
              type="button"
              id="create-new-pdf-button"
              onClick={onCreateNew}
              className="py-3 px-4 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create New PDF</span>
            </button>
          </div>
        </div>

        {/* Note */}
        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>If the download didn't start automatically, click Download PDF above.</span>
        </p>
      </div>
    </div>
  );
};
