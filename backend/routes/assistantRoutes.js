const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { assistantChatLimiter } = require('../middleware/rateLimitMiddleware');
const {
  chatWithAssistant,
  confirmScheduleAction,
  getConversations,
  getConversationById,
  deleteConversation
} = require('../controllers/assistantController');

// All AI Health Assistant endpoints require authentication
router.use(protect);

// Chat endpoint (user-aware rate limited)
router.post('/chat', assistantChatLimiter, chatWithAssistant);
router.post('/confirm-schedule-action', assistantChatLimiter, confirmScheduleAction);

// Conversation history endpoints
router.get('/conversations', getConversations);
router
  .route('/conversations/:id')
  .get(getConversationById)
  .delete(deleteConversation);

module.exports = router;
