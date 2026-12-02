import React from 'react';
import { Calendar, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const WelcomeBanner = () => {
  const { user } = useAuth();

  // Current date formatted in a clinical, easy-to-read style
  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-brand-700 via-brand-800 to-healTeal-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
      {/* Background subtle mesh grid pattern */}
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
        
        {/* Left: User Avatar & Welcome Text */}
        <div className="flex items-start sm:items-center gap-4 sm:gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white font-extrabold text-2xl sm:text-3xl flex items-center justify-center shrink-0 shadow-inner">
            {user?.fullName?.charAt(0) || 'U'}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-healTeal-300" />
                Active Health Profile
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-healTeal-500/30 text-healTeal-200 text-[11px] font-medium flex items-center gap-1 border border-healTeal-400/30">
                <Globe2 className="w-3 h-3" />
                {user?.preferredLanguage || 'English'}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Good day, {user?.fullName || 'Patient'}!
            </h2>

            <p className="text-slate-200 text-xs sm:text-sm max-w-xl leading-relaxed">
              Your personal AI health analyzer is ready. Monitor your daily vitals, review abnormal
              ranges, and prepare questions for your next physician consultation.
            </p>
          </div>
        </div>

        {/* Right: Date Badge & Quick Status */}
        <div className="flex flex-col sm:items-end justify-center shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-white/15">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-white">
            <Calendar className="w-4 h-4 text-healTeal-300" />
            <span>{todayFormatted}</span>
          </div>
          <span className="text-[11px] text-slate-300 mt-2 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-healTeal-300" />
            Access-Controlled Health Records
          </span>
        </div>

      </div>
    </div>
  );
};

export default WelcomeBanner;
