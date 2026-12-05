import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Languages,
  RotateCcw,
  ScanText,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { OCRLanguage, OCRPageResult, PDFFileItem, ToastMessage } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { downloadTextFile, extractTextFromPDFWithOCR } from '../../utils/ocrProcessor';
import {
  createSamplePDFFile,
  inspectPDFFile,
  stripPdfExtension,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar } from './ToolShell';

interface OCRPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

const LANGUAGE_OPTIONS: Array<{
  id: OCRLanguage;
  label: string;
  native: string;
  description: string;
}> = [
  {
    id: 'eng',
    label: 'English',
    native: 'English',
    description: 'Fastest and highest accuracy for English documents.',
  },
  {
    id: 'hin',
    label: 'Hindi',
    native: 'हिन्दी',
    description: 'Extracts Devanagari Hindi script from scanned pages.',
  },
  {
    id: 'eng+hin',
    label: 'English + Hindi',
    native: 'English + हिन्दी',
    description: 'Bilingual OCR for mixed English and Hindi PDFs.',
  },
];

export const OCRPDFTool: React.FC<OCRPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [language, setLanguage] = useState<OCRLanguage>('eng');
  const [pageSelection, setPageSelection] = useState<'all' | 'range'>('all');
  const [rangeExpression, setRangeExpression] = useState('1-2');
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<{
    pages: OCRPageResult[];
    combinedText: string;
    averageConfidence: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | number>('all');
  const [copied, setCopied] = useState(false);

  const handleFilesSelected = async (incoming: FileList | File[]) => {
    const file = Array.from(incoming)[0];
    if (!file) return;

    try {
      setErrorMessage(null);
      const inspected = await inspectPDFFile(file);
      setPdfItem(inspected);
      setOcrResult(null);
      setActiveTab('all');
      setRangeExpression(inspected.pageCount > 1 ? `1-${Math.min(2, inspected.pageCount)}` : '1');
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'This file is unreadable or not a valid PDF document.';
      setErrorMessage(msg);
      onToast('error', msg);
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

  const handleRunOCR = async () => {
    if (!pdfItem) return;

    try {
      setErrorMessage(null);
      setOcrResult(null);
      setIsProcessing(true);
      setProgress({ percent: 3, status: 'Starting local OCR engine...' });

      const res = await extractTextFromPDFWithOCR(
        pdfItem.file,
        {
          language,
          pageSelection,
          rangeExpression,
          totalPages: pdfItem.pageCount,
        },
        (p) => setProgress(p)
      );

      setOcrResult(res);
      setActiveTab('all');
      onToast(
        'success',
        `OCR complete across ${res.pages.length} ${
          res.pages.length === 1 ? 'page' : 'pages'
        }!`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to extract text from this PDF document.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const activeText =
    !ocrResult
      ? ''
      : activeTab === 'all'
      ? ocrResult.combinedText
      : ocrResult.pages.find((p) => p.pageNumber === activeTab)?.text || '';

  const handleCopyText = async () => {
    if (!activeText) return;
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      onToast('success', 'Extracted text copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('error', 'Clipboard access denied. You can select and copy the text manually.');
    }
  };

  const handleDownloadTxt = () => {
    if (!ocrResult || !pdfItem) return;
    const base = stripPdfExtension(pdfItem.name);
    const suffix = activeTab === 'all' ? 'ocr-text' : `page-${activeTab}-ocr`;
    downloadTextFile(activeText, `${base}-${suffix}.txt`);
    onToast('success', `Downloaded ${base}-${suffix}.txt`);
  };

  const handleReset = () => {
    setPdfItem(null);
    setOcrResult(null);
    setErrorMessage(null);
    setActiveTab('all');
  };

  const wordCount = activeText.trim() ? activeText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="ocr-pdf-file-input"
          title="Drop your scanned PDF for OCR"
          subtitle="Extract editable text locally in your browser — supports English and Hindi"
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

          {/* Language Selector */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <Languages className="w-4 h-4 text-indigo-500" />
              Recognition Language
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLanguage(opt.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      active
                        ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/40 shadow-sm'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {opt.label}
                      </span>
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {opt.native}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Page Range Option */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Pages to Scan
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
                  All Pages ({pdfItem.pageCount})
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
              <div className="space-y-1.5">
                <label
                  htmlFor="ocr-range-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  Page Range (1–{pdfItem.pageCount})
                </label>
                <input
                  id="ocr-range-input"
                  type="text"
                  value={rangeExpression}
                  onChange={(e) => setRangeExpression(e.target.value)}
                  placeholder="1-2"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl px-3.5 py-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              OCR runs locally in your browser using WebAssembly (Tesseract.js). Your PDF is never uploaded to any external server.
            </span>
          </div>

          {/* Action Button */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              id="ocr-pdf-action-button"
              onClick={handleRunOCR}
              disabled={isProcessing}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <ScanText className="w-5 h-5" />
              <span>{isProcessing ? 'Recognizing Text...' : 'Extract Text with OCR'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Clear Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 flex items-start gap-3 text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">OCR Error</p>
            <p className="mt-0.5 opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      <ToolProgressBar
        isProcessing={isProcessing}
        percent={progress.percent}
        status={progress.status}
      />

      {/* Readable Extracted Text Panel */}
      {ocrResult && (
        <div
          id="ocr-result-panel"
          className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-200 dark:border-emerald-800/80 p-5 sm:p-7 shadow-lg space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Extracted Text
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {ocrResult.pages.length} {ocrResult.pages.length === 1 ? 'page' : 'pages'} scanned •{' '}
                {wordCount} words • {activeText.length} chars • Avg confidence:{' '}
                {ocrResult.averageConfidence}%
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="ocr-copy-text-button"
                onClick={handleCopyText}
                className="px-4 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>

              <button
                type="button"
                id="ocr-download-txt-button"
                onClick={handleDownloadTxt}
                className="px-5 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download TXT</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New PDF</span>
              </button>
            </div>
          </div>

          {/* Page Tabs when multiple pages scanned */}
          {ocrResult.pages.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  activeTab === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All Pages
              </button>
              {ocrResult.pages.map((p) => (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => setActiveTab(p.pageNumber)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    activeTab === p.pageNumber
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Page {p.pageNumber} ({p.confidence}%)
                </button>
              ))}
            </div>
          )}

          {/* Readable Text Area */}
          <textarea
            id="ocr-extracted-textarea"
            readOnly
            value={activeText || 'No readable text was detected on the selected page(s).'}
            rows={12}
            className="w-full rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-100 font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-y"
          />
        </div>
      )}
    </div>
  );
};
