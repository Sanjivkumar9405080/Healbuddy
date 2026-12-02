import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertCircle, Plus, Stethoscope } from 'lucide-react';
import historyService from '../../services/historyService';

const RECORD_TYPE_OPTIONS = [
  { value: 'DOCTOR_CONSULTATION', label: 'Doctor Consultation' },
  { value: 'CONDITION_NOTE', label: 'Past Condition / Diagnosis Note' },
  { value: 'FOLLOW_UP', label: 'Follow-Up Visit / Test Record' },
  { value: 'PRESCRIPTION_RECORD', label: 'Historical Prescription Reference' }
];

const AddHistoryRecordModal = ({ isOpen, onClose, doctors = [], onSuccess }) => {
  const [recordType, setRecordType] = useState('DOCTOR_CONSULTATION');
  const [title, setTitle] = useState('');
  const [problemOrCondition, setProblemOrCondition] = useState('');
  const [recordedAt, setRecordedAt] = useState('');
  const [summary, setSummary] = useState('');
  const [doctorMode, setDoctorMode] = useState('none'); // 'none' | 'existing' | 'new'
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [doctorDetails, setDoctorDetails] = useState({
    name: '',
    specialization: '',
    clinicOrHospital: '',
    phone: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setRecordedAt(now.toISOString().slice(0, 16));
    setTitle('');
    setProblemOrCondition('');
    setSummary('');
    setDoctorMode('none');
    setSelectedDoctorId('');
    setDoctorDetails({ name: '', specialization: '', clinicOrHospital: '', phone: '' });
    setError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter a concise title for this historical record.');
      return;
    }

    if (doctorMode === 'new' && !doctorDetails.name.trim()) {
      setError('Please enter the doctor name or switch doctor linkage to None.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        recordType,
        title: title.trim(),
        problemOrCondition: problemOrCondition.trim(),
        recordedAt: recordedAt ? new Date(recordedAt).toISOString() : new Date().toISOString(),
        summary: summary.trim(),
        doctorId: doctorMode === 'existing' && selectedDoctorId ? selectedDoctorId : undefined,
        doctorDetails: doctorMode === 'new' ? doctorDetails : undefined
      };

      await historyService.createHistoryRecord(payload);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save historical record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-history-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div>
            <h3 id="add-history-modal-title" className="text-lg font-bold text-slate-900">
              Add Permanent Health History Entry
            </h3>
            <p className="text-xs text-slate-500">
              Record past consultations, documented conditions, or follow-ups
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close add history modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="hist-recordType" className="block text-xs font-bold text-slate-700 mb-1">
                  Record Type
                </label>
                <select
                  id="hist-recordType"
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {RECORD_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="hist-recordedAt" className="block text-xs font-bold text-slate-700 mb-1">
                  Date & Time
                </label>
                <input
                  id="hist-recordedAt"
                  type="datetime-local"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="hist-title" className="block text-xs font-bold text-slate-700 mb-1">
                Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="hist-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cardiology Follow-up Consultation"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label htmlFor="hist-problem" className="block text-xs font-bold text-slate-700 mb-1">
                Health Problem / Condition (Optional)
              </label>
              <input
                id="hist-problem"
                type="text"
                value={problemOrCondition}
                onChange={(e) => setProblemOrCondition(e.target.value)}
                placeholder="e.g. Hypertension, Migraine, Thyroid follow-up"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label htmlFor="hist-summary" className="block text-xs font-bold text-slate-700 mb-1">
                Clinical Notes / Summary
              </label>
              <textarea
                id="hist-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Document doctor advice, test follow-up dates, or historical symptoms..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
            </div>

            {/* Optional Doctor Reference */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-brand-600" />
                <span>Doctor Reference (Optional)</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'none', label: 'No Doctor Linked' },
                  { id: 'existing', label: 'Select Saved Doctor' },
                  { id: 'new', label: 'Add New Doctor' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDoctorMode(opt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      doctorMode === opt.id
                        ? 'bg-brand-50 text-brand-700 border-brand-300'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {doctorMode === 'existing' && (
                <select
                  aria-label="Select saved doctor"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">-- Choose a doctor --</option>
                  {doctors.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.name} {doc.specialization ? `(${doc.specialization})` : ''}
                    </option>
                  ))}
                </select>
              )}

              {doctorMode === 'new' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Doctor Name *"
                    aria-label="Doctor Name"
                    value={doctorDetails.name}
                    onChange={(e) =>
                      setDoctorDetails((p) => ({ ...p, name: e.target.value }))
                    }
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Specialization"
                    aria-label="Doctor Specialization"
                    value={doctorDetails.specialization}
                    onChange={(e) =>
                      setDoctorDetails((p) => ({ ...p, specialization: e.target.value }))
                    }
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Clinic / Hospital"
                    aria-label="Clinic or Hospital"
                    value={doctorDetails.clinicOrHospital}
                    onChange={(e) =>
                      setDoctorDetails((p) => ({ ...p, clinicOrHospital: e.target.value }))
                    }
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Phone (Optional)"
                    aria-label="Doctor Phone"
                    value={doctorDetails.phone}
                    onChange={(e) =>
                      setDoctorDetails((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Save to Permanent History</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddHistoryRecordModal;
