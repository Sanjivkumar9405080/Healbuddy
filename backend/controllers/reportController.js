const fs = require('fs');
const mongoose = require('mongoose');
const MedicalReport = require('../models/MedicalReport');
const ocrService = require('../services/ocrService');
const reportAnalysisService = require('../services/reportAnalysisService');
const {
  resolveSafeUploadPath,
  moveFileToPrivateStorage,
  streamPrivateFile
} = require('../services/privateStorageService');
const {
  syncMedicalReportToHistory,
  markHistorySourceDeleted
} = require('../services/healthHistoryService');
const { analyzeWithHistory } = require('../services/historicalAnalysisService');

/**
 * @desc    Upload, extract OCR, analyze medical report with Gemini AI, and save
 * @route   POST /api/reports/upload
 * @access  Private
 */
const uploadAndAnalyzeReport = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      status: 'error',
      message: 'Please provide a medical report file (PDF, JPG, or PNG).'
    });
  }

  const filePath = req.file.path;

  try {
    const { reportType = 'Other', preferredLanguage = 'English', customReportName } = req.body;
    const finalReportName = (customReportName && customReportName.trim()) 
      ? customReportName.trim() 
      : req.file.originalname;

    // 1. Extract text + OCR confidence metadata from uploaded document (PDF/Image)
    let ocrMeta = null;
    try {
      ocrMeta = await ocrService.extractReportWithMetadata(filePath, req.file.mimetype);
    } catch (ocrErr) {
      ocrService.deleteLocalFile(filePath);
      return res.status(422).json({
        status: 'error',
        message: `Failed to read document: ${ocrErr.message}`
      });
    }

    const extractedText = ocrMeta.extractedText || '';

    // 2. Validate medical laboratory characteristics
    const validation = ocrService.validateMedicalReportContent(extractedText);
    if (!validation.isValid) {
      ocrService.deleteLocalFile(filePath);
      return res.status(422).json({
        status: 'error',
        message: validation.reason,
        isMedicalReport: false
      });
    }

    // 3. Analyze report using Gemini AI (with deterministic fallback)
    const analysisResult = await reportAnalysisService.analyzeMedicalReportWithGemini(
      extractedText,
      reportType,
      preferredLanguage
    );

    // 3b. Apply OCR accuracy safeguards (flag uncertain/low-confidence readings; never invent values)
    const { parameters: safeguardedParams, requiresUserVerification } =
      ocrService.applyOcrAccuracySafeguards(analysisResult.parameters || [], extractedText, ocrMeta);

    // 4. Preserve original document in private user-scoped storage (never publicly served)
    const privateRelativePath = moveFileToPrivateStorage(
      filePath,
      req.user._id,
      req.file.filename
    );

    // 5. Save analysis + preserved raw OCR text + extraction metadata to MongoDB
    const newReport = new MedicalReport({
      userId: req.user._id,
      reportName: finalReportName,
      reportType,
      fileOriginalName: req.file.originalname,
      fileMimeType: req.file.mimetype,
      fileSize: req.file.size,
      filePath: privateRelativePath,
      originalDocumentPreserved: true,
      preferredLanguage: preferredLanguage === 'Hindi' ? 'Hindi' : 'English',
      extractedParameters: safeguardedParams,
      rawExtractedText: extractedText.slice(0, 15000),
      extractionMetadata: {
        method: ocrMeta.extractionMethod,
        ocrConfidence: ocrMeta.ocrConfidence,
        lowConfidence: ocrMeta.lowConfidence,
        requiresUserVerification
      },
      aiAnalysis: analysisResult.analysis,
      uploadedAt: new Date()
    });

    const savedReport = await newReport.save();

    await syncMedicalReportToHistory(savedReport).catch((err) => {
      console.warn('Health history sync failed on report upload:', err.message);
    });

    let historicalAnalysis = null;
    try {
      historicalAnalysis = await analyzeWithHistory({
        userId: req.user._id,
        triggerSource: 'medical_reports',
        triggerRecordId: savedReport._id,
        currentConcern: `${savedReport.reportType} Report: ${savedReport.reportName}`,
        report: savedReport.toObject(),
        preferredLanguage: savedReport.preferredLanguage === 'Hindi' ? 'Hindi' : 'English'
      });
    } catch (histErr) {
      console.warn('Historical report comparison failed:', histErr.message);
    }

    return res.status(201).json({
      status: 'success',
      message: 'Medical report analyzed successfully',
      data: savedReport,
      historicalAnalysis
    });
  } catch (error) {
    // Ensure uploaded file is deleted even if unexpected error happens
    ocrService.deleteLocalFile(filePath);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({
        status: 'error',
        message: messages.join('. ')
      });
    }
    console.error('Report upload & analysis error:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred while processing the medical report.'
    });
  }
};

/**
 * @desc    Get all medical reports for the logged-in user
 * @route   GET /api/reports
 * @access  Private
 */
const getReports = async (req, res) => {
  try {
    const { reportType } = req.query;
    const filter = { userId: req.user._id };

    if (reportType && reportType !== 'All') {
      filter.reportType = reportType;
    }

    const reports = await MedicalReport.find(filter)
      .sort({ uploadedAt: -1 })
      .select('-filePath')
      .lean();

    return res.status(200).json({
      status: 'success',
      results: reports.length,
      data: reports
    });
  } catch (error) {
    console.error('Error fetching medical reports:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve medical reports.'
    });
  }
};

/**
 * @desc    Get single medical report by ID
 * @route   GET /api/reports/:id
 * @access  Private
 */
const getReportById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid medical report ID format.'
      });
    }

    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'Medical report not found.'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: report
    });
  } catch (error) {
    console.error('Error fetching report by ID:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve the medical report details.'
    });
  }
};

/**
 * @desc    Delete a medical report
 * @route   DELETE /api/reports/:id
 * @access  Private
 */
const deleteReport = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid medical report ID format.'
      });
    }

    const report = await MedicalReport.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'Medical report not found or you are not authorized to delete it.'
      });
    }

    // Unlink if local file was kept safely inside uploads directory
    if (report.filePath) {
      const safePath = resolveSafeUploadPath(report.filePath);
      if (safePath) {
        ocrService.deleteLocalFile(safePath);
      }
    }

    await markHistorySourceDeleted({
      userId: req.user._id,
      refModel: 'MedicalReport',
      refId: report._id,
      note: 'Removed from Medical Reports view'
    }).catch((err) => {
      console.warn('Health history source-delete update failed:', err.message);
    });

    return res.status(200).json({
      status: 'success',
      message: 'Medical report deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting report:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete medical report.'
    });
  }
};

/**
 * @desc    Allow user to verify or correct extracted parameter values
 * @route   PATCH /api/reports/:id/verify-parameters
 * @access  Private
 */
const verifyReportParameters = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid medical report ID format.'
      });
    }

    const { parameters } = req.body;
    if (!Array.isArray(parameters)) {
      return res.status(400).json({
        status: 'error',
        message: 'Parameters must be provided as an array.'
      });
    }

    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'Medical report not found.'
      });
    }

    const existingParams = Array.isArray(report.extractedParameters) ? report.extractedParameters : [];

    const sanitizedParams = parameters.map((p, index) => {
      const paramName = typeof p.parameterName === 'string' ? p.parameterName.trim().slice(0, 120) : '';
      const val = typeof p.value === 'string' ? p.value.trim().slice(0, 40) : String(p.value ?? '').trim().slice(0, 40);
      const unit = typeof p.unit === 'string' ? p.unit.trim().slice(0, 40) : '';
      const refRange = typeof p.referenceRange === 'string' && p.referenceRange.trim()
        ? p.referenceRange.trim().slice(0, 80)
        : 'Not provided on report';

      if (!paramName || !val) {
        const err = new Error('Each parameter must include a non-empty parameterName and value.');
        err.status = 400;
        throw err;
      }

      const status = ocrService.evaluateParameterRangeStatus(val, refRange);
      const existingParam = existingParams[index];
      const isConfirmed = p.userVerified === true;

      return {
        parameterName: paramName,
        value: val,
        unit,
        referenceRange: refRange,
        status,
        flaggedForReview: isConfirmed ? false : (existingParam?.flaggedForReview ?? true),
        reviewReason: isConfirmed
          ? ''
          : (existingParam?.reviewReason || 'Pending explicit user confirmation'),
        userVerified: isConfirmed
      };
    });

    const allVerified = sanitizedParams.length > 0 && sanitizedParams.every((p) => p.userVerified === true);

    report.extractedParameters = sanitizedParams;
    if (!report.extractionMetadata) {
      report.extractionMetadata = {};
    }
    report.extractionMetadata.requiresUserVerification = !allVerified;
    report.extractionMetadata.userVerifiedAt = allVerified ? new Date() : null;

    const updated = await report.save();

    await syncMedicalReportToHistory(updated).catch((err) => {
      console.warn('Health history sync failed on parameter verification:', err.message);
    });

    return res.status(200).json({
      status: 'success',
      message: 'Report parameters verified and updated.',
      data: updated
    });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }
    console.error('Error verifying report parameters:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update report parameters.'
    });
  }
};

/**
 * @desc    Stream/download preserved original medical report document (owner-verified)
 * @route   GET /api/reports/:id/file
 * @access  Private
 */
const downloadReportFile = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid medical report ID format.'
      });
    }

    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).lean();

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'Medical report not found.'
      });
    }

    return streamPrivateFile(res, {
      filePath: report.filePath,
      fileMimeType: report.fileMimeType,
      fileOriginalName: report.fileOriginalName || 'medical-report',
      download: req.query.download === '1' || req.query.download === 'true'
    });
  } catch (error) {
    console.error('Error streaming report file:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve original medical report file.'
    });
  }
};

module.exports = {
  uploadAndAnalyzeReport,
  getReports,
  getReportById,
  deleteReport,
  verifyReportParameters,
  downloadReportFile
};
