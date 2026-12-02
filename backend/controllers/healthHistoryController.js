const mongoose = require('mongoose');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const DoctorProfile = require('../models/DoctorProfile');
const healthHistoryService = require('../services/healthHistoryService');

const MANUAL_ALLOWED_RECORD_TYPES = [
  'DOCTOR_CONSULTATION',
  'CONDITION_NOTE',
  'FOLLOW_UP',
  'PRESCRIPTION_RECORD'
];

/**
 * @desc    Get paginated, searchable, filterable Health History for authenticated user
 * @route   GET /api/history
 * @access  Private
 */
const getHistory = async (req, res) => {
  try {
    const result = await healthHistoryService.queryHealthHistory(req.user._id, req.query);
    return res.status(200).json({
      status: 'success',
      data: result.records,
      pagination: result.pagination,
      filterOptions: result.filterOptions
    });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }
    console.error('Error querying health history:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve health history.'
    });
  }
};

/**
 * @desc    Get single Health History record + dynamically resolved referenced document
 * @route   GET /api/history/:id
 * @access  Private
 */
const getHistoryDetail = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid history record ID format.'
      });
    }

    const record = await HealthHistoryRecord.findOne({
      _id: id,
      userId: req.user._id
    })
      .populate('doctorId', 'name specialization clinicOrHospital phone email notes')
      .lean();

    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: 'Health history record not found.'
      });
    }

    const originalRecord = await healthHistoryService.resolveOriginalReferencedRecord(
      req.user._id,
      record.refModel,
      record.refId
    );

    return res.status(200).json({
      status: 'success',
      data: {
        ...record,
        originalRecord
      }
    });
  } catch (error) {
    console.error('Error loading history record detail:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve health history record details.'
    });
  }
};

/**
 * @desc    Create a permanent Health History record (consultation, condition note, follow-up)
 * @route   POST /api/history
 * @access  Private
 */
const createHistoryRecord = async (req, res) => {
  try {
    const {
      recordType = 'CONDITION_NOTE',
      title,
      summary = '',
      problemOrCondition = '',
      recordedAt,
      verificationStatus,
      doctorId,
      doctorDetails,
      tags = []
    } = req.body;

    if (!MANUAL_ALLOWED_RECORD_TYPES.includes(recordType)) {
      return res.status(400).json({
        status: 'error',
        message: `recordType must be one of: ${MANUAL_ALLOWED_RECORD_TYPES.join(', ')}`
      });
    }

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'A record title is required.'
      });
    }

    let parsedDate = new Date();
    if (recordedAt) {
      parsedDate = new Date(recordedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid recordedAt date format.'
        });
      }
    }

    let resolvedDoctorId = null;
    if (doctorId) {
      if (!mongoose.Types.ObjectId.isValid(doctorId)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid doctorId format.'
        });
      }
      const existingDoctor = await DoctorProfile.findOne({
        _id: doctorId,
        userId: req.user._id
      });
      if (!existingDoctor) {
        return res.status(404).json({
          status: 'error',
          message: 'Doctor profile not found.'
        });
      }
      resolvedDoctorId = existingDoctor._id;
    } else if (doctorDetails && typeof doctorDetails.name === 'string' && doctorDetails.name.trim()) {
      const createdDoctor = await DoctorProfile.create({
        userId: req.user._id,
        name: doctorDetails.name.trim().slice(0, 120),
        specialization: String(doctorDetails.specialization || '').trim().slice(0, 120),
        clinicOrHospital: String(doctorDetails.clinicOrHospital || '').trim().slice(0, 160),
        phone: String(doctorDetails.phone || '').trim().slice(0, 40),
        email: String(doctorDetails.email || '').trim().toLowerCase().slice(0, 160)
      });
      resolvedDoctorId = createdDoctor._id;
    }

    const allowedManualStatuses = ['USER_ENTERED', 'DOCTOR_DOCUMENTED', 'USER_VERIFIED'];
    const resolvedVerification = allowedManualStatuses.includes(verificationStatus)
      ? verificationStatus
      : recordType === 'DOCTOR_CONSULTATION'
        ? 'DOCTOR_DOCUMENTED'
        : 'USER_ENTERED';

    const cleanTags = Array.isArray(tags)
      ? tags
          .map((t) => (typeof t === 'string' ? t.trim().toLowerCase() : ''))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const created = await HealthHistoryRecord.create({
      userId: req.user._id,
      recordType,
      sourceModule: 'health_history',
      recordedAt: parsedDate,
      problemOrCondition: String(problemOrCondition || '').trim().slice(0, 160),
      title: title.trim().slice(0, 200),
      summary: String(summary || '').trim().slice(0, 1500),
      refModel: resolvedDoctorId ? 'DoctorProfile' : null,
      refId: null, // Manual entries do not use refId deduplication key
      doctorId: resolvedDoctorId,
      verificationStatus: resolvedVerification,
      tags: cleanTags,
      provenance: {
        sourceType:
          resolvedVerification === 'DOCTOR_DOCUMENTED' ? 'CLINICIAN_RECORD' : 'USER_INPUT',
        originalCreatedAt: new Date(),
        syncedAt: new Date(),
        isBackfilled: false,
        originalDocumentPreserved: false,
        sourceDeleted: false,
        note: 'Recorded directly in Permanent Health History'
      }
    });

    const populated = await HealthHistoryRecord.findById(created._id)
      .populate('doctorId', 'name specialization clinicOrHospital phone')
      .lean();

    return res.status(201).json({
      status: 'success',
      data: populated
    });
  } catch (error) {
    console.error('Error creating health history record:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create health history record.'
    });
  }
};

/**
 * @desc    Idempotently backfill all existing HealthRecord, SymptomAnalysis, and MedicalReport entries
 * @route   POST /api/history/backfill
 * @access  Private
 */
const triggerBackfill = async (req, res) => {
  try {
    const result = await healthHistoryService.backfillUserHealthHistory(req.user._id);
    return res.status(200).json({
      status: 'success',
      message: 'Existing health records synchronized with Permanent Health History.',
      data: result
    });
  } catch (error) {
    console.error('Error backfilling user health history:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to synchronize existing health records.'
    });
  }
};

/**
 * @desc    Export selected permanent Health History records + referenced details for doctors
 * @route   POST /api/history/export
 * @access  Private
 */
const exportSelectedHistory = async (req, res) => {
  try {
    const { recordIds } = req.body;
    if (!Array.isArray(recordIds) || recordIds.length === 0 || recordIds.length > 50) {
      return res.status(400).json({
        status: 'error',
        message: 'Provide between 1 and 50 history record IDs to export.'
      });
    }

    const validIds = recordIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length !== recordIds.length) {
      return res.status(400).json({
        status: 'error',
        message: 'One or more record IDs have an invalid format.'
      });
    }

    const records = await HealthHistoryRecord.find({
      _id: { $in: validIds },
      userId: req.user._id
    })
      .sort({ recordedAt: -1 })
      .populate('doctorId', 'name specialization clinicOrHospital phone email')
      .lean();

    if (records.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'No matching health history records found for your account.'
      });
    }

    const enriched = await Promise.all(
      records.map(async (rec) => {
        const originalRecord = await healthHistoryService.resolveOriginalReferencedRecord(
          req.user._id,
          rec.refModel,
          rec.refId
        );
        return {
          _id: rec._id,
          recordedAt: rec.recordedAt,
          recordType: rec.recordType,
          sourceModule: rec.sourceModule,
          problemOrCondition: rec.problemOrCondition,
          title: rec.title,
          summary: rec.summary,
          verificationStatus: rec.verificationStatus,
          provenance: rec.provenance,
          doctor: rec.doctorId || null,
          originalRecord
        };
      })
    );

    return res.status(200).json({
      status: 'success',
      data: {
        exportedAt: new Date().toISOString(),
        patientName: req.user.fullName,
        totalRecords: enriched.length,
        records: enriched,
        disclaimer:
          'Patient-compiled longitudinal health summary from HealBuddy AI. Verify lab parameters and clinical entries against original signed documents.'
      }
    });
  } catch (error) {
    console.error('Error exporting selected health history:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to prepare health history export.'
    });
  }
};

/**
 * @desc    List saved Doctor Profiles for authenticated user
 * @route   GET /api/history/doctors
 * @access  Private
 */
const getDoctors = async (req, res) => {
  try {
    const doctors = await DoctorProfile.find({ userId: req.user._id })
      .sort({ name: 1 })
      .lean();
    return res.status(200).json({
      status: 'success',
      count: doctors.length,
      data: doctors
    });
  } catch (error) {
    console.error('Error loading doctor profiles:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve doctor profiles.'
    });
  }
};

/**
 * @desc    Create a Doctor Profile for authenticated user
 * @route   POST /api/history/doctors
 * @access  Private
 */
const createDoctor = async (req, res) => {
  try {
    const { name, specialization = '', clinicOrHospital = '', phone = '', email = '', notes = '' } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Doctor name is required.'
      });
    }

    const doctor = await DoctorProfile.create({
      userId: req.user._id,
      name: name.trim().slice(0, 120),
      specialization: String(specialization || '').trim().slice(0, 120),
      clinicOrHospital: String(clinicOrHospital || '').trim().slice(0, 160),
      phone: String(phone || '').trim().slice(0, 40),
      email: String(email || '').trim().toLowerCase().slice(0, 160),
      notes: String(notes || '').trim().slice(0, 1000)
    });

    return res.status(201).json({
      status: 'success',
      data: doctor
    });
  } catch (error) {
    console.error('Error creating doctor profile:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to save doctor profile.'
    });
  }
};

module.exports = {
  getHistory,
  getHistoryDetail,
  createHistoryRecord,
  triggerBackfill,
  exportSelectedHistory,
  getDoctors,
  createDoctor
};
