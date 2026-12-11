const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

let cachedSeedModule = null;
async function loadSeedCatalogueData() {
    if (!cachedSeedModule) {
        cachedSeedModule = await import(pathToFileURL(path.join(__dirname, "..", "src", "js", "seedCatalogue.js")).href);
    }
    return cachedSeedModule;
}

const SERVER_USER_AGENT = "SmartNotifySeedDirectory/1.0 (student-project)";
const MAX_SEED_SHOP_RADIUS_KM = 35;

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

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 8500, providerName = "External seed service") {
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

async function parseJsonSafely(response, providerName = "External seed service") {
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

/**
 * Resolves actual verified seed prices first from configured seed supplier feeds
 * (`SEED_PRICE_FEED_PATH` or `SEED_SUPPLIER_API_URL`), and falls back cleanly to
 * published institutional seed price lists (`ESTIMATED PRICE`). Never uses grain/mandi prices
 * and never invents random values; uncovered varieties display "Price information currently unavailable."
 */
async function fetchVerifiedSeedPrices({ env = process.env, fetchImpl = fetch } = {}) {
    const { SEED_CATALOGUE, resolveSeedPriceRecord } = await loadSeedCatalogueData();
    const fetchedAtIso = new Date().toISOString();
    const feedPath = String(env?.SEED_PRICE_FEED_PATH || "").trim();
    const supplierApiUrl = String(env?.SEED_SUPPLIER_API_URL || "").trim();
    const bySeedId = new Map();
    let supplierFeedError = "";

    const ingestActualRows = (rows, defaultSource) => {
        for (const row of rows) {
            if (!row || typeof row !== "object") continue;
            const pricePerKg = Number(row.pricePerKg);
            const pricePerBag = Number(row.pricePerBag);
            if (!Number.isFinite(pricePerKg) && !Number.isFinite(pricePerBag)) continue;
            const key = String(row.seedId || row.variety || "").trim().toLowerCase();
            if (!key) continue;
            bySeedId.set(key, {
                pricePerKg: Number.isFinite(pricePerKg) ? pricePerKg : null,
                pricePerBag: Number.isFinite(pricePerBag) ? pricePerBag : null,
                bagWeightKg: Number.isFinite(Number(row.bagWeightKg)) ? Number(row.bagWeightKg) : null,
                packetSize: String(row.packetSize || "").trim(),
                priceUnit:
                    String(row.unit || (Number.isFinite(pricePerKg) ? "per kg" : Number.isFinite(pricePerBag) ? "per packet" : "")).trim() ||
                    "per kg",
                seller: String(row.seller || row.supplier || row.brand || "").trim() || "Verified Seed Supplier",
                supplier: String(row.supplier || row.brand || row.seller || "").trim() || "Verified Seed Supplier",
                marketOrShopName: String(row.marketOrShopName || row.shopName || row.market || "").trim() || "Verified Seed Store",
                priceUpdatedAt: String(row.updatedAt || fetchedAtIso),
                availabilityStatus: ["Available", "Out of Stock", "Not Confirmed"].includes(row.availabilityStatus)
                    ? row.availabilityStatus
                    : "Available",
                priceSourceLabel: String(row.source || defaultSource)
            });
        }
    };

    // 1) Optional verified local seed supplier/dealer JSON feed (SEED_PRICE_FEED_PATH)
    if (feedPath) {
        const resolved = path.resolve(feedPath);
        if (fs.existsSync(resolved)) {
            try {
                const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
                const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
                ingestActualRows(list, "Verified Seed Supplier Feed");
            } catch (err) {
                supplierFeedError = err?.message || "Invalid local verified seed price feed JSON.";
            }
        }
    }

    // 2) Optional live verified seed supplier JSON endpoint (SEED_SUPPLIER_API_URL)
    if (supplierApiUrl) {
        try {
            const apiKey = String(env?.SEED_SUPPLIER_API_KEY || "").trim();
            const res = await fetchWithTimeout(
                fetchImpl,
                supplierApiUrl,
                {
                    headers: {
                        Accept: "application/json",
                        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
                    }
                },
                7000,
                "Seed Supplier Price API"
            );
            const { data } = await parseJsonSafely(res, "Seed Supplier Price API");
            if (!res.ok) {
                throw new Error(data?.message || data?.error || `Seed Supplier Price API returned HTTP ${res.status}.`);
            }
            const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.records) ? data.records : [];
            ingestActualRows(list, "Live Verified Seed Supplier API");
        } catch (err) {
            supplierFeedError = err?.message || "Unable to fetch live seed supplier prices.";
        }
    }

    const items = SEED_CATALOGUE.map((seed) => {
        const directMatch =
            bySeedId.get(seed.id.toLowerCase()) || bySeedId.get(seed.variety.toLowerCase()) || null;
        return resolveSeedPriceRecord(seed, directMatch, fetchedAtIso);
    });

    const actualCount = items.filter((i) => i.priceType === "Actual").length;
    const estimatedCount = items.filter((i) => i.priceType === "Estimated").length;

    return {
        items,
        liveRetailPriceConnected: actualCount > 0,
        actualPriceCount: actualCount,
        estimatedPriceCount: estimatedCount,
        supplierFeedError,
        fetchedAtIso,
        sourceSummary:
            actualCount > 0 && estimatedCount > 0
                ? "Verified Supplier Feed (Actual Price) + Published Seed Price Lists (Estimated Price)"
                : actualCount > 0
                  ? "Verified Seed Supplier Feed (Actual Price)"
                  : "Published Institutional Seed Price Lists (NSC / TNAU / KSSC / Mahabeej / ICAR-IIHR / DA&FW — Estimated Price)"
    };
}

/**
 * Resolves a manual Indian village, district, city, or PIN code using Google Places or Open-Meteo/Nominatim.
 */
async function geocodeSeedAreaQuery(rawArea, { apiKey = "", fetchImpl = fetch } = {}) {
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
            // Fall through to public geocoder below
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
        // Ignore and try Open-Meteo geocoder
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

const EXCLUDED_SEED_PLACE_TYPES = new Set([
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
    "gas_station"
]);

/**
 * Fetches genuine nearby agricultural seed shops and agri dealers using Google Places API on the backend.
 * Never returns fabricated shops, invented phone numbers, or invented shop inventory.
 */
async function searchSeedShopsDirectory(
    { areaQuery = "", lat = null, lng = null } = {},
    { env = process.env, fetchImpl = fetch } = {}
) {
    const { PRICE_UNAVAILABLE_MESSAGE } = await loadSeedCatalogueData();
    const apiKey = String(env?.GOOGLE_PLACES_API_KEY || "").trim();
    const cleanedArea = String(areaQuery || "").replace(/\s+/g, " ").trim();
    const hasCoords =
        lat !== null && lat !== undefined && lng !== null && lng !== undefined &&
        Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));

    let centerLat = hasCoords ? Number(lat) : null;
    let centerLng = hasCoords ? Number(lng) : null;
    let resolvedLabel = cleanedArea || (hasCoords ? `Current Location (${centerLat.toFixed(4)}, ${centerLng.toFixed(4)})` : "");

    if (!hasCoords && cleanedArea) {
        const geocoded = await geocodeSeedAreaQuery(cleanedArea, { apiKey, fetchImpl });
        if (!geocoded) {
            return {
                shops: [],
                resolvedLocation: null,
                provider: "Google Places API",
                error: `Could not locate "${cleanedArea}". Try a nearby town, district, or 6-digit Indian PIN code.`,
                mapsFallbackUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`agricultural seed shop near ${cleanedArea}`)}`,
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
            error: "Enable browser location or enter your village, district, or PIN code to find nearby seed shops.",
            mapsFallbackUrl: "https://www.google.com/maps/search/?api=1&query=agricultural+seed+shop",
            fetchedAtIso: new Date().toISOString()
        };
    }

    const mapsFallbackUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        cleanedArea ? `agricultural seed shop near ${cleanedArea}` : "agricultural seed shop"
    )}&query_place_id=&center=${encodeURIComponent(`${centerLat},${centerLng}`)}`;

    if (!apiKey) {
        return {
            shops: [],
            resolvedLocation: { lat: centerLat, lng: centerLng, label: resolvedLabel },
            provider: "Google Places API (Not Configured)",
            error: "Google Places API key is not configured on the backend; use the Google Maps search link below to view nearby seed shops.",
            mapsFallbackUrl,
            fetchedAtIso: new Date().toISOString()
        };
    }

    const queriesToTry = cleanedArea
        ? [
              `agricultural seed shop agro kendra fertilizer dealer near ${cleanedArea}`,
              `seeds fertilizer krishi agro shop near ${cleanedArea}`
          ]
        : ["agricultural seed shop agro kendra fertilizer dealer"];

    try {
        let places = [];
        for (const textQuery of queriesToTry) {
            const response = await fetchWithTimeout(
                fetchImpl,
                "https://places.googleapis.com/v1/places:searchText",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Goog-Api-Key": apiKey,
                        "X-Goog-FieldMask":
                            "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryType,places.nationalPhoneNumber,places.regularOpeningHours,places.googleMapsUri"
                    },
                    body: JSON.stringify({
                        textQuery,
                        regionCode: "IN",
                        locationBias: {
                            circle: {
                                center: { latitude: centerLat, longitude: centerLng },
                                radius: 20000
                            }
                        },
                        maxResultCount: 10
                    })
                },
                9000,
                "Google Places Seed Shops"
            );

            const { data } = await parseJsonSafely(response, "Google Places Seed Shops");
            if (!response.ok) {
                throw new Error(data?.error?.message || `Google Places API returned HTTP ${response.status}.`);
            }

            places = Array.isArray(data?.places) ? data.places : [];
            if (places.length > 0) break;
        }
        const seenIds = new Set();
        const shops = places
            .filter((place) => {
                if (!place?.id || seenIds.has(place.id)) return false;
                seenIds.add(place.id);
                const types = Array.isArray(place.types) ? place.types : [];
                const primary = String(place.primaryType || "").toLowerCase();
                if (EXCLUDED_SEED_PLACE_TYPES.has(primary) || types.some((t) => EXCLUDED_SEED_PLACE_TYPES.has(t))) {
                    return false;
                }
                const pLat = Number(place.location?.latitude);
                const pLng = Number(place.location?.longitude);
                if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) return false;
                const dist = calculateDistanceKm(centerLat, centerLng, pLat, pLng);
                return dist === null || dist <= MAX_SEED_SHOP_RADIUS_KM;
            })
            .map((place) => {
                const pLat = Number(place.location?.latitude);
                const pLng = Number(place.location?.longitude);
                const distanceKm = calculateDistanceKm(centerLat, centerLng, pLat, pLng);
                const weekdayDescriptions = Array.isArray(place.regularOpeningHours?.weekdayDescriptions)
                    ? place.regularOpeningHours.weekdayDescriptions
                    : [];
                const openNow = typeof place.regularOpeningHours?.openNow === "boolean"
                    ? place.regularOpeningHours.openNow
                    : null;
                const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${pLat},${pLng}`)}`;
                const viewOnMapUrl =
                    String(place.googleMapsUri || "").trim() ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pLat},${pLng}`)}`;
                return {
                    id: String(place.id),
                    shopName: String(place.displayName?.text || "Agricultural Seed Dealer").trim(),
                    address: String(place.formattedAddress || "Address not listed").trim(),
                    lat: pLat,
                    lng: pLng,
                    distanceKm,
                    phone: String(place.nationalPhoneNumber || "").trim(),
                    availableSeedVarieties:
                        "Not confirmed by live dealer inventory – Contact shop to confirm available seed varieties",
                    priceInfo: PRICE_UNAVAILABLE_MESSAGE,
                    openingHours: weekdayDescriptions.length
                        ? weekdayDescriptions.join(" | ")
                        : openNow === true
                          ? "Open now (hours not specified)"
                          : openNow === false
                            ? "Closed now (hours not specified)"
                            : "Opening hours not publicly listed",
                    openNow,
                    viewOnMapUrl,
                    directionsUrl,
                    mapsUrl: viewOnMapUrl,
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
            error: `Unable to reach Google Places seed shop directory (${err?.message || "network error"}).`,
            mapsFallbackUrl,
            fetchedAtIso: new Date().toISOString()
        };
    }
}

async function searchSeedMarketDirectory(
    { areaQuery = "", lat = null, lng = null } = {},
    { env = process.env, fetchImpl = fetch } = {}
) {
    const [priceResult, shopsResult] = await Promise.all([
        fetchVerifiedSeedPrices({ env, fetchImpl }),
        searchSeedShopsDirectory({ areaQuery, lat, lng }, { env, fetchImpl })
    ]);

    return {
        catalogue: priceResult.items,
        liveRetailPriceConnected: priceResult.liveRetailPriceConnected,
        actualPriceCount: priceResult.actualPriceCount,
        estimatedPriceCount: priceResult.estimatedPriceCount,
        supplierFeedError: priceResult.supplierFeedError,
        priceSourceSummary: priceResult.sourceSummary,
        shops: shopsResult.shops,
        resolvedLocation: shopsResult.resolvedLocation,
        shopsProvider: shopsResult.provider,
        shopsError: shopsResult.error,
        mapsFallbackUrl: shopsResult.mapsFallbackUrl,
        fetchedAtIso: new Date().toISOString()
    };
}

module.exports = {
    PRICE_UNAVAILABLE_MESSAGE: "Price information currently unavailable.",
    loadSeedCatalogueData,
    fetchVerifiedSeedPrices,
    searchSeedShopsDirectory,
    searchSeedMarketDirectory
};
