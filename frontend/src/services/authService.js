import api from './api';
import { tokenStorage } from './tokenStorage';

/**
 * Authentication Service
 * Communicates with backend endpoints (/api/auth/*)
 */
export const authService = {
  /**
   * Register a new user
   * @param {Object} userData - { fullName, email, password, phone, preferredLanguage }
   */
  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    const { token, user } = response.data;

    if (token) {
      tokenStorage.setToken(token);
    }
    if (user) {
      tokenStorage.setUser(user);
    }

    return response.data;
  },

  /**
   * Log in an existing user
   * @param {Object} credentials - { email, password }
   */
  login: async (credentials) => {
    const response = await api.post('/auth/login', credentials);
    const { token, user } = response.data;

    if (token) {
      tokenStorage.setToken(token);
    }
    if (user) {
      tokenStorage.setUser(user);
    }

    return response.data;
  },

  /**
   * Fetch current authenticated user profile using token
   */
  getProfile: async () => {
    const response = await api.get('/auth/me');
    const user = response.data.user;

    if (user) {
      tokenStorage.setUser(user);
    }

    return response.data;
  },

  /**
   * Request a password reset email
   * @param {string} email
   */
  forgotPassword: async (email) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  /**
   * Reset password with single-use token
   * @param {Object} payload - { token, password }
   */
  resetPassword: async ({ token, password }) => {
    const response = await api.post('/auth/reset-password', { token, password });
    return response.data;
  },

  /**
   * Update user timezone & email reminder preferences
   * @param {Object} prefs - { timezone, emailNotificationConsent, recoveryCheckInsEnabled }
   */
  updatePreferences: async (prefs) => {
    const response = await api.patch('/auth/preferences', prefs);
    if (response.data?.user) {
      tokenStorage.setUser(response.data.user);
    }
    return response.data;
  },

  /**
   * Log out user and purge stored token/profile
   */
  logout: () => {
    tokenStorage.clearAll();
  },

  /**
   * Check if a token currently exists
   */
  hasToken: () => {
    return !!tokenStorage.getToken();
  },

  /**
   * Retrieve cached user from storage
   */
  getCachedUser: () => {
    return tokenStorage.getUser();
  }
};

export default authService;
