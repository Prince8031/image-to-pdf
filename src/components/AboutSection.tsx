import React from 'react';
import { Cpu, LayoutGrid, Sparkles, CheckCircle } from 'lucide-react';

export const AboutSection: React.FC = () => {
  return (
    <section id="about" className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Modern Client-Side Utility</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
              Simple, Fast and Private
            </h2>

            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              ImageToPDF was built to solve a simple yet persistent frustration: converting batches of images into high-quality PDFs without installing bulky desktop software, registering for subscription services, or uploading confidential personal documents to unknown remote servers.
            </p>

            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              By harnessing the native HTML5 Canvas API and client-side jsPDF rendering, ImageToPDF offers lightning-fast document generation directly inside any modern web browser — whether you are preparing homework submissions, tax invoices, receipt scans, or portfolio lookbooks.
            </p>

            <div className="space-y-3 pt-2">
              {[
                'Smart aspect-ratio preservation with zero image distortion',
                'Comprehensive support for A4, Letter, Legal, and original resolutions',
                'Memory-safe downscaling designed to prevent mobile tab crashes',
                'Adaptive layout supporting smartphone, tablet, and desktop viewports',
              ].map((text, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <CheckCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Graphical feature showcase */}
          <div className="bg-gradient-to-tr from-slate-100 to-indigo-50 dark:from-slate-800/60 dark:to-indigo-950/40 p-8 sm:p-10 rounded-3xl border border-slate-200 dark:border-slate-700/80 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                  <Cpu className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Pure Client-Side</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  100% computed via browser memory without remote network hops.
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-3">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Precision Layout</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Custom margins, page orientations, and image fitting algorithms.
                </p>
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">Browser Security</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px]">
                Active Sandbox
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
