import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clock,
  Search,
  Filter,
  Plus,
  RefreshCw,
  Download,
  FileText,
  Activity,
  HeartPulse,
  Stethoscope,
  ShieldCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Calendar,
  Loader2
} from 'lucide-react';
import historyService from '../services/historyService';
import HistoryDetailModal from '../components/history/HistoryDetailModal';
import AddHistoryRecordModal from '../components/history/AddHistoryRecordModal';
import DoctorExportPreviewModal from '../components/history/DoctorExportPreviewModal';

const RECORD_TYPE_LABELS = {
  ALL: 'All Types',
  HEALTH_RECORD: 'Vitals & Biometrics',
  SYMPTOM_ANALYSIS: 'Symptom Analysis',
  MEDICAL_REPORT: 'Medical Report',
  DOCTOR_CONSULTATION: 'Doctor Consultation',
  CONDITION_NOTE: 'Condition Note',
  CARE_SCHEDULE_SUMMARY: 'Care Schedule Summary',
  RECOVERY_CHECKIN: 'Recovery Check-In',
  FOLLOW_UP: 'Follow-Up Visit',
  PRESCRIPTION_RECORD: 'Prescription Reference'
};

const SOURCE_MODULE_LABELS = {
  ALL: 'All Sources',
  my_health: 'My Health',
  symptom_analyzer: 'Symptom Analyzer',
  medical_reports: 'Medical Reports',
  care_schedules: 'Care Schedules',
  recovery_engine: 'Recovery Check-Ins',
  health_history: 'Health History'
};

const VERIFICATION_BADGES = {
  USER_VERIFIED: 'bg-teal-50 text-teal-800 border-teal-200',
  DOCTOR_DOCUMENTED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  USER_ENTERED: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING_USER_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
  AI_GENERATED_UNVERIFIED: 'bg-purple-50 text-purple-800 border-purple-200'
};

const getRecordIcon = (recordType) => {
  switch (recordType) {
    case 'HEALTH_RECORD':
      return { Icon: HeartPulse, cls: 'bg-rose-50 text-rose-600' };
    case 'SYMPTOM_ANALYSIS':
      return { Icon: Activity, cls: 'bg-brand-50 text-brand-600' };
    case 'MEDICAL_REPORT':
      return { Icon: FileText, cls: 'bg-teal-50 text-teal-600' };
    case 'DOCTOR_CONSULTATION':
    case 'FOLLOW_UP':
    case 'PRESCRIPTION_RECORD':
      return { Icon: Stethoscope, cls: 'bg-indigo-50 text-indigo-600' };
    default:
      return { Icon: Clock, cls: 'bg-slate-100 text-slate-600' };
  }
};

const HealthHistoryPage = () => {
  const [searchParams] = useSearchParams();
  const recordIdParam = searchParams.get('recordId');

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [filterOptions, setFilterOptions] = useState({ problems: [], doctors: [] });

  const [filters, setFilters] = useState({
    q: '',
    recordType: 'ALL',
    sourceModule: 'ALL',
    problem: 'ALL',
    doctorId: 'ALL',
    startDate: '',
    endDate: '',
    page: 1
  });

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [error, setError] = useState('');

  // Detail modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Add history modal
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Selection & doctor export
  const [selectedIds, setSelectedIds] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [exportData, setExportData] = useState(null);

  const loadHistory = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const res = await historyService.getHistory({ ...activeFilters, limit: 15 });
      setRecords(res.data || []);
      setPagination(res.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
      if (res.filterOptions) {
        setFilterOptions(res.filterOptions);
      }
    } catch (err) {
      setError(err.message || 'Failed to load health history.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Sync existing records on initial load so longitudinal history stays complete
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        await historyService.backfillHistory();
      } catch {
        // Ignore silent sync error; primary GET still runs cleanly
      }
      if (mounted) {
        loadHistory(filters);
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (recordIdParam) {
      handleOpenDetail(recordIdParam);
    }
  }, [recordIdParam]);

  const updateFilter = (key, value) => {
    const next = {
      ...filters,
      [key]: value,
      page: key === 'page' ? value : 1
    };
    setFilters(next);
    loadHistory(next);
  };

  const clearFilters = () => {
    const reset = {
      q: '',
      recordType: 'ALL',
      sourceModule: 'ALL',
      problem: 'ALL',
      doctorId: 'ALL',
      startDate: '',
      endDate: '',
      page: 1
    };
    setFilters(reset);
    loadHistory(reset);
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncNotice('');
    try {
      const res = await historyService.backfillHistory();
      const upserted = res.data?.upsertedCount || 0;
      setSyncNotice(
        upserted > 0
          ? `Synchronized ${upserted} additional historical record(s).`
          : 'All existing vitals, symptom checks, and medical reports are already in sync.'
      );
      await loadHistory(filters);
    } catch (err) {
      setError(err.message || 'Failed to synchronize historical records.');
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenDetail = async (id) => {
    setDetailModalOpen(true);
    setDetailData(null);
    setDetailLoading(true);
    setDetailError('');
    try {
      const res = await historyService.getHistoryById(id);
      setDetailData(res.data);
    } catch (err) {
      setDetailError(err.message || 'Unable to load full record details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleSelectRecord = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSelected = async () => {
    if (selectedIds.length === 0) return;
    setExporting(true);
    setError('');
    try {
      const res = await historyService.exportSelectedHistory(selectedIds);
      setExportData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to export selected records.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Permanent Health History
            </h1>
            <p className="text-xs text-slate-500">
              Chronological longitudinal timeline connecting vitals, symptom checks, lab reports, and consultations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Existing Records'}</span>
          </button>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleExportSelected}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Selected ({selectedIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Consultation / Note</span>
          </button>
        </div>
      </div>

      {syncNotice && (
        <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-medium">
          {syncNotice}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search health history"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search by condition, symptom, report title, or clinical summary..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 shrink-0"
          >
            Clear Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label htmlFor="filter-type" className="block text-[11px] font-bold text-slate-500 mb-1">
              Record Type
            </label>
            <select
              id="filter-type"
              value={filters.recordType}
              onChange={(e) => updateFilter('recordType', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {Object.entries(RECORD_TYPE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-source" className="block text-[11px] font-bold text-slate-500 mb-1">
              Source Module
            </label>
            <select
              id="filter-source"
              value={filters.sourceModule}
              onChange={(e) => updateFilter('sourceModule', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {Object.entries(SOURCE_MODULE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-problem" className="block text-[11px] font-bold text-slate-500 mb-1">
              Problem / Condition
            </label>
            <select
              id="filter-problem"
              value={filters.problem}
              onChange={(e) => updateFilter('problem', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="ALL">All Conditions</option>
              {(filterOptions.problems || []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-doctor" className="block text-[11px] font-bold text-slate-500 mb-1">
              Doctor
            </label>
            <select
              id="filter-doctor"
              value={filters.doctorId}
              onChange={(e) => updateFilter('doctorId', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="ALL">All Doctors</option>
              {(filterOptions.doctors || []).map((doc) => (
                <option key={doc._id} value={doc._id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-startDate" className="block text-[11px] font-bold text-slate-500 mb-1">
              From Date
            </label>
            <input
              id="filter-startDate"
              type="date"
              value={filters.startDate}
              onChange={(e) => updateFilter('startDate', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label htmlFor="filter-endDate" className="block text-[11px] font-bold text-slate-500 mb-1">
              To Date
            </label>
            <input
              id="filter-endDate"
              type="date"
              value={filters.endDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>
      </div>

      {/* Longitudinal Timeline */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200/80 shadow-sm flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
          <span className="text-xs font-semibold">Loading your longitudinal health timeline...</span>
        </div>
      ) : records.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 sm:p-14 border border-slate-200/80 shadow-sm text-center max-w-xl mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
            <Filter className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">No Matching Health History Found</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Log vitals in My Health, run a Symptom Check, upload a Medical Report, or add a Consultation Note to build your permanent health timeline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Consultation / Note</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => {
            const { Icon, cls } = getRecordIcon(rec.recordType);
            const verBadge =
              VERIFICATION_BADGES[rec.verificationStatus] || VERIFICATION_BADGES.USER_ENTERED;
            const isSelected = selectedIds.includes(rec._id);

            return (
              <div
                key={rec._id}
                className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-2xs transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  isSelected ? 'border-brand-400 ring-1 ring-brand-200' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelectRecord(rec._id)}
                    aria-label={`Select ${rec.title} for export`}
                    className="mt-1.5 w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 shrink-0"
                  />

                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cls}`}>
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(rec.recordedAt).toLocaleString([], {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                        {rec.recordType.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${verBadge}`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>{rec.verificationStatus.replace(/_/g, ' ')}</span>
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      {rec.title}
                    </h3>

                    {rec.summary && (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {rec.summary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500">
                      <span>Source: {rec.sourceModule.replace(/_/g, ' ')}</span>
                      {rec.problemOrCondition && (
                        <span className="px-2 py-0.5 rounded bg-brand-50 text-brand-700 font-semibold">
                          {rec.problemOrCondition}
                        </span>
                      )}
                      {rec.doctorId?.name && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                          <Stethoscope className="w-3 h-3" />
                          {rec.doctorId.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(rec._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>
              Showing page <strong>{pagination.page}</strong> of{' '}
              <strong>{pagination.totalPages}</strong> ({pagination.total} total record(s))
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateFilter('page', pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => updateFilter('page', pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold disabled:opacity-40 hover:bg-slate-50"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {detailModalOpen && (
        <HistoryDetailModal
          detail={detailData}
          loading={detailLoading}
          error={detailError}
          onClose={() => setDetailModalOpen(false)}
        />
      )}

      <AddHistoryRecordModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        doctors={filterOptions.doctors || []}
        onSuccess={() => loadHistory(filters)}
      />

      {exportData && (
        <DoctorExportPreviewModal
          exportData={exportData}
          onClose={() => setExportData(null)}
        />
      )}
    </div>
  );
};

export default HealthHistoryPage;
