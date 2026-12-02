import api from './api';

export const doctorReportService = {
  async previewScope(params = {}) {
    const response = await api.post('/doctor-reports/preview', params);
    return response.data;
  },

  async exportPdf(params = {}) {
    const response = await api.post('/doctor-reports/export-pdf', params, {
      responseType: 'blob'
    });
    return {
      blob: response.data,
      contentType: response.headers?.['content-type'] || 'application/pdf'
    };
  }
};

export default doctorReportService;
