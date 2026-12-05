import React from 'react';
import { FileText, Image as ImageIcon, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onNavigateHome: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigateHome, onNavigateSection }) => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-slate-100 dark:border-slate-800">
          {/* Logo & Slogan */}
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-2 group focus:outline-none cursor-pointer"
              aria-label="ImageToPDF"
            >
              <div className="relative w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-xs">
                <FileText className="w-4 h-4 text-white absolute translate-x-[-1px] translate-y-[-1px]" />
                <ImageIcon className="w-2.5 h-2.5 text-amber-300 absolute translate-x-[3px] translate-y-[3px]" />
              </div>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                Image<span className="text-indigo-600 dark:text-indigo-400">ToPDF</span>
              </span>
            </button>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Convert images and edit PDFs quickly and securely.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <button
              onClick={onNavigateHome}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              onClick={() => onNavigateSection('pdf-tools')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              PDF Tools
            </button>
            <button
              onClick={() => onNavigateSection('how-it-works')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button
              onClick={() => onNavigateSection('about')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              onClick={() => onNavigateSection('privacy')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Privacy
            </button>
          </nav>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 dark:text-slate-500">
          <p>© 2026 ImageToPDF. All rights reserved.</p>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Client-Side Local Processing • No Cloud Tracking</span>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 text-center">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-slate-500 dark:text-slate-400">
            Prepared by{' '}
            <span className="font-bold text-slate-900 dark:text-white">
              Prince Kumar
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
};
