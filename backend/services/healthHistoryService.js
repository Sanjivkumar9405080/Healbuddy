const mongoose = require('mongoose');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const DoctorProfile = require('../models/DoctorProfile');
const HealthRecord = require('../models/HealthRecord');
const SymptomAnalysis = require('../models/SymptomAnalysis');
const MedicalReport = require('../models/MedicalReport');
const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const ReminderLog = require('../models/ReminderLog');
const RecoveryCheckIn = require('../models/RecoveryCheckIn');

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Build concise, factual HealthHistoryRecord descriptor for a HealthRecord (vitals).
 */
const buildHealthRecordDescriptor = (record, { isBackfilled = false } = {}) => {
  const parts = [];
  if (record.systolicBP != null && record.diastolicBP != null) {
    parts.push(`BP ${record.systolicBP}/${record.diastolicBP} mmHg`);
  }
  if (record.heartRate != null) parts.push(`HR ${record.heartRate} bpm`);
  if (record.bloodSugar != null) parts.push(`Blood Sugar ${record.bloodSugar} mg/dL`);
  if (record.weight != null) parts.push(`Weight ${record.weight} kg`);
  if (record.height != null) parts.push(`Height ${record.height} cm`);
  if (record.bmi != null) parts.push(`BMI ${record.bmi}`);
  if (record.bodyTemperature != null) parts.push(`Temp ${record.bodyTemperature}°C`);

  const summaryParts = parts.length > 0 ? parts.join(' • ') : 'Clinical note logged';
  const summary = record.notes
    ? `${summaryParts}${parts.length > 0 ? ' — ' : ''}${record.notes}`.slice(0, 1500)
    : summaryParts;

  const tags = [];
  if (record.systolicBP != null || record.diastolicBP != null) tags.push('blood-pressure');
  if (record.heartRate != null) tags.push('heart-rate');
  if (record.bloodSugar != null) tags.push('blood-sugar');
  if (record.weight != null || record.bmi != null) tags.push('bmi-weight');
  if (record.bodyTemperature != null) tags.push('temperature');

  return {
    userId: record.userId,
    recordType: 'HEALTH_RECORD',
    sourceModule: 'my_health',
    recordedAt: record.recordedAt || record.createdAt || new Date(),
    problemOrCondition: parts.length > 0 ? 'Vitals & Biometrics' : 'Clinical Note',
    title: parts.length > 0 ? `Vitals Check (${parts.slice(0, 2).join(', ')})` : 'Biometric Note',
    summary,
    refModel: 'HealthRecord',
    refId: record._id,
    verificationStatus: 'USER_ENTERED',
    tags,
    provenance: {
      sourceType: isBackfilled ? 'SYSTEM_BACKFILL' : 'USER_INPUT',
      originalCreatedAt: record.createdAt || record.recordedAt || new Date(),
      syncedAt: new Date(),
      isBackfilled,
      originalDocumentPreserved: false,
      sourceDeleted: false,
      note: isBackfilled ? 'Backfilled from My Health records' : 'Logged via My Health'
    }
  };
};

/**
 * Build HealthHistoryRecord descriptor for a SymptomAnalysis entry.
 */
const buildSymptomAnalysisDescriptor = (analysis, { isBackfilled = false } = {}) => {
  const symptomsList = Array.isArray(analysis.symptoms) ? analysis.symptoms : [];
  const primaryProblem =
    symptomsList.slice(0, 3).join(', ') ||
    analysis.existingConditions ||
    'Symptom Assessment';

  const summary =
    analysis.analysisResult?.symptomSummary ||
    `Reported symptoms: ${symptomsList.join(', ')} (Severity: ${analysis.severity || 'Moderate'}, Duration: ${analysis.duration || 'Not specified'})`;

  const tags = symptomsList.slice(0, 6).map((s) => s.toLowerCase());
  if (analysis.isEmergency) tags.push('emergency-flagged');
  if (analysis.preferredLanguage) tags.push(analysis.preferredLanguage.toLowerCase());

  return {
    userId: analysis.userId,
    recordType: 'SYMPTOM_ANALYSIS',
    sourceModule: 'symptom_analyzer',
    recordedAt: analysis.createdAt || new Date(),
    problemOrCondition: primaryProblem.slice(0, 160),
    title: `Symptom Check: ${primaryProblem.slice(0, 140)}`,
    summary: String(summary).slice(0, 1500),
    refModel: 'SymptomAnalysis',
    refId: analysis._id,
    verificationStatus: 'AI_GENERATED_UNVERIFIED',
    tags,
    provenance: {
      sourceType: isBackfilled ? 'SYSTEM_BACKFILL' : 'AI_EXTRACTION',
      originalCreatedAt: analysis.createdAt || new Date(),
      syncedAt: new Date(),
      isBackfilled,
      originalDocumentPreserved: false,
      sourceDeleted: false,
      note: isBackfilled
        ? 'Backfilled from Symptom Analyzer'
        : `AI-assisted symptom triage (${analysis.preferredLanguage || 'English'})`
    }
  };
};

/**
 * Build HealthHistoryRecord descriptor for a MedicalReport entry.
 */
const buildMedicalReportDescriptor = (report, { isBackfilled = false } = {}) => {
  const params = Array.isArray(report.extractedParameters) ? report.extractedParameters : [];
  const abnormal = params.filter((p) => p.status === 'Above range' || p.status === 'Below range');
  const allVerified = params.length > 0 && params.every((p) => p.userVerified === true);
  const requiresVerification =
    report.extractionMetadata?.requiresUserVerification !== false || !allVerified;

  const verificationStatus =
    params.length === 0
      ? 'AI_GENERATED_UNVERIFIED'
      : requiresVerification
        ? 'PENDING_USER_VERIFICATION'
        : 'USER_VERIFIED';

  const summaryBits = [];
  if (report.aiAnalysis?.reportSummary) {
    summaryBits.push(report.aiAnalysis.reportSummary);
  }
  summaryBits.push(
    `Extracted ${params.length} biomarker(s)${abnormal.length > 0 ? `, ${abnormal.length} out of printed range` : ''}.`
  );

  const method = report.extractionMetadata?.method || 'ocr';
  const tags = [String(report.reportType || 'Other').toLowerCase()];
  if (abnormal.length > 0) tags.push('out-of-range');
  if (verificationStatus === 'USER_VERIFIED') tags.push('user-verified');

  return {
    userId: report.userId,
    recordType: 'MEDICAL_REPORT',
    sourceModule: 'medical_reports',
    recordedAt: report.uploadedAt || report.createdAt || new Date(),
    problemOrCondition: (report.reportType || 'Other').slice(0, 160),
    title: `Lab Report: ${(report.reportName || 'Medical Report').slice(0, 160)}`,
    summary: summaryBits.join(' ').slice(0, 1500),
    refModel: 'MedicalReport',
    refId: report._id,
    verificationStatus,
    tags,
    provenance: {
      sourceType: method.includes('ocr') || method.includes('vision') ? 'OCR_EXTRACTION' : 'USER_INPUT',
      originalCreatedAt: report.uploadedAt || report.createdAt || new Date(),
      syncedAt: new Date(),
      isBackfilled,
      originalDocumentPreserved: Boolean(report.originalDocumentPreserved),
      sourceDeleted: false,
      note: isBackfilled
        ? `Backfilled from Medical Reports (${method})`
        : `Uploaded diagnostic report (${method})`
    }
  };
};

/**
 * Idempotently upsert a single HealthHistoryRecord referenced by { userId, refModel, refId }.
 */
const upsertReferencedHistoryRecord = async (descriptor) => {
  const { provenance, ...topFields } = descriptor;
  return HealthHistoryRecord.findOneAndUpdate(
    {
      userId: descriptor.userId,
      refModel: descriptor.refModel,
      refId: descriptor.refId
    },
    {
      $set: {
        ...topFields,
        'provenance.syncedAt': new Date(),
        'provenance.originalDocumentPreserved': provenance.originalDocumentPreserved,
        'provenance.sourceDeleted': provenance.sourceDeleted,
        'provenance.note': provenance.note
      },
      $setOnInsert: {
        'provenance.sourceType': provenance.sourceType,
        'provenance.originalCreatedAt': provenance.originalCreatedAt,
        'provenance.isBackfilled': provenance.isBackfilled
      }
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true
    }
  );
};

const syncHealthRecordToHistory = async (record, opts = {}) => {
  if (!record?._id || !record?.userId) return null;
  return upsertReferencedHistoryRecord(buildHealthRecordDescriptor(record, opts));
};

const syncSymptomAnalysisToHistory = async (analysis, opts = {}) => {
  if (!analysis?._id || !analysis?.userId) return null;
  return upsertReferencedHistoryRecord(buildSymptomAnalysisDescriptor(analysis, opts));
};

const syncMedicalReportToHistory = async (report, opts = {}) => {
  if (!report?._id || !report?.userId) return null;
  return upsertReferencedHistoryRecord(buildMedicalReportDescriptor(report, opts));
};

/**
 * Mark provenance.sourceDeleted = true if a user deletes a working item in a source module,
 * keeping the permanent Health History summary entry intact.
 */
const markHistorySourceDeleted = async ({ userId, refModel, refId, note }) => {
  if (!userId || !refModel || !refId) return null;
  return HealthHistoryRecord.findOneAndUpdate(
    { userId, refModel, refId },
    {
      $set: {
        'provenance.sourceDeleted': true,
        'provenance.syncedAt': new Date(),
        ...(note ? { 'provenance.note': note } : {})
      }
    },
    { returnDocument: 'after' }
  );
};

/**
 * Idempotent bulk backfill of existing HealthRecord, SymptomAnalysis, and MedicalReport rows for a user.
 */
const backfillUserHealthHistory = async (userId) => {
  const [healthRecords, symptomAnalyses, medicalReports] = await Promise.all([
    HealthRecord.find({ userId }).lean(),
    SymptomAnalysis.find({ userId }).lean(),
    MedicalReport.find({ userId }).lean()
  ]);

  const descriptors = [
    ...healthRecords.map((r) => buildHealthRecordDescriptor(r, { isBackfilled: true })),
    ...symptomAnalyses.map((s) => buildSymptomAnalysisDescriptor(s, { isBackfilled: true })),
    ...medicalReports.map((m) => buildMedicalReportDescriptor(m, { isBackfilled: true }))
  ];

  if (descriptors.length === 0) {
    return {
      scanned: { healthRecords: 0, symptomAnalyses: 0, medicalReports: 0 },
      upsertedCount: 0,
      matchedCount: 0
    };
  }

  const ops = descriptors.map((doc) => ({
    updateOne: {
      filter: {
        userId: doc.userId,
        refModel: doc.refModel,
        refId: doc.refId
      },
      update: {
        $set: {
          recordType: doc.recordType,
          sourceModule: doc.sourceModule,
          recordedAt: doc.recordedAt,
          problemOrCondition: doc.problemOrCondition,
          title: doc.title,
          summary: doc.summary,
          verificationStatus: doc.verificationStatus,
          tags: doc.tags,
          'provenance.syncedAt': new Date(),
          'provenance.originalDocumentPreserved': doc.provenance.originalDocumentPreserved,
          'provenance.sourceDeleted': false
        },
        $setOnInsert: {
          userId: doc.userId,
          refModel: doc.refModel,
          refId: doc.refId,
          'provenance.sourceType': 'SYSTEM_BACKFILL',
          'provenance.originalCreatedAt': doc.provenance.originalCreatedAt,
          'provenance.isBackfilled': true,
          'provenance.note': doc.provenance.note
        }
      },
      upsert: true
    }
  }));

  const bulkResult = await HealthHistoryRecord.bulkWrite(ops, { ordered: false });

  return {
    scanned: {
      healthRecords: healthRecords.length,
      symptomAnalyses: symptomAnalyses.length,
      medicalReports: medicalReports.length
    },
    upsertedCount: bulkResult.upsertedCount || 0,
    matchedCount: bulkResult.matchedCount || 0
  };
};

/**
 * Hydrate referenced original document safely scoped strictly to userId.
 */
const resolveOriginalReferencedRecord = async (userId, refModel, refId) => {
  if (!refModel || !refId) return null;

  if (refModel === 'HealthRecord') {
    return HealthRecord.findOne({ _id: refId, userId }).lean();
  }
  if (refModel === 'SymptomAnalysis') {
    return SymptomAnalysis.findOne({ _id: refId, userId }).lean();
  }
  if (refModel === 'MedicalReport') {
    const report = await MedicalReport.findOne({ _id: refId, userId }).lean();
    if (!report) return null;
    // Strip internal server storage relative path before sending to client
    const { filePath, ...safeReport } = report;
    return {
      ...safeReport,
      hasOriginalFile: Boolean(report.originalDocumentPreserved || filePath)
    };
  }
  if (refModel === 'DoctorProfile') {
    return DoctorProfile.findOne({ _id: refId, userId }).lean();
  }
  if (refModel === 'CareSchedule') {
    const schedule = await CareSchedule.findOne({ _id: refId, userId }).lean();
    if (!schedule) return null;
    const [activities, reminderLogs, checkIns] = await Promise.all([
      ScheduleActivity.find({ scheduleId: schedule._id, userId }).lean(),
      ReminderLog.find({ scheduleId: schedule._id, userId }).sort({ createdAt: -1 }).limit(30).lean(),
      RecoveryCheckIn.find({ scheduleId: schedule._id, userId }).sort({ recordedAt: -1 }).limit(20).lean()
    ]);
    return {
      ...schedule,
      prescription: schedule.prescription
        ? { ...schedule.prescription, filePath: undefined }
        : undefined,
      activities,
      reminderLogs,
      checkIns
    };
  }
  if (refModel === 'RecoveryCheckIn') {
    return RecoveryCheckIn.findOne({ _id: refId, userId }).lean();
  }
  return null;
};

/**
 * Query searchable, filterable, paginated Health History scoped strictly to userId.
 */
const queryHealthHistory = async (userId, queryParams = {}) => {
  const {
    q = '',
    startDate,
    endDate,
    problem,
    doctorId,
    recordType,
    sourceModule,
    verificationStatus,
    page = 1,
    limit = 15
  } = queryParams;

  const filter = { userId };

  if (recordType && recordType !== 'ALL') {
    filter.recordType = recordType;
  }
  if (sourceModule && sourceModule !== 'ALL') {
    filter.sourceModule = sourceModule;
  }
  if (verificationStatus && verificationStatus !== 'ALL') {
    filter.verificationStatus = verificationStatus;
  }
  if (doctorId && doctorId !== 'ALL') {
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      const err = new Error('Invalid doctorId filter format.');
      err.status = 400;
      throw err;
    }
    filter.doctorId = doctorId;
  }
  if (problem && problem !== 'ALL' && problem.trim()) {
    filter.problemOrCondition = new RegExp(escapeRegex(problem.trim()), 'i');
  }

  if (startDate || endDate) {
    filter.recordedAt = {};
    if (startDate) {
      const start = new Date(startDate);
      if (Number.isNaN(start.getTime())) {
        const err = new Error('Invalid startDate format.');
        err.status = 400;
        throw err;
      }
      filter.recordedAt.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) {
        const err = new Error('Invalid endDate format.');
        err.status = 400;
        throw err;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
        end.setHours(23, 59, 59, 999);
      }
      filter.recordedAt.$lte = end;
    }
  }

  if (q && typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim().slice(0, 120)), 'i');
    filter.$or = [
      { title: regex },
      { summary: regex },
      { problemOrCondition: regex },
      { tags: regex }
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [records, total, distinctProblems, doctors] = await Promise.all([
    HealthHistoryRecord.find(filter)
      .sort({ recordedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('doctorId', 'name specialization clinicOrHospital phone')
      .lean(),
    HealthHistoryRecord.countDocuments(filter),
    HealthHistoryRecord.distinct('problemOrCondition', {
      userId,
      problemOrCondition: { $ne: '' }
    }),
    DoctorProfile.find({ userId })
      .sort({ name: 1 })
      .select('_id name specialization clinicOrHospital')
      .lean()
  ]);

  return {
    records,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum))
    },
    filterOptions: {
      problems: distinctProblems.filter(Boolean).sort((a, b) => a.localeCompare(b)),
      doctors,
      recordTypes: HealthHistoryRecord.RECORD_TYPES,
      sourceModules: HealthHistoryRecord.SOURCE_MODULES,
      verificationStatuses: HealthHistoryRecord.VERIFICATION_STATUSES
    }
  };
};

module.exports = {
  buildHealthRecordDescriptor,
  buildSymptomAnalysisDescriptor,
  buildMedicalReportDescriptor,
  syncHealthRecordToHistory,
  syncSymptomAnalysisToHistory,
  syncMedicalReportToHistory,
  markHistorySourceDeleted,
  backfillUserHealthHistory,
  resolveOriginalReferencedRecord,
  queryHealthHistory
};
