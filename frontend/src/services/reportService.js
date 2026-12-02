import api from './api';

export const reportService = {
  /**
   * Upload and analyze a diagnostic medical report
   * @param {FormData} formData - Contains reportFile, reportType, preferredLanguage, customReportName
   * @param {Function} onUploadProgress - Callback for tracking progress percentage
   */
  async uploadReport(formData, onUploadProgress) {
    const response = await api.post('/reports/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      timeout: 90000, // 90s to accommodate OCR and Gemini API latency
      onUploadProgress
    });
    return response.data;
  },

  /**
   * Get all medical reports for the current user
   * @param {string} reportType - Optional filter category
   */
  async getReports(reportType) {
    const params = reportType && reportType !== 'All' ? { reportType } : {};
    const response = await api.get('/reports', { params });
    return response.data;
  },

  /**
   * Get full details and AI analysis of a specific report
   * @param {string} id - Report ID
   */
  async getReportById(id) {
    const response = await api.get(`/reports/${id}`);
    return response.data;
  },

  /**
   * Verify or correct extracted parameter values
   * @param {string} id - Report ID
   * @param {Array} parameters - Corrected parameter entries
   */
  async verifyParameters(id, parameters) {
    const response = await api.patch(`/reports/${id}/verify-parameters`, { parameters });
    return response.data;
  },

  /**
   * Fetch preserved original medical report file using JWT auth (no public URL exposure)
   * @param {string} id - Report ID
   * @param {Object} options - { download?: boolean }
   */
  async fetchReportFileBlob(id, { download = false } = {}) {
    const response = await api.get(`/reports/${id}/file`, {
      params: download ? { download: 1 } : {},
      responseType: 'blob'
    });
    return {
      blob: response.data,
      contentType: response.headers?.['content-type'] || 'application/octet-stream'
    };
  },

  /**
   * Delete a medical report
   * @param {string} id - Report ID
   */
  async deleteReport(id) {
    const response = await api.delete(`/reports/${id}`);
    return response.data;
  }
};

export default reportService;
