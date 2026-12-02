const CareSchedule = require('../models/CareSchedule');
const RecoveryCheckIn = require('../models/RecoveryCheckIn');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const { checkEmergencySymptoms } = require('./geminiService');

/**
 * Submit and evaluate a recovery check-in for an active/archived care schedule.
 * Flags worsening/persistent symptoms and escalates urgent red flags independently.
 * Never tells the user to stop or alter prescribed medication.
 */
const submitRecoveryCheckIn = async (userId, scheduleId, payload = {}) => {
  const schedule = await CareSchedule.findOne({ _id: scheduleId, userId });
  if (!schedule) {
    const err = new Error('Care schedule not found.');
    err.status = 404;
    throw err;
  }

  const {
    feelingTrend,
    symptomStillPresent,
    intensityChange = 'UNCHANGED',
    followedInstructions = true,
    severity = null,
    doctorNote = '',
    source = 'SCHEDULE_PAGE'
  } = payload;

  if (!['BETTER', 'SAME', 'WORSE'].includes(feelingTrend)) {
    const err = new Error('feelingTrend must be BETTER, SAME, or WORSE.');
    err.status = 400;
    throw err;
  }
  if (typeof symptomStillPresent !== 'boolean') {
    const err = new Error('symptomStillPresent must be true or false.');
    err.status = 400;
    throw err;
  }

  const emergencyCheck = checkEmergencySymptoms([], String(doctorNote || ''), 'English');
  const startedAt = schedule.actualStartedAt || schedule.startDate || schedule.createdAt;
  const daysElapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / (24 * 60 * 60 * 1000));

  const isWorsening = feelingTrend === 'WORSE' || intensityChange === 'INCREASED';
  const isPersistent = symptomStillPresent && daysElapsed >= 3 && feelingTrend !== 'BETTER';
  const needsDoctorReview = Boolean(emergencyCheck.isEmergency || isWorsening || isPersistent);

  let clinicalGuidance =
    'Recovery response saved. Continue following your treating physician’s written instructions.';

  if (emergencyCheck.isEmergency) {
    clinicalGuidance =
      'URGENT WARNING: Your note mentions potential emergency red-flag symptoms. Seek immediate emergency medical evaluation or call 112 (in India) / your local emergency number immediately. Do not stop or modify prescribed medications without direct clinical guidance.';
  } else if (isWorsening) {
    clinicalGuidance =
      'Flagged for follow-up: You reported worsening symptoms or increased intensity. Please contact your treating doctor promptly for an updated clinical assessment. Do not stop or change prescribed medication dosages on your own.';
  } else if (isPersistent) {
    clinicalGuidance =
      'Flagged for follow-up: Symptoms remain present without improvement across multiple days. Consider scheduling a review with your treating physician, and continue following your prescribed plan until advised otherwise.';
  }

  const checkIn = await RecoveryCheckIn.create({
    userId,
    scheduleId: schedule._id,
    healthProblem: schedule.healthProblem,
    feelingTrend,
    symptomStillPresent,
    intensityChange: ['DECREASED', 'UNCHANGED', 'INCREASED', 'RESOLVED'].includes(intensityChange)
      ? intensityChange
      : 'UNCHANGED',
    followedInstructions: Boolean(followedInstructions),
    severity: ['Mild', 'Moderate', 'Severe'].includes(severity) ? severity : null,
    doctorNote: String(doctorNote || '').trim().slice(0, 1000),
    source: ['SCHEDULED_EMAIL_LINK', 'DASHBOARD_CHECKIN', 'SCHEDULE_PAGE', 'COURSE_END_CHECKIN'].includes(source)
      ? source
      : 'SCHEDULE_PAGE',
    needsDoctorReview,
    clinicalGuidance,
    isEmergency: Boolean(emergencyCheck.isEmergency),
    emergencyFlags: emergencyCheck.emergencyFlags || [],
    recordedAt: new Date()
  });

  // Sync check-in summary into permanent HealthHistoryRecord
  await HealthHistoryRecord.findOneAndUpdate(
    {
      userId,
      refModel: 'RecoveryCheckIn',
      refId: checkIn._id
    },
    {
      $set: {
        recordType: 'RECOVERY_CHECKIN',
        sourceModule: 'recovery_engine',
        recordedAt: checkIn.recordedAt,
        problemOrCondition: schedule.healthProblem.slice(0, 160),
        title: `Recovery Check-In (${feelingTrend}): ${schedule.healthProblem.slice(0, 130)}`,
        summary: `${feelingTrend} • Symptom present: ${symptomStillPresent ? 'Yes' : 'No'} • Followed instructions: ${followedInstructions ? 'Yes' : 'No'}${checkIn.doctorNote ? ` — "${checkIn.doctorNote}"` : ''}`.slice(0, 1500),
        doctorId: schedule.doctorId || null,
        verificationStatus: 'USER_ENTERED',
        tags: [
          'recovery-checkin',
          feelingTrend.toLowerCase(),
          ...(needsDoctorReview ? ['follow-up-flagged'] : [])
        ],
        'provenance.sourceType': 'USER_INPUT',
        'provenance.originalCreatedAt': checkIn.recordedAt,
        'provenance.syncedAt': new Date(),
        'provenance.isBackfilled': false,
        'provenance.note': needsDoctorReview ? 'Flagged for physician follow-up' : 'Logged via recovery check-in'
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  return { checkIn, needsDoctorReview, clinicalGuidance };
};

module.exports = {
  submitRecoveryCheckIn
};
