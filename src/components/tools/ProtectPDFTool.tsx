import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PDFFileItem, ToastMessage, ToolOutputFile } from '../../types';
import { formatBytes } from '../../utils/imageProcessor';
import {
  createSamplePDFFile,
  inspectPDFFile,
  protectPDF,
  stripPdfExtension,
  triggerDownload,
} from '../../utils/pdfTools';
import { PDFDropzone } from './PDFDropzone';
import { ToolProgressBar, ToolResultCard } from './ToolShell';

interface ProtectPDFToolProps {
  onToast: (type: ToastMessage['type'], message: string) => void;
}

function getPasswordStrength(password: string): {
  label: string;
  color: string;
  width: string;
} {
  if (!password) return { label: '', color: 'bg-slate-300', width: '0%' };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { label: 'Weak', color: 'bg-rose-500', width: '25%' };
  if (score <= 3) return { label: 'Medium', color: 'bg-amber-500', width: '60%' };
  return { label: 'Strong', color: 'bg-emerald-500', width: '100%' };
}

export const ProtectPDFTool: React.FC<ProtectPDFToolProps> = ({ onToast }) => {
  const [pdfItem, setPdfItem] = useState<PDFFileItem | null>(null);
  const [userPassword, setUserPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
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
      setOutputName(`${stripPdfExtension(inspected.name)}-protected`);
      onToast('success', `Loaded "${inspected.name}" (${inspected.pageCount} pages)`);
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

  const handleProtect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfItem) return;

    if (!userPassword.trim()) {
      onToast('warning', 'Please enter a password to encrypt the PDF.');
      return;
    }

    if (userPassword !== confirmPassword) {
      onToast('error', 'Passwords do not match. Please verify both password fields.');
      return;
    }

    try {
      setIsProcessing(true);
      setProgress({ percent: 15, status: 'Initializing AES-256 encryption...' });

      if (result) {
        URL.revokeObjectURL(result.url);
        setResult(null);
      }

      const out = await protectPDF(
        pdfItem.file,
        {
          userPassword,
          ownerPassword,
          allowPrinting,
          allowCopying,
          allowModifying,
          outputFileName: outputName,
        },
        (percent, status) => setProgress({ percent, status })
      );

      setResult(out);
      triggerDownload(out.url, out.fileName);
      onToast('success', 'PDF encrypted with AES-256 and downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to protect PDF.');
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
    setUserPassword('');
    setConfirmPassword('');
    setOwnerPassword('');
    setOutputName('');
  };

  const strength = getPasswordStrength(userPassword);
  const passwordsMismatch = confirmPassword.length > 0 && userPassword !== confirmPassword;

  return (
    <div className="space-y-6">
      {!pdfItem ? (
        <PDFDropzone
          inputId="protect-pdf-file-input"
          title="Drop your PDF to password-protect"
          subtitle="Real AES-256 encryption runs locally in your browser — your password never leaves your device"
          buttonLabel="Choose PDF"
          isLoadingSample={isLoadingSample}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <form
          onSubmit={handleProtect}
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-6"
        >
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

          {/* Password Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="protect-user-password"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
              >
                <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                Open Password (Required)
              </label>
              <div className="relative">
                <input
                  id="protect-user-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Enter password to open PDF"
                  autoComplete="new-password"
                  required
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl pl-4 pr-11 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {userPassword && (
                <div className="space-y-1 pt-1">
                  <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${strength.color} transition-all duration-300`}
                      style={{ width: strength.width }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Strength: <span className="text-slate-700 dark:text-slate-200">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="protect-confirm-password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
              >
                Confirm Open Password
              </label>
              <input
                id="protect-confirm-password"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                required
                className={`w-full bg-slate-50 dark:bg-slate-800 border rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:outline-none ${
                  passwordsMismatch
                    ? 'border-rose-500 text-rose-700 dark:text-rose-300 focus:ring-rose-500'
                    : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-indigo-500'
                }`}
              />
              {passwordsMismatch && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Passwords do not match
                </p>
              )}
            </div>
          </div>

          {/* Optional Owner Password + Permissions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div className="space-y-1.5">
              <label
                htmlFor="protect-owner-password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
              >
                Owner Password (Optional)
              </label>
              <input
                id="protect-owner-password"
                type={showPasswords ? 'text' : 'password'}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Leave blank to reuse open password"
                autoComplete="new-password"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Owner password grants unrestricted access even when user permissions are locked.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Document Permissions
              </p>
              <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5">
                <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPrinting}
                    onChange={(e) => setAllowPrinting(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                  />
                  <span>Allow Printing</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowCopying}
                    onChange={(e) => setAllowCopying(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                  />
                  <span>Allow Copying Text & Graphics</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowModifying}
                    onChange={(e) => setAllowModifying(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                  />
                  <span>Allow Editing & Annotations</span>
                </label>
              </div>
            </div>
          </div>

          {/* AES-256 Privacy Note + Submit */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <label
                htmlFor="protect-output-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Output File Name
              </label>
              <div className="flex items-center">
                <input
                  id="protect-output-name"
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
              type="submit"
              id="protect-pdf-action-button"
              disabled={isProcessing || !userPassword || passwordsMismatch}
              className="w-full sm:w-auto px-7 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
            >
              <Lock className="w-5 h-5" />
              <span>{isProcessing ? 'Encrypting PDF...' : 'Protect PDF (AES-256)'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl px-3.5 py-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Encrypted locally using ISO 32000-2 AES-256 encryption. Make sure to save your password — it cannot be recovered.
            </span>
          </div>
        </form>
      )}

      <ToolProgressBar
        isProcessing={isProcessing}
        percent={progress.percent}
        status={progress.status}
      />

      {result && (
        <ToolResultCard
          output={result}
          headline="PDF Password-Protected!"
          subtitle="Your document is encrypted with AES-256 and requires the password to open."
          onReset={handleReset}
          resetLabel="Protect Another PDF"
        />
      )}
    </div>
  );
};
