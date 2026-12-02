const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const ReminderLog = require('../models/ReminderLog');
const RecoveryCheckIn = require('../models/RecoveryCheckIn');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const {
  generateScheduleJobs,
  cancelScheduleFutureJobs
} = require('./reminderSchedulerService');

const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED', 'STOPPED'];

/**
 * Idempotently archive/sync a CareSchedule summary into permanent HealthHistoryRecord.
 * Never deletes the schedule, prescription, activities, check-ins, or reminder logs.
 */
const archiveScheduleToHistory = async (schedule) => {
  if (!schedule?._id || !schedule?.userId) return null;

  const [activities, sentCount, cancelledCount, checkInsCount] = await Promise.all([
    ScheduleActivity.find({ scheduleId: schedule._id, userId: schedule.userId }).lean(),
    ReminderLog.countDocuments({ scheduleId: schedule._id, deliveryStatus: 'SENT' }),
    ReminderLog.countDocuments({ scheduleId: schedule._id, deliveryStatus: 'CANCELLED' }),
    RecoveryCheckIn.countDocuments({ scheduleId: schedule._id, userId: schedule.userId })
  ]);

  const medsSummary = activities
    .filter((a) => a.activityType === 'MEDICINE' && a.medicineName)
    .map((a) => `${a.medicineName}${a.strength ? ` ${a.strength}` : ''}${a.dosage ? ` (${a.dosage})` : ''}`)
    .slice(0, 6);

  const doctorName = schedule.doctorDetails?.name ? `Doctor: ${schedule.doctorDetails.name}` : '';
  const summaryParts = [
    `Care Schedule (${schedule.status}) for ${schedule.healthProblem}.`,
    doctorName,
    medsSummary.length > 0 ? `Prescribed items: ${medsSummary.join(', ')}.` : '',
    `Duration: ${schedule.durationDays ?? 'N/A'} day(s). Reminders sent: ${sentCount}, cancelled: ${cancelledCount}, recovery check-ins: ${checkInsCount}.`,
    schedule.completionState?.userFinalComment
      ? `Patient note: ${schedule.completionState.userFinalComment}`
      : ''
  ].filter(Boolean);

  const recordedAt = schedule.completedOrStoppedAt || schedule.actualStartedAt || schedule.createdAt || new Date();

  const historyDoc = await HealthHistoryRecord.findOneAndUpdate(
    {
      userId: schedule.userId,
      refModel: 'CareSchedule',
      refId: schedule._id
    },
    {
      $set: {
        recordType: 'CARE_SCHEDULE_SUMMARY',
        sourceModule: 'care_schedules',
        recordedAt,
        problemOrCondition: schedule.healthProblem.slice(0, 160),
        title: `Care Schedule (${schedule.status}): ${schedule.healthProblem.slice(0, 140)}`,
        summary: summaryParts.join(' ').slice(0, 1500),
        doctorId: schedule.doctorId || null,
        verificationStatus: schedule.prescription?.userConfirmed
          ? 'USER_VERIFIED'
          : 'USER_ENTERED',
        tags: ['care-schedule', String(schedule.status).toLowerCase()],
        'provenance.syncedAt': new Date(),
        'provenance.originalDocumentPreserved': Boolean(schedule.prescription?.originalDocumentPreserved),
        'provenance.sourceDeleted': false,
        'provenance.note': `Archived schedule outcome: ${schedule.status}`
      },
      $setOnInsert: {
        userId: schedule.userId,
        refModel: 'CareSchedule',
        refId: schedule._id,
        'provenance.sourceType':
          schedule.prescription?.source === 'OCR_UPLOADED' ? 'OCR_EXTRACTION' : 'USER_INPUT',
        'provenance.originalCreatedAt': schedule.createdAt || new Date(),
        'provenance.isBackfilled': false
      }
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true
    }
  );

  if (!schedule.archivedHistoryRecordId && historyDoc?._id) {
    await CareSchedule.updateOne(
      { _id: schedule._id },
      { $set: { archivedHistoryRecordId: historyDoc._id } }
    );
  }

  return historyDoc;
};

/**
 * Explicitly activate a DRAFT schedule after verifying user confirmation of prescription & every activity.
 */
const activateSchedule = async (userId, scheduleId, { activityConfirmations } = {}) => {
  const schedule = await CareSchedule.findOne({ _id: scheduleId, userId });
  if (!schedule) {
    const err = new Error('Care schedule not found.');
    err.status = 404;
    throw err;
  }
  if (TERMINAL_STATUSES.includes(schedule.status)) {
    const err = new Error(`Cannot activate a schedule that is already ${schedule.status}.`);
    err.status = 400;
    throw err;
  }

  const now = new Date();
  if (Array.isArray(activityConfirmations)) {
    for (const item of activityConfirmations) {
      if (!item?.activityId) continue;
      if (item.userConfirmed === true) {
        await ScheduleActivity.updateOne(
          { _id: item.activityId, scheduleId: schedule._id, userId },
          {
            $set: {
              userConfirmed: true,
              userConfirmedAt: now,
              ...(Array.isArray(item.reminderTimes) ? { reminderTimes: item.reminderTimes } : {})
            }
          }
        );
      } else if (item.userConfirmed === false) {
        await ScheduleActivity.updateOne(
          { _id: item.activityId, scheduleId: schedule._id, userId },
          { $set: { userConfirmed: false, userConfirmedAt: null } }
        );
      }
    }
  }

  const activities = await ScheduleActivity.find({
    scheduleId: schedule._id,
    userId,
    isActive: true
  });

  if (activities.length === 0) {
    const err = new Error('Add at least one doctor-prescribed activity before activating reminders.');
    err.status = 400;
    throw err;
  }

  const unconfirmed = activities.filter((a) => !a.userConfirmed);
  if (unconfirmed.length > 0) {
    const err = new Error(
      `Explicit user confirmation is required for all ${unconfirmed.length} activity item(s) before activating reminders.`
    );
    err.status = 400;
    err.code = 'PRESCRIPTION_CONFIRMATION_REQUIRED';
    throw err;
  }

  const prevStatus = schedule.status;
  schedule.prescription.userConfirmed = true;
  schedule.prescription.userConfirmedAt = schedule.prescription.userConfirmedAt || now;
  schedule.status = 'ACTIVE';
  schedule.actualStartedAt = schedule.actualStartedAt || now;
  schedule.auditLog.push({
    action: 'ACTIVATE_SCHEDULE',
    fromStatus: prevStatus,
    toStatus: 'ACTIVE',
    reason: 'User explicitly verified and activated schedule',
    timestamp: now
  });
  await schedule.save();

  const { generatedCount } = await generateScheduleJobs(schedule.toObject(), activities.map((a) => a.toObject()), { now });
  return { schedule, generatedJobs: generatedCount };
};

/**
 * Pause an ACTIVE schedule and cancel pending future reminder jobs.
 */
const pauseSchedule = async (userId, scheduleId, reason = 'Paused by user') => {
  const schedule = await CareSchedule.findOne({ _id: scheduleId, userId });
  if (!schedule) {
    const err = new Error('Care schedule not found.');
    err.status = 404;
    throw err;
  }
  if (schedule.status === 'PAUSED') {
    return { schedule, cancelledJobs: 0 };
  }
  if (schedule.status !== 'ACTIVE') {
    const err = new Error(`Only ACTIVE schedules can be paused (current status: ${schedule.status}).`);
    err.status = 400;
    throw err;
  }

  const { cancelledCount } = await cancelScheduleFutureJobs(schedule._id, reason);
  schedule.status = 'PAUSED';
  schedule.auditLog.push({
    action: 'PAUSE_SCHEDULE',
    fromStatus: 'ACTIVE',
    toStatus: 'PAUSED',
    reason,
    timestamp: new Date()
  });
  await schedule.save();

  return { schedule, cancelledJobs: cancelledCount };
};

/**
 * Resume a PAUSED schedule and regenerate upcoming reminder jobs.
 */
const resumeSchedule = async (userId, scheduleId) => {
  const schedule = await CareSchedule.findOne({ _id: scheduleId, userId });
  if (!schedule) {
    const err = new Error('Care schedule not found.');
    err.status = 404;
    throw err;
  }
  if (schedule.status !== 'PAUSED') {
    const err = new Error(`Only PAUSED schedules can be resumed (current status: ${schedule.status}).`);
    err.status = 400;
    throw err;
  }

  const now = new Date();
  const activities = await ScheduleActivity.find({
    scheduleId: schedule._id,
    userId,
    isActive: true,
    userConfirmed: true
  }).lean();

  if (activities.length === 0) {
    const err = new Error('Confirmed schedule activities are required to resume reminders.');
    err.status = 400;
    throw err;
  }

  schedule.status = 'ACTIVE';
  schedule.auditLog.push({
    action: 'RESUME_SCHEDULE',
    fromStatus: 'PAUSED',
    toStatus: 'ACTIVE',
    reason: 'Resumed by user',
    timestamp: now
  });
  await schedule.save();

  const { generatedCount } = await generateScheduleJobs(schedule.toObject(), activities, { now });
  return { schedule, generatedJobs: generatedCount };
};

/**
 * Idempotently move a schedule to COMPLETED, CANCELLED, or STOPPED,
 * cancel all future reminder jobs, preserve all logs/prescriptions, and archive into HealthHistoryRecord.
 */
const completeOrStopSchedule = async (
  userId,
  scheduleId,
  { targetStatus, reason = '', userFinalComment = '', confirmedOutcome = '' }
) => {
  if (!TERMINAL_STATUSES.includes(targetStatus)) {
    const err = new Error('Target status must be COMPLETED, CANCELLED, or STOPPED.');
    err.status = 400;
    throw err;
  }

  const schedule = await CareSchedule.findOne({ _id: scheduleId, userId });
  if (!schedule) {
    const err = new Error('Care schedule not found.');
    err.status = 404;
    throw err;
  }

  // Idempotent return if already transitioned to this terminal status
  if (schedule.status === targetStatus) {
    const historyRecord = await archiveScheduleToHistory(schedule);
    return { schedule, cancelledJobs: 0, archivedHistoryRecord: historyRecord, idempotentReplay: true };
  }

  if (TERMINAL_STATUSES.includes(schedule.status)) {
    const err = new Error(`Schedule is already archived with status ${schedule.status}.`);
    err.status = 400;
    throw err;
  }

  const now = new Date();
  const prevStatus = schedule.status;
  const { cancelledCount } = await cancelScheduleFutureJobs(
    schedule._id,
    reason || `Schedule marked ${targetStatus} by user`
  );

  const startedAt = schedule.actualStartedAt || schedule.startDate || schedule.createdAt || now;
  const elapsedDays = Math.max(
    1,
    Math.ceil((now.getTime() - new Date(startedAt).getTime()) / (24 * 60 * 60 * 1000))
  );

  schedule.status = targetStatus;
  schedule.completedOrStoppedAt = now;
  schedule.durationDays = elapsedDays;
  schedule.completionState = {
    awaitingUserCompletionConfirmation: false,
    completionReason: String(reason || '').trim().slice(0, 400),
    userFinalComment: String(userFinalComment || '').trim().slice(0, 1000),
    confirmedOutcome: String(confirmedOutcome || targetStatus).trim().slice(0, 120)
  };
  schedule.auditLog.push({
    action: `MARK_${targetStatus}`,
    fromStatus: prevStatus,
    toStatus: targetStatus,
    reason: reason || `Marked ${targetStatus} by user`,
    timestamp: now
  });

  await schedule.save();
  const archivedHistoryRecord = await archiveScheduleToHistory(schedule);

  return { schedule, cancelledJobs: cancelledCount, archivedHistoryRecord, idempotentReplay: false };
};

module.exports = {
  TERMINAL_STATUSES,
  archiveScheduleToHistory,
  activateSchedule,
  pauseSchedule,
  resumeSchedule,
  completeOrStopSchedule
};
