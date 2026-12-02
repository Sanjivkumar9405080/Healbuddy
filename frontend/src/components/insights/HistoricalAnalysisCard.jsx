import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Clock,
  ExternalLink,
  Stethoscope,
  TrendingUp
} from 'lucide-react';

const STATUS_META = {
  POSSIBLE_HISTORICAL_CONNECTION: {
    label: 'Possible Historical Connection',
    badgeCls: 'bg-teal-50 text-teal-800 border-teal-200',
    cardBorder: 'border-teal-200',
    Icon: Sparkles
  },
  NO_RELEVANT_CONNECTION_FOUND: {
    label: 'No Relevant Connection Found',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
    cardBorder: 'border-slate-200',
    Icon: CheckCircle2
  },
  INSUFFICIENT_HISTORICAL_DATA: {
    label: 'Insufficient Historical Data',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
    cardBorder: 'border-amber-200',
    Icon: HelpCircle
  }
};

const HistoricalAnalysisCard = ({ analysis, compact = false }) => {
  if (!analysis) return null;

  const meta =
    STATUS_META[analysis.status] || STATUS_META.INSUFFICIENT_HISTORICAL_DATA;
  const StatusIcon = meta.Icon;

  return (
    <div className={`bg-white rounded-3xl p-5 sm:p-6 border ${meta.cardBorder} shadow-sm space-y-4 text-xs`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Longitudinal Health Memory Analysis
            </h4>
            <p className="text-[11px] text-slate-500">
              Compared against your stored HealBuddy medical history
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border ${meta.badgeCls}`}
          >
            <StatusIcon className="w-3.5 h-3.5" />
            <span>{meta.label}</span>
          </span>
          {analysis.doctorReviewRecommended && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200">
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Doctor Review Recommended</span>
            </span>
          )}
        </div>
      </div>

      {analysis.emergencyWarning?.isEmergency && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{analysis.emergencyWarning.message}</span>
        </div>
      )}

      {/* Patterns */}
      {(analysis.possiblePatterns || []).length > 0 && (
        <div className="space-y-1.5">
          <div className="font-bold text-slate-800">Observed Longitudinal Patterns</div>
          <ul className="space-y-1 text-slate-700 list-disc pl-5">
            {analysis.possiblePatterns.map((p, idx) => (
              <li key={idx} className="leading-relaxed">
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Factual Values & Trends */}
      {!compact && (analysis.actualValuesAndTrends || []).length > 0 && (
        <div className="space-y-2">
          <div className="font-bold text-slate-800">Verified Value Comparisons</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {analysis.actualValuesAndTrends.map((t, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">{t.metricName}</div>
                <div className="text-slate-600">
                  Prior: <strong>{t.previousValue} {t.previousUnit}</strong> (
                  {t.previousDate ? new Date(t.previousDate).toLocaleDateString() : 'N/A'}) → Current:{' '}
                  <strong>{t.currentValue} {t.currentUnit}</strong>
                </div>
                <div className="text-[11px] text-brand-700 font-medium">{t.trendSummary}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Referenced Prior Records */}
      {(analysis.relevantRecords || []).length > 0 && (
        <div className="space-y-2">
          <div className="font-bold text-slate-800">
            Referenced Historical Records ({analysis.relevantRecords.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.relevantRecords.slice(0, compact ? 3 : 8).map((rec, idx) => {
              const dateLabel = rec.recordedAt
                ? new Date(rec.recordedAt).toLocaleDateString()
                : '';
              const label = `${dateLabel ? `[${dateLabel}] ` : ''}${rec.title} (${
                rec.isDoctorDocumented ? 'Doctor-documented' : 'Patient/App record'
              })`;
              return rec.historyRecordId ? (
                <Link
                  key={idx}
                  to={`/dashboard/history?recordId=${rec.historyRecordId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50/70 hover:bg-brand-100 text-brand-800 border border-brand-200 font-semibold transition-colors"
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[260px]">{label}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </Link>
              ) : (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 text-slate-700 border border-slate-200 font-medium"
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{label}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Limitations & Next Steps */}
      {!compact && (analysis.suggestedNextSteps || []).length > 0 && (
        <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-1">
          <div className="font-bold text-indigo-950">Suggested Next Steps</div>
          <ul className="list-disc pl-5 text-indigo-900 space-y-0.5">
            {analysis.suggestedNextSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 space-y-1">
        {analysis.confidenceAndLimitations && <p>{analysis.confidenceAndLimitations}</p>}
        <p className="italic">
          {analysis.disclaimer ||
            'Correlation is not causation. This informational comparison does not constitute a medical diagnosis.'}
        </p>
      </div>
    </div>
  );
};

export default HistoricalAnalysisCard;
