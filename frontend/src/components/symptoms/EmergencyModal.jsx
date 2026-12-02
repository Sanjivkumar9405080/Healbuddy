import React from 'react';
import { AlertTriangle, PhoneCall, X, ShieldAlert, ArrowRight } from 'lucide-react';

const EmergencyModal = ({ isOpen, onClose, onAcknowledge, detectedFlags = [] }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border-2 border-rose-500 overflow-hidden">
        {/* Urgent Header */}
        <div className="bg-gradient-to-r from-rose-600 to-red-700 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
              <AlertTriangle className="w-6 h-6 text-white animate-bounce" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">
                CRITICAL EMERGENCY WARNING
              </h3>
              <p className="text-xs text-rose-100">
                Potential urgent medical condition detected
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-rose-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              Your reported symptoms contain emergency indicators:
            </p>
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
              {detectedFlags.length > 0 ? (
                detectedFlags.map((flag, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs font-bold text-rose-800">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{flag}</span>
                  </div>
                ))
              ) : (
                <div className="flex items-start gap-2 text-xs font-bold text-rose-800">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>Acute symptom red flag requiring immediate physician triage</span>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 space-y-2 leading-relaxed">
            <p className="font-bold text-slate-900">
              Do not wait for AI analysis or schedule routine visits when experiencing emergency symptoms.
            </p>
            <p>
              Conditions like heart attacks, respiratory arrest, pulmonary embolism, anaphylaxis, or stroke require immediate emergency interventions.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2">
            <a
              href="tel:911"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 text-sm font-extrabold text-white bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-700 hover:to-red-800 rounded-xl shadow-lg shadow-rose-600/25 transition-all text-center"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call Emergency Services (911 / 112)</span>
            </a>

            <button
              type="button"
              onClick={onAcknowledge}
              className="w-full py-2.5 px-4 text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            >
              I understand the risks, proceed with informational review
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmergencyModal;
