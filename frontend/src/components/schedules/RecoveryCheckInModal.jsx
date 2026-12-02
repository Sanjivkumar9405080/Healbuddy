import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertCircle, HeartHandshake, AlertTriangle } from 'lucide-react';
import scheduleService from '../../services/scheduleService';

const RecoveryCheckInModal = ({ schedule, isOpen, onClose, onSubmitted }) => {
  const [feelingTrend, setFeelingTrend] = useState('BETTER');
  const [symptomStillPresent, setSymptomStillPresent] = useState(true);
  const [intensityChange, setIntensityChange] = useState('DECREASED');
  const [followedInstructions, setFollowedInstructions] = useState(true);
  const [severity, setSeverity] = useState('Mild');
  const [doctorNote, setDoctorNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resultFeedback, setResultFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeelingTrend('BETTER');
    setSymptomStillPresent(true);
    setIntensityChange('DECREASED');
    setFollowedInstructions(true);
    setSeverity('Mild');
    setDoctorNote('');
    setError('');
    setResultFeedback(null);
  }, [isOpen, schedule?._id]);

  if (!isOpen || !schedule) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await scheduleService.submitCheckIn(schedule._id, {
        feelingTrend,
        symptomStillPresent,
        intensityChange,
        followedInstructions,
        severity,
        doctorNote,
        source: 'SCHEDULE_PAGE'
      });
      setResultFeedback(res.data);
      if (onSubmitted) onSubmitted(res.data);
    } catch (err) {
      setError(err.message || 'Failed to submit recovery check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-checkin-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="w-5 h-5 text-brand-600" />
            <div>
              <h3 id="recovery-checkin-title" className="text-base font-bold text-slate-900">
                Recovery Check-In
              </h3>
              <p className="text-xs text-slate-500">{schedule.healthProblem}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close recovery check-in" className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 text-xs space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resultFeedback ? (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border space-y-2 ${
                  resultFeedback.checkIn?.isEmergency
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : resultFeedback.needsDoctorReview
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-teal-50 border-teal-200 text-teal-950'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5 text-sm">
                  {(resultFeedback.checkIn?.isEmergency || resultFeedback.needsDoctorReview) && (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {resultFeedback.checkIn?.isEmergency
                      ? 'Urgent Red-Flag Notice'
                      : resultFeedback.needsDoctorReview
                        ? 'Doctor Follow-Up Recommended'
                        : 'Recovery Update Recorded'}
                  </span>
                </div>
                <p className="leading-relaxed">{resultFeedback.clinicalGuidance}</p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <span className="block font-bold text-slate-700 mb-1.5">
                  Are you feeling better, the same, or worse?
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'BETTER', label: 'Better' },
                    { id: 'SAME', label: 'Same' },
                    { id: 'WORSE', label: 'Worse' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFeelingTrend(opt.id)}
                      className={`py-2 rounded-xl font-bold border ${
                        feelingTrend === opt.id
                          ? 'bg-brand-50 text-brand-700 border-brand-300'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ci-present" className="block font-bold text-slate-700 mb-1">
                    Is the symptom still present?
                  </label>
                  <select
                    id="ci-present"
                    value={symptomStillPresent ? 'yes' : 'no'}
                    onChange={(e) => setSymptomStillPresent(e.target.value === 'yes')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="yes">Yes, still present</option>
                    <option value="no">No, resolved</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ci-intensity" className="block font-bold text-slate-700 mb-1">
                    Intensity change
                  </label>
                  <select
                    id="ci-intensity"
                    value={intensityChange}
                    onChange={(e) => setIntensityChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="DECREASED">Decreased</option>
                    <option value="UNCHANGED">Unchanged</option>
                    <option value="INCREASED">Increased</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ci-followed" className="block font-bold text-slate-700 mb-1">
                    Followed doctor instructions?
                  </label>
                  <select
                    id="ci-followed"
                    value={followedInstructions ? 'yes' : 'no'}
                    onChange={(e) => setFollowedInstructions(e.target.value === 'yes')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No / Partially</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ci-severity" className="block font-bold text-slate-700 mb-1">
                    Current Severity
                  </label>
                  <select
                    id="ci-severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ci-note" className="block font-bold text-slate-700 mb-1">
                  Note for your doctor (Optional)
                </label>
                <textarea
                  id="ci-note"
                  rows={2}
                  value={doctorNote}
                  onChange={(e) => setDoctorNote(e.target.value)}
                  placeholder="Describe any changes, side-effect questions, or symptom updates..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Check-In</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default RecoveryCheckInModal;
