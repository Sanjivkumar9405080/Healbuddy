import api from './api';

/**
 * Health Records Service
 * Communicates with backend endpoints (/api/health-records/*)
 */
export const healthRecordService = {
  /**
   * Fetch all health records for the authenticated user
   * @param {Object} params - { startDate, endDate, page, limit }
   */
  getHealthRecords: async (params = {}) => {
    const response = await api.get('/health-records', { params });
    return response.data;
  },

  /**
   * Fetch the most recent health record
   */
  getLatestHealthRecord: async () => {
    const response = await api.get('/health-records/latest');
    return response.data;
  },

  /**
   * Fetch a single health record by ID
   * @param {string} id
   */
  getHealthRecordById: async (id) => {
    const response = await api.get(`/health-records/${id}`);
    return response.data;
  },

  /**
   * Create a new health record
   * @param {Object} recordData
   */
  createHealthRecord: async (recordData) => {
    const response = await api.post('/health-records', recordData);
    return response.data;
  },

  /**
   * Update an existing health record
   * @param {string} id
   * @param {Object} recordData
   */
  updateHealthRecord: async (id, recordData) => {
    const response = await api.put(`/health-records/${id}`, recordData);
    return response.data;
  },

  /**
   * Delete a health record
   * @param {string} id
   */
  deleteHealthRecord: async (id) => {
    const response = await api.delete(`/health-records/${id}`);
    return response.data;
  }
};

export default healthRecordService;
