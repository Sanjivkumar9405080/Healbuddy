const mongoose = require('mongoose');

const extractedParameterSchema = new mongoose.Schema(
  {
    parameterName: {
      type: String,
      required: true,
      trim: true
    },
    value: {
      type: String,
      required: true,
      trim: true
    },
    unit: {
      type: String,
      trim: true,
      default: ''
    },
    referenceRange: {
      type: String,
      trim: true,
      default: 'Not provided on report'
    },
    status: {
      type: String,
      enum: ['Within range', 'Above range', 'Below range', 'Unable to determine'],
      default: 'Unable to determine'
    },
    flaggedForReview: {
      type: Boolean,
      default: false
    },
    reviewReason: {
      type: String,
      trim: true,
      default: ''
    },
    userVerified: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const parameterExplanationSchema = new mongoose.Schema(
  {
    parameterName: { type: String, default: '' },
    plainExplanation: { type: String, default: '' },
    significanceOfValue: { type: String, default: '' }
  },
  { _id: false }
);

const medicalReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    reportName: {
      type: String,
      required: [true, 'Report name is required'],
      trim: true
    },
    reportType: {
      type: String,
      enum: [
        'CBC',
        'Blood Sugar',
        'Lipid Profile',
        'Thyroid Profile',
        'Liver Function Test',
        'Kidney Function Test',
        'Other'
      ],
      default: 'Other'
    },
    fileOriginalName: {
      type: String,
      default: ''
    },
    fileMimeType: {
      type: String,
      default: ''
    },
    fileSize: {
      type: Number,
      default: 0
    },
    filePath: {
      type: String,
      default: ''
    },
    originalDocumentPreserved: {
      type: Boolean,
      default: false
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi'],
      default: 'English'
    },
    extractedParameters: {
      type: [extractedParameterSchema],
      default: []
    },
    rawExtractedText: {
      type: String,
      default: '',
      maxlength: [15000, 'Raw extracted text exceeds maximum stored length']
    },
    extractionMetadata: {
      method: { type: String, default: 'unknown' },
      ocrConfidence: { type: Number, default: null },
      lowConfidence: { type: Boolean, default: false },
      requiresUserVerification: { type: Boolean, default: true },
      userVerifiedAt: { type: Date, default: null }
    },
    aiAnalysis: {
      reportSummary: { type: String, default: '' },
      parameterExplanations: { type: [parameterExplanationSchema], default: [] },
      abnormalObservations: { type: [String], default: [] },
      questionsForDoctor: { type: [String], default: [] },
      generalHealthGuidance: { type: [String], default: [] },
      disclaimer: {
        type: String,
        default:
          'This analysis is an informational AI review and does NOT constitute a clinical diagnosis. Always consult a qualified physician to interpret diagnostic lab work.'
      }
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

medicalReportSchema.index({ userId: 1, uploadedAt: -1 });

// Never expose internal filesystem storage paths in JSON responses
medicalReportSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.filePath;
  return obj;
};

const MedicalReport = mongoose.model('MedicalReport', medicalReportSchema);

module.exports = MedicalReport;
