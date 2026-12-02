const mongoose = require('mongoose');

const SCHEDULE_STATUSES = [
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'STOPPED'
];

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    fromStatus: { type: String, default: '' },
    toStatus: { type: String, default: '' },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const careScheduleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    healthProblem: {
      type: String,
      required: [true, 'Health problem or condition is required'],
      trim: true,
      maxlength: [200, 'Health problem cannot exceed 200 characters'],
      index: true
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DoctorProfile',
      default: null,
      index: true
    },
    doctorDetails: {
      name: { type: String, trim: true, maxlength: 120, default: '' },
      specialization: { type: String, trim: true, maxlength: 120, default: '' },
      clinicOrHospital: { type: String, trim: true, maxlength: 160, default: '' },
      contact: { type: String, trim: true, maxlength: 120, default: '' }
    },
    consultationDate: {
      type: Date,
      default: Date.now
    },
    prescription: {
      source: {
        type: String,
        enum: ['MANUAL', 'OCR_UPLOADED'],
        default: 'MANUAL'
      },
      originalFileName: { type: String, default: '' },
      fileMimeType: { type: String, default: '' },
      fileSize: { type: Number, default: 0 },
      filePath: { type: String, default: '' },
      originalDocumentPreserved: { type: Boolean, default: false },
      rawExtractedText: { type: String, default: '', maxlength: 15000 },
      ocrConfidence: { type: Number, default: null },
      instructions: { type: String, trim: true, maxlength: 2000, default: '' },
      userConfirmed: { type: Boolean, default: false },
      userConfirmedAt: { type: Date, default: null }
    },
    startDate: {
      type: Date,
      required: [true, 'Treatment start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'Treatment end date is required']
    },
    actualStartedAt: {
      type: Date,
      default: null
    },
    completedOrStoppedAt: {
      type: Date,
      default: null
    },
    durationDays: {
      type: Number,
      default: null
    },
    followUpDate: {
      type: Date,
      default: null
    },
    timezone: {
      type: String,
      required: [true, 'Schedule timezone is required'],
      trim: true,
      default: 'UTC'
    },
    status: {
      type: String,
      enum: SCHEDULE_STATUSES,
      default: 'DRAFT',
      index: true
    },
    recoveryCheckInConfig: {
      enabled: { type: Boolean, default: true },
      preferredTime: { type: String, default: '09:00' },
      lastCheckInPromptedAt: { type: Date, default: null }
    },
    courseEndCheckInSentAt: {
      type: Date,
      default: null
    },
    completionState: {
      awaitingUserCompletionConfirmation: { type: Boolean, default: false },
      completionReason: { type: String, trim: true, maxlength: 400, default: '' },
      userFinalComment: { type: String, trim: true, maxlength: 1000, default: '' },
      confirmedOutcome: { type: String, trim: true, maxlength: 120, default: '' }
    },
    archivedHistoryRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HealthHistoryRecord',
      default: null
    },
    auditLog: {
      type: [auditEntrySchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

careScheduleSchema.index({ userId: 1, status: 1, endDate: 1 });
careScheduleSchema.index({ userId: 1, createdAt: -1 });
careScheduleSchema.index({ userId: 1, doctorId: 1 });

// Never expose internal server file paths in JSON serialization
careScheduleSchema.methods.toJSON = function () {
  const obj = this.toObject();
  if (obj.prescription) {
    delete obj.prescription.filePath;
  }
  return obj;
};

const CareSchedule = mongoose.model('CareSchedule', careScheduleSchema);
CareSchedule.SCHEDULE_STATUSES = SCHEDULE_STATUSES;

module.exports = CareSchedule;
