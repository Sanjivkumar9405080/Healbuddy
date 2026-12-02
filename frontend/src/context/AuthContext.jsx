import React, { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';
import tokenStorage from '../services/tokenStorage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(tokenStorage.getUser());
  const [token, setToken] = useState(tokenStorage.getToken());
  const [loading, setLoading] = useState(true);

  // Restore session from token on initial page load / refresh
  useEffect(() => {
    const restoreSession = async () => {
      const storedToken = tokenStorage.getToken();

      if (storedToken) {
        try {
          // Verify token against backend and fetch fresh user profile
          const data = await authService.getProfile();
          setUser(data.user);
          setToken(storedToken);
        } catch (error) {
          console.warn('Session restoration failed or token expired:', error.message);
          // Token is invalid or expired
          authService.logout();
          setUser(null);
          setToken(null);
        }
      } else {
        setUser(null);
        setToken(null);
      }

      setLoading(false);
    };

    restoreSession();

    const handleUnauthorized = () => {
      authService.logout();
      setUser(null);
      setToken(null);
    };

    window.addEventListener('healbuddy:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('healbuddy:unauthorized', handleUnauthorized);
    };
  }, []);

  /**
   * Log in user with credentials
   */
  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.user);
    setToken(data.token);
    return data;
  };

  /**
   * Register a new user account
   */
  const register = async (userData) => {
    const data = await authService.register(userData);
    setUser(data.user);
    setToken(data.token);
    return data;
  };

  /**
   * Log out user
   */
  const logout = () => {
    authService.logout();
    setUser(null);
    setToken(null);
  };

  const updateUserPreferences = async (prefs) => {
    const data = await authService.updatePreferences(prefs);
    if (data?.user) {
      setUser(data.user);
    }
    return data;
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    logout,
    updateUserPreferences,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Custom hook to consume AuthContext cleanly in any component
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
