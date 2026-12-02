import api from './api';

export const scheduleService = {
  async getSchedules(view = 'active') {
    const response = await api.get('/schedules', { params: { view } });
    return response.data;
  },

  async getScheduleById(id) {
    const response = await api.get(`/schedules/${id}`);
    return response.data;
  },

  async createSchedule(payload) {
    const response = await api.post('/schedules', payload);
    return response.data;
  },

  async updateSchedule(id, payload) {
    const response = await api.put(`/schedules/${id}`, payload);
    return response.data;
  },

  async extractPrescription(formData) {
    const response = await api.post('/schedules/prescription/extract', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 90000
    });
    return response.data;
  },

  async activateSchedule(id, payload = {}) {
    const response = await api.post(`/schedules/${id}/activate`, payload);
    return response.data;
  },

  async pauseSchedule(id, reason = '') {
    const response = await api.post(`/schedules/${id}/pause`, { reason });
    return response.data;
  },

  async resumeSchedule(id) {
    const response = await api.post(`/schedules/${id}/resume`);
    return response.data;
  },

  async completeSchedule(id, payload = {}) {
    const response = await api.post(`/schedules/${id}/complete`, payload);
    return response.data;
  },

  async stopSchedule(id, payload = {}) {
    const response = await api.post(`/schedules/${id}/stop`, payload);
    return response.data;
  },

  async cancelSchedule(id, payload = {}) {
    const response = await api.post(`/schedules/${id}/cancel`, payload);
    return response.data;
  },

  async submitCheckIn(id, payload) {
    const response = await api.post(`/schedules/${id}/check-ins`, payload);
    return response.data;
  },

  async markReminderAction(id, jobId, action) {
    const response = await api.post(`/schedules/${id}/reminders/${jobId}/action`, { action });
    return response.data;
  },

  async fetchPrescriptionFileBlob(id, { download = false } = {}) {
    const response = await api.get(`/schedules/${id}/prescription-file`, {
      params: download ? { download: 1 } : {},
      responseType: 'blob'
    });
    return {
      blob: response.data,
      contentType: response.headers?.['content-type'] || 'application/octet-stream'
    };
  }
};

export default scheduleService;
