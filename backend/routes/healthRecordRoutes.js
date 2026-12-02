const express = require('express');
const router = express.Router();
const {
  createHealthRecord,
  getHealthRecords,
  getLatestHealthRecord,
  getHealthRecordById,
  updateHealthRecord,
  deleteHealthRecord
} = require('../controllers/healthRecordController');
const { protect } = require('../middleware/authMiddleware');

// All health record routes require authentication
router.use(protect);

// CRUD routes
router.route('/')
  .post(createHealthRecord)
  .get(getHealthRecords);

// Note: /latest MUST be declared before /:id to prevent route shadowing
router.get('/latest', getLatestHealthRecord);

router.route('/:id')
  .get(getHealthRecordById)
  .put(updateHealthRecord)
  .delete(deleteHealthRecord);

module.exports = router;
