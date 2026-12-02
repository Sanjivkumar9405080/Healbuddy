import React, { useState, useMemo } from 'react';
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
import { Activity, Droplet, Scale, LineChart as ChartIcon, Plus, Info } from 'lucide-react';
import { Link } from 'react-router-dom';

const HealthAnalyticsSection = ({ records = [], onAddClick = null }) => {
  const [activeTab, setActiveTab] = useState('bp'); // 'bp' | 'sugar' | 'weight'

  // Format historical records into chronological chart data (oldest to newest)
  const chartData = useMemo(() => {
    return [...records]
      .reverse()
      .map((r) => {
        const d = new Date(r.recordedAt);
        const formattedDate = `${d.getMonth() + 1}/${d.getDate()}`;
        return {
          date: formattedDate,
          fullDate: d.toLocaleDateString(),
          systolicBP: r.systolicBP || null,
          diastolicBP: r.diastolicBP || null,
          bloodSugar: r.bloodSugar || null,
          heartRate: r.heartRate || null,
          weight: r.weight || null,
          bmi: r.bmi || null,
        };
      });
  }, [records]);

  // Tab configurations
  const tabConfigs = {
    bp: {
      name: 'Blood Pressure Trends',
      unit: 'mmHg',
      icon: Activity,
      data: chartData.filter((d) => d.systolicBP || d.diastolicBP),
      description: 'Systolic and diastolic measurements over time',
    },
    sugar: {
      name: 'Blood Sugar Trends',
      unit: 'mg/dL',
      icon: Droplet,
      data: chartData.filter((d) => d.bloodSugar),
      description: 'Fasting and post-meal glucose trajectory',
    },
    weight: {
      name: 'Weight Tracking',
      unit: 'kg',
      icon: Scale,
      data: chartData.filter((d) => d.weight),
      description: 'Longitudinal weight and BMI progression',
    },
  };

  const currentTab = tabConfigs[activeTab];
  const hasData = currentTab.data && currentTab.data.length > 0;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
      {/* Header and Tab Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <ChartIcon className="w-5 h-5 text-brand-600" />
            Biometric Analytics & Trends
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentTab.description}
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl self-start md:self-center">
          <button
            type="button"
            onClick={() => setActiveTab('bp')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'bp'
                ? 'bg-white text-brand-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Blood Pressure
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sugar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'sugar'
                ? 'bg-white text-healTeal-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Blood Sugar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('weight')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'weight'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Weight Tracking
          </button>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="h-72 w-full flex items-center justify-center">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            {activeTab === 'bp' ? (
              <LineChart data={currentTab.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} unit=" mmHg" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="systolicBP" name="Systolic BP" stroke="#0284c7" strokeWidth={2.5} />
                <Line type="monotone" dataKey="diastolicBP" name="Diastolic BP" stroke="#0d9488" strokeWidth={2.5} />
              </LineChart>
            ) : activeTab === 'sugar' ? (
              <LineChart data={currentTab.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} unit=" mg/dL" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="bloodSugar" name="Blood Sugar" stroke="#14b8a6" strokeWidth={2.5} />
              </LineChart>
            ) : (
              <LineChart data={currentTab.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} unit=" kg" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#8b5cf6" strokeWidth={2.5} />
                <Line type="monotone" dataKey="bmi" name="BMI" stroke="#38bdf8" strokeWidth={2} strokeDasharray="4 4" />
              </LineChart>
            )}
          </ResponsiveContainer>
        ) : (
          <div className="flex flex-col items-center justify-center text-center p-6 space-y-3.5 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center">
              <ChartIcon className="w-7 h-7 stroke-[1.5]" />
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-800">
                No historical {currentTab.name.toLowerCase()} available
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                You haven't logged any readings yet. Recording your biometrics allows our AI to detect
                hypertension risks, glucose spikes, and clinical anomalies over time.
              </p>
            </div>

            {onAddClick ? (
              <button
                type="button"
                onClick={onAddClick}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Your First Reading</span>
              </button>
            ) : (
              <Link
                to="/dashboard/my-health"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Your First Reading</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Clinical Disclaimer footer */}
      <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600">
        <Info className="w-3.5 h-3.5 text-slate-600 shrink-0" />
        <span>Trends are calculated strictly from authentic records logged by you or imported from medical lab reports.</span>
      </div>
    </div>
  );
};

export default HealthAnalyticsSection;
