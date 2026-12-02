const HealthRecord = require('../models/HealthRecord');
const SymptomAnalysis = require('../models/SymptomAnalysis');
const MedicalReport = require('../models/MedicalReport');
const HealthHistoryRecord = require('../models/HealthHistoryRecord');
const CareSchedule = require('../models/CareSchedule');
const ScheduleActivity = require('../models/ScheduleActivity');
const { pauseSchedule, resumeSchedule } = require('./scheduleLifecycleService');
const { analyzeWithHistory } = require('./historicalAnalysisService');
const { checkEmergencySymptoms } = require('./geminiService');
const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

const ASSISTANT_DISCLAIMER =
  'HealBuddy AI provides health information for educational purposes and does not replace professional medical advice.';

// Additional multilingual (English, Hindi, Hinglish) and critical emergency patterns
const EXTRA_EMERGENCY_PATTERNS = [
  {
    flag: 'Chest pain or tightness (Potential Cardiac Emergency)',
    patterns: [
      /seene\s*mein\s*dard/i,
      /chhati\s*mein\s*dard/i,
      /sine\s*me\s*dard/i,
      /सीने\s*में\s*दर्द/,
      /छाती\s*में\s*दर्द/,
      /heart\s*attack/i,
      /dil\s*ka\s*daura/i
    ]
  },
  {
    flag: 'Severe breathing difficulty or respiratory distress',
    patterns: [
      /severe\s*breath/i,
      /breathing\s*difficulty/i,
      /trouble\s*breathing/i,
      /hard\s*to\s*breathe/i,
      /saans\s*(lene\s*mein|nahi|phool)/i,
      /सांस\s*(लेने\s*में|फूल|नहीं)/,
      /दम\s*घुट/
    ]
  },
  {
    flag: 'Stroke warning signs (facial droop, slurred speech, limb weakness)',
    patterns: [
      /stroke/i,
      /paralysis/i,
      /lakwa/i,
      /लकवा/,
      /chehra\s*tedha/i,
      /bolne\s*mein\s*dikkat/i,
      /ek\s*taraf\s*kamzori/i
    ]
  },
  {
    flag: 'Unconsciousness or fainting',
    patterns: [
      /unconscious/i,
      /behosh/i,
      /बेहोश/,
      /chakkar\s*aakar\s*gir/i,
      /seizure/i,
      /fits/i,
      /mirgi/i
    ]
  },
  {
    flag: 'Severe bleeding or acute self-harm crisis',
    patterns: [
      /heavy\s*bleeding/i,
      /severe\s*bleeding/i,
      /bahut\s*khoon/i,
      /suicid/i,
      /kill\s*myself/i,
      /end\s*my\s*life/i,
      /self[- ]?harm/i,
      /आत्महत्या/
    ]
  }
];

/**
 * Detect emergency warning signs independently of Gemini API responses.
 */
const detectAssistantEmergency = (messageText = '') => {
  const baseCheck = checkEmergencySymptoms([], messageText);
  const flags = new Set(baseCheck.emergencyFlags || []);

  for (const item of EXTRA_EMERGENCY_PATTERNS) {
    if (item.patterns.some((pattern) => pattern.test(messageText))) {
      flags.add(item.flag);
    }
  }

  const emergencyFlags = Array.from(flags);
  return {
    isEmergency: emergencyFlags.length > 0,
    emergencyFlags
  };
};

/**
 * Build localized emergency banner text advising immediate medical care (112 in India).
 */
const buildEmergencyGuidanceText = (language = 'English', emergencyFlags = []) => {
  const flagsSummary = emergencyFlags.join('; ');

  if (language === 'Hindi') {
    return (
      `⚠️ **तत्काल आपातकालीन चेतावनी**: आपके संदेश में गंभीर चिकित्सा लक्षणों के संकेत मिले हैं (${flagsSummary})।\n\n` +
      `कृपया तुरंत नजदीकी अस्पताल के इमरजेंसी विभाग में जाएं या आपातकालीन सेवा **112** (भारत में) / **108** या अपने स्थानीय आपातकालीन नंबर पर तुरंत कॉल करें। ` +
      `एआई चैटबॉट की प्रतीक्षा न करें और डॉक्टर के बिना कोई दवा न लें।`
    );
  }

  if (language === 'Hinglish') {
    return (
      `⚠️ **URGENT EMERGENCY WARNING**: Aapke message mein serious medical emergency ke signs detect hue hain (${flagsSummary}).\n\n` +
      `Kripya turant nazdeeki hospital ke emergency ward mein jayein ya turant **112** (India mein emergency helpline) / **108** par call karein. ` +
      `AI response ka wait na karein aur bina doctor ki salah ke koi dawai na lein.`
    );
  }

  return (
    `⚠️ **URGENT EMERGENCY WARNING**: Your message mentions potential emergency warning signs (${flagsSummary}).\n\n` +
    `Please seek immediate emergency medical care right away—go to the nearest emergency room or call **112** (in India) or your local emergency number (such as 911 / 108). ` +
    `Do not rely on an AI assistant or delay urgent evaluation.`
  );
};

/**
 * Retrieve longitudinal health context exclusively for the authenticated user.
 * NOTE: This data remains strictly on the HealBuddy backend and is NEVER sent to Gemini.
 */
const fetchMinimalUserHealthContext = async (userId, queryText = '') => {
  if (!userId) {
    return {
      summaryText: '',
      referencedRecords: [],
      contextUsed: {
        healthRecordsCount: 0,
        symptomAnalysesCount: 0,
        medicalReportsCount: 0,
        historyRecordsCount: 0,
        schedulesCount: 0,
        hasContext: false
      }
    };
  }

  try {
    const [healthRecords, symptomAnalyses, medicalReports, historyRecords, schedules] = await Promise.all([
      HealthRecord.find({ userId })
        .sort({ recordedAt: -1 })
        .limit(12)
        .select('systolicBP diastolicBP heartRate bloodSugar weight height bmi bodyTemperature recordedAt')
        .lean(),
      SymptomAnalysis.find({ userId })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('symptoms severity duration isEmergency analysisResult.symptomSummary createdAt')
        .lean(),
      MedicalReport.find({ userId })
        .sort({ uploadedAt: -1 })
        .limit(8)
        .select(
          'reportName reportType uploadedAt aiAnalysis.reportSummary extractedParameters.parameterName extractedParameters.value extractedParameters.unit extractedParameters.referenceRange extractedParameters.status extractedParameters.userVerified'
        )
        .lean(),
      HealthHistoryRecord.find({ userId })
        .sort({ recordedAt: -1 })
        .limit(30)
        .populate('doctorId', 'name specialization')
        .lean(),
      CareSchedule.find({ userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('-prescription.filePath')
        .lean()
    ]);

    const scheduleActivities = schedules.length
      ? await ScheduleActivity.find({
          userId,
          scheduleId: { $in: schedules.map((s) => s._id) }
        }).lean()
      : [];

    const sections = [];
    const referencedRecords = [];
    const seenRefs = new Set();
    const pushHistoryRef = (h) => {
      if (!h?._id) return;
      const idStr = String(h._id);
      if (seenRefs.has(idStr)) return;
      seenRefs.add(idStr);
      referencedRecords.push({
        historyRecordId: h._id,
        recordType: h.recordType,
        title: h.title,
        recordedAt: h.recordedAt,
        verificationStatus: h.verificationStatus || 'USER_ENTERED',
        urlPath: `/dashboard/history?recordId=${idStr}`
      });
    };

    const qLower = String(queryText || '').toLowerCase();

    if (healthRecords.length > 0) {
      const latestBpRec = healthRecords.find((r) => r.systolicBP != null && r.diastolicBP != null);
      const glucoseReadings = healthRecords.filter((r) => r.bloodSugar != null);
      const vitalsLines = healthRecords.slice(0, 5).map((rec) => {
        const parts = [];
        if (rec.systolicBP != null && rec.diastolicBP != null) {
          parts.push(`BP: ${rec.systolicBP}/${rec.diastolicBP} mmHg`);
        }
        if (rec.heartRate != null) parts.push(`Heart Rate: ${rec.heartRate} bpm`);
        if (rec.bloodSugar != null) parts.push(`Blood Sugar: ${rec.bloodSugar} mg/dL`);
        if (rec.weight != null) parts.push(`Weight: ${rec.weight} kg`);
        if (rec.bmi != null) parts.push(`BMI: ${rec.bmi}`);
        if (rec.bodyTemperature != null) parts.push(`Temp: ${rec.bodyTemperature}°C`);
        const dateStr = rec.recordedAt ? new Date(rec.recordedAt).toISOString().split('T')[0] : 'Unknown date';
        return `- [${dateStr}] ${parts.length > 0 ? parts.join(', ') : 'Record logged (no numeric vitals)'}`;
      });

      if (qLower.includes('blood pressure') || qLower.includes('bp')) {
        vitalsLines.unshift(
          latestBpRec
            ? `- **Last recorded BP:** ${latestBpRec.systolicBP}/${latestBpRec.diastolicBP} mmHg on ${new Date(latestBpRec.recordedAt).toISOString().split('T')[0]} (User-entered vitals)`
            : `- **Blood pressure:** No blood pressure readings are currently recorded in your history.`
        );
      }
      if (qLower.includes('glucose') || qLower.includes('sugar')) {
        if (glucoseReadings.length >= 2) {
          const newest = glucoseReadings[0];
          const oldest = glucoseReadings[glucoseReadings.length - 1];
          const delta = Number((newest.bloodSugar - oldest.bloodSugar).toFixed(1));
          vitalsLines.unshift(
            `- **Glucose over time:** Changed from ${oldest.bloodSugar} mg/dL (${new Date(oldest.recordedAt).toISOString().split('T')[0]}) to ${newest.bloodSugar} mg/dL (${new Date(newest.recordedAt).toISOString().split('T')[0]}) (${delta >= 0 ? '+' : ''}${delta} mg/dL)`
          );
        } else if (glucoseReadings.length === 1) {
          vitalsLines.unshift(
            `- **Last recorded glucose:** ${glucoseReadings[0].bloodSugar} mg/dL on ${new Date(glucoseReadings[0].recordedAt).toISOString().split('T')[0]} (only 1 reading available; insufficient for trend)`
          );
        } else {
          vitalsLines.unshift('- **Glucose:** No blood glucose readings are recorded in your history yet.');
        }
      }

      sections.push(`Documented Vitals & Measurements:\n${vitalsLines.join('\n')}`);
      historyRecords.filter((h) => h.recordType === 'HEALTH_RECORD').slice(0, 4).forEach(pushHistoryRef);
    } else if (/blood pressure|\bbp\b|glucose|sugar|weight|bmi/i.test(qLower)) {
      sections.push('Documented Vitals & Measurements:\n- No vitals readings are stored in your HealBuddy account yet.');
    }

    if (symptomAnalyses.length > 0) {
      const symptomLines = symptomAnalyses.slice(0, 5).map((sa) => {
        const dateStr = sa.createdAt ? new Date(sa.createdAt).toISOString().split('T')[0] : 'Unknown date';
        const summary = sa.analysisResult?.symptomSummary ? ` — ${sa.analysisResult.symptomSummary}` : '';
        return `- [${dateStr}] (Symptom Analysis) ${(sa.symptoms || []).join(', ')} (Severity: ${sa.severity}, Duration: ${sa.duration})${summary}`;
      });
      sections.push(`Previous Symptom Checks:\n${symptomLines.join('\n')}`);
      historyRecords.filter((h) => h.recordType === 'SYMPTOM_ANALYSIS').slice(0, 4).forEach(pushHistoryRef);
    }

    if (medicalReports.length > 0) {
      const reportLines = medicalReports.slice(0, 5).map((rep) => {
        const dateStr = rep.uploadedAt ? new Date(rep.uploadedAt).toISOString().split('T')[0] : 'Unknown date';
        const paramNotes = (rep.extractedParameters || [])
          .slice(0, 6)
          .map((p) => `${p.parameterName}: ${p.value} ${p.unit || ''} (${p.status}${p.userVerified ? ', User-verified' : ', Unverified OCR'})`)
          .join('; ');
        const summary = rep.aiAnalysis?.reportSummary || '';
        return `- [${dateStr}] (Medical Report) ${rep.reportName} (${rep.reportType})${summary ? `: ${summary}` : ''}${paramNotes ? ` | Values: ${paramNotes}` : ''}`;
      });
      sections.push(`Saved Medical Reports:\n${reportLines.join('\n')}`);
      historyRecords.filter((h) => h.recordType === 'MEDICAL_REPORT').slice(0, 4).forEach(pushHistoryRef);
    }

    if (schedules.length > 0) {
      const schedLines = schedules.slice(0, 5).map((sc) => {
        const acts = scheduleActivities.filter((a) => String(a.scheduleId) === String(sc._id));
        const meds = acts.map((a) => `${a.medicineName || a.title}${a.strength ? ` ${a.strength}` : ''}${a.dosage ? ` (${a.dosage})` : ''}`).join(', ');
        const docName = sc.doctorDetails?.name ? ` | Doctor: ${sc.doctorDetails.name}` : '';
        const completedStr = sc.completedOrStoppedAt
          ? ` | Completed/Stopped: ${new Date(sc.completedOrStoppedAt).toISOString().split('T')[0]}`
          : '';
        return `- [${new Date(sc.startDate).toISOString().split('T')[0]}] (Care Schedule — ${sc.status}) ${sc.healthProblem}${docName}${meds ? ` | Prescribed: ${meds}` : ''}${completedStr}`;
      });
      sections.push(`Doctor-Prescribed Care Schedules & Treatment History:\n${schedLines.join('\n')}`);
      historyRecords.filter((h) => h.recordType === 'CARE_SCHEDULE_SUMMARY' || h.recordType === 'DOCTOR_CONSULTATION').slice(0, 4).forEach(pushHistoryRef);
    }

    // Consultations / manual history entries
    const manualConsults = historyRecords.filter(
      (h) => ['DOCTOR_CONSULTATION', 'CONDITION_NOTE', 'FOLLOW_UP', 'PRESCRIPTION_RECORD'].includes(h.recordType)
    );
    if (manualConsults.length > 0) {
      const consultLines = manualConsults.slice(0, 5).map((h) => {
        const dStr = new Date(h.recordedAt).toISOString().split('T')[0];
        const docStr = h.doctorId?.name ? ` (${h.doctorId.name})` : '';
        return `- [${dStr}] (${h.recordType} — ${h.verificationStatus}) ${h.title}${docStr}: ${h.summary || ''}`;
      });
      sections.push(`Doctor Consultations & Condition History:\n${consultLines.join('\n')}`);
      manualConsults.slice(0, 4).forEach(pushHistoryRef);
    }

    const hasContext = sections.length > 0;
    return {
      summaryText: sections.join('\n\n'),
      referencedRecords: referencedRecords.slice(0, 8),
      contextUsed: {
        healthRecordsCount: healthRecords.length,
        symptomAnalysesCount: symptomAnalyses.length,
        medicalReportsCount: medicalReports.length,
        historyRecordsCount: historyRecords.length,
        schedulesCount: schedules.length,
        hasContext
      }
    };
  } catch (err) {
    console.warn('Unable to load optional user health context:', err.message);
    return {
      summaryText: '',
      referencedRecords: [],
      contextUsed: {
        healthRecordsCount: 0,
        symptomAnalysesCount: 0,
        medicalReportsCount: 0,
        historyRecordsCount: 0,
        schedulesCount: 0,
        hasContext: false
      }
    };
  }
};

/**
 * Format local personal health records block exclusively on the backend (never transmitted to Gemini).
 */
const buildLocalPersonalContextBlock = ({ summaryText, contextUsed, preferredLanguage = 'English' }) => {
  if (!contextUsed?.hasContext || !summaryText) return '';

  if (preferredLanguage === 'Hindi') {
    return (
      `**आपके सहेजे गए HealBuddy रिकॉर्ड से जानकारी (स्थानीय डेटाबेस से, Gemini को नहीं भेजा गया):**\n` +
      `${summaryText}\n` +
      `_नोट: जो मान आपके रिकॉर्ड में नहीं हैं, उनका अनुमान नहीं लगाया जाता है।_`
    );
  }

  if (preferredLanguage === 'Hinglish') {
    return (
      `**Aapke saved HealBuddy records se jaankari (local database se, Gemini ko nahi bheja gaya):**\n` +
      `${summaryText}\n` +
      `_Note: Jo values aapke records mein nahi hain, unhe assume ya guess nahi kiya jata._`
    );
  }

  return (
    `**From your saved HealBuddy records (kept private locally — not sent to Gemini):**\n` +
    `${summaryText}\n` +
    `_Note: Values not present in your saved records are not known and are never assumed._`
  );
};

/**
 * Strip local personal record blocks from prior assistant messages before passing conversation history to Gemini.
 */
const stripLocalRecordSectionForGemini = (content = '') => {
  return content
    .replace(
      /\*\*(?:From your saved HealBuddy records|आपके सहेजे गए HealBuddy रिकॉर्ड से जानकारी|Aapke saved HealBuddy records se jaankari)[\s\S]*?(?:_Note:[^\n]*_|_नोट:[^\n]*_)/gi,
      ''
    )
    .trim();
};

/**
 * Language formatting instructions for Gemini.
 */
const getLanguageDirective = (language) => {
  switch (language) {
    case 'Hindi':
      return 'Respond in clear, natural, empathetic Hindi written in Devanagari script (हिन्दी). Keep medical terms simple and easy to understand.';
    case 'Hinglish':
      return 'Respond in natural, friendly Hinglish (conversational Hindi written in English/Roman script, e.g., "Aapke sawal ka jawab...", "Blood pressure ka matlab..."). Keep it warm, clear, and easy to follow.';
    case 'English':
    default:
      return 'Respond in clear, empathetic, plain English suitable for patients without medical training.';
  }
};

/**
 * Transparent non-AI response when GEMINI_API_KEY is not configured.
 * Explicitly informs the user that AI explanations are unavailable instead of pretending an AI response was generated.
 */
const buildUnconfiguredAssistantReply = ({
  preferredLanguage = 'English',
  contextSummary = '',
  contextUsed = {},
  emergencyInfo
}) => {
  const lines = [];

  if (emergencyInfo?.isEmergency) {
    lines.push(buildEmergencyGuidanceText(preferredLanguage, emergencyInfo.emergencyFlags));
  }

  const localContextBlock = buildLocalPersonalContextBlock({
    summaryText: contextSummary,
    contextUsed,
    preferredLanguage
  });
  if (localContextBlock) {
    lines.push(localContextBlock);
  }

  if (preferredLanguage === 'Hindi') {
    lines.push(
      `**AI व्याख्या उपलब्ध नहीं है:** सर्वर पर Gemini API कुंजी कॉन्फ़िगर नहीं होने के कारण लाइव AI स्वास्थ्य उत्तर वर्तमान में उपलब्ध नहीं हैं। यह एक वास्तविक AI प्रतिक्रिया नहीं है। कृपया सामान्य स्वास्थ्य मार्गदर्शन या व्यक्तिगत प्रश्नों के लिए योग्य चिकित्सक से परामर्श लें।`
    );
  } else if (preferredLanguage === 'Hinglish') {
    lines.push(
      `**AI Explanations Unavailable:** Server par Gemini API key configured na hone ki wajah se abhi live AI health explanations unavailable hain. Yeh koi live AI-generated jawab nahi hai. Kripya health guidance ke liye qualified doctor se consult karein.`
    );
  } else {
    lines.push(
      `**AI Explanations Unavailable:** Live AI health explanations are currently unavailable because \`GEMINI_API_KEY\` is not configured on the server. No AI-generated answer was produced for this question. Please consult a qualified healthcare professional for medical guidance.`
    );
  }

  lines.push(`_${ASSISTANT_DISCLAIMER}_`);
  return lines.join('\n\n');
};

/**
 * Generate a concise conversation title from the user's initial message.
 */
const generateTitleFromMessage = (message = '') => {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Health Conversation';
  if (cleaned.length <= 55) return cleaned;
  return `${cleaned.slice(0, 52).trim()}...`;
};

/**
 * Recognize explicit care-schedule management intents in chat.
 * Requires explicit confirmation before completing or stopping any active schedule.
 */
const handleAssistantScheduleIntent = async (userId, message = '') => {
  const lower = String(message || '').toLowerCase();
  const isScheduleQuery =
    /\b(active schedules?|my schedules?|my reminders?|pause reminders?|pause my schedule|resume my schedule|resume schedule|complete.*schedule|completed.*treatment|mark.*completed|stop reminders?|stop.*schedule|i am recovered|feeling fine now|treatment is complete)\b/i.test(
      lower
    );

  if (!isScheduleQuery || !userId) return null;

  const schedules = await CareSchedule.find({
    userId,
    status: { $in: ['ACTIVE', 'PAUSED', 'DRAFT'] }
  })
    .sort({ updatedAt: -1 })
    .select('-prescription.filePath')
    .lean();

  if (/\b(show|list|what are|view).*(schedules?|reminders?)\b/i.test(lower)) {
    if (schedules.length === 0) {
      return {
        replyText:
          '**Active Care Schedules:** You do not have any active, paused, or draft schedules right now. You can view archived schedules in Health History or create a new schedule in Active Schedules.',
        pendingScheduleAction: null
      };
    }
    const lines = schedules.map(
      (s) =>
        `- **${s.healthProblem}** (${s.status}) — Start: ${new Date(s.startDate).toISOString().slice(0, 10)}, End: ${new Date(s.endDate).toISOString().slice(0, 10)}${s.doctorDetails?.name ? ` • Doctor: ${s.doctorDetails.name}` : ''}`
    );
    return {
      replyText: `**Your Current Care Schedules (${schedules.length}):**\n${lines.join('\n')}`,
      pendingScheduleAction: null
    };
  }

  if (/\bpause\b/i.test(lower)) {
    const active = schedules.filter((s) => s.status === 'ACTIVE');
    if (active.length === 0) {
      return {
        replyText: '**Schedule Update:** No ACTIVE care schedule was found to pause.',
        pendingScheduleAction: null
      };
    }
    if (active.length === 1) {
      await pauseSchedule(userId, active[0]._id, 'Paused via AI Health Assistant');
      return {
        replyText: `**Schedule Paused:** "${active[0].healthProblem}" has been paused and its pending future reminders have been cancelled. You can resume it anytime from Active Schedules or by asking me to resume.`,
        pendingScheduleAction: null
      };
    }
    return {
      replyText: `**Multiple Active Schedules Found:** Please open Active Schedules to choose which schedule to pause:\n${active.map((s) => `- ${s.healthProblem}`).join('\n')}`,
      pendingScheduleAction: null
    };
  }

  if (/\bresume\b/i.test(lower)) {
    const paused = schedules.filter((s) => s.status === 'PAUSED');
    if (paused.length === 0) {
      return {
        replyText: '**Schedule Update:** No PAUSED care schedule was found to resume.',
        pendingScheduleAction: null
      };
    }
    if (paused.length === 1) {
      await resumeSchedule(userId, paused[0]._id);
      return {
        replyText: `**Schedule Resumed:** "${paused[0].healthProblem}" is now ACTIVE again and upcoming reminders have been scheduled.`,
        pendingScheduleAction: null
      };
    }
    return {
      replyText: `**Multiple Paused Schedules Found:** Please open Active Schedules to choose which schedule to resume:\n${paused.map((s) => `- ${s.healthProblem}`).join('\n')}`,
      pendingScheduleAction: null
    };
  }

  if (/\b(complete|completed|recovered|feeling fine|stop)\b/i.test(lower)) {
    const candidates = schedules.filter((s) => ['ACTIVE', 'PAUSED'].includes(s.status));
    if (candidates.length === 0) {
      return {
        replyText: '**Schedule Update:** There are no active or paused care schedules to complete or stop.',
        pendingScheduleAction: null
      };
    }
    const target = candidates[0];
    const targetStatus = /\bstop\b/i.test(lower) && !/\b(complete|completed|recovered)\b/i.test(lower)
      ? 'STOPPED'
      : 'COMPLETED';
    return {
      replyText: `**Confirmation Required Before ${targetStatus === 'COMPLETED' ? 'Completing' : 'Stopping'} Schedule:** Please confirm below if you want to mark "${target.healthProblem}" (${target.status}) as **${targetStatus}**. This will cancel all future reminders and archive the schedule into Permanent Health History.`,
      pendingScheduleAction: {
        scheduleId: target._id,
        healthProblem: target.healthProblem,
        currentStatus: target.status,
        targetStatus,
        prompt: `Confirm marking "${target.healthProblem}" as ${targetStatus}`
      }
    };
  }

  return null;
};

const shouldTriggerNewProblemHistoryAnalysis = (message = '') => {
  const lower = String(message || '').toLowerCase();
  return /\b(similar to|connected to|previous|fever|headache|cough|pain|dizzy|dizziness|nausea|rash|fatigue|shortness of breath|symptom|having |i feel |experiencing )\b/i.test(
    lower
  );
};

/**
 * Main AI Health Assistant chat generator using Google Gemini API.
 * Strictly prohibits sending PII or personal health records to Gemini.
 */
const generateAssistantResponse = async ({
  message,
  conversationHistory = [],
  preferredLanguage = 'English',
  userId,
  includeHealthContext = true
}) => {
  const emergencyInfo = detectAssistantEmergency(message);

  // Check schedule management intents first (with strict confirmation gate for COMPLETED/STOPPED)
  const scheduleActionOutcome = await handleAssistantScheduleIntent(userId, message);
  if (scheduleActionOutcome) {
    return {
      reply: `${scheduleActionOutcome.replyText}\n\n_${ASSISTANT_DISCLAIMER}_`,
      emergencyInfo,
      contextUsed: { hasContext: true, schedulesCount: 1 },
      referencedRecords: [],
      historicalAnalysis: null,
      pendingScheduleAction: scheduleActionOutcome.pendingScheduleAction || null,
      isFallback: false,
      aiConfigured: isGeminiConfigured()
    };
  }

  // Fetch longitudinal user-owned health context strictly locally (NEVER sent to Gemini)
  const { summaryText, contextUsed, referencedRecords } = includeHealthContext
    ? await fetchMinimalUserHealthContext(userId, message)
    : {
        summaryText: '',
        referencedRecords: [],
        contextUsed: {
          healthRecordsCount: 0,
          symptomAnalysesCount: 0,
          medicalReportsCount: 0,
          historyRecordsCount: 0,
          schedulesCount: 0,
          hasContext: false
        }
      };

  let historicalAnalysis = null;
  if (includeHealthContext && userId && shouldTriggerNewProblemHistoryAnalysis(message)) {
    try {
      historicalAnalysis = await analyzeWithHistory({
        userId,
        triggerSource: 'health_assistant',
        currentConcern: message.slice(0, 300),
        preferredLanguage
      });
    } catch (histErr) {
      console.warn('Assistant longitudinal historical check failed:', histErr.message);
    }
  }

  const localContextBlock = buildLocalPersonalContextBlock({
    summaryText,
    contextUsed,
    preferredLanguage
  });

  const apiKey = getGeminiApiKey();

  // Transparently inform user when Gemini API is not configured
  if (!isGeminiConfigured()) {
    console.warn('GEMINI_API_KEY is not configured in backend/.env. Returning transparent unavailable notice.');
    const reply = buildUnconfiguredAssistantReply({
      preferredLanguage,
      contextSummary: summaryText,
      contextUsed,
      emergencyInfo
    });
    return {
      reply,
      emergencyInfo,
      contextUsed,
      referencedRecords,
      historicalAnalysis,
      pendingScheduleAction: null,
      isFallback: true,
      aiConfigured: false
    };
  }

  const languageDirective = getLanguageDirective(preferredLanguage);

  // NOTE: Zero personal health records, vitals, report names, or PII are included in systemPrompt or contents.
  const systemPrompt = `
You are HealBuddy AI Health Assistant, an empathetic, educational healthcare companion.

LANGUAGE REQUIREMENT:
- ${languageDirective}

STRICT MEDICAL SAFETY RULES:
1. Provide ONLY general educational health information and plain-language explanations. NEVER provide a medical diagnosis.
2. NEVER prescribe medicines, specific drug names as treatment recommendations, or medication dosages.
3. NEVER recommend starting, stopping, or changing any prescribed medication.
4. Always encourage consulting a qualified healthcare professional when symptoms persist, worsen, or require personal clinical evaluation.
5. Clearly explain medical uncertainty and individual variation.
6. NEVER claim or guarantee that a user is completely healthy.
7. EMERGENCY HANDLING: If the user describes chest pain, severe breathing difficulty, fainting/unconsciousness, stroke symptoms (face drooping, slurred speech, one-sided weakness), heavy bleeding, or acute crisis, urgently advise immediate emergency medical care (e.g., calling 112 in India or going to the nearest emergency room).
8. Do NOT ask for personally identifiable information (full name, phone number, email, address).
9. Start your general educational answer with a clear heading matching the language (e.g. "**General health information (for educational purposes):**" or localized equivalent).

End with a brief reminder that HealBuddy AI provides health information for educational purposes and does not replace professional medical advice.
`.trim();

  // Build multi-turn conversation payload with any local record sections stripped
  const recentHistory = (conversationHistory || [])
    .slice(-10)
    .map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: stripLocalRecordSectionForGemini(msg.content) }]
    }))
    .filter((m) => m.parts[0].text.length > 0);

  const contents = [
    ...recentHistory,
    {
      role: 'user',
      parts: [{ text: message }]
    }
  ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const url = getGeminiEndpoint();

    const response = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(apiKey),
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          temperature: 0.3,
          topP: 0.85,
          maxOutputTokens: 1024
        }
      })
    });

    clearTimeout(timeoutId);

    if (response.status === 429) {
      const rateLimitErr = new Error(
        'AI Health Assistant is temporarily busy due to rate limits. Please wait a moment and try again.'
      );
      rateLimitErr.statusCode = 429;
      rateLimitErr.code = 'RATE_LIMITED';
      throw rateLimitErr;
    }

    if (!response.ok) {
      const errText = redactApiKeyInText(await response.text().catch(() => ''));
      console.error(`Gemini Assistant API error (${response.status}):`, errText);
      const serviceErr = new Error(
        'AI Health Assistant is temporarily unavailable. Please try again in a moment.'
      );
      serviceErr.statusCode = 503;
      serviceErr.code = 'AI_UNAVAILABLE';
      throw serviceErr;
    }

    const data = await response.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!candidateText) {
      const emptyErr = new Error(
        'Received an empty response from the AI service. Please try rephrasing your question.'
      );
      emptyErr.statusCode = 502;
      emptyErr.code = 'AI_EMPTY_RESPONSE';
      throw emptyErr;
    }

    // Assemble final response clearly separating local HealBuddy records from Gemini's general educational text
    const sections = [];
    if (emergencyInfo.isEmergency && !/112|emergency/i.test(candidateText)) {
      sections.push(buildEmergencyGuidanceText(preferredLanguage, emergencyInfo.emergencyFlags));
    }
    if (localContextBlock) {
      sections.push(localContextBlock);
    }
    if (historicalAnalysis) {
      const haHeader = `**Historical Health Comparison (${historicalAnalysis.status.replace(/_/g, ' ')}):**`;
      const haLines = (historicalAnalysis.possiblePatterns || []).slice(0, 3).map((p) => `- ${p}`);
      sections.push(`${haHeader}\n${haLines.join('\n')}`);
    }
    sections.push(candidateText);

    return {
      reply: sections.join('\n\n'),
      emergencyInfo,
      contextUsed,
      referencedRecords,
      historicalAnalysis,
      pendingScheduleAction: null,
      isFallback: false,
      aiConfigured: true
    };
  } catch (error) {
    clearTimeout(timeoutId);

    // CRITICAL SAFETY RULE: Even if Gemini fails during an emergency, still deliver emergency care instructions
    if (emergencyInfo.isEmergency) {
      const parts = [buildEmergencyGuidanceText(preferredLanguage, emergencyInfo.emergencyFlags)];
      if (localContextBlock) parts.push(localContextBlock);
      parts.push(`_${ASSISTANT_DISCLAIMER}_`);
      return {
        reply: parts.join('\n\n'),
        emergencyInfo,
        contextUsed,
        referencedRecords,
        historicalAnalysis,
        pendingScheduleAction: null,
        isFallback: true,
        aiConfigured: isGeminiConfigured()
      };
    }

    if (error.name === 'AbortError') {
      const timeoutErr = new Error(
        'The AI service took too long to respond. Please check your connection and try again.'
      );
      timeoutErr.statusCode = 504;
      timeoutErr.code = 'AI_TIMEOUT';
      throw timeoutErr;
    }

    if (error.statusCode) {
      throw error;
    }

    const networkErr = new Error(
      'Unable to reach the AI Health Assistant service right now. Please try again shortly.'
    );
    networkErr.statusCode = 503;
    networkErr.code = 'AI_UNAVAILABLE';
    throw networkErr;
  }
};

module.exports = {
  ASSISTANT_DISCLAIMER,
  detectAssistantEmergency,
  buildEmergencyGuidanceText,
  fetchMinimalUserHealthContext,
  buildLocalPersonalContextBlock,
  stripLocalRecordSectionForGemini,
  buildUnconfiguredAssistantReply,
  generateTitleFromMessage,
  generateAssistantResponse
};
