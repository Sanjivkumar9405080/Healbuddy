const express = require('express');
const router = express.Router();
const {
  analyzeSymptoms,
  getSymptomHistory,
  getSymptomAnalysisById,
  deleteSymptomAnalysis
} = require('../controllers/symptomController');
const { protect } = require('../middleware/authMiddleware');

// All symptom routes require authentication
router.use(protect);

// Analyze symptoms
router.post('/analyze', analyzeSymptoms);

// History operations
router.get('/history', getSymptomHistory);
router.route('/history/:id')
  .get(getSymptomAnalysisById)
  .delete(deleteSymptomAnalysis);

module.exports = router;
