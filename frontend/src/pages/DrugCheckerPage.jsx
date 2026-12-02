import React, { useState, useEffect, useRef } from 'react';
import {
  Pill,
  Plus,
  Search,
  Trash2,
  X,
  ShieldAlert,
  AlertTriangle,
  Sparkles,
  Languages,
  History,
  Loader2,
  Eye,
  Clock,
  Eraser
} from 'lucide-react';
import drugInteractionService from '../services/drugInteractionService';
import DrugResultsView from '../components/drugs/DrugResultsView';

const QUICK_MEDICINES = [
  'Paracetamol',
  'Ibuprofen',
  'Aspirin',
  'Metformin',
  'Atorvastatin',
  'Amlodipine',
  'Omeprazole',
  'Warfarin'
];

const LANGUAGES = [
  { id: 'English', label: 'English' },
  { id: 'Hindi', label: 'हिन्दी (Hindi)' },
  { id: 'Hinglish', label: 'Hinglish' }
];

const MAX_MEDICINES = 15;

const DrugCheckerPage = () => {
  // Medicine input form state
  const [medNameInput, setMedNameInput] = useState('');
  const [medStrengthInput, setMedStrengthInput] = useState('');
  const [medDosageInput, setMedDosageInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Selected medicines & options
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');

  // Check execution & results
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeCheckResult, setActiveCheckResult] = useState(null);

  // History state
  const [activeTab, setActiveTab] = useState('checker'); // 'checker' | 'history'
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchContainerRef = useRef(null);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await drugInteractionService.getHistory();
      setHistoryList(res.data || []);
    } catch (err) {
      console.warn('Failed to fetch drug interaction history:', err.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Debounced medicine search suggestions
  useEffect(() => {
    const trimmed = medNameInput.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await drugInteractionService.searchMedicines(trimmed);
        setSuggestions(res.data || []);
      } catch {
        setSuggestions([]);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [medNameInput]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAddMedicine = (overrideName = null) => {
    const nameToAdd = (typeof overrideName === 'string' ? overrideName : medNameInput).trim();
    setErrorMsg('');

    if (!nameToAdd) {
      setErrorMsg('Please enter a medicine name before adding.');
      return;
    }

    if (nameToAdd.length > 100) {
      setErrorMsg('Medicine name cannot exceed 100 characters.');
      return;
    }

    if (selectedMedicines.length >= MAX_MEDICINES) {
      setErrorMsg(`Maximum of ${MAX_MEDICINES} medicines allowed per interaction check.`);
      return;
    }

    setSelectedMedicines((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: nameToAdd,
        strength: medStrengthInput.trim(),
        dosage: medDosageInput.trim()
      }
    ]);

    setMedNameInput('');
    setMedStrengthInput('');
    setMedDosageInput('');
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleRemoveMedicine = (id) => {
    setSelectedMedicines((prev) => prev.filter((item) => item.id !== id));
    setErrorMsg('');
  };

  const handleClearAllMedicines = () => {
    setSelectedMedicines([]);
    setActiveCheckResult(null);
    setErrorMsg('');
  };

  const handleRunInteractionCheck = async () => {
    setErrorMsg('');

    if (selectedMedicines.length < 2) {
      setErrorMsg('Please add at least two medicines to check for potential interactions.');
      return;
    }

    setChecking(true);
    try {
      const payload = {
        medicines: selectedMedicines.map((m) => ({
          name: m.name,
          strength: m.strength,
          dosage: m.dosage
        })),
        preferredLanguage,
        additionalInfo: additionalInfo.trim()
      };

      const res = await drugInteractionService.checkInteractions(payload);
      setActiveCheckResult(res.data);
      fetchHistory();
    } catch (err) {
      setErrorMsg(
        err.message ||
          'Unable to complete drug interaction check right now. Please consult a pharmacist or try again.'
      );
    } finally {
      setChecking(false);
    }
  };

  const handleOpenHistoryItem = async (itemId) => {
    setErrorMsg('');
    try {
      const res = await drugInteractionService.getHistoryById(itemId);
      setActiveCheckResult(res.data);
      setActiveTab('checker');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load saved drug check.');
    }
  };

  const handleConfirmDeleteHistory = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await drugInteractionService.deleteHistory(deleteTarget._id);
      setHistoryList((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      if (activeCheckResult?._id === deleteTarget._id) {
        setActiveCheckResult(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete history entry.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* 1. Header & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Pill className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Drug Interaction Checker
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200">
                openFDA + AI Review
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              Screen multiple medicines for duplicate active ingredients and label-based warnings
            </p>
          </div>
        </div>

        {/* Checker vs History Tabs */}
        <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-2xs self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'checker'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Checker</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History ({historyList.length})</span>
          </button>
        </div>
      </div>

      {/* 2. Mandatory Pharmacist/Doctor Disclaimer */}
      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 text-xs flex items-start gap-3 leading-relaxed">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong>Medical Safety Notice:</strong> This Drug Interaction Checker provides educational information only and <strong>does not replace a pharmacist or doctor’s advice</strong>. Never start, stop, or change any medication without consulting a qualified healthcare professional.
        </div>
      </div>

      {/* Global Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'history' ? (
        /* ======================== HISTORY TAB ======================== */
        <div className="space-y-4">
          {loadingHistory ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-3xl bg-white border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : historyList.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 border border-slate-200/80 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <History className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                No Drug Interaction Checks Yet
              </h3>
              <p className="text-xs text-slate-500">
                Add at least two medicines in the Checker tab to save and review your history here.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('checker')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start New Check</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {historyList.map((item) => (
                <div
                  key={item._id}
                  onClick={() => handleOpenHistoryItem(item._id)}
                  className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-brand-300 transition-all cursor-pointer flex flex-col justify-between space-y-3 group"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(item.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {item.preferredLanguage || 'English'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(item.medicines || []).map((m, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-800 border border-brand-200/60 text-xs font-bold"
                        >
                          {m.name}
                          {m.strength ? ` (${m.strength})` : ''}
                        </span>
                      ))}
                    </div>

                    {item.analysis?.verificationStatus && (
                      <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg inline-block border border-amber-200/60">
                        {item.analysis.verificationStatus}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-bold text-brand-600 group-hover:underline flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Review</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(item);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete check"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ======================== CHECKER TAB ======================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Medicine Builder Form */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  1. Add Medicines ({selectedMedicines.length}/{MAX_MEDICINES})
                </h2>
                {selectedMedicines.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllMedicines}
                    disabled={checking}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>

              {/* Search & Add Inputs */}
              <div className="space-y-3">
                <div className="relative" ref={searchContainerRef}>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Medicine Name *
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={medNameInput}
                      onFocus={() => setShowSuggestions(true)}
                      onChange={(e) => {
                        setMedNameInput(e.target.value);
                        setShowSuggestions(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMedicine();
                        }
                      }}
                      disabled={checking}
                      maxLength={100}
                      placeholder="Search or type medicine (e.g., Aspirin, Metformin)..."
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>

                  {/* Autocomplete Dropdown */}
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white rounded-2xl border border-slate-200 shadow-lg max-h-48 overflow-y-auto py-1">
                      {suggestions.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleAddMedicine(item)}
                          className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700 flex items-center justify-between"
                        >
                          <span>{item}</span>
                          <Plus className="w-3.5 h-3.5 text-brand-500" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional Strength & Optional Dosage Context */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Strength (Optional)
                    </label>
                    <input
                      type="text"
                      value={medStrengthInput}
                      onChange={(e) => setMedStrengthInput(e.target.value)}
                      disabled={checking}
                      maxLength={50}
                      placeholder="e.g., 500 mg"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Dosage Context (Optional)
                    </label>
                    <input
                      type="text"
                      value={medDosageInput}
                      onChange={(e) => setMedDosageInput(e.target.value)}
                      disabled={checking}
                      maxLength={100}
                      placeholder="e.g., Once daily (context only)"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddMedicine()}
                  disabled={checking || !medNameInput.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Medicine to List</span>
                </button>
              </div>

              {/* Quick-Add Common Medicines */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500">Quick Add Common:</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_MEDICINES.map((med) => (
                    <button
                      key={med}
                      type="button"
                      onClick={() => handleAddMedicine(med)}
                      disabled={checking}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700 border border-slate-200/60 transition-colors"
                    >
                      + {med}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Medicines List */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Selected Medicines</span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Min 2 required
                  </span>
                </div>

                {selectedMedicines.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    No medicines selected yet. Add at least 2 medicines above.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedMedicines.map((med, idx) => (
                      <div
                        key={med.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-400">
                              #{idx + 1}
                            </span>
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {med.name}
                            </span>
                            {med.strength && (
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                                {med.strength}
                              </span>
                            )}
                          </div>
                          {med.dosage && (
                            <p className="text-[11px] text-slate-500 pl-6 truncate">
                              Context: {med.dosage}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMedicine(med.id)}
                          disabled={checking}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                          aria-label={`Remove ${med.name}`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Context & Language Selector */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Optional Additional Context
                  </label>
                  <textarea
                    rows={2}
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    disabled={checking}
                    maxLength={1000}
                    placeholder="e.g., Allergies, kidney/liver history, or herbal supplements..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    <Languages className="w-3.5 h-3.5 text-brand-600" />
                    <span>Explanation Language</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => setPreferredLanguage(lang.id)}
                        disabled={checking}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                          preferredLanguage === lang.id
                            ? 'bg-brand-600 border-brand-600 text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Check Interactions Submit Button */}
              <button
                type="button"
                onClick={handleRunInteractionCheck}
                disabled={checking || selectedMedicines.length < 2}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-2xl text-sm font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 shadow-md shadow-brand-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {checking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Checking Labels & Reviewing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Check Interactions</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Results & Transparent Verification Panel */}
          <div className="lg:col-span-7">
            {checking ? (
              <div className="bg-white rounded-3xl p-10 border border-slate-200/80 shadow-sm text-center space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-brand-600 mx-auto" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Checking Official Drug Labels & Reviewing Interactions...
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Querying openFDA product labels for active ingredients, checking duplicate ingredients, and preparing an educational summary in {preferredLanguage}.
                  </p>
                </div>
              </div>
            ) : activeCheckResult ? (
              <DrugResultsView checkRecord={activeCheckResult} />
            ) : (
              <div className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200/80 shadow-sm text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
                  <Pill className="w-8 h-8" />
                </div>
                <div className="max-w-md mx-auto space-y-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    Ready to Screen Your Medications
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    Add <strong>2 to 15 medicines</strong> on the left to check active ingredient overlaps, official FDA prescribing label cross-mentions (when available), and safety questions for your pharmacist.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Delete Drug Interaction Check?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  This permanently removes this check from your history.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
              {(deleteTarget.medicines || []).map((m, i) => (
                <span key={i} className="text-xs font-bold text-slate-700">
                  {m.name}
                  {i < deleteTarget.medicines.length - 1 ? ',' : ''}
                </span>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteHistory}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DrugCheckerPage;
