const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const {
  generateAssistantResponse,
  generateTitleFromMessage
} = require('../services/healthAssistantService');
const { completeOrStopSchedule } = require('../services/scheduleLifecycleService');

const ALLOWED_LANGUAGES = ['English', 'Hindi', 'Hinglish'];
const MAX_MESSAGE_LENGTH = 2000;

/**
 * @desc    Send a message to HealBuddy AI Health Assistant and persist conversation
 * @route   POST /api/assistant/chat
 * @access  Private
 */
const chatWithAssistant = async (req, res) => {
  try {
    const {
      message,
      conversationId,
      preferredLanguage = 'English',
      includeHealthContext = true
    } = req.body;

    // 1. Validate message input
    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a health question or message before sending.'
      });
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        status: 'error',
        message: `Message is too long. Please keep your question under ${MAX_MESSAGE_LENGTH} characters.`
      });
    }

    const language = ALLOWED_LANGUAGES.includes(preferredLanguage)
      ? preferredLanguage
      : 'English';

    // 2. Load existing conversation strictly scoped to req.user._id
    let conversation = null;
    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid conversation ID format.'
        });
      }

      conversation = await Conversation.findOne({
        _id: conversationId,
        userId: req.user._id
      });

      if (!conversation) {
        return res.status(404).json({
          status: 'error',
          message: 'Conversation not found or you do not have permission to access it.'
        });
      }
    }

    // 3. Call AI Health Assistant service (with emergency detection + local-only user context)
    const priorMessages = conversation ? conversation.messages : [];
    const {
      reply,
      emergencyInfo,
      contextUsed,
      referencedRecords = [],
      historicalAnalysis = null,
      pendingScheduleAction = null,
      isFallback,
      aiConfigured
    } = await generateAssistantResponse({
      message: trimmedMessage,
      conversationHistory: priorMessages,
      preferredLanguage: language,
      userId: req.user._id,
      includeHealthContext: includeHealthContext !== false
    });

    const historicalAnalysisSummary = historicalAnalysis
      ? {
          _id: historicalAnalysis._id || null,
          status: historicalAnalysis.status,
          currentHealthConcern: historicalAnalysis.currentHealthConcern,
          possiblePatterns: historicalAnalysis.possiblePatterns || [],
          doctorReviewRecommended: Boolean(historicalAnalysis.doctorReviewRecommended),
          confidenceAndLimitations: historicalAnalysis.confidenceAndLimitations || ''
        }
      : null;

    const now = new Date();
    const userMessageEntry = {
      role: 'user',
      content: trimmedMessage,
      isEmergency: emergencyInfo.isEmergency,
      emergencyFlags: emergencyInfo.emergencyFlags || [],
      usedPersonalContext: false,
      timestamp: now
    };

    const assistantMessageEntry = {
      role: 'assistant',
      content: reply,
      isEmergency: emergencyInfo.isEmergency,
      emergencyFlags: emergencyInfo.emergencyFlags || [],
      usedPersonalContext: Boolean(contextUsed?.hasContext),
      referencedRecords,
      historicalAnalysisSummary,
      pendingScheduleAction,
      timestamp: new Date(now.getTime() + 1)
    };

    // 4. Persist messages in MongoDB
    if (conversation) {
      conversation.messages.push(userMessageEntry, assistantMessageEntry);
      conversation.preferredLanguage = language;
      if (!conversation.title || conversation.title === 'New Health Conversation') {
        conversation.title = generateTitleFromMessage(trimmedMessage);
      }
      await conversation.save();
    } else {
      conversation = await Conversation.create({
        userId: req.user._id,
        title: generateTitleFromMessage(trimmedMessage),
        preferredLanguage: language,
        messages: [userMessageEntry, assistantMessageEntry]
      });
    }

    return res.status(conversationId ? 200 : 201).json({
      status: 'success',
      data: {
        conversation,
        replyMessage: assistantMessageEntry,
        emergencyInfo,
        contextUsed,
        referencedRecords,
        historicalAnalysis,
        pendingScheduleAction,
        isFallback,
        aiConfigured
      }
    });
  } catch (error) {
    console.error('AI Health Assistant chat error:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: 'error',
      code: error.code || 'ASSISTANT_ERROR',
      message:
        error.message ||
        'An unexpected error occurred while processing your message. Please try again.'
    });
  }
};

/**
 * @desc    Get all AI Health Assistant conversations for the logged-in user
 * @route   GET /api/assistant/conversations
 * @access  Private
 */
const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({ userId: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const formatted = conversations.map((conv) => {
      const msgs = conv.messages || [];
      const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
      return {
        _id: conv._id,
        title: conv.title,
        preferredLanguage: conv.preferredLanguage,
        messageCount: msgs.length,
        lastMessagePreview: lastMsg
          ? lastMsg.content.replace(/\s+/g, ' ').slice(0, 85)
          : '',
        hasEmergency: msgs.some((m) => m.isEmergency),
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt
      };
    });

    return res.status(200).json({
      status: 'success',
      results: formatted.length,
      data: formatted
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve conversation history.'
    });
  }
};

/**
 * @desc    Get single conversation by ID (user-isolated)
 * @route   GET /api/assistant/conversations/:id
 * @access  Private
 */
const getConversationById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid conversation ID format.'
      });
    }

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).lean();

    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found.'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: conversation
    });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to load conversation.'
    });
  }
};

/**
 * @desc    Delete a conversation by ID (user-isolated)
 * @route   DELETE /api/assistant/conversations/:id
 * @access  Private
 */
const deleteConversation = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid conversation ID format.'
      });
    }

    const deleted = await Conversation.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found or you are not authorized to delete it.'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Conversation deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting conversation:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete conversation.'
    });
  }
};

/**
 * @desc    Explicitly confirm and complete/stop an active care schedule requested via Assistant
 * @route   POST /api/assistant/confirm-schedule-action
 * @access  Private
 */
const confirmScheduleAction = async (req, res) => {
  try {
    const { scheduleId, targetStatus, confirm, comment = '' } = req.body;
    if (confirm !== true) {
      return res.status(400).json({
        status: 'error',
        message: 'Explicit user confirmation (confirm: true) is required to complete or stop a schedule.'
      });
    }
    if (!scheduleId || !mongoose.Types.ObjectId.isValid(scheduleId)) {
      return res.status(400).json({ status: 'error', message: 'Valid scheduleId is required.' });
    }
    if (!['COMPLETED', 'STOPPED'].includes(targetStatus)) {
      return res.status(400).json({ status: 'error', message: 'targetStatus must be COMPLETED or STOPPED.' });
    }

    const result = await completeOrStopSchedule(req.user._id, scheduleId, {
      targetStatus,
      reason: `User confirmed ${targetStatus} via AI Health Assistant`,
      userFinalComment: comment,
      confirmedOutcome: targetStatus
    });

    return res.status(200).json({
      status: 'success',
      message: `Care schedule marked ${targetStatus} and archived into Permanent Health History.`,
      data: result
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      status: 'error',
      message: error.message || 'Failed to update care schedule.'
    });
  }
};

module.exports = {
  chatWithAssistant,
  confirmScheduleAction,
  getConversations,
  getConversationById,
  deleteConversation
};
