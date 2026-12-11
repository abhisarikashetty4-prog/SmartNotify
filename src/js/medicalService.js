import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from "firebase/firestore";
import { API_BASE_URL, auth, db } from "./firebase.js";
import { callBackend } from "./api.js";
import { playNotificationSound, showToast } from "./utils.js";

export const MEDICAL_EMERGENCY_MESSAGE =
    "If you or someone else is experiencing a life-threatening emergency (such as chest pain, severe breathing trouble, heavy bleeding, seizures, unconsciousness, or severe allergic reaction), contact emergency services immediately. In India, call 112 (Emergency) or 108 (Ambulance). This app does not provide emergency medical treatment.";

export const MEDICAL_DISCLAIMER =
    "Informational guidance only. SmartNotify does not diagnose conditions, prescribe medicines, or recommend changing or replacing prescribed dosages. Always consult a qualified doctor or licensed pharmacist for personal medical decisions.";

export const DELIVERY_STATUSES = [
    "Pending",
    "Accepted",
    "Preparing",
    "Out for Delivery",
    "Delivered",
    "Cancelled"
];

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

export const MEDICINE_REGULATORY_DISCLAIMER =
    "Reference source: U.S. FDA / OpenFDA Drug Label (U.S. regulatory labeling, not Indian CDSCO approval). Official label details are for general education only and do not replace advice from a qualified doctor or pharmacist.";

export const MEDICAL_CHAT_QUICK_PROMPTS = [
    "What is this medicine generally used for?",
    "What are common precautions?",
    "How should medicines be stored?",
    "What should I ask my pharmacist?",
    "What is the difference between a brand name and a generic name?"
];

const EMERGENCY_PATTERN =
    /\b(chest pain|can't breathe|cannot breathe|difficulty breathing|shortness of breath|unconscious|not breathing|severe bleeding|seizure|stroke|heart attack|anaphylaxis|overdose|poisoning|suicid|collapsed)\b/i;

const DIAGNOSIS_OR_PRESCRIBE_PATTERN =
    /\b(diagnos|what disease|do i have|what illness|prescribe|which medicine should i take|what medicine should i take|recommend a medicine|replace my medicine|substitute my medicine|change my dose|increase my dose|decrease my dose|double the dose|what dosage|how many mg|how much should i take|stop taking)\b/i;

export function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function getLocalTimeKey(date = new Date()) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
    const coords = [lat1, lng1, lat2, lng2].map(Number);
    if (coords.some((n) => !Number.isFinite(n))) return null;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(coords[2] - coords[0]);
    const dLng = toRad(coords[3] - coords[1]);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(coords[0])) * Math.cos(toRad(coords[2])) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function sanitizeTelHref(phone) {
    const cleaned = String(phone || "").replace(/[^\d+]/g, "");
    return cleaned ? `tel:${cleaned}` : "";
}

export function buildPharmacyMapsUrl(pharmacy = {}) {
    if (Number.isFinite(Number(pharmacy.lat)) && Number.isFinite(Number(pharmacy.lng))) {
        return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${pharmacy.lat},${pharmacy.lng}`)}`;
    }
    const destination = [pharmacy.name, pharmacy.address, pharmacy.area, pharmacy.pincode].filter(Boolean).join(", ");
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination || "pharmacy")}`;
}

export function buildPharmacyMapLocationUrl(pharmacy = {}) {
    if (typeof pharmacy.mapsUrl === "string" && /^https:\/\//i.test(pharmacy.mapsUrl)) {
        return pharmacy.mapsUrl;
    }
    if (Number.isFinite(Number(pharmacy.lat)) && Number.isFinite(Number(pharmacy.lng))) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pharmacy.lat},${pharmacy.lng}`)}`;
    }
    const query = [pharmacy.name, pharmacy.address, pharmacy.area, pharmacy.pincode].filter(Boolean).join(", ");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || "pharmacy")}`;
}

export function buildPharmacySearchMapsUrl({ areaQuery = "", userCoords = null } = {}) {
    const cleanedArea = String(areaQuery || "").trim();
    if (cleanedArea) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`pharmacy medical store near ${cleanedArea}`)}`;
    }
    if (userCoords && Number.isFinite(Number(userCoords.lat)) && Number.isFinite(Number(userCoords.lng))) {
        return `https://www.google.com/maps/search/pharmacy/@${Number(userCoords.lat)},${Number(userCoords.lng)},15z`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("pharmacy near me")}`;
}

export function matchUrgentPharmacies(pharmacies, availability, { areaQuery = "", medicineQuery = "", userCoords = null } = {}) {
    const areaMatched = filterPharmacies(pharmacies, { areaQuery, userCoords });
    const medTerm = String(medicineQuery || "").trim();
    return areaMatched.map((pharmacy) => {
        const confirmedItems = getConfirmedAvailabilityForPharmacy(availability, pharmacy.id, medTerm);
        return {
            ...pharmacy,
            confirmedItems,
            hasConfirmedStock: confirmedItems.length > 0
        };
    }).sort((a, b) => {
        if (a.hasConfirmedStock !== b.hasConfirmedStock) return a.hasConfirmedStock ? -1 : 1;
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return String(a.name || "").localeCompare(String(b.name || ""));
    });
}
export function filterPharmacies(pharmacies, { areaQuery = "", userCoords = null } = {}) {
    const term = String(areaQuery || "").trim().toLowerCase();
    return (pharmacies || [])
        .map((pharmacy) => {
            const distanceKm = userCoords
                ? calculateDistanceKm(userCoords.lat, userCoords.lng, pharmacy.lat, pharmacy.lng)
                : null;
            return { ...pharmacy, distanceKm };
        })
        .filter((pharmacy) => {
            if (!term) return true;
            const haystack = [pharmacy.name, pharmacy.address, pharmacy.area, pharmacy.pincode, pharmacy.city]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
            return haystack.includes(term);
        })
        .sort((a, b) => {
            if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
            return String(a.name || "").localeCompare(String(b.name || ""));
        });
}

export function parseOverpassPharmacyElement(el, centerCoords = null) {
    if (!el || typeof el !== "object") return null;
    const lat = Number(el.lat ?? el.center?.lat);
    const lng = Number(el.lon ?? el.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    const tags = el.tags || {};
    const name = String(tags.name || tags["name:en"] || tags.operator || tags.brand || "").trim();
    if (!name) return null;

    const addressParts = [
        tags["addr:housename"],
        tags["addr:housenumber"],
        tags["addr:street"],
        tags["addr:place"],
        tags["addr:suburb"] || tags["addr:neighbourhood"] || tags["addr:locality"] || tags["addr:hamlet"],
        tags["addr:city"] || tags["addr:town"] || tags["addr:village"],
        tags["addr:district"] || tags["addr:state_district"],
        tags["addr:state"],
        tags["addr:postcode"]
    ].filter(Boolean);
    const address = String(tags["addr:full"] || addressParts.join(", ") || "").trim();
    const area = String(
        tags["addr:suburb"] ||
            tags["addr:locality"] ||
            tags["addr:hamlet"] ||
            tags["addr:city"] ||
            tags["addr:town"] ||
            tags["addr:village"] ||
            ""
    ).trim();
    const pincode = String(tags["addr:postcode"] || "").trim();
    const phone = String(tags.phone || tags["contact:phone"] || tags["contact:mobile"] || "").trim();
    const hours = String(tags.opening_hours || "").trim();
    const distanceKm = centerCoords
        ? calculateDistanceKm(centerCoords.lat, centerCoords.lng, lat, lng)
        : null;

    return {
        id: `osm-${el.type || "node"}-${el.id}`,
        name,
        address,
        area,
        city: String(tags["addr:city"] || tags["addr:town"] || "").trim(),
        pincode,
        phone,
        hours,
        lat,
        lng,
        distanceKm,
        verified: false,
        source: "OpenStreetMap"
    };
}

const OVERPASS_INTERPRETER_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
];

export async function parseJsonResponseSafely(response, providerName = "External directory") {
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
    const looksHtmlOrXml =
        contentType.includes("text/html") ||
        contentType.includes("application/xhtml") ||
        contentType.includes("xml") ||
        trimmed.startsWith("<");

    if (looksHtmlOrXml) {
        const titleMatch = trimmed.match(/<title>([^<]{1,120})<\/title>/i);
        const strongMatch = trimmed.match(/<strong[^>]*>([^<]{1,80})<\/strong>\s*:?\s*([^<\n]{0,160})/i);
        const detail = strongMatch
            ? `${strongMatch[1]} ${strongMatch[2]}`.replace(/\s+/g, " ").trim()
            : titleMatch
              ? titleMatch[1].trim()
              : "";
        const err = new Error(
            `${providerName} returned an HTML/XML response (HTTP ${status || "unknown"}${detail ? `: ${detail}` : ""}) instead of JSON.`
        );
        err.status = status;
        err.contentType = contentType;
        err.isNonJson = true;
        throw err;
    }

    let data;
    try {
        data = trimmed ? JSON.parse(trimmed) : null;
    } catch {
        const err = new Error(
            `${providerName} returned an invalid non-JSON response (HTTP ${status || "unknown"}, ${contentType || "unknown content-type"}).`
        );
        err.status = status;
        err.contentType = contentType;
        err.isNonJson = true;
        throw err;
    }

    return { data, contentType, status };
}

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 6000) {
    if (typeof AbortController === "undefined" || options.signal) {
        return fetchImpl(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetchImpl(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

export function parseNominatimPharmacyResult(item, centerCoords = null) {
    if (!item || typeof item !== "object") return null;
    const category = String(item.category || item.class || "").toLowerCase();
    const type = String(item.type || "").toLowerCase();
    const extratags = item.extratags && typeof item.extratags === "object" ? item.extratags : {};
    const isPharmacyPoi =
        (category === "amenity" && type === "pharmacy") ||
        (category === "shop" && (type === "chemist" || type === "medical")) ||
        String(extratags.healthcare || "").toLowerCase() === "pharmacy";
    if (!isPharmacyPoi) return null;

    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    const addrObj = item.address && typeof item.address === "object" ? item.address : {};
    const name = String(item.name || addrObj.amenity || addrObj.shop || "").trim();
    if (!name) return null;

    const addressParts = [
        addrObj.house_number,
        addrObj.road,
        addrObj.neighbourhood || addrObj.suburb,
        addrObj.city || addrObj.town || addrObj.village,
        addrObj.state_district,
        addrObj.state,
        addrObj.postcode
    ].filter(Boolean);
    const address = String(item.display_name || addressParts.join(", ") || "").trim();
    const area = String(
        addrObj.suburb || addrObj.neighbourhood || addrObj.city || addrObj.town || addrObj.village || ""
    ).trim();
    const pincode = String(addrObj.postcode || "").trim();
    const phone = String(extratags.phone || extratags["contact:phone"] || extratags["contact:mobile"] || "").trim();
    const hours = String(extratags.opening_hours || "").trim();
    const distanceKm = centerCoords
        ? calculateDistanceKm(centerCoords.lat, centerCoords.lng, lat, lng)
        : null;

    return {
        id: `nom-${item.osm_type || "node"}-${item.osm_id || item.place_id || `${lat.toFixed(4)}-${lng.toFixed(4)}`}`,
        name,
        address,
        area,
        city: String(addrObj.city || addrObj.town || addrObj.village || "").trim(),
        pincode,
        phone,
        hours,
        lat,
        lng,
        distanceKm,
        verified: false,
        source: "OpenStreetMap"
    };
}

function isCoordinatesInIndia(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 6 && lat <= 38.5 && lng >= 68 && lng <= 97.6;
}

const PREFERRED_LOCALITY_TYPES = new Set([
    "city",
    "town",
    "village",
    "municipality",
    "hamlet",
    "suburb",
    "neighbourhood",
    "quarter",
    "postcode",
    "subdistrict",
    "township"
]);

const SECONDARY_ADMIN_TYPES = new Set(["county", "district", "state_district", "administrative"]);

const EXCLUDED_ROAD_AND_POI_TYPES = new Set([
    "road",
    "street",
    "highway",
    "residential",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "unclassified",
    "service",
    "motorway",
    "cycleway",
    "footway",
    "path",
    "amenity",
    "building",
    "house",
    "shop",
    "tourism",
    "railway",
    "bus_stop"
]);

function pickPreferredNominatimHit(results = []) {
    const inIndia = (results || []).filter((r) => isCoordinatesInIndia(Number(r?.lat), Number(r?.lon)));
    return (
        inIndia.find((r) => PREFERRED_LOCALITY_TYPES.has(String(r?.addresstype || r?.type || "").toLowerCase())) ||
        inIndia.find((r) => {
            const addrType = String(r?.addresstype || r?.type || "").toLowerCase();
            const category = String(r?.category || r?.class || "").toLowerCase();
            if (EXCLUDED_ROAD_AND_POI_TYPES.has(addrType) || EXCLUDED_ROAD_AND_POI_TYPES.has(category)) {
                return false;
            }
            return !addrType || SECONDARY_ADMIN_TYPES.has(addrType);
        }) ||
        null
    );
}

function mergeOsmDirectoryItems(overpassItems = [], nominatimItems = []) {
    const byKey = new Map();
    for (const item of [...overpassItems, ...nominatimItems]) {
        const key = `${item.name.toLowerCase()}|${Number(item.lat).toFixed(3)}|${Number(item.lng).toFixed(3)}`;
        const prev = byKey.get(key);
        if (!prev) {
            byKey.set(key, item);
        } else {
            byKey.set(key, {
                ...item,
                ...prev,
                address: prev.address || item.address || "",
                area: prev.area || item.area || "",
                city: prev.city || item.city || "",
                pincode: prev.pincode || item.pincode || "",
                phone: prev.phone || item.phone || "",
                hours: prev.hours || item.hours || ""
            });
        }
    }
    return [...byKey.values()];
}

function formatPhotonLabel(props = {}, fallback = "") {
    const parts = [
        props.name,
        props.locality || props.suburb || props.district,
        props.city || props.town || props.village,
        props.state,
        props.postcode,
        props.country
    ].filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx);
    return parts.join(", ") || fallback;
}

async function queryNominatim(url, fetchImpl) {
    const response = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: "application/json" } }, 7000);
    const { data: results } = await parseJsonResponseSafely(response, "Nominatim geocoder");
    if (!response.ok) {
        const err = new Error(`Nominatim returned status ${response.status}.`);
        err.status = response.status;
        throw err;
    }
    if (!Array.isArray(results) || results.length === 0) return null;
    const preferred = pickPreferredNominatimHit(results);
    const lat = Number(preferred?.lat);
    const lng = Number(preferred?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
        lat,
        lng,
        label: String(preferred.display_name || "")
    };
}

async function queryOpenMeteoGeocoder(queryText, fetchImpl) {
    const cleaned = String(queryText || "").replace(/\bindia\b/gi, "").trim();
    const candidates = [
        cleaned,
        cleaned.split(",")[0]?.trim()
    ].filter((c, i, arr) => Boolean(c) && !/^\d{6}$/.test(c) && arr.indexOf(c) === i);

    let hadSuccess = false;
    let lastError = null;
    for (const candidate of candidates) {
        const url =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(candidate)}` +
            `&count=5&language=en&format=json&countryCode=IN`;
        try {
            const response = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: "application/json" } }, 5000);
            const { data: json } = await parseJsonResponseSafely(response, "Open-Meteo geocoder");
            if (!response.ok) {
                lastError = new Error(`Open-Meteo geocoder returned status ${response.status}.`);
                continue;
            }
            hadSuccess = true;
            const results = Array.isArray(json?.results) ? json.results : [];
            if (results.length > 0) {
                const top = results[0];
                const lat = Number(top.latitude);
                const lng = Number(top.longitude);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    const labelParts = [top.name, top.admin2, top.admin1, top.country].filter(
                        (p, idx, arr) => Boolean(p) && arr.indexOf(p) === idx
                    );
                    return {
                        lat,
                        lng,
                        label: labelParts.join(", ") || candidate
                    };
                }
            }
        } catch (err) {
            lastError = err;
        }
    }
    if (!hadSuccess && lastError) throw lastError;
    return null;
}

async function queryPhoton(queryText, fetchImpl) {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(queryText)}&limit=5`;
    const response = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: "application/json" } }, 3500);
    const { data: json } = await parseJsonResponseSafely(response, "Photon geocoder");
    if (!response.ok) {
        const err = new Error(`Photon returned status ${response.status}.`);
        err.status = response.status;
        throw err;
    }
    const features = Array.isArray(json?.features) ? json.features : [];
    if (!features.length) return null;

    const preferred =
        features.find((f) => {
            const code = String(f?.properties?.countrycode || "").toUpperCase();
            const country = String(f?.properties?.country || "").toLowerCase();
            const coords = f?.geometry?.coordinates || [];
            return code === "IN" || country === "india" || isCoordinatesInIndia(Number(coords[1]), Number(coords[0]));
        }) || features[0];

    const lng = Number(preferred?.geometry?.coordinates?.[0]);
    const lat = Number(preferred?.geometry?.coordinates?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
        lat,
        lng,
        label: formatPhotonLabel(preferred?.properties, queryText)
    };
}

async function lookupIndiaPostalPinArea(pin, fetchImpl) {
    const response = await fetchWithTimeout(
        fetchImpl,
        `https://api.postalpincode.in/pincode/${encodeURIComponent(pin)}`,
        { headers: { Accept: "application/json" } },
        6000
    );
    const { data: json } = await parseJsonResponseSafely(response, "India Postal PIN directory");
    if (!response.ok) {
        const err = new Error(`Postal PIN lookup returned status ${response.status}.`);
        err.status = response.status;
        throw err;
    }
    const entry = Array.isArray(json) ? json[0] : json;
    if (!entry || entry.Status !== "Success" || !Array.isArray(entry.PostOffice) || !entry.PostOffice.length) {
        return [];
    }
    const po = entry.PostOffice[0];
    const queries = [
        [po.Name, po.District, po.State, "India"].filter(Boolean).join(", "),
        [po.Block && po.Block !== "NA" ? po.Block : "", po.District, po.State, "India"].filter(Boolean).join(", "),
        [po.District, po.State, "India"].filter(Boolean).join(", ")
    ].filter((q, idx, arr) => Boolean(q) && arr.indexOf(q) === idx);
    return queries;
}

export async function geocodeLocationQuery(rawQuery, { fetchImpl = fetch } = {}) {
    const cleaned = String(rawQuery || "").replace(/\s+/g, " ").trim();
    if (!cleaned || !/[a-zA-Z0-9\u0900-\u0DFF]/.test(cleaned)) return null;

    const isPureIndianPin = /^\d{6}$/.test(cleaned);
    const embeddedPinMatch = cleaned.match(/\b(\d{6})\b/);
    const nominatimUrls = isPureIndianPin
        ? [
              `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(cleaned)}&country=India&format=jsonv2&addressdetails=1&limit=5`,
              `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleaned}, India`)}&format=jsonv2&addressdetails=1&limit=5`
          ]
        : [
              `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleaned)}&countrycodes=in&format=jsonv2&addressdetails=1&limit=5`,
              ...(/\bindia\b/i.test(cleaned)
                  ? []
                  : [
                        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleaned}, India`)}&format=jsonv2&addressdetails=1&limit=5`
                    ])
          ];

    let hadSuccessfulLookup = false;
    let lastError = null;
    let nominatimBlocked = false;

    for (const url of nominatimUrls) {
        try {
            const match = await queryNominatim(url, fetchImpl);
            hadSuccessfulLookup = true;
            if (match) {
                return {
                    lat: match.lat,
                    lng: match.lng,
                    label: match.label || cleaned
                };
            }
        } catch (err) {
            lastError = err;
            if (err?.status === 403 || err?.status === 429) {
                nominatimBlocked = true;
                break;
            }
        }
    }

    if (!isPureIndianPin) {
        try {
            const omMatch = await queryOpenMeteoGeocoder(cleaned, fetchImpl);
            hadSuccessfulLookup = true;
            if (omMatch) return omMatch;
        } catch (err) {
            lastError = err;
        }
    }

    const photonQueries = isPureIndianPin
        ? [`${cleaned}, India`]
        : /\bindia\b/i.test(cleaned)
          ? [cleaned]
          : [`${cleaned}, India`];

    for (const pq of photonQueries) {
        try {
            const match = await queryPhoton(pq, fetchImpl);
            hadSuccessfulLookup = true;
            if (match) {
                return {
                    lat: match.lat,
                    lng: match.lng,
                    label: match.label || cleaned
                };
            }
        } catch (err) {
            lastError = err;
        }
    }

    if (embeddedPinMatch) {
        const pin = embeddedPinMatch[1];
        try {
            const postalAreaQueries = await lookupIndiaPostalPinArea(pin, fetchImpl);
            hadSuccessfulLookup = true;
            for (const areaText of postalAreaQueries) {
                if (!nominatimBlocked) {
                    try {
                        const viaNom = await queryNominatim(
                            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(areaText)}&countrycodes=in&format=jsonv2&addressdetails=1&limit=1`,
                            fetchImpl
                        );
                        if (viaNom) {
                            return {
                                lat: viaNom.lat,
                                lng: viaNom.lng,
                                label: viaNom.label ? `${pin} — ${viaNom.label}` : `${pin} — ${areaText}`
                            };
                        }
                    } catch (err) {
                        lastError = err;
                        if (err?.status === 403 || err?.status === 429) nominatimBlocked = true;
                    }
                }
                try {
                    const viaOm = await queryOpenMeteoGeocoder(areaText, fetchImpl);
                    if (viaOm) {
                        return {
                            lat: viaOm.lat,
                            lng: viaOm.lng,
                            label: `${pin} — ${viaOm.label || areaText}`
                        };
                    }
                } catch (err) {
                    lastError = err;
                }
                try {
                    const viaPhoton = await queryPhoton(areaText, fetchImpl);
                    if (viaPhoton) {
                        return {
                            lat: viaPhoton.lat,
                            lng: viaPhoton.lng,
                            label: viaPhoton.label ? `${pin} — ${viaPhoton.label}` : `${pin} — ${areaText}`
                        };
                    }
                } catch (err) {
                    lastError = err;
                }
            }
        } catch (err) {
            lastError = err;
        }
    }

    if (!hadSuccessfulLookup && lastError) {
        throw lastError;
    }
    return null;
}

async function queryNominatimPoiPass(lat, lng, deltaDeg, fetchImpl) {
    const viewbox = `${(lng - deltaDeg).toFixed(5)},${(lat + deltaDeg).toFixed(5)},${(lng + deltaDeg).toFixed(5)},${(lat - deltaDeg).toFixed(5)}`;
    const terms = deltaDeg >= 0.4 ? ["pharmacy"] : ["pharmacy", "chemist"];
    const seen = new Set();
    const items = [];
    let hadSuccess = false;
    let lastError = null;

    for (const term of terms) {
        const url =
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(term)}` +
            `&format=jsonv2&addressdetails=1&extratags=1&limit=20&bounded=1&viewbox=${viewbox}`;
        try {
            const response = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: "application/json" } }, 7000);
            const { data: results } = await parseJsonResponseSafely(response, "Nominatim POI directory");
            if (!response.ok) {
                lastError = new Error(`Nominatim directory returned status ${response.status}.`);
                if (response.status === 403 || response.status === 429) break;
                continue;
            }
            hadSuccess = true;
            for (const row of Array.isArray(results) ? results : []) {
                const parsed = parseNominatimPharmacyResult(row, { lat, lng });
                if (!parsed) continue;
                const dedupKey = `${parsed.name.toLowerCase()}|${parsed.lat.toFixed(3)}|${parsed.lng.toFixed(3)}`;
                if (seen.has(dedupKey)) continue;
                seen.add(dedupKey);
                items.push(parsed);
            }
        } catch (err) {
            lastError = err;
        }
    }

    if (!hadSuccess && lastError) {
        throw lastError;
    }
    return items.sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return String(a.name || "").localeCompare(String(b.name || ""));
    });
}

export async function fetchNominatimPharmacies(
    coords,
    { deltaDeg = 0.08, fallbackDeltaDeg = 0.18, maxRadiusKm = 20, fetchImpl = fetch } = {}
) {
    const lat = Number(coords?.lat);
    const lng = Number(coords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    const passes = [deltaDeg, fallbackDeltaDeg].filter(
        (d, idx, arr) => Number.isFinite(d) && d > 0 && arr.indexOf(d) === idx
    );
    let items = [];
    for (const delta of passes) {
        const raw = await queryNominatimPoiPass(lat, lng, delta, fetchImpl);
        items = raw.filter((item) => item.distanceKm === null || item.distanceKm <= maxRadiusKm);
        if (items.length > 0) return items;
    }
    return items;
}

async function queryOverpassMirrorPass(lat, lng, radiusMeters, fetchImpl) {
    const overpassQuery =
        `[out:json][timeout:10];` +
        `(node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});` +
        `way["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});` +
        `node["healthcare"="pharmacy"](around:${radiusMeters},${lat},${lng});` +
        `way["healthcare"="pharmacy"](around:${radiusMeters},${lat},${lng});` +
        `node["shop"="chemist"](around:${radiusMeters},${lat},${lng});` +
        `way["shop"="chemist"](around:${radiusMeters},${lat},${lng});` +
        `node["shop"="medical"](around:${radiusMeters},${lat},${lng});` +
        `way["shop"="medical"](around:${radiusMeters},${lat},${lng}););` +
        `out center 35;`;

    let lastError = null;
    for (const baseUrl of OVERPASS_INTERPRETER_URLS) {
        try {
            const response = await fetchWithTimeout(
                fetchImpl,
                baseUrl,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                        Accept: "*/*"
                    },
                    body: `data=${encodeURIComponent(overpassQuery)}`
                },
                7000
            );
            const { data: json } = await parseJsonResponseSafely(response, "Overpass directory");
            if (!response.ok) {
                lastError = new Error(`Nearby pharmacy directory service returned status ${response.status}.`);
                continue;
            }
            if (
                !json ||
                typeof json !== "object" ||
                json.error ||
                /runtime error/i.test(String(json.remark || "")) ||
                !Array.isArray(json.elements)
            ) {
                lastError = new Error(json?.error || json?.remark || "Nearby pharmacy directory returned an invalid response.");
                continue;
            }
            const seen = new Set();
            const items = [];
            for (const el of json.elements) {
                const parsed = parseOverpassPharmacyElement(el, { lat, lng });
                if (!parsed) continue;
                const dedupKey = `${parsed.name.toLowerCase()}|${parsed.lat.toFixed(3)}|${parsed.lng.toFixed(3)}`;
                if (seen.has(dedupKey)) continue;
                seen.add(dedupKey);
                items.push(parsed);
            }
            return items.sort((a, b) => {
                if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
                return String(a.name || "").localeCompare(String(b.name || ""));
            });
        } catch (err) {
            lastError = err;
        }
    }

    throw lastError || new Error("Nearby pharmacy directory service unavailable.");
}

export async function fetchOverpassPharmacies(
    coords,
    { radiusMeters = 8000, fallbackRadiusMeters = 20000, fetchImpl = fetch } = {}
) {
    const lat = Number(coords?.lat);
    const lng = Number(coords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    const radii = [radiusMeters, fallbackRadiusMeters].filter(
        (r, idx, arr) => Number.isFinite(r) && r > 0 && arr.indexOf(r) === idx
    );
    let items = [];
    for (const r of radii) {
        items = await queryOverpassMirrorPass(lat, lng, r, fetchImpl);
        if (items.length > 0) return items;
    }
    return items;
}

function mergeFirestoreAndDirectoryPharmacies(firestoreMatched, directoryItems, resolvedLocation) {
    const firestoreWithDistances = firestoreMatched.map((p) => ({
        ...p,
        verified: p.verified !== false,
        source: p.source || "Firestore Verified",
        distanceKm:
            p.distanceKm !== null && p.distanceKm !== undefined
                ? p.distanceKm
                : resolvedLocation
                  ? calculateDistanceKm(resolvedLocation.lat, resolvedLocation.lng, p.lat, p.lng)
                  : null
    }));

    const existingKeys = new Set(
        firestoreWithDistances.map(
            (p) => `${String(p.name || "").trim().toLowerCase()}|${Number(p.lat || 0).toFixed(2)}|${Number(p.lng || 0).toFixed(2)}`
        )
    );
    return [
        ...firestoreWithDistances,
        ...(directoryItems || []).filter((item) => {
            const key = `${String(item.name || "").toLowerCase()}|${Number(item.lat || 0).toFixed(2)}|${Number(item.lng || 0).toFixed(2)}`;
            return !existingKeys.has(key);
        })
    ].sort((a, b) => {
        if (Boolean(a.verified) !== Boolean(b.verified)) return a.verified ? -1 : 1;
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return String(a.name || "").localeCompare(String(b.name || ""));
    });
}

export async function searchNearbyPharmacies({
    areaQuery = "",
    userCoords = null,
    firestorePharmacies = [],
    fetchImpl = fetch,
    backendSearch = null
} = {}) {
    const cleanedArea = String(areaQuery || "").trim();
    const hasCoords =
        userCoords &&
        userCoords.lat !== null &&
        userCoords.lat !== undefined &&
        userCoords.lat !== "" &&
        userCoords.lng !== null &&
        userCoords.lng !== undefined &&
        userCoords.lng !== "" &&
        Number.isFinite(Number(userCoords.lat)) &&
        Number.isFinite(Number(userCoords.lng));

    const firestoreMatched = filterPharmacies(firestorePharmacies, {
        areaQuery: cleanedArea,
        userCoords: !cleanedArea && hasCoords ? userCoords : null
    });

    if (!cleanedArea && !hasCoords) {
        return {
            items: firestoreMatched,
            resolvedLocation: null,
            radiusNote: "",
            error: "",
            notFoundMessage: ""
        };
    }

    let resolvedLocation =
        !cleanedArea && hasCoords
            ? { lat: Number(userCoords.lat), lng: Number(userCoords.lng), label: "your current location" }
            : null;

    if (typeof backendSearch !== "function" && fetchImpl === fetch && API_BASE_URL && typeof auth?.authStateReady === "function") {
        await auth.authStateReady();
    }

    const invokeBackend =
        typeof backendSearch === "function"
            ? backendSearch
            : fetchImpl === fetch && auth?.currentUser && API_BASE_URL
              ? (payload) => callBackend("searchPharmacies", payload)
              : null;

    let backendUnreachable = false;
function formatBackendPharmacyError(err) {
    const code = String(err?.code || "").toLowerCase();
    const rawMsg = String(err?.message || "").trim();
    if (code === "unauthenticated") {
        return rawMsg || "Your Medical session expired or could not be verified. Please sign in again.";
    }
    if (err?.name === "AbortError" || err?.isTimeout || err?.status === 504 || /timed out|timeout|aborted/i.test(rawMsg)) {
        return `Nearby pharmacy search timed out (${rawMsg || "request timed out"}). Please retry or use Google Maps search below.`;
    }
    if (code === "unavailable" || err?.status === 503) {
        return `Pharmacy search service is temporarily unavailable (${rawMsg || "service unavailable"}). No fake stores are displayed; retry shortly or use Google Maps search below.`;
    }
    if (err?.name === "TypeError" && /failed to fetch|networkerror|fetch failed/i.test(rawMsg)) {
        return "Unable to reach the SmartNotify pharmacy backend. Check your network connection or ensure the backend server is running, or use Google Maps search below.";
    }
    return rawMsg
        ? `${rawMsg} No fake stores are displayed; use Google Maps search below.`
        : "Unable to complete pharmacy directory search right now. No fake stores are displayed; use Google Maps search below.";
}

    if (invokeBackend) {
        try {
            const rpc = await invokeBackend({
                areaQuery: cleanedArea,
                lat: !cleanedArea && hasCoords ? Number(userCoords.lat) : null,
                lng: !cleanedArea && hasCoords ? Number(userCoords.lng) : null
            });
            const data = rpc?.data || rpc;
            if (data && Array.isArray(data.items)) {
                const backendLocation = data.resolvedLocation || resolvedLocation;
                const merged = mergeFirestoreAndDirectoryPharmacies(firestoreMatched, data.items, backendLocation);
                return {
                    items: merged,
                    resolvedLocation: backendLocation,
                    provider: data.provider || "Google Places",
                    radiusNote: firestoreMatched.length === 0 ? data.radiusNote || "" : "",
                    error: "",
                    notFoundMessage: merged.length ? "" : data.notFoundMessage || ""
                };
            }
            return {
                items: firestoreMatched,
                resolvedLocation,
                provider: data?.provider || "Google Places",
                radiusNote: "",
                error: firestoreMatched.length > 0 ? "" : "Pharmacy backend returned an invalid response. Please try again.",
                notFoundMessage: ""
            };
        } catch (err) {
            const isMissingBackendRoute =
                err?.code === "not-found" ||
                err?.code === "functions/not-found" ||
                err?.code === "functions/unimplemented";
            if (!isMissingBackendRoute) {
                return {
                    items: firestoreMatched,
                    resolvedLocation,
                    provider: "Google Places",
                    radiusNote: "",
                    error: firestoreMatched.length > 0 ? "" : formatBackendPharmacyError(err),
                    notFoundMessage: ""
                };
            }
            backendUnreachable = true;
            // Missing-route only falls through to client lookup below.
        }
    }

    try {
        if (cleanedArea) {
            const geocoded = await geocodeLocationQuery(cleanedArea, { fetchImpl });
            if (geocoded) {
                resolvedLocation = geocoded;
            } else {
                return {
                    items: firestoreMatched,
                    resolvedLocation: null,
                    radiusNote: "",
                    error: "",
                    notFoundMessage: firestoreMatched.length
                        ? ""
                        : `No medical stores found for "${cleanedArea}". Check the spelling or try a nearby city/PIN code, or open Google Maps.`
                };
            }
        }

        let osmItems = [];
        if (resolvedLocation) {
            const [nomOutcome, overpassOutcome] = await Promise.allSettled([
                fetchNominatimPharmacies(resolvedLocation, {
                    deltaDeg: 0.08,
                    fallbackDeltaDeg: 0.18,
                    maxRadiusKm: 20,
                    fetchImpl
                }),
                fetchOverpassPharmacies(resolvedLocation, {
                    radiusMeters: 8000,
                    fallbackRadiusMeters: 20000,
                    fetchImpl
                })
            ]);
            const nomOk = nomOutcome.status === "fulfilled";
            const overpassOk = overpassOutcome.status === "fulfilled";
            if (!nomOk && !overpassOk) {
                throw overpassOutcome.reason || nomOutcome.reason || new Error("Live pharmacy directory unavailable.");
            }
            osmItems = mergeOsmDirectoryItems(
                overpassOk ? overpassOutcome.value : [],
                nomOk ? nomOutcome.value : []
            ).filter((item) => item.distanceKm === null || item.distanceKm <= 20);
        }

        const merged = mergeFirestoreAndDirectoryPharmacies(firestoreMatched, osmItems, resolvedLocation);

        return {
            items: merged,
            resolvedLocation,
            provider: "OpenStreetMap",
            radiusNote: "",
            error: "",
            notFoundMessage: merged.length
                ? ""
                : cleanedArea
                  ? `No nearby pharmacies or medical stores found within 20 km of "${cleanedArea}"${backendUnreachable ? " (backend directory unavailable; checked OpenStreetMap)" : " in OpenStreetMap"}. Enter another area or use Google Maps below.`
                  : `No nearby pharmacies or medical stores found within 20 km of your location${backendUnreachable ? " (backend directory unavailable; checked OpenStreetMap)" : ""}. Enter an area/PIN code manually or use Google Maps below.`
        };
    } catch (err) {
        return {
            items: firestoreMatched,
            resolvedLocation,
            radiusNote: "",
            error:
                firestoreMatched.length > 0
                    ? ""
                    : `Unable to reach the live pharmacy map directory (${err?.message || "network error"}). No fake stores are displayed; use Google Maps search below.`,
            notFoundMessage: ""
        };
    }
}

export function getConfirmedAvailabilityForPharmacy(availabilityList, pharmacyId, medicineFilter = "") {
    const filter = String(medicineFilter || "").trim().toLowerCase();
    return (availabilityList || []).filter(
        (item) =>
            item &&
            item.pharmacyId === pharmacyId &&
            item.confirmedByPharmacy === true &&
            item.available === true &&
            (!filter ||
                String(item.medicineName || "").toLowerCase().includes(filter) ||
                String(item.genericName || "").toLowerCase().includes(filter))
    );
}

const LEADING_SECTION_HEADER_RE =
    /^(?:\d+(?:\.\d+)?\s+)?(?:INDICATIONS\s+AND\s+USAGE|DOSAGE\s+AND\s+ADMINISTRATION|DOSAGE\s+FORMS\s+AND\s+STRENGTHS|CONTRAINDICATIONS|WARNINGS\s+AND\s+PRECAUTIONS|BOXED\s+WARNING|ADVERSE\s+REACTIONS|DRUG\s+INTERACTIONS|PRECAUTIONS|WARNINGS|PURPOSE|USES|DIRECTIONS|ACTIVE\s+INGREDIENTS?|STORAGE\s+AND\s+HANDLING|HOW\s+SUPPLIED|OTHER\s+INFORMATION)\s*:?\s*/i;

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
    if (!Array.isArray(values) || !values.length) return "";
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
    const joined = paragraphs.join("\n\n");
    return truncateAtSentenceBoundary(joined, maxLen);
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

export const MEDICINE_NOT_AVAILABLE_TEXT = "Verified information for this medicine is currently unavailable.";

function buildClientGroundedSimpleExplanation({ uses = "", howItWorks = "", prescriptionClassification = "", precautions = "" } = {}) {
    const parts = [];
    if (uses && uses !== MEDICINE_NOT_AVAILABLE_TEXT) parts.push(`Uses: ${truncateAtSentenceBoundary(uses, 220)}`);
    if (howItWorks && howItWorks !== MEDICINE_NOT_AVAILABLE_TEXT) parts.push(`How it works: ${truncateAtSentenceBoundary(howItWorks, 200)}`);
    if (prescriptionClassification && prescriptionClassification !== MEDICINE_NOT_AVAILABLE_TEXT) parts.push(`Classification: ${prescriptionClassification}`);
    if (precautions && precautions !== MEDICINE_NOT_AVAILABLE_TEXT) parts.push(`Key precautions: ${truncateAtSentenceBoundary(precautions, 200)}`);
    if (!parts.length) return MEDICINE_NOT_AVAILABLE_TEXT;
    return `${parts.join(" ")}\n\n(Plain-language summary generated strictly from verified source fields—no uses, ingredients, side effects, interactions, or dosage are inferred.)`;
}

function formatOpenFdaPrescriptionClassification(productTypes = []) {
    const joined = (Array.isArray(productTypes) ? productTypes : [productTypes]).join(" ").toUpperCase();
    if (!joined.trim()) return MEDICINE_NOT_AVAILABLE_TEXT;
    if (joined.includes("PRESCRIPTION")) {
        return "Prescription Only (Rx — U.S. FDA classification; verify Indian CDSCO schedule locally)";
    }
    if (joined.includes("OTC")) {
        return "Over-the-Counter (OTC — U.S. FDA classification; verify Indian CDSCO schedule locally)";
    }
    return `${joined} (U.S. FDA classification)`;
}

function formatUsesInSimpleEnglish(rawUses) {
    const text = String(rawUses || "").trim();
    if (!text) return MEDICINE_NOT_AVAILABLE_TEXT;
    const lower = text.toLowerCase();
    const hints = [];
    if (/analgesic|pain|ache/.test(lower)) hints.push("pain relief");
    if (/antipyretic|fever/.test(lower)) hints.push("fever reduction");
    if (/anti-inflammatory|inflammation|arthritis|swelling/.test(lower)) hints.push("reducing inflammation or swelling");
    if (/antibiotic|antibacterial|bacterial infection/.test(lower)) hints.push("treating bacterial infections");
    if (/antihypertensive|high blood pressure|hypertension/.test(lower)) hints.push("lowering high blood pressure");
    if (/diabetes|glycemic|blood sugar/.test(lower)) hints.push("managing blood sugar (diabetes)");
    if (/acid|reflux|ulcer|gerd|proton pump/.test(lower)) hints.push("reducing stomach acid or reflux");
    if (/cholesterol|lipid/.test(lower)) hints.push("managing cholesterol levels");
    if (/allergy|antihistamine|allergic/.test(lower)) hints.push("allergy symptom relief");
    if (/asthma|bronchodilator|wheezing/.test(lower)) hints.push("easing breathing or airway spasm");
    if (!hints.length) return text;
    return `Simple summary: Used for ${hints.join(", ")}.\n\nOfficial label details: ${text}`;
}

export function parseOpenFdaLabelResult(record) {
    if (!record || typeof record !== "object") return null;
    const openfda = record.openfda || {};
    const brandName = openfda.brand_name?.[0] || "";
    const genericName = openfda.generic_name?.[0] || "";
    const substanceNames = Array.isArray(openfda.substance_name) ? openfda.substance_name.filter(Boolean) : [];
    const category = openfda.pharm_class_epc?.[0] || openfda.product_type?.[0] || "";
    const name = brandName || genericName || substanceNames.join(", ");
    if (!name) return null;

    const composition =
        summarizeLabelField(record.active_ingredient, 650) ||
        (substanceNames.length ? substanceNames.join(", ") : "");

    const dosageForm = Array.isArray(openfda.dosage_form) && openfda.dosage_form.length ? openfda.dosage_form[0] : "";
    const activeStrength = extractStrengthFromActiveIngredients(record.active_ingredient);
    const strengthAndForm =
        summarizeLabelField(record.dosage_forms_and_strengths, 550) ||
        [activeStrength, dosageForm].filter(Boolean).join(" · ");

    const route = Array.isArray(openfda.route) && openfda.route.length ? openfda.route.join(", ") : "";

    const rawUses =
        summarizeLabelField(record.purpose, 750) ||
        summarizeLabelField(record.indications_and_usage, 850) ||
        "";
    const uses = rawUses ? formatUsesInSimpleEnglish(rawUses) : MEDICINE_NOT_AVAILABLE_TEXT;

    const howItWorks =
        summarizeLabelField(record.mechanism_of_action, 700) ||
        summarizeLabelField(record.clinical_pharmacology, 700) ||
        MEDICINE_NOT_AVAILABLE_TEXT;

    const sideEffects =
        summarizeLabelField(record.adverse_reactions, 850) ||
        combineLabelSections([record.stop_use, record.when_using], 800) ||
        MEDICINE_NOT_AVAILABLE_TEXT;

    const warningsAndContraindications =
        combineLabelSections(
            [
                record.boxed_warning,
                record.warnings_and_cautions,
                record.warnings,
                record.contraindications,
                record.precautions,
                record.do_not_use
            ],
            900
        ) || MEDICINE_NOT_AVAILABLE_TEXT;

    const drugInteractions = summarizeLabelField(record.drug_interactions, 750) || MEDICINE_NOT_AVAILABLE_TEXT;
    const prescriptionClassification = formatOpenFdaPrescriptionClassification(openfda.product_type);
    const officialDirections = summarizeLabelField(record.dosage_and_administration, 850) || "";

    const storage =
        summarizeLabelField(record.storage_and_handling, 450) ||
        summarizeLabelField(record.how_supplied, 450) ||
        MEDICINE_NOT_AVAILABLE_TEXT;

    const manufacturer = Array.isArray(openfda.manufacturer_name) && openfda.manufacturer_name.length
        ? openfda.manufacturer_name[0]
        : MEDICINE_NOT_AVAILABLE_TEXT;
    const splSetId = Array.isArray(openfda.spl_set_id) && openfda.spl_set_id.length ? openfda.spl_set_id[0] : "";
    const referenceUrl = splSetId
        ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(splSetId)}`
        : "https://dailymed.nlm.nih.gov/dailymed/";

    return {
        id: record.id || `${name}-${genericName}`,
        medicineName: name,
        brandName: brandName || "Not listed",
        genericName: genericName || (substanceNames.length ? substanceNames.join(", ") : "Not listed"),
        saltComposition: composition || MEDICINE_NOT_AVAILABLE_TEXT,
        composition: composition || MEDICINE_NOT_AVAILABLE_TEXT,
        category: category || "General Medication",
        strengthAndForm: strengthAndForm || MEDICINE_NOT_AVAILABLE_TEXT,
        route,
        uses,
        purpose: uses,
        simpleExplanation: buildClientGroundedSimpleExplanation({
            uses: rawUses,
            howItWorks,
            prescriptionClassification,
            precautions: warningsAndContraindications
        }),
        howItWorks,
        sideEffects,
        warningsAndContraindications,
        importantPrecautions: warningsAndContraindications,
        precautions: warningsAndContraindications,
        drugInteractions,
        prescriptionClassification,
        officialDirections,
        storage,
        manufacturer,
        splSetId,
        sourceOrigin: "International",
        country: "United States",
        source: "U.S. FDA / OpenFDA Drug Label (International)",
        regulatoryNote: "United States U.S. FDA label (international reference — not an Indian product or Indian CDSCO approval).",
        referenceUrl
    };
}

const CLIENT_SAFE_BRAND_MODIFIERS = new Set([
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

function clientTokenizeWords(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
}

function clientEscapeRegExp(text) {
    return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function evaluateClientOpenFdaMatch(item, parsed, { searchType = "all", queryTerm = "", isGenericCandidate = false } = {}) {
    if (!item) return null;
    const strengthVal = String(parsed.strengthValue || "").toLowerCase();
    const queryBaseWords = clientTokenizeWords(parsed.baseName || queryTerm).filter((w) => w !== strengthVal);
    const strengthRe = strengthVal ? new RegExp(`\\b${clientEscapeRegExp(strengthVal)}\\b`, "i") : null;
    const strengthHay = `${item.strengthAndForm || ""} ${item.saltComposition || ""} ${item.brandName || ""}`;
    const strengthMatchesIfRequested = !strengthRe || strengthRe.test(strengthHay);

    const brandRaw = item.brandName && item.brandName !== "Not listed" && item.brandName !== MEDICINE_NOT_AVAILABLE_TEXT ? item.brandName : "";
    const coreBrandWords = clientTokenizeWords(brandRaw).filter(
        (w) => !CLIENT_SAFE_BRAND_MODIFIERS.has(w) && (!strengthVal || w !== strengthVal)
    );
    const isExactBrand =
        !isGenericCandidate &&
        brandRaw &&
        queryBaseWords.length > 0 &&
        coreBrandWords.length === queryBaseWords.length &&
        coreBrandWords.every((w, i) => w === queryBaseWords[i]) &&
        strengthMatchesIfRequested;

    const genericText = `${item.genericName || ""} ${item.saltComposition || ""}`.toLowerCase();
    const hasGenericValue =
        Boolean(item.genericName && item.genericName !== "Not listed" && item.genericName !== MEDICINE_NOT_AVAILABLE_TEXT) ||
        Boolean(item.saltComposition && item.saltComposition !== MEDICINE_NOT_AVAILABLE_TEXT);
    const termWords = clientTokenizeWords(queryTerm || parsed.baseName);
    const verifiedActiveIngredient =
        hasGenericValue &&
        termWords.length > 0 &&
        termWords.every((t) => genericText.includes(t) || (t.length >= 5 && clientTokenizeWords(genericText).some((gw) => gw.startsWith(t))));
    const hasKnownStrength =
        Boolean(item.strengthAndForm && item.strengthAndForm !== MEDICINE_NOT_AVAILABLE_TEXT) ||
        /\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)\b/i.test(`${item.strengthAndForm || ""} ${item.saltComposition || ""}`);
    const verifiedStrength = strengthRe ? strengthRe.test(`${item.strengthAndForm || ""} ${item.saltComposition || ""}`) : hasKnownStrength;

    const allowGeneric = searchType !== "brand" && searchType !== "intl_brand" && searchType !== "indian_brand";
    const isVerifiedGeneric = allowGeneric && verifiedActiveIngredient && (!parsed.strengthValue || verifiedStrength);

    const mfgText = item.manufacturer !== MEDICINE_NOT_AVAILABLE_TEXT ? item.manufacturer.toLowerCase() : "";
    const isManufacturerMatch =
        (searchType === "manufacturer" || (searchType === "all" && !isGenericCandidate)) &&
        queryBaseWords.length > 0 &&
        queryBaseWords.every((w) => mfgText.includes(w));

    const catHay = `${item.category || ""} ${item.uses || ""}`.toLowerCase();
    const isCategoryMatch = searchType === "category" && queryBaseWords.length > 0 && queryBaseWords.every((w) => catHay.includes(w));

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

export function translateMedicineSynonyms(text) {
    const cleaned = String(text || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return "";
    const fullLower = cleaned.toLowerCase();
    if (MEDICINE_SYNONYMS[fullLower]) {
        return MEDICINE_SYNONYMS[fullLower];
    }
    const tokens = cleaned.split(/\s+/);
    const mapped = tokens.map((tok) => {
        const lower = tok.toLowerCase();
        return MEDICINE_SYNONYMS[lower] || tok;
    });
    return mapped.join(" ");
}

export function parseMedicineSearchQuery(rawQuery) {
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

    const translatedBase = translateMedicineSynonyms(baseName);
    return {
        raw: cleaned,
        baseName,
        translatedBase,
        strengthValue,
        strengthToken
    };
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
        8000
    );
}

async function queryClientRxNormSuggestions(term, fetchImpl = fetch) {
    const cleaned = String(term || "").replace(/["\\]/g, " ").trim();
    if (!cleaned || cleaned.length < 3) return [];
    try {
        const res = await fetchWithTimeout(
            fetchImpl,
            `https://rxnav.nlm.nih.gov/REST/spellingsuggestions.json?name=${encodeURIComponent(cleaned)}`,
            { headers: { Accept: "application/json" } },
            5000
        );
        if (!res || !res.ok) return [];
        const { data } = await parseJsonResponseSafely(res, "NLM RxNorm Spelling");
        const list = data?.suggestionGroup?.suggestionList?.suggestion;
        return Array.isArray(list) ? list.map((s) => String(s || "").trim()).filter(Boolean).slice(0, 3) : [];
    } catch {
        return [];
    }
}

export async function searchMedicineInfo(
    rawQuery,
    searchType = "all",
    { fetchImpl = fetch, additionalProviders = [], backendSearch = null } = {}
) {
    const parsed = parseMedicineSearchQuery(rawQuery);
    const queryText = parsed.raw;
    if (!queryText) {
        return { items: [], error: "Enter a medicine name, generic name, salt/ingredient, or manufacturer to search." };
    }

    if (typeof backendSearch !== "function" && fetchImpl === fetch && API_BASE_URL && (!additionalProviders || additionalProviders.length === 0) && typeof auth?.authStateReady === "function") {
        await auth.authStateReady();
    }

    const invokeBackend =
        typeof backendSearch === "function"
            ? backendSearch
            : fetchImpl === fetch && auth?.currentUser && API_BASE_URL && (!additionalProviders || additionalProviders.length === 0)
              ? (payload) => callBackend("searchMedicines", payload)
              : null;

    if (invokeBackend) {
        try {
            const rpc = await invokeBackend({ query: queryText, searchType });
            const data = rpc?.data || rpc;
            if (data && (Array.isArray(data.items) || data.error)) {
                const items = Array.isArray(data.items) ? data.items : [];
                return {
                    items,
                    indianResults: Array.isArray(data.indianResults) ? data.indianResults : items.filter((i) => i.sourceOrigin === "Indian"),
                    internationalResults: Array.isArray(data.internationalResults) ? data.internationalResults : items.filter((i) => i.sourceOrigin !== "Indian"),
                    verifiedGenericAlternatives: Array.isArray(data.verifiedGenericAlternatives)
                        ? data.verifiedGenericAlternatives
                        : items.filter((i) => i.isVerifiedGenericAlternative),
                    error: data.error || "",
                    note: data.note || "",
                    provider: data.provider || "",
                    sourceOrigin: data.sourceOrigin || "",
                    indianSourcesStatus: data.indianSourcesStatus || null
                };
            }
        } catch (err) {
            const isMissingBackendRoute =
                err?.code === "not-found" ||
                err?.code === "functions/not-found" ||
                err?.code === "functions/unimplemented";
            if (!isMissingBackendRoute) {
                return {
                    items: [],
                    indianResults: [],
                    internationalResults: [],
                    verifiedGenericAlternatives: [],
                    error: `${err?.message || "Unable to reach the connected medicine reference backend."} No invented medicine details are shown.`
                };
            }
        }
    }

    const candidates = [];
    const seenCandidates = new Set();
    const addCandidate = (term, strength = "", note = "", isGenericCandidate = false) => {
        const cleanTerm = String(term || "").trim();
        if (!cleanTerm) return;
        const key = `${cleanTerm.toLowerCase()}|${String(strength || "").toLowerCase()}|${isGenericCandidate ? "g" : "b"}`;
        if (seenCandidates.has(key)) return;
        seenCandidates.add(key);
        candidates.push({ term: cleanTerm, strength, note, isGenericCandidate });
    };

    const hasSynonymTranslation = parsed.translatedBase.toLowerCase() !== parsed.baseName.toLowerCase();

    if (parsed.strengthValue) {
        addCandidate(parsed.baseName, parsed.strengthValue, "", false);
        if (hasSynonymTranslation) {
            addCandidate(
                parsed.translatedBase,
                parsed.strengthValue,
                `Matched international generic name "${parsed.translatedBase}" (${parsed.strengthToken}) for "${queryText}" (United States · U.S. FDA / OpenFDA).`,
                true
            );
        }
    } else {
        addCandidate(queryText, "", "", false);
        const fullTranslated = translateMedicineSynonyms(queryText);
        if (fullTranslated.toLowerCase() !== queryText.toLowerCase()) {
            addCandidate(
                fullTranslated,
                "",
                `Matched international generic name "${fullTranslated}" for "${queryText}" (United States · U.S. FDA / OpenFDA).`,
                true
            );
        }
    }

    let lastError = null;
    try {
        for (const candidate of candidates) {
            const response = await queryOpenFda(candidate.term, searchType, {
                strength: candidate.strength,
                fetchImpl
            });
            if (!response) continue;
            if (response.status === 404) continue;
            const { data: json } = await parseJsonResponseSafely(response, "OpenFDA drug reference");
            if (!response.ok) {
                lastError = new Error(`Live medicine reference service returned status ${response.status}.`);
                continue;
            }
            const items = (json?.results || [])
                .map(parseOpenFdaLabelResult)
                .filter(Boolean)
                .map((item) =>
                    evaluateClientOpenFdaMatch(item, parsed, {
                        searchType,
                        queryTerm: candidate.term,
                        isGenericCandidate: candidate.isGenericCandidate
                    })
                )
                .filter(Boolean);
            if (items.length) {
                return {
                    items,
                    indianResults: [],
                    internationalResults: items,
                    verifiedGenericAlternatives: items.filter((i) => i.isVerifiedGenericAlternative),
                    error: "",
                    note: candidate.note,
                    provider: "U.S. FDA / OpenFDA (United States)",
                    sourceOrigin: "International"
                };
            }
        }

        // NLM RxNorm spelling suggestion + safe prefix partial fallback
        if (searchType !== "manufacturer" && searchType !== "category" && parsed.baseName.length >= 4 && (!additionalProviders || additionalProviders.length === 0)) {
            const rxSuggestions = await queryClientRxNormSuggestions(parsed.baseName, fetchImpl);
            const rxCands = [];
            for (const sug of rxSuggestions) {
                const mapped = translateMedicineSynonyms(sug);
                rxCands.push({ term: sug, note: `Matched spelling "${sug}" via NLM RxNorm.` });
                if (mapped.toLowerCase() !== sug.toLowerCase()) {
                    rxCands.push({ term: mapped, note: `Matched active ingredient "${mapped}" via NLM RxNorm ("${sug}").` });
                }
            }
            if (rxCands.length === 0 && searchType !== "brand" && parsed.baseName.length >= 5) {
                rxCands.push({ term: parsed.baseName, prefixWildcard: true, note: `Matched verified partial active ingredient prefix "${parsed.baseName}".` });
            }
            for (const rxCand of rxCands) {
                const response = await queryOpenFda(rxCand.term, searchType === "brand" ? "all" : searchType, {
                    strength: parsed.strengthValue,
                    prefixWildcard: Boolean(rxCand.prefixWildcard),
                    fetchImpl
                });
                if (!response || response.status === 404) continue;
                const { data: rxJson } = await parseJsonResponseSafely(response, "OpenFDA drug reference");
                if (!response.ok) continue;
                const matched = (rxJson?.results || [])
                    .map(parseOpenFdaLabelResult)
                    .filter(Boolean)
                    .map((item) =>
                        evaluateClientOpenFdaMatch(item, parsed, {
                            searchType: searchType === "brand" ? "all" : searchType,
                            queryTerm: rxCand.term,
                            isGenericCandidate: true
                        })
                    )
                    .filter(Boolean);
                if (matched.length > 0) {
                    const rxAnnotated = matched.map((item) => ({
                        ...item,
                        source: rxCand.prefixWildcard ? item.source : "U.S. FDA / OpenFDA + NLM RxNorm (International)"
                    }));
                    return {
                        items: rxAnnotated,
                        indianResults: [],
                        internationalResults: rxAnnotated,
                        verifiedGenericAlternatives: rxAnnotated.filter((i) => i.isVerifiedGenericAlternative),
                        error: "",
                        note: rxCand.note,
                        provider: rxCand.prefixWildcard ? "U.S. FDA / OpenFDA (United States)" : "U.S. FDA / OpenFDA + NLM RxNorm (United States)",
                        sourceOrigin: "International"
                    };
                }
            }
        }

        // Extensible hook for future verified regional/Indian medicine sources (not invented or scraped)
        for (const provider of Array.isArray(additionalProviders) ? additionalProviders : []) {
            if (typeof provider?.search !== "function") continue;
            try {
                const extraRes = await provider.search(parsed, searchType);
                if (Array.isArray(extraRes?.items) && extraRes.items.length > 0) {
                    const normalizedExtra = extraRes.items.map((item) => ({
                        ...item,
                        sourceOrigin: item.sourceOrigin || (/cdsco|abdm|nrces|india/i.test(String(provider.name || item.source || "")) ? "Indian" : "International"),
                        country: item.country || (/cdsco|abdm|nrces|india/i.test(String(provider.name || item.source || "")) ? "India" : "International")
                    }));
                    return {
                        items: normalizedExtra,
                        indianResults: normalizedExtra.filter((i) => i.sourceOrigin === "Indian"),
                        internationalResults: normalizedExtra.filter((i) => i.sourceOrigin !== "Indian"),
                        verifiedGenericAlternatives: normalizedExtra.filter((i) => i.isVerifiedGenericAlternative),
                        error: "",
                        note: extraRes.note || "",
                        provider: provider.name || "External Drug Reference"
                    };
                }
            } catch (providerErr) {
                lastError = providerErr;
            }
        }

        if (lastError && candidates.length > 0) {
            return {
                items: [],
                error: `${lastError.message} Please try again shortly.`
            };
        }

        return {
            items: [],
            indianResults: [],
            internationalResults: [],
            verifiedGenericAlternatives: [],
            error:
                `${MEDICINE_NOT_AVAILABLE_TEXT} OpenFDA lists U.S.-marketed drugs and may not contain Indian-specific brands such as "${queryText}". ` +
                `Try searching by the generic salt / active composition printed on the packaging, or consult a pharmacist.`
        };
    } catch (err) {
        const detail = err?.isNonJson ? ` (${err.message})` : "";
        return {
            items: [],
            error: `Unable to reach the live medicine reference database${detail}. No invented medicine details are shown.`
        };
    }
}

export function classifyReminderSlots(reminders, now = new Date()) {
    const todayKey = getLocalDateKey(now);
    const nowTime = getLocalTimeKey(now);
    const today = [];
    const upcoming = [];
    const completed = [];
    const missed = [];

    for (const reminder of reminders || []) {
        const times = Array.isArray(reminder.times) ? [...reminder.times].sort() : [];
        const logs = reminder.doseLogs || {};
        const start = reminder.startDate || "";
        const end = reminder.endDate || "";

        if (start && end && todayKey >= start && todayKey <= end) {
            for (const time of times) {
                const slotKey = `${todayKey}|${time}`;
                const logStatus = logs[slotKey]?.status || "pending";
                const entry = {
                    reminderId: reminder.id,
                    medicineName: reminder.medicineName,
                    prescribedSchedule: reminder.prescribedSchedule,
                    instructions: reminder.instructions || "",
                    date: todayKey,
                    time,
                    slotKey,
                    status: logStatus
                };
                today.push(entry);
                if (logStatus === "taken") {
                    completed.push(entry);
                } else if (logStatus === "skipped" || time < nowTime) {
                    missed.push(entry);
                } else {
                    upcoming.push(entry);
                }
            }
        } else if (start && start > todayKey) {
            for (const time of times) {
                upcoming.push({
                    reminderId: reminder.id,
                    medicineName: reminder.medicineName,
                    prescribedSchedule: reminder.prescribedSchedule,
                    instructions: reminder.instructions || "",
                    date: start,
                    time,
                    slotKey: `${start}|${time}`,
                    status: "scheduled"
                });
            }
        } else if (end && end < todayKey) {
            const hasTaken = Object.values(logs).some((item) => item?.status === "taken");
            const summaryEntry = {
                reminderId: reminder.id,
                medicineName: reminder.medicineName,
                prescribedSchedule: reminder.prescribedSchedule,
                instructions: reminder.instructions || "",
                date: end,
                time: times[0] || "—",
                slotKey: `${end}|${times[0] || ""}`,
                status: hasTaken ? "taken" : "missed"
            };
            if (hasTaken) completed.push(summaryEntry);
            else missed.push(summaryEntry);
        }

        // Include earlier logged slots from previous dates in completed/missed history
        Object.entries(logs).forEach(([slotKey, log]) => {
            const [datePart, timePart] = slotKey.split("|");
            if (!datePart || datePart === todayKey || (end && end < todayKey)) return;
            const pastEntry = {
                reminderId: reminder.id,
                medicineName: reminder.medicineName,
                prescribedSchedule: reminder.prescribedSchedule,
                instructions: reminder.instructions || "",
                date: datePart,
                time: timePart || "",
                slotKey,
                status: log?.status || "pending"
            };
            if (log?.status === "taken") completed.push(pastEntry);
            else if (log?.status === "skipped") missed.push(pastEntry);
        });
    }

    return { today, upcoming, completed, missed };
}

export function checkDueMedicationReminders(uid, reminders, now = new Date()) {
    if (!uid || !Array.isArray(reminders) || !reminders.length) return [];
    const todayKey = getLocalDateKey(now);
    const nowTime = getLocalTimeKey(now);
    const storageKey = `smartnotify_med_reminded_${uid}_${todayKey}`;
    const alerted = new Set(
        typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(storageKey) || "[]") : []
    );
    const triggered = [];

    for (const reminder of reminders) {
        if (!reminder.startDate || !reminder.endDate || todayKey < reminder.startDate || todayKey > reminder.endDate) {
            continue;
        }
        for (const time of reminder.times || []) {
            const slotKey = `${todayKey}|${time}`;
            if (time !== nowTime) continue;
            if (reminder.doseLogs?.[slotKey]?.status || alerted.has(slotKey)) continue;
            alerted.add(slotKey);
            triggered.push({ reminder, time, slotKey });
        }
    }

    if (triggered.length > 0 && typeof localStorage !== "undefined") {
        localStorage.setItem(storageKey, JSON.stringify([...alerted]));
        playNotificationSound();
        triggered.forEach(({ reminder, time }) => {
            showToast(
                `${reminder.prescribedSchedule || "Scheduled time"} (${time})`,
                "info",
                `Medication Reminder: ${reminder.medicineName}`
            );
            if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
                new Notification(`Medication Reminder: ${reminder.medicineName}`, {
                    body: `${reminder.prescribedSchedule || "Scheduled dose"} at ${time}`,
                    icon: "/favicon.svg",
                    tag: `med-${reminder.id}-${time}`
                });
            }
        });
    }

    return triggered;
}

export function extractMedicineQueryFromChat(message) {
    const cleaned = String(message || "").trim();
    const beforeUsed = /^what\s+(?:is|are)\s+([a-zA-Z0-9\s-]{2,40}?)\s+(?:generally\s+)?used\s+for\b/i.exec(cleaned);
    if (beforeUsed) {
        const candidate = beforeUsed[1].replace(/\b(this|medicine|tablet|drug|capsule|syrup|generally|please)\b/gi, "").trim();
        if (candidate) return candidate;
    }
    const afterKeyword =
        /(?:about|for|use of|uses of|used for|precautions for|store|storage of|info on|information on)\s+([a-zA-Z0-9\s-]{2,40})/i.exec(
            cleaned
        );
    if (!afterKeyword) return "";
    return afterKeyword[1].replace(/\b(this|medicine|tablet|drug|capsule|syrup|generally|please)\b/gi, "").trim();
}

export async function generateMedicalChatReply(rawMessage, { lookupMedicine = searchMedicineInfo } = {}) {
    const message = String(rawMessage || "").trim();
    if (!message) {
        return {
            reply: "Ask a general medicine or pharmacy question, or select one of the quick questions above.",
            source: ""
        };
    }

    if (EMERGENCY_PATTERN.test(message)) {
        return {
            reply: MEDICAL_EMERGENCY_MESSAGE,
            source: "Emergency Safety Guidance (India: 112 / 108)"
        };
    }

    if (DIAGNOSIS_OR_PRESCRIBE_PATTERN.test(message)) {
        return {
            reply:
                "I cannot diagnose medical conditions, prescribe medicines, or recommend changing, replacing, or stopping a prescribed dosage. Please speak directly with a qualified doctor or licensed pharmacist for personal medical advice.",
            source: "Clinical Safety Policy"
        };
    }

    const lower = message.toLowerCase();
    if (lower.includes("brand") && lower.includes("generic")) {
        return {
            reply:
                "A generic name identifies the active pharmaceutical ingredient in a medicine (for example, paracetamol/acetaminophen). A brand name is the commercial trademark given by a specific manufacturer. Both contain the same active ingredient, though inactive ingredients, appearance, and price can differ. Always check with your pharmacist before switching brands.",
            source: "General Pharmacy Reference"
        };
    }

    if (lower.includes("ask my pharmacist") || lower.includes("ask a pharmacist")) {
        return {
            reply:
                "Useful questions for your pharmacist include: (1) What is the exact dose and timing (before or after food)? (2) Are there any side effects, food interactions, or other medicines I should avoid? (3) How should I store this medicine? (4) What should I do if I miss a dose? (5) Are there any warnings for pregnancy, driving, or allergies?",
            source: "General Pharmacy Guidance"
        };
    }

    if (lower.includes("what is this medicine generally used for") || lower.includes("what is this medicine")) {
        return {
            reply:
                "To look up the general approved purpose of a specific medicine, include its name (for example, \"What is ibuprofen generally used for?\") or search it in Find Medicine. Never take a medicine without confirming its purpose and suitability with your doctor or pharmacist.",
            source: "Medicine Information Assistant"
        };
    }

    if (lower.includes("common precautions") && !extractMedicineQueryFromChat(message)) {
        return {
            reply:
                "Common precautions include checking active ingredients to avoid accidental duplication, telling your doctor or pharmacist about allergies and existing conditions, checking expiry dates, avoiding alcohol when advised, and following the prescribed schedule without altering doses on your own.",
            source: "General Medicine Safety"
        };
    }

    if ((lower.includes("how should medicines be stored") || lower.includes("storage")) && !extractMedicineQueryFromChat(message)) {
        return {
            reply:
                "Most oral tablets and capsules should be stored in a cool, dry place away from direct sunlight, heat, and bathroom humidity, and kept out of reach of children. Some medicines (such as certain insulins or eye drops) require refrigeration—always follow the exact storage instructions printed on the product packaging.",
            source: "General Medicine Storage Guidance"
        };
    }

    const extractedMedicine = extractMedicineQueryFromChat(message);
    if (extractedMedicine) {
        const result = await lookupMedicine(extractedMedicine, "all");
        if (result.items?.length) {
            const top = result.items[0];
            return {
                reply:
                    `${top.medicineName} (Generic: ${top.genericName})\n` +
                    `• General purpose: ${top.purpose}\n` +
                    `• Precautions: ${top.precautions}\n` +
                    `• Storage: ${top.storage}\n\n` +
                    `Consult a doctor or pharmacist before starting, stopping, or changing any medicine.`,
                source: top.source
            };
        }
        return {
            reply:
                `I do not have verified label information for "${extractedMedicine}". Please check the spelling in Find Medicine or ask a licensed pharmacist or doctor.`,
            source: ""
        };
    }

    return {
        reply:
            "I don't know the verified answer to that specific question. Please keep questions focused on general medicine information, storage, precautions, or pharmacist guidance, and consult a doctor or pharmacist for personal medical decisions.",
        source: ""
    };
}

export function subscribeMedicalWorkspace(profile, onData, onError = () => {}) {
    const uid = auth.currentUser?.uid;
    if (!uid || profile?.uid !== uid || profile?.category !== "Medical") {
        throw new Error("An authenticated Medical user is required.");
    }

    const workspaceState = {
        pharmacies: [],
        availability: [],
        reminders: [],
        searches: [],
        deliveryRequests: [],
        errors: {},
        loaded: {
            pharmacies: false,
            availability: false,
            reminders: false,
            searches: false,
            deliveryRequests: false
        }
    };

    const emit = () =>
        onData({
            ...workspaceState,
            errors: { ...workspaceState.errors },
            loaded: { ...workspaceState.loaded }
        });

    const sortByCreatedDesc = (items) =>
        [...items].sort((a, b) => {
            const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return bMs - aMs;
        });

    const unsubscribers = [
        onSnapshot(
            collection(db, "pharmacies"),
            (snap) => {
                workspaceState.pharmacies = snap.docs
                    .map((d) => ({ id: d.id, ...d.data() }))
                    .filter((item) => item.verified !== false);
                delete workspaceState.errors.pharmacies;
                workspaceState.loaded.pharmacies = true;
                emit();
            },
            (err) => {
                workspaceState.errors.pharmacies = err;
                workspaceState.loaded.pharmacies = true;
                onError(err, "pharmacies");
                emit();
            }
        ),
        onSnapshot(
            collection(db, "medicineAvailability"),
            (snap) => {
                workspaceState.availability = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                delete workspaceState.errors.medicineAvailability;
                workspaceState.loaded.availability = true;
                emit();
            },
            (err) => {
                workspaceState.errors.medicineAvailability = err;
                workspaceState.loaded.availability = true;
                onError(err, "medicineAvailability");
                emit();
            }
        ),
        onSnapshot(
            query(collection(db, "medicationReminders"), where("uid", "==", uid)),
            (snap) => {
                workspaceState.reminders = sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
                delete workspaceState.errors.medicationReminders;
                workspaceState.loaded.reminders = true;
                emit();
            },
            (err) => {
                workspaceState.errors.medicationReminders = err;
                workspaceState.loaded.reminders = true;
                onError(err, "medicationReminders");
                emit();
            }
        ),
        onSnapshot(
            query(collection(db, "medicineSearches"), where("uid", "==", uid)),
            (snap) => {
                workspaceState.searches = sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() }))).slice(0, 10);
                delete workspaceState.errors.medicineSearches;
                workspaceState.loaded.searches = true;
                emit();
            },
            (err) => {
                workspaceState.errors.medicineSearches = err;
                workspaceState.loaded.searches = true;
                onError(err, "medicineSearches");
                emit();
            }
        ),
        onSnapshot(
            query(collection(db, "deliveryRequests"), where("uid", "==", uid)),
            (snap) => {
                workspaceState.deliveryRequests = sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
                delete workspaceState.errors.deliveryRequests;
                workspaceState.loaded.deliveryRequests = true;
                emit();
            },
            (err) => {
                workspaceState.errors.deliveryRequests = err;
                workspaceState.loaded.deliveryRequests = true;
                onError(err, "deliveryRequests");
                emit();
            }
        )
    ];

    return () => unsubscribers.forEach((unsub) => unsub());
}

export async function recordMedicineSearch(uid, queryText, searchType = "all") {
    const cleaned = String(queryText || "").trim();
    if (!uid || !cleaned) return null;
    return addDoc(collection(db, "medicineSearches"), {
        uid,
        query: cleaned.slice(0, 160),
        searchType,
        createdAt: serverTimestamp()
    });
}

export async function saveMedicationReminder(uid, payload, reminderId = null) {
    const medicineName = String(payload.medicineName || "").trim();
    const prescribedSchedule = String(payload.prescribedSchedule || "").trim();
    const times = [...new Set((payload.times || []).map((t) => String(t).trim()).filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
    const startDate = String(payload.startDate || "").trim();
    const endDate = String(payload.endDate || "").trim();
    const instructions = String(payload.instructions || "").trim();

    if (!medicineName || !prescribedSchedule || times.length === 0 || !startDate || !endDate) {
        throw new Error("Enter medicine name, prescribed schedule, at least one time, start date, and end date.");
    }
    if (endDate < startDate) {
        throw new Error("End date cannot be earlier than start date.");
    }

    const docData = {
        uid,
        medicineName,
        prescribedSchedule,
        times,
        startDate,
        endDate,
        instructions,
        updatedAt: serverTimestamp()
    };

    if (reminderId) {
        await updateDoc(doc(db, "medicationReminders", reminderId), docData);
        return reminderId;
    }

    const created = await addDoc(collection(db, "medicationReminders"), {
        ...docData,
        doseLogs: {},
        createdAt: serverTimestamp()
    });
    return created.id;
}

export async function markReminderDoseStatus(reminder, slotKey, status) {
    if (!reminder?.id || !slotKey || !["taken", "skipped"].includes(status)) return;
    const nextLogs = {
        ...(reminder.doseLogs || {}),
        [slotKey]: {
            status,
            updatedAt: new Date().toISOString()
        }
    };
    return updateDoc(doc(db, "medicationReminders", reminder.id), {
        doseLogs: nextLogs,
        updatedAt: serverTimestamp()
    });
}

export async function deleteMedicationReminder(reminderId) {
    return deleteDoc(doc(db, "medicationReminders", reminderId));
}

export async function createMedicineDeliveryRequest(uid, payload) {
    const authUid = auth.currentUser?.uid || uid;
    if (!authUid) {
        throw new Error("Authentication required before submitting a delivery request.");
    }
    const medicineName = String(payload.medicineName || "").trim();
    const pharmacyId = String(payload.pharmacyId || "unassigned").trim() || "unassigned";
    const pharmacyName = String(payload.pharmacyName || "").trim();
    const pharmacyVerified = pharmacyId !== "unassigned";
    const quantity = Number(payload.quantity);
    const mode = payload.mode === "pickup" ? "pickup" : "delivery";
    const deliveryAddress = String(payload.deliveryAddress || "").trim();
    const notes = String(payload.notes || "").trim();

    if (!medicineName || !pharmacyName) {
        throw new Error("Enter a medicine name and select or enter a pharmacy.");
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        throw new Error("Quantity must be a whole number between 1 and 100.");
    }
    if (mode === "delivery" && deliveryAddress.length < 5) {
        throw new Error("Enter a complete delivery address.");
    }

    return addDoc(collection(db, "deliveryRequests"), {
        uid: authUid,
        medicineName,
        pharmacyId,
        pharmacyName,
        pharmacyVerified,
        quantity,
        mode,
        deliveryAddress: mode === "delivery" ? deliveryAddress : "",
        notes,
        status: "Pending",
        pharmacyConfirmed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });
}

export async function cancelMedicineDeliveryRequest(requestId) {
    return updateDoc(doc(db, "deliveryRequests", requestId), {
        status: "Cancelled",
        updatedAt: serverTimestamp()
    });
}

export async function syncMedicalUserDoc(uid, profile) {
    if (!uid || !profile) return;
    return setDoc(
        doc(db, "medicalUsers", uid),
        {
            uid,
            name: profile.name || "Medical User",
            phone: profile.phone || "",
            location: profile.location || "",
            shopName: profile.shopName || "",
            locationKeys: profile.locationKeys || ["all"],
            category: "Medical",
            role: "medical",
            updatedAt: serverTimestamp()
        },
        { merge: true }
    );
}
