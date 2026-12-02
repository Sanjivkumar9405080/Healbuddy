import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  FileText,
  Bot,
  Users,
  Globe2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  HeartPulse,
  BrainCircuit,
  Eye,
  Clock,
  Layers,
  ChevronRight
} from 'lucide-react';

const LandingPage = () => {
  const features = [
    {
      icon: Activity,
      title: 'AI Symptom Analyzer',
      description:
        'Input your symptoms in everyday language. Our clinical AI checks patterns, triages urgency, and suggests potential conditions instantly.',
      badge: 'Interactive Triage',
      color: 'from-blue-500/10 to-brand-500/20 text-brand-600',
    },
    {
      icon: FileText,
      title: 'Medical Report Analyzer',
      description:
        'Upload lab results, blood work, or clinical notes. Get an easy-to-understand breakdown of biomarkers, abnormal ranges, and next steps.',
      badge: 'Smart OCR & NLP',
      color: 'from-healTeal-500/10 to-emerald-500/20 text-healTeal-600',
    },
    {
      icon: Bot,
      title: 'AI Health Assistant',
      description:
        'A dedicated 24/7 conversational companion for medication reminders, preventive wellness guidance, and general medical questions.',
      badge: 'Always Available',
      color: 'from-indigo-500/10 to-purple-500/20 text-indigo-600',
    },
    {
      icon: Users,
      title: 'Family Health Management',
      description:
        'Track and organize comprehensive health profiles, allergies, chronic conditions, and appointments for all family members in one secure vault.',
      badge: 'Multi-Profile',
      color: 'from-amber-500/10 to-orange-500/20 text-amber-600',
    },
    {
      icon: Globe2,
      title: 'Multi-language Support',
      description:
        'Access health insights without language barriers. Understand medical feedback and talk with the AI in your preferred native language.',
      badge: 'Inclusive Care',
      color: 'from-sky-500/10 to-cyan-500/20 text-sky-600',
    },
    {
      icon: Eye,
      title: 'Visual Health Learning',
      description:
        'Explore your anatomy, organ systems, and treatment concepts through interactive visual charts and structured health summaries.',
      badge: 'Intuitive Graphics',
      color: 'from-rose-500/10 to-pink-500/20 text-rose-600',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Share Symptoms or Upload Reports',
      description:
        'Type in your symptoms, describe how you feel, or securely drop in a photo/PDF of your medical lab reports.',
      icon: Layers,
    },
    {
      step: '02',
      title: 'Intelligent AI Clinical Processing',
      description:
        'Our algorithms evaluate biomarker ranges, cross-reference medical databases, and assess urgency level.',
      icon: BrainCircuit,
    },
    {
      step: '03',
      title: 'Receive Clear, Actionable Guidance',
      description:
        'Get a structured summary in simple terms with lifestyle guidance, doctor discussion points, and next steps.',
      icon: HeartPulse,
    },
  ];

  return (
    <div className="overflow-hidden">
      {/* ========================================================================= */}
      {/* HERO SECTION */}
      {/* ========================================================================= */}
      <section id="home" className="relative pt-12 pb-20 lg:pt-20 lg:pb-28 bg-gradient-to-b from-white via-brand-50/40 to-slate-50">
        {/* Subtle decorative background blur shapes */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[450px] bg-gradient-to-br from-brand-100/50 via-healTeal-100/40 to-transparent blur-3xl -z-10 rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Left Column: Heading and CTA */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                <span>Next-Gen Health Intelligence</span>
              </div>

              {/* Main Heading */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                Your Health, <br className="hidden sm:inline" />
                <span className="bg-gradient-to-r from-brand-600 via-brand-700 to-healTeal-600 bg-clip-text text-transparent">
                  Smarter with AI
                </span>
              </h1>

              {/* Platform Description */}
              <p className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
                HealBuddy AI translates confusing symptoms and complex lab reports into
                clear, actionable wellness insights. Get 24/7 intelligent triage, family health
                tracking, and peace of mind.
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Link
                  to="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 rounded-xl shadow-md shadow-brand-500/25 hover:shadow-lg transition-all duration-200"
                >
                  <span>Start Free Analysis</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href="#how-it-works"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-xs transition-colors"
                >
                  <span>Explore How It Works</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </a>
              </div>

              {/* Trust Features */}
              <div className="pt-6 border-t border-slate-200/80 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-healTeal-600" />
                  Instant Diagnostic Triage
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-healTeal-600" />
                  Private User Accounts
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-healTeal-600" />
                  Doctor-Ready Reports
                </span>
              </div>
            </div>

            {/* Right Column: Hero Healthcare Illustration Mockup */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Floating Glow */}
                <div className="absolute -inset-1.5 bg-gradient-to-r from-brand-500 to-healTeal-400 rounded-3xl blur-xl opacity-20"></div>

                {/* Main Card Container */}
                <div className="relative bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden p-6 sm:p-7 space-y-6">
                  {/* Card Header */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">Health Vitals Live Overview</div>
                        <div className="text-xs text-slate-600">AI Continuous Health Assessment</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      Normal
                    </span>
                  </div>

                  {/* Vitals Mini Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-xs text-slate-600 flex items-center gap-1 mb-1">
                        <HeartPulse className="w-3.5 h-3.5 text-rose-500" /> Heart Rate
                      </div>
                      <div className="text-xl font-bold text-slate-900">72 <span className="text-xs font-normal text-slate-600">BPM</span></div>
                      <div className="text-[11px] text-emerald-600 font-medium mt-1">Optimal resting</div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-xs text-slate-600 flex items-center gap-1 mb-1">
                        <Activity className="w-3.5 h-3.5 text-brand-500" /> Blood Pressure
                      </div>
                      <div className="text-xl font-bold text-slate-900">118/78 <span className="text-xs font-normal text-slate-600">mmHg</span></div>
                      <div className="text-[11px] text-emerald-600 font-medium mt-1">Ideal range</div>
                    </div>
                  </div>

                  {/* AI Symptom Scanner Simulation Bubble */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-brand-50/70 to-healTeal-50/70 border border-brand-100 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-brand-900">
                      <span className="flex items-center gap-1.5">
                        <Bot className="w-4 h-4 text-brand-600" />
                        AI Analysis Insight
                      </span>
                      <span className="text-[10px] text-brand-700 bg-white/80 px-2 py-0.5 rounded-md">98% confidence</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      "Blood panel indicates optimal hemoglobin and iron saturation. Hydration levels meet recommended daily thresholds."
                    </p>
                  </div>

                  {/* Floating Action Pill */}
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> Last updated: Just now
                    </span>
                    <span className="text-brand-600 font-semibold hover:underline cursor-pointer">
                      View full report →
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* FEATURE CARDS SECTION */}
      {/* ========================================================================= */}
      <section id="features" className="py-20 lg:py-28 bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-xs uppercase tracking-widest font-bold text-brand-600">
              Comprehensive Health Intelligence
            </h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Designed for Complete Health Clarity
            </p>
            <p className="text-base sm:text-lg text-slate-600">
              Everything you need to understand your symptoms, interpret complex medical reports,
              and care for your loved ones in one intuitive platform.
            </p>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <div
                  key={idx}
                  className="group relative bg-white rounded-2xl p-7 border border-slate-200/80 hover:border-brand-300 shadow-xs hover:shadow-xl hover:shadow-brand-500/5 transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    {/* Top row with Icon and Badge */}
                    <div className="flex items-center justify-between">
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center transition-transform group-hover:scale-110 duration-200`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                        {feature.badge}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                      {feature.title}
                    </h3>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <div className="pt-6 mt-6 border-t border-slate-100 flex items-center text-xs font-semibold text-brand-600 group-hover:text-brand-700">
                    <span>Learn more</span>
                    <ChevronRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* HOW IT WORKS SECTION */}
      {/* ========================================================================= */}
      <section id="how-it-works" className="py-20 lg:py-28 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-xs uppercase tracking-widest font-bold text-healTeal-600">
              Simple 3-Step Process
            </h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              How HealBuddy AI Works
            </p>
            <p className="text-base sm:text-lg text-slate-600">
              From confusing symptoms to clear understanding in seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {steps.map((item, index) => {
              const StepIcon = item.icon;
              return (
                <div
                  key={index}
                  className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-3xl font-black text-brand-100 font-mono">
                        {item.step}
                      </span>
                      <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                        <StepIcon className="w-5 h-5" />
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* CTA BANNER */}
      {/* ========================================================================= */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl bg-gradient-to-r from-brand-700 via-brand-800 to-healTeal-800 p-8 sm:p-12 lg:p-16 text-center text-white shadow-xl overflow-hidden">
            {/* Background pattern */}
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>

            <div className="relative max-w-2xl mx-auto space-y-6">
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                Take Control of Your Health Journey Today
              </h2>
              <p className="text-slate-200 text-base sm:text-lg">
                Join thousands of users who navigate lab reports, symptoms, and family wellness
                with clarity and confidence.
              </p>
              <div className="pt-2">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-brand-900 bg-white hover:bg-slate-50 rounded-xl shadow-lg transition-transform hover:scale-105"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-5 h-5 text-brand-600" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
