const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { historicalAnalysisLimiter } = require('../middleware/rateLimitMiddleware');
const {
  analyzeWithHistory,
  getHealthInsightsDashboard
} = require('../services/historicalAnalysisService');

router.use(protect);

/**
 * @desc    Get aggregated real Health Insights (vitals trends, symptom patterns, report comparisons, historical connections)
 * @route   GET /api/insights
 * @access  Private
 */
router.get('/', async (req, res) => {
  try {
    const data = await getHealthInsightsDashboard(req.user._id);
    return res.status(200).json({ status: 'success', data });
  } catch (error) {
    console.error('Error loading health insights:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve health insights.'
    });
  }
});

/**
 * @desc    Run an explicit longitudinal historical check for a health topic or symptom
 * @route   POST /api/insights/analyze
 * @access  Private (Rate-limited)
 */
router.post('/analyze', historicalAnalysisLimiter, async (req, res) => {
  try {
    const { concern, symptoms = [], preferredLanguage = 'English' } = req.body;
    const cleanConcern = typeof concern === 'string' ? concern.trim() : '';
    const cleanSymptoms = Array.isArray(symptoms)
      ? symptoms.map((s) => String(s || '').trim()).filter(Boolean)
      : [];

    if (!cleanConcern && cleanSymptoms.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Provide a health concern or symptom list to compare against your history.'
      });
    }

    const analysis = await analyzeWithHistory({
      userId: req.user._id,
      triggerSource: 'insights',
      currentConcern: cleanConcern || cleanSymptoms.join(', '),
      symptoms: cleanSymptoms,
      preferredLanguage: ['English', 'Hindi', 'Hinglish'].includes(preferredLanguage)
        ? preferredLanguage
        : 'English'
    });

    return res.status(200).json({ status: 'success', data: analysis });
  } catch (error) {
    console.error('Error running historical insights analysis:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to complete longitudinal health analysis.'
    });
  }
});

module.exports = router;
