import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, FileUp, Bot, UserPlus, ArrowRight, Sparkles } from 'lucide-react';

const actions = [
  {
    title: 'Analyze Symptoms',
    description: 'Describe symptoms to receive clinical triage & next steps',
    icon: Activity,
    path: '/dashboard/symptom-analyzer',
    color: 'from-blue-600 to-brand-600 text-white',
    badge: 'AI Triage',
  },
  {
    title: 'Upload Medical Report',
    description: 'Extract biomarkers from blood tests, lab PDFs & imaging',
    icon: FileUp,
    path: '/dashboard/medical-reports',
    color: 'from-healTeal-600 to-emerald-600 text-white',
    badge: 'Smart OCR',
  },
  {
    title: 'Ask AI Assistant',
    description: '24/7 conversational companion for medical questions',
    icon: Bot,
    path: '/dashboard/assistant',
    color: 'from-indigo-600 to-purple-600 text-white',
    badge: 'Always Available',
  },
  {
    title: 'Add Family Member',
    description: 'Create dependent profiles to manage whole family health',
    icon: UserPlus,
    path: '/dashboard/family',
    color: 'from-amber-600 to-orange-600 text-white',
    badge: 'Multi-Profile',
  },
];

const QuickActions = () => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-600" />
            Quick Health Actions
          </h3>
          <p className="text-xs text-slate-500">
            Fast access to key diagnostic workflows and family health tools
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {actions.map((action, idx) => {
          const Icon = action.icon;
          return (
            <Link
              key={idx}
              to={action.path}
              className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-brand-300 transition-all duration-200 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${action.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform duration-200`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {action.badge}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                    {action.title}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {action.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center text-xs font-semibold text-brand-600 group-hover:text-brand-700">
                <span>Launch Action</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default QuickActions;
