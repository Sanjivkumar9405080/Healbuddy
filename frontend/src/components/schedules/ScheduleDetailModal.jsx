import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Stethoscope,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Download,
  Pause,
  Play,
  Square,
  AlertCircle,
  Loader2,
  HeartHandshake
} from 'lucide-react';
import scheduleService from '../../services/scheduleService';
import PrivateDocumentPreviewModal from '../common/PrivateDocumentPreviewModal';

const ScheduleDetailModal = ({ scheduleId, isOpen, onClose, onLifecycleChanged, onOpenCheckIn }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Explicit confirmation dialog for stopping/completing/cancelling
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'COMPLETED' | 'STOPPED' | 'CANCELLED', comment: '' }
  const [previewDoc, setPreviewDoc] = useState({ open: false, url: '', mimeType: '' });

  const loadDetail = async () => {
    if (!scheduleId) return;
    setLoading(true);
    setError('');
    try {
      const res = await scheduleService.getScheduleById(scheduleId);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load care schedule.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && scheduleId) {
      setConfirmAction(null);
      loadDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, scheduleId]);

  if (!isOpen) return null;

  const schedule = data?.schedule;
  const activities = data?.activities || [];
  const upcomingReminders = data?.upcomingReminders || [];
  const reminderLogs = data?.reminderLogs || [];
  const checkIns = data?.checkIns || [];

  const handleOpenPrescription = async ({ download = false } = {}) => {
    if (!schedule?._id) return;
    try {
      const { blob, contentType } = await scheduleService.fetchPrescriptionFileBlob(schedule._id, {
        download
      });
      const url = window.URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = schedule.prescription?.originalFileName || `prescription-${schedule._id}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      } else {
        setPreviewDoc({ open: true, url, mimeType: contentType });
      }
    } catch (err) {
      setError(err.message || 'Failed to load prescription file.');
    }
  };

  const runPauseOrResume = async (type) => {
    setActionBusy(true);
    setError('');
    try {
      if (type === 'pause') {
        await scheduleService.pauseSchedule(schedule._id, 'Paused by user from schedule detail');
      } else {
        await scheduleService.resumeSchedule(schedule._id);
      }
      await loadDetail();
      if (onLifecycleChanged) onLifecycleChanged();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const runTerminalAction = async () => {
    if (!confirmAction || !schedule) return;
    setActionBusy(true);
    setError('');
    try {
      const payload = {
        reason: `User confirmed ${confirmAction.type}`,
        userFinalComment: confirmAction.comment,
        confirmedOutcome: confirmAction.type
      };
      if (confirmAction.type === 'COMPLETED') {
        await scheduleService.completeSchedule(schedule._id, payload);
      } else if (confirmAction.type === 'STOPPED') {
        await scheduleService.stopSchedule(schedule._id, payload);
      } else {
        await scheduleService.cancelSchedule(schedule._id, payload);
      }
      setConfirmAction(null);
      await loadDetail();
      if (onLifecycleChanged) onLifecycleChanged();
    } catch (err) {
      setError(err.message || 'Failed to update schedule status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkReminder = async (jobId, action) => {
    try {
      await scheduleService.markReminderAction(schedule._id, jobId, action);
      await loadDetail();
      if (onLifecycleChanged) onLifecycleChanged();
    } catch (err) {
      setError(err.message || 'Failed to log reminder status.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-detail-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="min-w-0 pr-3">
            <h3 id="schedule-detail-modal-title" className="text-lg font-bold text-slate-900 truncate">
              {schedule?.healthProblem || 'Care Schedule Details'}
            </h3>
            {schedule && (
              <p className="text-xs text-slate-500">
                Status: <strong>{schedule.status}</strong> • Timezone: <strong>{schedule.timezone}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule details"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
              <span>Loading schedule details...</span>
            </div>
          ) : schedule ? (
            <>
              {/* Doctor & Period Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-1">
                  <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-indigo-600" />
                    <span>{schedule.doctorDetails?.name || 'Treating Doctor Not Specified'}</span>
                  </div>
                  <div className="text-indigo-800">
                    {[
                      schedule.doctorDetails?.specialization,
                      schedule.doctorDetails?.clinicOrHospital,
                      schedule.doctorDetails?.contact
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Doctor profile linked'}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-brand-600" />
                    <span>
                      {new Date(schedule.startDate).toLocaleDateString()} –{' '}
                      {new Date(schedule.endDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {schedule.followUpDate
                      ? `Follow-up: ${new Date(schedule.followUpDate).toLocaleDateString()}`
                      : 'No follow-up date set'}
                    {schedule.completedOrStoppedAt
                      ? ` • Closed: ${new Date(schedule.completedOrStoppedAt).toLocaleDateString()} (${schedule.durationDays || 1} day(s))`
                      : ''}
                  </div>
                </div>
              </div>

              {/* Prescription Instructions & Private File */}
              {(schedule.prescription?.instructions || schedule.prescription?.originalDocumentPreserved) && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      Prescription Reference ({schedule.prescription?.source})
                    </span>
                    {schedule.prescription?.originalDocumentPreserved && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenPrescription({ download: false })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold border border-brand-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Prescription</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenPrescription({ download: true })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {schedule.prescription?.instructions && (
                    <p className="text-slate-700 whitespace-pre-line">{schedule.prescription.instructions}</p>
                  )}
                </div>
              )}

              {/* Activities */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800">Prescribed Medicines & Care Activities</h4>
                <div className="space-y-2">
                  {activities.map((act) => (
                    <div key={act._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/40 flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {act.activityType === 'MEDICINE'
                            ? `${act.medicineName} ${act.strength}`.trim()
                            : act.title}
                        </div>
                        <div className="text-slate-600">
                          {[act.dosage, act.frequency, act.instructions].filter(Boolean).join(' • ')}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Times ({schedule.timezone}):{' '}
                          <strong>{(act.reminderTimes || []).join(', ') || 'None'}</strong> •{' '}
                          {act.userConfirmed ? 'Confirmed by user' : 'Awaiting confirmation'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming Pending Reminders (Active only) */}
              {schedule.status === 'ACTIVE' && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-brand-600" />
                    <span>Next Scheduled Reminders</span>
                  </h4>
                  {upcomingReminders.length === 0 ? (
                    <p className="text-slate-500">No upcoming pending reminders in current window.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {upcomingReminders.slice(0, 5).map((job) => (
                        <div key={job._id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-slate-800">{job.jobType.replace(/_/g, ' ')}</span>{' '}
                            <span className="text-slate-500">({job.localTimeLabel} {job.timezone})</span>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleMarkReminder(job._id, 'COMPLETED_BY_USER')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Done
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkReminder(job._id, 'MISSED_BY_USER')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold border border-amber-200"
                            >
                              <XCircle className="w-3 h-3" /> Missed
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Recovery Check-Ins */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4 text-teal-600" />
                    <span>Recovery Check-In History ({checkIns.length})</span>
                  </h4>
                  {['ACTIVE', 'PAUSED'].includes(schedule.status) && onOpenCheckIn && (
                    <button
                      type="button"
                      onClick={() => onOpenCheckIn(schedule)}
                      className="px-3 py-1 rounded-xl bg-teal-50 text-teal-800 font-bold border border-teal-200 hover:bg-teal-100"
                    >
                      + Log Check-In
                    </button>
                  )}
                </div>
                {checkIns.length > 0 && (
                  <div className="space-y-2">
                    {checkIns.slice(0, 5).map((ci) => (
                      <div key={ci._id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                        <div className="flex justify-between font-bold text-slate-800">
                          <span>Feeling: {ci.feelingTrend} ({ci.intensityChange})</span>
                          <span className="text-slate-500 font-normal">
                            {new Date(ci.recordedAt).toLocaleString()}
                          </span>
                        </div>
                        {ci.doctorNote && <p className="text-slate-600 mt-1">Note: {ci.doctorNote}</p>}
                        {ci.needsDoctorReview && (
                          <p className="text-amber-800 font-semibold mt-1">{ci.clinicalGuidance}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Delivery / Activity Logs */}
              {reminderLogs.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800">Reminder Delivery & Activity Logs</h4>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {reminderLogs.map((log) => (
                      <div key={log._id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-700">
                          {log.jobType.replace(/_/g, ' ')} • {log.deliveryStatus}
                        </span>
                        <span className="text-slate-400">
                          {new Date(log.sentAt || log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Confirmation Prompt before Completing/Stopping/Cancelling */}
              {confirmAction && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                  <div className="font-bold text-amber-950">
                    Confirm marking schedule as {confirmAction.type}?
                  </div>
                  <p className="text-amber-900">
                    This will cancel all future scheduled reminders and move this schedule into archived Permanent Health History (preserving your prescription, activity history, and reminder logs).
                  </p>
                  <textarea
                    rows={2}
                    placeholder="Optional recovery comment or reason for your doctor..."
                    value={confirmAction.comment}
                    onChange={(e) => setConfirmAction((p) => ({ ...p, comment: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold text-slate-700"
                    >
                      Keep Schedule
                    </button>
                    <button
                      type="button"
                      onClick={runTerminalAction}
                      disabled={actionBusy}
                      className="px-4 py-1.5 rounded-xl bg-brand-600 text-white font-bold disabled:opacity-50"
                    >
                      Confirm {confirmAction.type}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Lifecycle Controls */}
        {schedule && (
          <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap gap-2">
              {schedule.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => runPauseOrResume('pause')}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
              )}
              {schedule.status === 'PAUSED' && (
                <button
                  type="button"
                  onClick={() => runPauseOrResume('resume')}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
              )}
              {['ACTIVE', 'PAUSED'].includes(schedule.status) && (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ type: 'COMPLETED', comment: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Recovered / Completed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ type: 'STOPPED', comment: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Stop Schedule</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Close
            </button>
          </div>
        )}
      </div>

      <PrivateDocumentPreviewModal
        isOpen={previewDoc.open}
        url={previewDoc.url}
        mimeType={previewDoc.mimeType}
        fileName={schedule?.prescription?.originalFileName || 'prescription'}
        onClose={() => {
          if (previewDoc.url) window.URL.revokeObjectURL(previewDoc.url);
          setPreviewDoc({ open: false, url: '', mimeType: '' });
        }}
      />
    </div>
  );
};

export default ScheduleDetailModal;
