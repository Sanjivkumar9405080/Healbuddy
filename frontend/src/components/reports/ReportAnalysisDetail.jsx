import React, { useState } from 'react';
import {
  FileText,
  Calendar,
  Languages,
  ShieldAlert,
  AlertTriangle,
  HelpCircle,
  HeartPulse,
  Sparkles,
  ArrowLeft,
  CheckCircle,
  FileCheck,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink
} from 'lucide-react';
import reportService from '../../services/reportService';
import ReportParametersTable from './ReportParametersTable';
import PrivateDocumentPreviewModal from '../common/PrivateDocumentPreviewModal';
import HistoricalAnalysisCard from '../insights/HistoricalAnalysisCard';

const ReportAnalysisDetail = ({ report, historicalAnalysis = null, onBack, onReportUpdated }) => {
  const [showRawText, setShowRawText] = useState(false);
  const [fileActionLoading, setFileActionLoading] = useState(false);
  const [fileActionError, setFileActionError] = useState('');
  const [previewDoc, setPreviewDoc] = useState({ open: false, url: '', mimeType: '' });

  if (!report) return null;

  const {
    _id,
    reportName,
    reportType,
    fileOriginalName,
    preferredLanguage = 'English',
    uploadedAt,
    extractedParameters = [],
    rawExtractedText = '',
    extractionMetadata = {},
    aiAnalysis = {}
  } = report;

  const {
    reportSummary,
    parameterExplanations = [],
    abnormalObservations = [],
    questionsForDoctor = [],
    generalHealthGuidance = [],
    disclaimer
  } = aiAnalysis;

  const isHindi = preferredLanguage === 'Hindi';
  const abnormalCount = extractedParameters.filter(
    (p) => p.status === 'Above range' || p.status === 'Below range'
  ).length;

  const handleOpenOriginalDocument = async ({ download = false } = {}) => {
    if (!_id) return;
    setFileActionLoading(true);
    setFileActionError('');
    try {
      const { blob, contentType } = await reportService.fetchReportFileBlob(_id, { download });
      const blobUrl = window.URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileOriginalName || `medical-report-${_id}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      } else {
        setPreviewDoc({
          open: true,
          url: blobUrl,
          mimeType: contentType
        });
      }
    } catch (err) {
      setFileActionError(
        err.message || 'Original uploaded file is unavailable for this report.'
      );
    } finally {
      setFileActionLoading(false);
    }
  };

  const closePreviewDoc = () => {
    if (previewDoc.url) {
      window.URL.revokeObjectURL(previewDoc.url);
    }
    setPreviewDoc({ open: false, url: '', mimeType: '' });
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'सभी रिपोर्ट्स पर वापस जाएं' : 'Back to All Reports'}</span>
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full font-bold bg-teal-50 text-teal-700 border border-teal-200">
            {reportType}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-medium bg-slate-100 text-slate-700">
            <Languages className="w-3.5 h-3.5 text-slate-500" />
            <span>{preferredLanguage}</span>
          </span>
        </div>
      </div>

      {/* Report Title & Metadata Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {reportName}
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
              <span className="flex items-center gap-1.5 font-medium">
                <FileText className="w-4 h-4 text-brand-500" />
                {fileOriginalName || 'Diagnostic Lab Document'}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                {uploadedAt
                  ? new Date(uploadedAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  : 'Recent'}
              </span>
            </div>

            {/* Private Original Document Actions */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {report.originalDocumentPreserved ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenOriginalDocument({ download: false })}
                    disabled={fileActionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors disabled:opacity-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Original Document</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenOriginalDocument({ download: true })}
                    disabled={fileActionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Original</span>
                  </button>
                </>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Original binary file not retained for this legacy entry
                </span>
              )}
            </div>
            {fileActionError && (
              <p className="text-xs text-rose-600 mt-2 font-medium">{fileActionError}</p>
            )}
          </div>

          {/* Quick metric counter */}
          <div className="flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <div className="text-lg font-black text-slate-900">{extractedParameters.length}</div>
              <div className="text-[11px] font-medium text-slate-500 uppercase">
                {isHindi ? 'कुल मापदंड' : 'Parameters'}
              </div>
            </div>
            <div
              className={`px-4 py-2.5 rounded-2xl border text-center ${
                abnormalCount > 0
                  ? 'bg-rose-50 border-rose-100 text-rose-800'
                  : 'bg-emerald-50 border-emerald-100 text-emerald-800'
              }`}
            >
              <div className="text-lg font-black">{abnormalCount}</div>
              <div className="text-[11px] font-medium uppercase">
                {isHindi ? 'सीमा से बाहर' : 'Out of Range'}
              </div>
            </div>
          </div>
        </div>

        {/* Informational Medical Disclaimer */}
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-amber-900 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-bold">
              {isHindi ? 'चिकित्सा अस्वीकरण (Medical Disclaimer): ' : 'Medical Disclaimer: '}
            </span>
            {disclaimer ||
              'This analysis is an informational AI review and does NOT constitute a clinical diagnosis or treatment prescription. Normal values alone do not guarantee complete health, and abnormal values require clinical correlation. Always consult a qualified physician to interpret diagnostic lab work.'}
          </div>
        </div>
      </div>

      {/* AI Plain-Language Report Summary */}
      {reportSummary && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {isHindi ? 'सरल भाषा में रिपोर्ट सारांश' : 'Plain-Language Report Summary'}
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-700 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
            {reportSummary}
          </p>
        </div>
      )}

      {/* Abnormal Observations Section (if any) */}
      {abnormalObservations && abnormalObservations.length > 0 && (
        <div className="bg-rose-50/50 rounded-3xl p-6 sm:p-7 border border-rose-200/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-rose-950">
              {isHindi ? 'समीक्षा योग्य मुख्य बिंदु (सीमा से बाहर)' : 'Observations Marked for Review'}
            </h3>
          </div>
          <ul className="space-y-2 pl-2">
            {abnormalObservations.map((obs, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-rose-900">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-2 shrink-0" />
                <span className="font-medium leading-relaxed">{obs}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Extracted Parameters Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-teal-600" />
            <span>{isHindi ? 'निकाले गए लैब मापदंड' : 'Extracted Laboratory Parameters'}</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {isHindi ? 'मुद्रित संदर्भ सीमाओं के अनुसार' : 'Evaluated strictly against printed intervals'}
          </span>
        </div>
        {extractedParameters.some((p) => p.userVerified) && (
          <p className="text-[11px] text-slate-500">
            {isHindi
              ? 'नोट: नीचे दिया गया AI सारांश आपके द्वारा ऊपर किए गए मैन्युअल मान सुधार से पहले का है।'
              : 'Note: Narrative summaries below reflect the initial automated extraction prior to any manual value edits above.'}
          </p>
        )}
        <ReportParametersTable
          reportId={_id}
          parameters={extractedParameters}
          extractionMetadata={extractionMetadata}
          onParametersVerified={onReportUpdated}
        />

        {/* Preserved Original Extracted OCR Text Toggle */}
        {rawExtractedText && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRawText((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>
                {isHindi
                  ? 'मूल निकाला गया OCR टेक्स्ट देखें'
                  : 'View Original Extracted OCR Text (Unmodified)'}
              </span>
              {showRawText ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {showRawText && (
              <pre className="p-4 bg-slate-50 border-t border-slate-100 text-xs text-slate-700 whitespace-pre-wrap font-mono max-h-60 overflow-y-auto">
                {rawExtractedText}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Parameter-by-Parameter Plain Explanations */}
      {parameterExplanations && parameterExplanations.length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isHindi ? 'मापदंड विवरण और महत्व' : 'Biomarker Context & Meaning'}
              </h3>
              <p className="text-xs text-slate-500">
                {isHindi
                  ? 'प्रत्येक परीक्षण क्या मापता है और आपके परिणाम का क्या अर्थ है'
                  : 'What each test biomarker assesses and its physiological role'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {parameterExplanations.map((exp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-all space-y-1.5"
              >
                <div className="font-bold text-slate-900 text-sm">{exp.parameterName}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{exp.plainExplanation}</p>
                {exp.significanceOfValue && (
                  <div className="text-xs font-medium text-teal-800 bg-teal-50/60 p-2 rounded-xl mt-2 border border-teal-100/60">
                    <span className="font-semibold">{isHindi ? 'मूल्यांकन: ' : 'Your result: '}</span>
                    {exp.significanceOfValue}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Questions to Ask Doctor */}
      {questionsForDoctor && questionsForDoctor.length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isHindi ? 'डॉक्टर से पूछने योग्य प्रश्न' : 'Recommended Questions for Your Doctor'}
              </h3>
              <p className="text-xs text-slate-500">
                {isHindi
                  ? 'अगली अपॉइंटमेंट में अपने चिकित्सक से इन प्रश्नों पर चर्चा करें'
                  : 'Practical questions to bring to your upcoming healthcare appointment'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {questionsForDoctor.map((q, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-100/70 text-indigo-950 text-xs sm:text-sm font-medium"
              >
                <div className="w-5 h-5 rounded-full bg-indigo-200 text-indigo-800 flex items-center justify-center text-xs font-black shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <span className="leading-relaxed">{q}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* General Health & Lifestyle Guidance */}
      {generalHealthGuidance && generalHealthGuidance.length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {isHindi ? 'सामान्य स्वास्थ्य एवं जीवनशैली मार्गदर्शन' : 'General Wellness & Lifestyle Guidance'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {generalHealthGuidance.map((tip, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-emerald-50/30 border border-emerald-100/60 text-emerald-950 text-xs leading-relaxed"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mb-2" />
                {tip}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Longitudinal Health Memory Analysis */}
      {historicalAnalysis && (
        <HistoricalAnalysisCard analysis={historicalAnalysis} />
      )}

      <PrivateDocumentPreviewModal
        isOpen={previewDoc.open}
        url={previewDoc.url}
        mimeType={previewDoc.mimeType}
        fileName={fileOriginalName || reportName || 'medical-report'}
        onClose={closePreviewDoc}
      />
    </div>
  );
};

export default ReportAnalysisDetail;
