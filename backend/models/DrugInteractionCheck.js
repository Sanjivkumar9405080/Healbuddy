const mongoose = require('mongoose');

const checkedMedicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: [100, 'Medicine name cannot exceed 100 characters']
    },
    strength: {
      type: String,
      trim: true,
      maxlength: [50, 'Strength cannot exceed 50 characters'],
      default: ''
    },
    dosage: {
      type: String,
      trim: true,
      maxlength: [100, 'Dosage note cannot exceed 100 characters'],
      default: ''
    }
  },
  { _id: false }
);

const interactionConcernSchema = new mongoose.Schema(
  {
    medicinesInvolved: { type: [String], default: [] },
    concern: { type: String, default: '' },
    evidenceClassification: {
      type: String,
      enum: [
        'EXPLICIT_INTERACTION_WARNING',
        'LABEL_MENTION_AMBIGUOUS',
        'NEGATED_OR_NO_INTERACTION_MENTIONED'
      ],
      default: 'LABEL_MENTION_AMBIGUOUS'
    },
    severity: { type: String, default: null },
    severitySource: { type: String, default: 'Not verified from clinical DDI database' },
    explanation: { type: String, default: '' },
    evidenceNote: { type: String, default: '' }
  },
  { _id: false }
);

const duplicateIngredientSchema = new mongoose.Schema(
  {
    ingredient: { type: String, default: '' },
    medicines: { type: [String], default: [] },
    explanation: { type: String, default: '' },
    verified: { type: Boolean, default: false }
  },
  { _id: false }
);

const verifiedSourceSchema = new mongoose.Schema(
  {
    medicine: { type: String, default: '' },
    rxnormStatus: {
      type: String,
      enum: ['VERIFIED', 'CATALOG_HINT', 'UNVERIFIED', 'UNAVAILABLE'],
      default: 'UNVERIFIED'
    },
    rxnormRxcui: { type: String, default: '' },
    rxnormNormalizedName: { type: String, default: '' },
    matchedGeneric: { type: String, default: '' },
    activeIngredients: { type: [String], default: [] },
    source: { type: String, default: 'Not matched in openFDA' },
    hasOfficialLabelData: { type: Boolean, default: false }
  },
  { _id: false }
);

const drugInteractionCheckSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    medicines: {
      type: [checkedMedicineSchema],
      required: true,
      validate: {
        validator: function (arr) {
          return Array.isArray(arr) && arr.length >= 2 && arr.length <= 15;
        },
        message: 'Between 2 and 15 medicines are required for an interaction check'
      }
    },
    additionalInfo: {
      type: String,
      trim: true,
      maxlength: [1000, 'Additional information cannot exceed 1000 characters'],
      default: ''
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi', 'Hinglish'],
      default: 'English'
    },
    sourceType: {
      type: String,
      enum: [
        'OPENFDA_RXNORM_AND_AI_EXPLANATION',
        'OPENFDA_AND_RXNORM_ONLY',
        'OPENFDA_AND_AI_REVIEW',
        'AI_EDUCATIONAL_REVIEW_ONLY',
        'OFFLINE_EDUCATIONAL_REVIEW_ONLY',
        'UNVERIFIED_AI_UNAVAILABLE'
      ],
      default: 'UNVERIFIED_AI_UNAVAILABLE'
    },
    analysis: {
      verificationStatus: {
        type: String,
        default: 'Unverified — Educational Review Only'
      },
      aiExplanationAvailable: {
        type: Boolean,
        default: false
      },
      aiStatusMessage: {
        type: String,
        default: ''
      },
      sourceDescription: { type: String, default: '' },
      summary: { type: String, default: '' },
      potentialConcerns: { type: [interactionConcernSchema], default: [] },
      duplicateIngredients: { type: [duplicateIngredientSchema], default: [] },
      missingInformation: { type: [String], default: [] },
      verifiedSourcesUsed: { type: [verifiedSourceSchema], default: [] },
      recommendedNextSteps: { type: [String], default: [] },
      emergencyWarning: {
        isEmergency: { type: Boolean, default: false },
        message: { type: String, default: '' }
      },
      disclaimer: {
        type: String,
        default:
          'This tool provides educational drug information only and does NOT replace a licensed pharmacist or doctor’s advice. Do not start, stop, or change any medication without consulting a qualified healthcare professional.'
      }
    }
  },
  {
    timestamps: true
  }
);

drugInteractionCheckSchema.index({ userId: 1, createdAt: -1 });

const DrugInteractionCheck = mongoose.model(
  'DrugInteractionCheck',
  drugInteractionCheckSchema
);

module.exports = DrugInteractionCheck;
