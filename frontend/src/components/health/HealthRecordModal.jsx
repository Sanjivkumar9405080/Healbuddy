import React, { useState, useEffect, useRef } from 'react';
import { X, Calendar, Activity, HeartPulse, Droplet, Scale, Gauge, Thermometer, FileText, Loader2, AlertCircle, Sparkles } from 'lucide-react';
import healthRecordService from '../../services/healthRecordService';

const HealthRecordModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
  const modalRef = useRef(null);
  const [formData, setFormData] = useState({
    recordedAt: '',
    systolicBP: '',
    diastolicBP: '',
    heartRate: '',
    bloodSugar: '',
    weight: '',
    height: '',
    bodyTemperature: '',
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Format current date for datetime-local input (YYYY-MM-DDTHH:mm)
  const formatDatetimeForInput = (dateInput) => {
    const d = dateInput ? new Date(dateInput) : new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  useEffect(() => {
    if (initialData) {
      setFormData({
        recordedAt: formatDatetimeForInput(initialData.recordedAt),
        systolicBP: initialData.systolicBP ?? '',
        diastolicBP: initialData.diastolicBP ?? '',
        heartRate: initialData.heartRate ?? '',
        bloodSugar: initialData.bloodSugar ?? '',
        weight: initialData.weight ?? '',
        height: initialData.height ?? '',
        bodyTemperature: initialData.bodyTemperature ?? '',
        notes: initialData.notes ?? '',
      });
    } else {
      setFormData({
        recordedAt: formatDatetimeForInput(new Date()),
        systolicBP: '',
        diastolicBP: '',
        heartRate: '',
        bloodSugar: '',
        weight: '',
        height: '',
        bodyTemperature: '',
        notes: '',
      });
    }
    setError('');
  }, [initialData, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (!loading) onClose();
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const timer = window.setTimeout(() => {
      if (modalRef.current) {
        const firstFocusable = modalRef.current.querySelector('input, button');
        firstFocusable?.focus();
      }
    }, 0);

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  // Live BMI preview computation
  const calculateLiveBMI = () => {
    const w = parseFloat(formData.weight);
    const h = parseFloat(formData.height);
    if (!w || !h || w <= 0 || h <= 0) return null;
    const heightInMeters = h > 3 ? h / 100 : h;
    return (w / (heightInMeters * heightInMeters)).toFixed(1);
  };

  const liveBMI = calculateLiveBMI();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Check that at least one metric or note is entered
    const hasData =
      formData.systolicBP ||
      formData.diastolicBP ||
      formData.heartRate ||
      formData.bloodSugar ||
      formData.weight ||
      formData.height ||
      formData.bodyTemperature ||
      formData.notes.trim();

    if (!hasData) {
      setError('Please provide at least one biometric reading or note.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        recordedAt: formData.recordedAt ? new Date(formData.recordedAt).toISOString() : new Date().toISOString(),
        systolicBP: formData.systolicBP !== '' ? Number(formData.systolicBP) : null,
        diastolicBP: formData.diastolicBP !== '' ? Number(formData.diastolicBP) : null,
        heartRate: formData.heartRate !== '' ? Number(formData.heartRate) : null,
        bloodSugar: formData.bloodSugar !== '' ? Number(formData.bloodSugar) : null,
        weight: formData.weight !== '' ? Number(formData.weight) : null,
        height: formData.height !== '' ? Number(formData.height) : null,
        bodyTemperature: formData.bodyTemperature !== '' ? Number(formData.bodyTemperature) : null,
        notes: formData.notes.trim(),
      };

      const saved = initialData?._id
        ? await healthRecordService.updateHealthRecord(initialData._id, payload)
        : await healthRecordService.createHealthRecord(payload);

      onSuccess(saved);
      onClose();
    } catch (err) {
      const msg = err.message || err.data?.message || 'Failed to save health record. Please verify your entries.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="health-record-modal-title"
      className="fixed inset-0 !mt-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        ref={modalRef}
        className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-brand-50/50 to-healTeal-50/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white flex items-center justify-center shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 id="health-record-modal-title" className="text-lg font-bold text-slate-900">
                {initialData ? 'Edit Health Record' : 'Log New Health Record'}
              </h3>
              <p className="text-xs text-slate-500">
                Enter your latest biometric measurements (all metrics optional)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close health record modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Recorded Date / Time */}
          <div>
            <label
              htmlFor="hr-recordedAt"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1"
            >
              Date & Time Recorded <span className="text-rose-500">*</span>
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Calendar className="w-4 h-4" />
              </div>
              <input
                id="hr-recordedAt"
                type="datetime-local"
                name="recordedAt"
                required
                value={formData.recordedAt}
                onChange={handleChange}
                className="block w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Blood Pressure Grid */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-brand-600" /> Blood Pressure (mmHg)
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="hr-systolicBP" className="block text-[11px] font-medium text-slate-500 mb-1">
                  Systolic (Top)
                </label>
                <input
                  id="hr-systolicBP"
                  type="number"
                  name="systolicBP"
                  placeholder="e.g. 120"
                  min="40"
                  max="300"
                  value={formData.systolicBP}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hr-diastolicBP" className="block text-[11px] font-medium text-slate-500 mb-1">
                  Diastolic (Bottom)
                </label>
                <input
                  id="hr-diastolicBP"
                  type="number"
                  name="diastolicBP"
                  placeholder="e.g. 80"
                  min="30"
                  max="200"
                  value={formData.diastolicBP}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Heart Rate & Blood Sugar Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="hr-heartRate" className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <HeartPulse className="w-3.5 h-3.5 text-rose-500" /> Heart Rate (BPM)
              </label>
              <input
                id="hr-heartRate"
                type="number"
                name="heartRate"
                placeholder="e.g. 72"
                min="25"
                max="280"
                value={formData.heartRate}
                onChange={handleChange}
                className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="hr-bloodSugar" className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Droplet className="w-3.5 h-3.5 text-healTeal-600" /> Blood Sugar (mg/dL)
              </label>
              <input
                id="hr-bloodSugar"
                type="number"
                name="bloodSugar"
                placeholder="e.g. 95"
                min="20"
                max="1000"
                value={formData.bloodSugar}
                onChange={handleChange}
                className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Weight, Height & Live BMI Preview */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-purple-600" /> Body Composition
              </span>
              {liveBMI && (
                <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Auto BMI: {liveBMI}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="hr-weight" className="block text-[11px] font-medium text-slate-500 mb-1">
                  Weight (kg)
                </label>
                <input
                  id="hr-weight"
                  type="number"
                  step="0.1"
                  name="weight"
                  placeholder="e.g. 70.5"
                  min="1"
                  max="500"
                  value={formData.weight}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="hr-height" className="block text-[11px] font-medium text-slate-500 mb-1">
                  Height (cm)
                </label>
                <input
                  id="hr-height"
                  type="number"
                  step="0.5"
                  name="height"
                  placeholder="e.g. 175"
                  min="30"
                  max="300"
                  value={formData.height}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Body Temperature */}
          <div>
            <label htmlFor="hr-bodyTemperature" className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <Thermometer className="w-3.5 h-3.5 text-amber-500" /> Body Temperature (°C)
            </label>
            <input
              id="hr-bodyTemperature"
              type="number"
              step="0.1"
              name="bodyTemperature"
              placeholder="e.g. 36.6"
              min="25"
              max="45"
              value={formData.bodyTemperature}
              onChange={handleChange}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          {/* Clinical Notes */}
          <div>
            <label htmlFor="hr-notes" className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-slate-400" /> Notes & Symptoms (Optional)
            </label>
            <textarea
              id="hr-notes"
              name="notes"
              rows={2}
              maxLength={1000}
              placeholder="Any context (e.g. Post-workout, felt slightly dizzy, took prescription medication)..."
              value={formData.notes}
              onChange={handleChange}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none resize-none"
            />
          </div>
          </div>

          {/* Modal Actions */}
          <div className="px-6 py-4 flex items-center justify-end gap-3 border-t border-slate-100 bg-white shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 rounded-xl shadow-md transition-all disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{initialData ? 'Update Record' : 'Save Health Record'}</span>
              )}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

export default HealthRecordModal;
