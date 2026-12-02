const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  drugCheckLimiter,
  drugSearchLimiter
} = require('../middleware/rateLimitMiddleware');
const {
  checkDrugInteractions,
  searchMedicineNames,
  getDrugCheckHistory,
  getDrugCheckById,
  deleteDrugCheck
} = require('../controllers/drugInteractionController');

// All drug interaction endpoints require authentication
router.use(protect);

// Autocomplete medicine search (rate limited)
router.get('/search', drugSearchLimiter, searchMedicineNames);

// Check interactions across multiple medicines (rate limited)
router.post('/check', drugCheckLimiter, checkDrugInteractions);

// User history endpoints
router.get('/history', getDrugCheckHistory);
router
  .route('/history/:id')
  .get(getDrugCheckById)
  .delete(deleteDrugCheck);

module.exports = router;
