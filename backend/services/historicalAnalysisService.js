const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const HealthRecord = require('../models/HealthRecord');
const SymptomAnalysis = require('../models/SymptomAnalysis');
const MedicalReport = require('../models/MedicalReport');
const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const RecoveryCheckIn = require('../models/RecoveryCheckIn');
const HistoricalAnalysis = require('../models/HistoricalAnalysis');
const { checkEmergencySymptoms } = require('./geminiService');
const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'been',
  'were', 'was', 'are', 'you', 'your', 'not', 'but', 'days', 'day', 'mild',
  'moderate', 'severe', 'since', 'today', 'yesterday', 'report', 'check',
  'vitals', 'record', 'pain', 'feeling', 'feel', 'some', 'very', 'about'
]);

// Related symptom/clinical concept synonym groups for accurate non-invented matching
const CONCEPT_GROUPS = [
  ['fever', 'bukhar', 'pyrexia', 'temperature', 'chills'],
  ['headache', 'migraine', 'sir dard', 'head pain', 'sinus', 'sinusitis'],
  ['blood pressure', 'bp', 'hypertension', 'systolic', 'diastolic'],
  ['glucose', 'blood sugar', 'sugar', 'diabetes', 'hba1c', 'fasting'],
  ['hemoglobin', 'haemoglobin', 'hb', 'anemia', 'cbc'],
  ['cholesterol', 'triglyceride', 'lipid', 'hdl', 'ldl'],
  ['thyroid', 'tsh', 't3', 't4', 'hypothyroid', 'hyperthyroid'],
  ['cough', 'cold', 'throat', 'respiratory', 'breathing', 'asthma', 'bronchitis'],
  ['stomach', 'abdomen', 'gastric', 'acidity', 'nausea', 'vomiting', 'diarrhea'],
  ['kidney', 'creatinine', 'urea', 'renal'],
  ['liver', 'sgot', 'sgpt', 'bilirubin', 'alt', 'ast'],
  ['chest', 'cardiac', 'heart', 'palpitation', 'dizziness', 'fatigue', 'tiredness']
];

const extractConceptTokens = (text = '') => {
  const lower = String(text || '').toLowerCase();
  const rawWords = lower
    .replace(/[^a-z0-9\s/-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const tokens = new Set(rawWords);
  for (const group of CONCEPT_GROUPS) {
    if (group.some((term) => lower.includes(term))) {
      group.forEach((term) => tokens.add(term));
    }
  }
  return Array.from(tokens);
};

const countTokenOverlap = (queryTokens, candidateText = '') => {
  if (!queryTokens.length || !candidateText) return [];
  const lower = String(candidateText).toLowerCase();
  return queryTokens.filter((tok) => lower.includes(tok));
};

/**
 * Strip unsafe diagnostic certainty or prescription language from AI-generated narrative strings.
 */
const sanitizeMedicalNarrative = (text = '') => {
  const str = String(text || '').trim();
  if (!str) return '';
  if (
    /\b(you have|diagnosed with|confirms|proves that|stop taking|discontinue|take \d+\s*mg|prescribe)\b/i.test(
      str
    )
  ) {
    return '';
  }
  return str;
};

/**
 * Compute deterministic vitals & verified lab parameter trends against prior user-owned records.
 */
const computeFactualTrends = ({
  currentHealthRecord,
  currentReport,
  priorHealthRecords = [],
  priorReports = []
}) => {
  const trends = [];
  const limitations = [];

  if (currentHealthRecord) {
    const prevWithBP = priorHealthRecords.find(
      (r) =>
        String(r._id) !== String(currentHealthRecord._id) &&
        r.systolicBP != null &&
        r.diastolicBP != null
    );
    if (
      currentHealthRecord.systolicBP != null &&
      currentHealthRecord.diastolicBP != null &&
      prevWithBP
    ) {
      const sysDiff = currentHealthRecord.systolicBP - prevWithBP.systolicBP;
      const diaDiff = currentHealthRecord.diastolicBP - prevWithBP.diastolicBP;
      trends.push({
        metricName: 'Blood Pressure',
        previousValue: `${prevWithBP.systolicBP}/${prevWithBP.diastolicBP}`,
        previousUnit: 'mmHg',
        previousDate: prevWithBP.recordedAt,
        currentValue: `${currentHealthRecord.systolicBP}/${currentHealthRecord.diastolicBP}`,
        currentUnit: 'mmHg',
        currentDate: currentHealthRecord.recordedAt || new Date(),
        trendSummary: `Systolic ${sysDiff >= 0 ? '+' : ''}${sysDiff} mmHg, Diastolic ${diaDiff >= 0 ? '+' : ''}${diaDiff} mmHg compared with previous logged reading`,
        verifiedOnly: true
      });
    }

    const prevWithSugar = priorHealthRecords.find(
      (r) => String(r._id) !== String(currentHealthRecord._id) && r.bloodSugar != null
    );
    if (currentHealthRecord.bloodSugar != null && prevWithSugar) {
      const diff = Number((currentHealthRecord.bloodSugar - prevWithSugar.bloodSugar).toFixed(1));
      trends.push({
        metricName: 'Blood Sugar',
        previousValue: String(prevWithSugar.bloodSugar),
        previousUnit: 'mg/dL',
        previousDate: prevWithSugar.recordedAt,
        currentValue: String(currentHealthRecord.bloodSugar),
        currentUnit: 'mg/dL',
        currentDate: currentHealthRecord.recordedAt || new Date(),
        trendSummary: `${diff >= 0 ? '+' : ''}${diff} mg/dL compared with previous logged reading`,
        verifiedOnly: true
      });
    }

    const prevWithWeight = priorHealthRecords.find(
      (r) => String(r._id) !== String(currentHealthRecord._id) && r.weight != null
    );
    if (currentHealthRecord.weight != null && prevWithWeight) {
      const diff = Number((currentHealthRecord.weight - prevWithWeight.weight).toFixed(1));
      trends.push({
        metricName: 'Body Weight',
        previousValue: String(prevWithWeight.weight),
        previousUnit: 'kg',
        previousDate: prevWithWeight.recordedAt,
        currentValue: String(currentHealthRecord.weight),
        currentUnit: 'kg',
        currentDate: currentHealthRecord.recordedAt || new Date(),
        trendSummary: `${diff >= 0 ? '+' : ''}${diff} kg change since prior weight record`,
        verifiedOnly: true
      });
    }
  }

  if (currentReport) {
    const currentParams = Array.isArray(currentReport.extractedParameters)
      ? currentReport.extractedParameters
      : [];
    const unverifiedCurrent = currentParams.filter((p) => !p.userVerified);
    if (unverifiedCurrent.length > 0) {
      limitations.push(
        `${unverifiedCurrent.length} parameter(s) in the current report are not yet user-verified and are excluded from clinical trend calculations.`
      );
    }

    const missingUnitOrRange = currentParams.filter(
      (p) => !p.unit || !p.referenceRange || p.referenceRange === 'Not provided on report'
    );
    if (missingUnitOrRange.length > 0) {
      limitations.push(
        `${missingUnitOrRange.length} parameter(s) in the current report lack a printed unit or reference interval.`
      );
    }

    // Compare ONLY userVerified numeric parameters against prior userVerified parameters
    for (const curP of currentParams) {
      if (!curP.userVerified) continue;
      const curNum = parseFloat(String(curP.value).replace(/,/g, ''));
      if (Number.isNaN(curNum)) continue;

      for (const prevRep of priorReports) {
        if (String(prevRep._id) === String(currentReport._id)) continue;
        const matchPrev = (prevRep.extractedParameters || []).find(
          (pp) =>
            pp.userVerified === true &&
            String(pp.parameterName || '').toLowerCase() ===
              String(curP.parameterName || '').toLowerCase()
        );
        if (!matchPrev) continue;
        const prevNum = parseFloat(String(matchPrev.value).replace(/,/g, ''));
        if (Number.isNaN(prevNum)) continue;

        const diff = Number((curNum - prevNum).toFixed(2));
        trends.push({
          metricName: curP.parameterName,
          previousValue: matchPrev.value,
          previousUnit: matchPrev.unit || '',
          previousDate: prevRep.uploadedAt || prevRep.createdAt,
          currentValue: curP.value,
          currentUnit: curP.unit || '',
          currentDate: currentReport.uploadedAt || new Date(),
          trendSummary: `Verified lab value ${diff > 0 ? 'increased' : diff < 0 ? 'decreased' : 'unchanged'} (${diff >= 0 ? '+' : ''}${diff} ${curP.unit || ''})`.trim(),
          verifiedOnly: true
        });
        break;
      }
    }
  }

  return { trends, limitations };
};

/**
 * Optionally ask Gemini to summarize ONLY anonymized matched facts in the requested language.
 * Never sends PII, email, phone, doctor contact info, or unverified diagnoses.
 */
const synthesizeNarrativeWithGemini = async ({
  status,
  currentConcern,
  relevantRecordsSummary,
  trendsSummary,
  limitations,
  preferredLanguage
}) => {
  if (!isGeminiConfigured() || status !== 'POSSIBLE_HISTORICAL_CONNECTION') {
    return null;
  }

  const prompt = `
You are HealBuddy AI's educational longitudinal health summary writer.
Respond in ${preferredLanguage}.
Given ONLY the verified historical comparison facts below (which contain zero PII), return strictly valid JSON:
{
  "patterns": ["1 to 3 concise factual observations linking historical dates and current concern without claiming causation"],
  "nextSteps": ["2 concise educational next steps encouraging physician discussion"],
  "confidenceNote": "1 concise sentence explaining uncertainty, correlation-not-causation, and any limitations"
}

STRICT MEDICAL RULES:
- Correlation is NOT causation. Never claim a past item caused the current concern.
- Never diagnose any disease or predict a definite future disease.
- Never prescribe medicines, change dosages, or recommend stopping treatment.
- Never invent records, dates, or numeric values outside the facts provided below.

CURRENT CONCERN: ${currentConcern}
MATCHED HISTORICAL RECORDS:
${relevantRecordsSummary.join('\n')}
TREND COMPARISONS:
${trendsSummary.length > 0 ? trendsSummary.join('\n') : 'None'}
LIMITATIONS:
${limitations.length > 0 ? limitations.join(' ') : 'Observational records only'}
`.trim();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch(getGeminiEndpoint(), {
      method: 'POST',
      headers: buildGeminiHeaders(getGeminiApiKey()),
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600,
          responseMimeType: 'application/json'
        }
      })
    });
    clearTimeout(timeoutId);
    if (!response.ok) {
      const errText = redactApiKeyInText(await response.text().catch(() => ''));
      console.warn(`Historical narrative Gemini fallback (${response.status}):`, errText);
      return null;
    }

    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(raw);

    const patterns = Array.isArray(parsed.patterns)
      ? parsed.patterns.map(sanitizeMedicalNarrative).filter(Boolean).slice(0, 4)
      : [];
    const nextSteps = Array.isArray(parsed.nextSteps)
      ? parsed.nextSteps.map(sanitizeMedicalNarrative).filter(Boolean).slice(0, 4)
      : [];
    const confidenceNote = sanitizeMedicalNarrative(parsed.confidenceNote || '');

    if (patterns.length === 0 && nextSteps.length === 0) return null;
    return { patterns, nextSteps, confidenceNote };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
};

/**
 * Core Longitudinal Historical Health Intelligence Analyzer.
 */
const analyzeWithHistory = async ({
  userId,
  triggerSource,
  triggerRecordId = null,
  currentConcern = '',
  symptoms = [],
  existingConditions = '',
  healthRecord = null,
  report = null,
  preferredLanguage = 'English',
  persist = true
}) => {
  const concernText =
    currentConcern ||
    (symptoms.length > 0 ? symptoms.join(', ') : '') ||
    (report ? `${report.reportType || 'Medical'} Report: ${report.reportName}` : '') ||
    'Current Health Submission';

  const emergencyCheck = checkEmergencySymptoms(
    symptoms,
    `${concernText} ${existingConditions || ''} ${healthRecord?.notes || ''}`,
    preferredLanguage
  );

  // Retrieve authenticated user's real historical data from MongoDB (never cross-user)
  const excludeObjectId = triggerRecordId ? String(triggerRecordId) : null;

  const [
    historyDocs,
    healthRecords,
    symptomAnalyses,
    medicalReports,
    careSchedules,
    recoveryCheckIns
  ] = await Promise.all([
    HealthHistoryRecord.find({ userId })
      .sort({ recordedAt: -1 })
      .limit(60)
      .populate('doctorId', 'name specialization')
      .lean(),
    HealthRecord.find({ userId }).sort({ recordedAt: -1 }).limit(20).lean(),
    SymptomAnalysis.find({ userId }).sort({ createdAt: -1 }).limit(20).lean(),
    MedicalReport.find({ userId })
      .sort({ uploadedAt: -1 })
      .limit(15)
      .select('-filePath')
      .lean(),
    CareSchedule.find({ userId })
      .sort({ createdAt: -1 })
      .limit(15)
      .select('-prescription.filePath')
      .lean(),
    RecoveryCheckIn.find({ userId }).sort({ recordedAt: -1 }).limit(20).lean()
  ]);

  const priorHistoryDocs = historyDocs.filter(
    (h) => !excludeObjectId || String(h.refId || '') !== excludeObjectId
  );
  const priorHealthRecords = healthRecords.filter(
    (r) => !excludeObjectId || String(r._id) !== excludeObjectId
  );
  const priorSymptoms = symptomAnalyses.filter(
    (s) => !excludeObjectId || String(s._id) !== excludeObjectId
  );
  const priorReports = medicalReports.filter(
    (m) => !excludeObjectId || String(m._id) !== excludeObjectId
  );

  const scheduleActivities = careSchedules.length
    ? await ScheduleActivity.find({
        userId,
        scheduleId: { $in: careSchedules.map((s) => s._id) }
      }).lean()
    : [];

  const totalPriorDataPoints =
    priorHistoryDocs.length +
    priorHealthRecords.length +
    priorSymptoms.length +
    priorReports.length +
    careSchedules.length +
    recoveryCheckIns.length;

  const { trends, limitations } = computeFactualTrends({
    currentHealthRecord: healthRecord,
    currentReport: report,
    priorHealthRecords,
    priorReports
  });

  // Case 1: Insufficient historical data
  if (totalPriorDataPoints === 0) {
    const doc = {
      userId,
      triggerSource,
      triggerRecordId,
      preferredLanguage,
      status: 'INSUFFICIENT_HISTORICAL_DATA',
      currentHealthConcern: concernText.slice(0, 500),
      currentRecordedAt: new Date(),
      relevantRecords: [],
      actualValuesAndTrends: [],
      possiblePatterns: [
        'No prior health history records exist yet in your account to compare against this submission.'
      ],
      supportingEvidence: [],
      confidenceAndLimitations:
        'Insufficient historical data: this appears to be your first recorded entry in this category. Continue logging vitals, reports, and consultations to build longitudinal insights.',
      suggestedNextSteps: [
        'Keep recording follow-up measurements or verified lab results over time.',
        ...(emergencyCheck.isEmergency
          ? ['Seek immediate emergency evaluation (call 112 / local emergency services).']
          : ['Consult a qualified healthcare professional if symptoms persist or worsen.'])
      ],
      doctorReviewRecommended: Boolean(emergencyCheck.isEmergency),
      emergencyWarning: {
        isEmergency: emergencyCheck.isEmergency,
        flags: emergencyCheck.emergencyFlags || [],
        message: emergencyCheck.isEmergency
          ? 'Potential emergency red flags detected. Seek urgent care or call 112 immediately.'
          : ''
      },
      aiNarrativeUsed: false
    };

    const saved = persist ? await HistoricalAnalysis.create(doc) : doc;
    return saved;
  }

  // Build search tokens from current submission
  const searchSourceParts = [
    concernText,
    existingConditions,
    ...(symptoms || []),
    healthRecord?.notes || ''
  ];
  if (healthRecord?.systolicBP >= 130 || healthRecord?.diastolicBP >= 80 || healthRecord?.systolicBP < 90) {
    searchSourceParts.push('blood pressure hypertension bp');
  }
  if (healthRecord?.bloodSugar >= 126 || healthRecord?.bloodSugar < 70) {
    searchSourceParts.push('blood sugar glucose diabetes');
  }
  if (healthRecord?.bodyTemperature >= 37.8) {
    searchSourceParts.push('fever temperature');
  }
  if (report?.extractedParameters?.length) {
    report.extractedParameters.forEach((p) => {
      if (p.status === 'Above range' || p.status === 'Below range') {
        searchSourceParts.push(`${p.parameterName} ${report.reportType}`);
      }
    });
    searchSourceParts.push(report.reportType || '');
  }

  const queryTokens = extractConceptTokens(searchSourceParts.join(' '));
  const relevantRecords = [];
  const supportingEvidence = [];
  const seenRefKeys = new Set();

  const addRelevant = (item, matchedSummary, claim) => {
    const key = `${item.refModel || item.recordType}:${String(item.refId || item.historyRecordId || item.title)}`;
    if (seenRefKeys.has(key)) return;
    seenRefKeys.add(key);

    const isDoctorDoc = item.verificationStatus === 'DOCTOR_DOCUMENTED';
    relevantRecords.push({
      historyRecordId: item.historyRecordId || null,
      refModel: item.refModel || '',
      refId: item.refId || null,
      recordType: item.recordType,
      title: item.title,
      recordedAt: item.recordedAt,
      verificationStatus: item.verificationStatus || 'USER_ENTERED',
      isDoctorDocumented: isDoctorDoc,
      matchedValueSummary: matchedSummary
    });

    supportingEvidence.push({
      claim,
      historyRecordId: item.historyRecordId || null,
      recordedAt: item.recordedAt,
      sourceLabel: `${item.recordType.replace(/_/g, ' ')} (${isDoctorDoc ? 'Doctor-documented' : 'Patient/App record'})`,
      isDoctorDocumented: isDoctorDoc
    });
  };

  // Match against HealthHistoryRecord timeline
  let recurringSymptomMatches = 0;
  let worseningCheckInMatches = 0;

  for (const h of priorHistoryDocs) {
    const candidateText = `${h.title} ${h.problemOrCondition} ${h.summary} ${(h.tags || []).join(' ')}`;
    const overlap = countTokenOverlap(queryTokens, candidateText);
    if (overlap.length > 0) {
      if (h.recordType === 'SYMPTOM_ANALYSIS') recurringSymptomMatches += 1;
      addRelevant(
        {
          historyRecordId: h._id,
          refModel: h.refModel,
          refId: h.refId,
          recordType: h.recordType,
          title: h.title,
          recordedAt: h.recordedAt,
          verificationStatus: h.verificationStatus
        },
        `Matched topic(s): ${overlap.slice(0, 4).join(', ')}`,
        `Prior entry "${h.title}" recorded on ${new Date(h.recordedAt).toISOString().slice(0, 10)} overlaps on ${overlap.slice(0, 3).join(', ')}.`
      );
    }
  }

  // Match against CareSchedules & activities (doctors, medicines, treatments)
  for (const sched of careSchedules) {
    const acts = scheduleActivities.filter((a) => String(a.scheduleId) === String(sched._id));
    const medNames = acts.map((a) => a.medicineName || a.title).filter(Boolean).join(', ');
    const candidate = `${sched.healthProblem} ${sched.prescription?.instructions || ''} ${medNames}`;
    const overlap = countTokenOverlap(queryTokens, candidate);
    if (overlap.length > 0) {
      const linkedHistory = priorHistoryDocs.find(
        (h) => h.refModel === 'CareSchedule' && String(h.refId) === String(sched._id)
      );
      addRelevant(
        {
          historyRecordId: linkedHistory?._id || null,
          refModel: 'CareSchedule',
          refId: sched._id,
          recordType: 'CARE_SCHEDULE_SUMMARY',
          title: `Care Schedule (${sched.status}): ${sched.healthProblem}`,
          recordedAt: sched.completedOrStoppedAt || sched.startDate || sched.createdAt,
          verificationStatus: sched.prescription?.userConfirmed ? 'USER_VERIFIED' : 'USER_ENTERED'
        },
        `${sched.doctorDetails?.name ? `${sched.doctorDetails.name} • ` : ''}${medNames || sched.status}`,
        `Documented care schedule for "${sched.healthProblem}" (${sched.status}) overlaps with current concern.`
      );
    }
  }

  // Match worsening / persistent recovery check-ins
  for (const ci of recoveryCheckIns) {
    const overlap = countTokenOverlap(queryTokens, `${ci.healthProblem} ${ci.doctorNote || ''}`);
    if (overlap.length > 0 || ci.needsDoctorReview) {
      if (ci.feelingTrend === 'WORSE' || ci.needsDoctorReview) worseningCheckInMatches += 1;
      const linkedHistory = priorHistoryDocs.find(
        (h) => h.refModel === 'RecoveryCheckIn' && String(h.refId) === String(ci._id)
      );
      addRelevant(
        {
          historyRecordId: linkedHistory?._id || null,
          refModel: 'RecoveryCheckIn',
          refId: ci._id,
          recordType: 'RECOVERY_CHECKIN',
          title: `Recovery Check-In (${ci.feelingTrend}): ${ci.healthProblem}`,
          recordedAt: ci.recordedAt,
          verificationStatus: 'USER_ENTERED'
        },
        `Feeling: ${ci.feelingTrend}, Intensity: ${ci.intensityChange}`,
        `Recovery check-in on ${new Date(ci.recordedAt).toISOString().slice(0, 10)} noted "${ci.feelingTrend}" for ${ci.healthProblem}.`
      );
    }
  }

  // Include trend evidence
  for (const tr of trends) {
    supportingEvidence.push({
      claim: `${tr.metricName}: changed from ${tr.previousValue} ${tr.previousUnit} (${new Date(tr.previousDate).toISOString().slice(0, 10)}) to ${tr.currentValue} ${tr.currentUnit} — ${tr.trendSummary}.`,
      historyRecordId: null,
      recordedAt: tr.previousDate,
      sourceLabel: 'Verified longitudinal measurement comparison',
      isDoctorDocumented: false
    });
  }

  const hasMeaningfulConnection = relevantRecords.length > 0 || trends.length > 0;
  const status = hasMeaningfulConnection
    ? 'POSSIBLE_HISTORICAL_CONNECTION'
    : 'NO_RELEVANT_CONNECTION_FOUND';

  const patterns = [];
  if (status === 'POSSIBLE_HISTORICAL_CONNECTION') {
    if (recurringSymptomMatches > 0) {
      patterns.push(
        `Observed ${recurringSymptomMatches} previous symptom assessment(s) involving overlapping symptoms or conditions.`
      );
    }
    if (trends.length > 0) {
      trends.forEach((t) => patterns.push(`${t.metricName} trend: ${t.trendSummary}.`));
    }
    if (worseningCheckInMatches > 0) {
      patterns.push(
        `Prior recovery check-in(s) flagged worsening or persistent symptoms requiring physician follow-up.`
      );
    }
    if (patterns.length === 0 && relevantRecords.length > 0) {
      patterns.push(
        `Found ${relevantRecords.length} prior health history record(s) related to the same health topic or organ system.`
      );
    }
  } else {
    patterns.push(
      `Reviewed ${totalPriorDataPoints} prior record(s) in your history; none showed a meaningful clinical or temporal overlap with "${concernText}".`
    );
  }

  const doctorReviewRecommended = Boolean(
    emergencyCheck.isEmergency ||
      worseningCheckInMatches > 0 ||
      recurringSymptomMatches >= 2 ||
      (healthRecord && (healthRecord.systolicBP >= 140 || healthRecord.diastolicBP >= 90 || healthRecord.bloodSugar >= 180)) ||
      (report &&
        (report.extractedParameters || []).some(
          (p) => p.status === 'Above range' || p.status === 'Below range'
        ))
  );

  const defaultNextSteps = [];
  if (emergencyCheck.isEmergency) {
    defaultNextSteps.push('Seek immediate emergency medical care or call 112 / local emergency services.');
  }
  if (doctorReviewRecommended) {
    defaultNextSteps.push(
      'Share the referenced historical dates, verified readings, and prior prescriptions with a qualified doctor for clinical review.'
    );
  } else {
    defaultNextSteps.push(
      'Continue monitoring symptoms and logging verified readings; consult a doctor if anything persists or worsens.'
    );
  }
  defaultNextSteps.push(
    'Do not start, stop, or alter any prescribed medication without your doctor’s direct approval.'
  );

  limitations.push(
    'Patient-entered notes and AI summaries are distinguished from doctor-documented records; correlation does not establish medical causation.'
  );

  let aiNarrativeUsed = false;
  let finalPatterns = patterns;
  let finalNextSteps = defaultNextSteps;
  let confidenceAndLimitations = limitations.join(' ');

  if (status === 'POSSIBLE_HISTORICAL_CONNECTION') {
    const aiSynth = await synthesizeNarrativeWithGemini({
      status,
      currentConcern: concernText,
      relevantRecordsSummary: supportingEvidence.slice(0, 6).map((e) => `- ${e.claim}`),
      trendsSummary: trends.slice(0, 5).map((t) => `- ${t.metricName}: ${t.trendSummary}`),
      limitations,
      preferredLanguage
    });

    if (aiSynth) {
      aiNarrativeUsed = true;
      if (aiSynth.patterns.length > 0) finalPatterns = aiSynth.patterns;
      if (aiSynth.nextSteps.length > 0) finalNextSteps = aiSynth.nextSteps;
      if (aiSynth.confidenceNote) {
        confidenceAndLimitations = `${aiSynth.confidenceNote} ${limitations.join(' ')}`.trim();
      }
    }
  }

  const payload = {
    userId,
    triggerSource,
    triggerRecordId,
    preferredLanguage,
    status,
    currentHealthConcern: concernText.slice(0, 500),
    currentRecordedAt: new Date(),
    relevantRecords: relevantRecords.slice(0, 12),
    actualValuesAndTrends: trends.slice(0, 10),
    possiblePatterns: finalPatterns.slice(0, 6),
    supportingEvidence: supportingEvidence.slice(0, 10),
    confidenceAndLimitations,
    suggestedNextSteps: finalNextSteps.slice(0, 6),
    doctorReviewRecommended,
    emergencyWarning: {
      isEmergency: emergencyCheck.isEmergency,
      flags: emergencyCheck.emergencyFlags || [],
      message: emergencyCheck.isEmergency
        ? 'Urgent red flags detected independently of historical analysis. Call 112 or seek emergency care immediately.'
        : ''
    },
    aiNarrativeUsed
  };

  if (persist) {
    return HistoricalAnalysis.create(payload);
  }
  return payload;
};

/**
 * Aggregate real longitudinal data for the Health Insights Dashboard (never fabricates data).
 */
const getHealthInsightsDashboard = async (userId) => {
  const [
    healthRecords,
    symptomAnalyses,
    medicalReports,
    historicalAnalyses,
    recoveryCheckIns,
    schedules
  ] = await Promise.all([
    HealthRecord.find({ userId }).sort({ recordedAt: 1 }).limit(60).lean(),
    SymptomAnalysis.find({ userId }).sort({ createdAt: -1 }).limit(40).lean(),
    MedicalReport.find({ userId }).sort({ uploadedAt: -1 }).limit(20).select('-filePath').lean(),
    HistoricalAnalysis.find({ userId }).sort({ createdAt: -1 }).limit(15).lean(),
    RecoveryCheckIn.find({ userId }).sort({ recordedAt: -1 }).limit(20).lean(),
    CareSchedule.find({ userId }).sort({ createdAt: -1 }).limit(20).select('-prescription.filePath').lean()
  ]);

  const bpGlucoseSeries = healthRecords
    .filter((r) => r.systolicBP != null || r.diastolicBP != null || r.bloodSugar != null)
    .map((r) => ({
      date: new Date(r.recordedAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      recordedAt: r.recordedAt,
      systolicBP: r.systolicBP,
      diastolicBP: r.diastolicBP,
      bloodSugar: r.bloodSugar
    }));

  const weightBmiSeries = healthRecords
    .filter((r) => r.weight != null || r.bmi != null)
    .map((r) => ({
      date: new Date(r.recordedAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      recordedAt: r.recordedAt,
      weight: r.weight,
      bmi: r.bmi
    }));

  // Recurring symptom frequency
  const symptomCounts = {};
  for (const sa of symptomAnalyses) {
    for (const s of sa.symptoms || []) {
      const key = s.trim();
      if (!key) continue;
      if (!symptomCounts[key]) {
        symptomCounts[key] = { symptom: key, count: 0, lastReportedAt: sa.createdAt };
      }
      symptomCounts[key].count += 1;
    }
  }
  const recurringSymptoms = Object.values(symptomCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Verified biomarker comparisons across medical reports
  const biomarkerMap = {};
  const orderedReports = [...medicalReports].reverse();
  for (const rep of orderedReports) {
    for (const p of rep.extractedParameters || []) {
      const key = String(p.parameterName || '').trim();
      if (!key) continue;
      biomarkerMap[key] = biomarkerMap[key] || [];
      biomarkerMap[key].push({
        reportId: rep._id,
        reportName: rep.reportName,
        uploadedAt: rep.uploadedAt,
        value: p.value,
        unit: p.unit,
        referenceRange: p.referenceRange,
        status: p.status,
        userVerified: Boolean(p.userVerified)
      });
    }
  }

  const reportComparisons = Object.entries(biomarkerMap)
    .map(([parameterName, readings]) => ({
      parameterName,
      readings: readings.slice(-5),
      verifiedCount: readings.filter((r) => r.userVerified).length,
      unverifiedCount: readings.filter((r) => !r.userVerified).length
    }))
    .slice(0, 12);

  const doctorRecommendations = [
    ...historicalAnalyses
      .filter((ha) => ha.doctorReviewRecommended)
      .slice(0, 5)
      .map((ha) => ({
        source: 'Historical Intelligence',
        title: ha.currentHealthConcern,
        reason: (ha.possiblePatterns || [])[0] || 'Pattern flagged for doctor review',
        date: ha.createdAt
      })),
    ...recoveryCheckIns
      .filter((ci) => ci.needsDoctorReview)
      .slice(0, 5)
      .map((ci) => ({
        source: 'Recovery Check-In',
        title: ci.healthProblem,
        reason: ci.clinicalGuidance,
        date: ci.recordedAt
      }))
  ];

  return {
    bpGlucoseSeries,
    weightBmiSeries,
    recurringSymptoms,
    reportComparisons,
    historicalConnections: historicalAnalyses,
    doctorRecommendations,
    summaryCounts: {
      vitalsCount: healthRecords.length,
      symptomChecksCount: symptomAnalyses.length,
      reportsCount: medicalReports.length,
      schedulesCount: schedules.length,
      connectionsCount: historicalAnalyses.filter(
        (h) => h.status === 'POSSIBLE_HISTORICAL_CONNECTION'
      ).length
    }
  };
};

module.exports = {
  analyzeWithHistory,
  getHealthInsightsDashboard,
  extractConceptTokens,
  computeFactualTrends,
  sanitizeMedicalNarrative
};
