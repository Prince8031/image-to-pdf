import React from 'react';
import { UploadCloud, SlidersHorizontal, Download, ArrowRight } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      step: '01',
      title: 'Upload Images',
      description:
        'Drop your JPG, PNG, or WEBP images directly into the browser or select them from your files.',
      icon: UploadCloud,
      color: 'from-blue-500 to-indigo-600',
    },
    {
      step: '02',
      title: 'Arrange & Customize',
      description:
        'Drag cards to set exact page order, rotate individual pages, select page sizes (A4, Letter, etc.), and adjust margins.',
      icon: SlidersHorizontal,
      color: 'from-indigo-600 to-violet-600',
    },
    {
      step: '03',
      title: 'Convert & Download',
      description:
        'Click Convert to synthesize your high-resolution document locally and download your clean PDF instantly.',
      icon: Download,
      color: 'from-violet-600 to-purple-600',
    },
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            How It Works
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-3 font-normal">
            Three simple steps to transform photos, scans, and graphic designs into a polished PDF.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm flex flex-col hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
              >
                {/* Step indicator */}
                <div className="flex items-center justify-between mb-6">
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${item.color} text-white flex items-center justify-center shadow-md`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-slate-200 dark:text-slate-800 font-mono">
                    {item.step}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>

                {index < steps.length - 1 && (
                  <div
                    className="hidden md:block absolute -right-4 top-1/2 -translate-y-1/2 z-10 text-slate-300 dark:text-slate-700"
                    aria-hidden="true"
                  >
                    <ArrowRight className="w-6 h-6" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
