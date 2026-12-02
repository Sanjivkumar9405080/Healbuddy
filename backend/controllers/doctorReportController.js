const mongoose = require('mongoose');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const HistoricalAnalysis = require('../models/HistoricalAnalysis');
const healthHistoryService = require('../services/healthHistoryService');
const { streamDoctorSummaryPdf } = require('../services/doctorReportPdfService');

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildDoctorReportScopeQuery = (userId, params = {}) => {
  const {
    startDate,
    endDate,
    problems = [],
    recordIds = [],
    includeMedicalReports = true,
    includeVerifiedReadings = true,
    includeDoctorHistory = true,
    includeSchedulesAndRecovery = true
  } = params;

  const filter = { userId };

  if (Array.isArray(recordIds) && recordIds.length > 0) {
    const validIds = recordIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length !== recordIds.length) {
      const err = new Error('One or more selected record IDs have an invalid format.');
      err.status = 400;
      throw err;
    }
    filter._id = { $in: validIds };
  } else {
    const allowedTypes = [];
    if (includeMedicalReports) allowedTypes.push('MEDICAL_REPORT');
    if (includeVerifiedReadings) allowedTypes.push('HEALTH_RECORD', 'CONDITION_NOTE', 'SYMPTOM_ANALYSIS');
    if (includeDoctorHistory) allowedTypes.push('DOCTOR_CONSULTATION', 'PRESCRIPTION_RECORD', 'FOLLOW_UP');
    if (includeSchedulesAndRecovery) allowedTypes.push('CARE_SCHEDULE_SUMMARY', 'RECOVERY_CHECKIN', 'REMINDER_LOG');

    if (allowedTypes.length > 0) {
      filter.recordType = { $in: allowedTypes };
    }
  }

  if (Array.isArray(problems) && problems.length > 0) {
    const cleanProblems = problems.map((p) => String(p || '').trim()).filter(Boolean);
    if (cleanProblems.length > 0) {
      filter.problemOrCondition = {
        $in: cleanProblems.map((p) => new RegExp(escapeRegex(p), 'i'))
      };
    }
  }

  if (startDate || endDate) {
    filter.recordedAt = {};
    if (startDate) {
      const s = new Date(startDate);
      if (Number.isNaN(s.getTime())) {
        const err = new Error('Invalid startDate format.');
        err.status = 400;
        throw err;
      }
      filter.recordedAt.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (Number.isNaN(e.getTime())) {
        const err = new Error('Invalid endDate format.');
        err.status = 400;
        throw err;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
        e.setHours(23, 59, 59, 999);
      }
      filter.recordedAt.$lte = e;
    }
  }

  return filter;
};

/**
 * @desc    Preview candidate records & filter metadata for Doctor Reports PDF Builder
 * @route   POST /api/doctor-reports/preview
 * @access  Private
 */
const previewDoctorReportScope = async (req, res) => {
  try {
    const filter = buildDoctorReportScopeQuery(req.user._id, req.body);

    const [records, distinctProblems] = await Promise.all([
      HealthHistoryRecord.find(filter)
        .sort({ recordedAt: -1 })
        .limit(100)
        .populate('doctorId', 'name specialization clinicOrHospital')
        .lean(),
      HealthHistoryRecord.distinct('problemOrCondition', {
        userId: req.user._id,
        problemOrCondition: { $ne: '' }
      })
    ]);

    return res.status(200).json({
      status: 'success',
      data: {
        records,
        availableProblems: distinctProblems.filter(Boolean).sort((a, b) => a.localeCompare(b)),
        totalMatched: records.length
      }
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to preview doctor report records.'
    });
  }
};

/**
 * @desc    Generate & stream downloadable Doctor Summary PDF strictly for authenticated owner
 * @route   POST /api/doctor-reports/export-pdf
 * @access  Private
 */
const exportDoctorReportPdf = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      problems = [],
      includeHistoricalInsights = true
    } = req.body;

    const filter = buildDoctorReportScopeQuery(req.user._id, req.body);

    const records = await HealthHistoryRecord.find(filter)
      .sort({ recordedAt: -1 })
      .limit(60)
      .populate('doctorId', 'name specialization clinicOrHospital phone')
      .lean();

    if (records.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'No matching user-owned records found for PDF export.'
      });
    }

    const enrichedRecords = await Promise.all(
      records.map(async (rec) => {
        const originalRecord = await healthHistoryService.resolveOriginalReferencedRecord(
          req.user._id,
          rec.refModel,
          rec.refId
        );
        return {
          ...rec,
          doctor: rec.doctorId || null,
          originalRecord
        };
      })
    );

    const historicalInsights = includeHistoricalInsights
      ? await HistoricalAnalysis.find({ userId: req.user._id })
          .sort({ createdAt: -1 })
          .limit(5)
          .lean()
      : [];

    const dateRangeLabel =
      startDate || endDate
        ? `${startDate || 'Beginning'} to ${endDate || 'Present'}`
        : 'All Recorded Dates';
    const selectedProblemsLabel =
      Array.isArray(problems) && problems.length > 0
        ? problems.join(', ')
        : 'All Conditions & Records';

    return streamDoctorSummaryPdf(res, {
      patientName: req.user.fullName || 'Patient',
      exportedAt: new Date(),
      dateRangeLabel,
      selectedProblemsLabel,
      records: enrichedRecords,
      historicalInsights
    });
  } catch (error) {
    console.error('Doctor PDF export error:', error);
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to generate doctor summary PDF.'
    });
  }
};

module.exports = {
  previewDoctorReportScope,
  exportDoctorReportPdf
};
