const mongoose = require('mongoose');

const DELIVERY_STATUSES = [
  'SENT',
  'FAILED',
  'RETRIED',
  'SKIPPED_NO_CONSENT',
  'SKIPPED_STATUS',
  'CANCELLED',
  'COMPLETED_BY_USER',
  'MISSED_BY_USER'
];

const reminderLogSchema = new mongoose.Schema(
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
      default: null
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReminderJob',
      default: null,
      index: true
    },
    idempotencyKey: {
      type: String,
      required: true,
      index: true
    },
    jobType: {
      type: String,
      required: true
    },
    scheduledFor: {
      type: Date,
      required: true
    },
    deliveryStatus: {
      type: String,
      enum: DELIVERY_STATUSES,
      required: true,
      index: true
    },
    attemptNumber: {
      type: Number,
      default: 1
    },
    providerMessageId: {
      type: String,
      default: ''
    },
    errorSummary: {
      type: String,
      default: '',
      maxlength: 400
    },
    sentAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

reminderLogSchema.index({ userId: 1, scheduleId: 1, createdAt: -1 });
// Prevent duplicate SENT log entries for the same idempotent reminder occurrence
reminderLogSchema.index(
  { idempotencyKey: 1, deliveryStatus: 1 },
  {
    unique: true,
    partialFilterExpression: { deliveryStatus: 'SENT' }
  }
);

const ReminderLog = mongoose.model('ReminderLog', reminderLogSchema);
ReminderLog.DELIVERY_STATUSES = DELIVERY_STATUSES;

module.exports = ReminderLog;
