const os = require('os');
const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const ReminderJob = require('../models/ReminderJob');
const ReminderLog = require('../models/ReminderLog');
const User = require('../models/User');
const emailService = require('./emailService');

const STALE_LOCK_MS = 5 * 60 * 1000;
const RETRY_DELAYS_MS = [2 * 60 * 1000, 10 * 60 * 1000];
const DEFAULT_POLL_INTERVAL_MS = 60 * 1000;

let pollTimer = null;
let workerBusy = false;

/**
 * Extract calendar date/time parts of a UTC Date in the target IANA timezone.
 */
const getLocalParts = (date, timeZone = 'UTC') => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const map = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second
  };
};

/**
 * Convert local wall-clock YYYY-MM-DD HH:mm in an IANA timezone to the corresponding UTC Date,
 * using iterative refinement to handle half-hour offsets and DST transitions accurately.
 */
const localWallTimeToUtc = ({ year, month, day, hour = 0, minute = 0, timeZone = 'UTC' }) => {
  const targetUtcAsNaive = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = new Date(targetUtcAsNaive);

  for (let i = 0; i < 3; i += 1) {
    const actual = getLocalParts(guess, timeZone);
    const actualAsNaive = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      0,
      0
    );
    const diffMs = targetUtcAsNaive - actualAsNaive;
    if (diffMs === 0) break;
    guess = new Date(guess.getTime() + diffMs);
  }

  return guess;
};

const formatLocalLabel = ({ year, month, day, hour, minute }) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${year}-${p(month)}-${p(day)} ${p(hour)}:${p(minute)}`;
};

const addLocalCalendarDays = ({ year, month, day }, offsetDays) => {
  const dt = new Date(Date.UTC(year, month - 1, day + offsetDays, 12, 0, 0));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate()
  };
};

const compareLocalDates = (a, b) => {
  const numA = a.year * 10000 + a.month * 100 + a.day;
  const numB = b.year * 10000 + b.month * 100 + b.day;
  return numA - numB;
};

const mapActivityTypeToJobType = (activityType) => {
  switch (activityType) {
    case 'MEDICINE':
      return 'MEDICINE_REMINDER';
    case 'TEST':
      return 'TEST_REMINDER';
    case 'FOLLOW_UP_APPOINTMENT':
      return 'FOLLOW_UP_REMINDER';
    default:
      return 'ACTIVITY_REMINDER';
  }
};

/**
 * Idempotently generate persistent ReminderJob documents for an ACTIVE schedule and its confirmed activities.
 * Never generates jobs for DRAFT / non-ACTIVE schedules or unconfirmed activities.
 */
const generateScheduleJobs = async (
  schedule,
  activities = [],
  { now = new Date(), horizonDays = 7 } = {}
) => {
  if (!schedule || schedule.status !== 'ACTIVE') {
    return { generatedCount: 0 };
  }

  const timeZone = schedule.timezone || 'UTC';
  const todayLocal = getLocalParts(now, timeZone);
  const startLocal = getLocalParts(new Date(schedule.startDate), timeZone);
  const endLocal = getLocalParts(new Date(schedule.endDate), timeZone);
  const horizonLocal = addLocalCalendarDays(todayLocal, horizonDays);

  const windowStartLocal = compareLocalDates(startLocal, todayLocal) > 0 ? startLocal : todayLocal;
  const windowEndLocal = compareLocalDates(endLocal, horizonLocal) < 0 ? endLocal : horizonLocal;

  const jobsToUpsert = [];

  if (compareLocalDates(windowStartLocal, windowEndLocal) <= 0) {
    // 1. Confirmed activity reminders
    for (const act of activities) {
      if (!act.userConfirmed || act.isActive === false) continue;
      const times = Array.isArray(act.reminderTimes) ? act.reminderTimes : [];
      if (times.length === 0) continue;

      const actStartLocal = act.startDate ? getLocalParts(new Date(act.startDate), timeZone) : startLocal;
      const actEndLocal = act.endDate ? getLocalParts(new Date(act.endDate), timeZone) : endLocal;

      let cursor = windowStartLocal;
      while (compareLocalDates(cursor, windowEndLocal) <= 0) {
        if (compareLocalDates(cursor, actStartLocal) >= 0 && compareLocalDates(cursor, actEndLocal) <= 0) {
          for (const hhmm of times) {
            const match = String(hhmm).trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
            if (!match) continue;
            const hour = Number(match[1]);
            const minute = Number(match[2]);
            const scheduledFor = localWallTimeToUtc({ ...cursor, hour, minute, timeZone });

            // Avoid back-creating past jobs older than 60s
            if (scheduledFor.getTime() < now.getTime() - 60 * 1000) continue;

            const jobType = mapActivityTypeToJobType(act.activityType);
            const idempotencyKey = `sched:${schedule._id}:act:${act._id}:${scheduledFor.toISOString()}`;

            jobsToUpsert.push({
              userId: schedule.userId,
              scheduleId: schedule._id,
              activityId: act._id,
              jobType,
              title: 'Scheduled HealBuddy Care Reminder',
              scheduledFor,
              timezone: timeZone,
              localTimeLabel: formatLocalLabel({ ...cursor, hour, minute }),
              idempotencyKey
            });
          }
        }
        cursor = addLocalCalendarDays(cursor, 1);
      }
    }

    // 2. Daily Recovery Check-In job (when enabled on schedule)
    if (schedule.recoveryCheckInConfig?.enabled) {
      const pref = String(schedule.recoveryCheckInConfig?.preferredTime || '09:00');
      const m = pref.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
      const hour = m ? Number(m[1]) : 9;
      const minute = m ? Number(m[2]) : 0;

      let cursor = windowStartLocal;
      while (compareLocalDates(cursor, windowEndLocal) <= 0) {
        const scheduledFor = localWallTimeToUtc({ ...cursor, hour, minute, timeZone });
        if (scheduledFor.getTime() >= now.getTime() - 60 * 1000) {
          jobsToUpsert.push({
            userId: schedule.userId,
            scheduleId: schedule._id,
            activityId: null,
            jobType: 'RECOVERY_CHECKIN',
            title: 'HealBuddy Recovery Check-In',
            scheduledFor,
            timezone: timeZone,
            localTimeLabel: formatLocalLabel({ ...cursor, hour, minute }),
            idempotencyKey: `sched:${schedule._id}:checkin:${scheduledFor.toISOString()}`
          });
        }
        cursor = addLocalCalendarDays(cursor, 1);
      }
    }
  }

  // 3. Follow-up appointment reminder (if within horizon & future)
  if (schedule.followUpDate) {
    const followLocal = getLocalParts(new Date(schedule.followUpDate), timeZone);
    if (compareLocalDates(followLocal, windowEndLocal) <= 0) {
      const scheduledFor = localWallTimeToUtc({
        year: followLocal.year,
        month: followLocal.month,
        day: followLocal.day,
        hour: 9,
        minute: 0,
        timeZone
      });
      if (scheduledFor.getTime() >= now.getTime() - 60 * 1000) {
        jobsToUpsert.push({
          userId: schedule.userId,
          scheduleId: schedule._id,
          activityId: null,
          jobType: 'FOLLOW_UP_REMINDER',
          title: 'Upcoming Doctor Follow-Up Reminder',
          scheduledFor,
          timezone: timeZone,
          localTimeLabel: formatLocalLabel({ ...followLocal, hour: 9, minute: 0 }),
          idempotencyKey: `sched:${schedule._id}:followup:${scheduledFor.toISOString()}`
        });
      }
    }
  }

  // 4. Course end-date completion check-in prompt (does NOT auto-stop treatment)
  if (compareLocalDates(endLocal, windowEndLocal) <= 0) {
    const courseEndAt = localWallTimeToUtc({
      year: endLocal.year,
      month: endLocal.month,
      day: endLocal.day,
      hour: 18,
      minute: 0,
      timeZone
    });
    if (courseEndAt.getTime() >= now.getTime() - 60 * 1000) {
      jobsToUpsert.push({
        userId: schedule.userId,
        scheduleId: schedule._id,
        activityId: null,
        jobType: 'COURSE_END_CHECKIN',
        title: 'Schedule End-Date Completion Check-In',
        scheduledFor: courseEndAt,
        timezone: timeZone,
        localTimeLabel: formatLocalLabel({ ...endLocal, hour: 18, minute: 0 }),
        idempotencyKey: `sched:${schedule._id}:course_end:${courseEndAt.toISOString()}`
      });
    }
  }

  if (jobsToUpsert.length === 0) {
    return { generatedCount: 0 };
  }

  const ops = jobsToUpsert.map((job) => ({
    updateOne: {
      filter: { idempotencyKey: job.idempotencyKey },
      update: { $setOnInsert: { ...job, status: 'PENDING' } },
      upsert: true
    }
  }));

  const result = await ReminderJob.bulkWrite(ops, { ordered: false });
  return { generatedCount: result.upsertedCount || 0 };
};

/**
 * Atomically cancel all pending/locked future jobs for a schedule and preserve audit logs.
 */
const cancelScheduleFutureJobs = async (scheduleId, reason = 'Schedule cancelled or completed') => {
  const now = new Date();
  const pendingJobs = await ReminderJob.find({
    scheduleId,
    status: { $in: ['PENDING', 'LOCKED'] }
  })
    .select('_id userId scheduleId activityId idempotencyKey jobType scheduledFor attempts')
    .lean();

  if (pendingJobs.length === 0) {
    return { cancelledCount: 0 };
  }

  const updateRes = await ReminderJob.updateMany(
    { _id: { $in: pendingJobs.map((j) => j._id) }, status: { $in: ['PENDING', 'LOCKED'] } },
    {
      $set: {
        status: 'CANCELLED',
        cancelledAt: now,
        lockedAt: null,
        lockOwner: null,
        lastError: reason.slice(0, 500)
      }
    }
  );

  await ReminderLog.insertMany(
    pendingJobs.map((job) => ({
      userId: job.userId,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: job.idempotencyKey,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: 'CANCELLED',
      attemptNumber: (job.attempts || 0) + 1,
      errorSummary: reason.slice(0, 400),
      sentAt: now
    })),
    { ordered: false }
  ).catch(() => {});

  return { cancelledCount: updateRes.modifiedCount || 0 };
};

/**
 * Safe helper to write ReminderLog ignoring duplicate SENT idempotency index errors.
 */
const recordReminderLog = async (entry) => {
  try {
    return await ReminderLog.create(entry);
  } catch (err) {
    if (err.code === 11000) return null;
    throw err;
  }
};

/**
 * Claim & execute one due ReminderJob atomically. Safe across multi-instance workers and restarts.
 */
const claimAndProcessSingleJob = async ({ workerId, now = new Date(), emailSender } = {}) => {
  const staleBefore = new Date(now.getTime() - STALE_LOCK_MS);
  const job = await ReminderJob.findOneAndUpdate(
    {
      $or: [
        {
          status: 'PENDING',
          scheduledFor: { $lte: now },
          $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }]
        },
        {
          status: 'LOCKED',
          lockedAt: { $lte: staleBefore }
        }
      ]
    },
    {
      $set: {
        status: 'LOCKED',
        lockedAt: now,
        lockOwner: workerId
      }
    },
    {
      sort: { scheduledFor: 1 },
      returnDocument: 'after'
    }
  );

  if (!job) return null;

  // Idempotency double-check against ReminderLog before sending any email
  const alreadySentLog = await ReminderLog.findOne({
    idempotencyKey: job.idempotencyKey,
    deliveryStatus: 'SENT'
  }).lean();

  if (alreadySentLog) {
    await ReminderJob.updateOne(
      { _id: job._id },
      { $set: { status: 'SENT', sentAt: alreadySentLog.sentAt || now, lockedAt: null, lockOwner: null } }
    );
    return { jobId: job._id, outcome: 'DEDUPLICATED_SENT' };
  }

  const [schedule, user] = await Promise.all([
    CareSchedule.findById(job.scheduleId).lean(),
    User.findById(job.userId)
      .select('fullName email emailNotificationConsent recoveryCheckInsEnabled timezone')
      .lean()
  ]);

  if (!schedule || schedule.status !== 'ACTIVE' || !user) {
    await ReminderJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: 'CANCELLED',
          cancelledAt: now,
          lockedAt: null,
          lockOwner: null,
          lastError: `Skipped: schedule status is ${schedule?.status || 'MISSING'}`
        }
      }
    );
    await recordReminderLog({
      userId: job.userId,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: job.idempotencyKey,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: 'SKIPPED_STATUS',
      attemptNumber: job.attempts + 1,
      errorSummary: `Schedule status is ${schedule?.status || 'MISSING'}`,
      sentAt: now
    });
    return { jobId: job._id, outcome: 'SKIPPED_STATUS' };
  }

  const checkInOptedOut =
    job.jobType === 'RECOVERY_CHECKIN' && user.recoveryCheckInsEnabled === false;

  if (!user.emailNotificationConsent || checkInOptedOut) {
    await ReminderJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: 'SKIPPED',
          lockedAt: null,
          lockOwner: null,
          lastError: checkInOptedOut
            ? 'Skipped: recovery check-in notifications disabled'
            : 'Skipped: email notification consent not granted'
        }
      }
    );
    await recordReminderLog({
      userId: job.userId,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: job.idempotencyKey,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: 'SKIPPED_NO_CONSENT',
      attemptNumber: job.attempts + 1,
      errorSummary: checkInOptedOut
        ? 'Recovery check-ins disabled by user'
        : 'Email notification consent not granted',
      sentAt: now
    });
    return { jobId: job._id, outcome: 'SKIPPED_NO_CONSENT' };
  }

  const attemptNum = (job.attempts || 0) + 1;
  const sendFn = emailSender || emailService.sendCareReminderEmail;

  try {
    const info = await sendFn({
      to: user.email,
      fullName: user.fullName,
      jobType: job.jobType,
      localTimeLabel: job.localTimeLabel,
      timezone: job.timezone
    });

    await ReminderJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: 'SENT',
          attempts: attemptNum,
          sentAt: now,
          lockedAt: null,
          lockOwner: null,
          lastError: ''
        }
      }
    );

    if (job.jobType === 'COURSE_END_CHECKIN') {
      await CareSchedule.updateOne(
        { _id: schedule._id, status: 'ACTIVE' },
        {
          $set: {
            courseEndCheckInSentAt: now,
            'completionState.awaitingUserCompletionConfirmation': true
          }
        }
      );
    } else if (job.jobType === 'RECOVERY_CHECKIN') {
      await CareSchedule.updateOne(
        { _id: schedule._id },
        { $set: { 'recoveryCheckInConfig.lastCheckInPromptedAt': now } }
      );
    }

    await recordReminderLog({
      userId: job.userId,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: job.idempotencyKey,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: 'SENT',
      attemptNumber: attemptNum,
      providerMessageId: String(info?.messageId || '').slice(0, 120),
      sentAt: now
    });

    return { jobId: job._id, outcome: 'SENT' };
  } catch (err) {
    const safeError = String(err?.message || 'Email delivery failed').slice(0, 350);
    const hasRetriesRemaining = attemptNum < (job.maxAttempts || 3);
    const backoffMs = RETRY_DELAYS_MS[Math.min(attemptNum - 1, RETRY_DELAYS_MS.length - 1)];

    await ReminderJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: hasRetriesRemaining ? 'PENDING' : 'FAILED',
          attempts: attemptNum,
          nextRetryAt: hasRetriesRemaining ? new Date(now.getTime() + backoffMs) : null,
          lockedAt: null,
          lockOwner: null,
          lastError: safeError
        }
      }
    );

    await recordReminderLog({
      userId: job.userId,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: job.idempotencyKey,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: hasRetriesRemaining ? 'RETRIED' : 'FAILED',
      attemptNumber: attemptNum,
      errorSummary: safeError,
      sentAt: now
    });

    return { jobId: job._id, outcome: hasRetriesRemaining ? 'RETRIED' : 'FAILED', error: safeError };
  }
};

/**
 * Process up to maxBatch due ReminderJobs using atomic locking.
 */
const processDueReminderJobs = async ({
  workerId = `${os.hostname()}-${process.pid}`,
  now = new Date(),
  maxBatch = 25,
  emailSender
} = {}) => {
  const results = [];
  for (let i = 0; i < maxBatch; i += 1) {
    const res = await claimAndProcessSingleJob({ workerId, now, emailSender });
    if (!res) break;
    results.push(res);
  }
  return results;
};

/**
 * Maintain rolling 7-day ReminderJob windows for active schedules and flag course-end
 * schedules for user confirmation without ever auto-stopping treatment.
 */
const maintainActiveSchedules = async ({ now = new Date() } = {}) => {
  const activeSchedules = await CareSchedule.find({ status: 'ACTIVE' }).lean();
  for (const sched of activeSchedules) {
    if (new Date(sched.endDate).getTime() <= now.getTime() && !sched.completionState?.awaitingUserCompletionConfirmation) {
      await CareSchedule.updateOne(
        { _id: sched._id, status: 'ACTIVE' },
        { $set: { 'completionState.awaitingUserCompletionConfirmation': true } }
      );
    }
    const activities = await ScheduleActivity.find({
      scheduleId: sched._id,
      userConfirmed: true,
      isActive: true
    }).lean();
    await generateScheduleJobs(sched, activities, { now });
  }
};

/**
 * Start persistent MongoDB-backed polling worker (multi-instance safe via atomic locks).
 */
const startReminderWorker = () => {
  if (process.env.REMINDER_WORKER_ENABLED === 'false') {
    return;
  }
  if (pollTimer) return;

  const intervalMs = Math.max(15000, Number(process.env.REMINDER_POLL_INTERVAL_MS || DEFAULT_POLL_INTERVAL_MS));
  const runTick = async () => {
    if (workerBusy) return;
    workerBusy = true;
    try {
      await maintainActiveSchedules();
      await processDueReminderJobs();
    } catch (err) {
      console.error('Reminder worker tick error:', err.message);
    } finally {
      workerBusy = false;
    }
  };

  pollTimer = setInterval(runTick, intervalMs);
  if (typeof pollTimer.unref === 'function') {
    pollTimer.unref();
  }
  // Run initial startup recovery pass shortly after boot
  setTimeout(runTick, 3000).unref?.();
};

const stopReminderWorker = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

module.exports = {
  STALE_LOCK_MS,
  getLocalParts,
  localWallTimeToUtc,
  generateScheduleJobs,
  cancelScheduleFutureJobs,
  claimAndProcessSingleJob,
  processDueReminderJobs,
  maintainActiveSchedules,
  startReminderWorker,
  stopReminderWorker
};
