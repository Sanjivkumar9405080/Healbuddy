import api from './api';

export const insightsService = {
  async getInsightsDashboard() {
    const response = await api.get('/insights');
    return response.data;
  },

  async runLongitudinalCheck({ concern, symptoms = [], preferredLanguage = 'English' }) {
    const response = await api.post('/insights/analyze', {
      concern,
      symptoms,
      preferredLanguage
    });
    return response.data;
  }
};

export default insightsService;
