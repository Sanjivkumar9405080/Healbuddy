const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { doctorPdfLimiter } = require('../middleware/rateLimitMiddleware');
const {
  previewDoctorReportScope,
  exportDoctorReportPdf
} = require('../controllers/doctorReportController');

router.use(protect);

router.post('/preview', previewDoctorReportScope);
router.post('/export-pdf', doctorPdfLimiter, exportDoctorReportPdf);

module.exports = router;
