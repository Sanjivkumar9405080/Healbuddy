/**
 * AI Medical Report Analyzer Service
 * 
 * Extracts laboratory parameters, units, and reference ranges from OCR text.
 * Generates plain-language medical explanations in English or Hindi using Gemini AI.
 * Enforces strict medical boundaries (no diagnoses, no prescriptions).
 */

const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

/**
 * Deterministic regex extractor fallback when Gemini API key is not configured
 */
const parseParametersWithRegex = (text) => {
  const commonPatterns = [
    { name: 'Hemoglobin', regex: /(?:hemoglobin|haemoglobin|hb)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'Fasting Blood Glucose', regex: /(?:fasting\s*glucose|fasting\s*blood\s*sugar|fbs)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'HbA1c', regex: /(?:hba1c|glycated\s*hemoglobin)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'Total Cholesterol', regex: /(?:total\s*cholesterol|cholesterol\s*total)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'Triglycerides', regex: /(?:triglycerides|triglyceride)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'Serum Creatinine', regex: /(?:serum\s*creatinine|creatinine)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'WBC Count', regex: /(?:total\s*leukocyte\s*count|wbc|white\s*blood\s*cells?)\b[:\s\-]*([0-9,.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9,.]+\s*-\s*[0-9,.]+))?/i },
    { name: 'Platelet Count', regex: /(?:platelets?|platelet\s*count)\b[:\s\-]*([0-9,.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9,.]+\s*-\s*[0-9,.]+))?/i },
    { name: 'TSH', regex: /(?:tsh|thyroid\s*stimulating\s*hormone)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i },
    { name: 'Bilirubin Total', regex: /(?:total\s*bilirubin|bilirubin\s*total)\b[:\s\-]*([0-9.]+)\s*([a-zA-Z\/%]*)[^\n]*?(?:(?:ref|range|interval)?[^\n\d]*([0-9.]+\s*-\s*[0-9.]+))?/i }
  ];

  const extracted = [];

  for (const item of commonPatterns) {
    const match = text.match(item.regex);
    if (match) {
      const val = match[1]?.trim() || '';
      const unit = match[2]?.trim() || '';
      const ref = match[3]?.trim() || 'Not provided on report';

      let status = 'Unable to determine';
      if (ref && ref.includes('-')) {
        const [low, high] = ref.split('-').map(n => parseFloat(n.replace(/,/g, '').trim()));
        const numVal = parseFloat(val.replace(/,/g, '').trim());
        if (!isNaN(low) && !isNaN(high) && !isNaN(numVal)) {
          if (numVal < low) status = 'Below range';
          else if (numVal > high) status = 'Above range';
          else status = 'Within range';
        }
      }

      extracted.push({
        parameterName: item.name,
        value: val,
        unit: unit || 'Standard',
        referenceRange: ref,
        status,
        flaggedForReview: false
      });
    }
  }

  return extracted;
};

/**
 * Generate structured fallback analysis when Gemini API key is missing
 */
const generateFallbackReportAnalysis = (parameters, language = 'English') => {
  const isHindi = language === 'Hindi';
  const abnormal = parameters.filter(p => p.status === 'Above range' || p.status === 'Below range');

  return {
    reportSummary: isHindi
      ? `इस रिपोर्ट में ${parameters.length} परीक्षण मापदंड पाए गए, जिनमें से ${abnormal.length} संदर्भ सीमा से बाहर हैं।`
      : `Extracted ${parameters.length} diagnostic laboratory parameters from the report, with ${abnormal.length} outside the indicated biological reference range.`,
    parameterExplanations: parameters.map(p => ({
      parameterName: p.parameterName,
      plainExplanation: isHindi
        ? `${p.parameterName} शरीर के प्रमुख कार्यों और स्वास्थ्य स्थिति का मूल्यांकन करता है।`
        : `${p.parameterName} is a clinical biomarker evaluating physiological function and metabolic balance.`,
      significanceOfValue: isHindi
        ? `वर्तमान मान ${p.value} ${p.unit} है (${p.status === 'Within range' ? 'सामान्य सीमा के भीतर' : 'चिकित्सकीय समीक्षा योग्य'})।`
        : `Current recorded value is ${p.value} ${p.unit} (${p.status === 'Within range' ? 'within printed reference interval' : 'marked for doctor review'}).`
    })),
    abnormalObservations: abnormal.map(a =>
      isHindi
        ? `${a.parameterName}: ${a.value} ${a.unit} (संदर्भ सीमा: ${a.referenceRange} - ${a.status})`
        : `${a.parameterName} was recorded at ${a.value} ${a.unit} (reference range: ${a.referenceRange} - marked ${a.status})`
    ),
    questionsForDoctor: isHindi
      ? [
          'क्या संदर्भ सीमा से बाहर के मानों के लिए किसी आहार या जीवनशैली परिवर्तन की आवश्यकता है?',
          'क्या इन परिणामों की पुष्टि के लिए पुनः परीक्षण आवश्यक है?',
          'क्या यह परिणाम मेरी वर्तमान दवाओं से प्रभावित हो सकते हैं?'
        ]
      : [
          'Are there any dietary or lifestyle adjustments recommended based on these findings?',
          'Do any values outside reference range warrant follow-up diagnostic monitoring?',
          'Could current medications or fasting status have influenced these specific numbers?'
        ],
    generalHealthGuidance: isHindi
      ? [
          'पर्याप्त पानी पिएं और संतुलित पौष्टिक आहार लें।',
          'नियमित शारीरिक गतिविधि और तनाव प्रबंधन पर ध्यान दें।',
          'अपनी संपूर्ण रिपोर्ट अपने डॉक्टर के साथ व्यक्तिगत परामर्श में साझा करें।'
        ]
      : [
          'Maintain balanced hydration and nutrient-dense whole foods.',
          'Support metabolic health with regular moderate physical activity and sleep hygiene.',
          'Review the complete pathology panel with your healthcare provider for contextual guidance.'
        ],
    disclaimer: isHindi
      ? 'यह विश्लेषण केवल सूचनात्मक और शैक्षणिक सहायता के लिए है। यह कोई चिकित्सा निदान या नुस्खा नहीं है। हमेशा योग्य चिकित्सक से परामर्श लें।'
      : 'This analysis is an informational AI review and does NOT constitute a clinical diagnosis or treatment prescription. Always consult a qualified physician to interpret diagnostic lab work.'
  };
};

/**
 * Main Report Analysis using Gemini AI
 */
const analyzeMedicalReportWithGemini = async (extractedText, reportType, language = 'English') => {
  const apiKey = getGeminiApiKey();

  // If no Gemini API key configured, use deterministic regex parser + fallback
  if (!isGeminiConfigured()) {
    console.warn('GEMINI_API_KEY is not configured in backend/.env. Using deterministic report analysis fallback.');
    const parameters = parseParametersWithRegex(extractedText);
    const analysis = generateFallbackReportAnalysis(parameters, language);
    return { parameters, analysis };
  }

  const isHindi = language === 'Hindi';

  const systemPrompt = `
You are HealBuddy AI, a specialized clinical laboratory report analysis engine.
Your task is to parse raw OCR text from a diagnostic medical report, accurately extract all laboratory parameters, and generate an empathetic, easy-to-understand explanation for the patient in ${isHindi ? 'Hindi (हिन्दी)' : 'English'}.

CRITICAL MEDICAL & EXTRACTION RULES:
1. ONLY extract laboratory parameters explicitly present in the provided text. NEVER invent, hallucinate, or guess missing values.
2. Preserve the EXACT numerical value and original units (e.g., g/dL, mg/dL, %, fl, uIU/mL).
3. Extract the reference range PRINTED ON THE REPORT. Do NOT assume universal reference ranges. If no reference range is printed for a parameter, set referenceRange to "Not provided on report".
4. Determine parameter status strictly against the printed reference range:
   - "Within range"
   - "Above range"
   - "Below range"
   - "Unable to determine" (if reference range was absent or unreadable)
5. Flag "flaggedForReview": true if OCR text was ambiguous, blurred, or difficult to parse with certainty.
6. Plain language explanation:
   - Explain what each parameter means in simple terms.
   - Note values outside the supplied reference range.
   - Suggest relevant, practical questions the patient can ask their doctor.
7. ABSOLUTE CONSTRAINTS:
   - DO NOT provide a medical diagnosis (e.g. do not say "You have diabetes").
   - DO NOT prescribe any medications or dosages.
   - DO NOT advise changing prescribed treatments.
   - State clearly that normal values alone do not guarantee complete health.
8. Output Language: ${isHindi ? 'All explanations, summaries, observations, questions, and guidance MUST be in clear, natural Hindi (हिन्दी).' : 'English'}.
9. You MUST return ONLY valid JSON matching this exact structure:
{
  "parameters": [
    {
      "parameterName": "Name of biomarker",
      "value": "Exact value as string",
      "unit": "Exact unit as string",
      "referenceRange": "Printed reference range or Not provided on report",
      "status": "Within range" | "Above range" | "Below range" | "Unable to determine",
      "flaggedForReview": false
    }
  ],
  "analysis": {
    "reportSummary": "Clear plain language summary of the test findings",
    "parameterExplanations": [
      {
        "parameterName": "Name",
        "plainExplanation": "Simple description of what this measures",
        "significanceOfValue": "Context of patient's result in plain language"
      }
    ],
    "abnormalObservations": ["Bullet observation 1", "Bullet observation 2"],
    "questionsForDoctor": ["Question 1 to ask physician", "Question 2 to ask physician", "Question 3 to ask physician"],
    "generalHealthGuidance": ["Supportive lifestyle/wellness tip 1", "Supportive lifestyle/wellness tip 2"],
    "disclaimer": "This analysis is an informational AI review and does NOT constitute a clinical diagnosis or treatment prescription. Always consult a qualified physician to interpret diagnostic lab work."
  }
}
`;

  const userPrompt = `
Report Category: ${reportType}
Language Requested: ${language}

RAW OCR EXTRACTED TEXT FROM MEDICAL REPORT:
----------------------------------------
${extractedText}
----------------------------------------

Extract all parameters and generate structured analysis JSON.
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
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          topP: 0.8,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) {
      const errText = redactApiKeyInText(await response.text());
      console.error('Gemini Report Analysis API error:', errText);
      const parameters = parseParametersWithRegex(extractedText);
      const analysis = generateFallbackReportAnalysis(parameters, language);
      return { parameters, analysis };
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!candidateText) {
      throw new Error('Empty response from Gemini');
    }

    const cleanJsonText = candidateText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJsonText);

    return {
      parameters: Array.isArray(parsed.parameters) ? parsed.parameters : [],
      analysis: parsed.analysis || generateFallbackReportAnalysis([], language)
    };
  } catch (error) {
    console.error('Gemini report analysis error:', error.message);
    const parameters = parseParametersWithRegex(extractedText);
    const analysis = generateFallbackReportAnalysis(parameters, language);
    return { parameters, analysis };
  }
};

module.exports = {
  analyzeMedicalReportWithGemini,
  parseParametersWithRegex,
  generateFallbackReportAnalysis
};
