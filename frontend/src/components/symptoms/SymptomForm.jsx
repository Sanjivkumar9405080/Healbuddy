import React, { useState } from 'react';
import {
  Activity,
  User,
  Clock,
  AlertCircle,
  Plus,
  X,
  Search,
  Sparkles,
  Loader2,
  HelpCircle,
  Pill,
  HeartPulse,
  Languages
} from 'lucide-react';

const COMMON_SYMPTOMS = [
  'Fever',
  'Headache',
  'Cough',
  'Cold',
  'Fatigue',
  'Nausea',
  'Vomiting',
  'Dizziness',
  'Stomach pain',
  'Chest pain',
  'Shortness of breath',
  'Body pain',
  'Sore throat',
  'Chills',
  'Diarrhea',
  'Joint pain',
  'Rash',
  'Loss of taste/smell',
  'Swollen glands'
];

const DURATION_OPTIONS = [
  'Less than 24 hours',
  '1 - 3 days',
  '4 - 7 days',
  '1 - 2 weeks',
  'More than 2 weeks'
];

const SymptomForm = ({ onSubmit, loading }) => {
  const [formData, setFormData] = useState({
    age: '',
    sex: 'Unspecified',
    preferredLanguage: 'English',
    symptoms: [],
    duration: '1 - 3 days',
    severity: 'Moderate',
    existingConditions: '',
    currentMedications: '',
    additionalInfo: ''
  });

  const [symptomSearch, setSymptomSearch] = useState('');
  const [customSymptom, setCustomSymptom] = useState('');
  const [formError, setFormError] = useState('');

  // Toggle common symptom selection
  const handleToggleSymptom = (symptom) => {
    setFormData((prev) => {
      const exists = prev.symptoms.includes(symptom);
      return {
        ...prev,
        symptoms: exists
          ? prev.symptoms.filter((s) => s !== symptom)
          : [...prev.symptoms, symptom]
      };
    });
    if (formError) setFormError('');
  };

  // Add custom symptom
  const handleAddCustomSymptom = (e) => {
    e?.preventDefault();
    const clean = customSymptom.trim();
    if (!clean) return;

    if (!formData.symptoms.includes(clean)) {
      setFormData((prev) => ({
        ...prev,
        symptoms: [...prev.symptoms, clean]
      }));
    }
    setCustomSymptom('');
    if (formError) setFormError('');
  };

  // Remove selected symptom
  const handleRemoveSymptom = (symptomToRemove) => {
    setFormData((prev) => ({
      ...prev,
      symptoms: prev.symptoms.filter((s) => s !== symptomToRemove)
    }));
  };

  // Handle Form Submission
  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (formData.symptoms.length === 0) {
      setFormError('Please select or enter at least one symptom.');
      return;
    }

    if (formData.age && (formData.age < 0 || formData.age > 130)) {
      setFormError('Please enter a realistic age between 0 and 130.');
      return;
    }

    onSubmit(formData);
  };

  const filteredCommonSymptoms = COMMON_SYMPTOMS.filter((s) =>
    s.toLowerCase().includes(symptomSearch.toLowerCase())
  );

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-8">
      {/* Form Title & Subtitle */}
      <div>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Symptom Intake Questionnaire
            </h3>
            <p className="text-xs text-slate-500">
              Describe your symptoms and medical context for AI clinical evaluation
            </p>
          </div>
        </div>
      </div>

      {formError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* 1. Basic Information */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-brand-600" /> 1. Patient Demographics (Optional)
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Age
            </label>
            <input
              type="number"
              placeholder="e.g. 35"
              min="0"
              max="130"
              value={formData.age}
              onChange={(e) => setFormData({ ...formData, age: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Biological Sex
            </label>
            <select
              value={formData.sex}
              onChange={(e) => setFormData({ ...formData, sex: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              <option value="Unspecified">Prefer not to say</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
              <Languages className="w-3.5 h-3.5 text-brand-600" />
              <span>Explanation Language</span>
            </label>
            <select
              value={formData.preferredLanguage}
              onChange={(e) => setFormData({ ...formData, preferredLanguage: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              <option value="English">English</option>
              <option value="Hindi">हिन्दी (Hindi)</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Symptom Selection */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <HeartPulse className="w-3.5 h-3.5 text-healTeal-600" /> 2. Symptoms Reported <span className="text-rose-500">*</span>
          </h4>
          <span className="text-xs font-semibold text-brand-600">
            {formData.symptoms.length} selected
          </span>
        </div>

        {/* Selected Symptoms Pills Box */}
        {formData.symptoms.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-brand-50/60 border border-brand-100 flex flex-wrap gap-2">
            {formData.symptoms.map((symptom, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-brand-900 text-xs font-bold shadow-xs border border-brand-200 animate-in fade-in zoom-in-95 duration-100"
              >
                <span>{symptom}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSymptom(symptom)}
                  className="p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-rose-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Symptom Search Bar */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search common symptoms..."
            value={symptomSearch}
            onChange={(e) => setSymptomSearch(e.target.value)}
            className="block w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none transition-all"
          />
        </div>

        {/* Common Symptoms Cloud */}
        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
          {filteredCommonSymptoms.map((symptom) => {
            const isSelected = formData.symptoms.includes(symptom);
            return (
              <button
                key={symptom}
                type="button"
                onClick={() => handleToggleSymptom(symptom)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-brand-600 to-healTeal-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:border-brand-300 hover:bg-slate-100'
                }`}
              >
                <span>{symptom}</span>
                {isSelected ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3 text-slate-400" />}
              </button>
            );
          })}
        </div>

        {/* Custom Symptom Input */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            placeholder="Don't see your symptom? Type custom symptom..."
            value={customSymptom}
            onChange={(e) => setCustomSymptom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomSymptom();
              }
            }}
            className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddCustomSymptom}
            disabled={!customSymptom.trim()}
            className="px-4 py-2 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 rounded-xl disabled:opacity-40 transition-colors shrink-0"
          >
            + Add
          </button>
        </div>
      </div>

      {/* 3. Duration & Severity */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-purple-600" /> 3. Duration & Severity
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              How long have you experienced this?
            </label>
            <select
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            >
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Self-Reported Severity Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['Mild', 'Moderate', 'Severe'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFormData({ ...formData, severity: lvl })}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                    formData.severity === lvl
                      ? lvl === 'Severe'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : lvl === 'Moderate'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Clinical Context (Conditions & Medications) */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Pill className="w-3.5 h-3.5 text-indigo-600" /> 4. Health Context & Details (Optional)
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Existing Chronic Conditions
            </label>
            <input
              type="text"
              placeholder="e.g. Asthma, Diabetes, Hypertension, None"
              value={formData.existingConditions}
              onChange={(e) => setFormData({ ...formData, existingConditions: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Medications
            </label>
            <input
              type="text"
              placeholder="e.g. Inhaler, Metformin, Vitamins, None"
              value={formData.currentMedications}
              onChange={(e) => setFormData({ ...formData, currentMedications: e.target.value })}
              className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Additional Details, Triggers, or Sensation
          </label>
          <textarea
            rows={3}
            placeholder="Describe what makes it better/worse, where the discomfort radiates, or other relevant observations..."
            value={formData.additionalInfo}
            onChange={(e) => setFormData({ ...formData, additionalInfo: e.target.value })}
            className="block w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-brand-500 focus:outline-none resize-none"
          />
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={loading || formData.symptoms.length === 0}
          className="w-full py-4 px-6 text-sm font-extrabold text-white bg-gradient-to-r from-brand-600 via-brand-700 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 rounded-2xl shadow-lg shadow-brand-500/25 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Analyzing Symptoms with Gemini AI...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              <span>Submit for AI Health Analysis</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};

export default SymptomForm;
