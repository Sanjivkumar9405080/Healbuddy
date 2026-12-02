const mongoose = require('mongoose');
const SymptomAnalysis = require('../models/SymptomAnalysis');
const { analyzeSymptomsWithGemini } = require('../services/geminiService');
const {
  syncSymptomAnalysisToHistory,
  markHistorySourceDeleted
} = require('../services/healthHistoryService');
const { analyzeWithHistory } = require('../services/historicalAnalysisService');

const ALLOWED_LANGUAGES = ['English', 'Hindi', 'Hinglish'];

/**
 * @desc    Analyze user symptoms using AI with emergency safety checks
 * @route   POST /api/symptoms/analyze
 * @access  Private
 */
const analyzeSymptoms = async (req, res, next) => {
  try {
    const {
      age,
      sex,
      symptoms,
      duration,
      severity,
      existingConditions,
      currentMedications,
      additionalInfo,
      preferredLanguage
    } = req.body;

    // Validate optional preferredLanguage (default 'English')
    let resolvedLanguage = 'English';
    if (preferredLanguage !== undefined && preferredLanguage !== null && preferredLanguage !== '') {
      if (typeof preferredLanguage !== 'string' || !ALLOWED_LANGUAGES.includes(preferredLanguage.trim())) {
        return res.status(400).json({
          status: 'error',
          message: 'preferredLanguage must be one of: English, Hindi, Hinglish'
        });
      }
      resolvedLanguage = preferredLanguage.trim();
    }

    // Validate symptoms array
    if (!Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide at least one symptom to analyze'
      });
    }

    // Clean symptoms list
    const cleanedSymptoms = symptoms
      .map(s => (typeof s === 'string' ? s.trim() : ''))
      .filter(s => s.length > 0);

    if (cleanedSymptoms.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Symptoms list cannot be empty'
      });
    }

    // Validate optional age
    let parsedAge = null;
    if (age !== undefined && age !== null && age !== '') {
      parsedAge = Number(age);
      if (isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130) {
        return res.status(400).json({
          status: 'error',
          message: 'Please provide a realistic age between 0 and 130'
        });
      }
    }

    const inputData = {
      age: parsedAge,
      sex: typeof sex === 'string' ? sex.trim() : 'Unspecified',
      symptoms: cleanedSymptoms,
      duration: typeof duration === 'string' && duration.trim() ? duration.trim() : 'Not specified',
      severity: ['Mild', 'Moderate', 'Severe'].includes(severity) ? severity : 'Moderate',
      existingConditions: typeof existingConditions === 'string' ? existingConditions.trim() : '',
      currentMedications: typeof currentMedications === 'string' ? currentMedications.trim() : '',
      additionalInfo: typeof additionalInfo === 'string' ? additionalInfo.trim() : '',
      preferredLanguage: resolvedLanguage
    };

    // Execute Gemini analysis & emergency safety check
    const { analysis, emergencyInfo } = await analyzeSymptomsWithGemini(inputData);

    // Persist analysis in MongoDB history for the authenticated user
    const savedRecord = await SymptomAnalysis.create({
      userId: req.user._id,
      age: inputData.age,
      sex: inputData.sex,
      symptoms: inputData.symptoms,
      duration: inputData.duration,
      severity: inputData.severity,
      existingConditions: inputData.existingConditions,
      currentMedications: inputData.currentMedications,
      additionalInfo: inputData.additionalInfo,
      preferredLanguage: inputData.preferredLanguage,
      isEmergency: emergencyInfo.isEmergency,
      emergencyFlags: emergencyInfo.emergencyFlags,
      analysisResult: analysis
    });

    await syncSymptomAnalysisToHistory(savedRecord).catch((err) => {
      console.warn('Health history sync failed on symptom analysis:', err.message);
    });

    let historicalAnalysis = null;
    try {
      historicalAnalysis = await analyzeWithHistory({
        userId: req.user._id,
        triggerSource: 'symptom_analyzer',
        triggerRecordId: savedRecord._id,
        currentConcern: inputData.symptoms.join(', '),
        symptoms: inputData.symptoms,
        existingConditions: inputData.existingConditions,
        preferredLanguage: inputData.preferredLanguage
      });
    } catch (histErr) {
      console.warn('Historical symptom comparison failed:', histErr.message);
    }

    return res.status(201).json({
      status: 'success',
      data: savedRecord,
      historicalAnalysis
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user's symptom analysis history
 * @route   GET /api/symptoms/history
 * @access  Private
 */
const getSymptomHistory = async (req, res, next) => {
  try {
    const history = await SymptomAnalysis.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({
      status: 'success',
      count: history.length,
      data: history
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single symptom analysis record by ID
 * @route   GET /api/symptoms/history/:id
 * @access  Private
 */
const getSymptomAnalysisById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid analysis ID format'
      });
    }

    const record = await SymptomAnalysis.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: 'Symptom analysis record not found'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: record
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete symptom analysis record by ID
 * @route   DELETE /api/symptoms/history/:id
 * @access  Private
 */
const deleteSymptomAnalysis = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid analysis ID format'
      });
    }

    const deleted = await SymptomAnalysis.findOneAndDelete({
      _id: id,
      userId: req.user._id
    });

    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Symptom analysis record not found'
      });
    }

    await markHistorySourceDeleted({
      userId: req.user._id,
      refModel: 'SymptomAnalysis',
      refId: deleted._id,
      note: 'Removed from Symptom Analyzer history view'
    }).catch((err) => {
      console.warn('Health history source-delete update failed:', err.message);
    });

    return res.status(200).json({
      status: 'success',
      message: 'Symptom analysis record deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  analyzeSymptoms,
  getSymptomHistory,
  getSymptomAnalysisById,
  deleteSymptomAnalysis
};
