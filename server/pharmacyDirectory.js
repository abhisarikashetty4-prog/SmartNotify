const OVERPASS_INTERPRETER_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
];

const SERVER_USER_AGENT = "SmartNotifyMedicalDirectory/2.0 (student-project)";
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_LOCAL_RADIUS_KM = 20;

function createResponseError(message, details = {}) {
    const err = new Error(message);
    Object.assign(err, details);
    return err;
}

function calculateDistanceKm(lat1, lng1, lat2, lng2) {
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

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 8000, providerName = "External directory") {
    if (typeof AbortController === "undefined" || options.signal) {
        return fetchImpl(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetchImpl(url, { ...options, signal: controller.signal });
    } catch (error) {
        if (error?.name === "AbortError") {
            throw createResponseError(`${providerName} request timed out after ${Math.round(timeoutMs / 1000)}s.`, {
                status: 504,
                isTimeout: true
            });
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function parseJsonResponseSafely(response, providerName = "External directory") {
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
        throw createResponseError(
            `${providerName} returned an HTML/XML response (HTTP ${status || "unknown"}${detail ? `: ${detail}` : ""}) instead of JSON.`,
            { status, contentType, isNonJson: true }
        );
    }

    let data;
    try {
        data = trimmed ? JSON.parse(trimmed) : null;
    } catch {
        throw createResponseError(
            `${providerName} returned a non-JSON response (HTTP ${status || "unknown"}, ${contentType || "unknown content-type"}).`,
            { status, contentType, isNonJson: true }
        );
    }

    return { data, contentType, status };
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

function mergeOsmItems(overpassItems = [], nominatimItems = []) {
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

function parseOverpassElement(el, centerCoords = null) {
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

function parseNominatimPoiItem(item, centerCoords = null) {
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

const GOOGLE_EXCLUDED_PLACE_TYPES = new Set([
    "veterinary_care",
    "restaurant",
    "cafe",
    "bar",
    "bakery",
    "meal_takeaway",
    "meal_delivery",
    "night_club",
    "lodging"
]);

const GOOGLE_ALLOWED_PRIMARY_TYPES = new Set([
    "pharmacy",
    "drugstore",
    "store",
    "medical_center",
    "health"
]);

const GOOGLE_LOCALITY_TYPES = new Set([
    "locality",
    "sublocality",
    "sublocality_level_1",
    "sublocality_level_2",
    "postal_code",
    "administrative_area_level_3",
    "administrative_area_level_2",
    "neighborhood",
    "colloquial_area",
    "political"
]);

function parseGooglePlaceItem(place, centerCoords = null) {
    if (!place || typeof place !== "object") return null;
    const primaryType = String(place.primaryType || "").toLowerCase();
    const types = Array.isArray(place.types) ? place.types.map((t) => String(t).toLowerCase()) : [];

    if (GOOGLE_EXCLUDED_PLACE_TYPES.has(primaryType)) return null;
    if (types.some((t) => GOOGLE_EXCLUDED_PLACE_TYPES.has(t))) return null;

    if (primaryType && !GOOGLE_ALLOWED_PRIMARY_TYPES.has(primaryType)) return null;
    const hasPharmacyType = types.includes("pharmacy") || types.includes("drugstore");
    const isDirectPharmacyPrimary = primaryType === "pharmacy" || primaryType === "drugstore";
    if (!hasPharmacyType && !isDirectPharmacyPrimary) return null;

    const name = String(place.displayName?.text || place.displayName || "").trim();
    if (!name) return null;
    const lat = Number(place.location?.latitude);
    const lng = Number(place.location?.longitude);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const address = String(place.formattedAddress || "").trim();
    const pinMatch = address.match(/\b(\d{6})\b/);
    const phone = String(place.nationalPhoneNumber || place.internationalPhoneNumber || "").trim();
    const weekdayHours = Array.isArray(place.regularOpeningHours?.weekdayDescriptions)
        ? place.regularOpeningHours.weekdayDescriptions[0] || ""
        : "";
    const distanceKm =
        hasCoords && centerCoords
            ? calculateDistanceKm(centerCoords.lat, centerCoords.lng, lat, lng)
            : null;

    return {
        id: `gplace-${String(place.id || name).replace(/[^a-zA-Z0-9_-]/g, "")}`,
        name,
        address,
        area: "",
        city: "",
        pincode: pinMatch ? pinMatch[1] : "",
        phone,
        hours: weekdayHours,
        lat: hasCoords ? lat : null,
        lng: hasCoords ? lng : null,
        mapsUrl: String(place.googleMapsUri || "").trim(),
        distanceKm,
        verified: false,
        source: "Google Places"
    };
}

function hasValidCoordinates(lat, lng) {
    return (
        lat !== null &&
        lat !== undefined &&
        lat !== "" &&
        lng !== null &&
        lng !== undefined &&
        lng !== "" &&
        Number.isFinite(Number(lat)) &&
        Number.isFinite(Number(lng))
    );
}

function computeViewportRadiusMeters(viewport) {
    const lowLat = Number(viewport?.low?.latitude);
    const lowLng = Number(viewport?.low?.longitude);
    const highLat = Number(viewport?.high?.latitude);
    const highLng = Number(viewport?.high?.longitude);
    if (![lowLat, lowLng, highLat, highLng].every(Number.isFinite)) {
        return 15000.0;
    }
    const diagKm = calculateDistanceKm(lowLat, lowLng, highLat, highLng);
    if (!Number.isFinite(diagKm) || diagKm <= 0) return 15000.0;
    return Math.min(25000.0, Math.max(8000.0, Math.round((diagKm * 1000) / 2)));
}

function computeMedianClusterCenter(items = []) {
    const withCoords = items.filter((item) => Number.isFinite(item?.lat) && Number.isFinite(item?.lng));
    if (withCoords.length === 0) return null;
    const lats = withCoords.map((item) => item.lat).sort((a, b) => a - b);
    const lngs = withCoords.map((item) => item.lng).sort((a, b) => a - b);
    const mid = Math.floor(lats.length / 2);
    const lat = lats.length % 2 === 1 ? lats[mid] : (lats[mid - 1] + lats[mid]) / 2;
    const lng = lngs.length % 2 === 1 ? lngs[mid] : (lngs[mid - 1] + lngs[mid]) / 2;
    const nearbyCount = withCoords.filter((item) => {
        const d = calculateDistanceKm(lat, lng, item.lat, item.lng);
        return d !== null && d <= 25;
    }).length;
    if (nearbyCount < Math.ceil(withCoords.length / 2)) {
        return null;
    }
    return { lat, lng };
}

async function geocodeGooglePlaceLocation(cleanedArea, { apiKey, fetchImpl }) {
    const response = await fetchWithTimeout(
        fetchImpl,
        "https://places.googleapis.com/v1/places:searchText",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": apiKey,
                "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.viewport,places.types"
            },
            body: JSON.stringify({
                textQuery: `${cleanedArea}, India`,
                languageCode: "en",
                regionCode: "IN",
                pageSize: 5
            })
        },
        7000,
        "Google Places location search"
    );

    const { data } = await parseJsonResponseSafely(response, "Google Places location search");
    if (!response.ok || data?.error) {
        const errStatus = data?.error?.status || `HTTP_${response.status}`;
        const errMessage = data?.error?.message || `Google Places API failed with status ${response.status}.`;
        throw createResponseError(`Google Places API (${errStatus}): ${errMessage}`, {
            status: response.status,
            providerStatus: errStatus
        });
    }

    const candidates = (Array.isArray(data?.places) ? data.places : []).filter((place) => {
        const lat = Number(place?.location?.latitude);
        const lng = Number(place?.location?.longitude);
        if (!isCoordinatesInIndia(lat, lng)) return false;
        const types = Array.isArray(place?.types) ? place.types.map((t) => String(t).toLowerCase()) : [];
        if (types.some((t) => t === "pharmacy" || t === "drugstore" || t === "hospital" || t === "restaurant")) {
            return false;
        }
        return types.some((t) => GOOGLE_LOCALITY_TYPES.has(t));
    });

    if (!candidates.length) return null;
    const isPinQuery = /^\d{6}$/.test(cleanedArea);
    const primaryToken = cleanedArea.toLowerCase().split(",")[0].trim();

    const scored = candidates
        .map((place, index) => {
            const types = Array.isArray(place?.types) ? place.types.map((t) => String(t).toLowerCase()) : [];
            const nameText = String(place?.displayName?.text || "").toLowerCase();
            const addrText = String(place?.formattedAddress || "").toLowerCase();
            let score = 0;
            if (isPinQuery) {
                if (types.includes("postal_code")) score += 40;
                if (addrText.includes(cleanedArea) || nameText.includes(cleanedArea)) score += 30;
            } else {
                if (primaryToken && (nameText.includes(primaryToken) || addrText.includes(primaryToken))) score += 30;
                if (types.includes("locality") || types.includes("sublocality") || types.includes("sublocality_level_1")) {
                    score += 20;
                } else if (types.includes("administrative_area_level_3") || types.includes("neighborhood")) {
                    score += 10;
                }
            }
            return { place, score, index };
        })
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));

    const localityHit = scored[0]?.place;
    if (!localityHit) return null;
    const lat = Number(localityHit.location.latitude);
    const lng = Number(localityHit.location.longitude);
    const label = String(localityHit.formattedAddress || localityHit.displayName?.text || cleanedArea).trim();
    return {
        lat,
        lng,
        label,
        viewportRadiusMeters: computeViewportRadiusMeters(localityHit.viewport),
        verifiedByGoogle: true
    };
}

async function searchGooglePlacesPharmacies({ areaQuery = "", lat = null, lng = null, apiKey, fetchImpl = fetch }) {
    const cleanedArea = String(areaQuery || "").trim();
    const hasCoords = hasValidCoordinates(lat, lng);
    const fieldMask =
        "places.id,places.displayName,places.primaryType,places.types,places.formattedAddress,places.location,places.nationalPhoneNumber,places.internationalPhoneNumber,places.regularOpeningHours.weekdayDescriptions,places.googleMapsUri";

    let url;
    let payload;
    let resolvedCenter = null;
    if (cleanedArea) {
        resolvedCenter = await geocodeGooglePlaceLocation(cleanedArea, { apiKey, fetchImpl });
        if (!resolvedCenter) {
            try {
                const geocoded = await geocodeServerQuery(cleanedArea, fetchImpl);
                if (geocoded) {
                    resolvedCenter = {
                        lat: geocoded.lat,
                        lng: geocoded.lng,
                        label: geocoded.label,
                        viewportRadiusMeters: 15000.0,
                        verifiedByGoogle: false
                    };
                }
            } catch {
                // Continue with Google Places Text Search even if fallback geocoding fails.
            }
        }
        url = "https://places.googleapis.com/v1/places:searchText";
        payload = {
            textQuery: `pharmacy medical store in ${cleanedArea}, India`,
            includedType: "pharmacy",
            languageCode: "en",
            regionCode: "IN",
            pageSize: 20,
            ...(resolvedCenter
                ? {
                      locationBias: {
                          circle: {
                              center: { latitude: resolvedCenter.lat, longitude: resolvedCenter.lng },
                              radius: resolvedCenter.viewportRadiusMeters || 15000.0
                          }
                      }
                  }
                : {})
        };
    } else if (hasCoords) {
        resolvedCenter = { lat: Number(lat), lng: Number(lng), verifiedByGoogle: true };
        url = "https://places.googleapis.com/v1/places:searchNearby";
        payload = {
            includedTypes: ["pharmacy", "drugstore"],
            maxResultCount: 20,
            locationRestriction: {
                circle: {
                    center: { latitude: Number(lat), longitude: Number(lng) },
                    radius: 15000.0
                }
            }
        };
    } else {
        return {
            provider: "Google Places",
            placesConfigured: true,
            items: [],
            resolvedLocation: null,
            radiusNote: "",
            notFoundMessage: ""
        };
    }

    const response = await fetchWithTimeout(
        fetchImpl,
        url,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": apiKey,
                "X-Goog-FieldMask": fieldMask
            },
            body: JSON.stringify(payload)
        },
        9000,
        "Google Places API"
    );

    const { data } = await parseJsonResponseSafely(response, "Google Places API");
    if (!response.ok || data?.error) {
        const errStatus = data?.error?.status || `HTTP_${response.status}`;
        const errMessage = data?.error?.message || `Google Places API failed with status ${response.status}.`;
        throw createResponseError(`Google Places API (${errStatus}): ${errMessage}`, {
            status: response.status,
            providerStatus: errStatus
        });
    }

    const places = Array.isArray(data?.places) ? data.places : [];
    const parsedItems = places.map((place) => parseGooglePlaceItem(place, null)).filter(Boolean);
    const maxPlacesDistanceKm = cleanedArea ? 25 : MAX_LOCAL_RADIUS_KM;

    let effectiveCenter = resolvedCenter ? { ...resolvedCenter } : null;
    let items;

    if (effectiveCenter) {
        const withDistFromCenter = parsedItems.map((item) => ({
            ...item,
            distanceKm:
                Number.isFinite(item.lat) && Number.isFinite(item.lng)
                    ? calculateDistanceKm(effectiveCenter.lat, effectiveCenter.lng, item.lat, item.lng)
                    : null
        }));
        const filteredByCenter = withDistFromCenter.filter(
            (item) => item.distanceKm === null || item.distanceKm <= maxPlacesDistanceKm
        );

        // Guard against an unverified fallback geocoder eliminating genuine Google Places results.
        if (cleanedArea && !effectiveCenter.verifiedByGoogle && parsedItems.length > 0 && filteredByCenter.length === 0) {
            const clusterCenter = computeMedianClusterCenter(parsedItems);
            if (clusterCenter) {
                effectiveCenter = { lat: clusterCenter.lat, lng: clusterCenter.lng, label: cleanedArea, verifiedByGoogle: false };
                items = parsedItems
                    .map((item) => ({
                        ...item,
                        distanceKm:
                            Number.isFinite(item.lat) && Number.isFinite(item.lng)
                                ? calculateDistanceKm(clusterCenter.lat, clusterCenter.lng, item.lat, item.lng)
                                : null
                    }))
                    .filter((item) => item.distanceKm === null || item.distanceKm <= maxPlacesDistanceKm);
            } else {
                effectiveCenter = null;
                items = parsedItems;
            }
        } else {
            items = filteredByCenter;
        }
    } else {
        items = parsedItems;
    }

    items.sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return String(a.name || "").localeCompare(String(b.name || ""));
    });

    const firstWithCoords = items.find((i) => Number.isFinite(i.lat) && Number.isFinite(i.lng));
    const resolvedLocation = effectiveCenter
        ? {
              lat: effectiveCenter.lat,
              lng: effectiveCenter.lng,
              label: effectiveCenter.label || cleanedArea || "Current coordinates"
          }
        : cleanedArea && firstWithCoords
          ? { lat: firstWithCoords.lat, lng: firstWithCoords.lng, label: cleanedArea }
          : null;

    return {
        provider: "Google Places",
        placesConfigured: true,
        items,
        resolvedLocation,
        radiusNote: "",
        notFoundMessage: items.length
            ? ""
            : cleanedArea
              ? `No medical stores returned by Google Places for "${cleanedArea}".`
              : "No medical stores returned by Google Places for these coordinates."
    };
}

let lastServerNominatimMs = 0;
async function politeNominatimFetch(fetchImpl, url) {
    const now = Date.now();
    const waitMs = Math.max(0, 1050 - (now - lastServerNominatimMs));
    if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastServerNominatimMs = Date.now();
    return fetchWithTimeout(
        fetchImpl,
        url,
        {
            headers: {
                Accept: "application/json",
                "User-Agent": SERVER_USER_AGENT
            }
        },
        8000
    );
}

async function geocodeServerQuery(rawQuery, fetchImpl) {
    const cleaned = String(rawQuery || "").replace(/\s+/g, " ").trim();
    if (!cleaned || !/[a-zA-Z0-9\u0900-\u0DFF]/.test(cleaned)) return null;

    const isPurePin = /^\d{6}$/.test(cleaned);
    const embeddedPinMatch = cleaned.match(/\b(\d{6})\b/);
    let hadSuccessfulLookup = false;
    let lastError = null;

    const nominatimUrls = isPurePin
        ? [
              `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(cleaned)}&country=India&format=jsonv2&addressdetails=1&limit=5`,
              `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleaned}, India`)}&format=jsonv2&addressdetails=1&limit=5`
          ]
        : [
              `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleaned)}&countrycodes=in&format=jsonv2&addressdetails=1&limit=5`,
              ...(/\bindia\b/i.test(cleaned)
                  ? []
                  : [`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleaned}, India`)}&format=jsonv2&addressdetails=1&limit=5`])
          ];

    for (const url of nominatimUrls) {
        try {
            const response = await politeNominatimFetch(fetchImpl, url);
            const { data } = await parseJsonResponseSafely(response, "Nominatim geocoder");
            if (!response.ok) {
                const err = createResponseError(`Nominatim geocoder returned HTTP ${response.status}.`, { status: response.status });
                if (response.status === 403 || response.status === 429) throw err;
                lastError = err;
                continue;
            }
            hadSuccessfulLookup = true;
            if (Array.isArray(data) && data.length > 0) {
                const preferred = pickPreferredNominatimHit(data);
                const lat = Number(preferred?.lat);
                const lng = Number(preferred?.lon);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    return { lat, lng, label: String(preferred.display_name || cleaned) };
                }
            }
        } catch (err) {
            lastError = err;
            if (err?.status === 403 || err?.status === 429) break;
        }
    }

    if (!isPurePin) {
        const candidate = cleaned.replace(/\bindia\b/gi, "").split(",")[0].trim();
        if (candidate && !/^\d{6}$/.test(candidate)) {
            try {
                const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(candidate)}&count=5&language=en&format=json&countryCode=IN`;
                const response = await fetchWithTimeout(fetchImpl, omUrl, { headers: { Accept: "application/json" } }, 5000);
                const { data } = await parseJsonResponseSafely(response, "Open-Meteo geocoder");
                if (response.ok) {
                    hadSuccessfulLookup = true;
                    const top = Array.isArray(data?.results) ? data.results[0] : null;
                    if (top && Number.isFinite(Number(top.latitude)) && Number.isFinite(Number(top.longitude))) {
                        const labelParts = [top.name, top.admin2, top.admin1, top.country].filter((p, i, a) => p && a.indexOf(p) === i);
                        return { lat: Number(top.latitude), lng: Number(top.longitude), label: labelParts.join(", ") || cleaned };
                    }
                }
            } catch (err) {
                lastError = err;
            }
        }
    }

    if (embeddedPinMatch) {
        const pin = embeddedPinMatch[1];
        try {
            const response = await fetchWithTimeout(
                fetchImpl,
                `https://api.postalpincode.in/pincode/${encodeURIComponent(pin)}`,
                { headers: { Accept: "application/json" } },
                6000
            );
            const { data } = await parseJsonResponseSafely(response, "India Postal PIN lookup");
            if (response.ok) {
                hadSuccessfulLookup = true;
                const entry = Array.isArray(data) ? data[0] : data;
                const po = entry?.Status === "Success" && Array.isArray(entry.PostOffice) ? entry.PostOffice[0] : null;
                if (po) {
                    const fallbackPlace = [po.Name || po.Block || po.District, po.District, po.State].filter(Boolean).join(", ");
                    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(po.District || po.Name)}&count=3&language=en&format=json&countryCode=IN`;
                    const omRes = await fetchWithTimeout(fetchImpl, omUrl, { headers: { Accept: "application/json" } }, 5000);
                    const { data: omData } = await parseJsonResponseSafely(omRes, "Open-Meteo geocoder");
                    const hit = omRes.ok && Array.isArray(omData?.results) ? omData.results[0] : null;
                    if (hit && Number.isFinite(Number(hit.latitude)) && Number.isFinite(Number(hit.longitude))) {
                        return {
                            lat: Number(hit.latitude),
                            lng: Number(hit.longitude),
                            label: `${pin} — ${fallbackPlace || cleaned}`
                        };
                    }
                }
            }
        } catch (err) {
            lastError = err;
        }
    }

    if (!hadSuccessfulLookup && lastError) throw lastError;
    return null;
}

async function queryServerOverpass(lat, lng, radiusMeters, fetchImpl) {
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
                        Accept: "*/*",
                        "User-Agent": SERVER_USER_AGENT
                    },
                    body: `data=${encodeURIComponent(overpassQuery)}`
                },
                8000
            );
            const { data } = await parseJsonResponseSafely(response, "Overpass directory");
            if (!response.ok || !data || data.error || /runtime error/i.test(String(data.remark || "")) || !Array.isArray(data.elements)) {
                lastError = createResponseError(
                    data?.error || data?.remark || `Overpass directory returned HTTP ${response.status}.`,
                    { status: response.status }
                );
                continue;
            }
            const seen = new Set();
            const items = [];
            for (const el of data.elements) {
                const parsed = parseOverpassElement(el, { lat, lng });
                if (!parsed) continue;
                const key = `${parsed.name.toLowerCase()}|${parsed.lat.toFixed(3)}|${parsed.lng.toFixed(3)}`;
                if (seen.has(key)) continue;
                seen.add(key);
                items.push(parsed);
            }
            return items;
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError || createResponseError("Overpass pharmacy directory unavailable.");
}

async function queryServerNominatimPoi(lat, lng, deltaDeg, fetchImpl) {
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
            const response = await politeNominatimFetch(fetchImpl, url);
            const { data } = await parseJsonResponseSafely(response, "Nominatim POI directory");
            if (!response.ok) {
                const err = createResponseError(`Nominatim POI returned HTTP ${response.status}.`, { status: response.status });
                lastError = err;
                if (response.status === 403 || response.status === 429) break;
                continue;
            }
            hadSuccess = true;
            for (const row of Array.isArray(data) ? data : []) {
                const parsed = parseNominatimPoiItem(row, { lat, lng });
                if (!parsed) continue;
                const key = `${parsed.name.toLowerCase()}|${parsed.lat.toFixed(3)}|${parsed.lng.toFixed(3)}`;
                if (seen.has(key)) continue;
                seen.add(key);
                items.push(parsed);
            }
        } catch (err) {
            lastError = err;
            if (err?.status === 403 || err?.status === 429) break;
        }
    }

    if (!hadSuccess && lastError) throw lastError;
    return items;
}

async function searchBackendOsmPharmacies({ areaQuery = "", lat = null, lng = null, fetchImpl = fetch }) {
    const cleanedArea = String(areaQuery || "").trim();
    let resolvedLocation = hasValidCoordinates(lat, lng)
        ? { lat: Number(lat), lng: Number(lng), label: cleanedArea || "Current coordinates" }
        : null;

    if (cleanedArea) {
        resolvedLocation = await geocodeServerQuery(cleanedArea, fetchImpl);
        if (!resolvedLocation) {
            return {
                provider: "OpenStreetMap",
                placesConfigured: false,
                items: [],
                resolvedLocation: null,
                radiusNote: "",
                notFoundMessage: `No medical stores found for "${cleanedArea}". Check the spelling or try a nearby city/PIN code, or open Google Maps.`
            };
        }
    }
    if (!resolvedLocation) {
        return {
            provider: "OpenStreetMap",
            placesConfigured: false,
            items: [],
            resolvedLocation: null,
            radiusNote: "",
            notFoundMessage: ""
        };
    }

    const tiers = [
        { radiusMeters: 8000, deltaDeg: 0.08 },
        { radiusMeters: 20000, deltaDeg: 0.18 }
    ];

    let merged = [];
    let hadAnySuccess = false;
    let lastError = null;

    for (const tier of tiers) {
        const [nomOutcome, overpassOutcome] = await Promise.allSettled([
            queryServerNominatimPoi(resolvedLocation.lat, resolvedLocation.lng, tier.deltaDeg, fetchImpl),
            queryServerOverpass(resolvedLocation.lat, resolvedLocation.lng, tier.radiusMeters, fetchImpl)
        ]);
        const nomOk = nomOutcome.status === "fulfilled";
        const overpassOk = overpassOutcome.status === "fulfilled";
        if (nomOk || overpassOk) {
            hadAnySuccess = true;
            merged = mergeOsmItems(
                overpassOk ? overpassOutcome.value : [],
                nomOk ? nomOutcome.value : []
            )
                .filter((item) => item.distanceKm === null || item.distanceKm <= MAX_LOCAL_RADIUS_KM)
                .sort((a, b) => {
                    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
                    return String(a.name || "").localeCompare(String(b.name || ""));
                });
            if (merged.length > 0) break;
        } else {
            lastError = overpassOutcome.reason || nomOutcome.reason;
        }
    }

    if (!hadAnySuccess && lastError) {
        throw lastError;
    }

    return {
        provider: "OpenStreetMap",
        placesConfigured: false,
        items: merged,
        resolvedLocation,
        radiusNote: "",
        notFoundMessage: merged.length
            ? ""
            : cleanedArea
              ? `No mapped medical stores found within ${MAX_LOCAL_RADIUS_KM} km of "${cleanedArea}" in OpenStreetMap. Use Google Maps below to view local stores (or configure GOOGLE_PLACES_API_KEY on the backend for complete town-level pharmacy data).`
              : `No mapped medical stores found within ${MAX_LOCAL_RADIUS_KM} km of this location.`
    };
}

const defaultCache = new Map();

async function searchPharmaciesDirectory(
    params = {},
    {
        googlePlacesApiKey = process.env.GOOGLE_PLACES_API_KEY || "",
        fetchImpl = fetch,
        cache = defaultCache
    } = {}
) {
    const areaQuery = typeof params.areaQuery === "string" ? params.areaQuery.replace(/\s+/g, " ").trim() : "";
    const lat = params.lat !== undefined && params.lat !== null ? Number(params.lat) : null;
    const lng = params.lng !== undefined && params.lng !== null ? Number(params.lng) : null;
    const apiKey = String(googlePlacesApiKey || "").trim();

    const cacheKey = `${apiKey ? "gplaces" : "osm"}|${areaQuery.toLowerCase()}|${Number.isFinite(lat) ? lat.toFixed(3) : ""}|${Number.isFinite(lng) ? lng.toFixed(3) : ""}`;
    const cached = cache?.get?.(cacheKey);
    if (
        cached &&
        Date.now() - cached.ts < CACHE_TTL_MS &&
        Array.isArray(cached.value?.items) &&
        cached.value.items.length > 0
    ) {
        return cached.value;
    }

    const result = apiKey
        ? await searchGooglePlacesPharmacies({ areaQuery, lat, lng, apiKey, fetchImpl })
        : await searchBackendOsmPharmacies({ areaQuery, lat, lng, fetchImpl });

    if (cache && result && Array.isArray(result.items) && result.items.length > 0) {
        cache.set(cacheKey, { ts: Date.now(), value: result });
    } else if (cache && typeof cache.delete === "function") {
        cache.delete(cacheKey);
    }
    return result;
}

module.exports = {
    parseJsonResponseSafely,
    parseGooglePlaceItem,
    searchGooglePlacesPharmacies,
    searchPharmaciesDirectory
};
