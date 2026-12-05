import React from 'react';
import { ArrowRight, ShieldCheck, Wrench } from 'lucide-react';
import { PDFToolId } from '../../types';
import { PDF_TOOLS } from './toolRegistry';

interface PDFToolsSectionProps {
  onSelectTool: (toolId: PDFToolId) => void;
}

export const PDFToolsSection: React.FC<PDFToolsSectionProps> = ({ onSelectTool }) => {
  return (
    <section
      id="pdf-tools"
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/30 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-4">
            <Wrench className="w-3.5 h-3.5" />
            <span>Complete PDF Suite</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            PDF Tools
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-3 font-normal leading-relaxed">
            Merge, compress, split, convert, rotate, watermark, protect, number, delete, organize, sign, and OCR PDFs — 100% locally in your browser with zero file uploads.
          </p>
        </div>

        {/* 7-Tool Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {PDF_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                id={`tool-card-${tool.id}`}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className="group text-left relative bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-lg hover:shadow-indigo-500/10 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all duration-200 flex flex-col justify-between cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${tool.gradient} text-white flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200/70 dark:border-emerald-800/60">
                      <ShieldCheck className="w-3 h-3" />
                      Local
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors mb-2">
                    {tool.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <span>Open {tool.title}</span>
                  <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
