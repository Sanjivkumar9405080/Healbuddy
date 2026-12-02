const mongoose = require('mongoose');

const JOB_TYPES = [
  'MEDICINE_REMINDER',
  'ACTIVITY_REMINDER',
  'TEST_REMINDER',
  'FOLLOW_UP_REMINDER',
  'RECOVERY_CHECKIN',
  'COURSE_END_CHECKIN'
];

const JOB_STATUSES = [
  'PENDING',
  'LOCKED',
  'SENT',
  'FAILED',
  'CANCELLED',
  'SKIPPED'
];

const reminderJobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareSchedule',
      required: true,
      index: true
    },
    activityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ScheduleActivity',
      default: null,
      index: true
    },
    jobType: {
      type: String,
      enum: JOB_TYPES,
      required: true
    },
    // Non-sensitive notification label (avoid exposing clinical specifics in emails)
    title: {
      type: String,
      trim: true,
      maxlength: 160,
      default: 'Scheduled HealBuddy Care Reminder'
    },
    scheduledFor: {
      type: Date,
      required: true,
      index: true
    },
    timezone: {
      type: String,
      required: true,
      default: 'UTC'
    },
    localTimeLabel: {
      type: String,
      default: ''
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: 'PENDING',
      index: true
    },
    lockedAt: {
      type: Date,
      default: null
    },
    lockOwner: {
      type: String,
      default: null
    },
    attempts: {
      type: Number,
      default: 0
    },
    maxAttempts: {
      type: Number,
      default: 3
    },
    nextRetryAt: {
      type: Date,
      default: null
    },
    lastError: {
      type: String,
      default: '',
      maxlength: 500
    },
    sentAt: {
      type: Date,
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

reminderJobSchema.index({ status: 1, scheduledFor: 1, lockedAt: 1 });
reminderJobSchema.index({ userId: 1, scheduleId: 1, status: 1, scheduledFor: 1 });

const ReminderJob = mongoose.model('ReminderJob', reminderJobSchema);
ReminderJob.JOB_TYPES = JOB_TYPES;
ReminderJob.JOB_STATUSES = JOB_STATUSES;

module.exports = ReminderJob;
