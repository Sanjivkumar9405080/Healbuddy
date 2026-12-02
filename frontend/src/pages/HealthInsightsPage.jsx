import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Activity,
  HeartPulse,
  Scale,
  FileText,
  Sparkles,
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Send,
  Clock,
  FileDown
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import insightsService from '../services/insightsService';
import HistoricalAnalysisCard from '../components/insights/HistoricalAnalysisCard';

const HealthInsightsPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Ad-hoc longitudinal concern analyzer
  const [concernInput, setConcernInput] = useState('');
  const [symptomsInput, setSymptomsInput] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [liveAnalysis, setLiveAnalysis] = useState(null);

  const loadInsights = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await insightsService.getInsightsDashboard();
      setData(res.data || null);
    } catch (err) {
      setError(err.message || 'Unable to load longitudinal health insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const handleRunLongitudinalCheck = async (e) => {
    e.preventDefault();
    const trimmed = concernInput.trim();
    const symptomsList = symptomsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!trimmed && symptomsList.length === 0) {
      setAnalysisError('Enter a health concern or comma-separated symptoms to compare against your history.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError('');
    try {
      const res = await insightsService.runLongitudinalCheck({
        concern: trimmed || symptomsList.join(', '),
        symptoms: symptomsList,
        preferredLanguage
      });
      setLiveAnalysis(res.data || null);
      await loadInsights();
    } catch (err) {
      setAnalysisError(err.message || 'Failed to run longitudinal intelligence check.');
    } finally {
      setAnalyzing(false);
    }
  };

  const bpGlucoseSeries = data?.bpGlucoseSeries || [];
  const weightBmiSeries = data?.weightBmiSeries || [];
  const recurringSymptoms = data?.recurringSymptoms || [];
  const reportComparisons = data?.reportComparisons || [];
  const historicalConnections = data?.historicalConnections || [];
  const doctorRecommendations = data?.doctorRecommendations || [];
  const counts = data?.summaryCounts || {};

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                Health Insights
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200">
                Real-Data Longitudinal Trends
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Verified vitals trajectories, recurring symptom patterns, lab parameter comparisons, and historical connections from your stored records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadInsights}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/dashboard/doctor-reports"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 shadow-sm transition-all"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export Doctor PDF</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Real Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Vital Logs', value: counts.vitalsCount ?? 0, icon: HeartPulse },
          { label: 'Symptom Checks', value: counts.symptomChecksCount ?? 0, icon: Activity },
          { label: 'Lab Reports', value: counts.reportsCount ?? 0, icon: FileText },
          { label: 'Care Schedules', value: counts.schedulesCount ?? 0, icon: Clock },
          { label: 'History Connections', value: counts.connectionsCount ?? 0, icon: Sparkles }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between"
            >
              <div>
                <div className="text-[11px] font-semibold text-slate-500">{item.label}</div>
                <div className="text-xl font-black text-slate-900 mt-0.5">
                  {loading ? '—' : item.value}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-50 text-brand-600 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Ad-hoc Historical Intelligence Check */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Historical Health Intelligence Check
            </h3>
            <p className="text-xs text-slate-500">
              Compare a current concern or symptom list directly against your stored MongoDB medical history.
            </p>
          </div>
        </div>

        <form onSubmit={handleRunLongitudinalCheck} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Current Health Concern
            </label>
            <input
              type="text"
              value={concernInput}
              onChange={(e) => setConcernInput(e.target.value)}
              placeholder="e.g., recurring headache and elevated morning BP"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Symptoms (comma-separated, optional)
            </label>
            <input
              type="text"
              value={symptomsInput}
              onChange={(e) => setSymptomsInput(e.target.value)}
              placeholder="e.g., headache, dizziness, fatigue"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
          </div>
          <div className="md:col-span-3 flex items-end gap-2">
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              aria-label="Preferred Language"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>
            <button
              type="submit"
              disabled={analyzing}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 transition-colors"
            >
              {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{analyzing ? 'Checking...' : 'Analyze'}</span>
            </button>
          </div>
        </form>

        {analysisError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {analysisError}
          </div>
        )}

        {liveAnalysis && <HistoricalAnalysisCard analysis={liveAnalysis} />}
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
          <span className="text-xs font-semibold">Aggregating your longitudinal health records...</span>
        </div>
      ) : (
        <>
          {/* Real-Data Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* BP & Blood Sugar Chart */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-brand-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Blood Pressure &amp; Blood Sugar Trajectory
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {bpGlucoseSeries.length} reading(s)
                </span>
              </div>

              {bpGlucoseSeries.length >= 2 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={bpGlucoseSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line type="monotone" dataKey="systolicBP" name="Systolic BP (mmHg)" stroke="#2563eb" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="diastolicBP" name="Diastolic BP (mmHg)" stroke="#0d9488" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="bloodSugar" name="Blood Sugar (mg/dL)" stroke="#d97706" strokeWidth={2} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-52 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-center p-6 space-y-2">
                  <HeartPulse className="w-7 h-7 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-700">
                    Insufficient real BP / blood sugar points for a trend chart
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs">
                    At least 2 stored readings in My Health are required to plot a genuine trend line.
                  </p>
                  <Link
                    to="/dashboard/my-health"
                    className="text-xs font-bold text-brand-600 hover:underline"
                  >
                    Log readings in My Health →
                  </Link>
                </div>
              )}
            </div>

            {/* Weight & BMI Chart */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4 text-purple-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Weight &amp; BMI Progression
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {weightBmiSeries.length} reading(s)
                </span>
              </div>

              {weightBmiSeries.length >= 2 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightBmiSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#7c3aed" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="bmi" name="BMI (kg/m²)" stroke="#059669" strokeWidth={2} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-52 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-center p-6 space-y-2">
                  <Scale className="w-7 h-7 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-700">
                    Insufficient weight / BMI readings for a progression chart
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs">
                    Log at least 2 weight measurements in My Health to visualize changes over time.
                  </p>
                  <Link
                    to="/dashboard/my-health"
                    className="text-xs font-bold text-brand-600 hover:underline"
                  >
                    Open My Health →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Recurring Symptoms & Doctor Review Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">Recurring Reported Symptoms</h3>
              </div>

              {recurringSymptoms.length > 0 ? (
                <div className="space-y-2">
                  {recurringSymptoms.map((item) => (
                    <div
                      key={item.symptom}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{item.symptom}</span>
                        {item.lastReportedAt && (
                          <div className="text-[11px] text-slate-500">
                            Latest: {new Date(item.lastReportedAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 font-bold border border-brand-200">
                        {item.count}x
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                  No symptom analyses logged yet. Use the Symptom Analyzer to track symptoms over time.
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-brand-600" />
                <h3 className="text-sm font-bold text-slate-900">Doctor Review Signals</h3>
              </div>

              {doctorRecommendations.length > 0 ? (
                <div className="space-y-2.5">
                  {doctorRecommendations.map((rec, idx) => (
                    <div
                      key={`${rec.source}-${idx}`}
                      className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-amber-950">{rec.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white text-amber-800 border border-amber-200 text-[10px] font-bold">
                          {rec.source}
                        </span>
                      </div>
                      {rec.reason && <p className="text-amber-900">{rec.reason}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>No longitudinal patterns or recovery check-ins currently flagged for clinician review.</span>
                </div>
              )}
            </div>
          </div>

          {/* Biomarker Comparison Table (with Explicit Verification Labels) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Lab Biomarker Comparisons Across Reports
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">
                Verification badges separate user-verified values from unverified OCR extractions.
              </span>
            </div>

            {reportComparisons.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reportComparisons.map((comp) => (
                  <div
                    key={comp.parameterName}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{comp.parameterName}</span>
                      <div className="flex items-center gap-1.5 text-[10px] font-bold">
                        {comp.verifiedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {comp.verifiedCount} User Verified
                          </span>
                        )}
                        {comp.unverifiedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            {comp.unverifiedCount} Unverified OCR
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {comp.readings.map((r, idx) => (
                        <div
                          key={`${r.reportId}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-100"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 truncate block">
                              {r.reportName || 'Medical Report'}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {r.uploadedAt ? new Date(r.uploadedAt).toLocaleDateString() : 'N/A'} •{' '}
                              {r.userVerified ? 'User Verified' : 'Unverified OCR'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-slate-900">
                              {r.value} {r.unit || ''}
                            </span>
                            {r.status && (
                              <span
                                className={`block text-[10px] font-bold ${
                                  r.status === 'Above range' || r.status === 'Below range'
                                    ? 'text-rose-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {r.status}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                No extracted medical report biomarkers stored yet. Upload a lab report to compare parameters longitudinally.
              </div>
            )}
          </div>

          {/* Saved Historical Connections */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Recent Historical Health Intelligence Runs
            </h3>
            {historicalConnections.length > 0 ? (
              <div className="space-y-4">
                {historicalConnections.map((ha) => (
                  <HistoricalAnalysisCard key={ha._id} analysis={ha} />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 text-xs text-slate-600">
                No historical intelligence runs recorded yet. Submit new vitals, symptoms, or reports—or run a check above—to generate evidence-backed comparisons.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default HealthInsightsPage;
