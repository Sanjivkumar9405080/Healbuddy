const mongoose = require('mongoose');

const recoveryCheckInSchema = new mongoose.Schema(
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
    healthProblem: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    feelingTrend: {
      type: String,
      enum: ['BETTER', 'SAME', 'WORSE'],
      required: true
    },
    symptomStillPresent: {
      type: Boolean,
      required: true
    },
    intensityChange: {
      type: String,
      enum: ['DECREASED', 'UNCHANGED', 'INCREASED', 'RESOLVED'],
      default: 'UNCHANGED'
    },
    followedInstructions: {
      type: Boolean,
      default: true
    },
    severity: {
      type: String,
      enum: ['Mild', 'Moderate', 'Severe', null],
      default: null
    },
    doctorNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    source: {
      type: String,
      enum: ['SCHEDULED_EMAIL_LINK', 'DASHBOARD_CHECKIN', 'SCHEDULE_PAGE', 'COURSE_END_CHECKIN'],
      default: 'SCHEDULE_PAGE'
    },
    needsDoctorReview: {
      type: Boolean,
      default: false
    },
    clinicalGuidance: {
      type: String,
      default: ''
    },
    isEmergency: {
      type: Boolean,
      default: false
    },
    emergencyFlags: {
      type: [String],
      default: []
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

recoveryCheckInSchema.index({ userId: 1, scheduleId: 1, recordedAt: -1 });
recoveryCheckInSchema.index({ userId: 1, recordedAt: -1 });

const RecoveryCheckIn = mongoose.model('RecoveryCheckIn', recoveryCheckInSchema);

module.exports = RecoveryCheckIn;
