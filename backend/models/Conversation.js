const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: [true, 'Message role is required']
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      maxlength: [10000, 'Message content exceeds maximum length']
    },
    isEmergency: {
      type: Boolean,
      default: false
    },
    emergencyFlags: {
      type: [String],
      default: []
    },
    usedPersonalContext: {
      type: Boolean,
      default: false
    },
    referencedRecords: {
      type: [
        {
          historyRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthHistoryRecord', default: null },
          recordType: { type: String, default: '' },
          title: { type: String, default: '' },
          recordedAt: { type: Date, default: null },
          verificationStatus: { type: String, default: '' },
          urlPath: { type: String, default: '' }
        }
      ],
      default: []
    },
    historicalAnalysisSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    pendingScheduleAction: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    title: {
      type: String,
      trim: true,
      maxlength: [120, 'Conversation title cannot exceed 120 characters'],
      default: 'New Health Conversation'
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi', 'Hinglish'],
      default: 'English'
    },
    messages: {
      type: [messageSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

// Compound index for listing a user's conversations sorted by latest activity
conversationSchema.index({ userId: 1, updatedAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
