import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileDown,
  Filter,
  Calendar,
  CheckSquare,
  Square,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  FileText,
  ExternalLink,
  RefreshCw,
  Stethoscope
} from 'lucide-react';
import doctorReportService from '../services/doctorReportService';

const DoctorReportsPage = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedProblems, setSelectedProblems] = useState([]);
  const [includeMedicalReports, setIncludeMedicalReports] = useState(true);
  const [includeVerifiedReadings, setIncludeVerifiedReadings] = useState(true);
  const [includeDoctorHistory, setIncludeDoctorHistory] = useState(true);
  const [includeSchedulesAndRecovery, setIncludeSchedulesAndRecovery] = useState(true);
  const [includeHistoricalInsights, setIncludeHistoricalInsights] = useState(true);

  const [records, setRecords] = useState([]);
  const [availableProblems, setAvailableProblems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const buildPayload = useCallback(
    (useExplicitIds = false) => ({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      problems: selectedProblems,
      recordIds: useExplicitIds && selectedIds.length > 0 ? selectedIds : [],
      includeMedicalReports,
      includeVerifiedReadings,
      includeDoctorHistory,
      includeSchedulesAndRecovery,
      includeHistoricalInsights
    }),
    [
      startDate,
      endDate,
      selectedProblems,
      selectedIds,
      includeMedicalReports,
      includeVerifiedReadings,
      includeDoctorHistory,
      includeSchedulesAndRecovery,
      includeHistoricalInsights
    ]
  );

  const fetchPreview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await doctorReportService.previewScope(buildPayload(false));
      const matched = res.data?.records || [];
      setRecords(matched);
      setAvailableProblems(res.data?.availableProblems || []);
      // Prune selected IDs that are no longer in scope
      const matchedSet = new Set(matched.map((r) => r._id));
      setSelectedIds((prev) => prev.filter((id) => matchedSet.has(id)));
    } catch (err) {
      setError(err.message || 'Unable to preview records for Doctor Report export.');
    } finally {
      setLoading(false);
    }
  }, [buildPayload]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const toggleProblem = (prob) => {
    setSelectedProblems((prev) =>
      prev.includes(prob) ? prev.filter((p) => p !== prob) : [...prev, prob]
    );
  };

  const toggleRecordSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === records.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(records.map((r) => r._id));
    }
  };

  const handleExportPdf = async () => {
    if (records.length === 0) {
      setError('No matching records found in the current scope to export.');
      return;
    }

    setExporting(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = buildPayload(selectedIds.length > 0);
      const { blob, contentType } = await doctorReportService.exportPdf(payload);

      if (!blob || blob.size === 0 || !String(contentType).includes('pdf')) {
        throw new Error('Server did not return a valid PDF document.');
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HealBuddy-Doctor-Report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 10000);

      setSuccessMsg(
        `Downloaded Doctor Summary PDF covering ${
          selectedIds.length > 0 ? selectedIds.length : records.length
        } record(s).`
      );
    } catch (err) {
      setError(err.message || 'Failed to generate Doctor Summary PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                Doctor Reports &amp; Clinical PDF Export
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200">
                Owner-Only Authenticated PDF
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Select specific health problems, date windows, or individual history records to compile a structured PDF summary for your doctor visit.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting || loading || records.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 shadow-md disabled:opacity-50 transition-all self-start lg:self-center"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
          <span>
            {exporting
              ? 'Generating PDF...'
              : selectedIds.length > 0
                ? `Download PDF (${selectedIds.length} Selected)`
                : `Download PDF (${records.length} Matched)`}
          </span>
        </button>
      </div>

      {/* Provenance & Privacy Notice */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
        <span>
          Your exported PDF clearly separates <strong>Doctor-documented</strong> items from <strong>Patient-entered / AI-extracted</strong> entries and only pulls records stored inside your authenticated account.
        </span>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      {/* Scope Filters */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="w-4 h-4 text-brand-600" />
            <span>Customize Report Scope</span>
          </div>
          <button
            type="button"
            onClick={fetchPreview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Preview</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Start Date (optional)</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>End Date (optional)</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
            />
          </div>
        </div>

        {/* Category Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {[
            { label: 'Verified Vitals & Symptoms', checked: includeVerifiedReadings, set: setIncludeVerifiedReadings },
            { label: 'Medical Reports & Lab Parameters', checked: includeMedicalReports, set: setIncludeMedicalReports },
            { label: 'Doctor Consultations & Prescriptions', checked: includeDoctorHistory, set: setIncludeDoctorHistory },
            { label: 'Care Schedules & Recovery Check-Ins', checked: includeSchedulesAndRecovery, set: setIncludeSchedulesAndRecovery },
            { label: 'Include Longitudinal Intelligence Notes', checked: includeHistoricalInsights, set: setIncludeHistoricalInsights }
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer hover:bg-slate-100/70"
            >
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="font-semibold text-slate-800">{opt.label}</span>
            </label>
          ))}
        </div>

        {/* Problem Filters */}
        {availableProblems.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-600">
              Filter by Health Problem / Condition (leave empty to include all):
            </div>
            <div className="flex flex-wrap gap-2">
              {availableProblems.map((prob) => {
                const active = selectedProblems.includes(prob);
                return (
                  <button
                    key={prob}
                    type="button"
                    onClick={() => toggleProblem(prob)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {prob}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Candidate Records List */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Records Included in Export ({records.length})
            </h3>
          </div>

          {records.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline"
            >
              {selectedIds.length === records.length ? (
                <CheckSquare className="w-4 h-4" />
              ) : (
                <Square className="w-4 h-4" />
              )}
              <span>
                {selectedIds.length === records.length
                  ? 'Clear Individual Selection'
                  : 'Select All Individually'}
              </span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
            <span>Loading matching records...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">No records match your current filters.</p>
            <p>Adjust the date range, category checkboxes, or add records in My Health / Health History.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {records.map((rec) => {
              const checked = selectedIds.includes(rec._id);
              const isDoctor = rec.verificationStatus === 'DOCTOR_DOCUMENTED';
              return (
                <div
                  key={rec._id}
                  onClick={() => toggleRecordSelection(rec._id)}
                  className={`p-3.5 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-3 text-xs ${
                    checked
                      ? 'bg-brand-50/50 border-brand-300'
                      : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 text-brand-600 shrink-0">
                      {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">{rec.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                          {rec.recordType?.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isDoctor
                              ? 'bg-teal-50 text-teal-800 border-teal-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {isDoctor ? 'Doctor-Documented' : 'Patient / App Record'}
                        </span>
                      </div>
                      {rec.summary && (
                        <p className="text-slate-600 line-clamp-2">{rec.summary}</p>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {rec.recordedAt ? new Date(rec.recordedAt).toLocaleString() : 'N/A'}
                        {rec.problemOrCondition ? ` • ${rec.problemOrCondition}` : ''}
                        {rec.doctorId?.name ? ` • Dr. ${rec.doctorId.name}` : ''}
                      </div>
                    </div>
                  </div>

                  <Link
                    to={`/dashboard/history?recordId=${encodeURIComponent(rec._id)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline shrink-0"
                  >
                    <span>Inspect</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorReportsPage;
