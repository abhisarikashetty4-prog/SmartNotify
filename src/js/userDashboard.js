import {
    CATEGORY_META,
    UI_ICONS,
    escapeHtml,
    formatDateTime,
    exportNotificationsCsv,
    openModal,
    showToast
} from "./utils.js";
import {
    setNotificationReadState,
    markAllNotificationsAsRead,
    sortNotificationsByDate,
    enableBrowserNotifications
} from "./notifications.js";
import { updateOwnUserProfile, sendPasswordReset } from "./auth.js";
import { resolveBrowserCoordinates } from "./medicalDashboard.js";
import { geocodeLocationQuery } from "./medicalService.js";
import { callBackend } from "./api.js";
import { PRICE_UNAVAILABLE_MESSAGE, SEED_CATALOGUE, resolveSeedPriceRecord } from "./seedCatalogue.js";
import {
    EQUIPMENT_PRICE_UNAVAILABLE,
    FARM_EQUIPMENT_CATALOGUE,
    FERTILIZER_CATALOGUE,
    resolveEquipmentPriceRecord
} from "./farmerCatalogData.js";
import {
    CROP_GUIDANCE_CATALOGUE,
    CROP_GUIDANCE_SOURCE,
    filterCropGuidanceCatalogue
} from "./cropGuidanceData.js";

const PAGE_SIZE = 12;
const SEED_PAGE_SIZE = 24;

const userFilterState = {
    search: "",
    priority: "All",
    readStatus: "All",
    topic: "All",
    locationScope: "All",
    sortOrder: "newest",
    visibleCount: PAGE_SIZE
};

function hasActiveUserFilters() {
    return (
        userFilterState.search.trim() !== "" ||
        userFilterState.priority !== "All" ||
        userFilterState.readStatus !== "All" ||
        userFilterState.topic !== "All" ||
        userFilterState.locationScope !== "All" ||
        userFilterState.sortOrder !== "newest"
    );
}

export function resetUserFilters() {
    userFilterState.search = "";
    userFilterState.priority = "All";
    userFilterState.readStatus = "All";
    userFilterState.topic = "All";
    userFilterState.locationScope = "All";
    userFilterState.sortOrder = "newest";
    userFilterState.visibleCount = PAGE_SIZE;
}

const farmerWeatherState = {
    loading: false,
    autoAttempted: false,
    manualQuery: "",
    coords: null,
    locationLabel: "",
    weather: null,
    error: "",
    requestSeq: 0
};

/**
 * Resets cached Farmer live weather state (primarily for clean test isolation and sign-out).
 */
export function resetFarmerWeatherState() {
    farmerWeatherState.loading = false;
    farmerWeatherState.autoAttempted = false;
    farmerWeatherState.manualQuery = "";
    farmerWeatherState.coords = null;
    farmerWeatherState.locationLabel = "";
    farmerWeatherState.weather = null;
    farmerWeatherState.error = "";
    farmerWeatherState.requestSeq += 1;
}

/**
 * Maps standard WMO weather codes returned by Open-Meteo to readable labels and icons.
 */
export function decodeWmoWeatherCode(code) {
    const num = Number(code);
    const map = {
        0: { label: "Clear Sky", icon: "☀️" },
        1: { label: "Mainly Clear", icon: "🌤️" },
        2: { label: "Partly Cloudy", icon: "⛅" },
        3: { label: "Overcast", icon: "☁️" },
        45: { label: "Fog", icon: "🌫️" },
        48: { label: "Depositing Rime Fog", icon: "🌫️" },
        51: { label: "Light Drizzle", icon: "🌦️" },
        53: { label: "Moderate Drizzle", icon: "🌦️" },
        55: { label: "Dense Drizzle", icon: "🌧️" },
        56: { label: "Light Freezing Drizzle", icon: "🌧️" },
        57: { label: "Dense Freezing Drizzle", icon: "🌧️" },
        61: { label: "Slight Rain", icon: "🌦️" },
        63: { label: "Moderate Rain", icon: "🌧️" },
        65: { label: "Heavy Rain", icon: "🌧️" },
        66: { label: "Light Freezing Rain", icon: "🌧️" },
        67: { label: "Heavy Freezing Rain", icon: "🌧️" },
        71: { label: "Slight Snow Fall", icon: "🌨️" },
        73: { label: "Moderate Snow Fall", icon: "🌨️" },
        75: { label: "Heavy Snow Fall", icon: "❄️" },
        77: { label: "Snow Grains", icon: "❄️" },
        80: { label: "Slight Rain Showers", icon: "🌦️" },
        81: { label: "Moderate Rain Showers", icon: "🌧️" },
        82: { label: "Violent Rain Showers", icon: "⛈️" },
        85: { label: "Slight Snow Showers", icon: "🌨️" },
        86: { label: "Heavy Snow Showers", icon: "❄️" },
        95: { label: "Thunderstorm", icon: "⛈️" },
        96: { label: "Thunderstorm with Slight Hail", icon: "⛈️" },
        99: { label: "Thunderstorm with Heavy Hail", icon: "⛈️" }
    };
    return map[num] || { label: Number.isFinite(num) ? `Weather Code ${num}` : "Unknown", icon: "🌡️" };
}

/**
 * Resolves a human-readable place name from device GPS coordinates using Photon reverse geocoding,
 * falling back cleanly to formatted coordinates when reverse geocoding is unavailable.
 */
export async function reverseGeocodeCoordinates(lat, lng, { fetchImpl = fetch } = {}) {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return "";
    const fallbackLabel = `Current Location (${latNum.toFixed(4)}, ${lngNum.toFixed(4)})`;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
        const res = await fetchImpl(
            `https://photon.komoot.io/reverse?lat=${encodeURIComponent(latNum)}&lon=${encodeURIComponent(lngNum)}`,
            {
                headers: { Accept: "application/json" },
                signal: controller ? controller.signal : undefined
            }
        );
        if (!res || !res.ok) return fallbackLabel;
        const data = await res.json();
        const props = data?.features?.[0]?.properties || {};
        const place = [props.city || props.town || props.village || props.county || props.name, props.state]
            .filter(Boolean)
            .filter((v, idx, arr) => arr.indexOf(v) === idx)
            .join(", ");
        return place || fallbackLabel;
    } catch {
        return fallbackLabel;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

/**
 * Fetches live temperature, condition, humidity, wind, feels-like, min/max, and multi-day forecast
 * from Open-Meteo for the resolved coordinates.
 */
export async function fetchLiveWeatherByCoords({ lat, lng, locationLabel = "", fetchImpl = fetch } = {}) {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
        throw new Error("Valid latitude and longitude are required to fetch live weather.");
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 9000) : null;
    try {
        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latNum)}` +
            `&longitude=${encodeURIComponent(lngNum)}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
            `&timezone=auto&forecast_days=5`;

        const res = await fetchImpl(url, {
            headers: { Accept: "application/json" },
            signal: controller ? controller.signal : undefined
        });
        if (!res || !res.ok) {
            throw new Error(`Weather service returned HTTP ${res?.status || "unknown"}.`);
        }
        const data = await res.json();
        if (!data?.current || typeof data.current.temperature_2m !== "number") {
            throw new Error("Weather service returned incomplete current conditions.");
        }

        const dailyTimes = Array.isArray(data.daily?.time) ? data.daily.time : [];
        const forecastDays = dailyTimes.slice(1, 5).map((dateStr, idx) => {
            const dailyIdx = idx + 1;
            return {
                date: dateStr,
                condition: decodeWmoWeatherCode(data.daily?.weather_code?.[dailyIdx]),
                minC: data.daily?.temperature_2m_min?.[dailyIdx] ?? null,
                maxC: data.daily?.temperature_2m_max?.[dailyIdx] ?? null,
                rainChancePercent: data.daily?.precipitation_probability_max?.[dailyIdx] ?? null
            };
        });

        const todayMinC = data.daily?.temperature_2m_min?.[0] ?? null;
        const todayMaxC = data.daily?.temperature_2m_max?.[0] ?? null;

        return {
            coords: { lat: latNum, lng: lngNum },
            locationLabel:
                String(locationLabel || "").trim() || `Location (${latNum.toFixed(4)}, ${lngNum.toFixed(4)})`,
            temperatureC: data.current.temperature_2m,
            feelsLikeC: data.current.apparent_temperature ?? null,
            humidityPercent: data.current.relative_humidity_2m ?? null,
            windSpeedKmh: data.current.wind_speed_10m ?? null,
            condition: decodeWmoWeatherCode(data.current.weather_code),
            todayMinC,
            todayMaxC,
            forecastDays,
            timezone: String(data.timezone || ""),
            apiTime: String(data.current.time || ""),
            fetchedAtIso: new Date().toISOString(),
            source: "Open-Meteo Live Weather API"
        };
    } catch (err) {
        if (err?.name === "AbortError") {
            throw new Error("Live weather request timed out. Click Refresh Weather to try again.");
        }
        throw err;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

/**
 * Reuses the existing Medical browser geolocation implementation (`resolveBrowserCoordinates`)
 * to load live weather for the farmer's current device position.
 */
export async function loadFarmerWeatherByBrowserLocation({
    locateFn = resolveBrowserCoordinates,
    reverseGeocodeFn = reverseGeocodeCoordinates,
    fetchImpl = fetch,
    onUpdate = () => {}
} = {}) {
    farmerWeatherState.autoAttempted = true;
    const seq = ++farmerWeatherState.requestSeq;
    farmerWeatherState.loading = true;
    farmerWeatherState.error = "";
    onUpdate();

    try {
        const loc = await locateFn();
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
        if (!loc?.coords) {
            farmerWeatherState.loading = false;
            farmerWeatherState.error =
                loc?.reason ||
                "Unable to access your current location. Enter your city, village, or PIN code below to view live weather.";
            onUpdate();
            return farmerWeatherState;
        }

        const { lat, lng } = loc.coords;
        const label = await reverseGeocodeFn(lat, lng, { fetchImpl });
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;

        const weather = await fetchLiveWeatherByCoords({ lat, lng, locationLabel: label, fetchImpl });
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;

        farmerWeatherState.coords = weather.coords;
        farmerWeatherState.locationLabel = weather.locationLabel;
        farmerWeatherState.weather = weather;
        farmerWeatherState.error = "";
    } catch (err) {
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
        farmerWeatherState.error =
            err?.message || "Could not load live weather for your current location. Try Refresh Weather.";
    } finally {
        if (seq === farmerWeatherState.requestSeq) {
            farmerWeatherState.loading = false;
            onUpdate();
        }
    }
    return farmerWeatherState;
}

/**
 * Reuses the existing location geocoder (`geocodeLocationQuery`) to load live weather
 * for a manually entered city, village, or PIN code when device location is unavailable.
 */
export async function loadFarmerWeatherByLocationQuery(
    rawQuery,
    { geocodeFn = geocodeLocationQuery, fetchImpl = fetch, onUpdate = () => {} } = {}
) {
    const cleaned = String(rawQuery || "").trim();
    if (!cleaned) {
        farmerWeatherState.error = "Enter a city, town, village, or PIN code to fetch live weather.";
        onUpdate();
        return farmerWeatherState;
    }

    farmerWeatherState.manualQuery = cleaned;
    const seq = ++farmerWeatherState.requestSeq;
    farmerWeatherState.loading = true;
    farmerWeatherState.error = "";
    onUpdate();

    try {
        const geo = await geocodeFn(cleaned, { fetchImpl });
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
        if (!geo || !Number.isFinite(Number(geo.lat)) || !Number.isFinite(Number(geo.lng))) {
            farmerWeatherState.loading = false;
            farmerWeatherState.error = `Could not find coordinates for "${cleaned}". Check the city or PIN code and try again.`;
            onUpdate();
            return farmerWeatherState;
        }

        const weather = await fetchLiveWeatherByCoords({
            lat: geo.lat,
            lng: geo.lng,
            locationLabel: geo.label || cleaned,
            fetchImpl
        });
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;

        farmerWeatherState.coords = weather.coords;
        farmerWeatherState.locationLabel = weather.locationLabel;
        farmerWeatherState.weather = weather;
        farmerWeatherState.error = "";
    } catch (err) {
        if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
        farmerWeatherState.error =
            err?.message || "Unable to fetch live weather right now. Please try Refresh Weather.";
    } finally {
        if (seq === farmerWeatherState.requestSeq) {
            farmerWeatherState.loading = false;
            onUpdate();
        }
    }
    return farmerWeatherState;
}

/**
 * Refreshes weather using the currently resolved coordinates or falls back to browser geolocation.
 */
export async function refreshFarmerWeather({
    locateFn = resolveBrowserCoordinates,
    reverseGeocodeFn = reverseGeocodeCoordinates,
    fetchImpl = fetch,
    onUpdate = () => {}
} = {}) {
    if (farmerWeatherState.coords && Number.isFinite(farmerWeatherState.coords.lat) && Number.isFinite(farmerWeatherState.coords.lng)) {
        const seq = ++farmerWeatherState.requestSeq;
        farmerWeatherState.loading = true;
        farmerWeatherState.error = "";
        onUpdate();
        try {
            const weather = await fetchLiveWeatherByCoords({
                lat: farmerWeatherState.coords.lat,
                lng: farmerWeatherState.coords.lng,
                locationLabel: farmerWeatherState.locationLabel,
                fetchImpl
            });
            if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
            farmerWeatherState.weather = weather;
            farmerWeatherState.error = "";
        } catch (err) {
            if (seq !== farmerWeatherState.requestSeq) return farmerWeatherState;
            farmerWeatherState.error = err?.message || "Unable to refresh live weather right now.";
        } finally {
            if (seq === farmerWeatherState.requestSeq) {
                farmerWeatherState.loading = false;
                onUpdate();
            }
        }
        return farmerWeatherState;
    }

    return loadFarmerWeatherByBrowserLocation({ locateFn, reverseGeocodeFn, fetchImpl, onUpdate });
}

function formatWeatherUpdatedAt(isoStr) {
    if (!isoStr) return "Just now";
    try {
        const d = new Date(isoStr);
        if (Number.isNaN(d.getTime())) return isoStr;
        return d.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    } catch {
        return isoStr;
    }
}

function formatForecastDayLabel(dateStr) {
    if (!dateStr) return "";
    try {
        const d = new Date(`${dateStr}T00:00:00`);
        if (Number.isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
    } catch {
        return dateStr;
    }
}

function renderFarmerWeatherUpdatesSection(weatherAdvisoryItems = [], renderNotificationCard) {
    const w = farmerWeatherState.weather;
    const formatTemp = (v) => (typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(1)}°C` : "—");
    const weatherBodyHtml = farmerWeatherState.loading && !w
        ? `<p style="color:#64748b;font-size:13.5px;margin:8px 0;">Detecting location and loading live weather updates...</p>`
        : w
          ? `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;padding:14px;border:1px solid #dcfce7;border-radius:10px;background:#f8fafc;margin-bottom:14px;">
                <div>
                    <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#15803d;letter-spacing:0.4px;">📍 ${escapeHtml(w.locationLabel)}</div>
                    <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-top:4px;">
                        <strong style="font-size:30px;color:#0f172a;line-height:1.1;">${escapeHtml(formatTemp(w.temperatureC))}</strong>
                        <span style="font-size:15px;font-weight:600;color:#1e293b;">${escapeHtml(w.condition.icon)} ${escapeHtml(w.condition.label)}</span>
                    </div>
                    <small style="color:#64748b;display:block;margin-top:4px;">
                        Last updated: ${escapeHtml(formatWeatherUpdatedAt(w.fetchedAtIso))} · Source: ${escapeHtml(w.source)}
                    </small>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;flex:1 1 320px;">
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
                        <small style="color:#64748b;display:block;">Feels Like</small>
                        <strong style="color:#0f172a;font-size:15px;">${escapeHtml(formatTemp(w.feelsLikeC))}</strong>
                    </div>
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
                        <small style="color:#64748b;display:block;">Humidity</small>
                        <strong style="color:#0f172a;font-size:15px;">${w.humidityPercent !== null ? `${escapeHtml(String(w.humidityPercent))}%` : "—"}</strong>
                    </div>
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
                        <small style="color:#64748b;display:block;">Wind Speed</small>
                        <strong style="color:#0f172a;font-size:15px;">${w.windSpeedKmh !== null ? `${escapeHtml(String(w.windSpeedKmh))} km/h` : "—"}</strong>
                    </div>
                    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
                        <small style="color:#64748b;display:block;">Min / Max Today</small>
                        <strong style="color:#0f172a;font-size:15px;">${escapeHtml(formatTemp(w.todayMinC))} / ${escapeHtml(formatTemp(w.todayMaxC))}</strong>
                    </div>
                </div>
            </div>
            ${
                Array.isArray(w.forecastDays) && w.forecastDays.length
                    ? `
                    <div>
                        <strong style="display:block;font-size:13px;color:#14532d;margin-bottom:8px;">Upcoming Days Forecast</strong>
                        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;">
                            ${w.forecastDays
                                .map(
                                    (day) => `
                                <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#ffffff;">
                                    <strong style="display:block;font-size:12.5px;color:#0f172a;">${escapeHtml(formatForecastDayLabel(day.date))}</strong>
                                    <span style="display:block;font-size:12.5px;color:#334155;margin:4px 0;">${escapeHtml(day.condition.icon)} ${escapeHtml(day.condition.label)}</span>
                                    <small style="display:block;color:#475569;">Min ${escapeHtml(formatTemp(day.minC))} · Max ${escapeHtml(formatTemp(day.maxC))}</small>
                                    ${day.rainChancePercent !== null ? `<small style="display:block;color:#64748b;">Rain chance: ${escapeHtml(String(day.rainChancePercent))}%</small>` : ""}
                                </div>
                            `
                                )
                                .join("")}
                        </div>
                    </div>
                `
                    : ""
            }
        `
          : `<p style="color:#64748b;font-size:13.5px;margin:6px 0;">Allow browser location access or enter your city or PIN code above to check live local weather.</p>`;

    return `
        <section class="card" id="farmerWeatherUpdatesSection" style="margin-bottom:18px;">
            <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                <div>
                    <h3 style="margin-bottom:2px;">🌤️ Weather Updates</h3>
                    <small style="color:#64748b;">Live local weather report and forecast for your farm location</small>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-outline" id="farmerWeatherUseGpsBtn" ${farmerWeatherState.loading ? "disabled" : ""}>
                        📍 Use Current Location
                    </button>
                    <button type="button" class="btn btn-sm btn-primary" id="farmerWeatherRefreshBtn" ${farmerWeatherState.loading ? "disabled" : ""}>
                        ${farmerWeatherState.loading ? "Refreshing..." : "🔄 Refresh Weather"}
                    </button>
                </div>
            </div>

            <form id="farmerWeatherSearchForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                <input
                    type="text"
                    id="farmerWeatherLocationInput"
                    value="${escapeHtml(farmerWeatherState.manualQuery)}"
                    placeholder="Or enter city, town, village, or PIN code (e.g. Mysuru or 570001)..."
                    maxlength="120"
                    style="flex:1 1 260px;"
                >
                <button type="submit" class="btn btn-sm btn-outline" id="farmerWeatherSearchBtn" ${farmerWeatherState.loading ? "disabled" : ""}>
                    Check Weather
                </button>
            </form>

            ${farmerWeatherState.error ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerWeatherState.error)}</div>` : ""}

            ${weatherBodyHtml}

            ${
                weatherAdvisoryItems.length
                    ? `<div style="margin-top:16px;padding-top:14px;border-top:1px solid #e2e8f0;">
                        <strong style="display:block;font-size:13px;color:#172554;margin-bottom:10px;">Published Weather Advisories (${weatherAdvisoryItems.length})</strong>
                        <div class="notifications-grid">${weatherAdvisoryItems.map(renderNotificationCard).join("")}</div>
                    </div>`
                    : ""
            }
        </section>
    `;
}

function buildInitialSeedCatalogue() {
    return (SEED_CATALOGUE || []).map((seed) => resolveSeedPriceRecord(seed, null, ""));
}

const farmerSeedState = {
    loading: false,
    autoAttempted: false,
    search: "",
    submittedQuery: "",
    hasSearched: false,
    cropType: "All",
    variety: "All",
    priceRange: "All",
    shopId: "All",
    sortBy: "default",
    areaQuery: "",
    coords: null,
    locationLabel: "",
    locationError: "",
    catalogue: buildInitialSeedCatalogue(),
    shops: [],
    shopsError: "",
    mapsFallbackUrl: "https://www.google.com/maps/search/?api=1&query=agricultural+seed+shop",
    priceSourceSummary:
        "Published Institutional Seed Price Lists (NSC / TNAU / KSSC / Mahabeej / ICAR-IIHR / DA&FW — Estimated Price)",
    supplierFeedError: "",
    fetchedAtIso: "",
    backendError: "",
    visibleCount: SEED_PAGE_SIZE,
    requestSeq: 0
};

/**
 * Resets cached Seed Information UI state (for clean test isolation and session resets).
 */
export function resetFarmerSeedState() {
    farmerSeedState.loading = false;
    farmerSeedState.autoAttempted = false;
    farmerSeedState.search = "";
    farmerSeedState.submittedQuery = "";
    farmerSeedState.hasSearched = false;
    farmerSeedState.cropType = "All";
    farmerSeedState.variety = "All";
    farmerSeedState.priceRange = "All";
    farmerSeedState.shopId = "All";
    farmerSeedState.sortBy = "default";
    farmerSeedState.areaQuery = "";
    farmerSeedState.coords = null;
    farmerSeedState.locationLabel = "";
    farmerSeedState.locationError = "";
    farmerSeedState.catalogue = buildInitialSeedCatalogue();
    farmerSeedState.shops = [];
    farmerSeedState.shopsError = "";
    farmerSeedState.mapsFallbackUrl = "https://www.google.com/maps/search/?api=1&query=agricultural+seed+shop";
    farmerSeedState.priceSourceSummary =
        "Published Institutional Seed Price Lists (NSC / TNAU / KSSC / Mahabeej / ICAR-IIHR / DA&FW — Estimated Price)";
    farmerSeedState.supplierFeedError = "";
    farmerSeedState.fetchedAtIso = "";
    farmerSeedState.backendError = "";
    farmerSeedState.visibleCount = SEED_PAGE_SIZE;
    farmerSeedState.requestSeq += 1;
}

function matchesSearchWords(haystack, query, { exactWordsOnly = false } = {}) {
    const normalizedHay = String(haystack || "").toLowerCase();
    const tokens = String(query || "")
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    if (!tokens.length) return true;
    return tokens.every((tok) => {
        const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = exactWordsOnly
            ? `(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`
            : `(?:^|[^a-z0-9])${escaped}`;
        return new RegExp(pattern).test(normalizedHay);
    });
}

function selectBySearchPrecision(items, query, getIdentityHay) {
    const trimmed = String(query || "").trim();
    if (!trimmed) return items || [];
    const exactMatches = (items || []).filter((item) =>
        matchesSearchWords(getIdentityHay(item), trimmed, { exactWordsOnly: true })
    );
    if (exactMatches.length > 0) return exactMatches;
    return (items || []).filter((item) =>
        matchesSearchWords(getIdentityHay(item), trimmed, { exactWordsOnly: false })
    );
}

/**
 * Filters and sorts seed catalogue items by seed name, crop name/category, and variety.
 * Prefers exact whole-word matches before prefix fallback so unrelated crop names never leak.
 */
export function filterAndSortSeedCatalogue(items = [], filters = farmerSeedState) {
    const searchLower = String(filters.search || "").trim().toLowerCase();
    const cropFilter = String(filters.cropType || "All");
    const varietyFilter = String(filters.variety || "All");
    const priceRange = String(filters.priceRange || "All");
    const sortBy = String(filters.sortBy || "default");

    const getSortablePricePerKg = (item) => {
        if (typeof item.pricePerKg === "number" && Number.isFinite(item.pricePerKg)) return item.pricePerKg;
        if (typeof item.effectiveFilterPricePerKg === "number" && Number.isFinite(item.effectiveFilterPricePerKg)) {
            return item.effectiveFilterPricePerKg;
        }
        return null;
    };

    const searchMatched = searchLower
        ? selectBySearchPrecision(
              items || [],
              searchLower,
              (item) => `${item.seedName} ${item.variety} ${item.cropType} ${item.cropCategory || ""} ${item.agmarknetCommodity || ""}`
          )
        : items || [];

    const filtered = searchMatched.filter((item) => {
        if (cropFilter !== "All" && item.cropType !== cropFilter) return false;
        if (varietyFilter !== "All" && item.variety !== varietyFilter) return false;

        const numPrice = getSortablePricePerKg(item);
        const hasNumPrice = numPrice !== null;
        if ((priceRange === "actual-only" || priceRange === "verified-only") && item.priceType !== "Actual") return false;
        if (priceRange === "estimated-only" && item.priceType !== "Estimated") return false;
        if (priceRange === "under-100" && (!hasNumPrice || numPrice >= 100)) return false;
        if (priceRange === "100-500" && (!hasNumPrice || numPrice < 100 || numPrice > 500)) return false;
        if (priceRange === "above-500" && (!hasNumPrice || numPrice <= 500)) return false;
        return true;
    });

    if (sortBy === "price-asc" || sortBy === "price-desc") {
        return [...filtered].sort((a, b) => {
            const aVal = getSortablePricePerKg(a);
            const bVal = getSortablePricePerKg(b);
            if (aVal !== null && bVal !== null) return sortBy === "price-asc" ? aVal - bVal : bVal - aVal;
            if (aVal !== null) return -1;
            if (bVal !== null) return 1;
            return String(a.seedName || "").localeCompare(String(b.seedName || ""));
        });
    }

    if (sortBy === "name-asc") {
        return [...filtered].sort((a, b) =>
            `${a.seedName} ${a.variety}`.localeCompare(`${b.seedName} ${b.variety}`)
        );
    }

    return filtered;
}

function applySeedMarketPayload(data = {}) {
    if (Array.isArray(data.catalogue) && data.catalogue.length > 0) {
        farmerSeedState.catalogue = data.catalogue;
    }
    farmerSeedState.shops = Array.isArray(data.shops) ? data.shops : [];
    farmerSeedState.shopsError = String(data.shopsError || "").trim();
    farmerSeedState.priceSourceSummary =
        String(data.priceSourceSummary || "").trim() || farmerSeedState.priceSourceSummary;
    farmerSeedState.supplierFeedError = String(data.supplierFeedError || data.agmarknetError || "").trim();
    farmerSeedState.fetchedAtIso = String(data.fetchedAtIso || new Date().toISOString());
    if (data.mapsFallbackUrl) {
        farmerSeedState.mapsFallbackUrl = data.mapsFallbackUrl;
    }
    if (data.resolvedLocation && Number.isFinite(Number(data.resolvedLocation.lat))) {
        farmerSeedState.coords = {
            lat: Number(data.resolvedLocation.lat),
            lng: Number(data.resolvedLocation.lng)
        };
        if (data.resolvedLocation.label) {
            farmerSeedState.locationLabel = data.resolvedLocation.label;
        }
    }
}

/**
 * Fetches seed market info and nearby agricultural seed shops from the authenticated backend using GPS coordinates.
 * Reuses `resolveBrowserCoordinates` without altering Medical location code.
 */
export async function loadFarmerSeedsByBrowserLocation({
    locateFn = resolveBrowserCoordinates,
    backendSearch = (payload) => callBackend("searchSeedMarket", payload),
    onUpdate = () => {}
} = {}) {
    farmerSeedState.autoAttempted = true;
    const seq = ++farmerSeedState.requestSeq;
    farmerSeedState.loading = true;
    farmerSeedState.locationError = "";
    farmerSeedState.backendError = "";
    onUpdate();

    try {
        const loc = await locateFn();
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        if (!loc?.coords) {
            farmerSeedState.locationError =
                loc?.reason ||
                "Current device location is unavailable. Enter your village, district, or PIN code below.";
            // Still fetch verified price feed status (without coords) so last updated & price status reflect backend cleanly
            try {
                const rpc = await backendSearch({ areaQuery: "" });
                if (seq === farmerSeedState.requestSeq) {
                    applySeedMarketPayload(rpc?.data || rpc || {});
                }
            } catch {
                // Keep static agronomic catalogue when backend is offline
            }
            return farmerSeedState;
        }

        const { lat, lng } = loc.coords;
        farmerSeedState.coords = { lat, lng };
        farmerSeedState.locationLabel = `Current Location (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`;
        const rpc = await backendSearch({ lat, lng });
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        applySeedMarketPayload(rpc?.data || rpc || {});
        if (farmerSeedState.shopId !== "All" && !farmerSeedState.shops.some((s) => s.id === farmerSeedState.shopId)) {
            farmerSeedState.shopId = "All";
        }
    } catch (err) {
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        farmerSeedState.backendError =
            err?.message || "Unable to reach the live seed shops & market backend. Showing verified agronomic reference only.";
    } finally {
        if (seq === farmerSeedState.requestSeq) {
            farmerSeedState.loading = false;
            onUpdate();
        }
    }
    return farmerSeedState;
}

/**
 * Searches nearby agricultural seed shops & prices using a manual village, district, or PIN code.
 * Reuses `geocodeLocationQuery` only as a safe coordinate fallback if backend cannot resolve the area.
 */
export async function loadFarmerSeedsByLocationQuery(
    rawArea,
    {
        geocodeFn = geocodeLocationQuery,
        backendSearch = (payload) => callBackend("searchSeedMarket", payload),
        onUpdate = () => {}
    } = {}
) {
    const cleaned = String(rawArea || "").trim();
    if (!cleaned) {
        farmerSeedState.locationError = "Enter a village, district, or PIN code to search nearby seed shops.";
        onUpdate();
        return farmerSeedState;
    }

    farmerSeedState.areaQuery = cleaned;
    const seq = ++farmerSeedState.requestSeq;
    farmerSeedState.loading = true;
    farmerSeedState.locationError = "";
    farmerSeedState.backendError = "";
    onUpdate();

    try {
        let rpc = await backendSearch({ areaQuery: cleaned });
        let data = rpc?.data || rpc || {};
        if (!data?.resolvedLocation && (!Array.isArray(data?.shops) || data.shops.length === 0)) {
            const clientGeo = await geocodeFn(cleaned).catch(() => null);
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            if (clientGeo && Number.isFinite(Number(clientGeo.lat)) && Number.isFinite(Number(clientGeo.lng))) {
                rpc = await backendSearch({ areaQuery: cleaned, lat: clientGeo.lat, lng: clientGeo.lng });
                data = rpc?.data || rpc || {};
                farmerSeedState.locationLabel = clientGeo.label || cleaned;
            }
        }
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        applySeedMarketPayload(data);
        if (farmerSeedState.shopId !== "All" && !farmerSeedState.shops.some((s) => s.id === farmerSeedState.shopId)) {
            farmerSeedState.shopId = "All";
        }
    } catch (err) {
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        farmerSeedState.backendError =
            err?.message || "Unable to reach the live seed shops & market backend right now.";
    } finally {
        if (seq === farmerSeedState.requestSeq) {
            farmerSeedState.loading = false;
            onUpdate();
        }
    }
    return farmerSeedState;
}

/**
 * Refreshes live price feed status and nearby seed shop results for the currently active farmer location.
 */
export async function refreshFarmerSeedMarket({
    locateFn = resolveBrowserCoordinates,
    backendSearch = (payload) => callBackend("searchSeedMarket", payload),
    onUpdate = () => {}
} = {}) {
    if (farmerSeedState.coords && Number.isFinite(farmerSeedState.coords.lat)) {
        const seq = ++farmerSeedState.requestSeq;
        farmerSeedState.loading = true;
        farmerSeedState.backendError = "";
        onUpdate();
        try {
            const rpc = await backendSearch({
                areaQuery: farmerSeedState.areaQuery || "",
                lat: farmerSeedState.coords.lat,
                lng: farmerSeedState.coords.lng
            });
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            applySeedMarketPayload(rpc?.data || rpc || {});
        } catch (err) {
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            farmerSeedState.backendError = err?.message || "Unable to refresh seed market prices & shops right now.";
        } finally {
            if (seq === farmerSeedState.requestSeq) {
                farmerSeedState.loading = false;
                onUpdate();
            }
        }
        return farmerSeedState;
    }
    if (farmerSeedState.areaQuery) {
        return loadFarmerSeedsByLocationQuery(farmerSeedState.areaQuery, { backendSearch, onUpdate });
    }
    return loadFarmerSeedsByBrowserLocation({ locateFn, backendSearch, onUpdate });
}

/**
 * Executes an explicit Seed Information search when the farmer clicks Search or presses Enter.
 * Clearing the query hides previous results and resets search state.
 */
export async function executeFarmerSeedSearch(
    rawQuery,
    {
        backendSearch = (payload) => callBackend("searchSeedMarket", payload),
        onUpdate = () => {}
    } = {}
) {
    const cleaned = String(rawQuery ?? "").trim();
    farmerSeedState.search = cleaned;
    if (!cleaned) {
        farmerSeedState.submittedQuery = "";
        farmerSeedState.hasSearched = false;
        farmerSeedState.loading = false;
        farmerSeedState.backendError = "";
        farmerSeedState.requestSeq += 1;
        onUpdate();
        return farmerSeedState;
    }

    const seq = ++farmerSeedState.requestSeq;
    farmerSeedState.submittedQuery = cleaned;
    farmerSeedState.hasSearched = true;
    farmerSeedState.loading = true;
    farmerSeedState.backendError = "";
    farmerSeedState.visibleCount = SEED_PAGE_SIZE;
    onUpdate();

    try {
        if (farmerSeedState.coords && Number.isFinite(farmerSeedState.coords.lat)) {
            const rpc = await backendSearch({
                areaQuery: farmerSeedState.areaQuery || "",
                lat: farmerSeedState.coords.lat,
                lng: farmerSeedState.coords.lng
            });
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            applySeedMarketPayload(rpc?.data || rpc || {});
        } else if (farmerSeedState.areaQuery) {
            const rpc = await backendSearch({ areaQuery: farmerSeedState.areaQuery });
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            applySeedMarketPayload(rpc?.data || rpc || {});
        } else {
            const rpc = await backendSearch({ areaQuery: "" }).catch(() => null);
            if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
            if (rpc) applySeedMarketPayload(rpc?.data || rpc || {});
        }
    } catch (err) {
        if (seq !== farmerSeedState.requestSeq) return farmerSeedState;
        farmerSeedState.backendError =
            err?.message || "Unable to fetch seed details right now.";
    } finally {
        if (seq === farmerSeedState.requestSeq) {
            farmerSeedState.loading = false;
            onUpdate();
        }
    }
    return farmerSeedState;
}

export function renderFarmerSeedsInformationSection(seedAdvisories = [], renderNotificationCard) {
    const cropTypes = [...new Set((farmerSeedState.catalogue || []).map((s) => s.cropType).filter(Boolean))];
    const matchingVarieties = (farmerSeedState.catalogue || [])
        .filter((s) => farmerSeedState.cropType === "All" || s.cropType === farmerSeedState.cropType)
        .map((s) => s.variety)
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);
    const filteredSeeds = farmerSeedState.hasSearched
        ? filterAndSortSeedCatalogue(farmerSeedState.catalogue, {
              ...farmerSeedState,
              search: farmerSeedState.submittedQuery
          })
        : [];
    const visibleSeeds = filteredSeeds;
    const remainingSeedsCount = 0;
    const selectedShop =
        farmerSeedState.shopId !== "All"
            ? farmerSeedState.shops.find((s) => s.id === farmerSeedState.shopId) || null
            : null;
    const shopsToDisplay = selectedShop ? [selectedShop] : farmerSeedState.shops;

    const availBadgeClass = (status) => {
        if (status === "Available") return "pill-active";
        if (status === "Out of Stock") return "pill-high";
        return "pill-topic";
    };

    const seedSearchFormHtml = `
        <form id="seedSearchForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:${farmerSeedState.hasSearched ? "14px" : "4px"};">
            <input
                type="text"
                id="seedSearchInput"
                value="${escapeHtml(farmerSeedState.search)}"
                placeholder="Enter seed name, crop, or variety..."
                maxlength="120"
                style="flex:1 1 260px;"
            >
            <button type="submit" class="btn btn-sm btn-primary" id="seedSearchBtn" ${farmerSeedState.loading ? "disabled" : ""}>
                ${farmerSeedState.loading ? "Searching..." : "Search"}
            </button>
            ${
                farmerSeedState.hasSearched || farmerSeedState.search
                    ? `<button type="button" class="btn btn-sm btn-outline" id="seedClearSearchBtn" ${farmerSeedState.loading ? "disabled" : ""}>Clear</button>`
                    : ""
            }
        </form>
    `;

    if (!farmerSeedState.hasSearched) {
        return `
            <div id="farmerSeedsInformationSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🌱 Seed Information &amp; Market Rates</h3>
                            <small style="color:#64748b;">Search any seed crop or variety to view agronomic details, market prices &amp; nearby seed shops</small>
                        </div>
                    </div>
                    ${seedSearchFormHtml}
                </section>
            </div>
        `;
    }

    if (farmerSeedState.loading) {
        return `
            <div id="farmerSeedsInformationSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🌱 Seed Information &amp; Market Rates</h3>
                            <small style="color:#64748b;">Searching for <strong>${escapeHtml(farmerSeedState.submittedQuery)}</strong>...</small>
                        </div>
                    </div>
                    ${seedSearchFormHtml}
                    <div id="seedSearchLoadingIndicator" role="status" style="padding:18px;text-align:center;color:#475569;font-size:14px;">
                        ⏳ Searching seed varieties, prices, and shops...
                    </div>
                </section>
            </div>
        `;
    }

    return `
        <div id="farmerSeedsInformationSection" style="display:flex;flex-direction:column;gap:18px;">
            <section class="card">
                <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="margin-bottom:2px;">🌱 Seed Information &amp; Market Rates</h3>
                        <small style="color:#64748b;">
                            Source: <strong>${escapeHtml(farmerSeedState.priceSourceSummary)}</strong> ·
                            Last updated: <strong>${escapeHtml(farmerSeedState.fetchedAtIso ? formatWeatherUpdatedAt(farmerSeedState.fetchedAtIso) : "Catalogue loaded")}</strong>
                        </small>
                    </div>
                    <button type="button" class="btn btn-sm btn-primary" id="seedRefreshAllBtn" ${farmerSeedState.loading ? "disabled" : ""}>
                        ${farmerSeedState.loading ? "Refreshing..." : "🔄 Refresh Prices &amp; Shops"}
                    </button>
                </div>

                ${seedSearchFormHtml}
                ${farmerSeedState.backendError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerSeedState.backendError)}</div>` : ""}
                ${farmerSeedState.supplierFeedError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerSeedState.supplierFeedError)}</div>` : ""}

                <div class="filter-bar cols-5" id="farmerSeedFilters">
                    <div class="filter-field">
                        <label for="seedCropTypeFilter">Crop Type</label>
                        <select id="seedCropTypeFilter">
                            <option value="All">All Crop Types</option>
                            ${cropTypes
                                .map(
                                    (ct) =>
                                        `<option value="${escapeHtml(ct)}" ${farmerSeedState.cropType === ct ? "selected" : ""}>${escapeHtml(ct)}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="seedVarietyFilter">Seed Variety</label>
                        <select id="seedVarietyFilter">
                            <option value="All">All Varieties</option>
                            ${matchingVarieties
                                .map(
                                    (v) =>
                                        `<option value="${escapeHtml(v)}" ${farmerSeedState.variety === v ? "selected" : ""}>${escapeHtml(v)}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="seedPriceRangeFilter">Price Range / Type</label>
                        <select id="seedPriceRangeFilter">
                            <option value="All" ${farmerSeedState.priceRange === "All" ? "selected" : ""}>All Prices (Actual &amp; Estimated)</option>
                            <option value="actual-only" ${farmerSeedState.priceRange === "actual-only" ? "selected" : ""}>Actual Price Only</option>
                            <option value="estimated-only" ${farmerSeedState.priceRange === "estimated-only" ? "selected" : ""}>Estimated Price Only</option>
                            <option value="under-100" ${farmerSeedState.priceRange === "under-100" ? "selected" : ""}>Under ₹100 / kg</option>
                            <option value="100-500" ${farmerSeedState.priceRange === "100-500" ? "selected" : ""}>₹100 – ₹500 / kg</option>
                            <option value="above-500" ${farmerSeedState.priceRange === "above-500" ? "selected" : ""}>Above ₹500 / kg</option>
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="seedShopFilter">Nearby Shop</label>
                        <select id="seedShopFilter">
                            <option value="All">All Nearby Shops (${farmerSeedState.shops.length})</option>
                            ${farmerSeedState.shops
                                .map(
                                    (shop) =>
                                        `<option value="${escapeHtml(shop.id)}" ${farmerSeedState.shopId === shop.id ? "selected" : ""}>${escapeHtml(shop.shopName)}${shop.distanceKm !== null ? ` (${shop.distanceKm} km)` : ""}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="seedSortBySelect">Sort By Price</label>
                        <select id="seedSortBySelect">
                            <option value="default" ${farmerSeedState.sortBy === "default" ? "selected" : ""}>Crop Category</option>
                            <option value="price-asc" ${farmerSeedState.sortBy === "price-asc" ? "selected" : ""}>Price: Low to High</option>
                            <option value="price-desc" ${farmerSeedState.sortBy === "price-desc" ? "selected" : ""}>Price: High to Low</option>
                            <option value="name-asc" ${farmerSeedState.sortBy === "name-asc" ? "selected" : ""}>Seed Name (A–Z)</option>
                        </select>
                    </div>
                </div>

                ${
                    selectedShop
                        ? `<div style="padding:10px 14px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:8px;margin-bottom:14px;font-size:13px;color:#14532d;">
                            Selected shop: <strong>${escapeHtml(selectedShop.shopName)}</strong> (${selectedShop.distanceKm !== null ? `${selectedShop.distanceKm} km away` : "Nearby"}) — Live retail shop stock &amp; packet rates are not published online; ${selectedShop.phone ? `call <strong>${escapeHtml(selectedShop.phone)}</strong>` : "contact the dealer"} to confirm availability.
                        </div>`
                        : ""
                }

                <p style="font-size:13px;color:#64748b;margin-bottom:14px;">
                    Showing <strong>${visibleSeeds.length}</strong>${remainingSeedsCount > 0 ? ` of <strong>${filteredSeeds.length}</strong>` : ""} matching seed record(s) for "<strong>${escapeHtml(farmerSeedState.submittedQuery)}</strong>".
                </p>

                ${
                    filteredSeeds.length === 0
                        ? `<div class="empty-state">
                            <div class="empty-state-icon">🌾</div>
                            <h4>No results found. Try another search.</h4>
                            <p>Try searching another seed name, crop, or clearing your filters.</p>
                        </div>`
                        : `<div class="notifications-grid" id="farmerSeedCatalogueGrid">
                            ${visibleSeeds
                                .map(
                                    (seed) => `
                                <article class="notif-card unread" style="border-left-color:#16a34a;">
                                    <div>
                                        <div class="notif-meta-top">
                                            <div class="notif-badges">
                                                <span class="pill pill-cat">${escapeHtml(seed.cropType)}</span>
                                                <span class="pill pill-topic">${escapeHtml(seed.variety)}</span>
                                            </div>
                                            <span class="pill ${availBadgeClass(seed.availabilityStatus)}">${escapeHtml(seed.availabilityStatus)}</span>
                                        </div>

                                        <h4 class="notif-title">${escapeHtml(seed.seedName)}</h4>

                                        <div style="font-size:13px;color:#334155;display:flex;flex-direction:column;gap:5px;margin-bottom:12px;">
                                            <div><strong>Seed Name:</strong> ${escapeHtml(seed.seedName)}</div>
                                            <div><strong>Variety Name:</strong> ${escapeHtml(seed.variety)}</div>
                                            <div><strong>Crop Category:</strong> ${escapeHtml(seed.cropCategory || seed.cropType)} (${escapeHtml(seed.cropType)})</div>
                                            <div><strong>Description &amp; Characteristics:</strong> ${escapeHtml(seed.characteristics)}</div>
                                            <div><strong>Suitable Soil:</strong> ${escapeHtml(seed.suitableSoil || seed.soilAndClimate)}</div>
                                            <div><strong>Suitable Climate:</strong> ${escapeHtml(seed.suitableClimate || seed.soilAndClimate)}</div>
                                            <div><strong>Sowing Season:</strong> ${escapeHtml(seed.season)}</div>
                                            <div><strong>Water Requirements:</strong> ${escapeHtml(seed.waterRequirement || "Moderate irrigation tailored to crop growth stages")}</div>
                                            <div><strong>Crop Duration:</strong> ${escapeHtml(seed.growingDuration)}</div>
                                            <div><strong>Recommended Seed Quantity per Acre:</strong> ${escapeHtml(seed.seedRatePerAcre || "Verify with local KVK / State Agricultural University")}</div>
                                            <div><strong>Growing Conditions:</strong> ${escapeHtml(seed.growingConditions)}</div>
                                            <div><strong>Information Source:</strong> ${escapeHtml(seed.agronomicSource || "ICAR & State Agricultural Universities")}</div>
                                        </div>

                                        <div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:12.5px;color:#334155;display:flex;flex-direction:column;gap:4px;">
                                            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px;">
                                                <strong style="color:#14532d;">Seed Price Details</strong>
                                                <span class="pill ${seed.priceType === "Actual" ? "pill-sent" : seed.priceType === "Estimated" ? "pill-medium" : "pill-topic"}">
                                                    ${escapeHtml(seed.priceType === "Unavailable" ? "Price unavailable" : seed.priceTypeBadge || (seed.priceType === "Actual" ? "ACTUAL PRICE" : "ESTIMATED PRICE"))}
                                                </span>
                                            </div>
                                            <div><strong>Price Type:</strong> ${escapeHtml(seed.priceType === "Actual" ? "Actual (Verified Supplier)" : seed.priceType === "Estimated" ? "Estimated (Published Seed Price List)" : "Unavailable")}</div>
                                            <div><strong>${seed.priceType === "Actual" ? "Actual Price" : seed.priceType === "Estimated" ? "Estimated Seed Price" : "Estimated Seed Price"}:</strong> ${escapeHtml(seed.priceType === "Unavailable" ? "Price unavailable" : seed.displayPrice || seed.pricePerKgDisplay || "Price unavailable")}</div>
                                            <div><strong>Unit:</strong> ${escapeHtml(seed.priceUnit || "Not verified")}</div>
                                            <div><strong>Packet Size:</strong> ${escapeHtml(seed.packetSize || seed.pricePerBagDisplay || "Not specified")}</div>
                                            <div><strong>Supplier / Reference Source:</strong> ${escapeHtml(seed.supplier || seed.seller)}</div>
                                            <div><strong>Last Updated / Publication Date:</strong> ${escapeHtml(seed.priceUpdatedAt ? formatWeatherUpdatedAt(seed.priceUpdatedAt) : seed.priceDateDisplay || "Unavailable")}</div>
                                            <div><strong>Source Details:</strong> ${escapeHtml(seed.priceSourceLabel)}</div>
                                        </div>
                                    </div>
                                </article>
                            `
                                )
                                .join("")}
                        </div>
                        ${
                            remainingSeedsCount > 0
                                ? `<div style="display:flex;justify-content:center;margin-top:16px;gap:10px;flex-wrap:wrap;">
                                    <button type="button" class="btn btn-outline" id="seedShowMoreBtn">
                                        Show More Seeds (${remainingSeedsCount} more)
                                    </button>
                                </div>`
                                : ""
                        }`
                }
            </section>

            <section class="card" id="farmerNearbySeedShopsCard">
                <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="margin-bottom:2px;">🏪 Nearby Agricultural Seed Shops</h3>
                        <small style="color:#64748b;">
                            ${farmerSeedState.locationLabel ? `Location: <strong>${escapeHtml(farmerSeedState.locationLabel)}</strong> · ` : ""}
                            Source: <strong>Google Places Live Directory</strong>
                        </small>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline" id="seedUseGpsBtn" ${farmerSeedState.loading ? "disabled" : ""}>
                        📍 Use Current Location
                    </button>
                </div>

                <form id="farmerSeedLocationForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                    <input
                        type="text"
                        id="farmerSeedLocationInput"
                        value="${escapeHtml(farmerSeedState.areaQuery)}"
                        placeholder="Enter village, district, or PIN code if GPS is unavailable (e.g. Gokak, 591307)..."
                        maxlength="120"
                        style="flex:1 1 260px;"
                    >
                    <button type="submit" class="btn btn-sm btn-outline" id="seedFindShopsBtn" ${farmerSeedState.loading ? "disabled" : ""}>
                        Find Seed Shops
                    </button>
                </form>

                ${farmerSeedState.locationError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerSeedState.locationError)}</div>` : ""}
                ${farmerSeedState.shopsError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerSeedState.shopsError)}</div>` : ""}

                ${
                    farmerSeedState.loading && shopsToDisplay.length === 0
                        ? `<p style="color:#64748b;font-size:13.5px;">Searching genuine nearby seed dealers...</p>`
                        : shopsToDisplay.length === 0
                          ? `<div style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
                                <p style="color:#475569;font-size:13.5px;margin-bottom:8px;">
                                    No live seed shops loaded for this location yet. Allow location access, enter your village/district/PIN code above, or open Google Maps search directly.
                                </p>
                                <a class="link-btn" href="${escapeHtml(farmerSeedState.mapsFallbackUrl)}" target="_blank" rel="noopener noreferrer">
                                    View Seed Shops on Google Maps ↗
                                </a>
                            </div>`
                          : `<div class="notifications-grid" id="farmerNearbySeedShopsGrid">
                                ${shopsToDisplay
                                    .map(
                                        (shop) => `
                                    <article class="notif-card" style="border-left-color:#15803d;">
                                        <div>
                                            <div class="notif-meta-top">
                                                <span class="pill pill-cat">${shop.distanceKm !== null ? `📍 ${escapeHtml(String(shop.distanceKm))} km away` : "Nearby"}</span>
                                                <span class="pill ${shop.openNow === true ? "pill-active" : shop.openNow === false ? "pill-high" : "pill-topic"}">
                                                    ${shop.openNow === true ? "Open Now" : shop.openNow === false ? "Closed Now" : "Hours N/A"}
                                                </span>
                                            </div>
                                            <h4 class="notif-title">${escapeHtml(shop.shopName)}</h4>
                                            <div style="font-size:13px;color:#334155;display:flex;flex-direction:column;gap:5px;margin-bottom:12px;">
                                                <div><strong>Address:</strong> ${escapeHtml(shop.address)}</div>
                                                <div><strong>Coordinates:</strong> ${Number.isFinite(Number(shop.lat)) && Number.isFinite(Number(shop.lng)) ? `${Number(shop.lat).toFixed(5)}, ${Number(shop.lng).toFixed(5)}` : "Not available"}</div>
                                                <div><strong>Contact:</strong> ${shop.phone ? `<a href="tel:${escapeHtml(shop.phone)}">${escapeHtml(shop.phone)}</a>` : "Not publicly listed"}</div>
                                                <div><strong>Available Varieties:</strong> ${escapeHtml(shop.availableSeedVarieties)}</div>
                                                <div><strong>Price Info:</strong> ${escapeHtml(shop.priceInfo)}</div>
                                                <div><strong>Opening Hours:</strong> ${escapeHtml(shop.openingHours)}</div>
                                            </div>
                                        </div>
                                        <div class="notif-card-footer">
                                            <span class="notif-meta-item">Source: ${escapeHtml(shop.source || "Google Places API")}</span>
                                            <div class="notif-actions">
                                                <a class="btn btn-sm btn-outline" href="${escapeHtml(shop.viewOnMapUrl || shop.mapsUrl)}" target="_blank" rel="noopener noreferrer">
                                                    View on Map ↗
                                                </a>
                                                <a class="btn btn-sm btn-primary" href="${escapeHtml(shop.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${shop.lat},${shop.lng}`)}`)}" target="_blank" rel="noopener noreferrer">
                                                    Get Directions ↗
                                                </a>
                                            </div>
                                        </div>
                                    </article>
                                `
                                    )
                                    .join("")}
                            </div>`
                }
            </section>

            ${
                seedAdvisories.length
                    ? `<section class="card">
                        <div class="card-header">
                            <h3>📣 Seed Advisories (${seedAdvisories.length})</h3>
                        </div>
                        <div class="notifications-grid">${seedAdvisories.map(renderNotificationCard).join("")}</div>
                    </section>`
                    : ""
            }
        </div>
    `;
}

function buildInitialEquipmentCatalogue() {
    return (FARM_EQUIPMENT_CATALOGUE || []).map((equip) => resolveEquipmentPriceRecord(equip));
}

const farmerEquipmentState = {
    loading: false,
    autoAttempted: false,
    search: "",
    submittedQuery: "",
    hasSearched: false,
    modeFilter: "all",
    shopId: "All",
    areaQuery: "",
    coords: null,
    locationLabel: "",
    locationError: "",
    equipment: buildInitialEquipmentCatalogue(),
    shops: [],
    shopsError: "",
    mapsFallbackUrl: "https://www.google.com/maps/search/?api=1&query=agricultural+machinery+tractor+dealer",
    fetchedAtIso: "",
    backendError: "",
    requestSeq: 0
};

/**
 * Resets cached Farmer Equipment Availability state.
 */
export function resetFarmerEquipmentState() {
    farmerEquipmentState.loading = false;
    farmerEquipmentState.autoAttempted = false;
    farmerEquipmentState.search = "";
    farmerEquipmentState.submittedQuery = "";
    farmerEquipmentState.hasSearched = false;
    farmerEquipmentState.modeFilter = "all";
    farmerEquipmentState.shopId = "All";
    farmerEquipmentState.areaQuery = "";
    farmerEquipmentState.coords = null;
    farmerEquipmentState.locationLabel = "";
    farmerEquipmentState.locationError = "";
    farmerEquipmentState.equipment = buildInitialEquipmentCatalogue();
    farmerEquipmentState.shops = [];
    farmerEquipmentState.shopsError = "";
    farmerEquipmentState.mapsFallbackUrl = "https://www.google.com/maps/search/?api=1&query=agricultural+machinery+tractor+dealer";
    farmerEquipmentState.fetchedAtIso = "";
    farmerEquipmentState.backendError = "";
    farmerEquipmentState.requestSeq += 1;
}

/**
 * Filters agricultural machinery by equipment name/category and buying or renting option.
 */
export function filterEquipmentCatalogue(items = [], filters = farmerEquipmentState) {
    const qLower = String(filters.search || "").trim().toLowerCase();
    const modeFilter = String(filters.modeFilter || "all").toLowerCase();
    return (items || []).filter((item) => {
        const hay = `${item.equipmentName} ${item.category} ${item.description} ${item.specifications || ""} ${item.condition || ""}`.toLowerCase();
        if (qLower && !hay.includes(qLower)) return false;
        if (modeFilter === "buy" && !item.supportsBuying) return false;
        if (modeFilter === "rent" && !item.supportsRenting) return false;
        if (modeFilter === "priced" && item.buyingPriceNum === null && item.rentalPriceNum === null) return false;
        return true;
    });
}

function applyEquipmentMarketPayload(data = {}) {
    if (Array.isArray(data.equipment) && data.equipment.length > 0) {
        farmerEquipmentState.equipment = data.equipment;
    }
    farmerEquipmentState.shops = Array.isArray(data.shops) ? data.shops : [];
    farmerEquipmentState.shopsError = String(data.shopsError || "").trim();
    farmerEquipmentState.fetchedAtIso = String(data.fetchedAtIso || new Date().toISOString());
    if (data.mapsFallbackUrl) {
        farmerEquipmentState.mapsFallbackUrl = data.mapsFallbackUrl;
    }
    if (data.resolvedLocation && Number.isFinite(Number(data.resolvedLocation.lat))) {
        farmerEquipmentState.coords = {
            lat: Number(data.resolvedLocation.lat),
            lng: Number(data.resolvedLocation.lng)
        };
        if (data.resolvedLocation.label) {
            farmerEquipmentState.locationLabel = data.resolvedLocation.label;
        }
    }
}

/**
 * Loads agricultural equipment & nearby dealer/CHC shops using existing browser geolocation.
 */
export async function loadFarmerEquipmentByBrowserLocation({
    locateFn = resolveBrowserCoordinates,
    backendSearch = (payload) => callBackend("searchEquipmentMarket", payload),
    onUpdate = () => {}
} = {}) {
    farmerEquipmentState.autoAttempted = true;
    const seq = ++farmerEquipmentState.requestSeq;
    farmerEquipmentState.loading = true;
    farmerEquipmentState.locationError = "";
    farmerEquipmentState.backendError = "";
    onUpdate();

    try {
        const loc = await locateFn();
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        if (!loc?.coords) {
            farmerEquipmentState.locationError =
                loc?.reason ||
                "Current device location is unavailable. Enter your village, town, district, or PIN code below.";
            return farmerEquipmentState;
        }
        const { lat, lng } = loc.coords;
        farmerEquipmentState.coords = { lat, lng };
        farmerEquipmentState.locationLabel = `Current Location (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`;
        const rpc = await backendSearch({ lat, lng, equipmentQuery: farmerEquipmentState.search });
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        applyEquipmentMarketPayload(rpc?.data || rpc || {});
    } catch (err) {
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        farmerEquipmentState.backendError =
            err?.message || "Unable to reach the agricultural equipment backend right now.";
    } finally {
        if (seq === farmerEquipmentState.requestSeq) {
            farmerEquipmentState.loading = false;
            onUpdate();
        }
    }
    return farmerEquipmentState;
}

/**
 * Searches nearby agricultural equipment dealers/CHCs by village, town, district, or PIN code.
 */
export async function loadFarmerEquipmentByLocationQuery(
    rawArea,
    {
        geocodeFn = geocodeLocationQuery,
        backendSearch = (payload) => callBackend("searchEquipmentMarket", payload),
        onUpdate = () => {}
    } = {}
) {
    const cleaned = String(rawArea || "").trim();
    if (!cleaned) {
        farmerEquipmentState.locationError = "Enter a village, town, district, or PIN code to find equipment shops.";
        onUpdate();
        return farmerEquipmentState;
    }

    farmerEquipmentState.areaQuery = cleaned;
    const seq = ++farmerEquipmentState.requestSeq;
    farmerEquipmentState.loading = true;
    farmerEquipmentState.locationError = "";
    farmerEquipmentState.backendError = "";
    onUpdate();

    try {
        let rpc = await backendSearch({ areaQuery: cleaned, equipmentQuery: farmerEquipmentState.search });
        let data = rpc?.data || rpc || {};
        if (!data?.resolvedLocation && (!Array.isArray(data?.shops) || data.shops.length === 0)) {
            const clientGeo = await geocodeFn(cleaned).catch(() => null);
            if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
            if (clientGeo && Number.isFinite(Number(clientGeo.lat)) && Number.isFinite(Number(clientGeo.lng))) {
                rpc = await backendSearch({
                    areaQuery: cleaned,
                    lat: clientGeo.lat,
                    lng: clientGeo.lng,
                    equipmentQuery: farmerEquipmentState.search
                });
                data = rpc?.data || rpc || {};
                farmerEquipmentState.locationLabel = clientGeo.label || cleaned;
            }
        }
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        applyEquipmentMarketPayload(data);
        if (farmerEquipmentState.shopId !== "All" && !farmerEquipmentState.shops.some((s) => s.id === farmerEquipmentState.shopId)) {
            farmerEquipmentState.shopId = "All";
        }
    } catch (err) {
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        farmerEquipmentState.backendError =
            err?.message || "Unable to reach the agricultural equipment backend right now.";
    } finally {
        if (seq === farmerEquipmentState.requestSeq) {
            farmerEquipmentState.loading = false;
            onUpdate();
        }
    }
    return farmerEquipmentState;
}

const farmerFertilizerState = {
    search: "",
    submittedQuery: "",
    hasSearched: false,
    loading: false,
    type: "All",
    requestSeq: 0
};

/**
 * Resets cached Fertilizer Information filters.
 */
export function resetFarmerFertilizerState() {
    farmerFertilizerState.search = "";
    farmerFertilizerState.submittedQuery = "";
    farmerFertilizerState.hasSearched = false;
    farmerFertilizerState.loading = false;
    farmerFertilizerState.type = "All";
    farmerFertilizerState.requestSeq += 1;
}

/**
 * Executes an explicit Fertilizer Information search when the farmer clicks Search or presses Enter.
 * Clearing the query hides previous results immediately.
 */
export async function executeFarmerFertilizerSearch(
    rawQuery,
    {
        onUpdate = () => {},
        asyncTick = () => Promise.resolve()
    } = {}
) {
    const cleaned = String(rawQuery ?? "").trim();
    farmerFertilizerState.search = cleaned;
    if (!cleaned) {
        farmerFertilizerState.submittedQuery = "";
        farmerFertilizerState.hasSearched = false;
        farmerFertilizerState.loading = false;
        farmerFertilizerState.requestSeq += 1;
        onUpdate();
        return farmerFertilizerState;
    }

    const seq = ++farmerFertilizerState.requestSeq;
    farmerFertilizerState.submittedQuery = cleaned;
    farmerFertilizerState.hasSearched = true;
    farmerFertilizerState.loading = true;
    onUpdate();

    try {
        await asyncTick();
    } finally {
        if (seq === farmerFertilizerState.requestSeq) {
            farmerFertilizerState.loading = false;
            onUpdate();
        }
    }
    return farmerFertilizerState;
}

/**
 * Executes an explicit Equipment Availability search (matching equipment, prices, and available shop details).
 * Clearing the query hides previous results immediately.
 */
export async function executeFarmerEquipmentSearch(
    rawQuery,
    {
        backendSearch = (payload) => callBackend("searchEquipmentMarket", payload),
        onUpdate = () => {}
    } = {}
) {
    const cleaned = String(rawQuery ?? "").trim();
    farmerEquipmentState.search = cleaned;
    if (!cleaned) {
        farmerEquipmentState.submittedQuery = "";
        farmerEquipmentState.hasSearched = false;
        farmerEquipmentState.loading = false;
        farmerEquipmentState.backendError = "";
        farmerEquipmentState.requestSeq += 1;
        onUpdate();
        return farmerEquipmentState;
    }

    const seq = ++farmerEquipmentState.requestSeq;
    farmerEquipmentState.submittedQuery = cleaned;
    farmerEquipmentState.hasSearched = true;
    farmerEquipmentState.loading = true;
    farmerEquipmentState.backendError = "";
    onUpdate();

    try {
        if (farmerEquipmentState.coords && Number.isFinite(farmerEquipmentState.coords.lat)) {
            const rpc = await backendSearch({
                lat: farmerEquipmentState.coords.lat,
                lng: farmerEquipmentState.coords.lng,
                areaQuery: farmerEquipmentState.areaQuery || "",
                equipmentQuery: cleaned
            });
            if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
            applyEquipmentMarketPayload(rpc?.data || rpc || {});
        } else if (farmerEquipmentState.areaQuery) {
            const rpc = await backendSearch({
                areaQuery: farmerEquipmentState.areaQuery,
                equipmentQuery: cleaned
            });
            if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
            applyEquipmentMarketPayload(rpc?.data || rpc || {});
        } else {
            const rpc = await backendSearch({ equipmentQuery: cleaned }).catch(() => null);
            if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
            if (rpc) applyEquipmentMarketPayload(rpc?.data || rpc || {});
        }
    } catch (err) {
        if (seq !== farmerEquipmentState.requestSeq) return farmerEquipmentState;
        farmerEquipmentState.backendError =
            err?.message || "Unable to fetch equipment details right now.";
    } finally {
        if (seq === farmerEquipmentState.requestSeq) {
            farmerEquipmentState.loading = false;
            onUpdate();
        }
    }
    return farmerEquipmentState;
}

/**
 * Filters fertilizers strictly by fertilizer name, fertilizer type, and nutrient composition
 * so unrelated descriptions or incompatibility notes never leak across queries.
 */
export function filterFertilizerCatalogue(items = FERTILIZER_CATALOGUE, filters = farmerFertilizerState) {
    const qLower = String(filters.search || "").trim().toLowerCase();
    const typeFilter = String(filters.type || "All");
    const typeFiltered = (items || []).filter((item) => typeFilter === "All" || item.type === typeFilter);
    if (!qLower) return typeFiltered;
    return selectBySearchPrecision(
        typeFiltered,
        qLower,
        (item) => `${item.fertilizerName} ${item.type} ${item.mainNutrients}`
    );
}

export function renderFarmerEquipmentSection() {
    const filteredEquip = farmerEquipmentState.hasSearched
        ? filterEquipmentCatalogue(farmerEquipmentState.equipment, {
              ...farmerEquipmentState,
              search: farmerEquipmentState.submittedQuery
          })
        : [];
    const selectedShop =
        farmerEquipmentState.shopId !== "All"
            ? farmerEquipmentState.shops.find((s) => s.id === farmerEquipmentState.shopId) || null
            : null;
    const shopsToDisplay = selectedShop ? [selectedShop] : farmerEquipmentState.shops;

    const equipSearchFormHtml = `
        <form id="equipmentSearchForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:${farmerEquipmentState.hasSearched ? "14px" : "4px"};">
            <input
                type="text"
                id="equipmentSearchInput"
                value="${escapeHtml(farmerEquipmentState.search)}"
                placeholder="Enter equipment name or category..."
                maxlength="120"
                style="flex:1 1 260px;"
            >
            <button type="submit" class="btn btn-sm btn-primary" id="equipmentSearchBtn" ${farmerEquipmentState.loading ? "disabled" : ""}>
                ${farmerEquipmentState.loading ? "Searching..." : "Search"}
            </button>
        </form>
    `;

    if (!farmerEquipmentState.hasSearched) {
        return `
            <div id="farmerEquipmentSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🚜 Agricultural Equipment Availability</h3>
                            <small style="color:#64748b;">Search tractors, harvesters, ploughs, seed drills, pumps, sprayers &amp; Custom Hiring Centres (CHC)</small>
                        </div>
                    </div>
                    ${equipSearchFormHtml}
                </section>
            </div>
        `;
    }

    if (farmerEquipmentState.loading) {
        return `
            <div id="farmerEquipmentSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🚜 Agricultural Equipment Availability</h3>
                            <small style="color:#64748b;">Searching for <strong>${escapeHtml(farmerEquipmentState.submittedQuery)}</strong>...</small>
                        </div>
                    </div>
                    ${equipSearchFormHtml}
                    <div id="equipmentSearchLoadingIndicator" role="status" style="padding:18px;text-align:center;color:#475569;font-size:14px;">
                        ⏳ Searching matching equipment, estimated prices, and available shops...
                    </div>
                </section>
            </div>
        `;
    }

    return `
        <div id="farmerEquipmentSection" style="display:flex;flex-direction:column;gap:18px;">
            <section class="card">
                <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="margin-bottom:2px;">🚜 Agricultural Equipment Availability</h3>
                        <small style="color:#64748b;">
                            Search tractors, harvesters, ploughs, seed drills, pumps, sprayers &amp; Custom Hiring Centres (CHC)
                            ${farmerEquipmentState.fetchedAtIso ? ` · Last updated: <strong>${escapeHtml(formatWeatherUpdatedAt(farmerEquipmentState.fetchedAtIso))}</strong>` : ""}
                        </small>
                    </div>
                    <button type="button" class="btn btn-sm btn-primary" id="equipRefreshBtn" ${farmerEquipmentState.loading ? "disabled" : ""}>
                        ${farmerEquipmentState.loading ? "Refreshing..." : "🔄 Refresh Dealers"}
                    </button>
                </div>

                ${equipSearchFormHtml}
                ${farmerEquipmentState.backendError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerEquipmentState.backendError)}</div>` : ""}

                <div class="filter-bar cols-3" id="farmerEquipmentFilters">
                    <div class="filter-field">
                        <label for="equipmentModeFilter">Buy / Rent Filter</label>
                        <select id="equipmentModeFilter">
                            <option value="all" ${farmerEquipmentState.modeFilter === "all" ? "selected" : ""}>All (Buy &amp; Rent)</option>
                            <option value="buy" ${farmerEquipmentState.modeFilter === "buy" ? "selected" : ""}>Available for Buying</option>
                            <option value="rent" ${farmerEquipmentState.modeFilter === "rent" ? "selected" : ""}>Available for Renting</option>
                            <option value="priced" ${farmerEquipmentState.modeFilter === "priced" ? "selected" : ""}>With Estimated / Live Price</option>
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="equipmentShopFilter">Nearby Shop</label>
                        <select id="equipmentShopFilter">
                            <option value="All">All Nearby Shops (${farmerEquipmentState.shops.length})</option>
                            ${farmerEquipmentState.shops
                                .map(
                                    (s) =>
                                        `<option value="${escapeHtml(s.id)}" ${farmerEquipmentState.shopId === s.id ? "selected" : ""}>${escapeHtml(s.shopName)}${s.distanceKm !== null ? ` (${s.distanceKm} km)` : ""}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label>Results</label>
                        <div style="font-size:13px;color:#475569;padding:8px 0;"><strong>${filteredEquip.length}</strong> machine(s) for "<strong>${escapeHtml(farmerEquipmentState.submittedQuery)}</strong>"</div>
                    </div>
                </div>

                <div class="notifications-grid" id="farmerEquipmentCatalogueGrid">
                    ${
                        filteredEquip.length === 0
                            ? `<div class="empty-state">
                                <div class="empty-state-icon">🚜</div>
                                <h4>No results found. Try another search.</h4>
                                <p>Try another equipment name or adjust the Buy / Rent filter.</p>
                            </div>`
                            : filteredEquip
                                  .map(
                                      (eq) => `
                                <article class="notif-card unread" style="border-left-color:#15803d;">
                                    <div>
                                        ${
                                            eq.imageUrl
                                                ? `<img src="${escapeHtml(eq.imageUrl)}" alt="${escapeHtml(eq.equipmentName)}" style="width:100%;height:150px;object-fit:cover;border-radius:8px;margin-bottom:10px;">`
                                                : `<div style="padding:10px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #dcfce7;margin-bottom:10px;font-size:12.5px;color:#14532d;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><span>🚜 ${escapeHtml(eq.category)}</span><span class="pill ${eq.priceType === "Actual" ? "pill-sent" : eq.priceType === "Estimated" ? "pill-medium" : "pill-topic"}">${escapeHtml(eq.priceTypeBadge || "ESTIMATED PRICE")}</span></div>`
                                        }
                                        <div class="notif-meta-top">
                                            <span class="pill pill-cat">${escapeHtml(eq.category)}</span>
                                            <span class="pill pill-topic">${escapeHtml(eq.availabilityStatus)}</span>
                                        </div>
                                        <h4 class="notif-title">${escapeHtml(eq.equipmentName)}</h4>
                                        <p class="notif-message">${escapeHtml(eq.description)}</p>
                                        <div style="font-size:12.5px;color:#334155;display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">
                                            <div><strong>Condition / Usage:</strong> ${escapeHtml(eq.condition || "New retail / CHC rental")}</div>
                                            <div><strong>Specifications:</strong> ${escapeHtml(eq.specifications || "Standard agricultural model")}</div>
                                        </div>
                                        <div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:12.5px;color:#334155;display:flex;flex-direction:column;gap:4px;">
                                            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px;">
                                                <strong style="color:#14532d;">Machinery Price Benchmarks</strong>
                                                <span class="pill ${eq.priceType === "Actual" ? "pill-sent" : eq.priceType === "Estimated" ? "pill-medium" : "pill-topic"}">
                                                    ${escapeHtml(eq.priceTypeBadge || "ESTIMATED PRICE")}
                                                </span>
                                            </div>
                                            <div><strong>Buying Price (${eq.priceType === "Actual" ? "Actual" : "Estimated"}):</strong> ${eq.supportsBuying ? escapeHtml(eq.buyingPrice || EQUIPMENT_PRICE_UNAVAILABLE) : "Not applicable"}</div>
                                            <div><strong>Rental Price (${eq.priceType === "Actual" ? "Actual" : "Estimated"}):</strong> ${eq.supportsRenting ? escapeHtml(eq.rentalPrice || EQUIPMENT_PRICE_UNAVAILABLE) : "Purchase only (rental not listed)"}</div>
                                            <div><strong>Reference Source / Dealer:</strong> ${escapeHtml(eq.priceSource || eq.dealerName)}</div>
                                            <div><strong>Last Updated / Publication Date:</strong> ${escapeHtml(eq.priceUpdatedAt ? formatWeatherUpdatedAt(eq.priceUpdatedAt) : eq.priceDateDisplay || "2025–2026 Season")}</div>
                                        </div>
                                    </div>
                                </article>
                            `
                                  )
                                  .join("")
                    }
                </div>
            </section>

            <section class="card" id="farmerNearbyEquipmentShopsCard">
                <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="margin-bottom:2px;">🏪 Nearby Agricultural Equipment Shops &amp; CHCs</h3>
                        <small style="color:#64748b;">
                            ${farmerEquipmentState.locationLabel ? `Location: <strong>${escapeHtml(farmerEquipmentState.locationLabel)}</strong> · ` : ""}
                            Source: <strong>Google Places Live Directory</strong>
                        </small>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline" id="equipUseGpsBtn" ${farmerEquipmentState.loading ? "disabled" : ""}>
                        📍 Use Current Location
                    </button>
                </div>

                <form id="farmerEquipmentLocationForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                    <input
                        type="text"
                        id="farmerEquipmentLocationInput"
                        value="${escapeHtml(farmerEquipmentState.areaQuery)}"
                        placeholder="Enter village, town, district, or PIN code (e.g. Belagavi, Gokak, 591307)..."
                        maxlength="120"
                        style="flex:1 1 260px;"
                    >
                    <button type="submit" class="btn btn-sm btn-outline" id="equipFindShopsBtn" ${farmerEquipmentState.loading ? "disabled" : ""}>
                        Find Equipment Shops
                    </button>
                </form>

                ${farmerEquipmentState.backendError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerEquipmentState.backendError)}</div>` : ""}
                ${farmerEquipmentState.locationError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerEquipmentState.locationError)}</div>` : ""}
                ${farmerEquipmentState.shopsError ? `<div class="form-error-banner" role="alert" style="margin-bottom:12px;">${escapeHtml(farmerEquipmentState.shopsError)}</div>` : ""}

                ${
                    farmerEquipmentState.loading && shopsToDisplay.length === 0
                        ? `<p style="color:#64748b;font-size:13.5px;">Searching nearby agricultural machinery dealers and CHCs...</p>`
                        : shopsToDisplay.length === 0
                          ? `<div style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
                                <p style="color:#475569;font-size:13.5px;margin-bottom:8px;">
                                    No live equipment shops loaded for this location yet. Allow location access, enter your village/town/district/PIN code above, or open Google Maps search.
                                </p>
                                <a class="link-btn" href="${escapeHtml(farmerEquipmentState.mapsFallbackUrl)}" target="_blank" rel="noopener noreferrer">
                                    View Equipment Shops on Google Maps ↗
                                </a>
                            </div>`
                          : `<div class="notifications-grid" id="farmerNearbyEquipmentShopsGrid">
                                ${shopsToDisplay
                                    .map(
                                        (shop) => `
                                    <article class="notif-card" style="border-left-color:#15803d;">
                                        <div>
                                            <div class="notif-meta-top">
                                                <span class="pill pill-cat">${shop.distanceKm !== null ? `📍 ${escapeHtml(String(shop.distanceKm))} km away` : "Nearby"}</span>
                                                <span class="pill pill-topic">${escapeHtml(shop.availabilityStatus)}</span>
                                            </div>
                                            <h4 class="notif-title">${escapeHtml(shop.shopName)}</h4>
                                            <div style="font-size:13px;color:#334155;display:flex;flex-direction:column;gap:5px;margin-bottom:12px;">
                                                <div><strong>Full Address:</strong> ${escapeHtml(shop.address)}</div>
                                                <div><strong>Village / Town:</strong> ${escapeHtml(shop.villageOrTown || "See full address")} · <strong>District:</strong> ${escapeHtml(shop.district || "See full address")} · <strong>PIN Code:</strong> ${escapeHtml(shop.pinCode || "Not listed")}</div>
                                                <div><strong>Contact:</strong> ${shop.phone ? `<a href="tel:${escapeHtml(shop.phone)}">${escapeHtml(shop.phone)}</a>` : "Not publicly listed"}</div>
                                                <div><strong>Coordinates (Lat, Lng):</strong> ${Number.isFinite(Number(shop.lat)) && Number.isFinite(Number(shop.lng)) ? `${Number(shop.lat).toFixed(5)}, ${Number(shop.lng).toFixed(5)}` : "Not available"}</div>
                                                <div><strong>Equipment Sold / Rented:</strong> ${escapeHtml(shop.equipmentSoldOrRented || "Contact shop to confirm availability.")}</div>
                                                <div><strong>Hours:</strong> ${escapeHtml(shop.openingHours)}</div>
                                            </div>
                                        </div>
                                        <div class="notif-card-footer">
                                            <span class="notif-meta-item">Source: ${escapeHtml(shop.source || "Google Places API")}</span>
                                            <div class="notif-actions">
                                                <a class="btn btn-sm btn-outline" href="${escapeHtml(shop.viewOnMapUrl)}" target="_blank" rel="noopener noreferrer">
                                                    View on Map ↗
                                                </a>
                                                <a class="btn btn-sm btn-primary" href="${escapeHtml(shop.directionsUrl)}" target="_blank" rel="noopener noreferrer">
                                                    Get Directions ↗
                                                </a>
                                            </div>
                                        </div>
                                    </article>
                                `
                                    )
                                    .join("")}
                            </div>`
                }
            </section>
        </div>
    `;
}

export function renderFarmerFertilizerInfoSection(fertilizerAdvisories = [], renderNotificationCard) {
    const types = [...new Set(FERTILIZER_CATALOGUE.map((f) => f.type))];
    const filtered = farmerFertilizerState.hasSearched
        ? filterFertilizerCatalogue(FERTILIZER_CATALOGUE, {
              ...farmerFertilizerState,
              search: farmerFertilizerState.submittedQuery
          })
        : [];

    const fertilizerSearchFormHtml = `
        <form id="fertilizerSearchForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:${farmerFertilizerState.hasSearched ? "14px" : "4px"};">
            <input
                type="text"
                id="fertilizerSearchInput"
                value="${escapeHtml(farmerFertilizerState.search)}"
                placeholder="Enter fertilizer name, nutrient, or crop..."
                maxlength="120"
                style="flex:1 1 260px;"
            >
            <button type="submit" class="btn btn-sm btn-primary" id="fertilizerSearchBtn" ${farmerFertilizerState.loading ? "disabled" : ""}>
                ${farmerFertilizerState.loading ? "Searching..." : "Search"}
            </button>
            ${
                farmerFertilizerState.hasSearched || farmerFertilizerState.search
                    ? `<button type="button" class="btn btn-sm btn-outline" id="fertilizerClearSearchBtn" ${farmerFertilizerState.loading ? "disabled" : ""}>Clear</button>`
                    : ""
            }
        </form>
    `;

    if (!farmerFertilizerState.hasSearched) {
        return `
            <div id="farmerFertilizerInfoSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🧪 Fertilizer Information</h3>
                            <small style="color:#64748b;">Search fertilizers (Urea, DAP, NPK, Potash, Organic, Compost, Biofertilizers) to view nutrients, guidance &amp; prices</small>
                        </div>
                    </div>
                    ${fertilizerSearchFormHtml}
                </section>
            </div>
        `;
    }

    if (farmerFertilizerState.loading) {
        return `
            <div id="farmerFertilizerInfoSection" style="display:flex;flex-direction:column;gap:18px;">
                <section class="card">
                    <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="margin-bottom:2px;">🧪 Fertilizer Information</h3>
                            <small style="color:#64748b;">Searching for <strong>${escapeHtml(farmerFertilizerState.submittedQuery)}</strong>...</small>
                        </div>
                    </div>
                    ${fertilizerSearchFormHtml}
                    <div id="fertilizerSearchLoadingIndicator" role="status" style="padding:18px;text-align:center;color:#475569;font-size:14px;">
                        ⏳ Searching fertilizer details and prices...
                    </div>
                </section>
            </div>
        `;
    }

    return `
        <div id="farmerFertilizerInfoSection" style="display:flex;flex-direction:column;gap:18px;">
            <section class="card">
                <div class="card-header" style="flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="margin-bottom:2px;">🧪 Fertilizer Information</h3>
                        <small style="color:#64748b;">Urea, DAP, NPK, Potash, Organic Fertilizers, Compost &amp; Biofertilizers reference guide</small>
                    </div>
                </div>

                ${fertilizerSearchFormHtml}

                <div class="filter-bar cols-2" id="farmerFertilizerFilters">
                    <div class="filter-field">
                        <label for="fertilizerTypeFilter">Fertilizer Type</label>
                        <select id="fertilizerTypeFilter">
                            <option value="All">All Types</option>
                            ${types
                                .map(
                                    (t) =>
                                        `<option value="${escapeHtml(t)}" ${farmerFertilizerState.type === t ? "selected" : ""}>${escapeHtml(t)}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label>Showing</label>
                        <div style="font-size:13px;color:#475569;padding:8px 0;"><strong>${filtered.length}</strong> fertilizer(s) for "<strong>${escapeHtml(farmerFertilizerState.submittedQuery)}</strong>"</div>
                    </div>
                </div>

                <div class="notifications-grid" id="farmerFertilizerCatalogueGrid">
                    ${
                        filtered.length === 0
                            ? `<div class="empty-state">
                                <div class="empty-state-icon">🧪</div>
                                <h4>No results found. Try another search.</h4>
                                <p>Try another fertilizer name, nutrient, or change Fertilizer Type.</p>
                            </div>`
                            : filtered
                                  .map(
                                      (f) => `
                                <article class="notif-card unread" style="border-left-color:#15803d;">
                                    <div>
                                        <div class="notif-meta-top">
                                            <span class="pill pill-cat">${escapeHtml(f.type)}</span>
                                        </div>
                                        <h4 class="notif-title">${escapeHtml(f.fertilizerName)}</h4>
                                        <div style="font-size:13px;color:#334155;display:flex;flex-direction:column;gap:5px;margin-bottom:12px;">
                                            <div><strong>Fertilizer Name:</strong> ${escapeHtml(f.fertilizerName)}</div>
                                            <div><strong>Fertilizer Type:</strong> ${escapeHtml(f.type)}</div>
                                            <div><strong>Nutrient Composition:</strong> ${escapeHtml(f.mainNutrients)}</div>
                                            <div><strong>Description &amp; Purpose:</strong> ${escapeHtml(f.usageInfo)}</div>
                                            <div><strong>Commonly Used For:</strong> ${escapeHtml(f.suitableCrops)}</div>
                                            <div><strong>Benefits:</strong> ${escapeHtml(f.benefits || "Supports targeted crop nutrition and balanced yield development.")}</div>
                                            <div><strong>Application Method:</strong> ${escapeHtml(f.applicationGuidance)}</div>
                                            <div><strong>Recommended Application Quantity:</strong> ${escapeHtml(f.recommendedQuantity || "Follow Soil Health Card / KVK recommendation")}</div>
                                            <div><strong>Suitable Application Timing:</strong> ${escapeHtml(f.applicationTiming || "Apply according to crop growth stage and soil moisture")}</div>
                                            <div><strong>Safety Precautions:</strong> ${escapeHtml(f.safetyPrecautions)}</div>
                                        </div>
                                        <div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:12.5px;color:#334155;">
                                            <div><strong>Estimated / Verified Price:</strong> ${escapeHtml(f.priceInfo || "Price unavailable")}</div>
                                            <div><strong>Information Source:</strong> ${escapeHtml(f.priceSource || "ICAR & Ministry of Chemicals and Fertilizers")}</div>
                                        </div>
                                    </div>
                                </article>
                            `
                                  )
                                  .join("")
                    }
                </div>
            </section>

            ${
                fertilizerAdvisories.length
                    ? `<section class="card">
                        <div class="card-header">
                            <h3>📣 Published Fertilizer Information Advisories (${fertilizerAdvisories.length})</h3>
                        </div>
                        <div class="notifications-grid">${fertilizerAdvisories.map(renderNotificationCard).join("")}</div>
                    </section>`
                    : ""
            }
        </div>
    `;
}

const farmerCropGuidanceState = {
    selectedCropId: "All",
    search: "",
    submittedQuery: "",
    hasQueried: false
};

/**
 * Resets cached Crop Guidance selector and search state cleanly.
 */
export function resetFarmerCropGuidanceState() {
    farmerCropGuidanceState.selectedCropId = "All";
    farmerCropGuidanceState.search = "";
    farmerCropGuidanceState.submittedQuery = "";
    farmerCropGuidanceState.hasQueried = false;
}

/**
 * Selects a specific crop in Crop Guidance and clears manual query override.
 */
export function selectCropGuidanceCrop(cropId = "All") {
    const cleaned = String(cropId || "All").trim() || "All";
    farmerCropGuidanceState.selectedCropId = cleaned;
    if (cleaned === "All") {
        farmerCropGuidanceState.hasQueried = Boolean(farmerCropGuidanceState.submittedQuery);
    } else {
        farmerCropGuidanceState.hasQueried = true;
        farmerCropGuidanceState.search = "";
        farmerCropGuidanceState.submittedQuery = "";
    }
    return farmerCropGuidanceState;
}

/**
 * Searches Crop Guidance by crop name, category, or variety keyword.
 */
export function searchCropGuidance(rawQuery = "") {
    const cleaned = String(rawQuery ?? "").trim();
    farmerCropGuidanceState.search = cleaned;
    farmerCropGuidanceState.selectedCropId = "All";
    if (!cleaned) {
        farmerCropGuidanceState.submittedQuery = "";
        farmerCropGuidanceState.hasQueried = false;
        return farmerCropGuidanceState;
    }
    farmerCropGuidanceState.submittedQuery = cleaned;
    farmerCropGuidanceState.hasQueried = true;
    return farmerCropGuidanceState;
}

/**
 * Renders the Farmer Dashboard Crop Guidance section with crop-specific Water Requirements,
 * Fertilizer Schedule, and Harvesting Information alongside existing Crop Guidance alerts and
 * nested Fertilizer Recommendations subsection.
 */
export function renderFarmerCropGuidanceSection(
    cropGuidanceItems = [],
    fertilizerRecommendationItems = [],
    renderNotificationCard = () => ""
) {
    const showSpecificGuidance =
        farmerCropGuidanceState.hasQueried || farmerCropGuidanceState.selectedCropId !== "All";
    const matchedCrops = showSpecificGuidance
        ? filterCropGuidanceCatalogue({
              selectedCropId: farmerCropGuidanceState.selectedCropId,
              search: farmerCropGuidanceState.submittedQuery
          })
        : [];

    const clearVisible =
        farmerCropGuidanceState.selectedCropId !== "All" ||
        farmerCropGuidanceState.hasQueried ||
        Boolean(farmerCropGuidanceState.search);

    return `
        <section class="card" id="farmerCropGuidanceSection" style="margin-bottom:18px;">
            <div class="card-header">
                <h3>🌱 Crop Guidance</h3>
                <span class="pill pill-cat">${cropGuidanceItems.length + fertilizerRecommendationItems.length} alert(s)</span>
            </div>

            <div id="farmerCropSpecificGuidancePanel" style="padding:14px;border:1px solid #dcfce7;border-radius:10px;background:#f8fafc;margin-bottom:16px;">
                <div style="margin-bottom:10px;">
                    <h4 style="margin:0 0 4px 0;color:#14532d;">📘 Crop-Specific Growing, Water, Fertilizer &amp; Harvesting Guide</h4>
                    <small style="color:#64748b;">Select a crop or search by crop name to inspect practical stage-wise Water Requirements, Fertilizer Schedule &amp; Harvesting signs. Quantities and schedules depend on variety, soil test (Soil Health Card), and climate.</small>
                </div>

                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:${showSpecificGuidance ? "14px" : "6px"};">
                    <select id="cropGuidanceSelect" aria-label="Select a crop for guidance" style="flex:1 1 210px;">
                        <option value="All">-- Select a Crop --</option>
                        ${CROP_GUIDANCE_CATALOGUE.map(
                            (c) =>
                                `<option value="${escapeHtml(c.id)}" ${farmerCropGuidanceState.selectedCropId === c.id ? "selected" : ""}>${escapeHtml(c.cropName)} (${escapeHtml(c.cropCategory)})</option>`
                        ).join("")}
                    </select>

                    <form id="cropGuidanceSearchForm" style="display:flex;gap:8px;flex:2 1 280px;flex-wrap:wrap;">
                        <input
                            type="text"
                            id="cropGuidanceSearchInput"
                            value="${escapeHtml(farmerCropGuidanceState.search)}"
                            placeholder="Enter crop name (e.g. Paddy, Wheat, Maize, Groundnut, Tomato)..."
                            maxlength="120"
                            style="flex:1 1 200px;"
                        >
                        <button type="submit" class="btn btn-sm btn-primary" id="cropGuidanceSearchBtn">Search</button>
                        ${
                            clearVisible
                                ? `<button type="button" class="btn btn-sm btn-outline" id="cropGuidanceClearBtn">Clear</button>`
                                : ""
                        }
                    </form>
                </div>

                ${
                    !showSpecificGuidance
                        ? `<p id="cropGuidanceInitialPrompt" style="font-size:13px;color:#475569;margin:4px 0 0 0;">Choose a crop from the dropdown above or type a crop name and click Search to view crop-specific Water Requirements, Fertilizer Schedule, and Harvesting Information.</p>`
                        : matchedCrops.length === 0
                          ? `<div class="empty-state" id="cropGuidanceEmptyState" style="padding:18px;">
                                <div class="empty-state-icon">🌱</div>
                                <h4>No crop guidance found. Try another search or select a crop above.</h4>
                                <p>Available crops include cereals, pulses, oilseeds, cotton, sugarcane, vegetables, and watermelon.</p>
                            </div>`
                          : `<div id="farmerCropSpecificGuidanceGrid" style="display:flex;flex-direction:column;gap:14px;">
                                ${matchedCrops
                                    .map(
                                        (crop) => `
                                    <article class="notif-card unread" data-crop-id="${escapeHtml(crop.id)}" style="border-left-color:#15803d;background:#ffffff;">
                                        <div>
                                            <div class="notif-meta-top">
                                                <div class="notif-badges">
                                                    <span class="pill pill-cat">${escapeHtml(crop.cropCategory)}</span>
                                                    <span class="pill pill-topic">${escapeHtml(crop.cropName)}</span>
                                                </div>
                                                <span class="pill pill-active">${escapeHtml(crop.harvestingInfo.maturityDuration)}</span>
                                            </div>
                                            <h4 class="notif-title" style="margin-bottom:10px;">${escapeHtml(crop.cropName)} — Practical Field Guide</h4>

                                            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:10px;">
                                                <div style="padding:10px 12px;border:1px solid #bae6fd;border-radius:8px;background:#f0f9ff;font-size:12.5px;color:#0c4a6e;display:flex;flex-direction:column;gap:5px;">
                                                    <strong>💧 1. Water Requirements</strong>
                                                    <div><strong>How Much Water Needed:</strong> ${escapeHtml(crop.waterRequirements.waterNeeded)}</div>
                                                    <div><strong>Watering Frequency:</strong> ${escapeHtml(crop.waterRequirements.wateringFrequency)}</div>
                                                    <div><strong>Growth Stage Water Needs:</strong> ${escapeHtml(crop.waterRequirements.growthStageNeeds)}</div>
                                                    <div><strong>Best Time to Water:</strong> ${escapeHtml(crop.waterRequirements.bestTimeToWater)}</div>
                                                </div>

                                                <div style="padding:10px 12px;border:1px solid #bbf7d0;border-radius:8px;background:#f0fdf4;font-size:12.5px;color:#14532d;display:flex;flex-direction:column;gap:5px;">
                                                    <strong>🧪 2. Fertilizer Schedule</strong>
                                                    <div><strong>Suitable Fertilizers:</strong> ${escapeHtml(crop.fertilizerSchedule.suitableFertilizers)}</div>
                                                    <div><strong>When to Apply:</strong> ${escapeHtml(crop.fertilizerSchedule.whenToApply)}</div>
                                                    <div><strong>Application Frequency:</strong> ${escapeHtml(crop.fertilizerSchedule.frequency)}</div>
                                                    <div><strong>Recommended Quantity:</strong> ${escapeHtml(crop.fertilizerSchedule.recommendedQuantity)}</div>
                                                </div>

                                                <div style="padding:10px 12px;border:1px solid #fde68a;border-radius:8px;background:#fffbeb;font-size:12.5px;color:#78350f;display:flex;flex-direction:column;gap:5px;">
                                                    <strong>🌾 3. Harvesting Information</strong>
                                                    <div><strong>Maturity Duration:</strong> ${escapeHtml(crop.harvestingInfo.maturityDuration)}</div>
                                                    <div><strong>When Ready to Harvest:</strong> ${escapeHtml(crop.harvestingInfo.whenReadyToHarvest)}</div>
                                                    <div><strong>Harvest Readiness Signs:</strong> ${escapeHtml(crop.harvestingInfo.readinessSigns)}</div>
                                                    <div><strong>Post-Harvest Crop Removal:</strong> ${escapeHtml(crop.harvestingInfo.postHarvestRemoval)}</div>
                                                </div>
                                            </div>

                                            <div style="font-size:12px;color:#475569;padding-top:4px;border-top:1px dashed #e2e8f0;">
                                                <strong>Source &amp; Field Disclaimer:</strong> ${escapeHtml(CROP_GUIDANCE_SOURCE)}. Adapt rates/schedules for your crop variety, soil type (Soil Health Card), and local rainfall/climate.
                                            </div>
                                        </div>
                                    </article>
                                `
                                    )
                                    .join("")}
                            </div>`
                }
            </div>

            ${
                cropGuidanceItems.length
                    ? `<div class="notifications-grid" style="margin-bottom:16px;">${cropGuidanceItems.map(renderNotificationCard).join("")}</div>`
                    : `<p style="color:#64748b;font-size:13.5px;margin-bottom:16px;">No crop guidance alerts match your current filters.</p>`
            }
            <div id="farmerFertilizerRecommendationsSubsection" style="padding:14px;border:1px solid #dcfce7;border-radius:10px;background:#f8fafc;">
                <div class="card-header" style="margin-bottom:10px;">
                    <h4 style="margin:0;color:#14532d;">🧪 Fertilizer Recommendations</h4>
                    <span class="pill pill-topic">${fertilizerRecommendationItems.length}</span>
                </div>
                ${
                    fertilizerRecommendationItems.length
                        ? `<div class="notifications-grid">${fertilizerRecommendationItems.map(renderNotificationCard).join("")}</div>`
                        : `<p style="color:#64748b;font-size:13px;margin:0;">No fertilizer recommendations match your current filters.</p>`
                }
            </div>
        </section>
    `;
}

const FARMER_EXCLUDED_TOPICS = new Set([
    "rainfall alerts",
    "seed availability notifications",
    "fertilizer recommendations",
    "crop-related announcements"
]);

/**
 * Returns true if a notification is tagged as a Rainfall Alert.
 */
export function isRainfallAlertNotification(notif) {
    return String(notif?.topic || "").trim().toLowerCase() === "rainfall alerts";
}

/**
 * Returns true if a notification is legacy Seed Availability Notifications (replaced on Farmer Dashboard by Equipment Availability).
 */
export function isSeedAvailabilityNotification(notif) {
    return String(notif?.topic || "").trim().toLowerCase() === "seed availability notifications";
}

/**
 * Returns Farmer dashboard topic options with Rainfall Alerts, Seed Availability Notifications,
 * standalone Fertilizer Recommendations, and standalone Crop-Related Announcements replaced/removed,
 * inserting Equipment Availability directly in place of Seed Availability Notifications.
 */
export function getFarmerDashboardTopics(baseTopics = CATEGORY_META.Farmer?.topics || []) {
    const out = [];
    let insertedEquipment = false;
    for (const topic of baseTopics || []) {
        const lower = String(topic || "").trim().toLowerCase();
        if (lower === "seed availability notifications") {
            if (!insertedEquipment) {
                out.push("Equipment Availability");
                insertedEquipment = true;
            }
            continue;
        }
        if (!FARMER_EXCLUDED_TOPICS.has(lower)) {
            out.push(topic);
        }
    }
    if (!insertedEquipment && !out.includes("Equipment Availability")) {
        out.push("Equipment Availability");
    }
    return out;
}

/**
 * Groups visible Farmer notifications (excluding Rainfall Alerts) into Crop Guidance
 * (with Fertilizer Recommendations nested inside), combined Farming Announcements, and other alerts.
 */
export function partitionFarmerDashboardSections(items = []) {
    const visible = (items || []).filter((item) => !isRainfallAlertNotification(item));
    const cropGuidanceItems = [];
    const fertilizerRecommendationItems = [];
    const farmingAnnouncementItems = [];
    const otherFarmerItems = [];

    for (const item of visible) {
        const topicLower = String(item?.topic || "").trim().toLowerCase();
        if (topicLower === "crop guidance") {
            cropGuidanceItems.push(item);
        } else if (topicLower === "fertilizer recommendations") {
            fertilizerRecommendationItems.push(item);
        } else if (
            topicLower === "farming announcements" ||
            topicLower === "crop-related announcements" ||
            topicLower === "general announcement"
        ) {
            farmingAnnouncementItems.push(item);
        } else {
            otherFarmerItems.push(item);
        }
    }

    return {
        cropGuidanceItems,
        fertilizerRecommendationItems,
        farmingAnnouncementItems,
        otherFarmerItems
    };
}

function matchesCategoryTopic(itemTopic, selectedTopic, category) {
    if (!selectedTopic || selectedTopic === "All") return true;
    if (category === "Farmer") {
        const itemLower = String(itemTopic || "").trim().toLowerCase();
        const filterLower = String(selectedTopic || "").trim().toLowerCase();
        if (filterLower === "crop guidance") {
            return itemLower === "crop guidance" || itemLower === "fertilizer recommendations";
        }
        if (filterLower === "farming announcements") {
            return (
                itemLower === "farming announcements" ||
                itemLower === "crop-related announcements" ||
                itemLower === "general announcement"
            );
        }
    }
    return itemTopic === selectedTopic;
}

/**
 * Pure filter helper for user category notifications (search, topic, priority, read status, location scope, sort).
 */
export function filterUserNotifications(items, readStates, filters = userFilterState, category = "") {
    const searchLower = (filters.search || "").trim().toLowerCase();
    return sortNotificationsByDate(
        (items || []).filter((item) => {
            if (category === "Farmer" && isRainfallAlertNotification(item)) {
                return false;
            }
            const isRead = readStates?.get(item.id)?.read === true;
            const matchesSearch =
                !searchLower ||
                (item.title || "").toLowerCase().includes(searchLower) ||
                (item.message || "").toLowerCase().includes(searchLower) ||
                (item.topic || "").toLowerCase().includes(searchLower) ||
                (item.location || "").toLowerCase().includes(searchLower);
            const matchesPriority =
                !filters.priority || filters.priority === "All" || item.priority === filters.priority;
            const matchesTopic = matchesCategoryTopic(item.topic, filters.topic, category);
            const matchesRead =
                !filters.readStatus ||
                filters.readStatus === "All" ||
                (filters.readStatus === "Unread" && !isRead) ||
                (filters.readStatus === "Read" && isRead);
            const isGlobal = !Array.isArray(item.audienceLocations) || item.audienceLocations.includes("all");
            const matchesLocationScope =
                !filters.locationScope ||
                filters.locationScope === "All" ||
                (filters.locationScope === "Local" && !isGlobal) ||
                (filters.locationScope === "Global" && isGlobal);

            return matchesSearch && matchesPriority && matchesTopic && matchesRead && matchesLocationScope;
        }),
        filters.sortOrder || "newest"
    );
}

/**
 * Opens a clean detail modal for any notification card.
 */
function openNotificationDetailModal(notif, isRead, uid) {
    const priority = notif.priority || "Medium";
    openModal({
        title: notif.title || "Notification Details",
        html: `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                <span class="pill pill-cat">${CATEGORY_META[notif.category]?.icon || ""} ${escapeHtml(notif.category)}</span>
                <span class="pill pill-${priority.toLowerCase()}">${escapeHtml(priority)} Priority</span>
                ${notif.topic ? `<span class="pill pill-topic">${escapeHtml(notif.topic)}</span>` : ""}
                <span class="pill ${isRead ? "pill-read" : "pill-unread"}">${isRead ? "Read" : "• Unread"}</span>
            </div>
            <p style="font-size:14.5px;color:#334155;white-space:pre-line;line-height:1.65;margin-bottom:16px;">
                ${escapeHtml(notif.message || "")}
            </p>
            <div style="font-size:12.5px;color:#64748b;padding-top:12px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                <span>📅 ${escapeHtml(formatDateTime(notif.notifyDate, notif.notifyTime))}</span>
                <span>📍 ${escapeHtml(notif.location || "All locations")}</span>
                ${notif.expiryDate ? `<span>Expires: ${escapeHtml(notif.expiryDate)}</span>` : ""}
                <span>✍️ By: ${escapeHtml(notif.createdByName || "SmartNotify Admin")}</span>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-outline" id="detailToggleReadBtn">
                    ${isRead ? "Mark as Unread" : "Mark as Read"}
                </button>
                <button type="button" class="btn btn-primary" id="detailCloseBtn">Close</button>
            </div>
        `,
        onMount: (body, close) => {
            body.querySelector("#detailCloseBtn").onclick = close;
            body.querySelector("#detailToggleReadBtn").onclick = async () => {
                try {
                    await setNotificationReadState(uid, notif.id, !isRead);
                    close();
                } catch (err) {
                    console.error(err);
                    showToast("Failed to update read status.", "error");
                }
            };
        }
    });
}

/**
 * Renders either the main Category Dashboard (Student, Medical, or Farmer)
 * or the Category Notification History view.
 */
export function renderUserView(container, state, mode = "dashboard") {
    const category = state.profile.category || "Student";
    const meta = CATEGORY_META[category] || CATEGORY_META.Student;
    const isFarmerCategory = category === "Farmer";
    const visibleTopicList = isFarmerCategory ? getFarmerDashboardTopics(meta.topics) : meta.topics;
    if (isFarmerCategory && FARMER_EXCLUDED_TOPICS.has(String(userFilterState.topic || "").trim().toLowerCase())) {
        userFilterState.topic = "All";
    }
    const themeClass = `theme-${category.toLowerCase()}`;
    const rawItems = state.notifications || [];
    const allItems = isFarmerCategory
        ? rawItems.filter((n) => !isRainfallAlertNotification(n) && !isSeedAvailabilityNotification(n))
        : rawItems;
    const readStates = state.readStates || new Map();

    const unreadItems = allItems.filter((n) => readStates.get(n.id)?.read !== true);
    const readCount = allItems.length - unreadItems.length;
    const highUnreadItems = unreadItems.filter((n) => n.priority === "High");
    const highCount = allItems.filter((n) => n.priority === "High").length;

    const filtered = filterUserNotifications(allItems, readStates, userFilterState, category);

    const visibleItems = filtered.slice(0, userFilterState.visibleCount);
    const hasMore = filtered.length > visibleItems.length;

    const allTopicOptions = isFarmerCategory ? visibleTopicList : [...visibleTopicList, "General Announcement"];
    const topicOptions = allTopicOptions
        .map(
            (t) =>
                `<option value="${escapeHtml(t)}" ${
                    userFilterState.topic === t ? "selected" : ""
                }>${escapeHtml(t)}</option>`
        )
        .join("");

    const showPushBanner =
        mode === "dashboard" &&
        "Notification" in window &&
        Notification.permission === "default" &&
        sessionStorage.getItem("smartnotify_hide_push_banner") !== "1";

    const pushBannerHtml = showPushBanner
        ? `
        <div class="push-onboarding-banner">
            <div>
                <strong style="color:#172554;display:block;">🔔 Turn on instant browser alerts</strong>
                <span style="font-size:13px;color:#475569;">Get notified immediately with sound when urgent ${escapeHtml(category)} announcements arrive.</span>
            </div>
            <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-sm btn-primary" id="bannerEnablePushBtn">Enable Alerts</button>
                <button type="button" class="btn btn-sm btn-ghost" id="bannerDismissPushBtn">Dismiss</button>
            </div>
        </div>
    `
        : "";

    const isWeatherUpdatesView =
        isFarmerCategory &&
        mode === "dashboard" &&
        String(userFilterState.topic || "").trim().toLowerCase() === "weather updates";
    const isSeedsInfoView =
        isFarmerCategory &&
        mode === "dashboard" &&
        String(userFilterState.topic || "").trim().toLowerCase() === "seeds information";
    const isEquipmentView =
        isFarmerCategory &&
        mode === "dashboard" &&
        String(userFilterState.topic || "").trim().toLowerCase() === "equipment availability";
    const isFertilizerInfoView =
        isFarmerCategory &&
        mode === "dashboard" &&
        String(userFilterState.topic || "").trim().toLowerCase() === "fertilizer information";
    const hideDashboardAlertChrome =
        isWeatherUpdatesView || isSeedsInfoView || isEquipmentView || isFertilizerInfoView;

    const locationLabel = category === "Farmer"
        ? [state.profile.village, state.profile.district].filter(Boolean).join(", ")
        : category === "Medical"
          ? (state.profile.location || "")
          : "";
    const identityHtml = hideDashboardAlertChrome
        ? ""
        : category === "Farmer"
          ? `<section class="category-identity-card"><div><span>Farmer</span><strong>${escapeHtml(state.profile.name || "Farmer")}</strong></div><div><span>Mobile</span><strong>${escapeHtml(state.profile.phone || "—")}</strong></div><div><span>Village</span><strong>${escapeHtml(state.profile.village || "—")}</strong></div><div><span>District</span><strong>${escapeHtml(state.profile.district || "—")}</strong></div></section>`
          : category === "Medical"
            ? `<section class="category-identity-card"><div><span>Shop / Hospital</span><strong>${escapeHtml(state.profile.shopName || state.profile.organization || "Medical user")}</strong></div><div><span>User</span><strong>${escapeHtml(state.profile.name || "Medical user")}</strong></div><div><span>Mobile</span><strong>${escapeHtml(state.profile.phone || "—")}</strong></div><div><span>Location</span><strong>${escapeHtml(state.profile.location || "—")}</strong></div></section>`
            : "";

    const urgentSpotlightHtml =
        mode === "dashboard" && highUnreadItems.length > 0 && !hideDashboardAlertChrome
            ? `
        <div class="urgent-spotlight">
            <div>
                <strong>🚨 ${highUnreadItems.length} Unread High-Priority ${escapeHtml(category)} Alert${
                  highUnreadItems.length > 1 ? "s" : ""
              }</strong>
                <span>Latest: "${escapeHtml(highUnreadItems[0].title)}"</span>
            </div>
            <button type="button" class="btn btn-sm btn-danger" id="filterHighUnreadBtn">
                View Urgent Alerts
            </button>
        </div>
    `
            : "";

    const bannerHtml =
        mode === "dashboard"
            ? `
        ${pushBannerHtml}
        <div class="category-banner ${themeClass}">
            <div>
                <div class="category-banner-eyebrow">
                    <span>${meta.icon}</span>
                    <span>${escapeHtml(category)} Verified Channel</span>
                    ${locationLabel ? `<span class="pill pill-topic" style="margin-left:8px;">📍 ${escapeHtml(locationLabel)}</span>` : ""}
                </div>
                <h3>${escapeHtml(meta.title)}</h3>
                <p>${escapeHtml(meta.subtitle)}</p>
                <div class="topic-pills" role="group" aria-label="Quick topic filters">
                    ${visibleTopicList
                        .map(
                            (topic) => `
                        <button
                            type="button"
                            class="topic-pill ${userFilterState.topic === topic ? "active" : ""}"
                            data-quick-topic="${escapeHtml(topic)}"
                        >
                            ${escapeHtml(topic)}
                        </button>`
                        )
                        .join("")}
                </div>
            </div>
            <div>
                ${
                    unreadItems.length > 0
                        ? `<button type="button" class="btn btn-primary" id="markAllReadBtn">
                            ✓ Mark All Read (${unreadItems.length})
                           </button>`
                        : `<span class="pill pill-active">✓ All Caught Up</span>`
                }
            </div>
        </div>

        ${urgentSpotlightHtml}

        ${
            hideDashboardAlertChrome
                ? ""
                : `<div class="kpi-grid-4">
            <div class="stat-card navy">
                <div class="stat-top">
                    <span class="stat-label">${escapeHtml(category)} Alerts</span>
                    <span class="stat-icon-badge">${meta.icon}</span>
                </div>
                <div class="stat-value">${allItems.length}</div>
                <div class="stat-foot">Delivered to ${escapeHtml(category)}</div>
            </div>
            <div class="stat-card">
                <div class="stat-top">
                    <span class="stat-label">Unread</span>
                    <span class="stat-icon-badge">📩</span>
                </div>
                <div class="stat-value">${unreadItems.length}</div>
                <div class="stat-foot">Awaiting your review</div>
            </div>
            <div class="stat-card red">
                <div class="stat-top">
                    <span class="stat-label">High Priority</span>
                    <span class="stat-icon-badge">🚨</span>
                </div>
                <div class="stat-value">${highCount}</div>
                <div class="stat-foot">Urgent announcements</div>
            </div>
            <div class="stat-card green">
                <div class="stat-top">
                    <span class="stat-label">Read</span>
                    <span class="stat-icon-badge">✅</span>
                </div>
                <div class="stat-value">${readCount}</div>
                <div class="stat-foot">Acknowledged alerts</div>
            </div>
        </div>`
        }
    `
            : `
        <div class="card">
            <div class="card-header">
                <h3>${UI_ICONS.history} ${escapeHtml(category)} Notification History (${allItems.length})</h3>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-outline" id="exportUserCsvBtn">
                        ⬇ Export CSV
                    </button>
                    ${
                        unreadItems.length > 0
                            ? `<button type="button" class="btn btn-sm btn-primary" id="markAllReadBtn">
                                ✓ Mark All Read
                               </button>`
                            : ""
                    }
                </div>
            </div>
            <p style="color:#64748b;font-size:13.5px;">
                Complete archive of delivered ${escapeHtml(category)} notifications synced from Cloud Firestore.
            </p>
        </div>
    `;

    const renderNotificationCard = (notif) => {
        const isRead = readStates.get(notif.id)?.read === true;
        const priority = notif.priority || "Medium";
        const priorityClass = `pill-${priority.toLowerCase()}`;
        const borderClass = `priority-border-${priority.toLowerCase()}`;
        const showPulse = !isRead && priority === "High";

        return `
        <article class="notif-card ${isRead ? "read" : "unread"} ${borderClass}">
            <div>
                <div class="notif-meta-top">
                    <div class="notif-badges">
                        <span class="pill ${priorityClass}">
                            ${showPulse ? `<span class="pulse-dot" aria-hidden="true"></span>` : ""}
                            ${escapeHtml(priority)} Priority
                        </span>
                        <span class="pill pill-cat">${CATEGORY_META[notif.category]?.icon || ""} ${escapeHtml(notif.category)}</span>
                        ${
                            notif.topic
                                ? `<span class="pill pill-topic">${escapeHtml(notif.topic)}</span>`
                                : ""
                        }
                    </div>
                    <span class="pill ${isRead ? "pill-read" : "pill-unread"}">
                        ${isRead ? "Read" : "• Unread"}
                    </span>
                </div>

                <h4 class="notif-title">${escapeHtml(notif.title || "Untitled Alert")}</h4>
                <p class="notif-message">${escapeHtml(notif.message || "")}</p>
            </div>

            <div class="notif-card-footer">
                <div class="notif-datetime">
                    <span class="notif-meta-item">${UI_ICONS.calendar} ${escapeHtml(
                        formatDateTime(notif.notifyDate, notif.notifyTime)
                    )}</span>
                    <span class="notif-meta-item">${UI_ICONS.tag} ${escapeHtml(notif.category)}</span>
                    <span class="notif-meta-item">📍 ${escapeHtml(notif.location || "All locations")}</span>
                    ${notif.expiryDate ? `<span class="notif-meta-item">Expires ${escapeHtml(notif.expiryDate)}</span>` : ""}
                </div>
                <div class="notif-actions">
                    <button
                        type="button"
                        class="btn btn-sm btn-ghost view-detail-btn"
                        data-id="${escapeHtml(notif.id)}"
                    >
                        View Details
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm ${isRead ? "btn-outline" : "btn-primary"} toggle-read-btn"
                        data-id="${escapeHtml(notif.id)}"
                        data-read="${isRead ? "true" : "false"}"
                    >
                        ${isRead ? "Mark as Unread" : "Mark as Read"}
                    </button>
                </div>
            </div>
        </article>
        `;
    };

    let cardsHtml = "";
    if (isFarmerCategory && mode === "dashboard") {
        const sections = partitionFarmerDashboardSections(filtered);
        const topicFilterLower = String(userFilterState.topic || "All").trim().toLowerCase();
        const showWeatherUpdatesSection = topicFilterLower === "all" || topicFilterLower === "weather updates";
        const showSeedsInfoSection = topicFilterLower === "seeds information";
        const showEquipmentSection = topicFilterLower === "equipment availability";
        const showFertilizerInfoSection = topicFilterLower === "fertilizer information";
        const showCropGuidanceSection = topicFilterLower === "all" || topicFilterLower === "crop guidance";
        const showFarmingAnnouncementsSection =
            topicFilterLower === "all" || topicFilterLower === "farming announcements";
        const weatherAdvisoryItems = filtered.filter(
            (item) => String(item?.topic || "").trim().toLowerCase() === "weather updates"
        );
        const seedAdvisoryItems = filtered.filter(
            (item) => String(item?.topic || "").trim().toLowerCase() === "seeds information"
        );
        const fertilizerAdvisoryItems = filtered.filter(
            (item) => String(item?.topic || "").trim().toLowerCase() === "fertilizer information"
        );
        const gridItems =
            topicFilterLower === "all"
                ? sections.otherFarmerItems.filter(
                      (item) => String(item?.topic || "").trim().toLowerCase() !== "weather updates"
                  )
                : !showWeatherUpdatesSection &&
                    !showSeedsInfoSection &&
                    !showEquipmentSection &&
                    !showFertilizerInfoSection &&
                    !showCropGuidanceSection &&
                    !showFarmingAnnouncementsSection
                  ? filtered
                  : [];

        const weatherUpdatesSectionHtml = showWeatherUpdatesSection
            ? renderFarmerWeatherUpdatesSection(weatherAdvisoryItems, renderNotificationCard)
            : "";
        const seedsInfoSectionHtml = showSeedsInfoSection
            ? renderFarmerSeedsInformationSection(seedAdvisoryItems, renderNotificationCard)
            : "";
        const equipmentSectionHtml = showEquipmentSection
            ? renderFarmerEquipmentSection()
            : "";
        const fertilizerInfoSectionHtml = showFertilizerInfoSection
            ? renderFarmerFertilizerInfoSection(fertilizerAdvisoryItems, renderNotificationCard)
            : "";

        const cropGuidanceSectionHtml = showCropGuidanceSection
            ? renderFarmerCropGuidanceSection(
                  sections.cropGuidanceItems,
                  sections.fertilizerRecommendationItems,
                  renderNotificationCard
              )
            : "";

        const farmingAnnouncementsSectionHtml = showFarmingAnnouncementsSection
            ? `
            <section class="card" id="farmerAnnouncementsSection" style="margin-bottom:18px;">
                <div class="card-header">
                    <h3>📣 Farming Announcements</h3>
                    <span class="pill pill-cat">${sections.farmingAnnouncementItems.length} announcement(s)</span>
                </div>
                ${
                    sections.farmingAnnouncementItems.length
                        ? `<div class="notifications-grid">${sections.farmingAnnouncementItems.map(renderNotificationCard).join("")}</div>`
                        : `<p style="color:#64748b;font-size:13.5px;margin:0;">No farming or crop-related announcements match your current filters.</p>`
                }
            </section>
            `
            : "";

        const otherGridHtml =
            gridItems.length > 0
                ? `<div class="notifications-grid">${gridItems.map(renderNotificationCard).join("")}</div>`
                : !showWeatherUpdatesSection &&
                    !showSeedsInfoSection &&
                    !showEquipmentSection &&
                    !showFertilizerInfoSection &&
                    !showCropGuidanceSection &&
                    !showFarmingAnnouncementsSection
                  ? `
                <div class="empty-state">
                    <div class="empty-state-icon">${meta.icon}</div>
                    <h4>No matching Farmer notifications</h4>
                    <p>Try clearing your filters or check back later for new real-time alerts.</p>
                </div>`
                  : "";

        cardsHtml = showSeedsInfoSection
            ? seedsInfoSectionHtml
            : showEquipmentSection
              ? equipmentSectionHtml
              : showFertilizerInfoSection
                ? fertilizerInfoSectionHtml
                : `${weatherUpdatesSectionHtml}${cropGuidanceSectionHtml}${farmingAnnouncementsSectionHtml}${otherGridHtml}`;
    } else {
        cardsHtml =
            visibleItems.length === 0
                ? `
        <div class="empty-state">
            <div class="empty-state-icon">${meta.icon}</div>
            <h4>No matching ${escapeHtml(category)} notifications</h4>
            <p>Try clearing your filters or check back later for new real-time alerts.</p>
        </div>
    `
                : `
        <div class="notifications-grid">
            ${visibleItems.map(renderNotificationCard).join("")}
        </div>
        ${
            hasMore
                ? `
            <div class="pagination-bar">
                <button type="button" class="btn btn-outline" id="userLoadMoreBtn">
                    Show More (${filtered.length - visibleItems.length} remaining)
                </button>
            </div>
        `
                : ""
        }
    `;
    }

    const filtersToolbarHtml = hideDashboardAlertChrome
        ? ""
        : `
        <div class="filter-bar cols-5">
            <div class="filter-field">
                <label for="userSearchInput">Search Alerts</label>
                <input
                    type="text"
                    id="userSearchInput"
                    value="${escapeHtml(userFilterState.search)}"
                    placeholder="Search title, message, or topic..."
                >
            </div>
            <div class="filter-field">
                <label for="userTopicFilter">Topic</label>
                <select id="userTopicFilter">
                    <option value="All">All Topics</option>
                    ${topicOptions}
                </select>
            </div>
            <div class="filter-field">
                <label for="userPriorityFilter">Priority</label>
                <select id="userPriorityFilter">
                    <option value="All" ${userFilterState.priority === "All" ? "selected" : ""}>All Priorities</option>
                    <option value="High" ${userFilterState.priority === "High" ? "selected" : ""}>High</option>
                    <option value="Medium" ${userFilterState.priority === "Medium" ? "selected" : ""}>Medium</option>
                    <option value="Low" ${userFilterState.priority === "Low" ? "selected" : ""}>Low</option>
                </select>
            </div>
            <div class="filter-field">
                <label for="userReadFilter">Read Status</label>
                <select id="userReadFilter">
                    <option value="All" ${userFilterState.readStatus === "All" ? "selected" : ""}>All Status</option>
                    <option value="Unread" ${userFilterState.readStatus === "Unread" ? "selected" : ""}>Unread Only</option>
                    <option value="Read" ${userFilterState.readStatus === "Read" ? "selected" : ""}>Read Only</option>
                </select>
            </div>
            <div class="filter-field">
                <label for="userSortSelect">Sort By Date</label>
                <select id="userSortSelect">
                    <option value="newest" ${userFilterState.sortOrder === "newest" ? "selected" : ""}>Newest First</option>
                    <option value="oldest" ${userFilterState.sortOrder === "oldest" ? "selected" : ""}>Oldest First</option>
                </select>
            </div>
        </div>

        <div class="filter-actions-row">
            <span style="font-size:13px;color:#64748b;">
                ${isFarmerCategory && mode === "dashboard"
                    ? `Showing <strong>${filtered.length}</strong> ${escapeHtml(category)} alert(s)`
                    : `Showing <strong>${visibleItems.length}</strong> of <strong>${filtered.length}</strong> ${escapeHtml(category)} alert(s)`}${locationLabel ? ` for <strong>${escapeHtml(locationLabel)}</strong>` : ""}
            </span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                ${category === "Farmer" || category === "Medical" ? `
                    <select id="userLocationScopeFilter" aria-label="Filter by location scope" style="width:auto;height:34px;padding:4px 10px;">
                        <option value="All" ${userFilterState.locationScope === "All" ? "selected" : ""}>All Matching Locations</option>
                        <option value="Local" ${userFilterState.locationScope === "Local" ? "selected" : ""}>My Area Only</option>
                        <option value="Global" ${userFilterState.locationScope === "Global" ? "selected" : ""}>Global Broadcasts</option>
                    </select>
                ` : ""}
                ${
                    hasActiveUserFilters()
                        ? `<button type="button" class="btn btn-sm btn-outline" id="userResetFiltersBtn">↺ Reset Filters</button>`
                        : ""
                }
            </div>
        </div>
    `;

    container.innerHTML = `
        ${bannerHtml}
        ${identityHtml}
        ${filtersToolbarHtml}
        ${cardsHtml}
    `;

    if (isFarmerCategory && mode === "dashboard") {
        container.querySelector("#farmerWeatherLocationInput")?.addEventListener("input", (e) => {
            farmerWeatherState.manualQuery = e.target.value;
        });

        container.querySelector("#farmerWeatherUseGpsBtn")?.addEventListener("click", () => {
            loadFarmerWeatherByBrowserLocation({
                onUpdate: () => renderUserView(container, state, mode)
            });
        });

        container.querySelector("#farmerWeatherRefreshBtn")?.addEventListener("click", () => {
            refreshFarmerWeather({
                onUpdate: () => renderUserView(container, state, mode)
            });
        });

        container.querySelector("#farmerWeatherSearchForm")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const q = container.querySelector("#farmerWeatherLocationInput")?.value.trim() || "";
            loadFarmerWeatherByLocationQuery(q, {
                onUpdate: () => renderUserView(container, state, mode)
            });
        });

        if (
            !farmerWeatherState.autoAttempted &&
            !farmerWeatherState.weather &&
            !farmerWeatherState.loading &&
            !isSeedsInfoView &&
            !isEquipmentView &&
            !isFertilizerInfoView
        ) {
            loadFarmerWeatherByBrowserLocation({
                onUpdate: () => renderUserView(container, state, mode)
            });
        }

        if (isEquipmentView) {
            const equipSearchEl = container.querySelector("#equipmentSearchInput");
            equipSearchEl?.addEventListener("input", (e) => {
                farmerEquipmentState.search = e.target.value;
                if (!e.target.value.trim() && (farmerEquipmentState.hasSearched || farmerEquipmentState.loading)) {
                    executeFarmerEquipmentSearch("", {
                        onUpdate: () => {
                            renderUserView(container, state, mode);
                            container.querySelector("#equipmentSearchInput")?.focus();
                        }
                    });
                }
            });

            container.querySelector("#equipmentSearchForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = container.querySelector("#equipmentSearchInput")?.value || "";
                executeFarmerEquipmentSearch(query, {
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#equipmentModeFilter")?.addEventListener("change", (e) => {
                farmerEquipmentState.modeFilter = e.target.value;
                renderUserView(container, state, mode);
            });

            container.querySelector("#equipmentShopFilter")?.addEventListener("change", (e) => {
                farmerEquipmentState.shopId = e.target.value;
                renderUserView(container, state, mode);
            });

            container.querySelector("#equipRefreshBtn")?.addEventListener("click", () => {
                if (farmerEquipmentState.areaQuery) {
                    loadFarmerEquipmentByLocationQuery(farmerEquipmentState.areaQuery, {
                        onUpdate: () => renderUserView(container, state, mode)
                    });
                } else {
                    loadFarmerEquipmentByBrowserLocation({
                        onUpdate: () => renderUserView(container, state, mode)
                    });
                }
            });

            container.querySelector("#farmerEquipmentLocationInput")?.addEventListener("input", (e) => {
                farmerEquipmentState.areaQuery = e.target.value;
            });

            container.querySelector("#equipUseGpsBtn")?.addEventListener("click", () => {
                loadFarmerEquipmentByBrowserLocation({
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#farmerEquipmentLocationForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const area = container.querySelector("#farmerEquipmentLocationInput")?.value.trim() || "";
                loadFarmerEquipmentByLocationQuery(area, {
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });
        }

        if (isFertilizerInfoView) {
            const fertSearchEl = container.querySelector("#fertilizerSearchInput");
            fertSearchEl?.addEventListener("input", (e) => {
                farmerFertilizerState.search = e.target.value;
                if (!e.target.value.trim() && (farmerFertilizerState.hasSearched || farmerFertilizerState.loading)) {
                    executeFarmerFertilizerSearch("", {
                        onUpdate: () => {
                            renderUserView(container, state, mode);
                            container.querySelector("#fertilizerSearchInput")?.focus();
                        }
                    });
                }
            });

            container.querySelector("#fertilizerSearchForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = container.querySelector("#fertilizerSearchInput")?.value || "";
                executeFarmerFertilizerSearch(query, {
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#fertilizerClearSearchBtn")?.addEventListener("click", () => {
                executeFarmerFertilizerSearch("", {
                    onUpdate: () => {
                        renderUserView(container, state, mode);
                        container.querySelector("#fertilizerSearchInput")?.focus();
                    }
                });
            });

            container.querySelector("#fertilizerTypeFilter")?.addEventListener("change", (e) => {
                farmerFertilizerState.type = e.target.value;
                renderUserView(container, state, mode);
            });
        }

        if (isSeedsInfoView) {
            const seedSearchEl = container.querySelector("#seedSearchInput");
            seedSearchEl?.addEventListener("input", (e) => {
                farmerSeedState.search = e.target.value;
                if (!e.target.value.trim() && (farmerSeedState.hasSearched || farmerSeedState.loading)) {
                    executeFarmerSeedSearch("", {
                        onUpdate: () => {
                            renderUserView(container, state, mode);
                            container.querySelector("#seedSearchInput")?.focus();
                        }
                    });
                }
            });

            container.querySelector("#seedSearchForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = container.querySelector("#seedSearchInput")?.value || "";
                executeFarmerSeedSearch(query, {
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#seedClearSearchBtn")?.addEventListener("click", () => {
                executeFarmerSeedSearch("", {
                    onUpdate: () => {
                        renderUserView(container, state, mode);
                        container.querySelector("#seedSearchInput")?.focus();
                    }
                });
            });

            container.querySelector("#seedCropTypeFilter")?.addEventListener("change", (e) => {
                farmerSeedState.cropType = e.target.value;
                farmerSeedState.variety = "All";
                farmerSeedState.visibleCount = SEED_PAGE_SIZE;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedVarietyFilter")?.addEventListener("change", (e) => {
                farmerSeedState.variety = e.target.value;
                farmerSeedState.visibleCount = SEED_PAGE_SIZE;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedPriceRangeFilter")?.addEventListener("change", (e) => {
                farmerSeedState.priceRange = e.target.value;
                farmerSeedState.visibleCount = SEED_PAGE_SIZE;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedShowMoreBtn")?.addEventListener("click", () => {
                farmerSeedState.visibleCount = (farmerSeedState.visibleCount || SEED_PAGE_SIZE) + SEED_PAGE_SIZE;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedShopFilter")?.addEventListener("change", (e) => {
                farmerSeedState.shopId = e.target.value;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedSortBySelect")?.addEventListener("change", (e) => {
                farmerSeedState.sortBy = e.target.value;
                renderUserView(container, state, mode);
            });

            container.querySelector("#seedRefreshAllBtn")?.addEventListener("click", () => {
                refreshFarmerSeedMarket({
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#farmerSeedLocationInput")?.addEventListener("input", (e) => {
                farmerSeedState.areaQuery = e.target.value;
            });

            container.querySelector("#seedUseGpsBtn")?.addEventListener("click", () => {
                loadFarmerSeedsByBrowserLocation({
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });

            container.querySelector("#farmerSeedLocationForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const area = container.querySelector("#farmerSeedLocationInput")?.value.trim() || "";
                loadFarmerSeedsByLocationQuery(area, {
                    onUpdate: () => renderUserView(container, state, mode)
                });
            });
        }

        if (container.querySelector("#farmerCropGuidanceSection")) {
            container.querySelector("#cropGuidanceSelect")?.addEventListener("change", (e) => {
                selectCropGuidanceCrop(e.target.value);
                renderUserView(container, state, mode);
            });

            container.querySelector("#cropGuidanceSearchInput")?.addEventListener("input", (e) => {
                farmerCropGuidanceState.search = e.target.value;
                if (!e.target.value.trim() && farmerCropGuidanceState.hasQueried && farmerCropGuidanceState.selectedCropId === "All") {
                    searchCropGuidance("");
                    renderUserView(container, state, mode);
                    container.querySelector("#cropGuidanceSearchInput")?.focus();
                }
            });

            container.querySelector("#cropGuidanceSearchForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = container.querySelector("#cropGuidanceSearchInput")?.value || "";
                searchCropGuidance(query);
                renderUserView(container, state, mode);
            });

            container.querySelector("#cropGuidanceClearBtn")?.addEventListener("click", () => {
                resetFarmerCropGuidanceState();
                renderUserView(container, state, mode);
                container.querySelector("#cropGuidanceSearchInput")?.focus();
            });
        }
    }

    // Quick-filter topic pills inside the banner
    container.querySelectorAll("[data-quick-topic]").forEach((pill) => {
        pill.addEventListener("click", () => {
            const topic = pill.dataset.quickTopic;
            userFilterState.topic = userFilterState.topic === topic ? "All" : topic;
            userFilterState.visibleCount = PAGE_SIZE;
            renderUserView(container, state, mode);
        });
    });

    container.querySelector("#filterHighUnreadBtn")?.addEventListener("click", () => {
        userFilterState.priority = "High";
        userFilterState.readStatus = "Unread";
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#bannerEnablePushBtn")?.addEventListener("click", async () => {
        await enableBrowserNotifications(state.profile.uid);
        renderUserView(container, state, mode);
    });

    container.querySelector("#bannerDismissPushBtn")?.addEventListener("click", () => {
        sessionStorage.setItem("smartnotify_hide_push_banner", "1");
        renderUserView(container, state, mode);
    });

    const searchInput = container.querySelector("#userSearchInput");
    searchInput?.addEventListener("input", (e) => {
        const pos = e.target.selectionStart;
        userFilterState.search = e.target.value;
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
        const nextInput = container.querySelector("#userSearchInput");
        if (nextInput) {
            nextInput.focus();
            nextInput.setSelectionRange(pos, pos);
        }
    });

    container.querySelector("#userTopicFilter")?.addEventListener("change", (e) => {
        userFilterState.topic = e.target.value;
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#userPriorityFilter")?.addEventListener("change", (e) => {
        userFilterState.priority = e.target.value;
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#userReadFilter")?.addEventListener("change", (e) => {
        userFilterState.readStatus = e.target.value;
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#userSortSelect")?.addEventListener("change", (e) => {
        userFilterState.sortOrder = e.target.value;
        renderUserView(container, state, mode);
    });

    container.querySelector("#userLocationScopeFilter")?.addEventListener("change", (e) => {
        userFilterState.locationScope = e.target.value;
        userFilterState.visibleCount = PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#userResetFiltersBtn")?.addEventListener("click", () => {
        resetUserFilters();
        renderUserView(container, state, mode);
    });

    container.querySelector("#userLoadMoreBtn")?.addEventListener("click", () => {
        userFilterState.visibleCount += PAGE_SIZE;
        renderUserView(container, state, mode);
    });

    container.querySelector("#exportUserCsvBtn")?.addEventListener("click", () => {
        exportNotificationsCsv(filtered, `SmartNotify_${category}_Notifications.csv`);
        showToast("Category notifications exported to CSV.", "success");
    });

    container.querySelector("#markAllReadBtn")?.addEventListener("click", async () => {
        try {
            await markAllNotificationsAsRead(
                state.profile.uid,
                unreadItems.map((n) => n.id)
            );
            showToast("All notifications marked as read.", "success");
        } catch (error) {
            console.error(error);
            showToast("Could not update read status.", "error");
        }
    });

    container.querySelectorAll(".view-detail-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const notif = allItems.find((n) => n.id === btn.dataset.id);
            if (!notif) return;
            const isRead = readStates.get(notif.id)?.read === true;
            openNotificationDetailModal(notif, isRead, state.profile.uid);
        });
    });

    container.querySelectorAll(".toggle-read-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const notifId = btn.dataset.id;
            const currentlyRead = btn.dataset.read === "true";
            btn.disabled = true;
            try {
                await setNotificationReadState(state.profile.uid, notifId, !currentlyRead);
            } catch (error) {
                console.error(error);
                showToast("Failed to update read status.", "error");
                btn.disabled = false;
            }
        });
    });
}

/**
 * Renders Profile Management view (shared by both Regular Users and Admins).
 */
export function renderProfileView(container, state, onProfileUpdated) {
    const p = state.profile;
    const permission = "Notification" in window ? Notification.permission : "unsupported";
    const isAdmin = p.role === "admin";
    const isTeacher = p.role === "teacher";
    const isFarmer = !isAdmin && !isTeacher && p.category === "Farmer";
    const isMedical = !isAdmin && !isTeacher && p.category === "Medical";
    const isStudent = !isAdmin && !isTeacher && p.category === "Student";

    const categorySpecificFieldsHtml = isFarmer
        ? `
            <div class="form-grid-2">
                <div class="form-group">
                    <label for="profileCategory">Assigned Category</label>
                    <input id="profileCategory" value="Farmer" disabled>
                </div>
                <div class="form-group">
                    <label for="profilePhone">Verified Mobile (+91)</label>
                    <input type="tel" id="profilePhone" value="${escapeHtml(p.phone || "")}" disabled>
                </div>
            </div>
            <div class="form-grid-2">
                <div class="form-group">
                    <label for="profileVillage">Village <span class="required">*</span></label>
                    <input type="text" id="profileVillage" required maxlength="100" value="${escapeHtml(p.village || "")}">
                </div>
                <div class="form-group">
                    <label for="profileDistrict">District <span class="required">*</span></label>
                    <input type="text" id="profileDistrict" required maxlength="100" value="${escapeHtml(p.district || "")}">
                </div>
            </div>
        `
        : isMedical
          ? `
            <div class="form-grid-2">
                <div class="form-group">
                    <label for="profileCategory">Assigned Category</label>
                    <input id="profileCategory" value="Medical" disabled>
                </div>
                <div class="form-group">
                    <label for="profilePhone">Verified Mobile (+91)</label>
                    <input type="tel" id="profilePhone" value="${escapeHtml(p.phone || "")}" disabled>
                </div>
            </div>
            <div class="form-grid-2">
                <div class="form-group">
                    <label for="profileShopName">Preferred Pharmacy / Care Note <span class="optional">(Optional)</span></label>
                    <input type="text" id="profileShopName" maxlength="120" value="${escapeHtml(p.shopName || "")}" placeholder="e.g., Personal Care or City Pharmacy">
                </div>
                <div class="form-group">
                    <label for="profileLocation">Location <span class="required">*</span></label>
                    <input type="text" id="profileLocation" required maxlength="160" value="${escapeHtml(p.location || "")}">
                </div>
            </div>
        `
          : `
            <div class="form-grid-2">
                <div class="form-group">
                    <label for="profileCategory">Assigned Category</label>
                    <input id="profileCategory" value="${escapeHtml(p.category || "Staff")}" disabled>
                </div>
                <div class="form-group">
                    <label for="profilePhone">Phone Number (Optional)</label>
                    <input type="tel" id="profilePhone" value="${escapeHtml(p.phone || "")}" placeholder="+91 98765 43210">
                </div>
            </div>
            <div class="form-group">
                <label for="profileOrg">Institution / Organization</label>
                <input type="text" id="profileOrg" value="${escapeHtml(p.organization || p.collegeName || "")}" placeholder="e.g., ABC Engineering College">
            </div>
            ${isStudent ? `
                <div class="form-grid-2">
                    <div class="form-group"><label>USN / Student ID</label><input value="${escapeHtml(p.studentId || "—")}" disabled></div>
                    <div class="form-group"><label>Class &amp; Semester</label><input value="${escapeHtml([p.class, p.semester ? `Sem ${p.semester}` : ""].filter(Boolean).join(" · ") || "—")}" disabled></div>
                </div>
            ` : ""}
        `;

    const authSecurityCardHtml = p.email
        ? `
            <div style="padding:14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
                <strong style="display:block;color:#172554;margin-bottom:4px;">
                    Account Password
                </strong>
                <p style="font-size:13px;color:#64748b;margin-bottom:10px;">
                    Send a secure Firebase password reset link to ${escapeHtml(p.email)}.
                </p>
                <button type="button" class="btn btn-sm btn-outline" id="profileResetPasswordBtn">
                    ✉️ Send Password Reset Email
                </button>
            </div>
        `
        : `
            <div style="padding:14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
                <strong style="display:block;color:#172554;margin-bottom:4px;">
                    Mobile OTP Authentication
                </strong>
                <p style="font-size:13px;color:#64748b;">
                    Your ${escapeHtml(p.category)} account is secured with Firebase Phone OTP (${escapeHtml(p.phone || "verified mobile")}).
                </p>
            </div>
        `;

    container.innerHTML = `
        <div class="charts-grid">
            <div class="card">
                <div class="card-header">
                    <h3>${UI_ICONS.profile} Profile Management</h3>
                    <span class="pill ${isAdmin ? "pill-high" : "pill-cat"}">
                        ${isAdmin ? "ADMIN ACCOUNT" : isTeacher ? "TEACHER ACCOUNT" : `${escapeHtml(p.category)} USER`}
                    </span>
                </div>

                <form id="profileForm">
                    <div class="form-group">
                        <label for="profileName">${isMedical ? "Owner / Staff Name" : "Full Name"}</label>
                        <input type="text" id="profileName" required value="${escapeHtml(p.name || "")}">
                    </div>

                    ${p.email ? `
                        <div class="form-group">
                            <label for="profileEmail">Email Address</label>
                            <input type="email" id="profileEmail" value="${escapeHtml(p.email)}" disabled>
                        </div>
                    ` : ""}

                    ${categorySpecificFieldsHtml}

                    <button type="submit" class="btn btn-primary" id="saveProfileBtn">
                        Save Profile Changes
                    </button>
                </form>
            </div>

            <div class="card">
                <div class="card-header">
                    <h3>🔐 Security &amp; Notification Settings</h3>
                </div>

                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div style="padding:14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
                        <strong style="display:block;color:#172554;margin-bottom:4px;">
                            Browser Push Permission
                        </strong>
                        <p style="font-size:13px;color:#64748b;margin-bottom:10px;">
                            Current status: <strong>${escapeHtml(permission.toUpperCase())}</strong>
                        </p>
                        <button type="button" class="btn btn-sm btn-primary" id="profileEnablePushBtn">
                            🔔 Enable / Test Browser Notifications
                        </button>
                    </div>

                    ${authSecurityCardHtml}

                    <div style="padding:14px;border:1px solid #bfdbfe;border-radius:10px;background:#eff6ff;">
                        <strong style="display:block;color:#172554;margin-bottom:4px;">
                            Verified Account Category
                        </strong>
                        <p style="font-size:13px;color:#1e3a8a;">
                            Your account category is fixed at registration and is verified against your Firebase profile. Contact an administrator if it needs correction.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `;

    container.querySelector("#profileForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#saveProfileBtn");
        const name = container.querySelector("#profileName").value.trim();
        const category = container.querySelector("#profileCategory").value;
        const phone = container.querySelector("#profilePhone")?.value.trim() || p.phone || "";
        const organization = container.querySelector("#profileOrg")?.value.trim() || "";
        const village = container.querySelector("#profileVillage")?.value.trim();
        const district = container.querySelector("#profileDistrict")?.value.trim();
        const shopName = container.querySelector("#profileShopName")?.value.trim();
        const location = container.querySelector("#profileLocation")?.value.trim();

        if (!name) {
            showToast("Name cannot be empty.", "warning");
            return;
        }

        btn.disabled = true;
        btn.textContent = "Saving...";
        try {
            const updated = await updateOwnUserProfile(
                p.uid,
                {
                    name,
                    category,
                    phone,
                    organization,
                    village,
                    district,
                    shopName,
                    location
                },
                p
            );
            showToast("Profile updated successfully!", "success");
            if (onProfileUpdated) {
                onProfileUpdated({ ...p, ...updated });
            }
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Could not save profile changes.", "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Save Profile Changes";
        }
    });

    container.querySelector("#profileEnablePushBtn").addEventListener("click", async () => {
        await enableBrowserNotifications(p.uid);
        renderProfileView(container, state, onProfileUpdated);
    });

    container.querySelector("#profileResetPasswordBtn")?.addEventListener("click", async () => {
        try {
            await sendPasswordReset(p.email);
            showToast(`Password reset email sent to ${p.email}.`, "success");
        } catch (error) {
            console.error(error);
            showToast(error.message || "Could not send reset email.", "error");
        }
    });
}
