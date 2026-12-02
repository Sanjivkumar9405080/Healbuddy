const mongoose = require('mongoose');

const ANALYSIS_STATUSES = [
  'POSSIBLE_HISTORICAL_CONNECTION',
  'NO_RELEVANT_CONNECTION_FOUND',
  'INSUFFICIENT_HISTORICAL_DATA'
];

const TRIGGER_SOURCES = [
  'symptom_analyzer',
  'medical_reports',
  'my_health',
  'health_assistant',
  'insights'
];

const relevantRecordSchema = new mongoose.Schema(
  {
    historyRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthHistoryRecord', default: null },
    refModel: { type: String, default: '' },
    refId: { type: mongoose.Schema.Types.ObjectId, default: null },
    recordType: { type: String, default: '' },
    title: { type: String, default: '' },
    recordedAt: { type: Date, default: null },
    verificationStatus: { type: String, default: '' },
    isDoctorDocumented: { type: Boolean, default: false },
    matchedValueSummary: { type: String, default: '' }
  },
  { _id: false }
);

const trendComparisonSchema = new mongoose.Schema(
  {
    metricName: { type: String, default: '' },
    previousValue: { type: String, default: '' },
    previousUnit: { type: String, default: '' },
    previousDate: { type: Date, default: null },
    currentValue: { type: String, default: '' },
    currentUnit: { type: String, default: '' },
    currentDate: { type: Date, default: null },
    trendSummary: { type: String, default: '' },
    verifiedOnly: { type: Boolean, default: true }
  },
  { _id: false }
);

const supportingEvidenceSchema = new mongoose.Schema(
  {
    claim: { type: String, default: '' },
    historyRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthHistoryRecord', default: null },
    recordedAt: { type: Date, default: null },
    sourceLabel: { type: String, default: '' },
    isDoctorDocumented: { type: Boolean, default: false }
  },
  { _id: false }
);

const historicalAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    triggerSource: {
      type: String,
      enum: TRIGGER_SOURCES,
      required: true,
      index: true
    },
    triggerRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi', 'Hinglish'],
      default: 'English'
    },
    status: {
      type: String,
      enum: ANALYSIS_STATUSES,
      required: true,
      index: true
    },
    currentHealthConcern: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    currentRecordedAt: {
      type: Date,
      default: Date.now
    },
    relevantRecords: {
      type: [relevantRecordSchema],
      default: []
    },
    actualValuesAndTrends: {
      type: [trendComparisonSchema],
      default: []
    },
    possiblePatterns: {
      type: [String],
      default: []
    },
    supportingEvidence: {
      type: [supportingEvidenceSchema],
      default: []
    },
    confidenceAndLimitations: {
      type: String,
      default: ''
    },
    suggestedNextSteps: {
      type: [String],
      default: []
    },
    doctorReviewRecommended: {
      type: Boolean,
      default: false
    },
    emergencyWarning: {
      isEmergency: { type: Boolean, default: false },
      flags: { type: [String], default: [] },
      message: { type: String, default: '' }
    },
    aiNarrativeUsed: {
      type: Boolean,
      default: false
    },
    disclaimer: {
      type: String,
      default:
        'Historical comparisons identify documented patterns only; correlation is not causation and does not replace a licensed physician’s clinical evaluation.'
    }
  },
  {
    timestamps: true
  }
);

historicalAnalysisSchema.index({ userId: 1, createdAt: -1 });
historicalAnalysisSchema.index({ userId: 1, status: 1, createdAt: -1 });

const HistoricalAnalysis = mongoose.model('HistoricalAnalysis', historicalAnalysisSchema);
HistoricalAnalysis.ANALYSIS_STATUSES = ANALYSIS_STATUSES;
HistoricalAnalysis.TRIGGER_SOURCES = TRIGGER_SOURCES;

module.exports = HistoricalAnalysis;
