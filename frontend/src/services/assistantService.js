import api from './api';

export const assistantService = {
  /**
   * Send a chat message to the AI Health Assistant
   * @param {Object} payload - { message, conversationId, preferredLanguage, includeHealthContext }
   */
  async sendMessage({
    message,
    conversationId = null,
    preferredLanguage = 'English',
    includeHealthContext = true
  }) {
    const response = await api.post(
      '/assistant/chat',
      {
        message,
        conversationId,
        preferredLanguage,
        includeHealthContext
      },
      {
        timeout: 45000 // Allow sufficient time for Gemini API generation
      }
    );
    return response.data;
  },

  /**
   * Explicitly confirm completion or stopping of an active schedule from Assistant
   */
  async confirmScheduleAction({ scheduleId, targetStatus, confirm = true, comment = '' }) {
    const response = await api.post('/assistant/confirm-schedule-action', {
      scheduleId,
      targetStatus,
      confirm,
      comment
    });
    return response.data;
  },

  /**
   * Fetch all conversations for the authenticated user
   */
  async getConversations() {
    const response = await api.get('/assistant/conversations');
    return response.data;
  },

  /**
   * Fetch full message history for a specific conversation
   * @param {string} id
   */
  async getConversationById(id) {
    const response = await api.get(`/assistant/conversations/${id}`);
    return response.data;
  },

  /**
   * Delete a conversation by ID
   * @param {string} id
   */
  async deleteConversation(id) {
    const response = await api.delete(`/assistant/conversations/${id}`);
    return response.data;
  }
};

export default assistantService;
