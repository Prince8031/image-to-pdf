import React, { useRef, useState } from 'react';
import { UploadCloud, ShieldCheck, Sparkles, FolderPlus, FileImage } from 'lucide-react';

interface HeroProps {
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  isProcessingSamples?: boolean;
}

export const Hero: React.FC<HeroProps> = ({
  onFilesSelected,
  onLoadSamples,
  isProcessingSamples = false,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    // Only deactivate if leaving target area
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

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      // Reset input value so re-uploading the same file works
      e.target.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <section className="relative overflow-hidden pt-10 pb-14 sm:pt-14 sm:pb-20 text-center">
      {/* Subtle decorative background gradient */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center opacity-30 dark:opacity-20"
        aria-hidden="true"
      >
        <div className="h-[420px] w-[680px] bg-gradient-to-tr from-indigo-400 via-sky-400 to-violet-500 blur-[110px] rounded-full" />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Privacy Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-xs font-semibold mb-6 shadow-xs max-w-full text-center">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="leading-snug">Your images are processed locally in your browser and are not uploaded to our server.</span>
        </div>

        {/* Heading & Subheading */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.15] mb-4">
          Convert Images to PDF
        </h1>
        <p className="text-base sm:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto mb-8 sm:mb-10 leading-relaxed font-normal">
          Turn your images into a professional PDF in seconds. Fast, client-side, and completely free with zero server uploads.
        </p>

        {/* Large Drag-and-Drop Area */}
        <div
          id="hero-dropzone"
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={triggerFileInput}
          tabIndex={0}
          role="button"
          aria-label="Upload images dropzone"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerFileInput();
            }
          }}
          className={`relative group cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-200 p-6 sm:p-12 text-center bg-white/70 dark:bg-slate-900/60 backdrop-blur-sm shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 ${
            isDragOver
              ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 scale-[1.01]'
              : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
          }`}
        >
          {/* Hidden native input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileInputChange}
            id="hero-file-input"
          />

          <div className="flex flex-col items-center justify-center pointer-events-none">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center mb-5 transition-transform duration-200 ${
                isDragOver
                  ? 'bg-indigo-600 text-white scale-110 shadow-lg shadow-indigo-500/30'
                  : 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 group-hover:scale-105'
              }`}
            >
              <UploadCloud className="w-8 h-8 sm:w-10 sm:h-10" />
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white mb-2">
              Drop your images here
            </h2>
            <p className="text-xs sm:text-base text-slate-500 dark:text-slate-400 mb-6">
              or click to browse from your device
            </p>

            <div className="pointer-events-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                id="choose-images-button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerFileInput();
                }}
                className="w-full sm:w-auto justify-center px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm sm:text-base shadow-md shadow-indigo-600/25 hover:shadow-lg transition-all inline-flex items-center gap-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Choose Images</span>
              </button>

              <button
                type="button"
                id="load-samples-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLoadSamples();
                }}
                disabled={isProcessingSamples}
                className="w-full sm:w-auto justify-center px-5 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base transition-colors inline-flex items-center gap-2 cursor-pointer border border-slate-300 dark:border-slate-700 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{isProcessingSamples ? 'Loading Samples...' : 'Try With Sample Images'}</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <FileImage className="w-3.5 h-3.5 text-blue-500" /> JPG
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <FileImage className="w-3.5 h-3.5 text-emerald-500" /> PNG
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <FileImage className="w-3.5 h-3.5 text-purple-500" /> WEBP
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
