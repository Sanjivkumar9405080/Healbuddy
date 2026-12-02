const mongoose = require('mongoose');

const healthRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    systolicBP: {
      type: Number,
      min: [40, 'Systolic blood pressure is unrealistically low'],
      max: [300, 'Systolic blood pressure is unrealistically high'],
      default: null
    },
    diastolicBP: {
      type: Number,
      min: [30, 'Diastolic blood pressure is unrealistically low'],
      max: [200, 'Diastolic blood pressure is unrealistically high'],
      default: null
    },
    heartRate: {
      type: Number,
      min: [25, 'Heart rate is unrealistically low'],
      max: [280, 'Heart rate is unrealistically high'],
      default: null
    },
    bloodSugar: {
      type: Number,
      min: [20, 'Blood sugar is unrealistically low'],
      max: [1000, 'Blood sugar is unrealistically high'],
      default: null
    },
    weight: {
      type: Number,
      min: [1, 'Weight must be at least 1 kg'],
      max: [500, 'Weight must be under 500 kg'],
      default: null
    },
    height: {
      type: Number,
      min: [30, 'Height must be at least 30 cm or 0.3 m'],
      max: [300, 'Height must be under 300 cm'],
      default: null
    },
    bmi: {
      type: Number,
      default: null
    },
    bodyTemperature: {
      type: Number,
      min: [25, 'Body temperature is unrealistically low'],
      max: [45, 'Body temperature is unrealistically high'],
      default: null
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

// Compound index for chronological querying per user
healthRecordSchema.index({ userId: 1, recordedAt: -1 });

// Helper function to calculate BMI
function computeBMI(weight, height) {
  if (!weight || !height) return null;
  // If height is provided in cm (> 3), convert to meters
  const heightInMeters = height > 3 ? height / 100 : height;
  if (heightInMeters <= 0) return null;
  return parseFloat((weight / (heightInMeters * heightInMeters)).toFixed(1));
}

// Pre-save hook to calculate BMI automatically when height & weight are available
healthRecordSchema.pre('save', async function () {
  if (this.weight && this.height) {
    this.bmi = computeBMI(this.weight, this.height);
  }
});

const HealthRecord = mongoose.model('HealthRecord', healthRecordSchema);
HealthRecord.computeBMI = computeBMI;

module.exports = HealthRecord;
