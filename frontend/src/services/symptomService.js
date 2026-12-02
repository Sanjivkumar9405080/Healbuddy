import api from './api';

/**
 * Symptom Analyzer API Service
 * Interacts with backend /api/symptoms endpoints
 */
export const symptomService = {
  /**
   * Submit symptoms and health context for AI analysis
   * @param {Object} data - { age, sex, symptoms, duration, severity, existingConditions, currentMedications, additionalInfo }
   */
  analyzeSymptoms: async (data) => {
    const response = await api.post('/symptoms/analyze', data);
    return response.data;
  },

  /**
   * Fetch authenticated user's previous symptom analyses
   */
  getHistory: async () => {
    const response = await api.get('/symptoms/history');
    return response.data;
  },

  /**
   * Fetch a specific past analysis by ID
   * @param {string} id
   */
  getAnalysisById: async (id) => {
    const response = await api.get(`/symptoms/history/${id}`);
    return response.data;
  },

  /**
   * Delete an analysis record
   * @param {string} id
   */
  deleteAnalysis: async (id) => {
    const response = await api.delete(`/symptoms/history/${id}`);
    return response.data;
  }
};

export default symptomService;
