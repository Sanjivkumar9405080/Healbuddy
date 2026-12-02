const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getHistory,
  getHistoryDetail,
  createHistoryRecord,
  triggerBackfill,
  exportSelectedHistory,
  getDoctors,
  createDoctor
} = require('../controllers/healthHistoryController');

router.use(protect);

// Specific sub-routes MUST precede /:id
router.get('/doctors', getDoctors);
router.post('/doctors', createDoctor);
router.post('/backfill', triggerBackfill);
router.post('/export', exportSelectedHistory);

router.route('/')
  .get(getHistory)
  .post(createHistoryRecord);

router.get('/:id', getHistoryDetail);

module.exports = router;
