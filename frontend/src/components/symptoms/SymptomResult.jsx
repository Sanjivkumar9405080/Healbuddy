import React from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
  AlertCircle,
  HeartHandshake,
  ArrowRight,
  RefreshCw,
  PhoneCall,
  CheckCircle2,
  Sparkles,
  Info
} from 'lucide-react';

const SymptomResult = ({ analysisData, onNewAnalysis }) => {
  if (!analysisData) return null;

  const {
    symptoms = [],
    preferredLanguage = 'English',
    isEmergency = false,
    emergencyFlags = [],
    analysisResult = {}
  } = analysisData;

  const {
    symptomSummary = '',
    possibleCauses = [],
    severityAssessment = {},
    warningSigns = [],
    selfCare = [],
    recommendedNextSteps = '',
    medicalEvaluationAdvisable = '',
    disclaimer = ''
  } = analysisResult;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      
      {/* 1. Emergency Alert Banner (if triggered) */}
      {isEmergency && (
        <div className="rounded-3xl bg-gradient-to-r from-rose-600 via-rose-700 to-red-800 p-6 sm:p-7 text-white shadow-xl space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner">
              <AlertTriangle className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">
                URGENT TRIAGE WARNING: Immediate Medical Attention Recommended
              </h3>
              <p className="text-xs sm:text-sm text-rose-100 mt-1 leading-relaxed">
                Your reported profile contains symptoms that can be associated with acute emergency medical events.
              </p>
            </div>
          </div>

          {emergencyFlags.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-black/20 border border-white/20 space-y-1.5 text-xs">
              <span className="font-bold text-rose-200">Flagged Emergency Indicators:</span>
              <ul className="list-disc list-inside space-y-1 text-white font-semibold">
                {emergencyFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <a
              href="tel:911"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-black text-rose-900 bg-white hover:bg-slate-50 rounded-xl shadow-lg transition-transform hover:scale-105"
            >
              <PhoneCall className="w-4 h-4 text-rose-600" />
              <span>Call Local Emergency Services (911 / 112)</span>
            </a>
          </div>
        </div>
      )}

      {/* 2. Top Summary Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              AI Clinical Synthesis
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200">
              {preferredLanguage}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
              severityAssessment.level === 'Severe' || isEmergency
                ? 'bg-rose-100 text-rose-800'
                : severityAssessment.level === 'Moderate'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}>
              Assessed Severity: {severityAssessment.level || 'Moderate'}
            </span>
          </div>

          <button
            type="button"
            onClick={onNewAnalysis}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Analyze Other Symptoms</span>
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-xl font-black text-slate-900 tracking-tight">
            Symptom Summary
          </h3>
          <p className="text-sm text-slate-700 leading-relaxed font-medium">
            {symptomSummary || 'Analysis generated based on reported symptoms and medical history.'}
          </p>
        </div>

        {severityAssessment.reasoning && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-800 font-semibold block mb-0.5">Clinical Severity Reasoning:</strong>
            {severityAssessment.reasoning}
          </div>
        )}
      </div>

      {/* 3. Possible Explanations (Educational differential) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-5">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-brand-600" />
            Possible Explanations to Discuss with a Doctor
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            These are informational correlations, not confirmed diagnoses. A doctor will conduct clinical exams and laboratory tests.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {possibleCauses.map((item, idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5 hover:border-brand-200 hover:bg-brand-50/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">
                  {item.condition}
                </h4>
                <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                  {item.likelihood || 'Consider'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {item.explanation}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Warning Signs & Red Flags */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-500" />
            Warning Signs & Red Flags to Watch
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Seek urgent or emergency care immediately if you notice any of these signs
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {warningSigns.map((sign, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100 flex items-start gap-2.5 text-xs font-semibold text-rose-900"
            >
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{sign}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Supportive Self-Care & Recommended Next Steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Self-Care */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-healTeal-600" />
            Supportive Self-Care Measures
          </h3>
          <p className="text-xs text-slate-500">
            General non-pharmaceutical recommendations for comfort
          </p>

          <div className="space-y-2.5 pt-1">
            {selfCare.map((tip, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-healTeal-600 shrink-0 mt-0.5" />
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Next Steps */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <ArrowRight className="w-5 h-5 text-indigo-600" />
              Recommended Next Steps
            </h3>
            
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-xs text-indigo-950 font-medium leading-relaxed">
              {recommendedNextSteps || 'Monitor progression and schedule a consultation with your primary doctor.'}
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-700 space-y-1">
              <span className="font-bold text-slate-800">Medical Evaluation Advisability:</span>
              <p className="text-slate-600 font-medium">{medicalEvaluationAdvisable}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onNewAnalysis}
              className="w-full py-3 px-4 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Start New Symptom Analysis</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6. Medical Disclaimer */}
      <div className="p-5 rounded-2xl bg-slate-100/80 border border-slate-200 text-xs text-slate-500 leading-relaxed space-y-1">
        <p className="font-bold text-slate-700 flex items-center gap-1.5">
          <Info className="w-4 h-4 text-slate-500 shrink-0" /> Clinical Disclaimer:
        </p>
        <p>
          {disclaimer ||
            'HealBuddy AI is an informational symptom checker and educational aid. It does not provide medical diagnoses, treatment plans, or prescriptions. Always consult a physician or licensed healthcare provider for clinical evaluation.'}
        </p>
      </div>

    </div>
  );
};

export default SymptomResult;
