import api from './api';

export const drugInteractionService = {
  /**
   * Search medicine name suggestions from catalog & RxNorm
   * @param {string} query
   */
  async searchMedicines(query = '') {
    const response = await api.get('/drug-interactions/search', {
      params: { q: query }
    });
    return response.data;
  },

  /**
   * Run drug interaction & duplicate ingredient check (2-15 medicines)
   * @param {Object} payload - { medicines, preferredLanguage, additionalInfo }
   */
  async checkInteractions({ medicines, preferredLanguage = 'English', additionalInfo = '' }) {
    const response = await api.post(
      '/drug-interactions/check',
      { medicines, preferredLanguage, additionalInfo },
      { timeout: 60000 }
    );
    return response.data;
  },

  /**
   * Fetch all drug interaction checks for the logged-in user
   */
  async getHistory() {
    const response = await api.get('/drug-interactions/history');
    return response.data;
  },

  /**
   * Fetch a single saved drug interaction check by ID
   * @param {string} id
   */
  async getHistoryById(id) {
    const response = await api.get(`/drug-interactions/history/${id}`);
    return response.data;
  },

  /**
   * Delete a saved drug interaction check
   * @param {string} id
   */
  async deleteHistory(id) {
    const response = await api.delete(`/drug-interactions/history/${id}`);
    return response.data;
  }
};

export default drugInteractionService;
