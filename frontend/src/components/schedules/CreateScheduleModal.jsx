import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Upload,
  Loader2,
  AlertCircle,
  Stethoscope,
  ShieldCheck
} from 'lucide-react';
import scheduleService from '../../services/scheduleService';
import historyService from '../../services/historyService';

const ACTIVITY_TYPES = [
  { value: 'MEDICINE', label: 'Medicine' },
  { value: 'TEST', label: 'Diagnostic Test' },
  { value: 'FOLLOW_UP_APPOINTMENT', label: 'Follow-Up Appointment' },
  { value: 'REST', label: 'Rest Instruction' },
  { value: 'EXERCISE', label: 'Exercise' },
  { value: 'MONITORING', label: 'Vitals Monitoring' },
  { value: 'OTHER', label: 'Other Doctor Instruction' }
];

const emptyActivity = () => ({
  activityType: 'MEDICINE',
  medicineName: '',
  strength: '',
  dosage: '',
  frequency: '',
  title: '',
  instructions: '',
  reminderTimesText: '08:00, 20:00',
  userConfirmed: false
});

const CreateScheduleModal = ({ isOpen, onClose, defaultTimezone = 'UTC', onCreated, onDraftExtracted }) => {
  const [mode, setMode] = useState('manual'); // 'manual' | 'prescription'
  const [doctors, setDoctors] = useState([]);

  // Manual form fields
  const [healthProblem, setHealthProblem] = useState('');
  const [doctorMode, setDoctorMode] = useState('new'); // 'existing' | 'new'
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [doctorDetails, setDoctorDetails] = useState({
    name: '',
    specialization: '',
    clinicOrHospital: '',
    contact: ''
  });
  const [consultationDate, setConsultationDate] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [timezone, setTimezone] = useState(defaultTimezone || 'UTC');
  const [prescribedInstructions, setPrescribedInstructions] = useState('');
  const [activities, setActivities] = useState([emptyActivity()]);
  const [activateImmediately, setActivateImmediately] = useState(false);
  const [prescriptionUserConfirmed, setPrescriptionUserConfirmed] = useState(false);

  // Prescription upload mode
  const [prescriptionFile, setPrescriptionFile] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextWeek = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setConsultationDate(today);
    setStartDate(today);
    setEndDate(nextWeek);
    setFollowUpDate('');
    setTimezone(defaultTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    setHealthProblem('');
    setDoctorDetails({ name: '', specialization: '', clinicOrHospital: '', contact: '' });
    setSelectedDoctorId('');
    setPrescribedInstructions('');
    setActivities([emptyActivity()]);
    setActivateImmediately(false);
    setPrescriptionUserConfirmed(false);
    setPrescriptionFile(null);
    setError('');
    setMode('manual');

    historyService
      .getDoctors()
      .then((res) => {
        const list = res.data || [];
        setDoctors(list);
        if (list.length > 0) setDoctorMode('existing');
      })
      .catch(() => {});
  }, [isOpen, defaultTimezone]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const updateActivity = (idx, field, val) => {
    setActivities((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: val } : a)));
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!healthProblem.trim()) {
      setError('Please enter the health problem or condition.');
      return;
    }
    if (doctorMode === 'new' && !doctorDetails.name.trim()) {
      setError('Please provide the treating doctor’s name.');
      return;
    }
    if (doctorMode === 'existing' && !selectedDoctorId) {
      setError('Please select a saved doctor or add new doctor details.');
      return;
    }

    const mappedActivities = activities.map((a) => ({
      activityType: a.activityType,
      medicineName: a.medicineName.trim(),
      strength: a.strength.trim(),
      dosage: a.dosage.trim(),
      frequency: a.frequency.trim(),
      title: (a.title || a.medicineName || a.activityType).trim(),
      instructions: a.instructions.trim(),
      reminderTimes: a.reminderTimesText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      userConfirmed: a.userConfirmed === true
    }));

    if (activateImmediately) {
      if (!prescriptionUserConfirmed) {
        setError('Please confirm that all schedule instructions match your doctor’s prescription.');
        return;
      }
      if (mappedActivities.some((a) => !a.userConfirmed)) {
        setError('Every activity item must be individually confirmed before activating reminders.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        healthProblem: healthProblem.trim(),
        doctorId: doctorMode === 'existing' ? selectedDoctorId : undefined,
        doctorDetails: doctorMode === 'new' ? doctorDetails : undefined,
        consultationDate,
        startDate,
        endDate,
        followUpDate: followUpDate || null,
        timezone: timezone.trim(),
        prescribedInstructions,
        activities: mappedActivities,
        activateImmediately,
        prescriptionUserConfirmed
      };
      const res = await scheduleService.createSchedule(payload);
      onCreated(res.data);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create care schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrescriptionUpload = async (e) => {
    e.preventDefault();
    setError('');
    if (!prescriptionFile) {
      setError('Please choose a PDF, JPG, or PNG prescription file.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('prescriptionFile', prescriptionFile);
      if (healthProblem.trim()) fd.append('healthProblem', healthProblem.trim());
      if (startDate) fd.append('startDate', startDate);
      if (endDate) fd.append('endDate', endDate);
      if (followUpDate) fd.append('followUpDate', followUpDate);
      fd.append('timezone', timezone.trim() || 'UTC');

      const res = await scheduleService.extractPrescription(fd);
      onDraftExtracted(res.data);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to extract prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-schedule-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div>
            <h3 id="create-schedule-modal-title" className="text-lg font-bold text-slate-900">
              New Doctor-Prescribed Care Schedule
            </h3>
            <p className="text-xs text-slate-500">
              Enter doctor instructions directly or extract from an uploaded prescription for review
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close schedule modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-100 pb-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('manual');
              setError('');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              mode === 'manual'
                ? 'bg-brand-50 text-brand-700 border-brand-300'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Manual Doctor Schedule
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('prescription');
              setError('');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              mode === 'prescription'
                ? 'bg-teal-50 text-teal-800 border-teal-300'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Upload Prescription (Draft Review)
          </button>
        </div>

        {mode === 'prescription' ? (
          <form onSubmit={handlePrescriptionUpload} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
                Uploaded prescriptions create an inactive <strong>DRAFT</strong> schedule first. Every extracted medication, dosage, frequency, and reminder time must be reviewed and confirmed by you before any reminders become active.
              </div>

              <div>
                <label htmlFor="rx-file" className="block font-bold text-slate-700 mb-1">
                  Prescription Document (PDF, JPG, PNG) *
                </label>
                <input
                  id="rx-file"
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/jpg"
                  onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rx-problem" className="block font-bold text-slate-700 mb-1">
                    Health Problem / Condition (Optional)
                  </label>
                  <input
                    id="rx-problem"
                    type="text"
                    value={healthProblem}
                    onChange={(e) => setHealthProblem(e.target.value)}
                    placeholder="e.g. Upper Respiratory Infection"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="rx-tz" className="block font-bold text-slate-700 mb-1">
                    Schedule Timezone
                  </label>
                  <input
                    id="rx-tz"
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="rx-start" className="block font-bold text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    id="rx-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="rx-end" className="block font-bold text-slate-700 mb-1">
                    End Date
                  </label>
                  <input
                    id="rx-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-2.5 shrink-0">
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
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{submitting ? 'Extracting...' : 'Extract to Draft for Verification'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sched-problem" className="block font-bold text-slate-700 mb-1">
                    Health Problem / Condition *
                  </label>
                  <input
                    id="sched-problem"
                    type="text"
                    value={healthProblem}
                    onChange={(e) => setHealthProblem(e.target.value)}
                    placeholder="e.g. Hypertension Management"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="sched-timezone" className="block font-bold text-slate-700 mb-1">
                    Schedule Timezone *
                  </label>
                  <input
                    id="sched-timezone"
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="e.g. Asia/Kolkata"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Doctor Info */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-brand-600" />
                    <span>Prescribing Doctor</span>
                  </span>
                  {doctors.length > 0 && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDoctorMode('existing')}
                        className={`px-2.5 py-1 rounded-lg font-bold border ${
                          doctorMode === 'existing' ? 'bg-brand-50 text-brand-700 border-brand-300' : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Saved Doctor
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoctorMode('new')}
                        className={`px-2.5 py-1 rounded-lg font-bold border ${
                          doctorMode === 'new' ? 'bg-brand-50 text-brand-700 border-brand-300' : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        New Doctor
                      </button>
                    </div>
                  )}
                </div>

                {doctorMode === 'existing' && doctors.length > 0 ? (
                  <select
                    aria-label="Select prescribing doctor"
                    value={selectedDoctorId}
                    onChange={(e) => setSelectedDoctorId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">-- Select doctor --</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} {d.specialization ? `(${d.specialization})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Doctor Name *"
                      aria-label="Doctor Name"
                      value={doctorDetails.name}
                      onChange={(e) => setDoctorDetails((p) => ({ ...p, name: e.target.value }))}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Specialization"
                      aria-label="Doctor Specialization"
                      value={doctorDetails.specialization}
                      onChange={(e) => setDoctorDetails((p) => ({ ...p, specialization: e.target.value }))}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Clinic / Hospital"
                      aria-label="Clinic or Hospital"
                      value={doctorDetails.clinicOrHospital}
                      onChange={(e) => setDoctorDetails((p) => ({ ...p, clinicOrHospital: e.target.value }))}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Contact (Optional)"
                      aria-label="Clinic Contact"
                      value={doctorDetails.contact}
                      onChange={(e) => setDoctorDetails((p) => ({ ...p, contact: e.target.value }))}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="sched-consultDate" className="block font-bold text-slate-700 mb-1">Consultation</label>
                  <input id="sched-consultDate" type="date" value={consultationDate} onChange={(e) => setConsultationDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label htmlFor="sched-startDate" className="block font-bold text-slate-700 mb-1">Start Date *</label>
                  <input id="sched-startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label htmlFor="sched-endDate" className="block font-bold text-slate-700 mb-1">End Date *</label>
                  <input id="sched-endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label htmlFor="sched-followUp" className="block font-bold text-slate-700 mb-1">Follow-Up</label>
                  <input id="sched-followUp" type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" />
                </div>
              </div>

              <div>
                <label htmlFor="sched-instructions" className="block font-bold text-slate-700 mb-1">
                  Prescribed Instructions
                </label>
                <textarea
                  id="sched-instructions"
                  rows={2}
                  value={prescribedInstructions}
                  onChange={(e) => setPrescribedInstructions(e.target.value)}
                  placeholder="Exact doctor advice from consultation or prescription..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl resize-none"
                />
              </div>

              {/* Activities List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Doctor-Prescribed Activities & Medicines</span>
                  <button
                    type="button"
                    onClick={() => setActivities((prev) => [...prev, emptyActivity()])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold border border-brand-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Activity</span>
                  </button>
                </div>

                {activities.map((act, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        aria-label={`Activity ${idx + 1} type`}
                        value={act.activityType}
                        onChange={(e) => updateActivity(idx, 'activityType', e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {ACTIVITY_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      {activities.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setActivities((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove activity ${idx + 1}`}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {act.activityType === 'MEDICINE' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          placeholder="Medicine name *"
                          value={act.medicineName}
                          onChange={(e) => updateActivity(idx, 'medicineName', e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Strength (e.g. 500mg)"
                          value={act.strength}
                          onChange={(e) => updateActivity(idx, 'strength', e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Dosage (e.g. 1 tab)"
                          value={act.dosage}
                          onChange={(e) => updateActivity(idx, 'dosage', e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Frequency (e.g. Twice daily)"
                          value={act.frequency}
                          onChange={(e) => updateActivity(idx, 'frequency', e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                    ) : (
                      <input
                        type="text"
                        placeholder="Activity title (e.g. Fasting lipid blood test)"
                        value={act.title}
                        onChange={(e) => updateActivity(idx, 'title', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                      />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Reminder times (HH:mm, comma-separated)"
                        aria-label={`Activity ${idx + 1} reminder times`}
                        value={act.reminderTimesText}
                        onChange={(e) => updateActivity(idx, 'reminderTimesText', e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Exact instructions (e.g. After food)"
                        value={act.instructions}
                        onChange={(e) => updateActivity(idx, 'instructions', e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={act.userConfirmed}
                        onChange={(e) => updateActivity(idx, 'userConfirmed', e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-brand-600"
                      />
                      <span>I confirm this instruction matches my doctor’s prescription</span>
                    </label>
                  </div>
                ))}
              </div>

              {/* Activation Confirmation */}
              <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-2">
                <label className="flex items-center gap-2 font-bold text-teal-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateImmediately}
                    onChange={(e) => setActivateImmediately(e.target.checked)}
                    className="w-4 h-4 rounded border-teal-400 text-teal-600"
                  />
                  <span>Activate reminders immediately upon save (otherwise saved as DRAFT)</span>
                </label>

                {activateImmediately && (
                  <label className="flex items-start gap-2 text-teal-900 cursor-pointer pl-6">
                    <input
                      type="checkbox"
                      checked={prescriptionUserConfirmed}
                      onChange={(e) => setPrescriptionUserConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-teal-400 text-teal-600"
                    />
                    <span>
                      I have verified all medicine names, doses, timings, and dates directly against my doctor’s prescription.
                    </span>
                  </label>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-2.5 shrink-0">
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
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{activateImmediately ? 'Confirm & Activate Schedule' : 'Save Schedule as Draft'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CreateScheduleModal;
