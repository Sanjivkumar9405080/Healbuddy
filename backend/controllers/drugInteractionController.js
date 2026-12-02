const mongoose = require('mongoose');
const DrugInteractionCheck = require('../models/DrugInteractionCheck');
const {
  validateAndSanitizeMedicines,
  analyzeDrugInteractions,
  searchMedicines
} = require('../services/drugInteractionService');

const ALLOWED_LANGUAGES = ['English', 'Hindi', 'Hinglish'];

/**
 * @desc    Check potential interactions across 2-15 medicines
 * @route   POST /api/drug-interactions/check
 * @access  Private
 */
const checkDrugInteractions = async (req, res) => {
  try {
    const {
      medicines,
      preferredLanguage = 'English',
      additionalInfo = ''
    } = req.body;

    // 1. Validate & sanitize medicine list
    const validation = validateAndSanitizeMedicines(medicines, additionalInfo);
    if (!validation.isValid) {
      return res.status(400).json({
        status: 'error',
        message: validation.message
      });
    }

    const language = ALLOWED_LANGUAGES.includes(preferredLanguage)
      ? preferredLanguage
      : 'English';

    // 2. Execute regulatory label lookup + AI educational review
    const { analysis, sourceType } = await analyzeDrugInteractions({
      medicines: validation.medicines,
      additionalInfo: validation.additionalInfo,
      preferredLanguage: language
    });

    // 3. Persist check to MongoDB under authenticated user
    const savedCheck = await DrugInteractionCheck.create({
      userId: req.user._id,
      medicines: validation.medicines,
      additionalInfo: validation.additionalInfo,
      preferredLanguage: language,
      sourceType,
      analysis
    });

    return res.status(201).json({
      status: 'success',
      data: savedCheck
    });
  } catch (error) {
    console.error('Drug interaction check error:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: 'error',
      code: error.code || 'DRUG_CHECK_ERROR',
      message:
        error.message ||
        'An unexpected error occurred while checking drug interactions. Please consult a pharmacist.'
    });
  }
};

/**
 * @desc    Search medicine autocomplete suggestions (Catalog + RxNorm)
 * @route   GET /api/drug-interactions/search
 * @access  Private
 */
const searchMedicineNames = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const suggestions = await searchMedicines(q);
    return res.status(200).json({
      status: 'success',
      results: suggestions.length,
      data: suggestions
    });
  } catch (error) {
    console.error('Medicine search error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to search medicine suggestions.'
    });
  }
};

/**
 * @desc    Get user's drug interaction check history
 * @route   GET /api/drug-interactions/history
 * @access  Private
 */
const getDrugCheckHistory = async (req, res) => {
  try {
    const history = await DrugInteractionCheck.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({
      status: 'success',
      results: history.length,
      data: history
    });
  } catch (error) {
    console.error('Error fetching drug check history:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve drug interaction history.'
    });
  }
};

/**
 * @desc    Get single drug interaction check by ID (user-isolated)
 * @route   GET /api/drug-interactions/history/:id
 * @access  Private
 */
const getDrugCheckById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid check ID format.'
      });
    }

    const record = await DrugInteractionCheck.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).lean();

    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: 'Drug interaction check not found.'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: record
    });
  } catch (error) {
    console.error('Error fetching drug check by ID:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve drug interaction check details.'
    });
  }
};

/**
 * @desc    Delete a drug interaction check by ID (user-isolated)
 * @route   DELETE /api/drug-interactions/history/:id
 * @access  Private
 */
const deleteDrugCheck = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid check ID format.'
      });
    }

    const deleted = await DrugInteractionCheck.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Drug interaction check not found or you are not authorized to delete it.'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Drug interaction check deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting drug check:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete drug interaction check.'
    });
  }
};

module.exports = {
  checkDrugInteractions,
  searchMedicineNames,
  getDrugCheckHistory,
  getDrugCheckById,
  deleteDrugCheck
};
