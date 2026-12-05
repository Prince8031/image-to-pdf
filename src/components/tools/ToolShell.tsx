import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { PDFToolId, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { triggerDownload } from '../../utils/pdfTools';
import { getPDFToolMeta, PDF_TOOLS } from './toolRegistry';

interface ToolShellProps {
  toolId: PDFToolId;
  onBackHome: () => void;
  onSelectTool: (toolId: PDFToolId) => void;
  children: React.ReactNode;
}

export const ToolShell: React.FC<ToolShellProps> = ({
  toolId,
  onBackHome,
  onSelectTool,
  children,
}) => {
  const meta = getPDFToolMeta(toolId);
  const Icon = meta.icon;

  return (
    <div className="relative overflow-hidden pb-16 sm:pb-24">
      {/* Subtle decorative background gradient matching Hero */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-[420px] -z-10 flex items-center justify-center opacity-25 dark:opacity-15"
        aria-hidden="true"
      >
        <div className="h-[340px] w-[620px] bg-gradient-to-tr from-indigo-400 via-violet-400 to-purple-500 blur-[110px] rounded-full" />
      </div>

      {/* Top Tool Navigation Strip */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <button
            type="button"
            id="back-to-image-to-pdf"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer self-start focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg px-2 py-1 -ml-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <ImageIcon className="w-4 h-4 text-indigo-500" />
            <span>Back to Image to PDF</span>
          </button>

          {/* Horizontal Quick Switcher for all 7 PDF Tools */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 -mx-1 px-1"
            role="tablist"
            aria-label="PDF Tools"
          >
            {PDF_TOOLS.map((item) => {
              const ItemIcon = item.icon;
              const isActive = item.id === toolId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTool(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <ItemIcon className="w-3.5 h-3.5" />
                  <span>{item.shortTitle}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tool Hero Header */}
      <section className="pt-8 sm:pt-12 pb-8 text-center max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-xs font-semibold mb-5 shadow-xs max-w-full">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="leading-snug">
            Your PDFs are processed locally in your browser and are not uploaded to our server.
          </span>
        </div>

        <div className="flex items-center justify-center gap-3 mb-3">
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${meta.gradient} text-white flex items-center justify-center shadow-lg shadow-indigo-500/20`}
          >
            <Icon className="w-6 h-6" />
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {meta.title}
          </h1>
        </div>
        <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
          {meta.description}
        </p>
      </section>

      {/* Main Tool Workspace Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
};

interface ToolProgressBarProps {
  isProcessing: boolean;
  percent: number;
  status: string;
}

export const ToolProgressBar: React.FC<ToolProgressBarProps> = ({
  isProcessing,
  percent,
  status,
}) => {
  if (!isProcessing) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 dark:border-indigo-800/70 p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="inline-flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
          <Loader2 className="w-4 h-4 animate-spin" />
          {status || 'Processing locally...'}
        </span>
        <span className="font-mono text-indigo-600 dark:text-indigo-400">{percent}%</span>
      </div>
      <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 rounded-full transition-all duration-300"
          style={{ width: `${Math.max(4, Math.min(100, percent))}%` }}
        />
      </div>
    </div>
  );
};

interface ToolResultCardProps {
  output: ToolOutputFile;
  headline: string;
  subtitle?: string;
  extraMetrics?: React.ReactNode;
  onReset: () => void;
  resetLabel?: string;
}

export const ToolResultCard: React.FC<ToolResultCardProps> = ({
  output,
  headline,
  subtitle,
  extraMetrics,
  onReset,
  resetLabel = 'Process Another File',
}) => {
  const isPdf = output.mimeType === 'application/pdf';

  return (
    <div
      id="tool-result-card"
      className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-200 dark:border-emerald-800/80 p-6 sm:p-8 shadow-lg space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {headline}
            </h3>
            {subtitle && (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
      </div>

      {extraMetrics}

      <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
            {output.fileName}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
            <span>{formatBytes(output.fileSize)}</span>
            {output.pageCount !== undefined && (
              <>
                <span>•</span>
                <span>
                  {output.pageCount}{' '}
                  {isPdf
                    ? output.pageCount === 1
                      ? 'page'
                      : 'pages'
                    : output.pageCount === 1
                    ? 'file'
                    : 'files'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            id="tool-download-primary"
            onClick={() => triggerDownload(output.url, output.fileName)}
            className="flex-1 sm:flex-initial px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-sm shadow-md shadow-indigo-500/25 transition-all cursor-pointer inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Download className="w-4 h-4" />
            <span>Download {isPdf ? 'PDF' : 'ZIP'}</span>
          </button>

          {isPdf && (
            <a
              href={output.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm border border-slate-200 dark:border-slate-700 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Preview</span>
            </a>
          )}

          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{resetLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
