import React from 'react';
import { ShieldCheck, UserCheck, Zap, Lock, HardDrive } from 'lucide-react';

export const PrivacySection: React.FC = () => {
  const highlights = [
    {
      title: 'No Account Required',
      description: 'Start converting immediately without passwords, emails, or sign-up forms.',
      icon: UserCheck,
    },
    {
      title: 'No Server Uploads',
      description: 'Images never leave your machine; all encoding happens in your browser RAM.',
      icon: Lock,
    },
    {
      title: 'Instant Fast Processing',
      description: 'Zero network latency or cloud queue times for large documents.',
      icon: Zap,
    },
    {
      title: '100% Privacy Friendly',
      description: 'Safe for sensitive business contracts, medical documents, and personal IDs.',
      icon: HardDrive,
    },
  ];

  return (
    <section id="privacy" className="py-16 sm:py-24 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 rounded-3xl p-8 sm:p-12 lg:p-16 text-white shadow-2xl relative overflow-hidden">
          {/* Decorative glows */}
          <div
            className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/20 blur-3xl rounded-full pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold mb-6">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Zero Knowledge Architecture</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-4">
              Your Privacy Matters
            </h2>

            {/* Prominent exact privacy guarantee */}
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-100 text-sm sm:text-base font-semibold flex items-center gap-3 mb-8 shadow-inner">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 shrink-0" />
              <span>Your images are processed locally in your browser and are not uploaded to our server.</span>
            </div>

            <p className="text-base sm:text-lg text-slate-300 mb-10 leading-relaxed font-normal">
              ImageToPDF processes images directly inside your browser. Your files, documents, and personal photos are <span className="text-emerald-400 font-semibold underline decoration-emerald-400/40">never uploaded to any remote server or cloud service</span>. Everything stays strictly on your local device.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/30">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white flex items-center gap-1.5">
                        <span className="text-emerald-400">✓</span> {item.title}
                      </h4>
                      <p className="text-xs text-slate-300 mt-1 leading-normal">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
