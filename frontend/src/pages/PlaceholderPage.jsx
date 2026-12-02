import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  FileText,
  Bot,
  Users,
  Pill,
  Clock,
  Settings,
  HeartPulse,
  ArrowLeft,
  Sparkles,
  Construction
} from 'lucide-react';

const moduleConfig = {
  '/dashboard/my-health': {
    title: 'My Health Vitals',
    description: 'Track, log, and view historical vitals including blood pressure, glucose, heart rate, and BMI.',
    icon: HeartPulse,
    badge: 'Step 7 Integration',
  },
  '/dashboard/symptom-analyzer': {
    title: 'AI Symptom Analyzer',
    description: 'Interactive symptom triage engine to evaluate clinical urgency and differential insights.',
    icon: Activity,
    badge: 'Step 8 Integration',
  },
  '/dashboard/medical-reports': {
    title: 'Medical Report Analyzer',
    description: 'Upload PDF and image blood tests or scans for instant clinical OCR parsing.',
    icon: FileText,
    badge: 'Step 9 Integration',
  },
  '/dashboard/assistant': {
    title: 'AI Health Assistant',
    description: '24/7 empathetic conversational companion for wellness and preventive health questions.',
    icon: Bot,
    badge: 'Step 10 Integration',
  },
  '/dashboard/drug-checker': {
    title: 'Drug Interaction Checker',
    description: 'Scan and verify contraindications and adverse reactions between prescriptions and supplements.',
    icon: Pill,
    badge: 'Future Module',
  },
  '/dashboard/family': {
    title: 'Family Health Hub',
    description: 'Manage dependent health profiles, pediatric vaccinations, and family medical histories.',
    icon: Users,
    badge: 'Future Module',
  },
  '/dashboard/history': {
    title: 'Health Audit & History',
    description: 'Chronological timeline of all past AI symptom inquiries, uploaded lab tests, and doctor visits.',
    icon: Clock,
    badge: 'Future Module',
  },
  '/dashboard/settings': {
    title: 'Account & Security Settings',
    description: 'Manage your profile details, password security, language preferences, and privacy controls.',
    icon: Settings,
    badge: 'Config Module',
  },
};

const PlaceholderPage = () => {
  const location = useLocation();
  const current = moduleConfig[location.pathname] || {
    title: 'Health Module',
    description: 'This feature is scheduled for development in the upcoming phase.',
    icon: Construction,
    badge: 'Under Development',
  };

  const IconComponent = current.icon;

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6">
      <div className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200/80 shadow-sm text-center space-y-6">
        {/* Module Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{current.badge}</span>
        </div>

        {/* Big Icon */}
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-brand-500/20">
          <IconComponent className="w-8 h-8" />
        </div>

        {/* Title and Description */}
        <div className="space-y-2 max-w-lg mx-auto">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {current.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {current.description}
          </p>
        </div>

        {/* Notice Card */}
        <div className="max-w-md mx-auto p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-500 leading-relaxed text-left flex items-start gap-3">
          <Construction className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-800 block mb-0.5">Development in Progress</strong>
            This module interface is mapped and secured. The core AI and analysis algorithms will be activated in the next development step.
          </div>
        </div>

        {/* Back Link */}
        <div className="pt-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Dashboard Overview</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PlaceholderPage;
