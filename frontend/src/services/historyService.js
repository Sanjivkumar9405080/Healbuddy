import api from './api';

export const historyService = {
  async getHistory(params = {}) {
    const cleanParams = {};
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
        cleanParams[key] = val;
      }
    });
    const response = await api.get('/history', { params: cleanParams });
    return response.data;
  },

  async getHistoryById(id) {
    const response = await api.get(`/history/${id}`);
    return response.data;
  },

  async createHistoryRecord(payload) {
    const response = await api.post('/history', payload);
    return response.data;
  },

  async backfillHistory() {
    const response = await api.post('/history/backfill');
    return response.data;
  },

  async exportSelectedHistory(recordIds) {
    const response = await api.post('/history/export', { recordIds });
    return response.data;
  },

  async getDoctors() {
    const response = await api.get('/history/doctors');
    return response.data;
  },

  async createDoctor(payload) {
    const response = await api.post('/history/doctors', payload);
    return response.data;
  }
};

export default historyService;
