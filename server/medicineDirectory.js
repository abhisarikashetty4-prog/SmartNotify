const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const DEFAULT_INDIAN_DATASET_PATH = path.join(__dirname, "data", "indian_medicines.csv.gz");
const indianDatasetCache = new Map();
const openFdaSaltLabelCache = new Map();

const MEDICINE_SYNONYMS = {
    paracetamol: "acetaminophen",
    amoxycillin: "amoxicillin",
    cefalexin: "cephalexin",
    chlorphenamine: "chlorpheniramine",
    salbutamol: "albuterol",
    adrenaline: "epinephrine",
    noradrenaline: "norepinephrine",
    frusemide: "furosemide",
    glibenclamide: "glyburide",
    lignocaine: "lidocaine",
    pethidine: "meperidine",
    thyroxine: "levothyroxine"
};

const INN_EQUIVALENT_GROUPS = Object.entries(MEDICINE_SYNONYMS).reduce((acc, [uk, us]) => {
    acc[uk] = [uk, us];
    acc[us] = [us, uk];
    return acc;
}, {});

const NOT_AVAILABLE_MESSAGE = "Verified information for this medicine is currently unavailable.";

const LEADING_SECTION_HEADER_RE =
    /^(?:\d+(?:\.\d+)?\s+)?(?:INDICATIONS\s+AND\s+USAGE|DOSAGE\s+AND\s+ADMINISTRATION|DOSAGE\s+FORMS\s+AND\s+STRENGTHS|CONTRAINDICATIONS|WARNINGS\s+AND\s+PRECAUTIONS|BOXED\s+WARNING|ADVERSE\s+REACTIONS|DRUG\s+INTERACTIONS|CLINICAL\s+PHARMACOLOGY|MECHANISM\s+OF\s+ACTION|PRECAUTIONS|WARNINGS|PURPOSE|USES|DIRECTIONS|ACTIVE\s+INGREDIENTS?|STORAGE\s+AND\s+HANDLING|HOW\s+SUPPLIED|OTHER\s+INFORMATION)\s*:?\s*/i;

function truncateAtSentenceBoundary(text, maxLen) {
    if (!text || text.length <= maxLen) return text;
    const slice = text.slice(0, maxLen);
    const sentenceEnd = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
    if (sentenceEnd >= Math.floor(maxLen * 0.45)) {
        return slice.slice(0, sentenceEnd + 1).trim();
    }
    const lastSpace = slice.lastIndexOf(" ");
    const cutoff = lastSpace >= Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice.slice(0, maxLen - 1);
    return `${cutoff.trim()}…`;
}

function summarizeLabelField(values, maxLen = 750) {
    if (!Array.isArray(values)) {
        if (typeof values === "string" && values.trim()) {
            const cleaned = values.replace(/\s+/g, " ").trim().replace(LEADING_SECTION_HEADER_RE, "").trim();
            return cleaned ? truncateAtSentenceBoundary(cleaned, maxLen) : "";
        }
        return "";
    }
    const paragraphs = [];
    const seen = new Set();
    for (const raw of values) {
        let cleaned = String(raw || "").replace(/\s+/g, " ").trim();
        if (!cleaned) continue;
        cleaned = cleaned.replace(LEADING_SECTION_HEADER_RE, "").trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        paragraphs.push(cleaned);
    }
    if (!paragraphs.length) return "";
    return truncateAtSentenceBoundary(paragraphs.join("\n\n"), maxLen);
}

function combineLabelSections(sections, maxLen = 850) {
    const parts = [];
    const seen = new Set();
    for (const section of sections) {
        const formatted = summarizeLabelField(section, maxLen);
        if (!formatted) continue;
        const key = formatted.slice(0, 100).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        parts.push(formatted);
    }
    if (!parts.length) return "";
    return truncateAtSentenceBoundary(parts.join("\n\n"), maxLen);
}

function extractStrengthFromActiveIngredients(values) {
    if (!Array.isArray(values) || !values.length) return "";
    const joined = values
        .map((v) => String(v || "").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join("; ");
    if (!joined) return "";
    const strengthMatches = joined.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:ml|g))?/gi);
    const uniqueStrengths = strengthMatches ? [...new Set(strengthMatches.map((s) => s.trim()))].slice(0, 5) : [];
    return uniqueStrengths.join(", ");
}

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 8000, providerName = "Medicine reference") {
    if (typeof AbortController === "undefined" || options.signal) {
        return fetchImpl(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetchImpl(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (err?.name === "AbortError") {
            const timeoutErr = new Error(`${providerName} request timed out.`);
            timeoutErr.status = 504;
            timeoutErr.isTimeout = true;
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

async function parseJsonResponseSafely(response, providerName = "Medicine reference") {
    const status = Number(response?.status || 0);
    const contentType = String(response?.headers?.get?.("content-type") || "").toLowerCase();
    let rawText = "";
    if (typeof response?.text === "function") {
        rawText = await response.text();
    } else if (typeof response?.json === "function") {
        const parsed = await response.json();
        return { data: parsed, contentType, status };
    }

    const trimmed = String(rawText || "").trim();
    if (
        contentType.includes("text/html") ||
        contentType.includes("application/xhtml") ||
        contentType.includes("xml") ||
        trimmed.startsWith("<")
    ) {
        const err = new Error(`${providerName} returned an HTML/XML response (HTTP ${status || "unknown"}) instead of JSON.`);
        err.status = status;
        err.isNonJson = true;
        throw err;
    }

    try {
        return { data: trimmed ? JSON.parse(trimmed) : null, contentType, status };
    } catch {
        const err = new Error(`${providerName} returned invalid non-JSON data (HTTP ${status || "unknown"}).`);
        err.status = status;
        err.isNonJson = true;
        throw err;
    }
}

function translateMedicineSynonyms(text) {
    const cleaned = String(text || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return "";
    const fullLower = cleaned.toLowerCase();
    if (MEDICINE_SYNONYMS[fullLower]) return MEDICINE_SYNONYMS[fullLower];
    return cleaned
        .split(/\s+/)
        .map((tok) => MEDICINE_SYNONYMS[tok.toLowerCase()] || tok)
        .join(" ");
}

function parseMedicineSearchQuery(rawQuery) {
    const cleaned = String(rawQuery || "").replace(/["\\]/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned) {
        return { raw: "", baseName: "", translatedBase: "", strengthValue: "", strengthToken: "" };
    }

    const strengthRe = /(?:^|\s)(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu|%)?(?=$|\s)/gi;
    const matches = [...cleaned.matchAll(strengthRe)];
    let strengthValue = "";
    let strengthToken = "";
    let baseName = cleaned;

    if (matches.length > 0) {
        const last = matches[matches.length - 1];
        strengthValue = String(last[1] || "").trim();
        strengthToken = [last[1], last[2]].filter(Boolean).join(" ").trim();
        baseName = cleaned.replace(last[0], " ").replace(/\s+/g, " ").trim();
    }

    if (!baseName) {
        baseName = cleaned;
        strengthValue = "";
        strengthToken = "";
    }

    return {
        raw: cleaned,
        baseName,
        translatedBase: translateMedicineSynonyms(baseName),
        strengthValue,
        strengthToken
    };
}

function formatOpenFdaPrescriptionClassification(productTypes = []) {
    const joined = (Array.isArray(productTypes) ? productTypes : [productTypes]).join(" ").toUpperCase();
    if (!joined.trim()) return NOT_AVAILABLE_MESSAGE;
    if (joined.includes("PRESCRIPTION")) {
        return "Prescription Only (Rx — U.S. FDA classification; verify Indian CDSCO schedule with a pharmacist)";
    }
    if (joined.includes("OTC")) {
        return "Over-the-Counter (OTC — U.S. FDA classification; verify Indian CDSCO schedule locally)";
    }
    return `${joined} (U.S. FDA classification)`;
}

function formatUsesInSimpleEnglish(rawUses) {
    const text = String(rawUses || "").trim();
    if (!text) return NOT_AVAILABLE_MESSAGE;
    const lower = text.toLowerCase();
    const hints = [];
    if (/analgesic|pain|ache/.test(lower)) hints.push("pain relief");
    if (/antipyretic|fever/.test(lower)) hints.push("fever reduction");
    if (/anti-inflammatory|inflammation|arthritis|swelling/.test(lower)) hints.push("reducing inflammation/swelling");
    if (/antibiotic|antibacterial|bacterial infection/.test(lower)) hints.push("treating bacterial infections");
    if (/antihypertensive|high blood pressure|hypertension/.test(lower)) hints.push("lowering high blood pressure");
    if (/diabetes|glycemic|blood sugar/.test(lower)) hints.push("managing blood sugar (diabetes)");
    if (/acid|reflux|ulcer|gerd|proton pump/.test(lower)) hints.push("reducing stomach acid / reflux");
    if (/cholesterol|lipid/.test(lower)) hints.push("managing cholesterol levels");
    if (/allergy|antihistamine|allergic/.test(lower)) hints.push("allergy symptom relief");
    if (/asthma|bronchodilator|wheezing/.test(lower)) hints.push("easing breathing / airway spasm");
    if (!hints.length) return text;
    return `Plain-language summary: Commonly approved for ${hints.join(", ")}.\n\nOfficial indication details: ${text}`;
}

function buildGroundedSimpleExplanation(raw = {}) {
    const parts = [];
    const usesRaw = String(raw.uses || raw.purpose || "").trim();
    const howRaw = String(raw.howItWorks || "").trim();
    const rxRaw = String(raw.prescriptionClassification || "").trim();
    const precRaw = String(raw.importantPrecautions || raw.warningsAndContraindications || raw.precautions || "").trim();

    if (usesRaw && usesRaw !== NOT_AVAILABLE_MESSAGE) {
        parts.push(`Uses: ${truncateAtSentenceBoundary(usesRaw, 220)}`);
    }
    if (howRaw && howRaw !== NOT_AVAILABLE_MESSAGE) {
        parts.push(`How it works: ${truncateAtSentenceBoundary(howRaw, 200)}`);
    }
    if (rxRaw && rxRaw !== NOT_AVAILABLE_MESSAGE) {
        parts.push(`Classification: ${rxRaw}`);
    }
    if (precRaw && precRaw !== NOT_AVAILABLE_MESSAGE) {
        parts.push(`Key precautions: ${truncateAtSentenceBoundary(precRaw, 200)}`);
    }
    if (!parts.length) {
        return NOT_AVAILABLE_MESSAGE;
    }
    return `${parts.join(" ")}\n\n(Plain-language summary generated strictly from verified source fields—no uses, ingredients, side effects, interactions, or dosage are inferred.)`;
}

function normalizeMedicineRecord(raw = {}) {
    const medicineName = String(raw.medicineName || raw.brandName || raw.genericName || "").trim();
    if (!medicineName) return null;
    const salt = String(raw.saltComposition || raw.composition || "").trim() || NOT_AVAILABLE_MESSAGE;
    const usesRaw = String(raw.uses || raw.purpose || "").trim();
    const uses = usesRaw ? formatUsesInSimpleEnglish(usesRaw) : NOT_AVAILABLE_MESSAGE;
    const precautions =
        String(raw.importantPrecautions || raw.warningsAndContraindications || raw.precautions || "").trim() ||
        NOT_AVAILABLE_MESSAGE;
    const sideEffects = String(raw.sideEffects || "").trim() || NOT_AVAILABLE_MESSAGE;
    const howItWorks = String(raw.howItWorks || "").trim() || NOT_AVAILABLE_MESSAGE;
    const drugInteractions = String(raw.drugInteractions || "").trim() || NOT_AVAILABLE_MESSAGE;
    const prescriptionClassification =
        String(raw.prescriptionClassification || "").trim() || NOT_AVAILABLE_MESSAGE;
    const manufacturer = String(raw.manufacturer || "").trim() || NOT_AVAILABLE_MESSAGE;
    const strengthAndForm = String(raw.strengthAndForm || "").trim() || NOT_AVAILABLE_MESSAGE;
    const simpleExplanation = buildGroundedSimpleExplanation({
        uses: usesRaw,
        howItWorks,
        prescriptionClassification,
        importantPrecautions: precautions
    });

    return {
        id: String(raw.id || `${medicineName}-${raw.genericName || ""}`).trim(),
        medicineName,
        brandName: String(raw.brandName || "").trim() || NOT_AVAILABLE_MESSAGE,
        genericName: String(raw.genericName || "").trim() || NOT_AVAILABLE_MESSAGE,
        saltComposition: salt,
        composition: salt,
        category: String(raw.category || "").trim() || "General Medication",
        strengthAndForm,
        route: String(raw.route || "").trim(),
        uses,
        purpose: uses,
        simpleExplanation,
        howItWorks,
        manufacturer,
        importantPrecautions: precautions,
        warningsAndContraindications: precautions,
        precautions,
        sideEffects,
        drugInteractions,
        prescriptionClassification,
        officialDirections: String(raw.officialDirections || "").trim(),
        storage: String(raw.storage || "").trim() || NOT_AVAILABLE_MESSAGE,
        splSetId: String(raw.splSetId || "").trim(),
        sourceOrigin: raw.sourceOrigin === "Indian" ? "Indian" : "International",
        country: String(raw.country || (raw.sourceOrigin === "Indian" ? "India" : "United States")).trim(),
        matchType: String(raw.matchType || "").trim(),
        verifiedActiveIngredient: Boolean(raw.verifiedActiveIngredient),
        verifiedStrength: Boolean(raw.verifiedStrength),
        isVerifiedGenericAlternative: Boolean(raw.isVerifiedGenericAlternative),
        source: String(raw.source || "").trim() || "Connected Drug Reference",
        regulatoryNote: String(raw.regulatoryNote || "").trim(),
        referenceUrl: String(raw.referenceUrl || "").trim()
    };
}

const SAFE_BRAND_MODIFIER_WORDS = new Set([
    "tablet",
    "tablets",
    "caplet",
    "caplets",
    "capsule",
    "capsules",
    "syrup",
    "gel",
    "cream",
    "ointment",
    "suspension",
    "solution",
    "injection",
    "usp",
    "ip",
    "bp",
    "regular",
    "extra",
    "strength",
    "er",
    "xr",
    "sr",
    "cr",
    "mg",
    "mcg",
    "g",
    "ml",
    "iu"
]);

function tokenizeWords(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
}

function escapeRegExp(text) {
    return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function arraysEqual(a, b) {
    return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

function hasVerifiedIngredientAndStrength(item, parsed, queryTerm) {
    const genericText = `${item.genericName || ""} ${item.saltComposition || ""}`.toLowerCase();
    const hasGenericValue =
        Boolean(item.genericName && item.genericName !== "Not listed" && item.genericName !== NOT_AVAILABLE_MESSAGE) ||
        Boolean(item.saltComposition && item.saltComposition !== NOT_AVAILABLE_MESSAGE);
    if (!hasGenericValue) return { verifiedActiveIngredient: false, verifiedStrength: false };

    const termTokens = tokenizeWords(queryTerm || parsed.baseName);
    const activeMatchesTerm =
        termTokens.length > 0 &&
        termTokens.every((t) => genericText.includes(t) || (t.length >= 5 && tokenizeWords(genericText).some((gw) => gw.startsWith(t))));
    const strengthRe = parsed.strengthValue
        ? new RegExp(`\\b${escapeRegExp(parsed.strengthValue)}\\b`, "i")
        : null;
    const strengthText = `${item.strengthAndForm || ""} ${item.saltComposition || ""}`;
    const hasKnownStrength =
        Boolean(item.strengthAndForm && item.strengthAndForm !== NOT_AVAILABLE_MESSAGE) ||
        /\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)\b/i.test(strengthText);
    const verifiedStrength = strengthRe ? strengthRe.test(strengthText) : hasKnownStrength;
    return {
        verifiedActiveIngredient: hasGenericValue && activeMatchesTerm,
        verifiedStrength
    };
}

function evaluateOpenFdaRecordMatch(item, parsed, { searchType = "all", queryTerm = "", isGenericCandidate = false } = {}) {
    if (!item) return null;
    const queryBaseWords = tokenizeWords(parsed.baseName || queryTerm).filter((w) => w !== String(parsed.strengthValue || "").toLowerCase());
    const strengthVal = String(parsed.strengthValue || "").toLowerCase();
    const strengthRe = strengthVal ? new RegExp(`\\b${escapeRegExp(strengthVal)}\\b`, "i") : null;
    const itemStrengthHay = `${item.strengthAndForm || ""} ${item.saltComposition || ""} ${item.brandName || ""}`;
    const strengthMatchesIfRequested = !strengthRe || strengthRe.test(itemStrengthHay);

    // 1) Check exact brand match (ignoring unrelated brand combinations like "DOLO - NeuroBion" or "Crocin MAX")
    const brandRaw = item.brandName && item.brandName !== "Not listed" && item.brandName !== NOT_AVAILABLE_MESSAGE ? item.brandName : "";
    const coreBrandWords = tokenizeWords(brandRaw).filter(
        (w) => !SAFE_BRAND_MODIFIER_WORDS.has(w) && (!strengthVal || w !== strengthVal)
    );
    const isExactBrand =
        !isGenericCandidate &&
        brandRaw &&
        queryBaseWords.length > 0 &&
        arraysEqual(coreBrandWords, queryBaseWords) &&
        strengthMatchesIfRequested;

    // 2) Check verified generic / active-ingredient match
    const { verifiedActiveIngredient, verifiedStrength } = hasVerifiedIngredientAndStrength(
        item,
        parsed,
        queryTerm || parsed.translatedBase || parsed.baseName
    );
    const allowGenericMatch = searchType !== "brand" && searchType !== "intl_brand" && searchType !== "indian_brand";
    const isVerifiedGeneric =
        allowGenericMatch &&
        verifiedActiveIngredient &&
        (!parsed.strengthValue || verifiedStrength);

    // 3) Check manufacturer or category match
    const mfgText = item.manufacturer !== NOT_AVAILABLE_MESSAGE ? item.manufacturer.toLowerCase() : "";
    const isManufacturerMatch =
        (searchType === "manufacturer" || (searchType === "all" && !isGenericCandidate)) &&
        queryBaseWords.length > 0 &&
        queryBaseWords.every((w) => mfgText.includes(w));

    const catHay = `${item.category || ""} ${item.uses || ""}`.toLowerCase();
    const isCategoryMatch =
        searchType === "category" &&
        queryBaseWords.length > 0 &&
        queryBaseWords.every((w) => catHay.includes(w));

    if (!isExactBrand && !isVerifiedGeneric && !isManufacturerMatch && !isCategoryMatch) {
        return null;
    }

    const matchType = isExactBrand
        ? "exact-brand"
        : isVerifiedGeneric
          ? "generic-verified"
          : isManufacturerMatch
            ? "manufacturer-match"
            : "category-match";

    return {
        ...item,
        matchType,
        verifiedActiveIngredient,
        verifiedStrength,
        isVerifiedGenericAlternative: Boolean(verifiedActiveIngredient && verifiedStrength && matchType === "generic-verified")
    };
}

function parseOpenFdaLabelRecord(record) {
    if (!record || typeof record !== "object") return null;
    const openfda = record.openfda || {};
    const brandName = openfda.brand_name?.[0] || "";
    const genericName = openfda.generic_name?.[0] || "";
    const substanceNames = Array.isArray(openfda.substance_name) ? openfda.substance_name.filter(Boolean) : [];
    const category = openfda.pharm_class_epc?.[0] || openfda.product_type?.[0] || "";
    const medicineName = brandName || genericName || substanceNames.join(", ");
    if (!medicineName) return null;

    const saltComposition =
        summarizeLabelField(record.active_ingredient, 650) ||
        (substanceNames.length ? substanceNames.join(", ") : "");
    const dosageForm = Array.isArray(openfda.dosage_form) && openfda.dosage_form.length ? openfda.dosage_form[0] : "";
    const activeStrength = extractStrengthFromActiveIngredients(record.active_ingredient);
    const strengthAndForm =
        summarizeLabelField(record.dosage_forms_and_strengths, 550) ||
        [activeStrength, dosageForm].filter(Boolean).join(" · ");
    const route = Array.isArray(openfda.route) && openfda.route.length ? openfda.route.join(", ") : "";
    const uses =
        summarizeLabelField(record.purpose, 750) ||
        summarizeLabelField(record.indications_and_usage, 850) ||
        "";
    const howItWorks =
        summarizeLabelField(record.mechanism_of_action, 700) ||
        summarizeLabelField(record.clinical_pharmacology, 700) ||
        "";
    const sideEffects =
        summarizeLabelField(record.adverse_reactions, 850) ||
        combineLabelSections([record.stop_use, record.when_using], 800) ||
        "";
    const precautions = combineLabelSections(
        [
            record.boxed_warning,
            record.warnings_and_cautions,
            record.warnings,
            record.contraindications,
            record.precautions,
            record.do_not_use
        ],
        900
    );
    const drugInteractions = summarizeLabelField(record.drug_interactions, 750) || "";
    const officialDirections = summarizeLabelField(record.dosage_and_administration, 850) || "";
    const storage =
        summarizeLabelField(record.storage_and_handling, 450) ||
        summarizeLabelField(record.how_supplied, 450) ||
        "";
    const manufacturer = Array.isArray(openfda.manufacturer_name) && openfda.manufacturer_name.length
        ? openfda.manufacturer_name[0]
        : "";
    const splSetId = Array.isArray(openfda.spl_set_id) && openfda.spl_set_id.length ? openfda.spl_set_id[0] : "";
    const referenceUrl = splSetId
        ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(splSetId)}`
        : "https://dailymed.nlm.nih.gov/dailymed/";

    return normalizeMedicineRecord({
        id: record.id || `${medicineName}-${genericName}`,
        medicineName,
        brandName,
        genericName: genericName || substanceNames.join(", "),
        saltComposition,
        category,
        strengthAndForm,
        route,
        uses,
        howItWorks,
        manufacturer,
        importantPrecautions: precautions,
        sideEffects,
        drugInteractions,
        prescriptionClassification: formatOpenFdaPrescriptionClassification(openfda.product_type),
        officialDirections,
        storage,
        splSetId,
        sourceOrigin: "International",
        source: "U.S. FDA / OpenFDA Drug Label (International)",
        regulatoryNote: "U.S. FDA regulatory label (United States international reference — not an Indian product or Indian CDSCO approval).",
        referenceUrl
    });
}

function resolveIndianDatasetConfig(env = process.env) {
    const hasExplicit = Boolean(env && Object.prototype.hasOwnProperty.call(env, "INDIAN_MEDICINE_DATASET_PATH"));
    if (hasExplicit) {
        const rawPath = String(env.INDIAN_MEDICINE_DATASET_PATH || "").trim();
        return {
            configured: Boolean(rawPath),
            filePath: rawPath ? path.resolve(rawPath) : "",
            isBundledDefault: false
        };
    }
    if ((env === process.env || env?.USE_BUNDLED_INDIAN_DATASET === "true") && fs.existsSync(DEFAULT_INDIAN_DATASET_PATH)) {
        return {
            configured: true,
            filePath: DEFAULT_INDIAN_DATASET_PATH,
            isBundledDefault: true
        };
    }
    return { configured: false, filePath: "", isBundledDefault: false };
}

function getIndianMedicineSourcesStatus(env = process.env) {
    const datasetCfg = resolveIndianDatasetConfig(env);
    return {
        abdmDrugRegistry: {
            configured: Boolean(
                env?.ABDM_CLIENT_ID?.trim() &&
                env?.ABDM_CLIENT_SECRET?.trim() &&
                env?.ABDM_DRUG_REGISTRY_BASE_URL?.trim()
            ),
            requirement: "Requires ABDM Gateway Client ID, Client Secret, and Registry Base URL in backend env."
        },
        nrcesDisb: {
            configured: Boolean(env?.NRCES_DISB_BASE_URL?.trim()),
            requirement: "Requires deployed C-DAC NRCeS Drug Information Service Bundle URL (NRCES_DISB_BASE_URL) in backend env."
        },
        cdsco: {
            configured: Boolean(env?.CDSCO_API_URL?.trim()),
            requirement: "CDSCO portal has no public unauthenticated REST API; requires an approved regulatory endpoint (CDSCO_API_URL)."
        },
        indianDataset: {
            configured: datasetCfg.configured && fs.existsSync(datasetCfg.filePath),
            requirement: datasetCfg.isBundledDefault
                ? "Connected (Bundled MIT-licensed Indian Medicine Dataset — 253,973 Indian brand/salt records; custom override via INDIAN_MEDICINE_DATASET_PATH)."
                : "Optional local verified Indian dataset file path (JSON/TSV/CSV/CSV.GZ via INDIAN_MEDICINE_DATASET_PATH)."
        },
        rxNorm: {
            configured: true,
            requirement: "Connected (U.S. NLM RxNorm public REST API for spelling suggestions and generic normalization)."
        },
        openFda: {
            configured: true,
            requirement: "Connected (U.S. FDA OpenFDA public drug label API — used for international labels and clinical reference of verified salts)."
        }
    };
}

/**
 * Parse a single RFC-4180 CSV line supporting quoted commas and escaped quotes.
 * @param {string} line
 * @returns {string[]}
 */
function parseCsvLine(line) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === "\"") {
            if (inQuotes && line[i + 1] === "\"") {
                cur += "\"";
                i += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === "," && !inQuotes) {
            out.push(cur);
            cur = "";
        } else {
            cur += ch;
        }
    }
    out.push(cur);
    return out;
}

/**
 * Parse comma-separated Indian dataset text (header row + data rows) into row objects.
 * @param {string} rawText
 * @returns {object[]}
 */
function parseIndianCsvDataset(rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    if (lines.length < 2) return [];
    let headerIdx = 0;
    while (headerIdx < lines.length && !lines[headerIdx].trim()) headerIdx += 1;
    if (headerIdx >= lines.length - 1) return [];
    const headers = parseCsvLine(lines[headerIdx]).map((h) => h.trim());
    const idx = {
        id: headers.indexOf("id"),
        name: headers.indexOf("name"),
        discontinued: headers.indexOf("Is_discontinued"),
        mfr: headers.indexOf("manufacturer_name"),
        type: headers.indexOf("type"),
        pack: headers.indexOf("pack_size_label"),
        s1: headers.indexOf("short_composition1"),
        s2: headers.indexOf("short_composition2"),
        salt: headers.indexOf("salt_composition")
    };
    const isStandardCatalog = idx.name !== -1 && (idx.s1 !== -1 || idx.salt !== -1);
    const rows = [];
    for (let i = headerIdx + 1; i < lines.length; i += 1) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        const cols = parseCsvLine(line);
        if (isStandardCatalog) {
            rows.push({
                id: cols[idx.id] || "",
                name: (cols[idx.name] || "").trim(),
                Is_discontinued: (cols[idx.discontinued] || "FALSE").trim(),
                manufacturer_name: (cols[idx.mfr] || "").trim(),
                type: (cols[idx.type] || "").trim(),
                pack_size_label: (cols[idx.pack] || "").trim(),
                short_composition1: (cols[idx.s1] || "").trim(),
                short_composition2: idx.s2 !== -1 ? (cols[idx.s2] || "").trim() : "",
                salt_composition: idx.salt !== -1 ? (cols[idx.salt] || "").trim() : ""
            });
        } else {
            const row = {};
            headers.forEach((h, colIdx) => {
                row[h] = (cols[colIdx] || "").trim();
            });
            rows.push(row);
        }
    }
    return rows;
}

function parseIndianTsvDataset(rawText) {
    const lines = String(rawText || "").split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split("\t").map((h) => h.trim());
    return lines.slice(1).map((line) => {
        const cols = line.split("\t");
        const row = {};
        headers.forEach((h, i) => {
            row[h] = (cols[i] || "").trim();
        });
        return row;
    });
}

/**
 * Extract structured active ingredients, strengths, and formulation from an Indian dataset row.
 * @param {object} entry
 * @returns {{saltParts: string[], extractedSalts: Array<{name: string, strength: string, strengthNum: string}>, genericName: string, saltComposition: string, strengthAndForm: string, isDiscontinued: boolean}}
 */
function extractIndianCompositionDetails(entry = {}) {
    const explicitSalts = [entry.short_composition1, entry.short_composition2]
        .map((v) => String(v || "").trim())
        .filter(Boolean);
    const rawFallbackComp = String(
        entry.salt_composition || entry.saltComposition || entry.composition || entry.activeIngredients || ""
    ).trim();
    const saltParts =
        explicitSalts.length > 0
            ? explicitSalts
            : rawFallbackComp
              ? rawFallbackComp.split(/\s*\+\s*/).map((s) => s.trim()).filter(Boolean)
              : [];

    const extractedSalts = saltParts.map((part) => {
        const match = part.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        const rawName = (match ? match[1] : part).replace(/\b(?:IP|BP|USP)\b/gi, "").trim();
        const rawStrength = match ? String(match[2] || "").trim() : "";
        const numMatch = rawStrength.match(/(\d+(?:\.\d+)?)/);
        return {
            name: rawName || part,
            strength: rawStrength,
            strengthNum: numMatch ? numMatch[1] : ""
        };
    });

    const explicitGeneric = String(entry.genericName || entry.generic || entry.clinicalDrug || "").trim();
    const genericName =
        explicitGeneric || (extractedSalts.length > 0 ? extractedSalts.map((s) => s.name).join(" + ") : "");
    const saltComposition =
        saltParts.length > 0
            ? saltParts.join(" + ")
            : String(entry.saltComposition || entry.composition || entry.activeIngredients || "").trim();
    const strengthJoined = extractedSalts.map((s) => s.strength).filter(Boolean).join(" + ");
    const packOrForm = String(entry.doseForm || entry.formulation || entry.pack_size_label || "").trim();
    const strengthAndForm =
        String(entry.strengthAndForm || "").trim() ||
        [entry.strength || strengthJoined, packOrForm].filter(Boolean).join(" · ");
    const isDiscontinued = String(entry.Is_discontinued || entry.isDiscontinued || "").trim().toUpperCase() === "TRUE";

    return {
        saltParts,
        extractedSalts,
        genericName,
        saltComposition,
        strengthAndForm,
        isDiscontinued
    };
}

/**
 * Load and cache verified Indian medicine records from JSON, TSV, CSV, or CSV.GZ with mtime invalidation.
 * @param {string} resolvedPath
 * @returns {Array<{entry: object, compInfo: object, brandLower: string, genericLower: string, compLower: string, mfgLower: string, brandWords: string[], allWords: string[]}>}
 */
function loadIndexedIndianDataset(resolvedPath) {
    const stat = fs.statSync(resolvedPath);
    const cacheKey = `${resolvedPath}:${stat.mtimeMs}:${stat.size}`;
    const cached = indianDatasetCache.get(cacheKey);
    if (cached) return cached;

    const lowerPath = resolvedPath.toLowerCase();
    const rawBuffer = fs.readFileSync(resolvedPath);
    const content = lowerPath.endsWith(".gz")
        ? zlib.gunzipSync(rawBuffer).toString("utf8")
        : rawBuffer.toString("utf8");

    const baseLowerPath = lowerPath.endsWith(".gz") ? lowerPath.slice(0, -3) : lowerPath;
    let rawRows;
    if (baseLowerPath.endsWith(".csv")) {
        rawRows = parseIndianCsvDataset(content);
    } else if (baseLowerPath.endsWith(".tsv")) {
        rawRows = parseIndianTsvDataset(content);
    } else {
        const parsedJson = JSON.parse(content);
        rawRows = Array.isArray(parsedJson) ? parsedJson : Array.isArray(parsedJson?.items) ? parsedJson.items : [];
    }

    const indexed = rawRows
        .filter((entry) => entry && typeof entry === "object")
        .map((entry) => {
            const compInfo = extractIndianCompositionDetails(entry);
            const brand = String(entry.brandName || entry.tradeName || entry.name || "").trim();
            const generic = compInfo.genericName;
            const comp = compInfo.saltComposition;
            const mfg = String(entry.manufacturer || entry.manufacturerName || entry.manufacturer_name || "").trim();
            const brandLower = brand.toLowerCase();
            const genericLower = generic.toLowerCase();
            const compLower = comp.toLowerCase();
            const mfgLower = mfg.toLowerCase();
            return {
                entry,
                compInfo,
                brandLower,
                genericLower,
                compLower,
                mfgLower,
                strengthHay: `${brand} ${comp} ${entry.strength || ""} ${compInfo.strengthAndForm}`.toLowerCase(),
                brandWords: tokenizeWords(brand),
                genericWords: tokenizeWords(`${generic} ${comp}`),
                mfgWords: tokenizeWords(mfg),
                allWords: tokenizeWords(`${brand} ${generic} ${comp} ${mfg}`)
            };
        });

    if (indianDatasetCache.size > 4) {
        indianDatasetCache.clear();
    }
    indianDatasetCache.set(cacheKey, indexed);
    return indexed;
}

function getIndianEntrySourceMeta(entry, { isBundledDefault }) {
    if (entry.source) {
        return {
            source: String(entry.source),
            referenceUrl: String(entry.referenceUrl || "https://cdsco.gov.in"),
            regulatoryNote: "India · Verified Indian Medicine Dataset record."
        };
    }
    return {
        source: isBundledDefault
            ? "Indian Medicine Dataset (MIT, India)"
            : "Verified Indian Medicine Dataset (India)",
        referenceUrl: String(
            entry.referenceUrl ||
            (isBundledDefault
                ? "https://github.com/junioralive/Indian-Medicine-Dataset"
                : "https://cdsco.gov.in")
        ),
        regulatoryNote: isBundledDefault
            ? "India · Verified brand, manufacturer, pack size & salt composition from Indian Medicine Dataset (MIT)."
            : "India · Verified Indian Medicine Dataset record."
    };
}

async function queryIndianDatasetFile({ parsed, searchType, env = process.env }) {
    const datasetCfg = resolveIndianDatasetConfig(env);
    if (!datasetCfg.configured) return { configured: false, items: [] };
    if (!fs.existsSync(datasetCfg.filePath)) return { configured: true, items: [] };

    const indexed = loadIndexedIndianDataset(datasetCfg.filePath);
    const termTokens = tokenizeWords(parsed.baseName || parsed.raw);
    const strength = String(parsed.strengthValue || "").toLowerCase();
    const strengthBoundaryRe = strength
        ? new RegExp(`\\b${escapeRegExp(strength)}(?:\\s*(?:mg|mcg|g|ml|iu|%))?\\b`, "i")
        : null;
    const basePhraseLower = String(parsed.baseName || parsed.raw || "").toLowerCase().trim();
    const rawPhraseLower = String(parsed.raw || "").toLowerCase().trim();

    const hits = [];
    for (const row of indexed) {
        const hayWords =
            searchType === "brand" || searchType === "indian_brand"
                ? row.brandWords
                : searchType === "generic" || searchType === "composition" || searchType === "ingredient"
                  ? row.genericWords
                  : searchType === "manufacturer"
                    ? row.mfgWords
                    : row.allWords;

        const tokenHit =
            termTokens.length > 0 &&
            termTokens.every((t) => {
                const allowInnAlias =
                    searchType !== "brand" && searchType !== "indian_brand" && searchType !== "manufacturer";
                const variants = allowInnAlias && INN_EQUIVALENT_GROUPS[t] ? INN_EQUIVALENT_GROUPS[t] : [t];
                return variants.some((v) =>
                    hayWords.some((hw) => hw === v || (v.length >= 5 && hw.startsWith(v)))
                );
            });
        if (!tokenHit) continue;
        if (strengthBoundaryRe && !strengthBoundaryRe.test(row.strengthHay)) {
            continue;
        }

        const coreBrandWords = row.brandWords.filter(
            (w) => !SAFE_BRAND_MODIFIER_WORDS.has(w) && (!strength || w !== strength)
        );
        const exactBrandCore = termTokens.length > 0 && arraysEqual(coreBrandWords, termTokens);
        const exactBrandTokens = termTokens.length > 0 && termTokens.every((t) => row.brandWords.includes(t));
        const startsWithQuery =
            (rawPhraseLower && row.brandLower.startsWith(rawPhraseLower)) ||
            (basePhraseLower && new RegExp(`^${escapeRegExp(basePhraseLower)}\\b`, "i").test(row.brandLower));
        const isSingleIngredient = row.compInfo.extractedSalts.length === 1;

        let rankScore = 0;
        if (!row.compInfo.isDiscontinued) rankScore += 200;
        if (exactBrandCore) rankScore += 140;
        if (startsWithQuery) rankScore += 90;
        if (exactBrandTokens) rankScore += 60;
        if (strength && row.brandWords.includes(strength)) rankScore += 25;
        if (isSingleIngredient) rankScore += 15;
        rankScore -= Math.min(row.brandLower.length, 60) * 0.25;

        hits.push({ row, rankScore });
    }

    const activeHits = hits.filter((h) => !h.row.compInfo.isDiscontinued);
    const selectedPool = (activeHits.length > 0 ? activeHits : hits)
        .sort((a, b) => b.rankScore - a.rankScore)
        .slice(0, 8);

    const matched = selectedPool
        .map(({ row }) => {
            const { entry, compInfo } = row;
            const meta = getIndianEntrySourceMeta(entry, datasetCfg);
            const enrichedEntry = {
                ...entry,
                brandName: entry.brandName || entry.tradeName || entry.name || "",
                genericName: compInfo.genericName,
                saltComposition: compInfo.saltComposition,
                strengthAndForm: compInfo.strengthAndForm,
                manufacturer: entry.manufacturer || entry.manufacturerName || entry.manufacturer_name || "",
                category:
                    entry.therapeuticClass ||
                    entry.category ||
                    (entry.type ? `${entry.type.charAt(0).toUpperCase()}${entry.type.slice(1)}` : "Indian Medicine Registry"),
                extractedSalts: compInfo.extractedSalts,
                isDiscontinued: compInfo.isDiscontinued
            };
            const item = normalizeExternalIndianDrugItem(enrichedEntry, meta);
            if (!item) return null;
            return {
                ...item,
                extractedSalts: compInfo.extractedSalts,
                country: "India",
                matchType: "indian-dataset",
                verifiedActiveIngredient: item.genericName !== NOT_AVAILABLE_MESSAGE,
                verifiedStrength: item.strengthAndForm !== NOT_AVAILABLE_MESSAGE,
                isVerifiedGenericAlternative: false
            };
        })
        .filter(Boolean);

    return { configured: true, items: matched };
}

async function queryRxNormSpellingSuggestions(term, fetchImpl = fetch) {
    const cleaned = String(term || "").replace(/["\\]/g, " ").trim();
    if (!cleaned || cleaned.length < 3) return [];
    try {
        const res = await fetchWithTimeout(
            fetchImpl,
            `https://rxnav.nlm.nih.gov/REST/spellingsuggestions.json?name=${encodeURIComponent(cleaned)}`,
            { headers: { Accept: "application/json" } },
            5000,
            "NLM RxNorm Spelling"
        );
        if (!res || !res.ok) return [];
        const { data } = await parseJsonResponseSafely(res, "NLM RxNorm Spelling");
        const suggestions = data?.suggestionGroup?.suggestionList?.suggestion;
        return Array.isArray(suggestions) ? suggestions.map((s) => String(s || "").trim()).filter(Boolean).slice(0, 3) : [];
    } catch {
        return [];
    }
}

function normalizeExternalIndianDrugItem(item = {}, { source, referenceUrl = "", regulatoryNote = "" } = {}) {
    return normalizeMedicineRecord({
        id: item.id || item.code || item.drugCode || `${source}-${item.brandName || item.name || item.genericName}`,
        medicineName: item.medicineName || item.brandName || item.displayName || item.name || item.genericName,
        brandName: item.brandName || item.realClinicalDrug || item.tradeName || "",
        genericName: item.genericName || item.clinicalDrug || item.generic || "",
        saltComposition: item.saltComposition || item.composition || item.activeIngredients || item.substance || "",
        category: item.therapeuticClass || item.category || "Indian Medicine Registry",
        strengthAndForm:
            item.strengthAndForm ||
            [item.strength, item.doseForm || item.formulation].filter(Boolean).join(" · "),
        route: item.route || "",
        uses: item.uses || item.indications || item.therapeuticRole || "",
        howItWorks: item.howItWorks || item.mechanismOfAction || item.pharmacology || "",
        manufacturer: item.manufacturer || item.manufacturerName || item.licenseHolder || "",
        importantPrecautions: item.importantPrecautions || item.precautions || item.contraindications || item.warnings || "",
        sideEffects: item.sideEffects || item.adverseReactions || "",
        drugInteractions: item.drugInteractions || item.interactions || "",
        prescriptionClassification: item.prescriptionClassification || item.schedule || item.cdscoSchedule || "",
        officialDirections: item.officialDirections || "",
        storage: item.storage || "",
        sourceOrigin: "Indian",
        source,
        regulatoryNote: regulatoryNote || "Verified Indian drug registry entry.",
        referenceUrl: item.referenceUrl || referenceUrl
    });
}

async function queryAbdmDrugRegistry({ parsed, searchType, env = process.env, fetchImpl = fetch }) {
    const clientId = String(env?.ABDM_CLIENT_ID || "").trim();
    const clientSecret = String(env?.ABDM_CLIENT_SECRET || "").trim();
    const baseUrl = String(env?.ABDM_DRUG_REGISTRY_BASE_URL || "").trim().replace(/\/+$/, "");
    if (!clientId || !clientSecret || !baseUrl) {
        return { configured: false, items: [] };
    }

    const authUrl = String(env?.ABDM_AUTH_URL || "https://dev.abdm.gov.in/api/hiecm/gateway/v3/sessions").trim();
    const tokenRes = await fetchWithTimeout(
        fetchImpl,
        authUrl,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "REQUEST-ID": `smartnotify-${Date.now()}`,
                TIMESTAMP: new Date().toISOString()
            },
            body: JSON.stringify({ clientId, clientSecret, grantType: "client_credentials" })
        },
        7000,
        "ABDM Gateway Auth"
    );
    const { data: tokenJson } = await parseJsonResponseSafely(tokenRes, "ABDM Gateway Auth");
    if (!tokenRes.ok || !tokenJson?.accessToken) {
        throw new Error(`ABDM Drug Registry authentication failed (HTTP ${tokenRes.status}).`);
    }

    const searchPath = String(env?.ABDM_SEARCH_PATH || "/drugs/search").trim();
    const searchUrl = `${baseUrl}${searchPath.startsWith("/") ? "" : "/"}${searchPath}`;
    const res = await fetchWithTimeout(
        fetchImpl,
        searchUrl,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${tokenJson.accessToken}`
            },
            body: JSON.stringify({
                query: parsed.raw,
                searchType,
                strength: parsed.strengthToken || undefined
            })
        },
        8000,
        "ABDM Drug Registry"
    );
    const { data } = await parseJsonResponseSafely(res, "ABDM Drug Registry");
    if (!res.ok) {
        throw new Error(`ABDM Drug Registry returned HTTP ${res.status}.`);
    }
    const rawList = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.drugs)
          ? data.drugs
          : Array.isArray(data?.results)
            ? data.results
            : [];

    const items = rawList
        .map((entry) =>
            normalizeExternalIndianDrugItem(entry, {
                source: "ABDM Drug Registry (India)",
                referenceUrl: "https://drugregistry.abdm.gov.in",
                regulatoryNote: "India · Verified ABDM Drug Registry / Common Drug Codes for India record."
            })
        )
        .filter(Boolean)
        .map((item) => ({
            ...item,
            country: "India",
            matchType: "indian-registry",
            verifiedActiveIngredient: item.genericName !== NOT_AVAILABLE_MESSAGE,
            verifiedStrength: item.strengthAndForm !== NOT_AVAILABLE_MESSAGE,
            isVerifiedGenericAlternative: false
        }));
    return { configured: true, items };
}

async function queryNrcesDisb({ parsed, searchType, env = process.env, fetchImpl = fetch }) {
    const baseUrl = String(env?.NRCES_DISB_BASE_URL || "").trim().replace(/\/+$/, "");
    if (!baseUrl) {
        return { configured: false, items: [] };
    }
    const apiKey = String(env?.NRCES_DISB_API_KEY || "").trim();
    const endpoint = `${baseUrl}/api/drugs/search?q=${encodeURIComponent(parsed.raw)}&type=${encodeURIComponent(searchType)}`;
    const res = await fetchWithTimeout(
        fetchImpl,
        endpoint,
        {
            headers: {
                Accept: "application/json",
                ...(apiKey ? { "X-API-Key": apiKey } : {})
            }
        },
        8000,
        "NRCeS Drug Information Service Bundle"
    );
    const { data } = await parseJsonResponseSafely(res, "NRCeS DISB");
    if (!res.ok) {
        throw new Error(`NRCeS DISB returned HTTP ${res.status}.`);
    }
    const rawList = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data)
            ? data
            : [];
    const items = rawList
        .map((entry) =>
            normalizeExternalIndianDrugItem(entry, {
                source: "NRCeS Drug Information Service Bundle (CDCI India)",
                referenceUrl: "https://www.nrces.in/services/national-releases",
                regulatoryNote: "India · Verified NRCeS Common Drug Codes for India (CDCI) record."
            })
        )
        .filter(Boolean)
        .map((item) => ({
            ...item,
            country: "India",
            matchType: "indian-registry",
            verifiedActiveIngredient: item.genericName !== NOT_AVAILABLE_MESSAGE,
            verifiedStrength: item.strengthAndForm !== NOT_AVAILABLE_MESSAGE,
            isVerifiedGenericAlternative: false
        }));
    return { configured: true, items };
}

async function enrichWithCdscoStatus({ parsed, items, env = process.env, fetchImpl = fetch }) {
    const cdscoUrl = String(env?.CDSCO_API_URL || "").trim();
    if (!cdscoUrl) return items;
    try {
        const res = await fetchWithTimeout(
            fetchImpl,
            `${cdscoUrl}${cdscoUrl.includes("?") ? "&" : "?"}q=${encodeURIComponent(parsed.baseName || parsed.raw)}`,
            { headers: { Accept: "application/json" } },
            5000,
            "CDSCO Regulatory Endpoint"
        );
        if (!res.ok) return items;
        const { data } = await parseJsonResponseSafely(res, "CDSCO Regulatory Endpoint");
        const schedule = String(data?.schedule || data?.classification || "").trim();
        const approvalStatus = String(data?.approvalStatus || "").trim();
        if (!schedule && !approvalStatus) return items;
        return items.map((item) => ({
            ...item,
            prescriptionClassification:
                schedule || item.prescriptionClassification,
            regulatoryNote: [item.regulatoryNote, approvalStatus ? `CDSCO: ${approvalStatus}` : ""]
                .filter(Boolean)
                .join(" · ")
        }));
    } catch {
        return items;
    }
}

function buildOpenFdaFieldExpr(term, searchType, { prefixWildcard = false } = {}) {
    const cleaned = String(term || "").trim();
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    if (prefixWildcard && tokens.length === 1 && cleaned.length >= 5 && /^[a-zA-Z0-9-]+$/.test(cleaned)) {
        const wc = encodeURIComponent(`${cleaned.toLowerCase()}*`);
        return `(openfda.generic_name:${wc}+OR+openfda.substance_name:${wc})`;
    }
    const phrase = encodeURIComponent(`"${cleaned}"`);
    if (searchType === "brand" || searchType === "intl_brand" || searchType === "indian_brand") {
        return `openfda.brand_name:${phrase}`;
    }
    if (searchType === "generic" || searchType === "ingredient" || searchType === "composition") {
        return `(openfda.generic_name:${phrase}+OR+openfda.substance_name:${phrase}+OR+active_ingredient:${phrase})`;
    }
    if (searchType === "manufacturer") {
        return `openfda.manufacturer_name:${phrase}`;
    }
    if (searchType === "category") {
        if (tokens.length > 1) {
            const allWords = tokens.map((t) => encodeURIComponent(t)).join("+AND+");
            return `(openfda.pharm_class_epc:${phrase}+OR+purpose:(${allWords})+OR+indications_and_usage:(${allWords}))`;
        }
        return `(openfda.pharm_class_epc:${phrase}+OR+purpose:${phrase}+OR+indications_and_usage:${phrase})`;
    }
    return `(openfda.brand_name:${phrase}+OR+openfda.generic_name:${phrase}+OR+openfda.substance_name:${phrase}+OR+active_ingredient:${phrase}+OR+openfda.manufacturer_name:${phrase})`;
}

async function queryOpenFda(term, searchType, { strength = "", prefixWildcard = false, fetchImpl = fetch } = {}) {
    const cleaned = String(term || "").replace(/["\\]/g, " ").trim();
    if (!cleaned) return null;
    let searchExpr = buildOpenFdaFieldExpr(cleaned, searchType, { prefixWildcard });
    if (strength) {
        const s = encodeURIComponent(`"${strength}"`);
        searchExpr = `(${searchExpr})+AND+(active_ingredient:${s}+OR+dosage_forms_and_strengths:${s}+OR+spl_product_data_elements:${s})`;
    }
    return fetchWithTimeout(
        fetchImpl,
        `https://api.fda.gov/drug/label.json?search=${searchExpr}&limit=8`,
        { headers: { Accept: "application/json" } },
        8000,
        "OpenFDA drug reference"
    );
}

function scoreAndFilterMatchedMedicines(items, parsed) {
    if (!Array.isArray(items) || !items.length) return [];
    const baseLower = String(parsed.baseName || parsed.raw || "").toLowerCase();
    const altLower = String(parsed.translatedBase || "").toLowerCase();
    const strength = String(parsed.strengthValue || "").toLowerCase();
    return [...items].sort((a, b) => {
        const scoreItem = (item) => {
            let s = 0;
            if (item.sourceOrigin === "Indian") s += 50;
            const hay = `${item.medicineName} ${item.brandName} ${item.genericName} ${item.saltComposition} ${item.manufacturer}`.toLowerCase();
            if (hay.includes(baseLower) || (altLower && hay.includes(altLower))) s += 20;
            if (item.brandName.toLowerCase() === baseLower || item.genericName.toLowerCase() === baseLower) s += 15;
            if (strength && `${item.strengthAndForm} ${item.saltComposition}`.toLowerCase().includes(strength)) s += 15;
            return s;
        };
        return scoreItem(b) - scoreItem(a);
    });
}

/**
 * Verify that an OpenFDA label genuinely matches a single target active salt (avoiding multi-ingredient cold-combo noise).
 * @param {object} rec - Parsed OpenFDA label record
 * @param {string} mappedSaltLower - Translated generic salt name in lowercase
 * @returns {boolean}
 */
function isMatchingSingleSaltOpenFdaLabel(rec, mappedSaltLower) {
    if (!rec || rec.genericName === NOT_AVAILABLE_MESSAGE) return false;
    const genericWords = tokenizeWords(rec.genericName);
    const targetTokens = tokenizeWords(mappedSaltLower);
    const hasAllTokens = targetTokens.length > 0 && targetTokens.every((t) => genericWords.includes(t));
    if (!hasAllTokens) return false;
    const ingredientCount = String(rec.genericName)
        .split(/\s*(?:,|;|\/|\band\b|\+)\s*/i)
        .map((s) => s.trim())
        .filter(Boolean).length;
    return ingredientCount <= Math.max(1, targetTokens.length === 1 ? 1 : 2);
}

function scoreOpenFdaCandidateForRoute(rec, preferredRoute = "oral") {
    const routeAndForm = `${rec.route || ""} ${rec.strengthAndForm || ""} ${rec.uses || ""} ${rec.sideEffects || ""}`.toLowerCase();
    const looksInjectable = /\b(?:intravenous|injection|injectable|for injection|injection site)\b/.test(routeAndForm);
    const looksOral = /\b(?:oral|tablet|capsule|delayed-release|chewable|syrup|suspension)\b/.test(routeAndForm);
    let score = 0;
    if (preferredRoute === "injection") {
        score += looksInjectable ? 50 : -20;
    } else {
        score += looksInjectable ? -40 : 30;
        if (looksOral) score += 20;
    }
    if (rec.howItWorks && rec.howItWorks !== NOT_AVAILABLE_MESSAGE) score += 8;
    if (rec.drugInteractions && rec.drugInteractions !== NOT_AVAILABLE_MESSAGE) score += 5;
    return score;
}

/**
 * Fetch and cache verified single-salt clinical label fields from OpenFDA without fabricating missing details.
 * @param {{name: string, strength: string, strengthNum: string}} salt
 * @param {typeof fetch} fetchImpl
 * @param {"oral"|"injection"} preferredRoute
 * @returns {Promise<object|null>}
 */
async function fetchSingleSaltOpenFdaClinicalRef(salt, fetchImpl = fetch, preferredRoute = "oral") {
    const mappedSalt = translateMedicineSynonyms(String(salt?.name || "").trim());
    if (!mappedSalt || mappedSalt.length < 3) return null;
    const strengthNum = String(salt?.strengthNum || "").trim();
    const cacheKey = `${mappedSalt.toLowerCase()}|${strengthNum}|${preferredRoute}`;
    if (fetchImpl === fetch && openFdaSaltLabelCache.has(cacheKey)) {
        return openFdaSaltLabelCache.get(cacheKey);
    }

    const attempts = strengthNum ? [strengthNum, ""] : [""];
    for (const attemptStrength of attempts) {
        try {
            const response = await queryOpenFda(mappedSalt, "generic", {
                strength: attemptStrength,
                fetchImpl
            });
            if (!response || !response.ok) continue;
            const { data } = await parseJsonResponseSafely(response, "OpenFDA drug reference");
            const strictMatches = (data?.results || [])
                .map(parseOpenFdaLabelRecord)
                .filter((r) => isMatchingSingleSaltOpenFdaLabel(r, mappedSalt.toLowerCase()))
                .sort((a, b) => scoreOpenFdaCandidateForRoute(b, preferredRoute) - scoreOpenFdaCandidateForRoute(a, preferredRoute));
            const bestMatch = strictMatches[0];
            if (!bestMatch) continue;
            if (fetchImpl === fetch) {
                if (openFdaSaltLabelCache.size > 200) openFdaSaltLabelCache.clear();
                openFdaSaltLabelCache.set(cacheKey, { mappedSalt, record: bestMatch });
            }
            return { mappedSalt, record: bestMatch };
        } catch {
            // Try next fallback strength or fail gracefully to unenriched Indian catalog data.
        }
    }
    return null;
}

/**
 * Supplement catalog-only Indian records (missing clinical uses/side effects/precautions)
 * using verified OpenFDA drug labels for the record's exact active generic salts.
 * @param {object[]} items
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<{items: object[], clinicallyEnriched: boolean}>}
 */
async function enrichIndianItemsWithClinicalReference(items, fetchImpl = fetch) {
    if (!Array.isArray(items) || items.length === 0) {
        return { items: [], clinicallyEnriched: false };
    }
    const needsEnrichment = items.some((item) => item.uses === NOT_AVAILABLE_MESSAGE);
    if (!needsEnrichment) {
        return { items, clinicallyEnriched: false };
    }

    const getPreferredRoute = (item) =>
        /\b(?:injection|vial|infusion|ampoule|iv|im)\b/i.test(`${item.medicineName || ""} ${item.strengthAndForm || ""}`)
            ? "injection"
            : "oral";

    const saltLookup = new Map();
    const saltsToFetch = [];
    for (const item of items) {
        if (item.uses !== NOT_AVAILABLE_MESSAGE) continue;
        const preferredRoute = getPreferredRoute(item);
        const salts =
            Array.isArray(item.extractedSalts) && item.extractedSalts.length > 0
                ? item.extractedSalts
                : item.genericName && item.genericName !== NOT_AVAILABLE_MESSAGE
                  ? item.genericName.split(/\s*\+\s*/).map((n) => ({ name: n.trim(), strength: "", strengthNum: "" }))
                  : [];
        for (const salt of salts.slice(0, 2)) {
            const key = `${String(salt.name || "").toLowerCase()}|${salt.strengthNum || ""}|${preferredRoute}`;
            if (!salt.name || saltLookup.has(key)) continue;
            saltLookup.set(key, null);
            saltsToFetch.push({ key, salt, preferredRoute });
            if (saltsToFetch.length >= 6) break;
        }
        if (saltsToFetch.length >= 6) break;
    }

    await Promise.all(
        saltsToFetch.map(async ({ key, salt, preferredRoute }) => {
            const ref = await fetchSingleSaltOpenFdaClinicalRef(salt, fetchImpl, preferredRoute);
            saltLookup.set(key, ref);
        })
    );

    const mergeClinicalField = (coveredRefs, fieldKey, missingSalts) => {
        const validParts = coveredRefs
            .map(({ saltLabel, ref }) => {
                const val = ref.record?.[fieldKey];
                if (!val || val === NOT_AVAILABLE_MESSAGE) return null;
                return coveredRefs.length > 1 || missingSalts.length > 0 ? `[${saltLabel}]: ${val}` : val;
            })
            .filter(Boolean);
        return validParts.length > 0 ? validParts.join("\n\n") : NOT_AVAILABLE_MESSAGE;
    };

    let clinicallyEnriched = false;
    const enrichedItems = items.map((item) => {
        const cleanCopy = { ...item };
        delete cleanCopy.extractedSalts;
        if (cleanCopy.uses !== NOT_AVAILABLE_MESSAGE) return cleanCopy;

        const preferredRoute = getPreferredRoute(item);
        const salts =
            Array.isArray(item.extractedSalts) && item.extractedSalts.length > 0
                ? item.extractedSalts
                : item.genericName && item.genericName !== NOT_AVAILABLE_MESSAGE
                  ? item.genericName.split(/\s*\+\s*/).map((n) => ({ name: n.trim(), strength: "", strengthNum: "" }))
                  : [];

        const coveredRefs = [];
        const missingSalts = [];
        for (const salt of salts) {
            const key = `${String(salt.name || "").toLowerCase()}|${salt.strengthNum || ""}|${preferredRoute}`;
            const ref = saltLookup.get(key);
            if (ref && ref.record) {
                const saltLabel =
                    ref.mappedSalt.toLowerCase() !== salt.name.toLowerCase()
                        ? `${salt.name} (${ref.mappedSalt})`
                        : salt.name;
                coveredRefs.push({ saltLabel, ref });
            } else if (salt.name) {
                missingSalts.push(salt.name);
            }
        }

        if (coveredRefs.length === 0) return cleanCopy;
        clinicallyEnriched = true;

        const missingPrefix =
            missingSalts.length > 0
                ? `Partial combination note: OpenFDA does not cover ${missingSalts.join(", ")}. Verified U.S. FDA label details shown only for covered ingredient(s) below — consult a doctor or pharmacist for complete combination guidance.\n\n`
                : "";
        const rawUses = mergeClinicalField(coveredRefs, "uses", missingSalts);
        const uses = rawUses !== NOT_AVAILABLE_MESSAGE ? `${missingPrefix}${rawUses}` : NOT_AVAILABLE_MESSAGE;
        const howItWorks = mergeClinicalField(coveredRefs, "howItWorks", missingSalts);
        const importantPrecautions = mergeClinicalField(coveredRefs, "importantPrecautions", missingSalts);
        const sideEffects = mergeClinicalField(coveredRefs, "sideEffects", missingSalts);
        const drugInteractions = mergeClinicalField(coveredRefs, "drugInteractions", missingSalts);
        const storage = mergeClinicalField(coveredRefs, "storage", missingSalts);
        const firstRef = coveredRefs[0].ref;
        const coveredNames = coveredRefs.map((c) => c.saltLabel).join(" + ");
        const prescriptionClassification =
            firstRef.record.prescriptionClassification || NOT_AVAILABLE_MESSAGE;
        const officialDirections = coveredRefs
            .map((c) => c.ref.record.officialDirections)
            .filter(Boolean)
            .join("\n\n");
        const referenceUrl = firstRef.record.referenceUrl || cleanCopy.referenceUrl;
        const simpleExplanation = buildGroundedSimpleExplanation({
            uses: rawUses === NOT_AVAILABLE_MESSAGE ? "" : rawUses.replace(/^Plain-language summary:.*?\n\nOfficial indication details:\s*/s, ""),
            howItWorks,
            prescriptionClassification,
            importantPrecautions
        });

        return {
            ...cleanCopy,
            uses,
            purpose: uses,
            howItWorks,
            importantPrecautions,
            warningsAndContraindications: importantPrecautions,
            precautions: importantPrecautions,
            sideEffects,
            drugInteractions,
            prescriptionClassification,
            officialDirections: officialDirections || cleanCopy.officialDirections,
            storage,
            splSetId: firstRef.record.splSetId || cleanCopy.splSetId,
            simpleExplanation,
            source: `${cleanCopy.source} + U.S. FDA / OpenFDA Clinical Reference (${coveredNames})`,
            regulatoryNote:
                `India · Brand, manufacturer & composition from verified Indian dataset. ` +
                `Clinical uses, side effects, precautions & interactions come from U.S. FDA OpenFDA reference for verified salt(s): ${coveredNames}` +
                (missingSalts.length > 0 ? ` (${missingSalts.join(", ")} clinical label unavailable in OpenFDA).` : " (not an Indian CDSCO prescribing leaflet)."),
            referenceUrl
        };
    });

    return { items: enrichedItems, clinicallyEnriched };
}

async function searchMedicinesDirectory(
    { query = "", searchType = "all" } = {},
    { env = process.env, fetchImpl = fetch } = {}
) {
    const parsed = parseMedicineSearchQuery(query);
    const queryText = parsed.raw;
    const indianSourcesStatus = getIndianMedicineSourcesStatus(env);
    if (!queryText) {
        return {
            items: [],
            error: "Enter an Indian or international brand name, generic name, salt/active ingredient, or manufacturer to search.",
            note: "",
            provider: "",
            sourceOrigin: "",
            indianSourcesStatus
        };
    }

    let lastError = null;

    // 1) Prefer verified Indian medicine sources when configured in backend env
    for (const adapter of [
        () => queryAbdmDrugRegistry({ parsed, searchType, env, fetchImpl }),
        () => queryNrcesDisb({ parsed, searchType, env, fetchImpl }),
        () => queryIndianDatasetFile({ parsed, searchType, env })
    ]) {
        try {
            const res = await adapter();
            if (res.configured && res.items.length > 0) {
                const cdscoEnriched = await enrichWithCdscoStatus({ parsed, items: res.items, env, fetchImpl });
                const { items: clinicalEnriched, clinicallyEnriched } =
                    await enrichIndianItemsWithClinicalReference(cdscoEnriched, fetchImpl);
                const sorted = scoreAndFilterMatchedMedicines(clinicalEnriched, parsed);
                const indianResults = sorted.filter((item) => item.sourceOrigin === "Indian");
                const internationalResults = sorted.filter((item) => item.sourceOrigin !== "Indian");
                return {
                    items: sorted,
                    indianResults,
                    internationalResults,
                    verifiedGenericAlternatives: sorted.filter((item) => item.isVerifiedGenericAlternative),
                    error: "",
                    note: clinicallyEnriched
                        ? "Indian brand, manufacturer & salt composition matched from verified Indian Medicine Dataset (MIT); clinical reference fields supplemented from U.S. FDA OpenFDA for the matched active salt."
                        : "",
                    provider: sorted[0].source,
                    sourceOrigin: "Indian",
                    indianSourcesStatus
                };
            }
        } catch (err) {
            lastError = err;
        }
    }

    // 2) International verified source (OpenFDA) fallback when Indian registries are unconfigured or have no match
    const candidates = [];
    const seen = new Set();
    const addCandidate = (term, strength = "", note = "", isGenericCandidate = false) => {
        const cleanTerm = String(term || "").trim();
        if (!cleanTerm) return;
        const key = `${cleanTerm.toLowerCase()}|${String(strength || "").toLowerCase()}|${isGenericCandidate ? "g" : "b"}`;
        if (seen.has(key)) return;
        seen.add(key);
        candidates.push({ term: cleanTerm, strength, note, isGenericCandidate });
    };

    const hasSynonym = parsed.translatedBase.toLowerCase() !== parsed.baseName.toLowerCase();
    if (parsed.strengthValue) {
        addCandidate(parsed.baseName, parsed.strengthValue, "", false);
        if (hasSynonym) {
            addCandidate(
                parsed.translatedBase,
                parsed.strengthValue,
                `Indian registries (ABDM/NRCeS/CDSCO) returned no configured match; showing verified international OpenFDA generic label for "${parsed.translatedBase}" (${parsed.strengthToken}).`,
                true
            );
        }
    } else {
        addCandidate(queryText, "", "", false);
        const translated = translateMedicineSynonyms(queryText);
        if (translated.toLowerCase() !== queryText.toLowerCase()) {
            addCandidate(
                translated,
                "",
                `Matched international generic active ingredient "${translated}" for "${queryText}" (United States · U.S. FDA / OpenFDA).`,
                true
            );
        }
    }

    try {
        for (const candidate of candidates) {
            const response = await queryOpenFda(candidate.term, searchType, {
                strength: candidate.strength,
                fetchImpl
            });
            if (!response || response.status === 404) continue;
            const { data } = await parseJsonResponseSafely(response, "OpenFDA drug reference");
            if (!response.ok) {
                lastError = new Error(`OpenFDA drug reference returned HTTP ${response.status}.`);
                continue;
            }
            const parsedRecords = (data?.results || [])
                .map(parseOpenFdaLabelRecord)
                .filter(Boolean)
                .map((item) =>
                    evaluateOpenFdaRecordMatch(item, parsed, {
                        searchType,
                        queryTerm: candidate.term,
                        isGenericCandidate: candidate.isGenericCandidate
                    })
                )
                .filter(Boolean);
            const items = scoreAndFilterMatchedMedicines(parsedRecords, parsed);
            if (items.length > 0) {
                const indianResults = items.filter((item) => item.sourceOrigin === "Indian");
                const internationalResults = items.filter((item) => item.sourceOrigin !== "Indian");
                return {
                    items,
                    indianResults,
                    internationalResults,
                    verifiedGenericAlternatives: items.filter((item) => item.isVerifiedGenericAlternative),
                    error: "",
                    note: candidate.note,
                    provider: "U.S. FDA / OpenFDA (United States)",
                    sourceOrigin: "International",
                    indianSourcesStatus
                };
            }
        }

        // 3) NLM RxNorm spelling suggestions + safe prefix partial lookup for generic/salt misspellings
        if (searchType !== "manufacturer" && searchType !== "category" && parsed.baseName.length >= 4) {
            const rxSuggestions = await queryRxNormSpellingSuggestions(parsed.baseName, fetchImpl);
            const rxCandidates = [];
            for (const sug of rxSuggestions) {
                const mapped = translateMedicineSynonyms(sug);
                rxCandidates.push({ term: sug, note: `Matched spelling "${sug}" via NLM RxNorm (${queryText}).` });
                if (mapped.toLowerCase() !== sug.toLowerCase()) {
                    rxCandidates.push({
                        term: mapped,
                        note: `Matched international active ingredient "${mapped}" via NLM RxNorm spelling suggestion "${sug}".`
                    });
                }
            }
            if (rxCandidates.length === 0 && searchType !== "brand" && parsed.baseName.length >= 5) {
                rxCandidates.push({
                    term: parsed.baseName,
                    prefixWildcard: true,
                    note: `Matched verified partial active ingredient prefix "${parsed.baseName}" in OpenFDA.`
                });
            }

            for (const rxCand of rxCandidates) {
                const response = await queryOpenFda(rxCand.term, searchType === "brand" ? "all" : searchType, {
                    strength: parsed.strengthValue,
                    prefixWildcard: Boolean(rxCand.prefixWildcard),
                    fetchImpl
                });
                if (!response || response.status === 404) continue;
                const { data } = await parseJsonResponseSafely(response, "OpenFDA drug reference");
                if (!response.ok) continue;
                const matched = scoreAndFilterMatchedMedicines(
                    (data?.results || [])
                        .map(parseOpenFdaLabelRecord)
                        .filter(Boolean)
                        .map((item) =>
                            evaluateOpenFdaRecordMatch(item, parsed, {
                                searchType: searchType === "brand" ? "all" : searchType,
                                queryTerm: rxCand.term,
                                isGenericCandidate: true
                            })
                        )
                        .filter(Boolean),
                    parsed
                );
                if (matched.length > 0) {
                    const rxAnnotated = matched.map((item) => ({
                        ...item,
                        source: rxCand.prefixWildcard ? item.source : "U.S. FDA / OpenFDA + NLM RxNorm (International)"
                    }));
                    return {
                        items: rxAnnotated,
                        indianResults: rxAnnotated.filter((i) => i.sourceOrigin === "Indian"),
                        internationalResults: rxAnnotated.filter((i) => i.sourceOrigin !== "Indian"),
                        verifiedGenericAlternatives: rxAnnotated.filter((i) => i.isVerifiedGenericAlternative),
                        error: "",
                        note: rxCand.note,
                        provider: rxCand.prefixWildcard
                            ? "U.S. FDA / OpenFDA (United States)"
                            : "U.S. FDA / OpenFDA + NLM RxNorm (United States)",
                        sourceOrigin: "International",
                        indianSourcesStatus
                    };
                }
            }
        }

        if (lastError) {
            return {
                items: [],
                indianResults: [],
                internationalResults: [],
                verifiedGenericAlternatives: [],
                error: `${lastError.message} ${NOT_AVAILABLE_MESSAGE}`,
                note: "",
                provider: "",
                sourceOrigin: "",
                indianSourcesStatus
            };
        }

        const missingIndianNote =
            !indianSourcesStatus.abdmDrugRegistry.configured &&
            !indianSourcesStatus.nrcesDisb.configured &&
            !indianSourcesStatus.indianDataset.configured
                ? "ABDM Drug Registry, NRCeS DISB, or a verified Indian dataset are not configured yet on the server; "
                : "";
        return {
            items: [],
            indianResults: [],
            internationalResults: [],
            verifiedGenericAlternatives: [],
            error:
                `${NOT_AVAILABLE_MESSAGE} ${missingIndianNote}no verified exact match was found for "${queryText}" in connected Indian or international (OpenFDA / RxNorm) sources. ` +
                `Try searching by the generic salt / active composition printed on the packaging, or consult a pharmacist.`,
            note: "",
            provider: "",
            sourceOrigin: "",
            indianSourcesStatus
        };
    } catch (err) {
        return {
            items: [],
            indianResults: [],
            internationalResults: [],
            verifiedGenericAlternatives: [],
            error: `Unable to reach the connected medicine reference service (${err?.message || "network error"}). No invented medicine details are shown.`,
            note: "",
            provider: "",
            sourceOrigin: "",
            indianSourcesStatus
        };
    }
}

module.exports = {
    NOT_AVAILABLE_MESSAGE,
    getIndianMedicineSourcesStatus,
    parseMedicineSearchQuery,
    parseOpenFdaLabelRecord,
    evaluateOpenFdaRecordMatch,
    buildGroundedSimpleExplanation,
    normalizeExternalIndianDrugItem,
    searchMedicinesDirectory
};
