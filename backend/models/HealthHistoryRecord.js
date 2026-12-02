const mongoose = require('mongoose');

const RECORD_TYPES = [
  'HEALTH_RECORD',
  'SYMPTOM_ANALYSIS',
  'MEDICAL_REPORT',
  'DOCTOR_CONSULTATION',
  'CONDITION_NOTE',
  'PRESCRIPTION_RECORD',
  'CARE_SCHEDULE_SUMMARY',
  'RECOVERY_CHECKIN',
  'REMINDER_LOG',
  'FOLLOW_UP',
  'AI_ANALYSIS'
];

const SOURCE_MODULES = [
  'my_health',
  'symptom_analyzer',
  'medical_reports',
  'health_history',
  'care_schedules',
  'health_assistant',
  'reminder_engine',
  'recovery_engine',
  'backfill'
];

const VERIFICATION_STATUSES = [
  'USER_ENTERED',
  'USER_VERIFIED',
  'PENDING_USER_VERIFICATION',
  'AI_GENERATED_UNVERIFIED',
  'DOCTOR_DOCUMENTED'
];

const REF_MODELS = [
  'HealthRecord',
  'SymptomAnalysis',
  'MedicalReport',
  'DoctorProfile',
  'CareSchedule',
  'RecoveryCheckIn',
  'ReminderLog'
];

const healthHistoryRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    recordType: {
      type: String,
      enum: RECORD_TYPES,
      required: [true, 'Record type is required'],
      index: true
    },
    sourceModule: {
      type: String,
      enum: SOURCE_MODULES,
      required: [true, 'Source module is required'],
      index: true
    },
    recordedAt: {
      type: Date,
      required: [true, 'Recorded date/time is required'],
      default: Date.now,
      index: true
    },
    problemOrCondition: {
      type: String,
      trim: true,
      maxlength: [160, 'Problem or condition cannot exceed 160 characters'],
      default: '',
      index: true
    },
    title: {
      type: String,
      required: [true, 'History record title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    summary: {
      type: String,
      trim: true,
      maxlength: [1500, 'Summary cannot exceed 1500 characters'],
      default: ''
    },
    refModel: {
      type: String,
      enum: [...REF_MODELS, null],
      default: null
    },
    refId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'refModel',
      default: null
    },
    provenance: {
      sourceType: {
        type: String,
        enum: [
          'USER_INPUT',
          'AI_EXTRACTION',
          'OCR_EXTRACTION',
          'CLINICIAN_RECORD',
          'SYSTEM_BACKFILL'
        ],
        default: 'USER_INPUT'
      },
      originalCreatedAt: {
        type: Date,
        default: null
      },
      syncedAt: {
        type: Date,
        default: Date.now
      },
      isBackfilled: {
        type: Boolean,
        default: false
      },
      originalDocumentPreserved: {
        type: Boolean,
        default: false
      },
      sourceDeleted: {
        type: Boolean,
        default: false
      },
      note: {
        type: String,
        trim: true,
        maxlength: [400, 'Provenance note cannot exceed 400 characters'],
        default: ''
      }
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'USER_ENTERED',
      index: true
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DoctorProfile',
      default: null,
      index: true
    },
    tags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

// Query & filter indexes
healthHistoryRecordSchema.index({ userId: 1, recordedAt: -1 });
healthHistoryRecordSchema.index({ userId: 1, recordType: 1, recordedAt: -1 });
healthHistoryRecordSchema.index({ userId: 1, sourceModule: 1, recordedAt: -1 });
healthHistoryRecordSchema.index({ userId: 1, doctorId: 1, recordedAt: -1 });
healthHistoryRecordSchema.index({ userId: 1, problemOrCondition: 1, recordedAt: -1 });

// Guarantees zero duplicate history entries referencing the same underlying document
healthHistoryRecordSchema.index(
  { userId: 1, refModel: 1, refId: 1 },
  {
    unique: true,
    partialFilterExpression: { refId: { $type: 'objectId' } }
  }
);

const HealthHistoryRecord = mongoose.model('HealthHistoryRecord', healthHistoryRecordSchema);

HealthHistoryRecord.RECORD_TYPES = RECORD_TYPES;
HealthHistoryRecord.SOURCE_MODULES = SOURCE_MODULES;
HealthHistoryRecord.VERIFICATION_STATUSES = VERIFICATION_STATUSES;
HealthHistoryRecord.REF_MODELS = REF_MODELS;

module.exports = HealthHistoryRecord;
