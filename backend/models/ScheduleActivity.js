const mongoose = require('mongoose');

const ACTIVITY_TYPES = [
  'MEDICINE',
  'TEST',
  'FOLLOW_UP_APPOINTMENT',
  'REST',
  'EXERCISE',
  'MONITORING',
  'OTHER'
];

const scheduleActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareSchedule',
      required: [true, 'Schedule ID is required'],
      index: true
    },
    activityType: {
      type: String,
      enum: ACTIVITY_TYPES,
      required: [true, 'Activity type is required']
    },
    // Medicine-specific fields (when activityType === 'MEDICINE')
    medicineName: { type: String, trim: true, maxlength: 150, default: '' },
    strength: { type: String, trim: true, maxlength: 80, default: '' },
    dosage: { type: String, trim: true, maxlength: 120, default: '' },
    frequency: { type: String, trim: true, maxlength: 120, default: '' },
    // General activity description
    title: { type: String, trim: true, maxlength: 180, default: '' },
    instructions: { type: String, trim: true, maxlength: 1000, default: '' },
    // Explicit 24-hour HH:mm local reminder times in schedule timezone
    reminderTimes: {
      type: [String],
      default: []
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    entrySource: {
      type: String,
      enum: ['MANUAL', 'PRESCRIPTION_EXTRACTED'],
      default: 'MANUAL'
    },
    userConfirmed: {
      type: Boolean,
      default: false
    },
    userConfirmedAt: {
      type: Date,
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

scheduleActivitySchema.index({ userId: 1, scheduleId: 1 });
scheduleActivitySchema.index({ scheduleId: 1, activityType: 1 });

const ScheduleActivity = mongoose.model('ScheduleActivity', scheduleActivitySchema);
ScheduleActivity.ACTIVITY_TYPES = ACTIVITY_TYPES;

module.exports = ScheduleActivity;
