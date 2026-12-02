const mongoose = require('mongoose');
const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const ReminderJob = require('../models/ReminderJob');
const ReminderLog = require('../models/ReminderLog');
const RecoveryCheckIn = require('../models/RecoveryCheckIn');
const DoctorProfile = require('../models/DoctorProfile');
const ocrService = require('../services/ocrService');
const { extractPrescriptionDetails } = require('../services/prescriptionExtractionService');
const {
  moveFileToPrivateStorage,
  streamPrivateFile
} = require('../services/privateStorageService');
const { generateScheduleJobs } = require('../services/reminderSchedulerService');
const {
  TERMINAL_STATUSES,
  activateSchedule,
  pauseSchedule,
  resumeSchedule,
  completeOrStopSchedule
} = require('../services/scheduleLifecycleService');
const { submitRecoveryCheckIn } = require('../services/recoveryCheckInService');

const VALID_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const isValidTimeZone = (tz) => {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
};

const parseActivityInputs = (activities = [], defaultStart, defaultEnd, forceSource = null) => {
  if (!Array.isArray(activities)) return [];
  const allowedTypes = new Set(ScheduleActivity.ACTIVITY_TYPES);

  return activities
    .filter((a) => a && typeof a === 'object')
    .map((act) => {
      const activityType = allowedTypes.has(act.activityType) ? act.activityType : 'OTHER';
      const reminderTimes = Array.isArray(act.reminderTimes)
        ? act.reminderTimes.map((t) => String(t || '').trim()).filter((t) => VALID_TIME_RE.test(t))
        : [];
      const actStart = act.startDate ? new Date(act.startDate) : defaultStart;
      const actEnd = act.endDate ? new Date(act.endDate) : defaultEnd;

      return {
        activityType,
        medicineName: String(act.medicineName || '').trim().slice(0, 150),
        strength: String(act.strength || '').trim().slice(0, 80),
        dosage: String(act.dosage || '').trim().slice(0, 120),
        frequency: String(act.frequency || '').trim().slice(0, 120),
        title: String(act.title || act.medicineName || activityType).trim().slice(0, 180),
        instructions: String(act.instructions || '').trim().slice(0, 1000),
        reminderTimes,
        startDate: Number.isNaN(actStart.getTime()) ? defaultStart : actStart,
        endDate: Number.isNaN(actEnd.getTime()) ? defaultEnd : actEnd,
        entrySource:
          forceSource ||
          (act.entrySource === 'PRESCRIPTION_EXTRACTED' ? 'PRESCRIPTION_EXTRACTED' : 'MANUAL'),
        userConfirmed: act.userConfirmed === true,
        userConfirmedAt: act.userConfirmed === true ? new Date() : null,
        isActive: act.isActive !== false
      };
    });
};

const resolveOrCreateDoctor = async (userId, { doctorId, doctorDetails }) => {
  if (doctorId) {
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      const err = new Error('Invalid doctorId format.');
      err.status = 400;
      throw err;
    }
    const doc = await DoctorProfile.findOne({ _id: doctorId, userId });
    if (!doc) {
      const err = new Error('Doctor profile not found.');
      err.status = 404;
      throw err;
    }
    return {
      doctorId: doc._id,
      doctorDetails: {
        name: doc.name,
        specialization: doc.specialization || '',
        clinicOrHospital: doc.clinicOrHospital || '',
        contact: doc.phone || doc.email || ''
      }
    };
  }

  if (doctorDetails && typeof doctorDetails.name === 'string' && doctorDetails.name.trim()) {
    const cleanName = doctorDetails.name.trim().slice(0, 120);
    const cleanSpec = String(doctorDetails.specialization || '').trim().slice(0, 120);
    const cleanClinic = String(doctorDetails.clinicOrHospital || '').trim().slice(0, 160);
    const cleanContact = String(doctorDetails.contact || '').trim().slice(0, 120);

    let existing = await DoctorProfile.findOne({
      userId,
      name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
    });

    if (!existing) {
      existing = await DoctorProfile.create({
        userId,
        name: cleanName,
        specialization: cleanSpec,
        clinicOrHospital: cleanClinic,
        phone: cleanContact
      });
    }

    return {
      doctorId: existing._id,
      doctorDetails: {
        name: cleanName,
        specialization: cleanSpec || existing.specialization || '',
        clinicOrHospital: cleanClinic || existing.clinicOrHospital || '',
        contact: cleanContact || existing.phone || ''
      }
    };
  }

  return {
    doctorId: null,
    doctorDetails: { name: '', specialization: '', clinicOrHospital: '', contact: '' }
  };
};

/**
 * @desc    Upload prescription PDF/JPG/PNG, extract unconfirmed items, create DRAFT schedule
 * @route   POST /api/schedules/prescription/extract
 * @access  Private
 */
const extractPrescriptionToDraft = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      status: 'error',
      message: 'Please upload a prescription file (PDF, JPG, or PNG).'
    });
  }

  const tempPath = req.file.path;

  try {
    const {
      healthProblem = '',
      startDate,
      endDate,
      timezone = req.user.timezone || 'UTC',
      consultationDate,
      followUpDate
    } = req.body;

    if (!isValidTimeZone(timezone)) {
      ocrService.deleteLocalFile(tempPath);
      return res.status(400).json({
        status: 'error',
        message: 'Invalid timezone provided.'
      });
    }

    const ocrMeta = await ocrService.extractReportWithMetadata(tempPath, req.file.mimetype);
    const rawText = String(ocrMeta.extractedText || '').trim();
    if (rawText.length < 10) {
      ocrService.deleteLocalFile(tempPath);
      return res.status(422).json({
        status: 'error',
        message: 'Unable to read text from the uploaded prescription. Please upload a clearer scan or enter instructions manually.'
      });
    }

    const extracted = await extractPrescriptionDetails(rawText);
    const privatePath = moveFileToPrivateStorage(
      tempPath,
      req.user._id,
      req.file.filename,
      'prescriptions'
    );

    const parsedStart = startDate ? new Date(startDate) : new Date();
    const parsedEnd = endDate
      ? new Date(endDate)
      : new Date(parsedStart.getTime() + 6 * 24 * 60 * 60 * 1000);

    const doctorResolved = await resolveOrCreateDoctor(req.user._id, {
      doctorDetails: extracted.doctorName
        ? {
            name: extracted.doctorName,
            specialization: extracted.doctorSpecialization,
            clinicOrHospital: extracted.clinicOrHospital
          }
        : null
    });

    const schedule = await CareSchedule.create({
      userId: req.user._id,
      healthProblem:
        String(healthProblem || extracted.healthProblem || 'Prescription Review Required')
          .trim()
          .slice(0, 200),
      doctorId: doctorResolved.doctorId,
      doctorDetails: doctorResolved.doctorDetails,
      consultationDate: consultationDate ? new Date(consultationDate) : new Date(),
      prescription: {
        source: 'OCR_UPLOADED',
        originalFileName: req.file.originalname,
        fileMimeType: req.file.mimetype,
        fileSize: req.file.size,
        filePath: privatePath,
        originalDocumentPreserved: true,
        rawExtractedText: rawText.slice(0, 15000),
        ocrConfidence: ocrMeta.ocrConfidence,
        instructions: extracted.instructions || '',
        userConfirmed: false,
        userConfirmedAt: null
      },
      startDate: Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart,
      endDate: Number.isNaN(parsedEnd.getTime())
        ? new Date(Date.now() + 6 * 24 * 60 * 60 * 1000)
        : parsedEnd,
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      timezone: timezone.trim(),
      status: 'DRAFT', // Strictly DRAFT until explicit user verification & confirmation
      auditLog: [
        {
          action: 'PRESCRIPTION_EXTRACTED_DRAFT',
          fromStatus: '',
          toStatus: 'DRAFT',
          reason: `Extracted via ${extracted.extractionSource}; awaiting explicit user confirmation`,
          timestamp: new Date()
        }
      ]
    });

    const activityDocs = parseActivityInputs(
      extracted.activities || [],
      schedule.startDate,
      schedule.endDate,
      'PRESCRIPTION_EXTRACTED'
    ).map((act) => ({
      ...act,
      userId: req.user._id,
      scheduleId: schedule._id,
      userConfirmed: false,
      userConfirmedAt: null
    }));

    const createdActivities = activityDocs.length > 0 ? await ScheduleActivity.insertMany(activityDocs) : [];

    return res.status(201).json({
      status: 'success',
      message:
        'Prescription extracted into a DRAFT schedule. Review and explicitly confirm every item before activating reminders.',
      data: {
        schedule,
        activities: createdActivities,
        extractionSource: extracted.extractionSource
      }
    });
  } catch (error) {
    ocrService.deleteLocalFile(tempPath);
    console.error('Prescription upload/extraction error:', error);
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to process uploaded prescription.'
    });
  }
};

/**
 * @desc    Create a Care Schedule (DRAFT, or ACTIVE only if all activities are explicitly confirmed)
 * @route   POST /api/schedules
 * @access  Private
 */
const createSchedule = async (req, res) => {
  try {
    const {
      healthProblem,
      doctorId,
      doctorDetails,
      consultationDate,
      prescribedInstructions = '',
      startDate,
      endDate,
      followUpDate,
      timezone = req.user.timezone || 'UTC',
      activities = [],
      recoveryCheckInConfig = {},
      activateImmediately = false,
      prescriptionUserConfirmed = false
    } = req.body;

    if (!healthProblem || typeof healthProblem !== 'string' || !healthProblem.trim()) {
      return res.status(400).json({ status: 'error', message: 'Health problem or condition is required.' });
    }
    if (!startDate || !endDate) {
      return res.status(400).json({ status: 'error', message: 'Treatment startDate and endDate are required.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      return res.status(400).json({ status: 'error', message: 'endDate must be valid and on or after startDate.' });
    }
    if (!isValidTimeZone(timezone)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule timezone.' });
    }

    const resolvedDoctor = await resolveOrCreateDoctor(req.user._id, { doctorId, doctorDetails });
    const parsedActivities = parseActivityInputs(activities, start, end, 'MANUAL');

    if (activateImmediately) {
      if (!prescriptionUserConfirmed) {
        return res.status(400).json({
          status: 'error',
          code: 'PRESCRIPTION_CONFIRMATION_REQUIRED',
          message: 'Explicit user confirmation is required before activating a schedule.'
        });
      }
      if (parsedActivities.length === 0 || parsedActivities.some((a) => !a.userConfirmed)) {
        return res.status(400).json({
          status: 'error',
          code: 'PRESCRIPTION_CONFIRMATION_REQUIRED',
          message: 'Every doctor-prescribed activity must be explicitly confirmed before activating reminders.'
        });
      }
    }

    const now = new Date();
    const initialStatus = activateImmediately ? 'ACTIVE' : 'DRAFT';

    const schedule = await CareSchedule.create({
      userId: req.user._id,
      healthProblem: healthProblem.trim().slice(0, 200),
      doctorId: resolvedDoctor.doctorId,
      doctorDetails: resolvedDoctor.doctorDetails,
      consultationDate: consultationDate ? new Date(consultationDate) : now,
      prescription: {
        source: 'MANUAL',
        instructions: String(prescribedInstructions || '').trim().slice(0, 2000),
        userConfirmed: Boolean(activateImmediately && prescriptionUserConfirmed),
        userConfirmedAt: activateImmediately && prescriptionUserConfirmed ? now : null
      },
      startDate: start,
      endDate: end,
      actualStartedAt: initialStatus === 'ACTIVE' ? now : null,
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      timezone: timezone.trim(),
      status: initialStatus,
      recoveryCheckInConfig: {
        enabled: recoveryCheckInConfig?.enabled !== false,
        preferredTime: VALID_TIME_RE.test(recoveryCheckInConfig?.preferredTime || '')
          ? recoveryCheckInConfig.preferredTime
          : '09:00'
      },
      auditLog: [
        {
          action: initialStatus === 'ACTIVE' ? 'CREATE_AND_ACTIVATE' : 'CREATE_DRAFT',
          fromStatus: '',
          toStatus: initialStatus,
          reason: initialStatus === 'ACTIVE' ? 'User-confirmed schedule activated' : 'Saved as draft',
          timestamp: now
        }
      ]
    });

    const createdActivities =
      parsedActivities.length > 0
        ? await ScheduleActivity.insertMany(
            parsedActivities.map((act) => ({
              ...act,
              userId: req.user._id,
              scheduleId: schedule._id
            }))
          )
        : [];

    let generatedJobs = 0;
    if (initialStatus === 'ACTIVE') {
      const gen = await generateScheduleJobs(
        schedule.toObject(),
        createdActivities.map((a) => a.toObject()),
        { now }
      );
      generatedJobs = gen.generatedCount;
    }

    return res.status(201).json({
      status: 'success',
      data: {
        schedule,
        activities: createdActivities,
        generatedJobs
      }
    });
  } catch (error) {
    console.error('Error creating care schedule:', error);
    return res.status(error.status || 500).json({
      status: 'error',
      code: error.code,
      message: error.message || 'Failed to create care schedule.'
    });
  }
};

/**
 * @desc    List care schedules (separated into active vs archived views) + dashboard summary metrics
 * @route   GET /api/schedules
 * @access  Private
 */
const getSchedules = async (req, res) => {
  try {
    const { view = 'active', status } = req.query;
    const filter = { userId: req.user._id };

    if (status && CareSchedule.SCHEDULE_STATUSES.includes(status)) {
      filter.status = status;
    } else if (view === 'active') {
      filter.status = { $in: ['DRAFT', 'ACTIVE', 'PAUSED'] };
    } else if (view === 'archived') {
      filter.status = { $in: TERMINAL_STATUSES };
    }

    const schedules = await CareSchedule.find(filter)
      .sort({ updatedAt: -1 })
      .populate('doctorId', 'name specialization clinicOrHospital phone')
      .lean();

    const scheduleIds = schedules.map((s) => s._id);

    const [activities, upcomingJobs, checkIns, activeCount, nextJob, awaitingCompletionCount, latestCheckInPending] =
      await Promise.all([
        ScheduleActivity.find({ userId: req.user._id, scheduleId: { $in: scheduleIds } })
          .sort({ createdAt: 1 })
          .lean(),
        ReminderJob.find({
          userId: req.user._id,
          scheduleId: { $in: scheduleIds },
          status: 'PENDING',
          scheduledFor: { $gte: new Date(Date.now() - 60000) }
        })
          .sort({ scheduledFor: 1 })
          .limit(100)
          .lean(),
        RecoveryCheckIn.find({ userId: req.user._id, scheduleId: { $in: scheduleIds } })
          .sort({ recordedAt: -1 })
          .lean(),
        CareSchedule.countDocuments({ userId: req.user._id, status: 'ACTIVE' }),
        ReminderJob.findOne({
          userId: req.user._id,
          status: 'PENDING',
          scheduledFor: { $gte: new Date() }
        })
          .sort({ scheduledFor: 1 })
          .populate('scheduleId', 'healthProblem status')
          .lean(),
        CareSchedule.countDocuments({
          userId: req.user._id,
          status: 'ACTIVE',
          'completionState.awaitingUserCompletionConfirmation': true
        }),
        CareSchedule.find({
          userId: req.user._id,
          status: 'ACTIVE',
          'recoveryCheckInConfig.enabled': true
        })
          .select('_id healthProblem recoveryCheckInConfig completionState')
          .lean()
      ]);

    const groupedActivities = {};
    for (const a of activities) {
      const k = String(a.scheduleId);
      groupedActivities[k] = groupedActivities[k] || [];
      groupedActivities[k].push(a);
    }

    const groupedJobs = {};
    for (const j of upcomingJobs) {
      const k = String(j.scheduleId);
      groupedJobs[k] = groupedJobs[k] || [];
      groupedJobs[k].push(j);
    }

    const latestCheckInBySched = {};
    for (const ci of checkIns) {
      const k = String(ci.scheduleId);
      if (!latestCheckInBySched[k]) latestCheckInBySched[k] = ci;
    }

    const enriched = schedules.map((s) => {
      const safeSchedule = {
        ...s,
        prescription: s.prescription
          ? { ...s.prescription, filePath: undefined }
          : undefined
      };
      const k = String(s._id);
      return {
        ...safeSchedule,
        activities: groupedActivities[k] || [],
        upcomingReminders: (groupedJobs[k] || []).slice(0, 6),
        latestCheckIn: latestCheckInBySched[k] || null
      };
    });

    // Determine pending recovery check-ins (active schedules with no check-in in last 20 hours or flagged course end)
    const twentyHoursAgo = Date.now() - 20 * 60 * 60 * 1000;
    const pendingCheckInSchedules = latestCheckInPending.filter((sched) => {
      const last = latestCheckInBySched[String(sched._id)];
      return !last || new Date(last.recordedAt).getTime() < twentyHoursAgo;
    });

    return res.status(200).json({
      status: 'success',
      data: enriched,
      overview: {
        activeSchedulesCount: activeCount,
        nextUpcomingReminder: nextJob || null,
        pendingRecoveryCheckInsCount: pendingCheckInSchedules.length,
        awaitingCompletionCount
      }
    });
  } catch (error) {
    console.error('Error listing care schedules:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve care schedules.' });
  }
};

/**
 * @desc    Get full schedule details including activities, reminder logs, and recovery check-ins
 * @route   GET /api/schedules/:id
 * @access  Private
 */
const getScheduleById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }

    const schedule = await CareSchedule.findOne({ _id: id, userId: req.user._id })
      .populate('doctorId', 'name specialization clinicOrHospital phone email')
      .lean();

    if (!schedule) {
      return res.status(404).json({ status: 'error', message: 'Care schedule not found.' });
    }

    const [activities, upcomingReminders, reminderLogs, checkIns] = await Promise.all([
      ScheduleActivity.find({ scheduleId: schedule._id, userId: req.user._id }).sort({ createdAt: 1 }).lean(),
      ReminderJob.find({ scheduleId: schedule._id, userId: req.user._id, status: 'PENDING' })
        .sort({ scheduledFor: 1 })
        .limit(20)
        .lean(),
      ReminderLog.find({ scheduleId: schedule._id, userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      RecoveryCheckIn.find({ scheduleId: schedule._id, userId: req.user._id })
        .sort({ recordedAt: -1 })
        .limit(30)
        .lean()
    ]);

    const safeSchedule = {
      ...schedule,
      prescription: schedule.prescription ? { ...schedule.prescription, filePath: undefined } : undefined
    };

    return res.status(200).json({
      status: 'success',
      data: {
        schedule: safeSchedule,
        activities,
        upcomingReminders,
        reminderLogs,
        checkIns
      }
    });
  } catch (error) {
    console.error('Error fetching schedule detail:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve schedule details.' });
  }
};

/**
 * @desc    Update schedule fields and replace/review activities (preserving explicit verification rules)
 * @route   PUT /api/schedules/:id
 * @access  Private
 */
const updateSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }

    const schedule = await CareSchedule.findOne({ _id: id, userId: req.user._id });
    if (!schedule) {
      return res.status(404).json({ status: 'error', message: 'Care schedule not found.' });
    }
    if (TERMINAL_STATUSES.includes(schedule.status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Completed, cancelled, or stopped schedules are archived and cannot be edited.'
      });
    }

    const {
      healthProblem,
      doctorId,
      doctorDetails,
      prescribedInstructions,
      startDate,
      endDate,
      followUpDate,
      timezone,
      activities,
      recoveryCheckInConfig
    } = req.body;

    if (typeof healthProblem === 'string' && healthProblem.trim()) {
      schedule.healthProblem = healthProblem.trim().slice(0, 200);
    }
    if (doctorId !== undefined || doctorDetails !== undefined) {
      const resolved = await resolveOrCreateDoctor(req.user._id, { doctorId, doctorDetails });
      schedule.doctorId = resolved.doctorId;
      schedule.doctorDetails = resolved.doctorDetails;
    }
    if (typeof prescribedInstructions === 'string') {
      schedule.prescription.instructions = prescribedInstructions.trim().slice(0, 2000);
    }
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) schedule.startDate = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) schedule.endDate = e;
    }
    if (schedule.endDate < schedule.startDate) {
      return res.status(400).json({ status: 'error', message: 'endDate must be on or after startDate.' });
    }
    if (followUpDate !== undefined) {
      schedule.followUpDate = followUpDate ? new Date(followUpDate) : null;
    }
    if (timezone) {
      if (!isValidTimeZone(timezone)) {
        return res.status(400).json({ status: 'error', message: 'Invalid timezone.' });
      }
      schedule.timezone = timezone.trim();
    }
    if (recoveryCheckInConfig) {
      schedule.recoveryCheckInConfig = {
        ...schedule.recoveryCheckInConfig,
        enabled: recoveryCheckInConfig.enabled !== false,
        preferredTime: VALID_TIME_RE.test(recoveryCheckInConfig.preferredTime || '')
          ? recoveryCheckInConfig.preferredTime
          : schedule.recoveryCheckInConfig?.preferredTime || '09:00'
      };
    }

    let updatedActivities;
    if (Array.isArray(activities)) {
      const parsed = parseActivityInputs(activities, schedule.startDate, schedule.endDate);
      await ScheduleActivity.deleteMany({ scheduleId: schedule._id, userId: req.user._id });
      updatedActivities =
        parsed.length > 0
          ? await ScheduleActivity.insertMany(
              parsed.map((act) => ({
                ...act,
                userId: req.user._id,
                scheduleId: schedule._id
              }))
            )
          : [];
    } else {
      updatedActivities = await ScheduleActivity.find({
        scheduleId: schedule._id,
        userId: req.user._id
      });
    }

    await schedule.save();

    if (schedule.status === 'ACTIVE') {
      await generateScheduleJobs(
        schedule.toObject(),
        updatedActivities.map((a) => (typeof a.toObject === 'function' ? a.toObject() : a))
      );
    }

    return res.status(200).json({
      status: 'success',
      data: { schedule, activities: updatedActivities }
    });
  } catch (error) {
    console.error('Error updating schedule:', error);
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to update schedule.'
    });
  }
};

/**
 * @desc    Stream preserved private prescription file to authenticated owner
 * @route   GET /api/schedules/:id/prescription-file
 * @access  Private
 */
const downloadPrescriptionFile = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }

    const schedule = await CareSchedule.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!schedule) {
      return res.status(404).json({ status: 'error', message: 'Care schedule not found.' });
    }

    return streamPrivateFile(res, {
      filePath: schedule.prescription?.filePath,
      fileMimeType: schedule.prescription?.fileMimeType,
      fileOriginalName: schedule.prescription?.originalFileName || 'prescription',
      download: req.query.download === '1' || req.query.download === 'true'
    });
  } catch (error) {
    console.error('Error streaming prescription file:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to retrieve prescription file.' });
  }
};

const handleActivate = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }
    const result = await activateSchedule(req.user._id, req.params.id, req.body);
    return res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      code: error.code,
      message: error.message || 'Failed to activate schedule.'
    });
  }
};

const handlePause = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }
    const result = await pauseSchedule(req.user._id, req.params.id, req.body?.reason);
    return res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to pause schedule.'
    });
  }
};

const handleResume = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }
    const result = await resumeSchedule(req.user._id, req.params.id);
    return res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to resume schedule.'
    });
  }
};

const makeTerminalHandler = (targetStatus) => async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }
    const result = await completeOrStopSchedule(req.user._id, req.params.id, {
      targetStatus,
      reason: req.body?.reason,
      userFinalComment: req.body?.userFinalComment,
      confirmedOutcome: req.body?.confirmedOutcome
    });
    return res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || `Failed to mark schedule ${targetStatus}.`
    });
  }
};

const handleCreateCheckIn = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid schedule ID format.' });
    }
    const result = await submitRecoveryCheckIn(req.user._id, req.params.id, req.body);
    return res.status(201).json({ status: 'success', data: result });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to record recovery check-in.'
    });
  }
};

const handleMarkReminderActivity = async (req, res) => {
  try {
    const { id, jobId } = req.params;
    const { action } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid ID format.' });
    }
    if (!['COMPLETED_BY_USER', 'MISSED_BY_USER'].includes(action)) {
      return res.status(400).json({ status: 'error', message: 'action must be COMPLETED_BY_USER or MISSED_BY_USER.' });
    }

    const job = await ReminderJob.findOne({ _id: jobId, scheduleId: id, userId: req.user._id });
    if (!job) {
      return res.status(404).json({ status: 'error', message: 'Reminder job not found.' });
    }

    const log = await ReminderLog.create({
      userId: req.user._id,
      scheduleId: job.scheduleId,
      activityId: job.activityId || null,
      jobId: job._id,
      idempotencyKey: `${job.idempotencyKey}:user:${Date.now()}`,
      jobType: job.jobType,
      scheduledFor: job.scheduledFor,
      deliveryStatus: action,
      sentAt: new Date()
    });

    if (job.status === 'PENDING') {
      job.status = action === 'COMPLETED_BY_USER' ? 'SENT' : 'SKIPPED';
      await job.save();
    }

    return res.status(200).json({ status: 'success', data: log });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Failed to record reminder action.' });
  }
};

module.exports = {
  extractPrescriptionToDraft,
  createSchedule,
  getSchedules,
  getScheduleById,
  updateSchedule,
  downloadPrescriptionFile,
  handleActivate,
  handlePause,
  handleResume,
  handleComplete: makeTerminalHandler('COMPLETED'),
  handleStop: makeTerminalHandler('STOPPED'),
  handleCancel: makeTerminalHandler('CANCELLED'),
  handleCreateCheckIn,
  handleMarkReminderActivity
};
