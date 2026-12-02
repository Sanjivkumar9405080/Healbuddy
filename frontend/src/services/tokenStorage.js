/**
 * Token Storage Abstraction
 * 
 * Centralizes JWT and stored user session persistence.
 * Currently uses localStorage, structured cleanly so migration to HttpOnly
 * cookies or secure browser storage in future phases requires changing only this module.
 */

const TOKEN_KEY = 'healbuddy_token';
const USER_KEY = 'healbuddy_user';

export const tokenStorage = {
  // Retrieve authentication token
  getToken: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (e) {
      console.error('Error accessing token from storage', e);
      return null;
    }
  },

  // Save authentication token
  setToken: (token) => {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      }
    } catch (e) {
      console.error('Error saving token to storage', e);
    }
  },

  // Clear authentication token
  clearToken: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      console.error('Error clearing token from storage', e);
    }
  },

  // Retrieve cached user profile
  getUser: () => {
    try {
      const user = localStorage.getItem(USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch (e) {
      console.error('Error retrieving user from storage', e);
      return null;
    }
  },

  // Save cached user profile
  setUser: (user) => {
    try {
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      }
    } catch (e) {
      console.error('Error saving user to storage', e);
    }
  },

  // Clear all authentication artifacts
  clearAll: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (e) {
      console.error('Error clearing session from storage', e);
    }
  }
};

export default tokenStorage;
