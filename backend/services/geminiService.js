const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

/**
 * Gemini AI Health Symptom Analyzer Service
 *
 * Interacts with Google Gemini REST API using structured JSON schema output.
 * Enforces strict medical boundaries (no prescriptions, no definitive diagnoses).
 * Features an independent multilingual emergency triage safety layer.
 */

// Independent emergency detection layer supporting English, Hindi & Hinglish
const checkEmergencySymptoms = (symptoms = [], additionalInfo = '', preferredLanguage = 'English') => {
  const emergencyKeywords = [
    {
      flag: {
        English: 'Acute chest pain or crushing pressure (Potential Cardiac Event)',
        Hindi: 'सीने में तेज दर्द या भारीपन (संभावित हृदय आपातकाल - तुरंत 112 पर कॉल करें)',
        Hinglish: 'Seene mein tez dard ya pressure (Potential Cardiac Emergency - turant 112 par call karein)'
      },
      patterns: [
        /chest\s*pain/i,
        /pressure\s*in\s*chest/i,
        /angina/i,
        /crushing\s*chest/i,
        /chest\s*tightness/i,
        /seene\s*mein\s*dard/i,
        /chhati\s*mein\s*dard/i,
        /sine\s*me\s*dard/i,
        /सीने\s*में\s*दर्द/,
        /छाती\s*में\s*दर्द/
      ]
    },
    {
      flag: {
        English: 'Severe breathing impairment or respiratory distress',
        Hindi: 'सांस लेने में गंभीर कठिनाई या दम घुटना (तत्काल आपातकालीन सहायता लें)',
        Hinglish: 'Saans lene mein gambhir dikkat (Severe breathing distress - turant emergency care lein)'
      },
      patterns: [
        /shortness\s*of\s*breath/i,
        /difficulty\s*breathing/i,
        /cannot\s*breathe/i,
        /gasping/i,
        /suffocating/i,
        /saans\s*(lene\s*mein|nahi|phool)/i,
        /सांस\s*(लेने\s*में|फूल|नहीं)/,
        /दम\s*घुट/
      ]
    },
    {
      flag: {
        English: 'Sudden neurological deficit, facial drooping, or one-sided weakness (Potential Stroke)',
        Hindi: 'अचानक चेहरे का टेढ़ापन, बोलने में दिक्कत या एक तरफ कमजोरी (संभावित स्ट्रोक)',
        Hinglish: 'Chehra tedha hona, bolne mein dikkat, ya ek taraf kamzori (Potential Stroke)'
      },
      patterns: [
        /sudden\s*weakness/i,
        /facial\s*droop/i,
        /one-?sided\s*(numbness|weakness)/i,
        /slurred\s*speech/i,
        /lakwa/i,
        /लकवा/,
        /chehra\s*tedha/i,
        /bolne\s*mein\s*dikkat/i
      ]
    },
    {
      flag: {
        English: 'Loss of consciousness, syncope, or unresponsiveness',
        Hindi: 'बेहोशी या अचानक गिर जाना (तत्काल चिकित्सा सहायता आवश्यक)',
        Hinglish: 'Behoshi ya chakkar aakar girna (Loss of consciousness)'
      },
      patterns: [
        /loss\s*of\s*consciousness/i,
        /fainted/i,
        /fainting/i,
        /passed\s*out/i,
        /unresponsive/i,
        /unconscious/i,
        /behosh/i,
        /बेहोश/
      ]
    },
    {
      flag: {
        English: 'Severe acute allergic reaction or airway swelling (Anaphylaxis)',
        Hindi: 'गंभीर एलर्जिक प्रतिक्रिया या गले/होंठ में सूजन (एनाफिलेक्सिस)',
        Hinglish: 'Severe allergic reaction ya gale/honth mein sujan'
      },
      patterns: [/anaphylaxis/i, /throat\s*closing/i, /swelling\s*of\s*(lips|tongue|throat)/i, /severe\s*allergic\s*reaction/i]
    },
    {
      flag: {
        English: 'Active hemorrhage or coughing/vomiting blood',
        Hindi: 'अत्यधिक रक्तस्राव या खांसी/उल्टी में खून आना',
        Hinglish: 'Bahut zyada khoon behna ya khansi/ulti mein khoon aana'
      },
      patterns: [/coughing\s*(up\s*)?blood/i, /vomiting\s*blood/i, /hematemesis/i, /khoon\s*ki\s*ulti/i, /खून\s*की\s*उल्टी/]
    },
    {
      flag: {
        English: 'Sudden excruciating thunderclap headache',
        Hindi: 'अचानक अत्यधिक तीव्र सिरदर्द',
        Hinglish: 'Achanak bahut tez asahaniya sir dard'
      },
      patterns: [/thunderclap/i, /worst\s*headache\s*(of\s*my\s*life|ever)/i]
    }
  ];

  const lang = ['English', 'Hindi', 'Hinglish'].includes(preferredLanguage)
    ? preferredLanguage
    : 'English';

  const detectedFlags = [];
  const textToScan = [...symptoms, additionalInfo].join(' ');

  for (const item of emergencyKeywords) {
    if (item.patterns.some((pattern) => pattern.test(textToScan))) {
      detectedFlags.push(item.flag[lang] || item.flag.English);
    }
  }

  return {
    isEmergency: detectedFlags.length > 0,
    emergencyFlags: detectedFlags
  };
};

/**
 * Fallback clinical guidance if Gemini API key is missing or unavailable
 */
const generateFallbackAnalysis = (inputData, emergencyInfo) => {
  const symptomList = inputData.symptoms.join(', ');
  const lang = inputData.preferredLanguage || 'English';

  if (lang === 'Hindi') {
    return {
      symptomSummary: `आपने ${symptomList} लक्षण (${inputData.severity} तीव्रता, अवधि: ${inputData.duration}) दर्ज किए हैं।`,
      possibleCauses: [
        {
          condition: 'सामान्य वायरल या मौसमी प्रतिक्रिया',
          explanation: 'कई सामान्य लक्षण अस्थायी वायरल संक्रमण, थकान या शारीरिक तनाव से उत्पन्न हो सकते हैं।',
          likelihood: 'Possible'
        },
        {
          condition: 'जीवनशैली या निर्जलीकरण संबंधी तनाव',
          explanation: 'पानी की कमी, नींद पूरी न होना या मानसिक तनाव लक्षणों को बढ़ा सकते हैं।',
          likelihood: 'Possible'
        }
      ],
      severityAssessment: {
        level: emergencyInfo.isEmergency ? 'Severe' : inputData.severity,
        reasoning: emergencyInfo.isEmergency
          ? 'आपके विवरण में आपातकालीन चेतावनी संकेत मिले हैं। तत्काल अस्पताल या 112 पर संपर्क करें।'
          : `दर्ज किए गए लक्षणों की गंभीरता ${inputData.severity} बताई गई है।`
      },
      warningSigns: [
        'तेज लगातार बुखार जो आराम और पानी से कम न हो',
        'सांस लेने में कठिनाई या सीने में जकड़न',
        'अचानक चक्कर आना, भ्रम या तरल पदार्थ न ले पाना'
      ],
      selfCare: [
        'शांत और आरामदायक स्थान पर पर्याप्त विश्राम करें',
        'पर्याप्त पानी और इलेक्ट्रोलाइट्स का सेवन बनाए रखें',
        'लक्षण ठीक होने तक भारी शारीरिक परिश्रम से बचें'
      ],
      recommendedNextSteps: emergencyInfo.isEmergency
        ? 'कृपया तुरंत आपातकालीन सेवा 112 (भारत में) / 108 पर कॉल करें या नजदीकी अस्पताल के इमरजेंसी विभाग में जाएं।'
        : 'अगले 24 से 48 घंटों तक अपने लक्षणों पर ध्यान दें। यदि लक्षण बने रहें या बढ़ें तो योग्य डॉक्टर से परामर्श लें।',
      medicalEvaluationAdvisable: emergencyInfo.isEmergency
        ? 'तत्काल आपातकालीन चिकित्सा मूल्यांकन आवश्यक'
        : '48 घंटों से अधिक लक्षण रहने पर डॉक्टर से परामर्श लें।',
      disclaimer:
        'यह विश्लेषण केवल सूचनात्मक AI सहायता है और यह चिकित्सा निदान या दवा का नुस्खा नहीं है। सही जांच के लिए हमेशा योग्य डॉक्टर से सलाह लें।'
    };
  }

  if (lang === 'Hinglish') {
    return {
      symptomSummary: `Aapne ${symptomList} symptoms (${inputData.severity} severity, duration: ${inputData.duration}) report kiye hain.`,
      possibleCauses: [
        {
          condition: 'General Viral ya Seasonal Reaction',
          explanation: 'Kai common symptoms temporary viral response, thakan, ya body stress ki wajah se ho sakte hain.',
          likelihood: 'Possible'
        },
        {
          condition: 'Hydration ya Lifestyle Strain',
          explanation: 'Paani ki kami, kam neend, ya stress in symptoms ko badha sakte hain.',
          likelihood: 'Possible'
        }
      ],
      severityAssessment: {
        level: emergencyInfo.isEmergency ? 'Severe' : inputData.severity,
        reasoning: emergencyInfo.isEmergency
          ? 'Aapke input mein urgent emergency red flags detect hue hain. Turant medical help lein.'
          : `Reported symptoms ki severity ${inputData.severity} note ki gayi hai.`
      },
      warningSigns: [
        'Lagatar tez bukhar jo rest aur fluids se kam na ho',
        'Saans lene mein dikkat ya seene mein pressure',
        'Achanak chakkar aana, confusion, ya paani na pi paana'
      ],
      selfCare: [
        'Shant aur comfortable jagah par proper rest karein',
        'Adequate paani aur electrolytes lete rahein',
        'Symptoms theek hone tak heavy physical activity avoid karein'
      ],
      recommendedNextSteps: emergencyInfo.isEmergency
        ? 'Kripya turant emergency services 112 (India mein) / 108 par call karein ya nazdeeki hospital ke emergency ward mein jayein.'
        : 'Agle 24 se 48 ghanton tak symptoms monitor karein. Agar symptoms badhein ya bane rahein toh doctor se zaroor milein.',
      medicalEvaluationAdvisable: emergencyInfo.isEmergency
        ? 'Immediate Emergency Evaluation Required'
        : '48 ghanton ke baad bhi symptoms rahein toh doctor ko dikhayein.',
      disclaimer:
        'Yeh analysis sirf informational AI guidance hai aur medical diagnosis ya prescription nahi hai. Sahi salah ke liye hamesha qualified doctor se consult karein.'
    };
  }

  return {
    symptomSummary: `You reported ${symptomList} with ${inputData.severity.toLowerCase()} severity lasting ${inputData.duration.toLowerCase()}.`,
    possibleCauses: [
      {
        condition: 'General Systemic or Viral Reaction',
        explanation: 'Many common symptoms arise from temporary viral immune responses, fatigue, or localized irritation.',
        likelihood: 'Possible'
      },
      {
        condition: 'Inflammatory or Lifestyle Strain',
        explanation: 'Dehydration, stress, lack of sleep, or ergonomic strain often exacerbate physical discomfort.',
        likelihood: 'Possible'
      }
    ],
    severityAssessment: {
      level: emergencyInfo.isEmergency ? 'Severe' : inputData.severity,
      reasoning: emergencyInfo.isEmergency
        ? 'Urgent red flag symptoms were detected in your input. Immediate medical assessment is advised.'
        : `Reported symptoms are noted with ${inputData.severity.toLowerCase()} severity.`
    },
    warningSigns: [
      'High persistent fever unresponsive to fluids',
      'Difficulty breathing or chest tightness',
      'Sudden confusion, extreme dizziness, or inability to keep fluids down'
    ],
    selfCare: [
      'Rest in a comfortable, quiet environment',
      'Maintain adequate fluid and electrolyte intake',
      'Avoid strenuous physical exertion until symptoms resolve'
    ],
    recommendedNextSteps: emergencyInfo.isEmergency
      ? 'Please call your local emergency services (e.g. 911 / 112) or go to the nearest emergency department immediately.'
      : 'Monitor your symptoms closely over the next 24 to 48 hours. Schedule an appointment with a licensed healthcare provider if symptoms persist or worsen.',
    medicalEvaluationAdvisable: emergencyInfo.isEmergency
      ? 'Immediate Emergency Evaluation Required'
      : 'Consult a primary care physician if symptoms persist beyond 48 hours.',
    disclaimer:
      'This analysis is AI-assisted informational guidance and NOT a formal medical diagnosis. Always consult a licensed healthcare professional for clinical decisions.'
  };
};

const getSymptomLanguageDirective = (language) => {
  switch (language) {
    case 'Hindi':
      return 'Write ALL string values inside the JSON (symptomSummary, possibleCauses[].condition, possibleCauses[].explanation, severityAssessment.reasoning, warningSigns[], selfCare[], recommendedNextSteps, medicalEvaluationAdvisable, disclaimer) in clear, natural Hindi (Devanagari script - हिन्दी). Keep JSON keys and enum codes ("Possible" | "Less Likely" | "Consider", "Mild" | "Moderate" | "Concerning") exact as specified.';
    case 'Hinglish':
      return 'Write ALL string values inside the JSON (symptomSummary, possibleCauses[].condition, possibleCauses[].explanation, severityAssessment.reasoning, warningSigns[], selfCare[], recommendedNextSteps, medicalEvaluationAdvisable, disclaimer) in clear, friendly Hinglish (conversational Hindi written in Roman/English script). Keep JSON keys and enum codes ("Possible" | "Less Likely" | "Consider", "Mild" | "Moderate" | "Concerning") exact as specified.';
    case 'English':
    default:
      return 'Write all output strings in clear, plain English.';
  }
};

/**
 * Call Google Gemini API to analyze patient symptoms
 */
const analyzeSymptomsWithGemini = async (inputData) => {
  const apiKey = getGeminiApiKey();
  const preferredLanguage = inputData.preferredLanguage || 'English';

  // Run independent deterministic safety layer
  const emergencyInfo = checkEmergencySymptoms(
    inputData.symptoms,
    inputData.additionalInfo,
    preferredLanguage
  );

  // If no API key configured, use clinical fallback safely without crashing
  if (!isGeminiConfigured()) {
    console.warn('GEMINI_API_KEY is not configured in backend/.env. Using structured clinical fallback.');
    return {
      analysis: generateFallbackAnalysis(inputData, emergencyInfo),
      emergencyInfo
    };
  }

  const languageDirective = getSymptomLanguageDirective(preferredLanguage);

  const systemInstruction = `
You are HealBuddy AI, a clinical health symptom analyzer.
Your role is to educate, provide differential possibilities to discuss with a doctor, highlight red flags, and suggest supportive self-care.

LANGUAGE REQUIREMENT:
- ${languageDirective}

STRICT MEDICAL BOUNDARIES:
1. NEVER provide a definitive medical diagnosis. All conditions must be framed as "possibilities to discuss with a physician".
2. NEVER prescribe medicines, specific drugs, or dosages.
3. Suggest only general supportive non-pharmaceutical self-care (hydration, rest, gentle nutrition).
4. Identify when symptoms indicate emergency red flags. If emergency flags are present, advise immediate emergency medical care (such as calling 112 in India or local emergency services).
5. You MUST return ONLY valid JSON matching this exact structure:
{
  "symptomSummary": "concise 1-2 sentence overview of reported symptoms, duration, and patient context",
  "possibleCauses": [
    {
      "condition": "Name of potential condition",
      "explanation": "Clear explanation of how reported symptoms correlate to this possibility",
      "likelihood": "Possible" | "Less Likely" | "Consider"
    }
  ],
  "severityAssessment": {
    "level": "Mild" | "Moderate" | "Concerning",
    "reasoning": "Clinical rationale explaining the assessed severity level"
  },
  "warningSigns": ["specific warning sign 1", "specific warning sign 2", "specific warning sign 3"],
  "selfCare": ["supportive non-drug measure 1", "supportive non-drug measure 2"],
  "recommendedNextSteps": "Clear, actionable guidance on whether to see a doctor and when",
  "medicalEvaluationAdvisable": "Routine checkup | Consult doctor within 24-48 hours | Immediate medical attention advisable (localized if Hindi/Hinglish)",
  "disclaimer": "This analysis is an informational AI assessment and does not constitute a medical diagnosis or treatment plan. Please consult a qualified doctor for medical evaluation."
}
`;

  const userPrompt = `
Analyze the following patient health information:
- Preferred Output Language: ${preferredLanguage}
- Age: ${inputData.age ? inputData.age : 'Not specified'}
- Sex: ${inputData.sex ? inputData.sex : 'Not specified'}
- Primary Symptoms: ${inputData.symptoms.join(', ')}
- Duration: ${inputData.duration ? inputData.duration : 'Not specified'}
- Self-Reported Severity: ${inputData.severity ? inputData.severity : 'Not specified'}
- Existing Health Conditions: ${inputData.existingConditions ? inputData.existingConditions : 'None reported'}
- Current Medications: ${inputData.currentMedications ? inputData.currentMedications : 'None reported'}
- Additional Context / Notes: ${inputData.additionalInfo ? inputData.additionalInfo : 'None'}
- Emergency flags detected by automated triage: ${emergencyInfo.isEmergency ? emergencyInfo.emergencyFlags.join(', ') : 'None'}

Return ONLY the structured JSON response.
`;

  try {
    const url = getGeminiEndpoint();

    const response = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(apiKey),
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemInstruction}\n\n${userPrompt}` }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          topP: 0.8,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) {
      const errorText = redactApiKeyInText(await response.text());
      console.error(`Gemini API error status ${response.status}:`, errorText);
      return {
        analysis: generateFallbackAnalysis(inputData, emergencyInfo),
        emergencyInfo
      };
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!candidateText) {
      throw new Error('Empty response received from Gemini API');
    }

    // Parse JSON safely
    const cleanJsonText = candidateText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedAnalysis = JSON.parse(cleanJsonText);

    return {
      analysis: parsedAnalysis,
      emergencyInfo
    };
  } catch (error) {
    console.error('Gemini integration error:', error.message);
    return {
      analysis: generateFallbackAnalysis(inputData, emergencyInfo),
      emergencyInfo
    };
  }
};

module.exports = {
  checkEmergencySymptoms,
  analyzeSymptomsWithGemini
};
