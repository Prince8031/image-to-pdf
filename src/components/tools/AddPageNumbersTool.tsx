import React, { useState, useEffect } from 'react';
import { Eye, FileText, Hash, Trash2 } from 'lucide-react';
import {
  PDFFileItem,
  PageNumberFormat,
  PageNumberHorizontalPos,
  PageNumberVerticalPos,
  ToastMessage,
  ToolOutputFile,
} from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  addPageNumbersToPDF,
  createSamplePDFFile,
  formatPageNumberLabel,
  inspectPDFFile,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface AddPageNumbersToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

const COLOR_PRESETS = [
  { hex: '#1e293b', label: 'Slate' },
  { hex: '#4f46e5', label: 'Indigo' },
  { hex: '#000000', label: 'Black' },
  { hex: '#475569', label: 'Muted Gray' },
  { hex: '#7c3aed', label: 'Violet' },
];

const FORMAT_OPTIONS: Array<{ id: PageNumberFormat; label: string; sample: string }> = [
  { id: 'number', label: 'Simple', sample: '1' },
  { id: 'page-n', label: 'Page N', sample: 'Page 1' },
  { id: 'n-of-total', label: 'N / Total', sample: '1 / 3' },
  { id: 'page-n-of-total', label: 'Full', sample: 'Page 1 of 3' },
];

export const AddPageNumbersTool: React.FC<AddPageNumbersToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [previewThumb, setPreviewThumb] = useState<PageThumbnail | null>(null);
  const [verticalPos, setVerticalPos] = useState<PageNumberVerticalPos>('bottom');
  const [horizontalPos, setHorizontalPos] = useState<PageNumberHorizontalPos>('center');
  const [format, setFormat] = useState<PageNumberFormat>('page-n-of-total');
  const [fontSize, setFontSize] = useState(12);
  const [colorHex, setColorHex] = useState('#1e293b');
  const [startNumber, setStartNumber] = useState(1);
  const [margin, setMargin] = useState(24);
  const [pageSelection, setPageSelection] = useState<'all' | 'range'>('all');
  const [rangeExpression, setRangeExpression] = useState('1-3');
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
      setOutputName(`${stripPdfExtension(inspected.name)}-numbered`);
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
      setProgress({ percent: 10, status: 'Preparing page numbers...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await addPageNumbersToPDF(
        pdfItem.file,
        {
          verticalPos,
          horizontalPos,
          fontSize,
          colorHex,
          startNumber,
          margin,
          format,
          pageSelection,
          rangeExpression,
          outputFileName: outputName,
        },
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', 'Page numbers added and PDF downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to add page numbers.');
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

  const totalPreviewPages = pdfItem ? startNumber + pdfItem.pageCount - 1 : startNumber + 2;
  const previewLabel = formatPageNumberLabel(startNumber, totalPreviewPages, format);

  // Convert PDF points margin (8-80pt on ~842pt A4) to proportional preview px
  const previewMarginPx = Math.max(6, Math.round(margin * 0.42));
  const previewFontPx = Math.max(8, Math.round(fontSize * 0.72));

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="page-numbers-pdf-file-input"
          title="Drop your PDF to add page numbers"
          subtitle="Customize position, starting number, margin, font size, and color with live preview"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6">
          {/* File Header */}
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

          {/* Controls + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              {/* Vertical & Horizontal Position */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Vertical Position
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {(['top', 'bottom'] as PageNumberVerticalPos[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setVerticalPos(pos)}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer ${
                          verticalPos === pos
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Horizontal Alignment
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {(['left', 'center', 'right'] as PageNumberHorizontalPos[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setHorizontalPos(pos)}
                        className={`py-2 px-2 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer ${
                          horizontalPos === pos
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Format Style */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Number Format
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        format === opt.id
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
                      }`}
                    >
                      <span className="block text-xs font-bold">{opt.sample}</span>
                      <span className="block text-[10px] opacity-75">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Starting Number, Font Size, Margin */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="page-num-start"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                  >
                    Start Number
                  </label>
                  <input
                    id="page-num-start"
                    type="number"
                    min={0}
                    max={9999}
                    value={startNumber}
                    onChange={(e) => setStartNumber(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span>Font Size</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      {fontSize}pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={32}
                    step={1}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span>Margin</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      {margin}pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={72}
                    step={2}
                    value={margin}
                    onChange={(e) => setMargin(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Text Color */}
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
                      aria-label={`Select ${preset.label} page number color`}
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

              {/* Apply to Pages */}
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
                    id="page-numbers-range-input"
                    type="text"
                    value={rangeExpression}
                    onChange={(e) => setRangeExpression(e.target.value)}
                    placeholder={`e.g. 2-${pdfItem.pageCount}`}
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
                    Live Page Preview
                  </span>
                  <span className="font-mono text-[11px] uppercase">
                    {verticalPos} • {horizontalPos}
                  </span>
                </div>

                <div className="relative mx-auto max-w-[260px] aspect-[210/297] bg-white rounded-xl shadow-md overflow-hidden border border-slate-200 flex items-center justify-center">
                  {previewThumb ? (
                    <img
                      src={previewThumb.dataUrl}
                      alt="PDF page preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-slate-300 text-xs">PDF Page 1</div>
                  )}

                  {/* Live Page Number Overlay */}
                  <div
                    className={`pointer-events-none absolute inset-0 flex ${
                      verticalPos === 'top' ? 'items-start' : 'items-end'
                    } ${
                      horizontalPos === 'left'
                        ? 'justify-start'
                        : horizontalPos === 'right'
                        ? 'justify-end'
                        : 'justify-center'
                    }`}
                    style={{ padding: `${previewMarginPx}px` }}
                  >
                    <span
                      className="font-bold whitespace-nowrap px-1.5 py-0.5 rounded bg-white/75 shadow-2xs"
                      style={{
                        color: colorHex,
                        fontSize: `${previewFontPx}px`,
                      }}
                    >
                      {previewLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Output Name + Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="page-numbers-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="page-numbers-output-name"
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
              id="add-page-numbers-action-button"
              onClick={handleApply}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Hash className="w-5 h-5" />
              <span>{isProcessing ? 'Adding Page Numbers...' : 'Add Page Numbers'}</span>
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
          headline="Page Numbers Added!"
          subtitle="Your numbered PDF is ready and downloaded."
          onReset={handleReset}
          resetLabel="Number Another PDF"
        />
      )}
    </div>
  );
};
