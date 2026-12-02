import React, { useState, useEffect } from 'react';
import { Menu, Bell, Search, ShieldCheck, ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Header = ({ onOpenSidebar }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    if (showNotifications || showProfileMenu) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [showNotifications, showProfileMenu]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
      {/* Left: Mobile Toggle & Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Health Overview
          </h1>
          <p className="text-xs text-slate-600 hidden sm:block">
            Real-time biometric analytics & AI diagnostic monitoring
          </p>
        </div>
      </div>

      {/* Right: Security Pill, Notifications, User Menu */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Security status pill */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-healTeal-50 border border-healTeal-200/80 text-[11px] font-semibold text-healTeal-700">
          <ShieldCheck className="w-3.5 h-3.5 text-healTeal-600" />
          <span>Access-Controlled Health Records</span>
        </div>

        {/* Notifications Icon & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfileMenu(false);
            }}
            className="relative p-2.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {/* Notification indicator dot */}
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-brand-500 ring-2 ring-white"></span>
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-88 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-900">Notifications</span>
                <span className="text-[11px] text-brand-600 font-medium">1 New</span>
              </div>
              <div className="py-3 space-y-3">
                <div className="p-3 rounded-xl bg-brand-50/60 border border-brand-100 text-xs space-y-1">
                  <div className="font-semibold text-brand-900">Welcome to HealBuddy AI!</div>
                  <p className="text-slate-600 leading-relaxed">
                    Your authenticated account is set up. You can explore the dashboard and connect your vitals.
                  </p>
                  <div className="text-[10px] text-slate-400">Just now</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu(!showProfileMenu);
              setShowNotifications(false);
            }}
            aria-label="User account menu"
            aria-expanded={showProfileMenu}
            className="flex items-center gap-2.5 p-1.5 sm:px-3 sm:py-2 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-all text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white font-bold text-sm flex items-center justify-center shadow-xs">
              {user?.fullName?.charAt(0) || 'U'}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <div className="text-xs font-bold text-slate-800 truncate max-w-[120px]">
                {user?.fullName || 'My Account'}
              </div>
              <div className="text-[10px] text-slate-600 font-medium capitalize">
                {user?.role || 'Patient'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {/* User Menu Dropdown */}
          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-3 py-2 border-b border-slate-100 text-xs">
                <div className="font-bold text-slate-800">{user?.fullName}</div>
                <div className="text-slate-500 truncate">{user?.email}</div>
              </div>
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/dashboard/settings');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  <span>Profile & Settings</span>
                </button>
              </div>
              <div className="pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
