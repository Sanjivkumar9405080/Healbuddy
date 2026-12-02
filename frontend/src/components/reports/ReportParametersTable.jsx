import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  HelpCircle,
  AlertCircle,
  Edit3,
  Save,
  X,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import reportService from '../../services/reportService';

const ReportParametersTable = ({
  reportId,
  parameters = [],
  extractionMetadata = {},
  onParametersVerified
}) => {
  const [editing, setEditing] = useState(false);
  const [draftParams, setDraftParams] = useState(parameters);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    setDraftParams(parameters);
    setEditing(false);
    setSaveError('');
  }, [parameters, reportId]);

  if (!parameters || parameters.length === 0) {
    return (
      <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-100 text-slate-500 text-sm">
        No specific numerical parameters were extracted from this report.
      </div>
    );
  }

  const flaggedCount = parameters.filter((p) => p.flaggedForReview).length;
  const unverifiedCount = parameters.filter((p) => !p.userVerified).length;
  const requiresVerification =
    extractionMetadata?.requiresUserVerification !== false || flaggedCount > 0 || unverifiedCount > 0;

  const handleFieldChange = (index, field, val) => {
    setDraftParams((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: val } : item))
    );
  };

  const handleSaveVerification = async () => {
    if (!reportId) return;
    setSaving(true);
    setSaveError('');
    try {
      const res = await reportService.verifyParameters(reportId, draftParams);
      setEditing(false);
      if (onParametersVerified && res.data) {
        onParametersVerified(res.data);
      }
    } catch (err) {
      setSaveError(err.message || 'Failed to save verified values.');
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Within range':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Within Range</span>
          </span>
        );
      case 'Above range':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Above Range</span>
          </span>
        );
      case 'Below range':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <ArrowDownRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Below Range</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Unable to Determine</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-3">
      {/* OCR Verification Status & Action Bar */}
      <div
        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
          requiresVerification
            ? 'bg-amber-50/80 border-amber-200 text-amber-950'
            : 'bg-teal-50/70 border-teal-200 text-teal-950'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {requiresVerification ? (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          )}
          <div>
            <span className="font-bold block">
              {requiresVerification
                ? 'User Verification Required: Check extracted numbers against your printed lab report.'
                : 'Values Reviewed & Confirmed by You'}
            </span>
            <span className="text-[11px] opacity-85">
              {extractionMetadata?.method
                ? `Source method: ${extractionMetadata.method.replace(/_/g, ' ')}`
                : 'Extracted automatically'}
              {extractionMetadata?.ocrConfidence != null
                ? ` • OCR confidence: ${extractionMetadata.ocrConfidence}%`
                : ''}
              {flaggedCount > 0 ? ` • ${flaggedCount} reading(s) flagged for review` : ''}
              {unverifiedCount > 0 ? ` • ${unverifiedCount} awaiting confirmation` : ''}
            </span>
          </div>
        </div>

        {reportId && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-bold hover:bg-slate-50 shrink-0 shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-brand-600" />
            <span>{requiresVerification ? 'Verify / Correct Values' : 'Edit Values'}</span>
          </button>
        )}

        {editing && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDraftParams(parameters);
                setEditing(false);
                setSaveError('');
              }}
              disabled={saving}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleSaveVerification}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-xs disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saving ? 'Saving...' : 'Save Review'}</span>
            </button>
          </div>
        )}
      </div>

      {saveError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {saveError}
        </div>
      )}

      {/* Parameters Table */}
      <div className="overflow-hidden border border-slate-200 rounded-2xl shadow-sm bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200 text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4 sm:px-6">Test Parameter</th>
                <th className="py-3.5 px-4">Result Value</th>
                <th className="py-3.5 px-4">Printed Reference Range</th>
                <th className="py-3.5 px-4 sm:px-6">Status / Interpretation</th>
                {editing && <th className="py-3.5 px-4 sm:px-6">Confirm</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(editing ? draftParams : parameters).map((param, index) => (
                <tr
                  key={index}
                  className={`transition-colors hover:bg-slate-50/60 ${
                    param.status === 'Above range' || param.status === 'Below range'
                      ? 'bg-rose-50/20'
                      : ''
                  }`}
                >
                  <td className="py-3.5 px-4 sm:px-6">
                    <div className="font-semibold text-slate-900">{param.parameterName}</div>
                    {param.userVerified ? (
                      <div className="inline-flex items-center gap-1 text-[11px] text-teal-700 bg-teal-50 px-2 py-0.5 rounded mt-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verified by user</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded mt-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{param.reviewReason || 'Verify against printed report'}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {editing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`${param.parameterName} value`}
                          value={param.value}
                          onChange={(e) => handleFieldChange(index, 'value', e.target.value)}
                          className="w-20 px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                        <input
                          type="text"
                          aria-label={`${param.parameterName} unit`}
                          value={param.unit || ''}
                          onChange={(e) => handleFieldChange(index, 'unit', e.target.value)}
                          placeholder="unit"
                          className="w-16 px-2 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                      </div>
                    ) : (
                      <>
                        <span className="font-bold text-slate-900 text-base">{param.value}</span>{' '}
                        <span className="text-xs text-slate-500 font-medium">{param.unit}</span>
                      </>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 text-xs font-medium">
                    {editing ? (
                      <input
                        type="text"
                        aria-label={`${param.parameterName} reference range`}
                        value={param.referenceRange || ''}
                        onChange={(e) => handleFieldChange(index, 'referenceRange', e.target.value)}
                        placeholder="e.g. 13.0 - 17.0"
                        className="w-36 px-2 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    ) : (
                      param.referenceRange || 'Not provided on report'
                    )}
                  </td>
                  <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                    {getStatusBadge(param.status)}
                  </td>
                  {editing && (
                    <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(param.userVerified)}
                          onChange={(e) => handleFieldChange(index, 'userVerified', e.target.checked)}
                          aria-label={`Confirm ${param.parameterName} reading`}
                          className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span>Confirmed</span>
                      </label>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ReportParametersTable;
