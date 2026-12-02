import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Sparkles, ArrowRight, Clock, AlertTriangle, CheckCircle2, FileText, Upload, Pill, CalendarClock, Bell, TrendingUp, Stethoscope } from 'lucide-react';
import WelcomeBanner from '../components/dashboard/WelcomeBanner';
import QuickActions from '../components/dashboard/QuickActions';
import HealthOverviewCards from '../components/dashboard/HealthOverviewCards';
import HealthAnalyticsSection from '../components/dashboard/HealthAnalyticsSection';
import HealthRecordModal from '../components/health/HealthRecordModal';
import healthRecordService from '../services/healthRecordService';
import symptomService from '../services/symptomService';
import reportService from '../services/reportService';
import drugInteractionService from '../services/drugInteractionService';
import scheduleService from '../services/scheduleService';
import insightsService from '../services/insightsService';

const Dashboard = () => {
  const [latestRecord, setLatestRecord] = useState(null);
  const [records, setRecords] = useState([]);
  const [latestSymptomAnalysis, setLatestSymptomAnalysis] = useState(null);
  const [latestReport, setLatestReport] = useState(null);
  const [latestDrugCheck, setLatestDrugCheck] = useState(null);
  const [scheduleOverview, setScheduleOverview] = useState({
    activeSchedulesCount: 0,
    nextUpcomingReminder: null,
    pendingRecoveryCheckInsCount: 0,
    awaitingCompletionCount: 0
  });
  const [recentHistoricalInsights, setRecentHistoricalInsights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchDashboardHealthData = async () => {
    try {
      const [latestRes, recordsRes, symptomRes, reportsRes, drugRes, schedRes, insightsRes] = await Promise.all([
        healthRecordService.getLatestHealthRecord().catch(() => ({ data: null })),
        healthRecordService.getHealthRecords({ limit: 30 }).catch(() => ({ data: [] })),
        symptomService.getHistory().catch(() => ({ data: [] })),
        reportService.getReports().catch(() => ({ data: [] })),
        drugInteractionService.getHistory().catch(() => ({ data: [] })),
        scheduleService.getSchedules('active').catch(() => ({ overview: null })),
        insightsService.getInsightsDashboard().catch(() => ({ data: null }))
      ]);
      setLatestRecord(latestRes.data || null);
      setRecords(recordsRes.data || []);
      if (symptomRes.data && symptomRes.data.length > 0) {
        setLatestSymptomAnalysis(symptomRes.data[0]);
      }
      if (reportsRes.data && reportsRes.data.length > 0) {
        setLatestReport(reportsRes.data[0]);
      }
      if (drugRes.data && drugRes.data.length > 0) {
        setLatestDrugCheck(drugRes.data[0]);
      }
      if (schedRes?.overview) {
        setScheduleOverview(schedRes.overview);
      }
      if (insightsRes?.data?.historicalConnections) {
        setRecentHistoricalInsights(insightsRes.data.historicalConnections.slice(0, 2));
      }
    } catch (err) {
      console.warn('Dashboard health data fetch failed:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardHealthData();
  }, []);

  return (
    <div className="space-y-8 pb-12">
      {/* 1. Welcome Section with User Details & Current Date */}
      <WelcomeBanner />

      {/* 2. Quick Action Cards */}
      <QuickActions />

      {/* 2b. Active Care Schedules & Recovery Check-In Summary */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Active Care Schedules &amp; Reminders
              </h3>
              <p className="text-xs text-slate-500">
                Doctor-prescribed active schedules, upcoming alerts &amp; recovery check-ins
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/schedules"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-1"
          >
            <span>Open Active Schedules</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="text-xl font-black text-slate-900">
              {scheduleOverview.activeSchedulesCount}
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-0.5">
              Active Schedules
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span className="truncate">
                {scheduleOverview.nextUpcomingReminder
                  ? `${scheduleOverview.nextUpcomingReminder.localTimeLabel} (${scheduleOverview.nextUpcomingReminder.timezone})`
                  : 'No upcoming reminders'}
              </span>
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              Next Upcoming Reminder
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="text-xl font-black text-amber-800">
              {scheduleOverview.pendingRecoveryCheckInsCount}
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-0.5">
              Pending Recovery Check-Ins
            </div>
          </div>
        </div>
      </div>

      {/* 3. Latest AI Symptom Analysis Card (Dashboard Integration) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Latest AI Symptom Analysis
              </h3>
              <p className="text-xs text-slate-500">
                AI clinical triage evaluation and warning signs
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/symptom-analyzer"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-1"
          >
            <span>Open Analyzer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {latestSymptomAnalysis ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {new Date(latestSymptomAnalysis.createdAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </span>
                {latestSymptomAnalysis.isEmergency ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-rose-600" /> Emergency Alert
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold">
                    Severity: {latestSymptomAnalysis.severity || 'Moderate'}
                  </span>
                )}
              </div>

              <span className="text-[11px] text-brand-700 font-bold bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200/60">
                {latestSymptomAnalysis.symptoms.length} Symptoms Analyzed
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {latestSymptomAnalysis.symptoms.map((s, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-xs font-semibold"
                >
                  {s}
                </span>
              ))}
            </div>

            {latestSymptomAnalysis.analysisResult?.symptomSummary && (
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                "{latestSymptomAnalysis.analysisResult.symptomSummary}"
              </p>
            )}

            <div className="pt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                Recommendation: {latestSymptomAnalysis.analysisResult?.medicalEvaluationAdvisable || 'Consult a doctor'}
              </span>
              <Link
                to="/dashboard/symptom-analyzer"
                className="text-brand-600 font-bold hover:underline"
              >
                Review Full Analysis →
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
            <div className="text-xs text-slate-600">
              No recent symptom analyses recorded. You can run an AI triage scan at any time.
            </div>
            <Link
              to="/dashboard/symptom-analyzer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Start First Symptom Analysis</span>
            </Link>
          </div>
        )}
      </div>

      {/* 4. Latest AI Medical Report Card (Dashboard Integration) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Latest AI Medical Report
              </h3>
              <p className="text-xs text-slate-500">
                OCR diagnostic biomarkers, reference range checks & physician questions
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/medical-reports"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-1"
          >
            <span>View All Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {latestReport ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {new Date(latestReport.uploadedAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold">
                  {latestReport.reportType}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-medium">
                  {latestReport.preferredLanguage || 'English'}
                </span>
              </div>

              {latestReport.extractedParameters && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600 font-semibold">
                    {latestReport.extractedParameters.length} Biomarkers
                  </span>
                  {(() => {
                    const abnormal = latestReport.extractedParameters.filter(
                      (p) => p.status === 'Above range' || p.status === 'Below range'
                    );
                    return abnormal.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        <span>{abnormal.length} review required</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Within range</span>
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="text-sm font-bold text-slate-900">
              {latestReport.reportName}
            </div>

            {latestReport.aiAnalysis?.reportSummary && (
              <p className="text-xs text-slate-600 leading-relaxed font-medium line-clamp-2">
                "{latestReport.aiAnalysis.reportSummary}"
              </p>
            )}

            <div className="pt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                {latestReport.fileOriginalName || 'Diagnostic Lab Document'}
              </span>
              <Link
                to="/dashboard/medical-reports"
                className="text-brand-600 font-bold hover:underline"
              >
                Review Full Report Analysis →
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
            <div className="text-xs text-slate-600">
              No diagnostic medical reports uploaded yet. Upload a lab report or blood panel for instant AI analysis.
            </div>
            <Link
              to="/dashboard/medical-reports"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-xl transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Medical Report</span>
            </Link>
          </div>
        )}
      </div>

      {/* 5. Latest Drug Interaction Check Card (Dashboard Integration) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Latest Drug Interaction Check
              </h3>
              <p className="text-xs text-slate-500">
                Medication overlap screening, FDA label references &amp; pharmacist guidance
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/drug-checker"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-1"
          >
            <span>Open Drug Checker</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {latestDrugCheck ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {new Date(latestDrugCheck.createdAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-medium">
                  {latestDrugCheck.preferredLanguage || 'English'}
                </span>
              </div>

              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {latestDrugCheck.analysis?.verificationStatus || 'Educational Review'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(latestDrugCheck.medicines || []).map((med, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-800 text-xs font-semibold"
                >
                  {med.name}
                  {med.strength ? ` (${med.strength})` : ''}
                </span>
              ))}
            </div>

            {latestDrugCheck.analysis?.summary && (
              <p className="text-xs text-slate-600 leading-relaxed font-medium line-clamp-2">
                "{latestDrugCheck.analysis.summary}"
              </p>
            )}

            <div className="pt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                {latestDrugCheck.analysis?.potentialConcerns?.length || 0} flagged label/educational concern(s)
              </span>
              <Link
                to="/dashboard/drug-checker"
                className="text-brand-600 font-bold hover:underline"
              >
                Review Full Check →
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
            <div className="text-xs text-slate-600">
              No drug interaction checks recorded yet. Screen multiple medicines for duplicate ingredients and label warnings.
            </div>
            <Link
              to="/dashboard/drug-checker"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-colors"
            >
              <Pill className="w-3.5 h-3.5" />
              <span>Check Drug Interactions</span>
            </Link>
          </div>
        )}
      </div>

      {/* Recent Historical Warnings & Insights */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Recent Historical Warnings &amp; Insights
              </h3>
              <p className="text-xs text-slate-500">
                Evidence-backed longitudinal comparisons against your stored medical history
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/insights"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-1"
          >
            <span>Open Health Insights</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentHistoricalInsights.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentHistoricalInsights.map((ha) => (
              <div
                key={ha._id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 truncate">{ha.currentHealthConcern}</span>
                  <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold shrink-0">
                    {ha.status?.replace(/_/g, ' ')}
                  </span>
                </div>
                {(ha.possiblePatterns?.[0] || ha.confidenceAndLimitations) && (
                  <p className="text-slate-600 line-clamp-2">
                    {ha.possiblePatterns?.[0] || ha.confidenceAndLimitations}
                  </p>
                )}
                <div className="flex items-center justify-between text-[11px] pt-1">
                  {ha.doctorReviewRecommended ? (
                    <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>Doctor Review Recommended</span>
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      {ha.relevantRecords?.length || 0} cited record(s)
                    </span>
                  )}
                  <Link
                    to="/dashboard/insights"
                    className="text-brand-600 font-bold hover:underline"
                  >
                    Inspect →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
            <div className="text-xs text-slate-600">
              No longitudinal comparisons generated yet. Submit vitals, symptoms, or reports to analyze patterns against your history.
            </div>
            <Link
              to="/dashboard/insights"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>View Health Insights</span>
            </Link>
          </div>
        )}
      </div>

      {/* 6. Health Overview Cards (Displays actual latest biometrics or empty state) */}
      <HealthOverviewCards
        latestRecord={latestRecord}
        onAddClick={() => setModalOpen(true)}
      />

      {/* 5. Health Analytics Section (Recharts with real historical data or empty state) */}
      <HealthAnalyticsSection
        records={records}
        onAddClick={() => setModalOpen(true)}
      />

      {/* Health Record Modal */}
      <HealthRecordModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchDashboardHealthData}
      />
    </div>
  );
};

export default Dashboard;
