import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  ImagePlus,
  Move,
  PenTool,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import { PageThumbnail, renderPDFThumbnails } from '../../utils/pdfRenderer';
import {
  createSamplePDFFile,
  inspectPDFFile,
  signPDF,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface SignPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

type SignatureMode = 'draw' | 'type' | 'upload';
type SignPageScope = 'current' | 'all' | 'last' | 'range';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  width: number;
}

const INK_COLORS = [
  { hex: '#0f172a', label: 'Ink Black' },
  { hex: '#1d4ed8', label: 'Royal Blue' },
  { hex: '#4338ca', label: 'Indigo' },
  { hex: '#b91c1c', label: 'Crimson' },
];

const TYPED_STYLES = [
  { id: 'cursive', label: 'Script', fontCss: 'italic 64px "Brush Script MT", "Segoe Script", "Apple Chancery", cursive' },
  { id: 'serif', label: 'Classic', fontCss: 'italic 54px Georgia, "Times New Roman", serif' },
  { id: 'modern', label: 'Modern', fontCss: '600 48px "Plus Jakarta Sans", system-ui, sans-serif' },
  { id: 'mono', label: 'Stamp', fontCss: '700 42px "JetBrains Mono", monospace' },
];

/**
 * Convert a base64 PNG data URL into Uint8Array bytes
 */
function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Render typed signature string onto a transparent tightly-cropped PNG data URL
 */
function renderTypedSignatureDataUrl(text: string, fontCss: string, color: string): string | null {
  const clean = text.trim();
  if (!clean) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontCss;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Fit long names cleanly inside the 840px width
  const metrics = ctx.measureText(clean);
  if (metrics.width > 820) {
    const scale = 820 / metrics.width;
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.fillText(clean, 0, 0);
    ctx.restore();
  } else {
    ctx.fillText(clean, canvas.width / 2, canvas.height / 2);
  }

  return canvas.toDataURL('image/png');
}

export const SignPDFTool: React.FC<SignPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [previewPage, setPreviewPage] = useState(1);

  // Signature Creation State
  const [sigMode, setSigMode] = useState<SignatureMode>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState(3.5);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [typedName, setTypedName] = useState('');
  const [typedStyleId, setTypedStyleId] = useState(TYPED_STYLES[0].id);
  const [uploadedSigDataUrl, setUploadedSigDataUrl] = useState<string | null>(null);
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  // Placement & Scope State (normalized 0..1 relative to page preview container)
  const [xRatio, setXRatio] = useState(0.58);
  const [yRatio, setYRatio] = useState(0.8);
  const [widthRatio, setWidthRatio] = useState(0.32);
  const [pageScope, setPageScope] = useState<SignPageScope>('current');
  const [rangeExpression, setRangeExpression] = useState('1');
  const [outputName, setOutputName] = useState('');

  // Processing & UI state
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, status: '' });
  const [result, setResult] = useState<ToolOutputFile | null>(null);

  // Refs for draw pad & drag stage
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragMetaRef = useRef<{
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    initXRatio: number;
    initYRatio: number;
    initWidthRatio: number;
  } | null>(null);
  const sigUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  // Redraw signature pad whenever strokes change
  const redrawPad = useCallback((allStrokes: Stroke[], activeStroke?: Stroke | null) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const toDraw = activeStroke ? [...allStrokes, activeStroke] : allStrokes;

    toDraw.forEach((stroke) => {
      if (stroke.points.length === 0) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
    });
  }, []);

  useEffect(() => {
    if (sigMode === 'draw') {
      redrawPad(strokes);
      if (strokes.length > 0 && drawCanvasRef.current) {
        setSignatureDataUrl(drawCanvasRef.current.toDataURL('image/png'));
      } else {
        setSignatureDataUrl(null);
      }
    }
  }, [sigMode, strokes, redrawPad]);

  useEffect(() => {
    if (sigMode === 'type') {
      const style = TYPED_STYLES.find((s) => s.id === typedStyleId) || TYPED_STYLES[0];
      const url = renderTypedSignatureDataUrl(typedName, style.fontCss, inkColor);
      setSignatureDataUrl(url);
    }
  }, [sigMode, typedName, typedStyleId, inkColor]);

  useEffect(() => {
    if (sigMode === 'upload') {
      setSignatureDataUrl(uploadedSigDataUrl);
    }
  }, [sigMode, uploadedSigDataUrl]);

  // Drawing pointer handlers
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasCoords(e);
    const stroke: Stroke = { points: [pt], color: inkColor, width: strokeWidth };
    currentStrokeRef.current = stroke;
    redrawPad(strokes, stroke);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    const pt = getCanvasCoords(e);
    currentStrokeRef.current.points.push(pt);
    redrawPad(strokes, currentStrokeRef.current);
  };

  const handlePadPointerUp = () => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  // Upload signature image handler
  const handleSignatureImageUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      onToast('error', 'Please upload a PNG, JPG, or WEBP signature image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 700;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        if (removeWhiteBg) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) {
              data[i + 3] = 0;
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const pngUrl = canvas.toDataURL('image/png');
        setUploadedSigDataUrl(pngUrl);
        setSigMode('upload');
        onToast('success', 'Signature image loaded!');
      };
      img.onerror = () => onToast('error', 'Could not read signature image.');
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Interactive Stage drag/resize handlers (mouse + touch)
  const startStageDrag = (e: React.PointerEvent, type: 'move' | 'resize') => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      initXRatio: xRatio,
      initYRatio: yRatio,
      initWidthRatio: widthRatio,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const meta = dragMetaRef.current;
    const stage = stageRef.current;
    if (!meta || !stage) return;

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - meta.startX) / rect.width;
    const dy = (e.clientY - meta.startY) / rect.height;

    if (meta.type === 'move') {
      setXRatio(Math.max(0.02, Math.min(1 - widthRatio - 0.02, meta.initXRatio + dx)));
      setYRatio(Math.max(0.02, Math.min(0.92, meta.initYRatio + dy)));
    } else {
      setWidthRatio(Math.max(0.12, Math.min(0.85, meta.initWidthRatio + dx)));
    }
  };

  const endStageDrag = () => {
    dragMetaRef.current = null;
  };

  const applyPresetPlacement = (preset: 'br' | 'bl' | 'bc' | 'center') => {
    if (preset === 'br') {
      setXRatio(Math.max(0.05, 0.94 - widthRatio));
      setYRatio(0.82);
    } else if (preset === 'bl') {
      setXRatio(0.06);
      setYRatio(0.82);
    } else if (preset === 'bc') {
      setXRatio(Math.max(0.05, (1 - widthRatio) / 2));
      setYRatio(0.82);
    } else {
      setXRatio(Math.max(0.05, (1 - widthRatio) / 2));
      setYRatio(0.45);
    }
  };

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
      setPreviewPage(1);
      setRangeExpression(`1-${inspected.pageCount}`);
      setOutputName(`${stripPdfExtension(inspected.name)}-signed`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);

      renderPDFThumbnails(file, { maxPages: 25, targetWidth: 420 })
        .then(({ thumbnails: thumbs }) => setThumbnails(thumbs))
        .catch(() => setThumbnails([]));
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

  const handleSignPDF = async () => {
    if (!pdfItem) return;
    if (!signatureDataUrl) {
      onToast('warning', 'Please draw, type, or upload a signature first.');
      return;
    }

    try {
      setIsProcessing(true);
      setProgress({ percent: 10, status: 'Preparing signature...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const sigBytes = dataUrlToUint8Array(signatureDataUrl);
      const out = await signPDF(
        pdfItem.file,
        {
          signaturePngBytes: sigBytes,
          xRatio,
          yRatio,
          widthRatio,
          pageSelection: pageScope,
          currentPage: previewPage,
          rangeExpression,
          outputFileName: outputName,
        },
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', 'PDF signed and downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to sign PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetAll = () => {
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setPdfItem(null);
    setThumbnails([]);
    setPreviewPage(1);
    setOutputName('');
  };

  const currentThumb = thumbnails.find((t) => t.pageNumber === previewPage);

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="sign-pdf-file-input"
          title="Drop your PDF to sign"
          subtitle="Draw, type, or upload a signature and place it anywhere on your PDF pages"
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
              onClick={handleResetAll}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Change File</span>
            </button>
          </div>

          {/* 2-Column Layout: Left = Create Signature + Scope | Right = Interactive Placement Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Signature Builder */}
            <div className="lg:col-span-6 space-y-5">
              {/* Mode Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                {(
                  [
                    { id: 'draw', label: 'Draw', icon: PenTool },
                    { id: 'type', label: 'Type', icon: Type },
                    { id: 'upload', label: 'Upload', icon: ImagePlus },
                  ] as const
                ).map((tab) => {
                  const TabIcon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSigMode(tab.id)}
                      className={`py-2 px-2.5 text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        sigMode === tab.id
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <TabIcon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* DRAW MODE */}
              {sigMode === 'draw' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {INK_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setInkColor(c.hex)}
                          title={c.label}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                            inkColor === c.hex
                              ? 'scale-110 border-indigo-500 ring-2 ring-indigo-500/30'
                              : 'border-white dark:border-slate-700'
                          }`}
                          style={{ backgroundColor: c.hex }}
                          aria-label={c.label}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        Pen
                        <input
                          type="range"
                          min={1.5}
                          max={7}
                          step={0.5}
                          value={strokeWidth}
                          onChange={(e) => setStrokeWidth(Number(e.target.value))}
                          className="w-16 accent-indigo-600 cursor-pointer"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                        disabled={strokes.length === 0}
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 disabled:opacity-40 cursor-pointer"
                        title="Undo stroke"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setStrokes([])}
                        disabled={strokes.length === 0}
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                        title="Clear signature pad"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="relative rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white overflow-hidden">
                    <canvas
                      ref={drawCanvasRef}
                      width={640}
                      height={220}
                      onPointerDown={handlePadPointerDown}
                      onPointerMove={handlePadPointerMove}
                      onPointerUp={handlePadPointerUp}
                      onPointerCancel={handlePadPointerUp}
                      className="w-full h-44 touch-none cursor-crosshair block"
                    />
                    {strokes.length === 0 && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                        Draw your signature here using mouse or touch
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TYPE MODE */}
              {sigMode === 'type' && (
                <div className="space-y-3">
                  <input
                    id="sign-type-input"
                    type="text"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Type your full name..."
                    maxLength={45}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase text-slate-500">Ink:</span>
                    {INK_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setInkColor(c.hex)}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          inkColor === c.hex ? 'scale-110 border-indigo-500' : 'border-white dark:border-slate-700'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        aria-label={c.label}
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {TYPED_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTypedStyleId(st.id)}
                        className={`p-3 rounded-xl border text-center bg-white transition-all cursor-pointer ${
                          typedStyleId === st.id
                            ? 'border-indigo-600 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span
                          className="block truncate text-lg"
                          style={{
                            color: inkColor,
                            fontFamily:
                              st.id === 'cursive'
                                ? '"Brush Script MT", "Segoe Script", cursive'
                                : st.id === 'serif'
                                ? 'Georgia, serif'
                                : st.id === 'mono'
                                ? '"JetBrains Mono", monospace'
                                : 'inherit',
                            fontStyle: st.id === 'cursive' || st.id === 'serif' ? 'italic' : 'normal',
                            fontWeight: st.id === 'modern' || st.id === 'mono' ? 700 : 400,
                          }}
                        >
                          {typedName || 'Prince Kumar'}
                        </span>
                        <span className="block text-[10px] font-bold text-slate-400 uppercase mt-1">
                          {st.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* UPLOAD MODE */}
              {sigMode === 'upload' && (
                <div className="space-y-3">
                  <input
                    ref={sigUploadInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSignatureImageUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => sigUploadInputRef.current?.click()}
                    className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-7 h-7 text-indigo-500" />
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      Upload Signature Image (PNG, JPG, WEBP)
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Transparent PNGs or white-background scans work best
                    </span>
                  </button>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeWhiteBg}
                      onChange={(e) => setRemoveWhiteBg(e.target.checked)}
                      className="rounded accent-indigo-600 cursor-pointer"
                    />
                    <span>Automatically remove white background on upload</span>
                  </label>
                </div>
              )}

              {/* Size & Quick Placement Controls */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 p-4 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span>Signature Width</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                      {Math.round(widthRatio * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.14}
                    max={0.75}
                    step={0.02}
                    value={widthRatio}
                    onChange={(e) => setWidthRatio(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Quick Placement
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'br', label: 'Bottom Right' },
                        { id: 'bl', label: 'Bottom Left' },
                        { id: 'bc', label: 'Bottom Center' },
                        { id: 'center', label: 'Center' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPresetPlacement(p.id)}
                        className="py-1.5 px-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Apply To Pages */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Apply Signature To
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {(
                    [
                      { id: 'current', label: `Page ${previewPage}` },
                      { id: 'last', label: 'Last Page' },
                      { id: 'all', label: 'All Pages' },
                      { id: 'range', label: 'Range' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPageScope(opt.id)}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg cursor-pointer transition-all ${
                        pageScope === opt.id
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {pageScope === 'range' && (
                  <input
                    type="text"
                    value={rangeExpression}
                    onChange={(e) => setRangeExpression(e.target.value)}
                    placeholder={`e.g. 1, ${pdfItem.pageCount}`}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* Right Column: Interactive PDF Placement Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5 text-indigo-500" />
                    Drag signature to position
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                      disabled={previewPage <= 1}
                      className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                      aria-label="Previous preview page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[11px] px-1">
                      {previewPage} / {pdfItem.pageCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPage((p) => Math.min(pdfItem.pageCount, p + 1))}
                      disabled={previewPage >= pdfItem.pageCount}
                      className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                      aria-label="Next preview page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Page Canvas Stage */}
                <div
                  ref={stageRef}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={endStageDrag}
                  onPointerCancel={endStageDrag}
                  className="relative mx-auto max-w-[340px] aspect-[210/297] bg-white rounded-xl shadow-md overflow-hidden border border-slate-200 select-none touch-none"
                >
                  {currentThumb ? (
                    <img
                      src={currentThumb.dataUrl}
                      alt={`Page ${previewPage}`}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs">
                      Page {previewPage}
                    </div>
                  )}

                  {/* Draggable & Resizable Signature Box */}
                  {signatureDataUrl && (
                    <div
                      onPointerDown={(e) => startStageDrag(e, 'move')}
                      style={{
                        left: `${xRatio * 100}%`,
                        top: `${yRatio * 100}%`,
                        width: `${widthRatio * 100}%`,
                      }}
                      className="absolute border-2 border-dashed border-indigo-600 bg-indigo-500/5 rounded-lg p-1 cursor-move touch-none group"
                    >
                      <img
                        src={signatureDataUrl}
                        alt="Signature placement preview"
                        className="w-full h-auto block pointer-events-none"
                      />
                      {/* Bottom-right corner resize handle */}
                      <div
                        onPointerDown={(e) => startStageDrag(e, 'resize')}
                        title="Drag to resize signature"
                        className="absolute -right-2 -bottom-2 w-4 h-4 rounded-full bg-indigo-600 border-2 border-white shadow cursor-nwse-resize"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Output Name + Sign Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="sign-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="sign-output-name"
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
              id="sign-pdf-action-button"
              onClick={handleSignPDF}
              disabled={isProcessing || !signatureDataUrl}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <PenTool className="w-5 h-5" />
              <span>{isProcessing ? 'Signing PDF...' : 'Apply Signature & Download'}</span>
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
          headline="PDF Signed Successfully!"
          subtitle="Your signed PDF has been generated locally and downloaded."
          onReset={handleResetAll}
          resetLabel="Sign Another PDF"
        />
      )}
    </div>
  );
};
