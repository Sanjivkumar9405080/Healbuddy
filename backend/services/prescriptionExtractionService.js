const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

const VALID_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Normalize explicit HH:mm times from text or array; never invents default times if unprinted.
 */
const extractExplicitTimes = (timesInput) => {
  if (!Array.isArray(timesInput)) return [];
  return timesInput
    .map((t) => String(t || '').trim())
    .filter((t) => VALID_TIME_RE.test(t));
};

/**
 * Deterministic fallback parser for explicitly printed prescription lines.
 * Never fabricates missing medications, strengths, dosages, frequencies, or durations.
 */
const parsePrescriptionDeterministic = (text = '') => {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let doctorName = '';
  let healthProblem = '';
  const activities = [];

  for (const line of lines) {
    if (!doctorName && /^dr\.?\s+/i.test(line)) {
      doctorName = line.slice(0, 120);
      continue;
    }
    if (!healthProblem && /^(?:diagnosis|condition|indication|problem)\s*[:\-]/i.test(line)) {
      healthProblem = line.replace(/^(?:diagnosis|condition|indication|problem)\s*[:\-]\s*/i, '').slice(0, 200);
      continue;
    }

    const medMatch = line.match(
      /^(?:rx\s*[:\-]?\s*|\d+[.)]\s*)?([A-Za-z][A-Za-z0-9\s\-]{1,60}?)(?:\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)))?(?:\s*[-–:|]\s*(.+))?$/i
    );
    if (
      medMatch &&
      /(mg|mcg|ml|tab|cap|once|twice|thrice|daily|bd|od|tds|hs|after|before)/i.test(line)
    ) {
      const timeMatches = line.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g) || [];
      const normalizedTimes = timeMatches.map((tm) => {
        const [h, m] = tm.split(':');
        return `${h.padStart(2, '0')}:${m}`;
      });

      activities.push({
        activityType: 'MEDICINE',
        medicineName: medMatch[1].trim().slice(0, 150),
        strength: (medMatch[2] || '').trim().slice(0, 80),
        dosage: '',
        frequency: '',
        title: medMatch[1].trim().slice(0, 150),
        instructions: (medMatch[3] || line).trim().slice(0, 1000),
        reminderTimes: normalizedTimes,
        entrySource: 'PRESCRIPTION_EXTRACTED',
        userConfirmed: false
      });
    }
  }

  return {
    doctorName,
    doctorSpecialization: '',
    clinicOrHospital: '',
    healthProblem,
    instructions: lines.slice(0, 6).join('\n').slice(0, 2000),
    activities
  };
};

/**
 * Extract printed prescription items from OCR text using Gemini (when configured),
 * strictly forbidden from inventing unprinted drugs, doses, frequencies, or durations.
 */
const extractPrescriptionDetails = async (extractedText = '') => {
  const cleanText = String(extractedText || '').trim();
  if (!cleanText) {
    return {
      ...parsePrescriptionDeterministic(''),
      extractionSource: 'EMPTY_TEXT'
    };
  }

  if (!isGeminiConfigured()) {
    return {
      ...parsePrescriptionDeterministic(cleanText),
      extractionSource: 'DETERMINISTIC_FALLBACK'
    };
  }

  const prompt = `
Extract ONLY information explicitly printed in the prescription text below.
Return strictly valid JSON with no markdown:
{
  "doctorName": "string or empty string",
  "doctorSpecialization": "string or empty string",
  "clinicOrHospital": "string or empty string",
  "healthProblem": "string or empty string",
  "instructions": "string or empty string",
  "activities": [
    {
      "activityType": "MEDICINE | TEST | FOLLOW_UP_APPOINTMENT | REST | EXERCISE | MONITORING | OTHER",
      "medicineName": "string or empty string",
      "strength": "string or empty string",
      "dosage": "string or empty string",
      "frequency": "string or empty string",
      "title": "short summary of activity",
      "instructions": "verbatim instruction or empty string",
      "reminderTimes": ["HH:mm in 24h ONLY if explicitly printed, else empty array"]
    }
  ]
}

STRICT RULES:
- NEVER invent, guess, or fill in medication names, strengths, dosages, frequencies, or durations not explicitly written in the text.
- Leave missing fields as "" or [].

PRESCRIPTION TEXT:
${cleanText.slice(0, 8000)}
`.trim();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(getGeminiEndpoint(), {
      method: 'POST',
      headers: buildGeminiHeaders(getGeminiApiKey()),
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json'
        }
      })
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = redactApiKeyInText(await response.text().catch(() => ''));
      console.warn(`Prescription extraction Gemini fallback (${response.status}):`, errText);
      return {
        ...parsePrescriptionDeterministic(cleanText),
        extractionSource: 'DETERMINISTIC_FALLBACK'
      };
    }

    const data = await response.json();
    const rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawJsonText);

    const allowedTypes = new Set([
      'MEDICINE',
      'TEST',
      'FOLLOW_UP_APPOINTMENT',
      'REST',
      'EXERCISE',
      'MONITORING',
      'OTHER'
    ]);

    const normalizedActivities = Array.isArray(parsed.activities)
      ? parsed.activities.slice(0, 25).map((act) => ({
          activityType: allowedTypes.has(act?.activityType) ? act.activityType : 'OTHER',
          medicineName: String(act?.medicineName || '').trim().slice(0, 150),
          strength: String(act?.strength || '').trim().slice(0, 80),
          dosage: String(act?.dosage || '').trim().slice(0, 120),
          frequency: String(act?.frequency || '').trim().slice(0, 120),
          title: String(act?.title || act?.medicineName || 'Extracted Instruction')
            .trim()
            .slice(0, 180),
          instructions: String(act?.instructions || '').trim().slice(0, 1000),
          reminderTimes: extractExplicitTimes(act?.reminderTimes),
          entrySource: 'PRESCRIPTION_EXTRACTED',
          userConfirmed: false
        }))
      : [];

    return {
      doctorName: String(parsed.doctorName || '').trim().slice(0, 120),
      doctorSpecialization: String(parsed.doctorSpecialization || '').trim().slice(0, 120),
      clinicOrHospital: String(parsed.clinicOrHospital || '').trim().slice(0, 160),
      healthProblem: String(parsed.healthProblem || '').trim().slice(0, 200),
      instructions: String(parsed.instructions || '').trim().slice(0, 2000),
      activities: normalizedActivities,
      extractionSource: 'GEMINI_EXTRACTION_UNCONFIRMED'
    };
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Prescription extraction fallback triggered:', err.message);
    return {
      ...parsePrescriptionDeterministic(cleanText),
      extractionSource: 'DETERMINISTIC_FALLBACK'
    };
  }
};

module.exports = {
  extractPrescriptionDetails,
  parsePrescriptionDeterministic
};
