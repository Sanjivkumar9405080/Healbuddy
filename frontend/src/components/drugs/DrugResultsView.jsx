import React from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
  Pill,
  CopyCheck,
  Database,
  Stethoscope,
  PhoneCall,
  Info,
  Languages,
  Clock
} from 'lucide-react';

const DrugResultsView = ({ checkRecord }) => {
  if (!checkRecord) return null;

  const {
    medicines = [],
    preferredLanguage = 'English',
    sourceType,
    createdAt,
    analysis = {}
  } = checkRecord;

  const {
    verificationStatus = 'Unverified — Educational Review Only',
    aiExplanationAvailable = true,
    aiStatusMessage = '',
    sourceDescription = '',
    summary = '',
    potentialConcerns = [],
    duplicateIngredients = [],
    missingInformation = [],
    verifiedSourcesUsed = [],
    recommendedNextSteps = [],
    emergencyWarning = {},
    disclaimer
  } = analysis;

  const isHindi = preferredLanguage === 'Hindi';
  const isHinglish = preferredLanguage === 'Hinglish';
  const isVerifiedOpenFDA =
    sourceType === 'OPENFDA_RXNORM_AND_AI_EXPLANATION' ||
    sourceType === 'OPENFDA_AND_RXNORM_ONLY' ||
    sourceType === 'OPENFDA_AND_AI_REVIEW';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Emergency Warning Banner (if triggered) */}
      {emergencyWarning?.isEmergency && (
        <div className="p-4 sm:p-5 rounded-3xl bg-rose-600 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-line">
              {emergencyWarning.message}
            </div>
          </div>
          <a
            href="tel:112"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-rose-700 font-extrabold text-xs shrink-0 hover:bg-rose-50 transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Call 112</span>
          </a>
        </div>
      )}

      {/* 2. Source & Verification Status Banner (Never displays a green "All Safe" badge) */}
      <div
        className={`rounded-3xl p-5 sm:p-6 border shadow-sm space-y-3 ${
          isVerifiedOpenFDA
            ? 'bg-sky-50/70 border-sky-200'
            : 'bg-amber-50/80 border-amber-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database
              className={`w-5 h-5 ${isVerifiedOpenFDA ? 'text-sky-700' : 'text-amber-700'}`}
            />
            <span
              className={`text-xs font-extrabold uppercase tracking-wide ${
                isVerifiedOpenFDA ? 'text-sky-900' : 'text-amber-900'
              }`}
            >
              {verificationStatus}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200">
              <Languages className="w-3 h-3" />
              {preferredLanguage}
            </span>
            {createdAt && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200">
                <Clock className="w-3 h-3" />
                {new Date(createdAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </span>
            )}
          </div>
        </div>

        {sourceDescription && (
          <p className="text-xs text-slate-700 leading-relaxed">{sourceDescription}</p>
        )}

        {/* Transparent AI Availability Notice when Gemini is not configured */}
        {aiExplanationAvailable === false && (
          <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-100 text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              {aiStatusMessage ||
                'AI educational explanations are currently unavailable because Gemini is not configured. Showing verified openFDA & RxNorm lookups only.'}
            </span>
          </div>
        )}

        {/* Pharmacist Disclaimer */}
        <div className="p-3.5 rounded-2xl bg-white/90 border border-amber-200/80 text-amber-950 text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {disclaimer ||
              "This tool provides educational drug information only and does NOT replace a licensed pharmacist or doctor's advice."}
          </span>
        </div>
      </div>

      {/* 3. Summary Card */}
      {summary && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-2.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Info className="w-4 h-4 text-brand-600" />
            <span>
              {isHindi
                ? 'समीक्षा सारांश'
                : isHinglish
                ? 'Review Summary'
                : 'Educational Review Summary'}
            </span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
            {summary}
          </p>
        </div>
      )}

      {/* 4. Medicines Checked & Official Label Resolution */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Pill className="w-4 h-4 text-healTeal-600" />
          <span>
            {isHindi
              ? `जांची गई दवाएं (${medicines.length})`
              : isHinglish
              ? `Checked Medicines (${medicines.length})`
              : `Medicines Checked (${medicines.length})`}
          </span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {medicines.map((med, idx) => {
            const sourceInfo = verifiedSourcesUsed.find(
              (s) => s.medicine.toLowerCase() === med.name.toLowerCase()
            );
            return (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900">{med.name}</span>
                  {med.strength && (
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                      {med.strength}
                    </span>
                  )}
                </div>
                {med.dosage && (
                  <p className="text-[11px] text-slate-500">Dosage context: {med.dosage}</p>
                )}
                {sourceInfo && (
                  <div className="text-[11px] pt-1 space-y-0.5">
                    {sourceInfo.rxnormStatus && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            sourceInfo.rxnormStatus === 'VERIFIED'
                              ? 'bg-sky-100 text-sky-800'
                              : sourceInfo.rxnormStatus === 'CATALOG_HINT'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          RxNorm: {sourceInfo.rxnormStatus}
                        </span>
                        {sourceInfo.rxnormNormalizedName && (
                          <span className="text-slate-600 font-medium">
                            {sourceInfo.rxnormNormalizedName}
                            {sourceInfo.rxnormRxcui ? ` (RxCUI ${sourceInfo.rxnormRxcui})` : ''}
                          </span>
                        )}
                      </div>
                    )}
                    {sourceInfo.hasOfficialLabelData ? (
                      <span className="text-sky-700 font-semibold block">
                        openFDA label matched: {sourceInfo.matchedGeneric || 'Matched'}
                      </span>
                    ) : (
                      <span className="text-amber-700 font-medium block">
                        Label source: {sourceInfo.source}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Duplicate Ingredient Warnings */}
      {duplicateIngredients.length > 0 && (
        <div className="bg-amber-50/70 rounded-3xl p-5 sm:p-6 border border-amber-300 shadow-sm space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-amber-950 flex items-center gap-2">
            <CopyCheck className="w-4 h-4 text-amber-700" />
            <span>
              {isHindi
                ? 'दोहरे सक्रिय तत्व की चेतावनी'
                : isHinglish
                ? 'Duplicate Active Ingredient Warning'
                : 'Duplicate Active Ingredient Warnings'}
            </span>
          </h3>

          <div className="space-y-2.5">
            {duplicateIngredients.map((dup, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-white border border-amber-200 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-amber-950">
                    Ingredient: {dup.ingredient}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      dup.verified
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {dup.verified ? 'Verified Overlap' : 'Name Overlap — Verify Packaging'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 font-semibold">
                  Involved: {(dup.medicines || []).join(' + ')}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">{dup.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Potential Interaction Concerns (Never show green "All Safe" when empty) */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600" />
          <span>
            {isHindi
              ? 'संभावित इंटरैक्शन और सावधानियां'
              : isHinglish
              ? 'Potential Interaction Concerns'
              : 'Potential Interaction Concerns'}
          </span>
        </h3>

        {potentialConcerns.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm space-y-1.5">
            <p className="font-bold text-slate-900">
              {isHindi
                ? 'उपलब्ध स्रोतों में कोई स्पष्ट इंटरैक्शन चिह्नित नहीं हुआ — फिर भी सावधानी आवश्यक है'
                : isHinglish
                ? 'Checked sources mein koi specific interaction flag nahi mila — lekin yeh safety guarantee nahi hai'
                : 'No specific interaction was flagged in the checked sources — this does NOT confirm the combination is safe.'}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isHindi
                ? 'डेटाबेस कवरेज की सीमाओं, खुराक के अंतर और व्यक्तिगत स्वास्थ्य स्थितियों के कारण कृपया फार्मासिस्ट या डॉक्टर से पुष्टि अवश्य करें।'
                : isHinglish
                ? 'Database coverage limits, strength differences, aur personal health conditions ki wajah se pharmacist ya doctor se confirm karna zaroori hai.'
                : 'Due to database coverage limits, combination formulations, dosage differences, and personal health factors, always verify your medicine combination with a licensed pharmacist or physician.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {potentialConcerns.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-rose-50/40 border border-rose-200/80 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(item.medicinesInvolved || []).map((mName, mIdx) => (
                      <span
                        key={mIdx}
                        className="px-2.5 py-0.5 rounded-lg bg-white border border-rose-200 text-xs font-bold text-rose-900"
                      >
                        {mName}
                      </span>
                    ))}

                    {item.evidenceClassification === 'EXPLICIT_INTERACTION_WARNING' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        FDA Label Warning
                      </span>
                    ) : item.evidenceClassification === 'NEGATED_OR_NO_INTERACTION_MENTIONED' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        Negated / No Significant Interaction Stated
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        Label Mention (Insufficient / Ambiguous)
                      </span>
                    )}
                  </div>

                  {/* Show severity badge strictly when verified from reliable source */}
                  {item.severity ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-600 text-white">
                      {item.severity}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      Severity: Not verified
                    </span>
                  )}
                </div>

                <div className="font-bold text-sm text-slate-900">{item.concern}</div>
                <p className="text-xs text-slate-700 leading-relaxed">{item.explanation}</p>
                <div className="text-[11px] text-slate-500 pt-1 border-t border-rose-100/80 flex flex-col gap-0.5">
                  {item.evidenceNote && <span>Source note: {item.evidenceNote}</span>}
                  {item.severitySource && <span>Severity status: {item.severitySource}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7. Missing Information & Uncertainty */}
      {missingInformation.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            <span>
              {isHindi
                ? 'अनुपस्थित जानकारी और अनिश्चितता'
                : isHinglish
                ? 'Missing Information & Uncertainty'
                : 'Missing Information & Uncertainty'}
            </span>
          </h3>
          <ul className="space-y-2">
            {missingInformation.map((info, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs text-slate-700 bg-amber-50/40 p-3 rounded-xl border border-amber-100"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{info}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 8. Recommended Next Step */}
      <div className="bg-gradient-to-br from-brand-50 to-healTeal-50/50 rounded-3xl p-5 sm:p-6 border border-brand-200/70 shadow-sm space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Stethoscope className="w-4 h-4 text-brand-700" />
          <span>
            {isHindi
              ? 'अगला कदम: फार्मासिस्ट या डॉक्टर से सलाह लें'
              : isHinglish
              ? 'Recommended Next Steps (Pharmacist ya Doctor se milein)'
              : 'Recommended Next Steps: Consult a Pharmacist or Doctor'}
          </span>
        </h3>
        <ul className="space-y-2">
          {recommendedNextSteps.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-xs sm:text-sm font-medium text-slate-800"
            >
              <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default DrugResultsView;
