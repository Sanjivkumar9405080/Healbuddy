import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  Eye
} from 'lucide-react';
import scheduleService from '../../services/scheduleService';
import PrivateDocumentPreviewModal from '../common/PrivateDocumentPreviewModal';

const PrescriptionVerifyModal = ({ draftData, onClose, onActivated }) => {
  const schedule = draftData?.schedule;
  const [healthProblem, setHealthProblem] = useState(schedule?.healthProblem || '');
  const [doctorName, setDoctorName] = useState(schedule?.doctorDetails?.name || '');
  const [instructions, setInstructions] = useState(schedule?.prescription?.instructions || '');
  const [startDate, setStartDate] = useState(
    schedule?.startDate ? new Date(schedule.startDate).toISOString().slice(0, 10) : ''
  );
  const [endDate, setEndDate] = useState(
    schedule?.endDate ? new Date(schedule.endDate).toISOString().slice(0, 10) : ''
  );
  const [timezone, setTimezone] = useState(schedule?.timezone || 'UTC');
  const [activities, setActivities] = useState([]);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState({ open: false, url: '', mimeType: '' });

  useEffect(() => {
    setHealthProblem(schedule?.healthProblem || '');
    setDoctorName(schedule?.doctorDetails?.name || '');
    setInstructions(schedule?.prescription?.instructions || '');
    setStartDate(schedule?.startDate ? new Date(schedule.startDate).toISOString().slice(0, 10) : '');
    setEndDate(schedule?.endDate ? new Date(schedule.endDate).toISOString().slice(0, 10) : '');
    setTimezone(schedule?.timezone || 'UTC');
    setActivities(
      (draftData?.activities || []).map((a) => ({
        ...a,
        reminderTimesText: (a.reminderTimes || []).join(', '),
        userConfirmed: Boolean(a.userConfirmed)
      }))
    );
    setError('');
  }, [draftData, schedule]);

  if (!schedule) return null;

  const updateActivity = (idx, field, val) => {
    setActivities((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: val } : a)));
  };

  const handleOpenPrescription = async () => {
    try {
      const { blob, contentType } = await scheduleService.fetchPrescriptionFileBlob(schedule._id);
      const url = window.URL.createObjectURL(blob);
      setPreviewDoc({ open: true, url, mimeType: contentType });
    } catch (err) {
      setError(err.message || 'Unable to load prescription document.');
    }
  };

  const handleSaveAndActivate = async (activateNow = true) => {
    setError('');
    if (!healthProblem.trim()) {
      setError('Health problem or condition is required.');
      return;
    }

    const mapped = activities.map((a) => ({
      activityType: a.activityType || 'MEDICINE',
      medicineName: (a.medicineName || '').trim(),
      strength: (a.strength || '').trim(),
      dosage: (a.dosage || '').trim(),
      frequency: (a.frequency || '').trim(),
      title: (a.title || a.medicineName || 'Care Instruction').trim(),
      instructions: (a.instructions || '').trim(),
      reminderTimes: String(a.reminderTimesText || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      entrySource: a.entrySource || 'PRESCRIPTION_EXTRACTED',
      userConfirmed: a.userConfirmed === true
    }));

    if (activateNow) {
      if (mapped.length === 0) {
        setError('Add at least one activity from the prescription before activating.');
        return;
      }
      if (mapped.some((a) => !a.userConfirmed)) {
        setError('You must explicitly check and confirm every item against your prescription before activating reminders.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await scheduleService.updateSchedule(schedule._id, {
        healthProblem: healthProblem.trim(),
        doctorDetails: doctorName.trim()
          ? { ...(schedule.doctorDetails || {}), name: doctorName.trim() }
          : undefined,
        prescribedInstructions: instructions,
        startDate,
        endDate,
        timezone,
        activities: mapped
      });

      if (activateNow) {
        const res = await scheduleService.activateSchedule(schedule._id);
        onActivated(res.data);
      } else {
        onActivated({ schedule });
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to verify and activate schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rx-verify-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/70 shrink-0">
          <div>
            <h3 id="rx-verify-modal-title" className="text-lg font-bold text-slate-900">
              Review & Confirm Extracted Prescription
            </h3>
            <p className="text-xs text-amber-900">
              Reminders stay OFF until you verify each medication, dosage, frequency, and reminder time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close prescription verification modal"
            className="p-2 rounded-xl text-slate-500 hover:bg-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {schedule.prescription?.originalDocumentPreserved && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-semibold text-slate-700">
                Original file: {schedule.prescription.originalFileName}
                {schedule.prescription.ocrConfidence != null ? ` (OCR ${schedule.prescription.ocrConfidence}%)` : ''}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleOpenPrescription}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold border border-brand-200"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Uploaded Prescription</span>
                </button>
                {schedule.prescription?.rawExtractedText && (
                  <button
                    type="button"
                    onClick={() => setShowRawOcr((p) => !p)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-600"
                  >
                    {showRawOcr ? 'Hide OCR Text' : 'View Raw OCR Text'}
                  </button>
                )}
              </div>
            </div>
          )}

          {showRawOcr && (
            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] whitespace-pre-wrap max-h-40 overflow-y-auto">
              {schedule.prescription.rawExtractedText}
            </pre>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Health Problem *</label>
              <input
                type="text"
                value={healthProblem}
                onChange={(e) => setHealthProblem(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Doctor Name</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Extracted Items (Confirm Each Row)</span>
              <button
                type="button"
                onClick={() =>
                  setActivities((prev) => [
                    ...prev,
                    {
                      activityType: 'MEDICINE',
                      medicineName: '',
                      strength: '',
                      dosage: '',
                      frequency: '',
                      title: '',
                      instructions: '',
                      reminderTimesText: '09:00',
                      userConfirmed: false
                    }
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold border border-brand-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            {activities.map((act, idx) => (
              <div key={idx} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Item #{idx + 1} ({act.activityType})</span>
                  <button
                    type="button"
                    onClick={() => setActivities((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input type="text" placeholder="Medicine / Title" value={act.medicineName || act.title || ''} onChange={(e) => updateActivity(idx, act.activityType === 'MEDICINE' ? 'medicineName' : 'title', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                  <input type="text" placeholder="Strength" value={act.strength || ''} onChange={(e) => updateActivity(idx, 'strength', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                  <input type="text" placeholder="Dosage" value={act.dosage || ''} onChange={(e) => updateActivity(idx, 'dosage', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                  <input type="text" placeholder="Times (e.g. 08:00, 20:00)" value={act.reminderTimesText || ''} onChange={(e) => updateActivity(idx, 'reminderTimesText', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                </div>
                <input type="text" placeholder="Exact instructions" value={act.instructions || ''} onChange={(e) => updateActivity(idx, 'instructions', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(act.userConfirmed)}
                    onChange={(e) => updateActivity(idx, 'userConfirmed', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>I verify this exact medicine, dose, frequency, and timing matches my prescription</span>
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-wrap justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSaveAndActivate(false)}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
          >
            Keep as Draft
          </button>
          <button
            type="button"
            onClick={() => handleSaveAndActivate(true)}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>Confirm & Activate Reminders</span>
          </button>
        </div>
      </div>

      <PrivateDocumentPreviewModal
        isOpen={previewDoc.open}
        url={previewDoc.url}
        mimeType={previewDoc.mimeType}
        fileName={schedule.prescription?.originalFileName || 'prescription'}
        onClose={() => {
          if (previewDoc.url) window.URL.revokeObjectURL(previewDoc.url);
          setPreviewDoc({ open: false, url: '', mimeType: '' });
        }}
      />
    </div>
  );
};

export default PrescriptionVerifyModal;
