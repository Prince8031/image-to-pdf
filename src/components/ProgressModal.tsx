import React from 'react';
import { Loader2, Sparkles, FileText } from 'lucide-react';
import { ConversionProgressState } from '../types';

interface ProgressModalProps {
  progress: ConversionProgressState;
}

export const ProgressModal: React.FC<ProgressModalProps> = ({ progress }) => {
  if (!progress.isConverting) return null;

  return (
    <div
      id="progress-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="progress-title"
    >
      <div
        id="progress-modal-card"
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl text-center space-y-6"
      >
        {/* Animated Icon */}
        <div className="relative w-16 h-16 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <FileText className="w-8 h-8" />
          <Loader2 className="w-12 h-12 absolute text-indigo-600 dark:text-indigo-400 animate-spin opacity-40" />
        </div>

        {/* Title & Status */}
        <div className="space-y-1.5">
          <h3
            id="progress-title"
            className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight"
          >
            Creating your PDF...
          </h3>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate px-2">
            {progress.statusText || `Converting image ${progress.current} of ${progress.total}`}
          </p>
        </div>

        {/* Progress Bar & Percentage */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Progress</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-mono text-sm">
              {progress.percent}%
            </span>
          </div>

          <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-200 dark:border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-violet-500 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.max(5, progress.percent)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 pt-1">
            <span>Processed locally</span>
            <span>
              {progress.current} / {progress.total} pages
            </span>
          </div>
        </div>

        {/* Small reassurance */}
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Optimizing resolution & preserving aspect ratio</span>
        </div>
      </div>
    </div>
  );
};
