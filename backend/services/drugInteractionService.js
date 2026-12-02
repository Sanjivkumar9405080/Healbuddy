const {
  detectAssistantEmergency,
  buildEmergencyGuidanceText
} = require('./healthAssistantService');
const {
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
} = require('../config/geminiConfig');

const DRUG_CHECKER_DISCLAIMER =
  'This tool provides educational drug information only and does NOT replace a pharmacist or doctor’s advice. Do not start, stop, or change any medication based on this review.';

// Exact INN / USAN generic synonym map for verified ingredient normalization
const GENERIC_ALIASES = {
  paracetamol: 'acetaminophen',
  acetaminophen: 'acetaminophen',
  salbutamol: 'albuterol',
  albuterol: 'albuterol',
  adrenaline: 'epinephrine',
  epinephrine: 'epinephrine',
  frusemide: 'furosemide',
  furosemide: 'furosemide',
  lignocaine: 'lidocaine',
  lidocaine: 'lidocaine',
  'acetylsalicylic acid': 'aspirin',
  aspirin: 'aspirin'
};

// Curated reference list for fast offline/instant autocomplete search
const COMMON_MEDICINES_CATALOG = [
  'Paracetamol (Acetaminophen)',
  'Ibuprofen',
  'Aspirin',
  'Metformin',
  'Atorvastatin',
  'Rosuvastatin',
  'Amlodipine',
  'Losartan',
  'Telmisartan',
  'Lisinopril',
  'Metoprolol',
  'Warfarin',
  'Clopidogrel',
  'Omeprazole',
  'Pantoprazole',
  'Levothyroxine',
  'Azithromycin',
  'Amoxicillin',
  'Ciprofloxacin',
  'Cetirizine',
  'Montelukast',
  'Dolo 650 (Paracetamol)',
  'Crocin (Paracetamol)',
  'Combiflam (Ibuprofen + Paracetamol)',
  'Ecosprin (Aspirin)',
  'Prednisone',
  'Insulin Glargine',
  'Glimepiride',
  'Furosemide',
  'Sertraline',
  'Escitalopram',
  'Alprazolam',
  'Gabapentin',
  'Tramadol',
  'Diclofenac'
];

// Explicit catalog ingredient hints extracted solely from catalog entries containing "(Ingredient)"
const CATALOG_INGREDIENT_HINTS = (() => {
  const map = new Map();
  for (const item of COMMON_MEDICINES_CATALOG) {
    const match = item.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (match) {
      const fullLower = item.toLowerCase().trim();
      const brandLower = match[1].toLowerCase().trim();
      const ingredients = match[2]
        .split('+')
        .map((s) => s.trim())
        .filter(Boolean);
      // Map the full explicit catalog string (e.g. "dolo 650 (paracetamol)")
      map.set(fullLower, { catalogEntry: item, brandName: match[1].trim(), ingredients });
      // Also store brand key ONLY so we can recognize explicit catalog entries when matched exactly
      if (!map.has(brandLower)) {
        map.set(brandLower, { catalogEntry: item, brandName: match[1].trim(), ingredients, exactBrandOnly: true });
      }
    }
  }
  return map;
})();

/**
 * Strip HTML tags, control chars, and excessive whitespace.
 */
const sanitizeText = (value = '', maxLength = 100) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

/**
 * Normalize and validate submitted medicines list.
 * Supports both array of strings and array of { name, strength, dosage }.
 */
const validateAndSanitizeMedicines = (rawMedicines, rawAdditionalInfo = '') => {
  if (!Array.isArray(rawMedicines)) {
    return {
      isValid: false,
      message: 'Medicines must be provided as an array.'
    };
  }

  if (rawMedicines.length < 2) {
    return {
      isValid: false,
      message: 'Please provide at least two medicines to check for potential interactions.'
    };
  }

  if (rawMedicines.length > 15) {
    return {
      isValid: false,
      message: 'A maximum of 15 medicines can be checked per request.'
    };
  }

  const sanitized = [];

  for (let i = 0; i < rawMedicines.length; i += 1) {
    const entry = rawMedicines[i];
    let rawName = '';
    let rawStrength = '';
    let rawDosage = '';

    if (typeof entry === 'string') {
      rawName = entry;
    } else if (entry && typeof entry === 'object') {
      rawName = entry.name || '';
      rawStrength = entry.strength || '';
      rawDosage = entry.dosage || '';
    } else {
      return {
        isValid: false,
        message: `Invalid medicine format at item ${i + 1}.`
      };
    }

    const cleanedRawName = rawName.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    if (!cleanedRawName) {
      return {
        isValid: false,
        message: `Medicine #${i + 1} cannot be empty.`
      };
    }

    if (cleanedRawName.length > 100) {
      return {
        isValid: false,
        message: `Medicine name "${cleanedRawName.slice(0, 30)}..." is too long (maximum 100 characters).`
      };
    }

    if (!/[a-zA-Z0-9\u0900-\u097F]/.test(cleanedRawName)) {
      return {
        isValid: false,
        message: `Medicine name "${cleanedRawName}" must contain valid letters or numbers.`
      };
    }

    sanitized.push({
      name: sanitizeText(cleanedRawName, 100),
      strength: sanitizeText(rawStrength, 50),
      dosage: sanitizeText(rawDosage, 100)
    });
  }

  const additionalInfo = sanitizeText(rawAdditionalInfo, 1000);

  return {
    isValid: true,
    medicines: sanitized,
    additionalInfo
  };
};

/**
 * Normalize an ingredient string to check verified equality.
 */
const normalizeIngredientKey = (str = '') => {
  const base = str
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(tablet|tablets|capsule|capsules|syrup|mg|mcg|ml|sr|er|xr|ip|usp|sodium|hydrochloride|hcl)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return GENERIC_ALIASES[base] || base;
};

/**
 * Extract explicit ingredient hints ONLY when the user input matches a catalog entry
 * that explicitly states ingredients (e.g. "Dolo 650 (Paracetamol)") or contains "(Ingredient)".
 * For bare "Dolo 650" without explicit catalog context, returns [] unless explicitly provided by catalog.
 */
const extractExplicitCatalogIngredientHints = (medicineName = '') => {
  const trimmedLower = medicineName.toLowerCase().trim();
  const explicitMatch = CATALOG_INGREDIENT_HINTS.get(trimmedLower);

  // Only apply brand hint when full catalog entry with explicit ingredient "(Paracetamol)" is provided,
  // or if user literally wrote parenthetical ingredients matching a catalog ingredient.
  if (explicitMatch && !explicitMatch.exactBrandOnly) {
    return {
      hasHint: true,
      ingredients: explicitMatch.ingredients,
      hintSource: `Explicit local catalog hint (${explicitMatch.catalogEntry})`
    };
  }

  // Also check if user typed "Brand (Generic)" where Generic is a known alias/catalog ingredient
  const parenMatch = medicineName.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const brandLower = parenMatch[1].toLowerCase().trim();
    const catalogEntry = CATALOG_INGREDIENT_HINTS.get(brandLower);
    if (catalogEntry) {
      const typedIngredients = parenMatch[2].split('+').map((s) => s.trim()).filter(Boolean);
      return {
        hasHint: true,
        ingredients: typedIngredients,
        hintSource: `Explicit local catalog hint (${catalogEntry.catalogEntry})`
      };
    }
  }

  return {
    hasHint: false,
    ingredients: [],
    hintSource: ''
  };
};

/**
 * Validate whether an RxNorm approximateTerm candidate is sufficiently confident.
 * Never blindly accept candidate[0] when the candidate name diverges from the input.
 */
const isConfidentApproximateCandidate = (inputName = '', candidateName = '', score = 0) => {
  const cleanInput = inputName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanCandidate = candidateName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!cleanInput || !cleanCandidate) return false;
  if (cleanInput === cleanCandidate) return true;

  const inputAlias = GENERIC_ALIASES[cleanInput] || cleanInput;
  if (inputAlias === cleanCandidate) return true;

  // Require strong score AND first-word / core token match to prevent Dolo 650 -> Dolobid mismatches
  const numericScore = Number(score) || 0;
  const inputTokens = cleanInput.split(' ').filter((t) => t.length >= 3);
  const candidateTokens = cleanCandidate.split(' ').filter((t) => t.length >= 3);

  if (inputTokens.length === 0 || candidateTokens.length === 0) return false;
  const allInputTokensPresent = inputTokens.every((t) =>
    candidateTokens.some((ct) => ct === t)
  );

  return numericScore >= 85 && allInputTokensPresent;
};

/**
 * Normalize medicine name and active ingredients using NLM RxNorm REST API.
 * Enforces confidence checks and preserves explicit catalog hints without inventing RxCUIs.
 */
const normalizeWithRxNorm = async (medicineName) => {
  const explicitHint = extractExplicitCatalogIngredientHints(medicineName);
  const cleanSearchName = medicineName
    .replace(/\(.*?\)/g, ' ')
    .replace(/["\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Determine search terms: use explicit catalog ingredient hint if present, else clean name
  const queryTerm = explicitHint.hasHint
    ? (GENERIC_ALIASES[explicitHint.ingredients[0].toLowerCase()] || explicitHint.ingredients[0])
    : cleanSearchName;

  if (!queryTerm) {
    return {
      rxnormStatus: 'UNVERIFIED',
      rxcui: '',
      normalizedName: '',
      ingredients: [],
      rxnormUnavailable: false,
      hintUsed: false
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    // 1. Exact / normalized name match via RxNorm rxcui.json (search=2)
    const rxcuiUrl = `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(queryTerm)}&search=2`;
    const rxcuiRes = await fetch(rxcuiUrl, { method: 'GET', signal: controller.signal });

    if (rxcuiRes.status >= 500 || rxcuiRes.status === 429) {
      throw new Error(`RxNorm HTTP ${rxcuiRes.status}`);
    }

    let rxcui = '';
    if (rxcuiRes.ok) {
      const rxcuiData = await rxcuiRes.json().catch(() => null);
      rxcui = rxcuiData?.idGroup?.rxnormId?.[0] || '';
    }

    // 2. Cautious approximateTerm fallback ONLY with strict confidence verification
    if (!rxcui) {
      const approxUrl = `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(queryTerm)}&maxEntries=5`;
      const approxRes = await fetch(approxUrl, { method: 'GET', signal: controller.signal });
      if (approxRes.status >= 500 || approxRes.status === 429) {
        throw new Error(`RxNorm approx HTTP ${approxRes.status}`);
      }
      if (approxRes.ok) {
        const approxData = await approxRes.json().catch(() => null);
        const candidates = approxData?.approximateGroup?.candidate || [];
        for (const cand of candidates) {
          if (!cand?.rxcui) continue;
          let candName = cand.name || '';
          if (!candName) {
            const propUrl = `https://rxnav.nlm.nih.gov/REST/rxcui/${encodeURIComponent(cand.rxcui)}/properties.json`;
            const propRes = await fetch(propUrl, { method: 'GET', signal: controller.signal });
            if (propRes.ok) {
              const propData = await propRes.json().catch(() => null);
              candName = propData?.properties?.name || '';
            }
          }
          if (isConfidentApproximateCandidate(queryTerm, candName, cand.score)) {
            rxcui = String(cand.rxcui);
            break;
          }
        }
      }
    }

    if (!rxcui) {
      clearTimeout(timeoutId);
      if (explicitHint.hasHint) {
        return {
          rxnormStatus: 'CATALOG_HINT',
          rxcui: '',
          normalizedName: explicitHint.ingredients[0],
          ingredients: explicitHint.ingredients,
          rxnormUnavailable: false,
          hintUsed: true
        };
      }
      return {
        rxnormStatus: 'UNVERIFIED',
        rxcui: '',
        normalizedName: '',
        ingredients: [],
        rxnormUnavailable: false,
        hintUsed: false
      };
    }

    // 3. Resolve standardized single ingredients only (IN / PIN), avoiding multi-ingredient MIN bloat
    const relUrl = `https://rxnav.nlm.nih.gov/REST/rxcui/${encodeURIComponent(rxcui)}/related.json?tty=IN+PIN`;
    const relRes = await fetch(relUrl, { method: 'GET', signal: controller.signal });
    clearTimeout(timeoutId);

    if (relRes.status >= 500 || relRes.status === 429) {
      throw new Error(`RxNorm related HTTP ${relRes.status}`);
    }

    const ingredients = [];
    if (relRes.ok) {
      const relData = await relRes.json().catch(() => null);
      const groups = relData?.relatedGroup?.conceptGroup || [];
      for (const grp of groups) {
        for (const prop of grp.conceptProperties || []) {
          if (prop.name) ingredients.push(prop.name.trim());
        }
      }
    }

    const uniqueIngredients = Array.from(
      new Set([...ingredients, ...(explicitHint.hasHint ? explicitHint.ingredients : [])])
    );

    return {
      rxnormStatus: explicitHint.hasHint && ingredients.length === 0 ? 'CATALOG_HINT' : 'VERIFIED',
      rxcui: String(rxcui),
      normalizedName: uniqueIngredients[0] || queryTerm,
      ingredients: uniqueIngredients,
      rxnormUnavailable: false,
      hintUsed: explicitHint.hasHint
    };
  } catch {
    clearTimeout(timeoutId);
    if (explicitHint.hasHint) {
      return {
        rxnormStatus: 'CATALOG_HINT',
        rxcui: '',
        normalizedName: explicitHint.ingredients[0],
        ingredients: explicitHint.ingredients,
        rxnormUnavailable: true,
        hintUsed: true
      };
    }
    return {
      rxnormStatus: 'UNAVAILABLE',
      rxcui: '',
      normalizedName: '',
      ingredients: [],
      rxnormUnavailable: true,
      hintUsed: false
    };
  }
};

/**
 * Query openFDA Drug Label API for official FDA prescribing label & active ingredients.
 * Uses entered name and verified RxNorm/catalog-hint ingredient names.
 */
const lookupOpenFDADrugLabel = async (medicineName, rxnormData = null) => {
  const cleanSearchName = medicineName
    .replace(/\(.*?\)/g, ' ')
    .replace(/["\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const normalizedTerm =
    rxnormData?.normalizedName ||
    GENERIC_ALIASES[cleanSearchName.toLowerCase()] ||
    cleanSearchName;

  const extraIngredients = Array.isArray(rxnormData?.ingredients)
    ? rxnormData.ingredients.map((i) => GENERIC_ALIASES[i.toLowerCase()] || i)
    : [];

  // Only query openFDA with the entered name + verified/catalog-hint normalized ingredient terms
  const searchTerms = Array.from(
    new Set([cleanSearchName, normalizedTerm, ...extraIngredients].filter((t) => t && t.length >= 2))
  );

  if (searchTerms.length === 0) {
    return {
      medicine: medicineName,
      rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
      rxnormRxcui: rxnormData?.rxcui || '',
      rxnormNormalizedName: rxnormData?.normalizedName || '',
      rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
      openFDAUnavailable: false,
      matchedGeneric: '',
      activeIngredients: rxnormData?.ingredients || [],
      source: 'Invalid search term',
      hasOfficialLabelData: false,
      interactionsText: '',
      boxedWarningText: ''
    };
  }

  for (const term of searchTerms) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const encoded = encodeURIComponent(`"${term}"`);
      const url = `https://api.fda.gov/drug/label.json?search=(openfda.generic_name:${encoded}+OR+openfda.brand_name:${encoded}+OR+openfda.substance_name:${encoded})&limit=5`;

      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 404) continue;
        return {
          medicine: medicineName,
          rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
          rxnormRxcui: rxnormData?.rxcui || '',
          rxnormNormalizedName: rxnormData?.normalizedName || '',
          rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
          openFDAUnavailable: true,
          matchedGeneric: '',
          activeIngredients: rxnormData?.ingredients || [],
          source:
            response.status === 429
              ? 'openFDA rate limit exceeded'
              : `openFDA temporarily unavailable (${response.status})`,
          hasOfficialLabelData: false,
          interactionsText: '',
          boxedWarningText: ''
        };
      }

      let json;
      try {
        json = await response.json();
      } catch {
        return {
          medicine: medicineName,
          rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
          rxnormRxcui: rxnormData?.rxcui || '',
          rxnormNormalizedName: rxnormData?.normalizedName || '',
          rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
          openFDAUnavailable: true,
          matchedGeneric: '',
          activeIngredients: rxnormData?.ingredients || [],
          source: 'openFDA returned malformed JSON response',
          hasOfficialLabelData: false,
          interactionsText: '',
          boxedWarningText: ''
        };
      }

      const records = Array.isArray(json?.results) ? json.results.slice(0, 5) : [];
      if (records.length === 0) continue;

      // Aggregate substances, generics, drug_interactions, and boxed warnings across up to 5 labels
      const substances = [];
      const generics = [];
      const interactionBlocks = [];
      const boxedBlocks = [];

      for (const rec of records) {
        if (Array.isArray(rec.openfda?.substance_name)) {
          substances.push(...rec.openfda.substance_name);
        }
        if (Array.isArray(rec.openfda?.generic_name)) {
          generics.push(...rec.openfda.generic_name);
        }
        if (Array.isArray(rec.drug_interactions)) {
          const textBlock = rec.drug_interactions.join(' ').trim();
          if (textBlock && !interactionBlocks.includes(textBlock)) {
            interactionBlocks.push(textBlock);
          }
        }
        if (Array.isArray(rec.boxed_warning)) {
          const boxed = rec.boxed_warning.join(' ').trim();
          if (boxed && !boxedBlocks.includes(boxed)) {
            boxedBlocks.push(boxed);
          }
        }
      }

      const activeIngredients = Array.from(
        new Set(
          [...substances, ...generics, ...(rxnormData?.ingredients || [])]
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );

      const interactionsText = interactionBlocks.join(' ').slice(0, 8000);
      const boxedWarningText = boxedBlocks.join(' ').slice(0, 2000);

      return {
        medicine: medicineName,
        rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
        rxnormRxcui: rxnormData?.rxcui || '',
        rxnormNormalizedName: rxnormData?.normalizedName || '',
        rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
        openFDAUnavailable: false,
        matchedGeneric: generics[0] || substances[0] || rxnormData?.normalizedName || '',
        activeIngredients,
        source: rxnormData?.rxcui
          ? `RxNorm + openFDA FDA-Approved Drug Labels (${records.length} checked)`
          : `openFDA FDA-Approved Drug Labels (${records.length} checked)`,
        hasOfficialLabelData: true,
        interactionsText,
        boxedWarningText
      };
    } catch {
      clearTimeout(timeoutId);
      return {
        medicine: medicineName,
        rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
        rxnormRxcui: rxnormData?.rxcui || '',
        rxnormNormalizedName: rxnormData?.normalizedName || '',
        rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
        openFDAUnavailable: true,
        matchedGeneric: '',
        activeIngredients: rxnormData?.ingredients || [],
        source: 'openFDA database unreachable or timed out',
        hasOfficialLabelData: false,
        interactionsText: '',
        boxedWarningText: ''
      };
    }
  }

  return {
    medicine: medicineName,
    rxnormStatus: rxnormData?.rxnormStatus || 'UNVERIFIED',
    rxnormRxcui: rxnormData?.rxcui || '',
    rxnormNormalizedName: rxnormData?.normalizedName || '',
    rxnormUnavailable: Boolean(rxnormData?.rxnormUnavailable),
    openFDAUnavailable: false,
    matchedGeneric: '',
    activeIngredients: rxnormData?.ingredients || [],
    source: rxnormData?.rxcui
      ? 'Normalized via RxNorm; no matching FDA drug label found'
      : 'No matching FDA drug label found',
    hasOfficialLabelData: false,
    interactionsText: '',
    boxedWarningText: ''
  };
};

/**
 * Detect verified duplicate medicines or active ingredients from RxNorm / openFDA / catalog hint / identical input.
 */
const detectVerifiedDuplicateIngredients = (medicines, labelResults) => {
  const ingredientMap = new Map();

  medicines.forEach((med, idx) => {
    const label = labelResults[idx];
    const seenForThisMed = new Set();

    const resolvedIngredients =
      label?.activeIngredients && label.activeIngredients.length > 0
        ? label.activeIngredients
        : [];

    const hasAuthoritativeOrHintedIngredient =
      resolvedIngredients.length > 0 &&
      (label.hasOfficialLabelData ||
        label.rxnormStatus === 'VERIFIED' ||
        label.rxnormStatus === 'CATALOG_HINT');

    if (hasAuthoritativeOrHintedIngredient) {
      resolvedIngredients.forEach((ing) => {
        const key = normalizeIngredientKey(ing);
        if (key && !seenForThisMed.has(key)) {
          seenForThisMed.add(key);
          if (!ingredientMap.has(key)) {
            ingredientMap.set(key, {
              display: ing,
              medicines: [],
              verified: Boolean(label.hasOfficialLabelData || label.rxnormStatus === 'VERIFIED')
            });
          } else if (label.hasOfficialLabelData || label.rxnormStatus === 'VERIFIED') {
            ingredientMap.get(key).verified = true;
          }
          ingredientMap.get(key).medicines.push(med.name);
        }
      });
    } else {
      const key = normalizeIngredientKey(med.name);
      if (key) {
        if (!ingredientMap.has(key)) {
          ingredientMap.set(key, {
            display: med.name,
            medicines: [],
            verified: false
          });
        }
        ingredientMap.get(key).medicines.push(med.name);
      }
    }
  });

  const duplicates = [];
  for (const [, info] of ingredientMap.entries()) {
    if (info.medicines.length > 1) {
      duplicates.push({
        ingredient: info.display,
        medicines: info.medicines,
        verified: info.verified,
        explanation: info.verified
          ? `Multiple selected medicines share the active ingredient "${info.display}". Verify packaging with a pharmacist to avoid accidental double dosing.`
          : `Multiple entries share the same entered name ("${info.display}"), though official active ingredients remain unverified. Confirm labels with a pharmacist.`
      });
    }
  }

  return duplicates;
};

/**
 * Classify an FDA label excerpt referencing another drug:
 * 1. NEGATED_OR_NO_INTERACTION_MENTIONED (states no clinically significant interaction)
 * 2. EXPLICIT_INTERACTION_WARNING (explicit clinical risk/warning wording)
 * 3. LABEL_MENTION_AMBIGUOUS (simple mention, insufficient/ambiguous evidence)
 */
const classifyOpenFDALabelExcerpt = (sentenceText = '') => {
  const negatedPatterns = [
    /\bno\s+(?:clinically\s+)?(?:significant|relevant|meaningful|important)?\s*(?:drug[- ]drug\s+)?interaction/i,
    /\bdid\s+not\s+(?:alter|affect|change|interact|increase|decrease)/i,
    /\bnot\s+(?:expected\s+to\s+|likely\s+to\s+)?interact/i,
    /\bwithout\s+(?:clinically\s+)?(?:significant\s+)?interaction/i,
    /\bno\s+(?:clinically\s+significant\s+)?effect\s+on\s+(?:the\s+)?pharmacokinetics/i,
    /\bmay\s+be\s+(?:co-?administered|used\s+together)\s+without/i
  ];

  if (negatedPatterns.some((p) => p.test(sentenceText))) {
    return 'NEGATED_OR_NO_INTERACTION_MENTIONED';
  }

  // Comparative / contrastive mention (e.g. "unlike warfarin" or "compared with aspirin") is ambiguous
  const contrastivePatterns = [
    /\bunlike\b/i,
    /\bcompared\s+(?:with|to)\b/i,
    /\bin\s+contrast\s+to\b/i
  ];
  if (contrastivePatterns.some((p) => p.test(sentenceText))) {
    return 'LABEL_MENTION_AMBIGUOUS';
  }

  const warningPatterns = [
    /\bcontraindicated\b/i,
    /\bavoid\s+(?:concomitant|concurrent|co-?administration|use)\b/i,
    /\bdo\s+not\s+(?:use|co-?administer)\b/i,
    /\bincreases?\s+(?:the\s+)?risk\s+of\b/i,
    /\bpotentiate/i,
    /\bbleeding\s+risk\b/i,
    /\btoxicity\b/i,
    /\bmonitor\s+(?:closely|inr|patients|blood|renal)\b/i,
    /\bdose\s+(?:adjustment|reduction)\b/i,
    /\bserious\s+(?:adverse|bleeding|reaction)\b/i,
    /\bmay\s+(?:enhance|increase|reduce|decrease)\s+(?:the\s+)?(?:anticoagulant|hypoglycemic|effect|toxicity|bleeding)\b/i
  ];

  if (warningPatterns.some((p) => p.test(sentenceText))) {
    return 'EXPLICIT_INTERACTION_WARNING';
  }

  return 'LABEL_MENTION_AMBIGUOUS';
};

/**
 * Cross-reference openFDA drug_interactions text between pairs of submitted medicines.
 * Preserves verbatim excerpts and avoids treating simple mentions or negated text as confirmed interactions.
 */
const extractOpenFDALabelCrossMentions = (medicines, labelResults) => {
  const findings = [];
  const seenPairs = new Set();

  for (let i = 0; i < medicines.length; i += 1) {
    const sourceLabel = labelResults[i];
    if (!sourceLabel?.hasOfficialLabelData || !sourceLabel.interactionsText) continue;

    const fullText = sourceLabel.interactionsText;
    const lowerText = fullText.toLowerCase();
    const lowerBoxed = (sourceLabel.boxedWarningText || '').toLowerCase();

    for (let j = 0; j < medicines.length; j += 1) {
      if (i === j) continue;
      const targetMed = medicines[j];
      const targetLabel = labelResults[j];

      const termsToCheck = [
        normalizeIngredientKey(targetMed.name),
        normalizeIngredientKey(targetLabel?.rxnormNormalizedName || ''),
        ...(targetLabel?.activeIngredients || []).map((a) => normalizeIngredientKey(a))
      ].filter((t) => t && t.length >= 4);

      const matchedTerm = termsToCheck.find((term) => lowerText.includes(term));
      if (matchedTerm) {
        const pairKey = [medicines[i].name.toLowerCase(), targetMed.name.toLowerCase()].sort().join('||');
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);

          // Extract surrounding sentence boundaries for accurate classification & verbatim preservation
          const idx = lowerText.indexOf(matchedTerm);
          const beforePeriod = fullText.lastIndexOf('.', idx);
          const afterPeriod = fullText.indexOf('.', idx + matchedTerm.length);
          const snippetStart = beforePeriod !== -1 ? beforePeriod + 1 : Math.max(0, idx - 120);
          const snippetEnd = afterPeriod !== -1 ? afterPeriod + 1 : Math.min(fullText.length, idx + 220);
          const snippet = fullText.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ').trim().slice(0, 360);

          const classification = classifyOpenFDALabelExcerpt(snippet);

          let concern = '';
          let explanation = '';
          let severity = null;

          if (classification === 'NEGATED_OR_NO_INTERACTION_MENTIONED') {
            concern = `FDA label for ${medicines[i].name} mentions ${targetMed.name} (negated or no significant interaction noted in excerpt)`;
            explanation = `The FDA drug label for ${medicines[i].name} references "${matchedTerm}" and indicates no significant interaction or effect in the matched excerpt. Always confirm your full regimen with a pharmacist.`;
          } else if (classification === 'EXPLICIT_INTERACTION_WARNING') {
            concern = `FDA label for ${medicines[i].name} contains an interaction warning referencing ${targetMed.name}`;
            explanation = `The FDA prescribing label for ${medicines[i].name} includes warning language involving "${matchedTerm}". Discuss this with your pharmacist or prescribing doctor before making any changes.`;
            if (lowerBoxed.includes(matchedTerm)) {
              severity = 'FDA Boxed Warning Mentioned';
            }
          } else {
            concern = `FDA label for ${medicines[i].name} mentions ${targetMed.name} (evidence insufficient or ambiguous)`;
            explanation = `The FDA drug label text for ${medicines[i].name} mentions "${matchedTerm}", but the excerpt alone is insufficient or ambiguous to confirm a pairwise clinical interaction.`;
          }

          findings.push({
            medicinesInvolved: [medicines[i].name, targetMed.name],
            concern,
            evidenceClassification: classification,
            severity,
            severitySource: severity
              ? 'openFDA Boxed Warning (standardized clinical severity scale not graded here)'
              : 'Not graded (openFDA is not a comprehensive pairwise DDI database and does not provide Major/Moderate/Minor severity scores)',
            explanation,
            evidenceNote: `Source: openFDA (${sourceLabel.matchedGeneric || medicines[i].name} label) — Excerpt: "${snippet}"`
          });
        }
      }
    }
  }

  return findings;
};

/**
 * Deterministically generate missing-information & data-availability warnings in backend code.
 * Merged into BOTH Gemini and non-Gemini result paths.
 */
const buildDeterministicMissingInfoWarnings = ({
  medicines,
  labelResults,
  preferredLanguage = 'English'
}) => {
  const isHindi = preferredLanguage === 'Hindi';
  const isHinglish = preferredLanguage === 'Hinglish';
  const warnings = [];

  const missingStrengths = medicines.filter((m) => !m.strength).map((m) => m.name);
  const missingDosages = medicines.filter((m) => !m.dosage).map((m) => m.name);
  const rxnormUnavailableMeds = labelResults.filter((r) => r.rxnormUnavailable).map((r) => r.medicine);
  const unverifiedIngredients = labelResults
    .filter((r) => r.rxnormStatus === 'UNVERIFIED' && !r.hasOfficialLabelData && r.activeIngredients.length === 0)
    .map((r) => r.medicine);
  const openFDAUnavailableMeds = labelResults.filter((r) => r.openFDAUnavailable).map((r) => r.medicine);
  const noFDALabelMeds = labelResults
    .filter((r) => !r.hasOfficialLabelData && !r.openFDAUnavailable)
    .map((r) => r.medicine);

  if (unverifiedIngredients.length > 0) {
    warnings.push(
      isHindi
        ? `अज्ञात दवा या असत्यापित सक्रिय तत्व: ${unverifiedIngredients.join(', ')}। कृपया दवा के पैकेट से सक्रिय तत्व जांचें।`
        : isHinglish
        ? `Unknown medicine ya unverified active ingredient: ${unverifiedIngredients.join(', ')}. Kripya medicine packet par active ingredients check karein.`
        : `Unknown medicine or unverified active ingredient: ${unverifiedIngredients.join(', ')}. Verify exact active ingredients on packaging.`
    );
  }

  if (rxnormUnavailableMeds.length > 0) {
    warnings.push(
      isHindi
        ? `RxNorm मानकीकरण सेवा उपलब्ध नहीं थी (${rxnormUnavailableMeds.join(', ')})।`
        : isHinglish
        ? `RxNorm medicine normalization lookup abhi unavailable tha (${rxnormUnavailableMeds.join(', ')}).`
        : `RxNorm medicine normalization lookup was unavailable for: ${rxnormUnavailableMeds.join(', ')}.`
    );
  }

  if (openFDAUnavailableMeds.length > 0) {
    warnings.push(
      isHindi
        ? `openFDA दवा लेबल डेटाबेस तक पहुंच नहीं हो सकी (${openFDAUnavailableMeds.join(', ')})।`
        : isHinglish
        ? `openFDA drug label database abhi reachable nahi tha (${openFDAUnavailableMeds.join(', ')}).`
        : `openFDA official drug-label lookup was unavailable for: ${openFDAUnavailableMeds.join(', ')}.`
    );
  }

  if (noFDALabelMeds.length > 0) {
    warnings.push(
      isHindi
        ? `इन दवाओं के लिए आधिकारिक FDA लेबल नहीं मिला: ${noFDALabelMeds.join(', ')}।`
        : isHinglish
        ? `In medicines ke liye matching official FDA drug label nahi mila: ${noFDALabelMeds.join(', ')}.`
        : `No matching official FDA drug label was found in openFDA for: ${noFDALabelMeds.join(', ')}.`
    );
  }

  if (missingStrengths.length > 0) {
    warnings.push(
      isHindi
        ? `दवा की शक्ति (Strength) दर्ज नहीं की गई: ${missingStrengths.join(', ')}।`
        : isHinglish
        ? `Medicine strength provide nahi ki gayi: ${missingStrengths.join(', ')}.`
        : `Missing strength for: ${missingStrengths.join(', ')}.`
    );
  }

  if (missingDosages.length > 0) {
    warnings.push(
      isHindi
        ? `खुराक (Dosage) की संदर्भ जानकारी दर्ज नहीं की गई: ${missingDosages.join(', ')}।`
        : isHinglish
        ? `Dosage context provide nahi kiya gaya: ${missingDosages.join(', ')}.`
        : `Missing dosage information for: ${missingDosages.join(', ')}.`
    );
  }

  return warnings;
};

/**
 * Language directive for Gemini (used only for educational explanations and translations).
 */
const getLanguageDirective = (language) => {
  switch (language) {
    case 'Hindi':
      return 'Write all narrative strings (summary, concernExplanations, recommendedNextSteps) in clear, natural Hindi (Devanagari script - हिन्दी). Keep verified medicine names recognizable.';
    case 'Hinglish':
      return 'Write all narrative strings (summary, concernExplanations, recommendedNextSteps) in natural Hinglish (conversational Hindi in Roman/English script, e.g., "In dawaiyon ke saath...", "Pharmacist se confirm karein...").';
    case 'English':
    default:
      return 'Write all narrative strings in clear, empathetic, patient-friendly English.';
  }
};

/**
 * Transparent output when GEMINI_API_KEY is NOT configured.
 * Shows verified openFDA / RxNorm lookups (if reachable) and explicitly states AI explanations are unavailable.
 */
const buildNonGeminiTransparentResult = ({
  medicines,
  preferredLanguage,
  labelResults,
  openFDAFindings,
  duplicateIngredients,
  hasVerifiedOpenFDA,
  deterministicWarnings,
  emergencyWarning
}) => {
  const isHindi = preferredLanguage === 'Hindi';
  const isHinglish = preferredLanguage === 'Hinglish';
  const unverifiedMeds = labelResults.filter((r) => !r.hasOfficialLabelData).map((r) => r.medicine);

  const aiStatusMessage = isHindi
    ? 'AI शैक्षणिक व्याख्या और अनुवाद वर्तमान में उपलब्ध नहीं हैं क्योंकि सर्वर पर Gemini API कुंजी कॉन्फ़िगर नहीं है। नीचे केवल openFDA और RxNorm से प्राप्त डेटा दिखाया जा रहा है।'
    : isHinglish
    ? 'AI educational explanations aur translations abhi unavailable hain kyunki server par Gemini API key configured nahi hai. Neeche sirf openFDA aur RxNorm lookup results dikhaye ja rahe hain.'
    : 'AI educational explanations and translations are unavailable because GEMINI_API_KEY is not configured on the server. Displaying only deterministic RxNorm normalization, openFDA label lookups, and duplicate-ingredient checks.';

  const verificationStatus = hasVerifiedOpenFDA
    ? unverifiedMeds.length === 0
      ? 'openFDA Labels + RxNorm Checked (Not a Comprehensive DDI Database • AI Unavailable)'
      : 'Partial openFDA / RxNorm Lookup Only (AI Explanations Unavailable)'
    : 'Unverified — No FDA Label Match & AI Explanations Unavailable';

  const sourceDescription = hasVerifiedOpenFDA
    ? 'Checked via NLM RxNorm normalization and openFDA Drug Labels. Note: openFDA is NOT a comprehensive pairwise drug-drug interaction database. AI plain-language explanations are currently unavailable.'
    : 'openFDA is not a comprehensive pairwise DDI database, no matching labels were verified, and AI explanations are currently unavailable.';

  let summary = '';
  if (isHindi) {
    summary = hasVerifiedOpenFDA
      ? `${medicines.length} दवाओं के लिए openFDA और RxNorm जांच पूरी हुई (${openFDAFindings.length} लेबल संदर्भ, ${duplicateIngredients.length} दोहरे घटक चिह्नित)। openFDA संपूर्ण इंटरैक्शन डेटाबेस नहीं है और AI व्याख्या उपलब्ध नहीं है।`
      : `${medicines.length} दवाओं के लिए कोई सत्यापित openFDA लेबल डेटा नहीं मिला और AI व्याख्या भी कॉन्फ़िगर नहीं है। कृपया फार्मासिस्ट या डॉक्टर से परामर्श लें।`;
  } else if (isHinglish) {
    summary = hasVerifiedOpenFDA
      ? `${medicines.length} medicines ke liye openFDA aur RxNorm check complete hua (${openFDAFindings.length} label mentions, ${duplicateIngredients.length} duplicate ingredients). Yaad rakhein openFDA ek comprehensive DDI database nahi hai aur AI explanation abhi unavailable hai.`
      : `${medicines.length} medicines ke liye koi verified openFDA label data nahi mila aur AI explanations bhi configured nahi hain. Kripya pharmacist ya doctor se confirm karein.`;
  } else {
    summary = hasVerifiedOpenFDA
      ? `Completed RxNorm normalization and openFDA label lookup for ${medicines.length} medicines (${openFDAFindings.length} label reference(s) and ${duplicateIngredients.length} duplicate active ingredient alert(s)). Note that openFDA is not a comprehensive pairwise DDI database, and AI explanations are unavailable.`
      : `Could not verify matching official FDA drug labels for these ${medicines.length} medicines, and AI educational explanations are unavailable. Do not assume these medicines are safe together—consult a pharmacist or doctor.`;
  }

  const recommendedNextSteps = isHindi
    ? [
        'अपनी सभी दवाओं और सप्लीमेंट्स की सूची लेकर लाइसेंस प्राप्त फार्मासिस्ट या डॉक्टर से सलाह लें।',
        'दवा के पैकेट पर लिखे सक्रिय तत्व (Active Ingredients) और स्ट्रेंथ को ध्यान से सत्यापित करें।',
        'डॉक्टर की सलाह के बिना कोई भी दवा शुरू, बंद या खुराक में बदलाव न करें।'
      ]
    : isHinglish
    ? [
        'Apni sabhi medicines aur supplements ki list ek licensed pharmacist ya doctor ke saath review karein.',
        'Har medicine ke strip/bottle par active ingredients aur strength zaroor confirm karein.',
        'Doctor ki salah ke bina koi bhi dawai start, stop, ya dose change na karein.'
      ]
    : [
        'Review your full list of prescription, over-the-counter, and herbal products with a licensed pharmacist or doctor.',
        'Verify the exact generic active ingredients and strengths printed on each medicine package.',
        'Never start, stop, or alter any medication without consulting your prescribing clinician.'
      ];

  const disclaimer = isHindi
    ? 'यह टूल केवल शैक्षणिक दवा जानकारी प्रदान करता है और यह फार्मासिस्ट या डॉक्टर की सलाह का विकल्प नहीं है।'
    : isHinglish
    ? 'Yeh tool sirf educational drug information ke liye hai aur pharmacist ya doctor ki salah ki jagah nahi le sakta.'
    : DRUG_CHECKER_DISCLAIMER;

  return {
    verificationStatus,
    aiExplanationAvailable: false,
    aiStatusMessage,
    sourceDescription,
    summary,
    potentialConcerns: openFDAFindings,
    duplicateIngredients,
    missingInformation: deterministicWarnings,
    verifiedSourcesUsed: labelResults.map((r) => ({
      medicine: r.medicine,
      rxnormStatus: r.rxnormStatus,
      rxnormRxcui: r.rxnormRxcui,
      rxnormNormalizedName: r.rxnormNormalizedName,
      matchedGeneric: r.matchedGeneric,
      activeIngredients: r.activeIngredients,
      source: r.source,
      hasOfficialLabelData: r.hasOfficialLabelData
    })),
    recommendedNextSteps,
    emergencyWarning,
    disclaimer
  };
};

/**
 * Main interaction analysis orchestrator:
 * 1. Independent emergency keyword check on local backend only (never sent to Gemini).
 * 2. RxNorm normalization + openFDA official drug-label lookup + verified duplicate ingredient check.
 * 3. Deterministic backend missing-information warnings merged into ALL response paths.
 * 4. Gemini AI used STRICTLY for educational explanation & translation (no PII, no fabricated interactions).
 */
const analyzeDrugInteractions = async ({
  medicines,
  additionalInfo = '',
  preferredLanguage = 'English'
}) => {
  // 1. Independent emergency check locally (additionalInfo stays local, never sent to Gemini)
  const combinedText = [
    ...medicines.map((m) => `${m.name} ${m.strength} ${m.dosage}`),
    additionalInfo
  ].join(' ');
  const emergencyCheck = detectAssistantEmergency(combinedText);
  const emergencyWarning = {
    isEmergency: emergencyCheck.isEmergency,
    message: emergencyCheck.isEmergency
      ? buildEmergencyGuidanceText(preferredLanguage, emergencyCheck.emergencyFlags)
      : ''
  };

  // 2. Step A: RxNorm normalization, Step B: openFDA official drug-label lookup
  const rxnormResults = await Promise.all(
    medicines.map((med) => normalizeWithRxNorm(med.name))
  );
  const labelResults = await Promise.all(
    medicines.map((med, idx) => lookupOpenFDADrugLabel(med.name, rxnormResults[idx]))
  );

  const hasVerifiedOpenFDA = labelResults.some((r) => r.hasOfficialLabelData);
  const openFDAFindings = extractOpenFDALabelCrossMentions(medicines, labelResults);
  const duplicateIngredients = detectVerifiedDuplicateIngredients(medicines, labelResults);
  const deterministicWarnings = buildDeterministicMissingInfoWarnings({
    medicines,
    labelResults,
    preferredLanguage
  });

  const apiKey = getGeminiApiKey();

  // If Gemini is NOT configured, return transparent non-AI result without pretending AI ran
  if (!isGeminiConfigured()) {
    console.warn('GEMINI_API_KEY not configured. Returning transparent RxNorm/openFDA-only result.');
    const analysis = buildNonGeminiTransparentResult({
      medicines,
      preferredLanguage,
      labelResults,
      openFDAFindings,
      duplicateIngredients,
      hasVerifiedOpenFDA,
      deterministicWarnings,
      emergencyWarning
    });
    return {
      analysis,
      sourceType: hasVerifiedOpenFDA ? 'OPENFDA_AND_RXNORM_ONLY' : 'UNVERIFIED_AI_UNAVAILABLE'
    };
  }

  // 3. Call Gemini ONLY for educational explanation & translation of non-identifying medicine & label facts
  const languageDirective = getLanguageDirective(preferredLanguage);

  const sourceType = hasVerifiedOpenFDA
    ? 'OPENFDA_RXNORM_AND_AI_EXPLANATION'
    : 'AI_EDUCATIONAL_REVIEW_ONLY';

  const systemPrompt = `
You are HealBuddy AI, an educational medication explainer and translator.

LANGUAGE REQUIREMENT:
- ${languageDirective}

CRITICAL SAFETY & SOURCE BOUNDARY RULES:
1. You are ONLY translating and explaining the verified RxNorm and openFDA findings provided below in plain language.
2. NEVER invent, guess, or add new drug interaction pairs or Major/Moderate/Minor severity ratings. Verified label cross-mentions are computed strictly by our backend from openFDA; do NOT output a new interaction list.
3. For each index in OPENFDA_LABEL_CROSS_MENTIONS_DETECTED, provide a plain-language educational explanation/translation in "concernExplanations" matching the exact array length and respecting whether the excerpt was an explicit warning, ambiguous mention, or negated/no-interaction statement.
4. Clearly communicate that openFDA is NOT a comprehensive pairwise drug-drug interaction database.
5. Ask the user to verify exact active ingredients on medicine packaging.
6. NEVER recommend starting, stopping, or changing any medication, and NEVER suggest dosages.
7. NEVER claim or imply "All Safe" even when zero openFDA cross-mentions exist.
8. Return ONLY valid JSON matching this exact schema:
{
  "summary": "Clear, cautious educational summary explaining what RxNorm/openFDA checked and key uncertainties",
  "concernExplanations": ["Plain-language translated explanation for openFDA finding index 0 (if any)"],
  "missingInformation": ["Optional additional clinical uncertainty note"],
  "recommendedNextSteps": ["Step 1: verify active ingredients", "Step 2: consult pharmacist or doctor"]
}
`.trim();

  // Send ONLY generic/entered medicine names and non-identifying RxNorm/openFDA summaries (NO user PII, NO additionalInfo, NO personal dosing schedule)
  const userPrompt = `
MEDICINE NAMES TO EXPLAIN (NO PATIENT PII):
${JSON.stringify(
  medicines.map((m, idx) => ({
    medicineName: m.name,
    rxnormStatus: labelResults[idx].rxnormStatus,
    rxnormNormalizedName: labelResults[idx].rxnormNormalizedName || '',
    hasOfficialFDALabel: labelResults[idx].hasOfficialLabelData,
    matchedGeneric: labelResults[idx].matchedGeneric || ''
  })),
  null,
  2
)}

OPENFDA_LABEL_CROSS_MENTIONS_DETECTED (count=${openFDAFindings.length}):
${JSON.stringify(
  openFDAFindings.map((f) => ({
    medicinesInvolved: f.medicinesInvolved,
    evidenceClassification: f.evidenceClassification,
    concern: f.concern,
    severity: f.severity,
    evidenceNote: f.evidenceNote
  })),
  null,
  2
)}

VERIFIED_DUPLICATE_ACTIVE_INGREDIENTS (count=${duplicateIngredients.length}):
${JSON.stringify(
  duplicateIngredients.map((d) => ({
    ingredient: d.ingredient,
    medicines: d.medicines,
    verified: d.verified
  })),
  null,
  2
)}

Provide ONLY educational explanations and translations in the requested JSON format.
`.trim();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const url = getGeminiEndpoint();

    const response = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(apiKey),
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }]
          }
        ],
        generationConfig: {
          temperature: 0.15,
          topP: 0.8,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json'
        }
      })
    });

    clearTimeout(timeoutId);

    if (response.status === 429) {
      const err = new Error(
        'The AI explanation service is temporarily busy due to rate limits. Please wait a moment and try again.'
      );
      err.statusCode = 429;
      err.code = 'RATE_LIMITED';
      throw err;
    }

    if (!response.ok) {
      const errText = redactApiKeyInText(await response.text().catch(() => ''));
      console.error(`Gemini Drug Checker API error (${response.status}):`, errText);
      const err = new Error(
        'The AI explanation service is temporarily unavailable. Please consult a pharmacist or try again shortly.'
      );
      err.statusCode = 503;
      err.code = 'AI_UNAVAILABLE';
      throw err;
    }

    const data = await response.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      const err = new Error('Empty response received from AI explanation service.');
      err.statusCode = 502;
      err.code = 'AI_EMPTY_RESPONSE';
      throw err;
    }

    const cleanJson = candidateText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJson);

    const translatedExplanations = Array.isArray(parsed.concernExplanations)
      ? parsed.concernExplanations
      : [];

    const verifiedConcerns = openFDAFindings.map((finding, idx) => ({
      ...finding,
      explanation:
        typeof translatedExplanations[idx] === 'string' && translatedExplanations[idx].trim()
          ? translatedExplanations[idx].trim()
          : finding.explanation
    }));

    const aiMissingInfo = Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [];
    const mergedMissingInfo = Array.from(new Set([...deterministicWarnings, ...aiMissingInfo]));

    const analysis = {
      verificationStatus: hasVerifiedOpenFDA
        ? 'openFDA Labels + RxNorm Checked (Not a Comprehensive DDI Database) + AI Explanation'
        : 'Unverified — No FDA Label Match (AI Educational Explanation Only)',
      aiExplanationAvailable: true,
      aiStatusMessage:
        'Educational explanations and translations provided via Gemini AI; drug facts sourced strictly from RxNorm & openFDA (not a comprehensive pairwise DDI database).',
      sourceDescription: hasVerifiedOpenFDA
        ? 'Drug labels and active ingredients were checked via NLM RxNorm and openFDA Drug Labels. Note: openFDA is NOT a comprehensive pairwise drug-drug interaction database. Gemini AI provided only plain-language educational explanations and translations.'
        : 'No matching official FDA prescribing labels were found for these entries, and openFDA is not a comprehensive pairwise DDI database. Gemini AI provided general educational guidance only—verify with a pharmacist.',
      summary: parsed.summary || '',
      potentialConcerns: verifiedConcerns,
      duplicateIngredients,
      missingInformation: mergedMissingInfo,
      verifiedSourcesUsed: labelResults.map((r) => ({
        medicine: r.medicine,
        rxnormStatus: r.rxnormStatus,
        rxnormRxcui: r.rxnormRxcui,
        rxnormNormalizedName: r.rxnormNormalizedName,
        matchedGeneric: r.matchedGeneric,
        activeIngredients: r.activeIngredients,
        source: r.source,
        hasOfficialLabelData: r.hasOfficialLabelData
      })),
      recommendedNextSteps: Array.isArray(parsed.recommendedNextSteps)
        ? parsed.recommendedNextSteps
        : [
            'Verify exact medicine names and active ingredients on your medication packaging.',
            'Consult a licensed pharmacist or doctor before making any medication decisions.'
          ],
      emergencyWarning,
      disclaimer:
        preferredLanguage === 'Hindi'
          ? 'यह टूल केवल शैक्षणिक दवा जानकारी प्रदान करता है और यह फार्मासिस्ट या डॉक्टर की सलाह का विकल्प नहीं है।'
          : preferredLanguage === 'Hinglish'
          ? 'Yeh tool sirf educational drug information ke liye hai aur pharmacist ya doctor ki salah ki jagah nahi le sakta.'
          : DRUG_CHECKER_DISCLAIMER
    };

    return {
      analysis,
      sourceType
    };
  } catch (error) {
    clearTimeout(timeoutId);

    if (emergencyWarning.isEmergency) {
      const analysis = buildNonGeminiTransparentResult({
        medicines,
        preferredLanguage,
        labelResults,
        openFDAFindings,
        duplicateIngredients,
        hasVerifiedOpenFDA,
        deterministicWarnings,
        emergencyWarning
      });
      return {
        analysis,
        sourceType: hasVerifiedOpenFDA ? 'OPENFDA_AND_RXNORM_ONLY' : 'UNVERIFIED_AI_UNAVAILABLE'
      };
    }

    if (error.statusCode) {
      throw error;
    }

    const serviceErr = new Error(
      'Unable to complete AI explanation right now. Please consult a pharmacist or try again shortly.'
    );
    serviceErr.statusCode = error.name === 'AbortError' ? 504 : 503;
    serviceErr.code = error.name === 'AbortError' ? 'AI_TIMEOUT' : 'AI_UNAVAILABLE';
    throw serviceErr;
  }
};

/**
 * Search medicines from local common catalog + optional NLM RxNorm approximateMatch API.
 */
const searchMedicines = async (query = '') => {
  const clean = sanitizeText(query, 80);
  if (!clean) {
    return COMMON_MEDICINES_CATALOG.slice(0, 10);
  }

  const lower = clean.toLowerCase();
  const localMatches = COMMON_MEDICINES_CATALOG.filter((item) =>
    item.toLowerCase().includes(lower)
  );

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);
  try {
    const url = `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(clean)}&maxEntries=8`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const candidates = data?.approximateGroup?.candidate || [];
      const rxNames = candidates
        .filter((c) => typeof c.name === 'string' && c.name.trim().length > 0 && c.name.length <= 80 && Number(c.score || 0) >= 60)
        .map((c) => c.name.trim());

      const combined = Array.from(new Set([...localMatches, ...rxNames]));
      return combined.slice(0, 12);
    }
  } catch {
    clearTimeout(timeoutId);
  }

  return localMatches.slice(0, 12);
};

module.exports = {
  DRUG_CHECKER_DISCLAIMER,
  COMMON_MEDICINES_CATALOG,
  sanitizeText,
  validateAndSanitizeMedicines,
  normalizeIngredientKey,
  extractExplicitCatalogIngredientHints,
  isConfidentApproximateCandidate,
  normalizeWithRxNorm,
  lookupOpenFDADrugLabel,
  detectVerifiedDuplicateIngredients,
  classifyOpenFDALabelExcerpt,
  extractOpenFDALabelCrossMentions,
  buildDeterministicMissingInfoWarnings,
  analyzeDrugInteractions,
  searchMedicines
};
