import React from 'react';
import {
  FileText,
  Sliders,
  Sparkles,
  Layers,
  Compass,
  Maximize,
  BoxSelect,
  FileCheck,
  ShieldAlert,
} from 'lucide-react';
import {
  ImageFit,
  PDFMargin,
  PDFOrientation,
  PDFPageSize,
  PDFQuality,
  PDFSettingsState,
} from '../types';

interface PDFSettingsProps {
  settings: PDFSettingsState;
  onChange: (newSettings: PDFSettingsState) => void;
  onConvert: () => void;
  isConverting: boolean;
  imageCount: number;
}

export const PDFSettings: React.FC<PDFSettingsProps> = ({
  settings,
  onChange,
  onConvert,
  isConverting,
  imageCount,
}) => {
  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({
      ...settings,
      pageSize: e.target.value as PDFPageSize,
    });
  };

  const handleOrientationChange = (orientation: PDFOrientation) => {
    onChange({
      ...settings,
      orientation,
    });
  };

  const handleImageFitChange = (fit: ImageFit) => {
    onChange({
      ...settings,
      imageFit: fit,
    });
  };

  const handleMarginChange = (margin: PDFMargin) => {
    onChange({
      ...settings,
      margin,
    });
  };

  const handleQualityChange = (quality: PDFQuality) => {
    onChange({
      ...settings,
      quality,
    });
  };

  const handleFileNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({
      ...settings,
      fileName: e.target.value,
    });
  };

  return (
    <div
      id="pdf-settings-panel"
      className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              PDF Settings
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize page layout, margins, and compression
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* PAGE SIZE */}
        <div className="space-y-2">
          <label
            htmlFor="pdf-page-size-select"
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-500" />
            Page Size
          </label>
          <div className="relative">
            <select
              id="pdf-page-size-select"
              value={settings.pageSize}
              onChange={handlePageSizeChange}
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="a4">A4 (210 × 297 mm)</option>
              <option value="a3">A3 (297 × 420 mm)</option>
              <option value="a5">A5 (148 × 210 mm)</option>
              <option value="letter">Letter (8.5 × 11 in)</option>
              <option value="legal">Legal (8.5 × 14 in)</option>
              <option value="original">Original Image Size</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* ORIENTATION */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <Compass className="w-3.5 h-3.5 text-indigo-500" />
            Orientation
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['auto', 'portrait', 'landscape'] as PDFOrientation[]).map((mode) => (
              <button
                key={mode}
                type="button"
                id={`orientation-${mode}`}
                onClick={() => handleOrientationChange(mode)}
                className={`py-2 px-2 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer ${
                  settings.orientation === mode
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* IMAGE FIT */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <Maximize className="w-3.5 h-3.5 text-indigo-500" />
            Image Fit
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(
              [
                { id: 'fit', label: 'Fit to Page' },
                { id: 'fill', label: 'Fill Page' },
                { id: 'original', label: 'Original' },
              ] as { id: ImageFit; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                id={`fit-mode-${item.id}`}
                onClick={() => handleImageFitChange(item.id)}
                className={`py-2 px-1 text-xs font-semibold rounded-lg transition-all cursor-pointer text-center ${
                  settings.imageFit === item.id
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* MARGIN */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <BoxSelect className="w-3.5 h-3.5 text-indigo-500" />
            Page Margins
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['none', 'small', 'medium', 'large'] as PDFMargin[]).map((m) => (
              <button
                key={m}
                type="button"
                id={`margin-${m}`}
                onClick={() => handleMarginChange(m)}
                className={`py-2 px-1 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  settings.margin === m
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* QUALITY */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Quality & Compression
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['low', 'medium', 'high'] as PDFQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                id={`quality-${q}`}
                onClick={() => handleQualityChange(q)}
                className={`py-2 px-2 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  settings.quality === q
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* PDF FILE NAME */}
        <div className="space-y-2">
          <label
            htmlFor="pdf-filename-input"
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-500" />
            PDF File Name
          </label>
          <div className="flex items-center">
            <input
              type="text"
              id="pdf-filename-input"
              value={settings.fileName}
              onChange={handleFileNameChange}
              placeholder="images-to-pdf"
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-l-xl px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <span className="bg-slate-200 dark:bg-slate-700 border border-l-0 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-3.5 py-2.5 text-sm font-mono rounded-r-xl">
              .pdf
            </span>
          </div>
        </div>
      </div>

      {/* Convert Bar with Mobile Full-Width Responsive Design */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-col gap-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {imageCount > 0 ? (
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <FileCheck className="w-4 h-4" /> Ready to convert {imageCount} {imageCount === 1 ? 'page' : 'pages'}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-4 h-4" /> Please upload at least one image
            </span>
          )}
          <span className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
            Processed 100% locally in your browser
          </span>
        </div>

        <button
          type="button"
          id="generate-pdf-button"
          onClick={onConvert}
          disabled={imageCount === 0 || isConverting}
          className="w-full sm:w-auto px-8 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
        >
          <FileText className="w-5 h-5" />
          <span>{isConverting ? 'Processing PDF...' : 'Convert to PDF'}</span>
        </button>
      </div>
    </div>
  );
};
