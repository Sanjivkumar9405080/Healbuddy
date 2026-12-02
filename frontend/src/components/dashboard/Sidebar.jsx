import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  HeartPulse,
  Activity,
  FileText,
  Bot,
  Pill,
  Users,
  Clock,
  CalendarClock,
  TrendingUp,
  FileDown,
  Settings,
  LogOut,
  X,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navigationItems = [
  { name: 'Overview', path: '/dashboard', icon: LayoutDashboard, exact: true },
  { name: 'My Health', path: '/dashboard/my-health', icon: HeartPulse },
  { name: 'Symptom Analyzer', path: '/dashboard/symptom-analyzer', icon: Activity },
  { name: 'Medical Reports', path: '/dashboard/medical-reports', icon: FileText },
  { name: 'Active Schedules', path: '/dashboard/schedules', icon: CalendarClock },
  { name: 'AI Health Assistant', path: '/dashboard/assistant', icon: Bot },
  { name: 'Drug Interaction Checker', path: '/dashboard/drug-checker', icon: Pill },
  { name: 'Family Health', path: '/dashboard/family', icon: Users },
  { name: 'Health History', path: '/dashboard/history', icon: Clock },
  { name: 'Health Insights', path: '/dashboard/insights', icon: TrendingUp },
  { name: 'Doctor Reports', path: '/dashboard/doctor-reports', icon: FileDown },
  { name: 'Settings', path: '/dashboard/settings', icon: Settings },
];

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Logo & Close for Mobile */}
        <div>
          <div className="h-20 px-6 flex items-center justify-between border-b border-slate-100">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-healTeal-500 flex items-center justify-center text-white shadow-md shadow-brand-500/20 group-hover:scale-105 transition-transform duration-200">
                <Activity className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-brand-600 transition-colors">
                  HealBuddy<span className="text-healTeal-600">.AI</span>
                </span>
                <span className="text-[10px] font-medium tracking-wider text-slate-600 uppercase -mt-1">
                  Health Intelligence
                </span>
              </div>
            </Link>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-190px)]">
            <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Core Modules
            </div>

            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  end={item.exact}
                  onClick={() => {
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-gradient-to-r from-brand-50 to-healTeal-50/50 text-brand-700 shadow-xs border border-brand-200/60'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Profile Snippet & Logout at Bottom */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/60">
          <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {user?.fullName || 'User'}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {user?.email || 'user@healbuddy.ai'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
