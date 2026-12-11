const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const EQUIPMENT_PRICE_UNAVAILABLE = "Price information unavailable";
const SERVER_USER_AGENT = "SmartNotifyEquipmentDirectory/1.0 (student-project)";
const MAX_EQUIPMENT_RADIUS_KM = 40;

let cachedCatalogModule = null;
async function loadFarmerCatalogData() {
    if (!cachedCatalogModule) {
        cachedCatalogModule = await import(
            pathToFileURL(path.join(__dirname, "..", "src", "js", "farmerCatalogData.js")).href
        );
    }
    return cachedCatalogModule;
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

function isCoordinatesInIndia(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 6 && lat <= 38.5 && lng >= 68 && lng <= 97.6;
}

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 8500, providerName = "External equipment service") {
    if (typeof AbortController === "undefined" || options.signal) {
        return fetchImpl(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetchImpl(url, { ...options, signal: controller.signal });
    } catch (error) {
        if (error?.name === "AbortError") {
            const err = new Error(`${providerName} request timed out after ${Math.round(timeoutMs / 1000)}s.`);
            err.status = 504;
            throw err;
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function parseJsonSafely(response, providerName = "External equipment service") {
    const status = Number(response?.status || 0);
    const contentType = String(response?.headers?.get?.("content-type") || "").toLowerCase();
    const text = typeof response?.text === "function" ? await response.text() : JSON.stringify(await response.json());
    const trimmed = String(text || "").trim();
    if (
        contentType.includes("text/html") ||
        contentType.includes("application/xhtml") ||
        contentType.includes("xml") ||
        trimmed.startsWith("<")
    ) {
        const err = new Error(`${providerName} returned an HTML/XML response (HTTP ${status || "unknown"}) instead of JSON.`);
        err.status = status;
        throw err;
    }
    try {
        return { data: trimmed ? JSON.parse(trimmed) : null, status };
    } catch {
        const err = new Error(`${providerName} returned invalid non-JSON data (HTTP ${status || "unknown"}).`);
        err.status = status;
        throw err;
    }
}

async function geocodeEquipmentAreaQuery(rawArea, { apiKey = "", fetchImpl = fetch } = {}) {
    const cleaned = String(rawArea || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return null;

    if (apiKey) {
        try {
            const res = await fetchWithTimeout(
                fetchImpl,
                "https://places.googleapis.com/v1/places:searchText",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Goog-Api-Key": apiKey,
                        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location"
                    },
                    body: JSON.stringify({
                        textQuery: /\bindia\b/i.test(cleaned) ? cleaned : `${cleaned}, India`,
                        regionCode: "IN",
                        maxResultCount: 1
                    })
                },
                6500,
                "Google Places Location Geocoder"
            );
            if (res && res.ok) {
                const { data } = await parseJsonSafely(res, "Google Places Location Geocoder");
                const first = data?.places?.[0];
                const lat = Number(first?.location?.latitude);
                const lng = Number(first?.location?.longitude);
                if (isCoordinatesInIndia(lat, lng)) {
                    return {
                        lat,
                        lng,
                        label: first?.formattedAddress || first?.displayName?.text || cleaned
                    };
                }
            }
        } catch {
            // Fall through to Nominatim / Open-Meteo geocoder
        }
    }

    const isPin = /^\d{6}$/.test(cleaned);
    const nomUrl = isPin
        ? `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(cleaned)}&country=India&format=jsonv2&limit=1`
        : `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleaned}, India`)}&format=jsonv2&limit=1`;
    try {
        const res = await fetchWithTimeout(
            fetchImpl,
            nomUrl,
            { headers: { Accept: "application/json", "User-Agent": SERVER_USER_AGENT } },
            6500,
            "Nominatim Geocoder"
        );
        if (res && res.ok) {
            const { data } = await parseJsonSafely(res, "Nominatim Geocoder");
            const first = Array.isArray(data) ? data[0] : null;
            const lat = Number(first?.lat);
            const lng = Number(first?.lon);
            if (Number.isFinite(lat) && Number.isFinite(lng)) {
                return { lat, lng, label: first.display_name || cleaned };
            }
        }
    } catch {
        // Try Open-Meteo fallback
    }

    if (!isPin) {
        try {
            const res = await fetchWithTimeout(
                fetchImpl,
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleaned)}&count=1&language=en&format=json&countryCode=IN`,
                { headers: { Accept: "application/json" } },
                6500,
                "Open-Meteo Geocoder"
            );
            if (res && res.ok) {
                const { data } = await parseJsonSafely(res, "Open-Meteo Geocoder");
                const first = data?.results?.[0];
                const lat = Number(first?.latitude);
                const lng = Number(first?.longitude);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    return {
                        lat,
                        lng,
                        label: [first.name, first.admin1, first.country].filter(Boolean).join(", ")
                    };
                }
            }
        } catch {
            // Return null below
        }
    }
    return null;
}

const EXCLUDED_EQUIP_PLACE_TYPES = new Set([
    "restaurant",
    "cafe",
    "bakery",
    "bar",
    "hotel",
    "lodging",
    "hospital",
    "doctor",
    "dentist",
    "pharmacy",
    "drugstore",
    "school",
    "bank",
    "atm",
    "clothing_store"
]);

/**
 * Loads verified agricultural equipment buying/rental rates only if a real dealer/CHC feed is configured
 * (`EQUIPMENT_PRICE_FEED_PATH`). Never generates fake prices or availability.
 */
async function resolveEquipmentCatalogue({ env = process.env } = {}) {
    const { FARM_EQUIPMENT_CATALOGUE, resolveEquipmentPriceRecord } = await loadFarmerCatalogData();
    const feedPath = String(env?.EQUIPMENT_PRICE_FEED_PATH || "").trim();
    const feedById = new Map();
    let feedError = "";
    const fetchedAtIso = new Date().toISOString();

    if (feedPath) {
        const resolved = path.resolve(feedPath);
        if (fs.existsSync(resolved)) {
            try {
                const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
                const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
                for (const row of list) {
                    if (!row || typeof row !== "object") continue;
                    const id = String(row.equipmentId || row.id || "").trim().toLowerCase();
                    if (!id) continue;
                    feedById.set(id, row);
                }
            } catch (err) {
                feedError = err?.message || "Invalid verified equipment dealer feed JSON.";
            }
        }
    }

    const items = FARM_EQUIPMENT_CATALOGUE.map((equip) =>
        resolveEquipmentPriceRecord(equip, feedById.get(equip.id.toLowerCase()) || null, fetchedAtIso)
    );

    return { items, feedError, fetchedAtIso };
}

function extractEquipmentAddressComponents(place = {}) {
    const components = Array.isArray(place?.addressComponents) ? place.addressComponents : [];
    const pick = (...typeNames) => {
        const match = components.find(
            (c) => Array.isArray(c?.types) && typeNames.some((t) => c.types.includes(t))
        );
        return String(match?.longText || match?.shortText || "").trim();
    };
    const villageOrTown =
        pick("locality", "sublocality_level_1", "administrative_area_level_3", "postal_town") || "";
    const district = pick("administrative_area_level_2", "administrative_area_level_3") || "";
    const formatted = String(place?.formattedAddress || "");
    const pinFromComp = pick("postal_code");
    const pinMatch = !pinFromComp ? formatted.match(/\b(\d{6})\b/) : null;
    const pinCode = pinFromComp || (pinMatch ? pinMatch[1] : "");
    return {
        villageOrTown: villageOrTown || "See full address",
        district: district || "See full address",
        pinCode: pinCode || "Not listed"
    };
}

/**
 * Fetches genuine nearby tractor, farm machinery, irrigation & Custom Hiring Centre (CHC) dealers via Google Places API.
 * Never fabricates shops, phone numbers, coordinates, or inventory.
 */
async function searchEquipmentShopsDirectory(
    { areaQuery = "", lat = null, lng = null, equipmentQuery = "" } = {},
    { env = process.env, fetchImpl = fetch } = {}
) {
    const apiKey = String(env?.GOOGLE_PLACES_API_KEY || "").trim();
    const cleanedArea = String(areaQuery || "").replace(/\s+/g, " ").trim();
    const cleanedEquip = String(equipmentQuery || "").replace(/\s+/g, " ").trim();
    const hasCoords =
        lat !== null && lat !== undefined && lng !== null && lng !== undefined &&
        Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));

    let centerLat = hasCoords ? Number(lat) : null;
    let centerLng = hasCoords ? Number(lng) : null;
    let resolvedLabel = cleanedArea || (hasCoords ? `Current Location (${centerLat.toFixed(4)}, ${centerLng.toFixed(4)})` : "");

    if (!hasCoords && cleanedArea) {
        const geocoded = await geocodeEquipmentAreaQuery(cleanedArea, { apiKey, fetchImpl });
        if (!geocoded) {
            return {
                shops: [],
                resolvedLocation: null,
                provider: "Google Places API",
                error: `Could not locate "${cleanedArea}". Try a nearby town, district, or 6-digit Indian PIN code.`,
                mapsFallbackUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `tractor farm equipment dealer custom hiring centre near ${cleanedArea}`
                )}`,
                fetchedAtIso: new Date().toISOString()
            };
        }
        centerLat = geocoded.lat;
        centerLng = geocoded.lng;
        resolvedLabel = geocoded.label;
    }

    if (!Number.isFinite(centerLat) || !Number.isFinite(centerLng)) {
        return {
            shops: [],
            resolvedLocation: null,
            provider: "Google Places API",
            error: "Allow current location or enter a village, town, district, or PIN code to find nearby equipment shops.",
            mapsFallbackUrl: "https://www.google.com/maps/search/?api=1&query=agricultural+machinery+tractor+dealer",
            fetchedAtIso: new Date().toISOString()
        };
    }

    const mapsFallbackUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        cleanedArea
            ? `agricultural machinery tractor equipment dealer near ${cleanedArea}`
            : "agricultural machinery tractor equipment dealer"
    )}&center=${encodeURIComponent(`${centerLat},${centerLng}`)}`;

    if (!apiKey) {
        return {
            shops: [],
            resolvedLocation: { lat: centerLat, lng: centerLng, label: resolvedLabel },
            provider: "Google Places API (Not Configured)",
            error: "Google Places API key is not configured on the backend; use the Google Maps search link below.",
            mapsFallbackUrl,
            fetchedAtIso: new Date().toISOString()
        };
    }

    const baseTerm = cleanedEquip
        ? `${cleanedEquip} agricultural machinery tractor dealer`
        : "tractor dealer agricultural machinery farm equipment custom hiring centre";
    const queries = cleanedArea
        ? [`${baseTerm} near ${cleanedArea}`, `agricultural implements tractor showroom agro machinery near ${cleanedArea}`]
        : [baseTerm];

    try {
        let places = [];
        for (const textQuery of queries) {
            const response = await fetchWithTimeout(
                fetchImpl,
                "https://places.googleapis.com/v1/places:searchText",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Goog-Api-Key": apiKey,
                        "X-Goog-FieldMask":
                            "places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location,places.types,places.primaryType,places.nationalPhoneNumber,places.regularOpeningHours,places.googleMapsUri"
                    },
                    body: JSON.stringify({
                        textQuery,
                        regionCode: "IN",
                        locationBias: {
                            circle: {
                                center: { latitude: centerLat, longitude: centerLng },
                                radius: 25000
                            }
                        },
                        maxResultCount: 10
                    })
                },
                9000,
                "Google Places Equipment Shops"
            );

            const { data } = await parseJsonSafely(response, "Google Places Equipment Shops");
            if (!response.ok) {
                throw new Error(data?.error?.message || `Google Places API returned HTTP ${response.status}.`);
            }
            places = Array.isArray(data?.places) ? data.places : [];
            if (places.length > 0) break;
        }

        const seen = new Set();
        const shops = places
            .filter((place) => {
                if (!place?.id || seen.has(place.id)) return false;
                seen.add(place.id);
                const types = Array.isArray(place.types) ? place.types : [];
                const primary = String(place.primaryType || "").toLowerCase();
                if (EXCLUDED_EQUIP_PLACE_TYPES.has(primary) || types.some((t) => EXCLUDED_EQUIP_PLACE_TYPES.has(t))) {
                    return false;
                }
                const pLat = Number(place.location?.latitude);
                const pLng = Number(place.location?.longitude);
                if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) return false;
                const dist = calculateDistanceKm(centerLat, centerLng, pLat, pLng);
                return dist === null || dist <= MAX_EQUIPMENT_RADIUS_KM;
            })
            .map((place) => {
                const pLat = Number(place.location?.latitude);
                const pLng = Number(place.location?.longitude);
                const distanceKm = calculateDistanceKm(centerLat, centerLng, pLat, pLng);
                const weekdayDescriptions = Array.isArray(place.regularOpeningHours?.weekdayDescriptions)
                    ? place.regularOpeningHours.weekdayDescriptions
                    : [];
                const addrParts = extractEquipmentAddressComponents(place);
                const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${pLat},${pLng}`)}`;
                const viewOnMapUrl =
                    String(place.googleMapsUri || "").trim() ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pLat},${pLng}`)}`;

                return {
                    id: String(place.id),
                    shopName: String(place.displayName?.text || "Agricultural Equipment Dealer").trim(),
                    address: String(place.formattedAddress || "Address not listed").trim(),
                    villageOrTown: addrParts.villageOrTown,
                    district: addrParts.district,
                    pinCode: addrParts.pinCode,
                    lat: pLat,
                    lng: pLng,
                    distanceKm,
                    phone: String(place.nationalPhoneNumber || "").trim(),
                    equipmentSoldOrRented: "Contact shop to confirm availability.",
                    availabilityStatus: "Not Confirmed – Contact shop to confirm availability",
                    buyingPriceInfo: EQUIPMENT_PRICE_UNAVAILABLE,
                    rentalPriceInfo: EQUIPMENT_PRICE_UNAVAILABLE,
                    openingHours: weekdayDescriptions.length
                        ? weekdayDescriptions.join(" | ")
                        : "Opening hours not publicly listed",
                    viewOnMapUrl,
                    directionsUrl,
                    source: "Google Places API"
                };
            })
            .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

        return {
            shops,
            resolvedLocation: { lat: centerLat, lng: centerLng, label: resolvedLabel },
            provider: "Google Places API",
            error: "",
            mapsFallbackUrl,
            fetchedAtIso: new Date().toISOString()
        };
    } catch (err) {
        return {
            shops: [],
            resolvedLocation: { lat: centerLat, lng: centerLng, label: resolvedLabel },
            provider: "Google Places API",
            error: `Unable to reach Google Places equipment directory (${err?.message || "network error"}).`,
            mapsFallbackUrl,
            fetchedAtIso: new Date().toISOString()
        };
    }
}

async function searchEquipmentMarketDirectory(
    { areaQuery = "", lat = null, lng = null, equipmentQuery = "" } = {},
    { env = process.env, fetchImpl = fetch } = {}
) {
    const [catalogRes, shopsRes] = await Promise.all([
        resolveEquipmentCatalogue({ env }),
        searchEquipmentShopsDirectory({ areaQuery, lat, lng, equipmentQuery }, { env, fetchImpl })
    ]);

    return {
        equipment: catalogRes.items,
        feedError: catalogRes.feedError,
        shops: shopsRes.shops,
        resolvedLocation: shopsRes.resolvedLocation,
        shopsProvider: shopsRes.provider,
        shopsError: shopsRes.error,
        mapsFallbackUrl: shopsRes.mapsFallbackUrl,
        fetchedAtIso: new Date().toISOString()
    };
}

module.exports = {
    EQUIPMENT_PRICE_UNAVAILABLE,
    loadFarmerCatalogData,
    resolveEquipmentCatalogue,
    searchEquipmentShopsDirectory,
    searchEquipmentMarketDirectory
};
