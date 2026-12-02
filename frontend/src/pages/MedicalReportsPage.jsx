import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Trash2,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Languages,
  Clock,
  Sparkles,
  Filter,
  Search,
  Activity
} from 'lucide-react';
import reportService from '../services/reportService';
import ReportUploadModal from '../components/reports/ReportUploadModal';
import ReportAnalysisDetail from '../components/reports/ReportAnalysisDetail';

const CATEGORIES = [
  'All',
  'CBC',
  'Blood Sugar',
  'Lipid Profile',
  'Thyroid Profile',
  'Liver Function Test',
  'Kidney Function Test',
  'Other'
];

const MedicalReportsPage = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedHistoricalAnalysis, setSelectedHistoricalAnalysis] = useState(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  const fetchReports = async () => {
    setLoading(true);
    setActionError('');
    try {
      const response = await reportService.getReports(selectedCategory);
      setReports(response.data || []);
    } catch (err) {
      console.error('Failed to load reports:', err);
      setActionError(err.message || 'Unable to load medical reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [selectedCategory]);

  const handleUploadSuccess = (newReport, historicalAnalysis = null) => {
    setReports((prev) => [newReport, ...prev]);
    setSelectedReport(newReport);
    setSelectedHistoricalAnalysis(historicalAnalysis);
  };

  const handleDeleteReport = async (reportId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this medical report?')) {
      return;
    }

    try {
      await reportService.deleteReport(reportId);
      setReports((prev) => prev.filter((r) => r._id !== reportId));
      if (selectedReport && selectedReport._id === reportId) {
        setSelectedReport(null);
      }
    } catch (err) {
      console.error('Delete failed:', err);
      alert(err.message || 'Failed to delete report.');
    }
  };

  // Filter reports by search query
  const filteredReports = reports.filter((report) => {
    const matchesSearch =
      report.reportName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.reportType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (report.fileOriginalName &&
        report.fileOriginalName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  // Calculate statistics
  const totalReportsCount = reports.length;
  const totalParametersCount = reports.reduce(
    (sum, r) => sum + (r.extractedParameters ? r.extractedParameters.length : 0),
    0
  );
  const outOfRangeCount = reports.reduce((sum, r) => {
    if (!r.extractedParameters) return sum;
    const abnormal = r.extractedParameters.filter(
      (p) => p.status === 'Above range' || p.status === 'Below range'
    );
    return sum + abnormal.length;
  }, 0);

  const handleReportUpdated = (updatedReport) => {
    setSelectedReport(updatedReport);
    setReports((prev) =>
      prev.map((r) => (r._id === updatedReport._id ? updatedReport : r))
    );
  };

  // If a report is currently selected, show the full analysis detail view
  if (selectedReport) {
    return (
      <div className="space-y-6 animate-fade-in">
        <ReportAnalysisDetail
          report={selectedReport}
          historicalAnalysis={selectedHistoricalAnalysis}
          onBack={() => {
            setSelectedReport(null);
            setSelectedHistoricalAnalysis(null);
          }}
          onReportUpdated={handleReportUpdated}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                AI Medical Report Analyzer
              </h1>
              <p className="text-xs text-slate-500">
                OCR text extraction, printed reference range validation & plain-language AI explanation
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all hover:-translate-y-0.5"
        >
          <Plus className="w-4 h-4" />
          <span>Upload Medical Report</span>
        </button>
      </div>

      {/* 2. Statistical Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{totalReportsCount}</div>
            <div className="text-xs font-semibold text-slate-500">Total Reports Analyzed</div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{totalParametersCount}</div>
            <div className="text-xs font-semibold text-slate-500">Extracted Biomarkers</div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-amber-900">{outOfRangeCount}</div>
            <div className="text-xs font-semibold text-slate-500">Out of Range Biomarkers</div>
          </div>
        </div>
      </div>

      {/* 3. Filter & Search Toolbar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Category Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports by title or type..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>
      </div>

      {/* 4. Reports Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm animate-pulse space-y-4"
            >
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
              <div className="h-16 bg-slate-50 rounded-2xl" />
              <div className="h-8 bg-slate-200 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 sm:p-14 border border-slate-200/80 shadow-sm text-center max-w-xl mx-auto space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto shadow-sm">
            <FileText className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {searchQuery ? 'No matching reports found' : 'No Medical Reports Uploaded Yet'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'Try adjusting your search criteria or category filter.'
                : 'Upload diagnostic blood reports, lipid panels, or pathology tests to get clear AI explanations and doctor questions.'}
            </p>
          </div>
          {!searchQuery && (
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Your First Report</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredReports.map((report) => {
            const abnormalCount = (report.extractedParameters || []).filter(
              (p) => p.status === 'Above range' || p.status === 'Below range'
            ).length;

            return (
              <div
                key={report._id}
                onClick={() => {
                  setSelectedHistoricalAnalysis(null);
                  setSelectedReport(report);
                }}
                className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-brand-200 transition-all cursor-pointer flex flex-col justify-between group space-y-4"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                      {report.reportType}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                      <Languages className="w-3 h-3" />
                      <span>{report.preferredLanguage || 'English'}</span>
                    </span>
                  </div>

                  {/* Title & Date */}
                  <div className="mt-3">
                    <h3 className="font-bold text-slate-900 text-base group-hover:text-brand-600 transition-colors line-clamp-1">
                      {report.reportName}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {new Date(report.uploadedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                    </p>
                  </div>

                  {/* Extracted stats snippet */}
                  <div className="mt-4 p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-500 font-medium">Biomarkers: </span>
                      <span className="font-bold text-slate-900">
                        {report.extractedParameters?.length || 0}
                      </span>
                    </div>

                    {abnormalCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3 h-3 text-rose-500" />
                        <span>{abnormalCount} out of range</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        <span>Within range</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold text-brand-600 group-hover:underline flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Analysis</span>
                  </span>

                  <button
                    onClick={(e) => handleDeleteReport(report._id, e)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete Report"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <ReportUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />
    </div>
  );
};

export default MedicalReportsPage;
