import React, { useRef, useState } from 'react';
import { UploadCloud, FolderPlus, Sparkles, FileText } from 'lucide-react';

interface PDFDropzoneProps {
  multiple?: boolean;
  title?: string;
  subtitle?: string;
  buttonLabel?: string;
  sampleLabel?: string;
  isLoadingSample?: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSample?: () => void;
  compact?: boolean;
  inputId?: string;
}

export const PDFDropzone: React.FC<PDFDropzoneProps> = ({
  multiple = false,
  title = 'Drop your PDF file here',
  subtitle = 'or click to browse from your device',
  buttonLabel = 'Choose PDF',
  sampleLabel = 'Try With Sample PDF',
  isLoadingSample = false,
  onFilesSelected,
  onLoadSample,
  compact = false,
  inputId = 'pdf-tool-file-input',
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={triggerPicker}
      tabIndex={0}
      role="button"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerPicker();
        }
      }}
      className={`relative group cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-200 ${
        compact ? 'p-5 sm:p-7' : 'p-6 sm:p-11'
      } text-center bg-white/75 dark:bg-slate-900/60 backdrop-blur-sm shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 ${
        isDragOver
          ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 scale-[1.01]'
          : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
      }`}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple={multiple}
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleChange}
      />

      <div className="flex flex-col items-center justify-center pointer-events-none">
        <div
          className={`${
            compact ? 'w-12 h-12 mb-3' : 'w-16 h-16 sm:w-20 sm:h-20 mb-5'
          } rounded-2xl flex items-center justify-center transition-transform duration-200 ${
            isDragOver
              ? 'bg-indigo-600 text-white scale-110 shadow-lg shadow-indigo-500/30'
              : 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 group-hover:scale-105'
          }`}
        >
          <UploadCloud className={compact ? 'w-6 h-6' : 'w-8 h-8 sm:w-10 sm:h-10'} />
        </div>

        <h2
          className={`${
            compact ? 'text-lg' : 'text-xl sm:text-2xl'
          } font-bold text-slate-800 dark:text-white mb-1.5`}
        >
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5">
          {subtitle}
        </p>

        <div className="pointer-events-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerPicker();
            }}
            className="w-full sm:w-auto justify-center px-6 py-3 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm sm:text-base shadow-md shadow-indigo-600/25 hover:shadow-lg transition-all inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
          >
            <FolderPlus className="w-4 h-4" />
            <span>{buttonLabel}</span>
          </button>

          {onLoadSample && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLoadSample();
              }}
              disabled={isLoadingSample}
              className="w-full sm:w-auto justify-center px-5 py-3 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base transition-colors inline-flex items-center gap-2 cursor-pointer border border-slate-300 dark:border-slate-700 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{isLoadingSample ? 'Preparing Sample...' : sampleLabel}</span>
            </button>
          )}
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-semibold uppercase tracking-wider">
          <FileText className="w-3.5 h-3.5 text-indigo-500" />
          <span>{multiple ? 'Multiple PDF Files Supported' : 'PDF Format (.pdf)'}</span>
        </div>
      </div>
    </div>
  );
};
