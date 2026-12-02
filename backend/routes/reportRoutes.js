const express = require('express');
const router = express.Router();
const upload = require('../middleware/uploadMiddleware');
const { protect } = require('../middleware/authMiddleware');
const {
  uploadAndAnalyzeReport,
  getReports,
  getReportById,
  deleteReport,
  verifyReportParameters,
  downloadReportFile
} = require('../controllers/reportController');

// Multer error handling wrapper
const uploadMiddlewareWrapper = (req, res, next) => {
  upload.single('reportFile')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          status: 'error',
          message: 'File size exceeds the 10MB limit. Please upload a smaller file.'
        });
      }
      return res.status(400).json({
        status: 'error',
        message: err.message || 'Error occurred during file upload.'
      });
    }
    next();
  });
};

// All report routes require user authentication
router.use(protect);

// Upload and analyze medical report
router.post('/upload', uploadMiddlewareWrapper, uploadAndAnalyzeReport);

// Retrieve all reports for the user
router.get('/', getReports);

// Retrieve single report details
router.get('/:id', getReportById);

// Retrieve preserved original report file (JWT & ownership protected)
router.get('/:id/file', downloadReportFile);

// Verify or correct extracted parameter values
router.patch('/:id/verify-parameters', verifyReportParameters);

// Delete report
router.delete('/:id', deleteReport);

module.exports = router;
