const mongoose = require('mongoose');
const HealthRecord = require('../models/HealthRecord');
const {
  syncHealthRecordToHistory,
  markHistorySourceDeleted
} = require('../services/healthHistoryService');
const { analyzeWithHistory } = require('../services/historicalAnalysisService');

const shouldRunVitalsHistoryCheck = (record) => {
  if (!record) return false;
  return Boolean(
    record.systolicBP != null ||
      record.diastolicBP != null ||
      record.bloodSugar != null ||
      record.heartRate != null ||
      record.weight != null ||
      record.bodyTemperature != null ||
      (record.notes && record.notes.trim().length > 0)
  );
};

/**
 * Validate that an input is a valid finite number or null/undefined
 */
const parseNumericField = (val, fieldName) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) {
    const err = new Error(`${fieldName} must be a valid number`);
    err.status = 400;
    throw err;
  }
  return num;
};

/**
 * @desc    Create a new health record
 * @route   POST /api/health-records
 * @access  Private
 */
const createHealthRecord = async (req, res, next) => {
  try {
    const {
      systolicBP,
      diastolicBP,
      heartRate,
      bloodSugar,
      weight,
      height,
      bodyTemperature,
      recordedAt,
      notes
    } = req.body;

    // Parse and validate numeric fields
    const parsedData = {
      userId: req.user._id, // Strictly bound to authenticated user
      systolicBP: parseNumericField(systolicBP, 'Systolic blood pressure'),
      diastolicBP: parseNumericField(diastolicBP, 'Diastolic blood pressure'),
      heartRate: parseNumericField(heartRate, 'Heart rate'),
      bloodSugar: parseNumericField(bloodSugar, 'Blood sugar'),
      weight: parseNumericField(weight, 'Weight'),
      height: parseNumericField(height, 'Height'),
      bodyTemperature: parseNumericField(bodyTemperature, 'Body temperature'),
      notes: typeof notes === 'string' ? notes.trim() : ''
    };

    // Parse and validate recordedAt date
    if (recordedAt) {
      const parsedDate = new Date(recordedAt);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid date provided for recordedAt'
        });
      }
      parsedData.recordedAt = parsedDate;
    } else {
      parsedData.recordedAt = new Date();
    }

    // Verify at least one health metric or note is supplied
    const hasAnyMetric = Object.entries(parsedData).some(
      ([key, val]) =>
        key !== 'userId' &&
        key !== 'recordedAt' &&
        val !== null &&
        val !== ''
    );

    if (!hasAnyMetric) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide at least one health biometric or clinical note'
      });
    }

    // Compute BMI if weight and height are present
    if (parsedData.weight && parsedData.height) {
      parsedData.bmi = HealthRecord.computeBMI(parsedData.weight, parsedData.height);
    }

    const record = await HealthRecord.create(parsedData);

    await syncHealthRecordToHistory(record).catch((err) => {
      console.warn('Health history sync failed on record creation:', err.message);
    });

    let historicalAnalysis = null;
    if (shouldRunVitalsHistoryCheck(record)) {
      try {
        const parts = [];
        if (record.systolicBP != null) parts.push(`BP ${record.systolicBP}/${record.diastolicBP}`);
        if (record.bloodSugar != null) parts.push(`Blood Sugar ${record.bloodSugar}`);
        if (record.heartRate != null) parts.push(`Heart Rate ${record.heartRate}`);
        if (record.bodyTemperature != null) parts.push(`Temp ${record.bodyTemperature}C`);
        if (record.notes) parts.push(record.notes);

        historicalAnalysis = await analyzeWithHistory({
          userId: req.user._id,
          triggerSource: 'my_health',
          triggerRecordId: record._id,
          currentConcern: parts.join(', ') || 'Vitals Update',
          healthRecord: record.toObject(),
          preferredLanguage: req.user.preferredLanguage === 'Hindi' || req.user.preferredLanguage === 'Hinglish'
            ? req.user.preferredLanguage
            : 'English'
        });
      } catch (histErr) {
        console.warn('Historical vitals comparison failed:', histErr.message);
      }
    }

    return res.status(201).json({
      status: 'success',
      message: 'Health record saved successfully',
      data: record,
      historicalAnalysis
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        status: 'error',
        message: messages.join('. ')
      });
    }
    next(error);
  }
};

/**
 * @desc    Get all health records for the logged-in user
 * @route   GET /api/health-records
 * @access  Private
 */
const getHealthRecords = async (req, res, next) => {
  try {
    const { startDate, endDate, limit = 100, page = 1 } = req.query;

    const query = { userId: req.user._id };

    // Date range filtering
    if (startDate || endDate) {
      query.recordedAt = {};
      if (startDate) {
        const start = new Date(startDate);
        if (!isNaN(start.getTime())) {
          query.recordedAt.$gte = start;
        }
      }
      if (endDate) {
        const end = new Date(endDate);
        if (!isNaN(end.getTime())) {
          // Include the entire end day if time is omitted
          end.setHours(23, 59, 59, 999);
          query.recordedAt.$lte = end;
        }
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
    const skip = (pageNum - 1) * limitNum;

    const [records, total] = await Promise.all([
      HealthRecord.find(query)
        .sort({ recordedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      HealthRecord.countDocuments(query)
    ]);

    return res.status(200).json({
      status: 'success',
      count: records.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      data: records
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get the latest health record for the logged-in user
 * @route   GET /api/health-records/latest
 * @access  Private
 */
const getLatestHealthRecord = async (req, res, next) => {
  try {
    const latestRecord = await HealthRecord.findOne({ userId: req.user._id })
      .sort({ recordedAt: -1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      data: latestRecord || null
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a specific health record by ID
 * @route   GET /api/health-records/:id
 * @access  Private
 */
const getHealthRecordById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid health record ID format'
      });
    }

    const record = await HealthRecord.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: 'Health record not found'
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
 * @desc    Update an existing health record
 * @route   PUT /api/health-records/:id
 * @access  Private
 */
const updateHealthRecord = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid health record ID format'
      });
    }

    const record = await HealthRecord.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: 'Health record not found'
      });
    }

    const fields = [
      'systolicBP',
      'diastolicBP',
      'heartRate',
      'bloodSugar',
      'weight',
      'height',
      'bodyTemperature',
      'notes'
    ];

    fields.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'notes') {
          record.notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : '';
        } else {
          record[field] = parseNumericField(req.body[field], field);
        }
      }
    });

    if (req.body.recordedAt) {
      const parsedDate = new Date(req.body.recordedAt);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid date provided for recordedAt'
        });
      }
      record.recordedAt = parsedDate;
    }

    // Recalculate BMI based on updated weight/height
    if (record.weight && record.height) {
      record.bmi = HealthRecord.computeBMI(record.weight, record.height);
    } else {
      record.bmi = null;
    }

    await record.save();

    await syncHealthRecordToHistory(record).catch((err) => {
      console.warn('Health history sync failed on record update:', err.message);
    });

    let historicalAnalysis = null;
    if (shouldRunVitalsHistoryCheck(record)) {
      try {
        const parts = [];
        if (record.systolicBP != null) parts.push(`BP ${record.systolicBP}/${record.diastolicBP}`);
        if (record.bloodSugar != null) parts.push(`Blood Sugar ${record.bloodSugar}`);
        if (record.notes) parts.push(record.notes);

        historicalAnalysis = await analyzeWithHistory({
          userId: req.user._id,
          triggerSource: 'my_health',
          triggerRecordId: record._id,
          currentConcern: parts.join(', ') || 'Updated Vitals',
          healthRecord: record.toObject()
        });
      } catch (histErr) {
        console.warn('Historical vitals comparison failed on update:', histErr.message);
      }
    }

    return res.status(200).json({
      status: 'success',
      message: 'Health record updated successfully',
      data: record,
      historicalAnalysis
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        status: 'error',
        message: messages.join('. ')
      });
    }
    next(error);
  }
};

/**
 * @desc    Delete a health record
 * @route   DELETE /api/health-records/:id
 * @access  Private
 */
const deleteHealthRecord = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid health record ID format'
      });
    }

    const result = await HealthRecord.findOneAndDelete({
      _id: id,
      userId: req.user._id
    });

    if (!result) {
      return res.status(404).json({
        status: 'error',
        message: 'Health record not found'
      });
    }

    await markHistorySourceDeleted({
      userId: req.user._id,
      refModel: 'HealthRecord',
      refId: result._id,
      note: 'Original vitals entry removed from My Health'
    }).catch((err) => {
      console.warn('Health history source-delete update failed:', err.message);
    });

    return res.status(200).json({
      status: 'success',
      message: 'Health record deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createHealthRecord,
  getHealthRecords,
  getLatestHealthRecord,
  getHealthRecordById,
  updateHealthRecord,
  deleteHealthRecord
};
