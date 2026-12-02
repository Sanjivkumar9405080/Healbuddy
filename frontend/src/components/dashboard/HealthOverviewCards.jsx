import React from 'react';
import { Activity, HeartPulse, Droplet, Scale, Gauge, Plus, Info, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

const HealthOverviewCards = ({ latestRecord = null, onAddClick = null }) => {
  const metricsList = [
    {
      id: 'bp',
      name: 'Blood Pressure',
      unit: 'mmHg',
      icon: Activity,
      target: 'Target: < 120/80',
      color: 'from-blue-500/10 to-brand-500/10 text-brand-600',
      borderColor: 'hover:border-brand-300',
      reading:
        latestRecord?.systolicBP && latestRecord?.diastolicBP
          ? `${latestRecord.systolicBP} / ${latestRecord.diastolicBP}`
          : null,
      recordedAt: latestRecord?.recordedAt,
    },
    {
      id: 'hr',
      name: 'Heart Rate',
      unit: 'BPM',
      icon: HeartPulse,
      target: 'Resting: 60 - 100',
      color: 'from-rose-500/10 to-red-500/10 text-rose-600',
      borderColor: 'hover:border-rose-300',
      reading: latestRecord?.heartRate ? `${latestRecord.heartRate}` : null,
      recordedAt: latestRecord?.recordedAt,
    },
    {
      id: 'glucose',
      name: 'Blood Sugar',
      unit: 'mg/dL',
      icon: Droplet,
      target: 'Fasting: 70 - 99',
      color: 'from-healTeal-500/10 to-emerald-500/10 text-healTeal-600',
      borderColor: 'hover:border-healTeal-300',
      reading: latestRecord?.bloodSugar ? `${latestRecord.bloodSugar}` : null,
      recordedAt: latestRecord?.recordedAt,
    },
    {
      id: 'bmi',
      name: 'Body Mass Index',
      unit: 'BMI',
      icon: Gauge,
      target: 'Normal: 18.5 - 24.9',
      color: 'from-purple-500/10 to-indigo-500/10 text-purple-600',
      borderColor: 'hover:border-purple-300',
      reading: latestRecord?.bmi ? `${latestRecord.bmi}` : null,
      recordedAt: latestRecord?.recordedAt,
    },
    {
      id: 'weight',
      name: 'Weight',
      unit: 'kg',
      icon: Scale,
      target: 'Healthy range target',
      color: 'from-amber-500/10 to-orange-500/10 text-amber-600',
      borderColor: 'hover:border-amber-300',
      reading: latestRecord?.weight ? `${latestRecord.weight}` : null,
      recordedAt: latestRecord?.recordedAt,
    },
  ];

  const formatShortDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            Current Health Vitals
          </h3>
          <p className="text-xs text-slate-500">
            {latestRecord
              ? `Latest update: ${new Date(latestRecord.recordedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
              : 'Real biometric records from your profile (No simulated or synthetic metrics)'}
          </p>
        </div>
        {onAddClick ? (
          <button
            type="button"
            onClick={onAddClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Record</span>
          </button>
        ) : (
          <Link
            to="/dashboard/my-health"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Record</span>
          </Link>
        )}
      </div>

      {/* Grid of 5 Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {metricsList.map((metric) => {
          const Icon = metric.icon;
          const hasData = metric.reading !== null;

          return (
            <div
              key={metric.id}
              className={`bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs transition-all duration-200 ${metric.borderColor} flex flex-col justify-between`}
            >
              <div>
                {/* Card Top: Icon & Target */}
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${metric.color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {metric.unit}
                  </span>
                </div>

                {/* Metric Name */}
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {metric.name}
                </h4>

                {/* Value Display */}
                {hasData ? (
                  <div className="space-y-1">
                    <div className="text-2xl font-black text-slate-900">
                      {metric.reading}{' '}
                      <span className="text-xs font-normal text-slate-500">{metric.unit}</span>
                    </div>
                    {metric.recordedAt && (
                      <div className="text-[10px] text-slate-600 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{formatShortDate(metric.recordedAt)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-xl font-bold text-slate-400">
                      -- / --
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                      <Info className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>No data available yet</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer: Target & CTA */}
              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] text-slate-600 font-medium truncate max-w-[110px]">
                  {metric.target}
                </span>

                {onAddClick ? (
                  <button
                    type="button"
                    onClick={onAddClick}
                    className="text-[11px] font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                ) : (
                  <Link
                    to="/dashboard/my-health"
                    className="text-[11px] font-bold text-brand-600 hover:text-brand-700 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default HealthOverviewCards;
