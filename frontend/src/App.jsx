import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';

// Lazy-loaded dashboard page modules for smaller initial bundle
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MyHealthPage = lazy(() => import('./pages/MyHealthPage'));
const SymptomAnalyzer = lazy(() => import('./pages/SymptomAnalyzer'));
const MedicalReportsPage = lazy(() => import('./pages/MedicalReportsPage'));
const HealthAssistantPage = lazy(() => import('./pages/HealthAssistantPage'));
const DrugCheckerPage = lazy(() => import('./pages/DrugCheckerPage'));
const HealthHistoryPage = lazy(() => import('./pages/HealthHistoryPage'));
const ActiveSchedulesPage = lazy(() => import('./pages/ActiveSchedulesPage'));
const HealthInsightsPage = lazy(() => import('./pages/HealthInsightsPage'));
const DoctorReportsPage = lazy(() => import('./pages/DoctorReportsPage'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'));

const PageLoader = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-slate-500">
    <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
    <span className="text-xs font-semibold">Loading module...</span>
  </div>
);

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Website Routes */}
        <Route path="/" element={<MainLayout />}>
          <Route index element={<LandingPage />} />
          <Route
            path="login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="register"
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />
          <Route
            path="forgot-password"
            element={
              <PublicRoute>
                <ForgotPasswordPage />
              </PublicRoute>
            }
          />
          <Route
            path="reset-password"
            element={
              <PublicRoute>
                <ResetPasswordPage />
              </PublicRoute>
            }
          />
          <Route
            path="reset-password/:token"
            element={
              <PublicRoute>
                <ResetPasswordPage />
              </PublicRoute>
            }
          />
        </Route>

        {/* Protected Healthcare Dashboard Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route
            index
            element={
              <Suspense fallback={<PageLoader />}>
                <Dashboard />
              </Suspense>
            }
          />
          <Route
            path="my-health"
            element={
              <Suspense fallback={<PageLoader />}>
                <MyHealthPage />
              </Suspense>
            }
          />
          <Route
            path="symptom-analyzer"
            element={
              <Suspense fallback={<PageLoader />}>
                <SymptomAnalyzer />
              </Suspense>
            }
          />
          <Route
            path="medical-reports"
            element={
              <Suspense fallback={<PageLoader />}>
                <MedicalReportsPage />
              </Suspense>
            }
          />
          <Route
            path="schedules"
            element={
              <Suspense fallback={<PageLoader />}>
                <ActiveSchedulesPage />
              </Suspense>
            }
          />
          <Route
            path="assistant"
            element={
              <Suspense fallback={<PageLoader />}>
                <HealthAssistantPage />
              </Suspense>
            }
          />
          <Route
            path="drug-checker"
            element={
              <Suspense fallback={<PageLoader />}>
                <DrugCheckerPage />
              </Suspense>
            }
          />
          <Route
            path="family"
            element={
              <Suspense fallback={<PageLoader />}>
                <PlaceholderPage />
              </Suspense>
            }
          />
          <Route
            path="history"
            element={
              <Suspense fallback={<PageLoader />}>
                <HealthHistoryPage />
              </Suspense>
            }
          />
          <Route
            path="insights"
            element={
              <Suspense fallback={<PageLoader />}>
                <HealthInsightsPage />
              </Suspense>
            }
          />
          <Route
            path="doctor-reports"
            element={
              <Suspense fallback={<PageLoader />}>
                <DoctorReportsPage />
              </Suspense>
            }
          />
          <Route
            path="settings"
            element={
              <Suspense fallback={<PageLoader />}>
                <PlaceholderPage />
              </Suspense>
            }
          />
        </Route>

        {/* Global Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
