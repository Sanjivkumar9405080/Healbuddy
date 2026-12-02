import axios from 'axios';
import { tokenStorage } from './tokenStorage';

// Read API base URL from Vite environment variable with fallback
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request Interceptor: Attach Authorization Bearer token if present
api.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Standardize error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Check if token expired or is invalid (401 Unauthorized)
    if (error.response && error.response.status === 401) {
      const requestUrl = error.config?.url || '';
      const isAuthCredentialAttempt =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

      if (!isAuthCredentialAttempt) {
        // Clear expired credentials and notify AuthContext to reset session state
        tokenStorage.clearAll();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('healbuddy:unauthorized'));
        }
      }
    }

    // Enhance error object with standardized user-friendly message
    const customError = {
      status: error.response?.status || 500,
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected network error occurred. Please try again.',
      data: error.response?.data || null,
      originalError: error,
    };

    return Promise.reject(customError);
  }
);

export default api;
