import React, { useState } from 'react';
import {
  Activity,
  History,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  HeartHandshake
} from 'lucide-react';
import SymptomForm from '../components/symptoms/SymptomForm';
import SymptomResult from '../components/symptoms/SymptomResult';
import EmergencyModal from '../components/symptoms/EmergencyModal';
import SymptomHistoryModal from '../components/symptoms/SymptomHistoryModal';
import HistoricalAnalysisCard from '../components/insights/HistoricalAnalysisCard';
import symptomService from '../services/symptomService';

// Client-side quick emergency scan (English, Hindi & Hinglish)
const quickCheckEmergency = (symptoms = [], additionalInfo = '') => {
  const emergencyKeywords = [
    /chest\s*pain/i,
    /pressure\s*in\s*chest/i,
    /cannot\s*breathe/i,
    /shortness\s*of\s*breath/i,
    /facial\s*droop/i,
    /sudden\s*weakness/i,
    /loss\s*of\s*consciousness/i,
    /fainted/i,
    /anaphylaxis/i,
    /throat\s*closing/i,
    /seene\s*mein\s*dard/i,
    /chhati\s*mein\s*dard/i,
    /saans\s*(lene\s*mein|nahi|phool)/i,
    /behosh/i,
    /lakwa/i,
    /सीने\s*में\s*दर्द/,
    /सांस\s*(लेने\s*में|फूल)/,
    /बेहोश/,
    /लकवा/
  ];
  const text = [...symptoms, additionalInfo].join(' ');
  return emergencyKeywords.some((regex) => regex.test(text));
};

const SymptomAnalyzer = () => {
  const [loading, setLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [historicalAnalysis, setHistoricalAnalysis] = useState(null);
  const [error, setError] = useState('');

  // Modals
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Triggered on Form Submit
  const handleFormSubmit = async (formData) => {
    setError('');

    // Pre-flight client-side emergency triage check
    if (quickCheckEmergency(formData.symptoms, formData.additionalInfo)) {
      setPendingSubmission(formData);
      setEmergencyModalOpen(true);
      return;
    }

    // Proceed with regular submission
    await executeAnalysis(formData);
  };

  const executeAnalysis = async (formData) => {
    setLoading(true);
    setError('');
    try {
      const response = await symptomService.analyzeSymptoms(formData);
      setAnalysisResult(response.data);
      setHistoricalAnalysis(response.historicalAnalysis || null);
    } catch (err) {
      console.error('Symptom analysis failed:', err);
      const msg =
        err.message ||
        err.data?.message ||
        'Unable to complete AI symptom analysis. Please review your entries and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // User acknowledged emergency modal and wishes to continue
  const handleAcknowledgeEmergency = async () => {
    setEmergencyModalOpen(false);
    if (pendingSubmission) {
      const dataToSubmit = pendingSubmission;
      setPendingSubmission(null);
      await executeAnalysis(dataToSubmit);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              AI Symptom Analyzer
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold border border-brand-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Gemini Clinical AI
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Clinical evaluation of reported symptoms, red flag detection, and physician discussion points.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHistoryModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-xs transition-colors self-start sm:self-center"
        >
          <History className="w-4 h-4 text-brand-600" />
          <span>Analysis History</span>
        </button>
      </div>

      {/* Safety Notice Banner */}
      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong>Emergency Care Notice:</strong> If you are experiencing sudden severe chest pain, inability to breathe, facial drooping, one-sided weakness, or acute loss of consciousness, please call <strong>911 / 112</strong> immediately.
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Content: Form or Results */}
      {analysisResult ? (
        <div className="space-y-6">
          <SymptomResult
            analysisData={analysisResult}
            onNewAnalysis={() => {
              setAnalysisResult(null);
              setHistoricalAnalysis(null);
            }}
          />
          {historicalAnalysis && (
            <HistoricalAnalysisCard analysis={historicalAnalysis} />
          )}
        </div>
      ) : (
        <SymptomForm onSubmit={handleFormSubmit} loading={loading} />
      )}

      {/* Emergency Modal */}
      <EmergencyModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        onAcknowledge={handleAcknowledgeEmergency}
        detectedFlags={
          pendingSubmission
            ? pendingSubmission.symptoms.filter((s) => /chest|breath|weakness|consciousness/i.test(s))
            : []
        }
      />

      {/* Symptom History Modal */}
      <SymptomHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        onSelectAnalysis={(selected) => {
          setAnalysisResult(selected);
          setHistoricalAnalysis(null);
        }}
      />
    </div>
  );
};

export default SymptomAnalyzer;
