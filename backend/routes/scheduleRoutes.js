const express = require('express');
const router = express.Router();
const upload = require('../middleware/uploadMiddleware');
const { protect } = require('../middleware/authMiddleware');
const {
  extractPrescriptionToDraft,
  createSchedule,
  getSchedules,
  getScheduleById,
  updateSchedule,
  downloadPrescriptionFile,
  handleActivate,
  handlePause,
  handleResume,
  handleComplete,
  handleStop,
  handleCancel,
  handleCreateCheckIn,
  handleMarkReminderActivity
} = require('../controllers/scheduleController');

const uploadPrescriptionWrapper = (req, res, next) => {
  upload.single('prescriptionFile')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          status: 'error',
          message: 'Prescription file size exceeds the 10MB limit.'
        });
      }
      return res.status(400).json({
        status: 'error',
        message: err.message || 'Error occurred during prescription upload.'
      });
    }
    next();
  });
};

router.use(protect);

// Specific path before /:id
router.post('/prescription/extract', uploadPrescriptionWrapper, extractPrescriptionToDraft);

router.route('/')
  .get(getSchedules)
  .post(createSchedule);

router.route('/:id')
  .get(getScheduleById)
  .put(updateSchedule);

router.get('/:id/prescription-file', downloadPrescriptionFile);
router.post('/:id/activate', handleActivate);
router.post('/:id/pause', handlePause);
router.post('/:id/resume', handleResume);
router.post('/:id/complete', handleComplete);
router.post('/:id/stop', handleStop);
router.post('/:id/cancel', handleCancel);
router.post('/:id/check-ins', handleCreateCheckIn);
router.post('/:id/reminders/:jobId/action', handleMarkReminderActivity);

module.exports = router;
