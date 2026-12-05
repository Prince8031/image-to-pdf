import React, { useState, useEffect } from 'react';
import { Eye, FileText, Stamp, Trash2 } from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile, WatermarkPosition } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  addWatermarkToPDF,
  createSamplePDFFile,
  inspectPDFFile,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface WatermarkPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

const COLOR_PRESETS = [
  { hex: '#4f46e5', label: 'Indigo' },
  { hex: '#dc2626', label: 'Red' },
  { hex: '#0f172a', label: 'Slate' },
  { hex: '#059669', label: 'Emerald' },
  { hex: '#7c3aed', label: 'Violet' },
];

const POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'center', label: 'Center' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'tiled', label: 'Tiled' },
];

export const WatermarkPDFTool: React.FC<WatermarkPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [previewThumb, setPreviewThumb] = useState<PageThumbnail | null>(null);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(0.28);
  const [colorHex, setColorHex] = useState('#4f46e5');
  const [position, setPosition] = useState<WatermarkPosition>('diagonal');
  const [pageSelection, setPageSelection] = useState<'all' | 'range'>('all');
  const [rangeExpression, setRangeExpression] = useState('1');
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
      setRangeExpression(`1-${inspected.pageCount}`);
      setOutputName(`${stripPdfExtension(inspected.name)}-watermarked`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      renderPDFThumbnails(file, { maxPages: 1, targetWidth: 360 })
        .then(({ thumbnails }) => setPreviewThumb(thumbnails[0] || null))
        .catch(() => setPreviewThumb(null));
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

  const handleApply = async () => {
    if (!pdfItem) return;

    try {
      setIsProcessing(true);
      setProgress({ percent: 10, status: 'Applying watermark...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await addWatermarkToPDF(
        pdfItem.file,
        {
          text,
          fontSize,
          opacity,
          colorHex,
          position,
          pageSelection,
          rangeExpression,
          outputFileName: outputName,
        },
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', 'Watermark added and PDF downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to add watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setPdfItem(null);
    setPreviewThumb(null);
    setOutputName('');
  };

  // Scale preview font nicely relative to thumbnail card
  const previewFontPx = Math.max(10, Math.round(fontSize * 0.42));

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="watermark-pdf-file-input"
          title="Drop your PDF to add a watermark"
          subtitle="Customize text, opacity, color, and position with live preview"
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

          {/* Controls + Live Preview Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Controls Column */}
            <div className="lg:col-span-7 space-y-5">
              {/* Watermark Text */}
              <div className="space-y-1.5">
                <label
                  htmlFor="watermark-text-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  Watermark Text
                </label>
                <input
                  id="watermark-text-input"
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="CONFIDENTIAL"
                  maxLength={60}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Position */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Layout & Position
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {POSITIONS.map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setPosition(pos.id)}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        position === pos.id
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size & Opacity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span>Font Size</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      {fontSize}pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={90}
                    step={2}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span>Opacity</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      {Math.round(opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Color Picker */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Text Color
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setColorHex(preset.hex)}
                      title={preset.label}
                      className={`w-8 h-8 rounded-xl border-2 transition-transform cursor-pointer ${
                        colorHex.toLowerCase() === preset.hex.toLowerCase()
                          ? 'scale-110 border-slate-900 dark:border-white ring-2 ring-indigo-500/40'
                          : 'border-white dark:border-slate-700'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      aria-label={`Select ${preset.label} watermark color`}
                    />
                  ))}
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span>{colorHex.toUpperCase()}</span>
                  </label>
                </div>
              </div>

              {/* Apply To Pages */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Apply To Pages
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPageSelection('all')}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg cursor-pointer ${
                        pageSelection === 'all'
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All Pages
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageSelection('range')}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg cursor-pointer ${
                        pageSelection === 'range'
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Custom Range
                    </button>
                  </div>
                </div>

                {pageSelection === 'range' && (
                  <input
                    type="text"
                    value={rangeExpression}
                    onChange={(e) => setRangeExpression(e.target.value)}
                    placeholder={`1-${pdfItem.pageCount}`}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* Live Preview Column */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-indigo-500" />
                    Live Page 1 Preview
                  </span>
                  <span className="font-mono text-[11px] uppercase">{position}</span>
                </div>

                <div className="relative mx-auto max-w-[260px] aspect-[210/297] bg-white rounded-xl shadow-md overflow-hidden border border-slate-200 flex items-center justify-center">
                  {previewThumb ? (
                    <img
                      src={previewThumb.dataUrl}
                      alt="Page 1 preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-slate-300 text-xs">PDF Page 1</div>
                  )}

                  {/* Watermark Visual Overlay */}
                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    {position === 'tiled' ? (
                      <div className="w-full h-full grid grid-cols-2 grid-rows-3 place-items-center p-2">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <span
                            key={idx}
                            className="font-extrabold whitespace-nowrap select-none"
                            style={{
                              color: colorHex,
                              opacity,
                              fontSize: `${Math.max(9, Math.round(previewFontPx * 0.65))}px`,
                              transform: 'rotate(-35deg)',
                            }}
                          >
                            {text || 'WATERMARK'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div
                        className={`w-full h-full flex justify-center px-3 ${
                          position === 'top'
                            ? 'items-start pt-5'
                            : position === 'bottom'
                            ? 'items-end pb-5'
                            : 'items-center'
                        }`}
                      >
                        <span
                          className="font-extrabold whitespace-nowrap select-none"
                          style={{
                            color: colorHex,
                            opacity,
                            fontSize: `${previewFontPx}px`,
                            transform: position === 'diagonal' ? 'rotate(-42deg)' : 'none',
                          }}
                        >
                          {text || 'WATERMARK'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Output Name + Apply Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="watermark-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="watermark-output-name"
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
              id="watermark-pdf-action-button"
              onClick={handleApply}
              disabled={isProcessing || !text.trim()}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Stamp className="w-5 h-5" />
              <span>{isProcessing ? 'Applying Watermark...' : 'Add Watermark'}</span>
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
          headline="Watermark Applied Successfully!"
          subtitle="Your watermarked PDF is ready and downloaded."
          onReset={handleReset}
          resetLabel="Watermark Another PDF"
        />
      )}
    </div>
  );
};
