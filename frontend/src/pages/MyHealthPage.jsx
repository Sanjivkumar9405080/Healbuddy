import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  HeartPulse,
  Droplet,
  Scale,
  Gauge,
  Thermometer,
  Calendar,
  Plus,
  Filter,
  Edit2,
  Trash2,
  Clock,
  FileText,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Sparkles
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
import healthRecordService from '../services/healthRecordService';
import HealthRecordModal from '../components/health/HealthRecordModal';
import HistoricalAnalysisCard from '../components/insights/HistoricalAnalysisCard';

const MyHealthPage = () => {
  const [records, setRecords] = useState([]);
  const [latestRecord, setLatestRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Date filter state: 'all' | '7d' | '30d' | 'custom'
  const [dateFilter, setDateFilter] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Active chart tab in My Health analytics
  const [activeChart, setActiveChart] = useState('bp'); // 'bp' | 'sugar' | 'hr' | 'weight'

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [latestHistoricalAnalysis, setLatestHistoricalAnalysis] = useState(null);

  // Fetch records from backend
  const fetchHealthData = async () => {
    setLoading(true);
    setError('');
    try {
      let params = { limit: 100 };
      
      const now = new Date();
      if (dateFilter === '7d') {
        const d7 = new Date();
        d7.setDate(now.getDate() - 7);
        params.startDate = d7.toISOString();
      } else if (dateFilter === '30d') {
        const d30 = new Date();
        d30.setDate(now.getDate() - 30);
        params.startDate = d30.toISOString();
      } else if (dateFilter === 'custom') {
        if (customStart) params.startDate = new Date(customStart).toISOString();
        if (customEnd) params.endDate = new Date(customEnd).toISOString();
      }

      const [recordsRes, latestRes] = await Promise.all([
        healthRecordService.getHealthRecords(params),
        healthRecordService.getLatestHealthRecord()
      ]);

      setRecords(recordsRes.data || []);
      setLatestRecord(latestRes.data || null);
    } catch (err) {
      console.error('Error loading health data:', err);
      setError(err.message || 'Failed to load health records. Please refresh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealthData();
  }, [dateFilter, customStart, customEnd]);

  // Handle Record Deletion
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this health record?')) return;
    try {
      await healthRecordService.deleteHealthRecord(id);
      fetchHealthData();
    } catch (err) {
      alert(err.message || 'Failed to delete record.');
    }
  };

  // Open Edit Modal
  const handleEdit = (record) => {
    setEditingRecord(record);
    setModalOpen(true);
  };

  // Open Add Modal
  const handleAddNew = () => {
    setEditingRecord(null);
    setModalOpen(true);
  };

  // Prepare chronological chart data (oldest to newest)
  const chartData = useMemo(() => {
    return [...records]
      .reverse()
      .map((r) => {
        const d = new Date(r.recordedAt);
        const formattedDate = `${d.getMonth() + 1}/${d.getDate()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        return {
          date: formattedDate,
          systolicBP: r.systolicBP || null,
          diastolicBP: r.diastolicBP || null,
          bloodSugar: r.bloodSugar || null,
          heartRate: r.heartRate || null,
          weight: r.weight || null,
          bmi: r.bmi || null,
          temp: r.bodyTemperature || null,
        };
      });
  }, [records]);

  // Filter out records that don't have the specific metric for the active chart
  const activeChartFilteredData = useMemo(() => {
    if (activeChart === 'bp') return chartData.filter(d => d.systolicBP || d.diastolicBP);
    if (activeChart === 'sugar') return chartData.filter(d => d.bloodSugar);
    if (activeChart === 'hr') return chartData.filter(d => d.heartRate);
    if (activeChart === 'weight') return chartData.filter(d => d.weight);
    return chartData;
  }, [chartData, activeChart]);

  // Pagination for table
  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return records.slice(startIndex, startIndex + pageSize);
  }, [records, currentPage]);

  const totalPages = Math.ceil(records.length / pageSize) || 1;

  // Format timestamp helper
  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Overview Cards Configuration
  const overviewCards = [
    {
      title: 'Blood Pressure',
      unit: 'mmHg',
      icon: Activity,
      color: 'from-blue-500/10 to-brand-500/10 text-brand-600',
      value:
        latestRecord?.systolicBP && latestRecord?.diastolicBP
          ? `${latestRecord.systolicBP} / ${latestRecord.diastolicBP}`
          : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Normal: < 120/80',
    },
    {
      title: 'Heart Rate',
      unit: 'BPM',
      icon: HeartPulse,
      color: 'from-rose-500/10 to-red-500/10 text-rose-600',
      value: latestRecord?.heartRate ? `${latestRecord.heartRate}` : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Resting: 60 - 100',
    },
    {
      title: 'Blood Sugar',
      unit: 'mg/dL',
      icon: Droplet,
      color: 'from-healTeal-500/10 to-emerald-500/10 text-healTeal-600',
      value: latestRecord?.bloodSugar ? `${latestRecord.bloodSugar}` : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Fasting: 70 - 99',
    },
    {
      title: 'Weight',
      unit: 'kg',
      icon: Scale,
      color: 'from-amber-500/10 to-orange-500/10 text-amber-600',
      value: latestRecord?.weight ? `${latestRecord.weight}` : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Target weight',
    },
    {
      title: 'BMI (Body Mass Index)',
      unit: 'kg/m²',
      icon: Gauge,
      color: 'from-purple-500/10 to-indigo-500/10 text-purple-600',
      value: latestRecord?.bmi ? `${latestRecord.bmi}` : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Normal: 18.5 - 24.9',
    },
    {
      title: 'Body Temperature',
      unit: '°C',
      icon: Thermometer,
      color: 'from-teal-500/10 to-cyan-500/10 text-teal-600',
      value: latestRecord?.bodyTemperature ? `${latestRecord.bodyTemperature}` : null,
      recordedAt: latestRecord?.recordedAt,
      target: 'Normal: ~36.5 - 37.5',
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Page Title & Add Record Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              My Health Records
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold border border-brand-200">
              Live Biometrics
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Log and manage your authentic clinical measurements. All data is securely stored in your personal MongoDB vault.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddNew}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 rounded-xl shadow-md shadow-brand-500/20 transition-all self-start sm:self-center"
        >
          <Plus className="w-4 h-4" />
          <span>Log New Record</span>
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Longitudinal Intelligence Comparison from Latest Saved Record */}
      {latestHistoricalAnalysis && (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setLatestHistoricalAnalysis(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              Dismiss comparison
            </button>
          </div>
          <HistoricalAnalysisCard analysis={latestHistoricalAnalysis} />
        </div>
      )}

      {/* 1. Health Overview Cards (6 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {overviewCards.map((card, idx) => {
          const Icon = card.icon;
          const hasData = card.value !== null && card.value !== undefined;

          return (
            <div
              key={idx}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-brand-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {card.unit}
                  </span>
                </div>

                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {card.title}
                </h4>

                {hasData ? (
                  <div className="space-y-1">
                    <div className="text-2xl font-black text-slate-900">
                      {card.value}{' '}
                      <span className="text-xs font-normal text-slate-500">{card.unit}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>Recorded {formatDateTime(card.recordedAt)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-xl font-bold text-slate-400">
                      -- / --
                    </div>
                    <div className="text-[11px] text-slate-500">
                      No data available
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-medium">{card.target}</span>
                <button
                  type="button"
                  onClick={handleAddNew}
                  className="text-brand-600 hover:text-brand-700 font-bold hover:underline"
                >
                  + Add
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Health Analytics Section (Recharts) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-brand-600" />
              Biometric Trajectory & Trends
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Historical trends plotted exclusively from your authentic logged health records
            </p>
          </div>

          {/* Chart Selection Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start md:self-center overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActiveChart('bp')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeChart === 'bp' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Blood Pressure
            </button>
            <button
              type="button"
              onClick={() => setActiveChart('sugar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeChart === 'sugar' ? 'bg-white text-healTeal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Blood Sugar
            </button>
            <button
              type="button"
              onClick={() => setActiveChart('hr')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeChart === 'hr' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Heart Rate
            </button>
            <button
              type="button"
              onClick={() => setActiveChart('weight')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeChart === 'weight' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Weight
            </button>
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="h-72 w-full flex items-center justify-center">
          {activeChartFilteredData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              {activeChart === 'bp' ? (
                <LineChart data={activeChartFilteredData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} unit=" mmHg" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="systolicBP" name="Systolic BP" stroke="#0284c7" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="diastolicBP" name="Diastolic BP" stroke="#0d9488" strokeWidth={2.5} />
                </LineChart>
              ) : activeChart === 'sugar' ? (
                <LineChart data={activeChartFilteredData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} unit=" mg/dL" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="bloodSugar" name="Blood Sugar" stroke="#14b8a6" strokeWidth={2.5} />
                </LineChart>
              ) : activeChart === 'hr' ? (
                <LineChart data={activeChartFilteredData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} unit=" BPM" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="heartRate" name="Heart Rate" stroke="#f43f5e" strokeWidth={2.5} />
                </LineChart>
              ) : (
                <LineChart data={activeChartFilteredData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} unit=" kg" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#8b5cf6" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="bmi" name="BMI" stroke="#38bdf8" strokeWidth={2} strokeDasharray="4 4" />
                </LineChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-3 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 stroke-[1.5]" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-800">
                  No historical measurements recorded yet
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Log your first health reading to generate clinical curves and biomarker charts.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Health Reading</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Health History Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
        
        {/* Header with Date Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-brand-600" />
              Health History Log ({records.length} records)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review, edit, or remove past biometric logs
            </p>
          </div>

          {/* Date Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" /> Range:
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  dateFilter === 'all' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('7d')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  dateFilter === '7d' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('30d')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  dateFilter === '30d' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                30 Days
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('custom')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  dateFilter === 'custom' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Custom
              </button>
            </div>

            {dateFilter === 'custom' && (
              <div className="flex items-center gap-2 pt-2 lg:pt-0">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                />
              </div>
            )}
          </div>
        </div>

        {/* History Table / List */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
            <span className="text-xs">Loading health vault...</span>
          </div>
        ) : paginatedRecords.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3">Date & Time</th>
                  <th className="py-3 px-3">Blood Pressure</th>
                  <th className="py-3 px-3">Heart Rate</th>
                  <th className="py-3 px-3">Blood Sugar</th>
                  <th className="py-3 px-3">Weight / BMI</th>
                  <th className="py-3 px-3">Temp</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedRecords.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {formatDateTime(r.recordedAt)}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.systolicBP && r.diastolicBP ? (
                        <span className="font-semibold text-slate-800">
                          {r.systolicBP}/{r.diastolicBP}{' '}
                          <span className="text-[10px] text-slate-600">mmHg</span>
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.heartRate ? (
                        <span>
                          {r.heartRate} <span className="text-[10px] text-slate-600">BPM</span>
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.bloodSugar ? (
                        <span>
                          {r.bloodSugar} <span className="text-[10px] text-slate-600">mg/dL</span>
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.weight ? (
                        <span>
                          {r.weight} kg
                          {r.bmi ? (
                            <span className="text-[11px] text-brand-700 font-semibold ml-1.5 bg-brand-50 px-1.5 py-0.5 rounded">
                              BMI {r.bmi}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.bodyTemperature ? `${r.bodyTemperature} °C` : <span className="text-slate-300">--</span>}
                    </td>
                    <td className="py-3 px-3 text-slate-500 max-w-xs truncate" title={r.notes || ''}>
                      {r.notes || <span className="text-slate-300 italic">None</span>}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(r)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                          title="Edit record"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r._id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
                <span className="text-slate-500">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-12 text-center space-y-3 max-w-sm mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6 stroke-[1.5]" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-800">No records found</h4>
              <p className="text-xs text-slate-500">
                {dateFilter !== 'all'
                  ? 'No entries recorded in the selected date range. Try switching to "All".'
                  : 'You have not added any health records yet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Record</span>
            </button>
          </div>
        )}

      </div>

      {/* Health Record Modal */}
      <HealthRecordModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={(savedResponse) => {
          if (savedResponse?.historicalAnalysis) {
            setLatestHistoricalAnalysis(savedResponse.historicalAnalysis);
          }
          fetchHealthData();
        }}
        initialData={editingRecord}
      />
    </div>
  );
};

export default MyHealthPage;
