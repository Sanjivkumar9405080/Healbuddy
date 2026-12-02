const fs = require('fs');
const { PDFParse } = require('pdf-parse');
const Tesseract = require('tesseract.js');
const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders
} = require('../config/geminiConfig');

// Recognized medical laboratory indicators
const MEDICAL_KEYWORDS = [
  'hemoglobin', 'haemoglobin', 'rbc', 'wbc', 'platelet', 'glucose', 'sugar',
  'fasting', 'postprandial', 'hba1c', 'cholesterol', 'triglyceride', 'hdl',
  'ldl', 'vldl', 'creatinine', 'urea', 'bun', 'bilirubin', 'sgot', 'ast',
  'sgpt', 'alt', 'tsh', 't3', 't4', 'thyroid', 'vitamin', 'calcium', 'sodium',
  'potassium', 'chloride', 'specimen', 'reference', 'range', 'unit', 'biological',
  'pathology', 'laboratory', 'hematology', 'biochemistry', 'urinalysis', 'cbc',
  'serum', 'plasma', 'leukocyte', 'erythrocyte', 'neutrophil', 'lymphocyte'
];

/**
 * Validate that extracted text possesses recognizable medical laboratory characteristics
 */
const validateMedicalReportContent = (text = '') => {
  if (!text || text.trim().length < 25) {
    return {
      isValid: false,
      reason: 'The uploaded file is empty or unreadable.'
    };
  }

  const lowerText = text.toLowerCase();
  const matched = MEDICAL_KEYWORDS.filter((kw) => lowerText.includes(kw));

  // Require at least 2 distinct medical laboratory markers
  if (matched.length < 2) {
    return {
      isValid: false,
      reason: 'The uploaded file does not appear to be a recognized medical lab report. Please upload a clear diagnostic report or lab test results.',
      matchedKeywords: matched
    };
  }

  return {
    isValid: true,
    matchedKeywords: matched
  };
};

/**
 * Fallback to Gemini Multimodal Vision for scanned PDFs, images, or complex scans
 */
const extractWithGeminiVision = async (filePath, mimeType) => {
  const apiKey = getGeminiApiKey();
  if (!isGeminiConfigured()) return '';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const fileBuffer = fs.readFileSync(filePath);
    const base64Data = fileBuffer.toString('base64');

    const prompt = 'Transcribe all medical laboratory parameters, values, units, reference intervals, and doctor notes from this diagnostic report verbatim.';

    const url = getGeminiEndpoint();
    const response = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(apiKey),
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ]
      })
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Gemini vision fallback failed:', err.message);
  }
  return '';
};

/**
 * Extract raw textual content AND OCR confidence metadata from PDF or Image files
 */
const extractReportWithMetadata = async (filePath, mimeType) => {
  let extractedText = '';
  let extractionMethod = 'unknown';
  let ocrConfidence = null;
  let lowConfidence = false;

  if (mimeType === 'application/pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    const parser = new PDFParse({ data: dataBuffer });
    try {
      const pdfResult = await parser.getText();
      extractedText = (pdfResult && typeof pdfResult.text === 'string') ? pdfResult.text : '';
      extractionMethod = 'pdf_text';
    } finally {
      if (typeof parser.destroy === 'function') {
        await parser.destroy().catch(() => {});
      }
    }

    // If PDF has little/no text layer (scanned PDF), attempt Gemini multimodal OCR fallback
    if (!extractedText || extractedText.trim().length < 50) {
      const visionText = await extractWithGeminiVision(filePath, 'application/pdf');
      if (visionText && visionText.trim().length > extractedText.trim().length) {
        extractedText = visionText;
        extractionMethod = 'pdf_vision_fallback';
        lowConfidence = true; // Scanned PDFs always require user verification against printed copy
      }
    }
  } else if (mimeType.startsWith('image/')) {
    // Primary OCR with Tesseract
    try {
      const result = await Tesseract.recognize(filePath, 'eng', {
        logger: () => {}
      });
      extractedText = result.data.text || '';
      ocrConfidence = typeof result.data.confidence === 'number' ? Math.round(result.data.confidence) : null;
      extractionMethod = 'tesseract_ocr';
      if (ocrConfidence === null || ocrConfidence < 75) {
        lowConfidence = true;
      }
    } catch (ocrErr) {
      console.warn('Tesseract OCR error:', ocrErr.message);
      lowConfidence = true;
    }

    // If OCR yielded insufficient text, attempt Gemini Vision fallback
    if (!extractedText || extractedText.trim().length < 50) {
      const visionText = await extractWithGeminiVision(filePath, mimeType);
      if (visionText) {
        extractedText = visionText;
        extractionMethod = 'image_vision_fallback';
        lowConfidence = true;
      }
    }
  } else {
    throw new Error('Unsupported file format. Please upload a PDF, JPG, or PNG.');
  }

  return {
    extractedText: extractedText.trim(),
    extractionMethod,
    ocrConfidence,
    lowConfidence
  };
};

/**
 * Backward-compatible string-only extractor
 */
const extractTextFromFile = async (filePath, mimeType) => {
  const result = await extractReportWithMetadata(filePath, mimeType);
  return result.extractedText;
};

/**
 * Apply OCR accuracy safeguards to extracted parameters:
 * - Never replace values with AI guesses.
 * - Flag uncertain numeric readings, low-confidence OCR, or missing reference/unit metadata.
 */
const applyOcrAccuracySafeguards = (parameters = [], rawText = '', ocrMeta = {}) => {
  const safeText = String(rawText || '');
  const isScanOrLowConf =
    Boolean(ocrMeta.lowConfidence) ||
    ocrMeta.extractionMethod === 'tesseract_ocr' ||
    ocrMeta.extractionMethod === 'pdf_vision_fallback' ||
    ocrMeta.extractionMethod === 'image_vision_fallback';

  const safeguarded = (Array.isArray(parameters) ? parameters : []).map((param) => {
    const valStr = String(param.value || '').trim();
    const numericToken = valStr.replace(/,/g, '');
    const reasons = [];

    // 1. Check whether the exact extracted numeric value appears verbatim in raw OCR text
    if (numericToken && !safeText.replace(/,/g, '').includes(numericToken)) {
      reasons.push('Numeric value not matched verbatim in raw OCR text');
    }

    // 2. Check OCR confidence / scanned source
    if (ocrMeta.lowConfidence) {
      reasons.push(
        ocrMeta.ocrConfidence != null
          ? `Low OCR confidence (${ocrMeta.ocrConfidence}%)`
          : 'Extracted from scanned image/PDF'
      );
    } else if (isScanOrLowConf) {
      reasons.push('Extracted via optical character recognition');
    }

    // 3. Check missing units or missing printed reference range
    if (!param.unit || param.unit === 'Standard') {
      reasons.push('Unit missing or standardized');
    }
    if (!param.referenceRange || param.referenceRange === 'Not provided on report') {
      reasons.push('Reference range not found on report');
    }

    const flagged = Boolean(param.flaggedForReview) || reasons.length > 0;
    return {
      ...param,
      flaggedForReview: flagged,
      reviewReason: reasons.join('; '),
      userVerified: false
    };
  });

  return {
    parameters: safeguarded,
    requiresUserVerification: true
  };
};

/**
 * Deterministically evaluate a value against a printed numeric range ("low - high")
 */
const evaluateParameterRangeStatus = (value = '', referenceRange = '') => {
  if (!referenceRange || !referenceRange.includes('-')) {
    return 'Unable to determine';
  }
  const parts = referenceRange.split('-').map((n) => parseFloat(n.replace(/,/g, '').trim()));
  const numVal = parseFloat(String(value).replace(/,/g, '').trim());
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1]) || Number.isNaN(numVal)) {
    return 'Unable to determine';
  }
  if (numVal < parts[0]) return 'Below range';
  if (numVal > parts[1]) return 'Above range';
  return 'Within range';
};

/**
 * Safe local file deletion helper
 */
const deleteLocalFile = (filePath) => {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error('Error deleting local file:', filePath, err.message);
  }
};

module.exports = {
  extractTextFromFile,
  extractReportWithMetadata,
  validateMedicalReportContent,
  applyOcrAccuracySafeguards,
  evaluateParameterRangeStatus,
  deleteLocalFile
};
