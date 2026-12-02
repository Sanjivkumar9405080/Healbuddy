import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ShieldCheck, Heart, Mail, Phone, MapPin } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-slate-900 text-slate-300 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-500 to-healTeal-400 flex items-center justify-center text-white shadow-md">
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                HealBuddy<span className="text-healTeal-400">.AI</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
              Empowering individuals and families with intelligent, clinical-grade health analysis,
              symptom decoding, and lab report clarity powered by secure AI.
            </p>
            <div className="flex items-center gap-3 pt-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 text-healTeal-400 border border-slate-700">
                <ShieldCheck className="w-3.5 h-3.5" /> Private User Accounts
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 text-brand-300 border border-slate-700">
                Secure Authentication
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="#features" className="hover:text-healTeal-400 transition-colors">
                  AI Symptom Analyzer
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-healTeal-400 transition-colors">
                  Report Analyzer
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-healTeal-400 transition-colors">
                  Family Health Hub
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-healTeal-400 transition-colors">
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Access
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="hover:text-healTeal-400 transition-colors">
                  Account Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-healTeal-400 transition-colors">
                  Create Account
                </Link>
              </li>
              <li>
                <a href="#about" className="hover:text-healTeal-400 transition-colors">
                  About HealBuddy
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-healTeal-400 transition-colors">
                  Support & Help
                </a>
              </li>
            </ul>
          </div>

          {/* Contact / Info */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-healTeal-400 shrink-0 mt-0.5" />
                <span>support@healbuddy.ai</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-healTeal-400 shrink-0 mt-0.5" />
                <span>+1 (800) 432-5283</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-healTeal-400 shrink-0 mt-0.5" />
                <span>Healthcare Plaza, AI Innovation Hub</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Medical Disclaimer Banner */}
        <div className="mt-8 p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs text-slate-400 leading-relaxed">
          <p className="flex items-center gap-1.5 font-semibold text-slate-300 mb-1">
            <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" /> Medical Disclaimer:
          </p>
          HealBuddy AI is an intelligent health advisory and analysis tool designed for informational
          and educational purposes only. It is not a licensed medical device and does not substitute for
          professional medical diagnosis, prescription, or treatment. If you are experiencing a medical
          emergency, please contact your local emergency services immediately.
        </div>

        {/* Copyright */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {new Date().getFullYear()} HealBuddy AI. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="#privacy" className="hover:text-slate-400 transition-colors">Privacy Policy</a>
            <a href="#terms" className="hover:text-slate-400 transition-colors">Terms of Service</a>
            <a href="#privacy" className="hover:text-slate-400 transition-colors">Access-Controlled Records</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
