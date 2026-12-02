const mongoose = require('mongoose');

const doctorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
      maxlength: [120, 'Doctor name cannot exceed 120 characters']
    },
    specialization: {
      type: String,
      trim: true,
      maxlength: [120, 'Specialization cannot exceed 120 characters'],
      default: ''
    },
    clinicOrHospital: {
      type: String,
      trim: true,
      maxlength: [160, 'Clinic or hospital name cannot exceed 160 characters'],
      default: ''
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [40, 'Contact number cannot exceed 40 characters'],
      default: ''
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Email cannot exceed 160 characters'],
      default: ''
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

doctorProfileSchema.index({ userId: 1, name: 1 });
doctorProfileSchema.index({ userId: 1, createdAt: -1 });

const DoctorProfile = mongoose.model('DoctorProfile', doctorProfileSchema);

module.exports = DoctorProfile;
