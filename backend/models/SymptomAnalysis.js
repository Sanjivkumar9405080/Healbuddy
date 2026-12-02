const mongoose = require('mongoose');

const symptomAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    age: {
      type: Number,
      min: [0, 'Age cannot be negative'],
      max: [130, 'Please enter a realistic age'],
      default: null
    },
    sex: {
      type: String,
      trim: true,
      default: 'Unspecified'
    },
    symptoms: {
      type: [String],
      required: [true, 'At least one symptom must be provided'],
      validate: {
        validator: function (val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'At least one symptom is required for analysis'
      }
    },
    duration: {
      type: String,
      trim: true,
      default: 'Not specified'
    },
    severity: {
      type: String,
      enum: ['Mild', 'Moderate', 'Severe', 'Not specified'],
      default: 'Moderate'
    },
    existingConditions: {
      type: String,
      trim: true,
      default: ''
    },
    currentMedications: {
      type: String,
      trim: true,
      default: ''
    },
    additionalInfo: {
      type: String,
      trim: true,
      default: ''
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi', 'Hinglish'],
      default: 'English'
    },
    isEmergency: {
      type: Boolean,
      default: false
    },
    emergencyFlags: {
      type: [String],
      default: []
    },
    analysisResult: {
      symptomSummary: { type: String, default: '' },
      possibleCauses: [
        {
          condition: { type: String, default: '' },
          explanation: { type: String, default: '' },
          likelihood: { type: String, default: 'Possible' }
        }
      ],
      severityAssessment: {
        level: { type: String, default: 'Moderate' },
        reasoning: { type: String, default: '' }
      },
      warningSigns: { type: [String], default: [] },
      selfCare: { type: [String], default: [] },
      recommendedNextSteps: { type: String, default: '' },
      medicalEvaluationAdvisable: { type: String, default: 'Consult a qualified healthcare provider.' },
      disclaimer: {
        type: String,
        default:
          'This analysis is AI-assisted informational guidance and NOT a formal medical diagnosis. Always consult a licensed healthcare professional for clinical decisions.'
      }
    }
  },
  {
    timestamps: true
  }
);

// Compound index for user history retrieval sorted by recency
symptomAnalysisSchema.index({ userId: 1, createdAt: -1 });

const SymptomAnalysis = mongoose.model('SymptomAnalysis', symptomAnalysisSchema);

module.exports = SymptomAnalysis;
