import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarClock,
  Plus,
  Bell,
  Clock,
  Stethoscope,
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  ShieldCheck,
  Loader2,
  Archive,
  Eye
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import scheduleService from '../services/scheduleService';
import CreateScheduleModal from '../components/schedules/CreateScheduleModal';
import PrescriptionVerifyModal from '../components/schedules/PrescriptionVerifyModal';
import RecoveryCheckInModal from '../components/schedules/RecoveryCheckInModal';
import ScheduleDetailModal from '../components/schedules/ScheduleDetailModal';

const STATUS_BADGES = {
  DRAFT: 'bg-amber-50 text-amber-800 border-amber-200',
  ACTIVE: 'bg-teal-50 text-teal-800 border-teal-200',
  PAUSED: 'bg-slate-100 text-slate-700 border-slate-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  STOPPED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200'
};

const ActiveSchedulesPage = () => {
  const { user, updateUserPreferences } = useAuth();
  const [view, setView] = useState('active'); // 'active' | 'archived'
  const [schedules, setSchedules] = useState([]);
  const [overview, setOverview] = useState({
    activeSchedulesCount: 0,
    nextUpcomingReminder: null,
    pendingRecoveryCheckInsCount: 0,
    awaitingCompletionCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Preferences state
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [timezoneInput, setTimezoneInput] = useState(
    user?.timezone && user.timezone !== 'UTC'
      ? user.timezone
      : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [prefsNotice, setPrefsNotice] = useState('');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [draftVerifyData, setDraftVerifyData] = useState(null);
  const [checkInSchedule, setCheckInSchedule] = useState(null);
  const [detailScheduleId, setDetailScheduleId] = useState(null);

  const loadSchedules = useCallback(async (targetView) => {
    setLoading(true);
    setError('');
    try {
      const res = await scheduleService.getSchedules(targetView);
      setSchedules(res.data || []);
      if (res.overview) {
        setOverview(res.overview);
      }
    } catch (err) {
      setError(err.message || 'Failed to load care schedules.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedules(view);
  }, [view, loadSchedules]);

  const handleToggleEmailConsent = async () => {
    setSavingPrefs(true);
    setPrefsNotice('');
    setError('');
    try {
      const nextConsent = !user?.emailNotificationConsent;
      await updateUserPreferences({
        emailNotificationConsent: nextConsent,
        timezone: timezoneInput
      });
      setPrefsNotice(
        nextConsent
          ? 'Email reminders enabled for your confirmed schedules.'
          : 'Email reminders disabled. You can still view schedules in the app.'
      );
    } catch (err) {
      setError(err.message || 'Failed to update notification preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveTimezone = async () => {
    setSavingPrefs(true);
    setPrefsNotice('');
    setError('');
    try {
      await updateUserPreferences({ timezone: timezoneInput });
      setPrefsNotice(`Default timezone saved (${timezoneInput}).`);
    } catch (err) {
      setError(err.message || 'Invalid IANA timezone.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleOpenDraftReview = async (scheduleItem) => {
    setDraftVerifyData({
      schedule: scheduleItem,
      activities: scheduleItem.activities || []
    });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Doctor-Prescribed Care Schedules
            </h1>
            <p className="text-xs text-slate-500">
              Temporary active medication & care schedules — archived automatically to Permanent Health History upon completion
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Care Schedule / Upload Rx</span>
        </button>
      </div>

      {/* Consent & Timezone Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-slate-900">
              Email Reminder Consent:{' '}
              <span className={user?.emailNotificationConsent ? 'text-teal-700' : 'text-amber-700'}>
                {user?.emailNotificationConsent ? 'Opted In' : 'Not Enabled'}
              </span>
            </div>
            <p className="text-slate-500 mt-0.5">
              Privacy-conscious email alerts avoid exposing medicine names or diagnoses in email subjects.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Default Timezone"
            value={timezoneInput}
            onChange={(e) => setTimezoneInput(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs w-44"
          />
          <button
            type="button"
            onClick={handleSaveTimezone}
            disabled={savingPrefs}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700"
          >
            Save Timezone
          </button>
          <button
            type="button"
            onClick={handleToggleEmailConsent}
            disabled={savingPrefs}
            className={`px-3.5 py-2 rounded-xl font-bold border transition-colors ${
              user?.emailNotificationConsent
                ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                : 'bg-teal-600 text-white border-teal-600 hover:bg-teal-700'
            }`}
          >
            {user?.emailNotificationConsent ? 'Disable Email Reminders' : 'Enable Email Reminders'}
          </button>
        </div>
      </div>

      {prefsNotice && (
        <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-medium">
          {prefsNotice}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="text-2xl font-black text-slate-900">{overview.activeSchedulesCount}</div>
          <div className="text-xs font-semibold text-slate-500">Currently Active Schedules</div>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="text-sm font-black text-slate-900 truncate">
            {overview.nextUpcomingReminder
              ? `${overview.nextUpcomingReminder.localTimeLabel} (${overview.nextUpcomingReminder.timezone})`
              : 'No pending reminders'}
          </div>
          <div className="text-xs font-semibold text-slate-500 mt-1">Next Upcoming Reminder</div>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="text-2xl font-black text-amber-800">
            {overview.pendingRecoveryCheckInsCount}
          </div>
          <div className="text-xs font-semibold text-slate-500">
            Active Schedules Awaiting Check-In
          </div>
        </div>
      </div>

      {/* View Switcher: Active/Draft vs Archived History */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setView('active')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border ${
            view === 'active'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Active &amp; Draft Schedules</span>
        </button>
        <button
          type="button"
          onClick={() => setView('archived')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border ${
            view === 'archived'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          <span>Completed &amp; Archived Schedules</span>
        </button>
      </div>

      {/* Schedule Cards */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200/80 shadow-sm flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
          <span className="text-xs font-semibold">Loading care schedules...</span>
        </div>
      ) : schedules.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200/80 shadow-sm text-center max-w-xl mx-auto space-y-3">
          <CalendarClock className="w-10 h-10 text-teal-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">
            {view === 'active' ? 'No Active Care Schedules' : 'No Archived Care Schedules Yet'}
          </h3>
          <p className="text-xs text-slate-500">
            {view === 'active'
              ? 'Add a doctor-prescribed treatment schedule manually or upload a prescription for verification.'
              : 'Completed, stopped, and cancelled schedules appear here and in Permanent Health History.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {schedules.map((sched) => {
            const badgeCls = STATUS_BADGES[sched.status] || STATUS_BADGES.DRAFT;
            const nextRem = sched.upcomingReminders?.[0];
            return (
              <div key={sched._id} className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                      {sched.status}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {new Date(sched.startDate).toLocaleDateString()} –{' '}
                      {new Date(sched.endDate).toLocaleDateString()} ({sched.timezone})
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{sched.healthProblem}</h3>

                  {sched.doctorDetails?.name && (
                    <div className="text-xs text-indigo-800 flex items-center gap-1.5 font-medium">
                      <Stethoscope className="w-3.5 h-3.5 text-indigo-600" />
                      <span>
                        {sched.doctorDetails.name}
                        {sched.doctorDetails.specialization ? ` (${sched.doctorDetails.specialization})` : ''}
                      </span>
                    </div>
                  )}

                  {sched.completionState?.awaitingUserCompletionConfirmation && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                      Course end date reached — please confirm whether treatment is complete or needs follow-up.
                    </div>
                  )}

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      Prescribed items: <strong>{(sched.activities || []).length}</strong>
                    </div>
                    {nextRem && (
                      <div>
                        Next reminder: <strong>{nextRem.localTimeLabel}</strong> ({nextRem.jobType.replace(/_/g, ' ')})
                      </div>
                    )}
                    {sched.latestCheckIn && (
                      <div>
                        Latest recovery check-in: <strong>{sched.latestCheckIn.feelingTrend}</strong> (
                        {new Date(sched.latestCheckIn.recordedAt).toLocaleDateString()})
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  {sched.status === 'DRAFT' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenDraftReview(sched)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Review &amp; Activate</span>
                    </button>
                  ) : ['ACTIVE', 'PAUSED'].includes(sched.status) ? (
                    <button
                      type="button"
                      onClick={() => setCheckInSchedule(sched)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100"
                    >
                      <HeartHandshake className="w-3.5 h-3.5" />
                      <span>Recovery Check-In</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Archived in Health History
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setDetailScheduleId(sched._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{view === 'archived' ? 'Reopen & View Archive' : 'Manage / Details'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <CreateScheduleModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        defaultTimezone={timezoneInput}
        onCreated={() => loadSchedules(view)}
        onDraftExtracted={(extracted) => {
          setDraftVerifyData(extracted);
          loadSchedules('active');
        }}
      />

      {draftVerifyData && (
        <PrescriptionVerifyModal
          draftData={draftVerifyData}
          onClose={() => setDraftVerifyData(null)}
          onActivated={() => {
            setDraftVerifyData(null);
            loadSchedules(view);
          }}
        />
      )}

      <RecoveryCheckInModal
        schedule={checkInSchedule}
        isOpen={Boolean(checkInSchedule)}
        onClose={() => setCheckInSchedule(null)}
        onSubmitted={() => loadSchedules(view)}
      />

      <ScheduleDetailModal
        scheduleId={detailScheduleId}
        isOpen={Boolean(detailScheduleId)}
        onClose={() => setDetailScheduleId(null)}
        onLifecycleChanged={() => loadSchedules(view)}
        onOpenCheckIn={(sched) => {
          setDetailScheduleId(null);
          setCheckInSchedule(sched);
        }}
      />
    </div>
  );
};

export default ActiveSchedulesPage;
