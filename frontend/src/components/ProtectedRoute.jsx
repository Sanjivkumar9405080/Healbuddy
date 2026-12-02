import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Activity, Loader2 } from 'lucide-react';

/**
 * Route protection wrapper:
 * Prevents unauthorized access and redirects unauthenticated users to /login.
 * Displays a clean loading screen while verifying existing token on page refresh.
 */
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-healTeal-500 flex items-center justify-center text-white shadow-lg animate-pulse">
            <Activity className="w-6 h-6" />
          </div>
          <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
            <span>Verifying session security...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Preserve intended destination to redirect back after successful login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
