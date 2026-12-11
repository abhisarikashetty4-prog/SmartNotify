import {
    escapeHtml,
        formatFirestoreTimestamp,
        confirmModal,
        showToast
} from "./utils.js";
import { enableBrowserNotifications } from "./notifications.js";
import {
    MEDICAL_DISCLAIMER,
    MEDICINE_REGULATORY_DISCLAIMER,
    MEDICAL_EMERGENCY_MESSAGE,
    MEDICAL_CHAT_QUICK_PROMPTS,
    DELIVERY_STATUSES,
    getLocalDateKey,
    filterPharmacies,
    matchUrgentPharmacies,
    buildPharmacySearchMapsUrl,
    getConfirmedAvailabilityForPharmacy,
    sanitizeTelHref,
    buildPharmacyMapsUrl,
    buildPharmacyMapLocationUrl,
    searchMedicineInfo,
    searchNearbyPharmacies,
    classifyReminderSlots,
    generateMedicalChatReply,
    recordMedicineSearch,
    saveMedicationReminder,
    markReminderDoseStatus,
    deleteMedicationReminder,
    createMedicineDeliveryRequest,
    cancelMedicineDeliveryRequest
} from "./medicalService.js";

const medicalUiState = {
    searchQuery: "",
    searchType: "all",
    searchLoading: false,
    searchError: "",
    searchNote: "",
    searchResults: [],
    searchSourceOrigin: "",
    searchProvider: "",
    indianSourcesStatus: null,
    urgentMode: true,
    urgentMedicine: "",
    urgentArea: "",
    urgentSearched: false,
    urgentLoading: false,
    urgentError: "",
    urgentNote: "",
    urgentDrugResults: [],
    urgentOsmPharmacies: [],
    urgentResolvedLocation: null,
    urgentPharmacyError: "",
    urgentNotFoundMessage: "",
    urgentSearchSeq: 0,
    urgentEmergencyFlag: false,
    pharmacyArea: "",
    pharmacyLoading: false,
    pharmacySearched: false,
    pharmacyResults: [],
    pharmacyResolvedLocation: null,
    pharmacyRadiusNote: "",
    pharmacyError: "",
    pharmacyNotFoundMessage: "",
    userCoords: null,
    locationStatus: "",
    locationError: "",
    locationAutoAttempted: false,
    homeAutoSearched: false,
    pharmacySearchSeq: 0,
    reminderTab: "today",
    editReminderId: "",
    chatMessages: [
        {
            role: "assistant",
            text: "Hello! I can share general medicine information, precautions, storage tips, and questions to ask your pharmacist. How can I help today?",
            source: "Medical Information Assistant"
        }
    ],
    chatBusy: false
};

export function resetMedicalUiState() {
    medicalUiState.searchQuery = "";
    medicalUiState.searchType = "all";
    medicalUiState.searchLoading = false;
    medicalUiState.searchError = "";
    medicalUiState.searchNote = "";
    medicalUiState.searchResults = [];
    medicalUiState.searchSourceOrigin = "";
    medicalUiState.searchProvider = "";
    medicalUiState.indianSourcesStatus = null;
    medicalUiState.urgentMode = true;
    medicalUiState.urgentMedicine = "";
    medicalUiState.urgentArea = "";
    medicalUiState.urgentSearched = false;
    medicalUiState.urgentLoading = false;
    medicalUiState.urgentError = "";
    medicalUiState.urgentNote = "";
    medicalUiState.urgentDrugResults = [];
    medicalUiState.urgentOsmPharmacies = [];
    medicalUiState.urgentResolvedLocation = null;
    medicalUiState.urgentPharmacyError = "";
    medicalUiState.urgentNotFoundMessage = "";
    medicalUiState.urgentSearchSeq += 1;
    medicalUiState.urgentEmergencyFlag = false;
    medicalUiState.pharmacyArea = "";
    medicalUiState.pharmacyLoading = false;
    medicalUiState.pharmacySearched = false;
    medicalUiState.pharmacyResults = [];
    medicalUiState.pharmacyResolvedLocation = null;
    medicalUiState.pharmacyRadiusNote = "";
    medicalUiState.pharmacyError = "";
    medicalUiState.pharmacyNotFoundMessage = "";
    medicalUiState.userCoords = null;
    medicalUiState.locationStatus = "";
    medicalUiState.locationError = "";
    medicalUiState.locationAutoAttempted = false;
    medicalUiState.homeAutoSearched = false;
    medicalUiState.pharmacySearchSeq += 1;
    medicalUiState.reminderTab = "today";
    medicalUiState.editReminderId = "";
    medicalUiState.chatMessages = [
        {
            role: "assistant",
            text: "Hello! I can share general medicine information, precautions, storage tips, and questions to ask your pharmacist. How can I help today?",
            source: "Medical Information Assistant"
        }
    ];
    medicalUiState.chatBusy = false;
}

export function getMedicalPharmacyState() {
    return {
        pharmacyArea: medicalUiState.pharmacyArea,
        pharmacyLoading: medicalUiState.pharmacyLoading,
        pharmacySearched: medicalUiState.pharmacySearched,
        pharmacyResults: [...medicalUiState.pharmacyResults],
        pharmacyResolvedLocation: medicalUiState.pharmacyResolvedLocation,
        pharmacyRadiusNote: medicalUiState.pharmacyRadiusNote,
        pharmacyError: medicalUiState.pharmacyError,
        pharmacyNotFoundMessage: medicalUiState.pharmacyNotFoundMessage,
        locationStatus: medicalUiState.locationStatus,
        locationError: medicalUiState.locationError,
        userCoords: medicalUiState.userCoords,
        pharmacySearchSeq: medicalUiState.pharmacySearchSeq
    };
}

function readPositionPromise(geolocation, options) {
    return new Promise((resolve, reject) => {
        geolocation.getCurrentPosition(resolve, reject, options);
    });
}

function formatGeolocationFailure(err) {
    const code = Number(err?.code || 0);
    if (code === 1) {
        return "Location permission was denied. Allow location access in browser site settings, or enter any Indian city, area, or PIN code manually below.";
    }
    if (code === 3) {
        return "Device location request timed out. Check device GPS/Wi-Fi location services or enter your city, area, or PIN code manually below.";
    }
    if (code === 2) {
        return "Current device location is unavailable. Enable device Location Services or enter your city, area, or PIN code manually below.";
    }
    const rawMsg = String(err?.message || "").trim();
    if (/secure origin|https|only secure/i.test(rawMsg)) {
        return "Device location requires HTTPS or localhost. Enter your city, area, or PIN code manually below.";
    }
    return "Unable to determine your current location. Enter your city, area, or PIN code manually below.";
}

/**
 * Resolves the device's current coordinates via the Browser Geolocation API without blocking
 * the synchronous user-click permission prompt, handling insecure origins, denial, unavailable positions, and timeouts.
 */
export async function resolveBrowserCoordinates({
    nav = typeof navigator !== "undefined" ? navigator : null,
    win = typeof window !== "undefined" ? window : null
} = {}) {
    if (win && win.isSecureContext === false) {
        return {
            coords: null,
            code: "insecure-context",
            reason: "Device location requires HTTPS or localhost. Enter your city, area, or PIN code manually below."
        };
    }

    const geolocation = nav?.geolocation;
    if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
        return {
            coords: null,
            code: "unsupported",
            reason: "Geolocation is not supported in this browser. Enter your city, area, or PIN code manually below."
        };
    }

    try {
        let pos;
        try {
            pos = await readPositionPromise(geolocation, {
                enableHighAccuracy: false,
                timeout: 12000,
                maximumAge: 120000
            });
        } catch (firstErr) {
            // Retry once with high-accuracy GPS only on transient timeout / unavailable (never re-prompt after denial).
            if (Number(firstErr?.code) === 2 || Number(firstErr?.code) === 3) {
                pos = await readPositionPromise(geolocation, {
                    enableHighAccuracy: true,
                    timeout: 12000,
                    maximumAge: 0
                });
            } else {
                throw firstErr;
            }
        }

        const lat = Number(pos?.coords?.latitude);
        const lng = Number(pos?.coords?.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return { coords: { lat, lng }, code: "ok", reason: "" };
        }
        return {
            coords: null,
            code: "invalid-coords",
            reason: "Browser returned invalid coordinates. Enter your city, area, or PIN code manually below."
        };
    } catch (err) {
        const codeNum = Number(err?.code || 0);
        const codeTag = codeNum === 1 ? "permission-denied" : codeNum === 3 ? "timeout" : codeNum === 2 ? "position-unavailable" : "error";
        return { coords: null, code: codeTag, reason: formatGeolocationFailure(err) };
    }
}

/**
 * Runs device geolocation followed by sequenced pharmacy search; never blocks manual fallback on failure.
 */
export async function executeDeviceLocationPharmacySearch({
    fallbackToProfile = false,
    profileLocation = "",
    firestorePharmacies = [],
    locateFn = resolveBrowserCoordinates,
    searchFn = searchNearbyPharmacies,
    onUpdate = null
} = {}) {
    const seq = ++medicalUiState.pharmacySearchSeq;
    medicalUiState.pharmacyLoading = true;
    medicalUiState.locationStatus = "Requesting your device location...";
    medicalUiState.locationError = "";
    medicalUiState.pharmacyError = "";
    if (typeof onUpdate === "function") onUpdate();

    const { coords, code, reason } = await locateFn();
    if (seq !== medicalUiState.pharmacySearchSeq) {
        return { stale: true, seq };
    }

    if (coords) {
        medicalUiState.userCoords = coords;
        medicalUiState.locationError = "";
        medicalUiState.locationStatus = `Using your current device location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`;
        return executeSequencedPharmacySearch({
            nextArea: "",
            coords,
            firestorePharmacies,
            clearLocationStatus: false,
            searchFn,
            onUpdate
        });
    }

    medicalUiState.pharmacyLoading = false;
    medicalUiState.locationStatus = "";
    medicalUiState.locationError = reason || "Current location is unavailable. Enter a city, town, area, or PIN code manually below.";
    if (fallbackToProfile && profileLocation) {
        return executeSequencedPharmacySearch({
            nextArea: profileLocation,
            coords: null,
            firestorePharmacies,
            clearLocationStatus: false,
            searchFn,
            onUpdate
        });
    }
    if (typeof onUpdate === "function") onUpdate();
    return { stale: false, seq, code, error: medicalUiState.locationError };
}

/**
 * Runs a pharmacy search guarded by a shared monotonic `pharmacySearchSeq` across both
 * Medical Home and Nearby Pharmacies views so older in-flight responses never overwrite newer searches.
 */
export async function executeSequencedPharmacySearch({
    nextArea = "",
    coords = null,
    firestorePharmacies = [],
    clearLocationStatus = false,
    searchFn = searchNearbyPharmacies,
    onUpdate = null
} = {}) {
    const seq = ++medicalUiState.pharmacySearchSeq;
    medicalUiState.pharmacyArea = nextArea;
    medicalUiState.pharmacyLoading = true;
    medicalUiState.pharmacySearched = true;
    medicalUiState.pharmacyRadiusNote = "";
    medicalUiState.pharmacyError = "";
    medicalUiState.pharmacyNotFoundMessage = "";
    if (clearLocationStatus) {
        medicalUiState.locationStatus = "";
        medicalUiState.locationError = "";
    }
    if (typeof onUpdate === "function") onUpdate();

    try {
        const result = await searchFn({
            areaQuery: nextArea,
            userCoords: nextArea ? null : coords,
            firestorePharmacies
        });
        if (seq !== medicalUiState.pharmacySearchSeq) {
            return { stale: true, seq };
        }
        medicalUiState.pharmacyLoading = false;
        medicalUiState.pharmacyResults = result?.items || [];
        medicalUiState.pharmacyResolvedLocation = result?.resolvedLocation || null;
        medicalUiState.pharmacyRadiusNote = result?.radiusNote || "";
        medicalUiState.pharmacyError = result?.error || "";
        medicalUiState.pharmacyNotFoundMessage = result?.notFoundMessage || "";
        if (typeof onUpdate === "function") onUpdate();
        return { stale: false, seq, result };
    } catch (err) {
        if (seq !== medicalUiState.pharmacySearchSeq) {
            return { stale: true, seq };
        }
        medicalUiState.pharmacyLoading = false;
        medicalUiState.pharmacyResults = [];
        medicalUiState.pharmacyError = err?.message || "Unable to complete nearby pharmacy search.";
        if (typeof onUpdate === "function") onUpdate();
        return { stale: false, seq, error: medicalUiState.pharmacyError };
    }
}

function renderMedicalFirestoreErrorBanner(med) {
    const errors = Object.entries(med?.errors || {});
    if (!errors.length) return "";
    const hasPerm = errors.some(([, err]) => err?.code === "permission-denied" || /permission/i.test(err?.message || ""));
    return `
        <div class="form-error-banner" role="alert">
            ${hasPerm
            ? "Firestore permissions for Medical Assistance collections are not deployed on your Firebase project yet. Deploy the updated firestore.rules (firebase deploy --only firestore:rules) to enable saving and reading Medical data."
            : `Some Medical data could not load (${escapeHtml(errors.map(([k]) => k).join(", "))}).`}
        </div>
    `;
}

function renderEmergencyAlertBox() {
    return `
        <div class="medical-emergency-banner" role="alert">
            <strong>🚨 Emergency Notice (India: 112 / 108)</strong>
            <p>${escapeHtml(MEDICAL_EMERGENCY_MESSAGE)}</p>
        </div>
    `;
}

function renderPharmacyCard(pharmacy, availability = [], medicineFilter = "") {
    const isExternalDirectory = pharmacy.source === "OpenStreetMap" || pharmacy.source === "Google Places";
    const confirmedItems = isExternalDirectory
        ? []
        : getConfirmedAvailabilityForPharmacy(availability, pharmacy.id, medicineFilter);
    const telHref = sanitizeTelHref(pharmacy.phone);
    const mapLocationUrl = buildPharmacyMapLocationUrl(pharmacy);
    const mapsUrl = buildPharmacyMapsUrl(pharmacy);
    const addressDisplay =
        pharmacy.address ||
        [pharmacy.area, pharmacy.city, pharmacy.pincode].filter(Boolean).join(", ") ||
        "Address not listed in directory";

    return `
        <article class="medical-pharmacy-card">
            <div class="medical-pharmacy-head">
                <div>
                    <h4>${escapeHtml(pharmacy.name || "Pharmacy")}</h4>
                    <p class="medical-muted">${escapeHtml(addressDisplay)}</p>
                </div>
                <div class="medical-pharmacy-badges">
                    ${pharmacy.distanceKm !== null && pharmacy.distanceKm !== undefined ? `<span class="pill pill-cat">${escapeHtml(String(pharmacy.distanceKm))} km away</span>` : ""}
                    <span class="pill ${isExternalDirectory ? "pill-topic" : "pill-sent"}">${pharmacy.source === "Google Places" ? "Google Places" : isExternalDirectory ? "Map Directory" : "Verified Store"}</span>
                </div>
            </div>
            <div class="medical-pharmacy-meta">
                <span>📞 ${escapeHtml(pharmacy.phone || "Phone not listed")}</span>
                ${pharmacy.pincode ? `<span>📮 Pincode: ${escapeHtml(pharmacy.pincode)}</span>` : ""}
                ${pharmacy.hours ? `<span>🕒 ${escapeHtml(pharmacy.hours)}</span>` : ""}
            </div>
            <div class="medical-availability-box">
                <strong>${isExternalDirectory ? "Stock Confirmation" : "Confirmed Medicine Availability"}</strong>
                ${isExternalDirectory
            ? `<p class="medical-muted">Live ${escapeHtml(pharmacy.source || "directory")} medical store listing. Medicine availability is not tracked here—call the pharmacy directly to confirm stock.</p>`
            : confirmedItems.length
                ? `<div class="medical-chip-row">${confirmedItems.map((item) => `<span class="pill pill-active">${escapeHtml(item.medicineName)} (Confirmed)</span>`).join("")}</div>`
                : `<p class="medical-muted">No pharmacy-confirmed availability listed${medicineFilter ? ` for "${escapeHtml(medicineFilter)}"` : ""}. Call the pharmacy to confirm stock before visiting.</p>`}
            </div>
            <div class="medical-card-actions">
                ${telHref
            ? `<a class="btn btn-sm btn-medical" href="${escapeHtml(telHref)}">📞 Call Pharmacy</a>`
            : `<button type="button" class="btn btn-sm btn-outline" disabled>No Phone Listed</button>`}
                <a class="btn btn-sm btn-outline" href="${escapeHtml(mapLocationUrl)}" target="_blank" rel="noopener noreferrer">📍 Map</a>
                <a class="btn btn-sm btn-outline" href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">🗺️ Directions</a>
            </div>
        </article>
    `;
}

function renderEmptyPharmaciesNotice(areaFilter = "", userCoords = null, customMessage = "") {
    const mapsSearchUrl = buildPharmacySearchMapsUrl({ areaQuery: areaFilter, userCoords });
    const title = customMessage
        ? customMessage
        : areaFilter || userCoords
            ? `No nearby pharmacies found${areaFilter ? ` for "${areaFilter}"` : ""}.`
            : "Find nearby medical stores";
    const subtitle = areaFilter || userCoords
        ? "No matching medical stores were returned for this search. You can enter a different city, area, or PIN code above, or search on Google Maps below."
        : "Click Use Current Location or enter any city, town, village, area, or 6-digit PIN code in India to search nearby medical stores.";
    return `
        <div class="empty-state">
            <div class="empty-state-icon">🏥</div>
            <h4>${escapeHtml(title)}</h4>
            <p>${escapeHtml(subtitle)}</p>
            <div style="margin-top:12px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                <a class="btn btn-sm btn-outline" href="${escapeHtml(mapsSearchUrl)}" target="_blank" rel="noopener noreferrer">🗺️ Search Pharmacies on Google Maps ↗</a>
            </div>
        </div>
    `;
}

// Note: resolveBrowserCoordinates was moved above executeSequencedPharmacySearch for clean unit testability.

export function getMedicalUrgentState() {
    return {
        urgentMedicine: medicalUiState.urgentMedicine,
        urgentArea: medicalUiState.urgentArea,
        urgentSearched: medicalUiState.urgentSearched,
        urgentLoading: medicalUiState.urgentLoading,
        urgentError: medicalUiState.urgentError,
        urgentNote: medicalUiState.urgentNote,
        urgentDrugResults: [...medicalUiState.urgentDrugResults],
        urgentOsmPharmacies: [...medicalUiState.urgentOsmPharmacies],
        urgentResolvedLocation: medicalUiState.urgentResolvedLocation,
        urgentPharmacyError: medicalUiState.urgentPharmacyError,
        urgentNotFoundMessage: medicalUiState.urgentNotFoundMessage,
        locationStatus: medicalUiState.locationStatus,
        locationError: medicalUiState.locationError,
        userCoords: medicalUiState.userCoords,
        urgentSearchSeq: medicalUiState.urgentSearchSeq
    };
}

/**
 * Executes a sequenced Urgent Medicine Availability lookup combining optional medicine info
 * with area/PIN or device-coordinate pharmacy search.
 */
export async function executeUrgentAvailabilitySearch({
    medQuery = "",
    areaQuery = "",
    coords = null,
    clearLocationStatus = false,
    firestorePharmacies = [],
    onRecordSearch = null,
    searchMedicineFn = searchMedicineInfo,
    searchPharmaciesFn = searchNearbyPharmacies,
    onUpdate = null
} = {}) {
    const cleanedMed = String(medQuery || "").trim();
    const cleanedArea = String(areaQuery || "").trim();
    const seq = ++medicalUiState.urgentSearchSeq;

    medicalUiState.urgentMedicine = cleanedMed;
    medicalUiState.urgentArea = cleanedArea;
    medicalUiState.urgentSearched = true;
    medicalUiState.urgentLoading = true;
    medicalUiState.urgentError = "";
    medicalUiState.urgentNote = "";
    medicalUiState.urgentPharmacyError = "";
    medicalUiState.urgentNotFoundMessage = "";
    medicalUiState.urgentResolvedLocation = null;
    medicalUiState.urgentOsmPharmacies = [];
    if (clearLocationStatus) {
        medicalUiState.locationStatus = "";
        medicalUiState.locationError = "";
    }
    if (typeof onUpdate === "function") onUpdate();

    if (cleanedMed && typeof onRecordSearch === "function") {
        onRecordSearch(cleanedMed);
    }

    try {
        const [medOutcome, pharmacyLookup] = await Promise.all([
            cleanedMed
                ? searchMedicineFn(cleanedMed, "all")
                : Promise.resolve({ items: [], error: "", note: "" }),
            cleanedArea || coords
                ? searchPharmaciesFn({
                      areaQuery: cleanedArea,
                      userCoords: cleanedArea ? null : coords,
                      firestorePharmacies
                  })
                : Promise.resolve({
                      items: [],
                      resolvedLocation: null,
                      error: "",
                      notFoundMessage: ""
                  })
        ]);
        if (seq !== medicalUiState.urgentSearchSeq) {
            return { stale: true, seq };
        }
        medicalUiState.urgentLoading = false;
        medicalUiState.urgentDrugResults = medOutcome?.items || [];
        medicalUiState.urgentError = medOutcome?.error || "";
        medicalUiState.urgentNote = medOutcome?.note || "";
        medicalUiState.urgentOsmPharmacies = (pharmacyLookup?.items || []).filter(
            (p) => p.source !== "Firestore Verified"
        );
        medicalUiState.urgentResolvedLocation = pharmacyLookup?.resolvedLocation || null;
        medicalUiState.urgentPharmacyError = pharmacyLookup?.error || "";
        medicalUiState.urgentNotFoundMessage = pharmacyLookup?.notFoundMessage || "";
        if (typeof onUpdate === "function") onUpdate();
        return { stale: false, seq, medOutcome, pharmacyLookup };
    } catch (err) {
        if (seq !== medicalUiState.urgentSearchSeq) {
            return { stale: true, seq };
        }
        medicalUiState.urgentLoading = false;
        medicalUiState.urgentPharmacyError = err?.message || "Unable to complete urgent pharmacy search.";
        if (typeof onUpdate === "function") onUpdate();
        return { stale: false, seq, error: medicalUiState.urgentPharmacyError };
    }
}

/**
 * Resolves device coordinates via `resolveBrowserCoordinates` and triggers Urgent Medicine Availability search.
 * Leaves manual location search usable if permission is denied or coordinates are unavailable.
 */
export async function executeUrgentDeviceLocationSearch({
    medQuery = "",
    firestorePharmacies = [],
    onRecordSearch = null,
    locateFn = resolveBrowserCoordinates,
    searchMedicineFn = searchMedicineInfo,
    searchPharmaciesFn = searchNearbyPharmacies,
    onUpdate = null
} = {}) {
    const seq = ++medicalUiState.urgentSearchSeq;
    medicalUiState.urgentLoading = true;
    medicalUiState.locationStatus = "Requesting your device location...";
    medicalUiState.locationError = "";
    medicalUiState.urgentPharmacyError = "";
    if (typeof onUpdate === "function") onUpdate();

    const { coords, code, reason } = await locateFn();
    if (seq !== medicalUiState.urgentSearchSeq) {
        return { stale: true, seq };
    }

    if (coords) {
        medicalUiState.userCoords = coords;
        medicalUiState.locationError = "";
        medicalUiState.locationStatus = `Using your current device location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`;
        return executeUrgentAvailabilitySearch({
            medQuery,
            areaQuery: "",
            coords,
            clearLocationStatus: false,
            firestorePharmacies,
            onRecordSearch,
            searchMedicineFn,
            searchPharmaciesFn,
            onUpdate
        });
    }

    medicalUiState.urgentLoading = false;
    medicalUiState.locationStatus = "";
    medicalUiState.locationError =
        reason || "Current location is unavailable. Enter a city, town, area, or PIN code manually below.";
    if (typeof onUpdate === "function") onUpdate();
    return { stale: false, seq, code, error: medicalUiState.locationError };
}

export function renderMedicalHome(container, state, navigateTo) {
    const profile = state.profile || {};
    const med = state.medical || {};
    const reminders = med.reminders || [];
    const classified = classifyReminderSlots(reminders);
    const searches = med.searches || [];
    const unreadAlerts = (state.notifications || []).filter(
        (item) => state.readStates?.get(item.id)?.read !== true
    ).length;

    container.innerHTML = `
        <div class="medical-workspace">
            ${renderMedicalFirestoreErrorBanner(med)}
            <section class="medical-hero">
                <div>
                    <span class="medical-hero-eyebrow">MEDICAL ASSISTANCE DASHBOARD</span>
                    <h3>Welcome, ${escapeHtml(profile.name || "Medical User")}</h3>
                    <p>Search verified medicine labels, check urgent medicine availability near your location, manage your medication schedule, and track delivery requests.</p>
                    <form id="medHomeQuickSearchForm" class="medical-home-search">
                        <input type="text" id="medHomeSearchInput" maxlength="120" placeholder="Search medicine, generic, or brand name (e.g., Ibuprofen, Paracetamol)...">
                        <button type="submit" class="btn btn-medical">🔍 Find Medicine</button>
                    </form>
                </div>
                <div class="medical-hero-side">
                    <div class="medical-identity-pill">📍 ${escapeHtml(profile.location || "Location not set")}</div>
                    <div class="medical-identity-pill">📱 ${escapeHtml(profile.phone || "Phone verified")}</div>
                    <button type="button" class="btn btn-danger" id="medHomeUrgentBtn">🚨 Urgent Medicine Availability</button>
                </div>
            </section>

            <div class="kpi-grid-4">
                <div class="stat-card navy">
                    <div class="stat-top"><span class="stat-label">Today's Doses</span><span class="stat-icon-badge">💊</span></div>
                    <div class="stat-value">${classified.today.length}</div>
                    <div class="stat-foot">${classified.completed.filter((i) => i.date === getLocalDateKey()).length} taken today</div>
                </div>
                <div class="stat-card cyan">
                    <div class="stat-top"><span class="stat-label">Upcoming Today</span><span class="stat-icon-badge">⏰</span></div>
                    <div class="stat-value">${classified.upcoming.length}</div>
                    <div class="stat-foot">Scheduled reminders</div>
                </div>
                <div class="stat-card green">
                    <div class="stat-top"><span class="stat-label">Verified Pharmacies</span><span class="stat-icon-badge">🏥</span></div>
                    <div class="stat-value">${(med.pharmacies || []).length}</div>
                    <div class="stat-foot">In your directory</div>
                </div>
                <div class="stat-card amber">
                    <div class="stat-top"><span class="stat-label">Medical Alerts</span><span class="stat-icon-badge">🔔</span></div>
                    <div class="stat-value">${unreadAlerts}</div>
                    <div class="stat-foot">Unread community notices</div>
                </div>
            </div>

            <div class="charts-grid">
                <section class="card">
                    <div class="card-header">
                        <h3>💊 Today's Medicine Reminders</h3>
                        <button type="button" class="btn btn-sm btn-outline" data-med-nav="medical-reminders">Manage Schedule</button>
                    </div>
                    ${classified.today.length
            ? `<div class="medical-list">${classified.today.map((slot) => `
                            <div class="medical-slot-row">
                                <div>
                                    <strong>${escapeHtml(slot.medicineName)}</strong>
                                    <div class="medical-muted">${escapeHtml(slot.time)} · ${escapeHtml(slot.prescribedSchedule)}</div>
                                </div>
                                <div class="medical-slot-actions">
                                    <span class="pill ${slot.status === "taken" ? "pill-sent" : slot.status === "skipped" ? "pill-high" : "pill-topic"}">${escapeHtml(slot.status)}</span>
                                    ${slot.status === "pending" ? `
                                        <button type="button" class="btn btn-sm btn-success home-mark-dose" data-id="${escapeHtml(slot.reminderId)}" data-slot="${escapeHtml(slot.slotKey)}" data-status="taken">Taken</button>
                                        <button type="button" class="btn btn-sm btn-outline home-mark-dose" data-id="${escapeHtml(slot.reminderId)}" data-slot="${escapeHtml(slot.slotKey)}" data-status="skipped">Skip</button>
                                    ` : ""}
                                </div>
                            </div>
                        `).join("")}</div>`
            : `<p class="medical-muted">No reminders scheduled for today. Add your doctor-prescribed schedule under <strong>My Reminders</strong>.</p>`}
                </section>

                <section class="card">
                    <div class="card-header">
                        <h3>⏰ Upcoming Medication Schedule</h3>
                        <button type="button" class="btn btn-sm btn-outline" data-med-nav="medical-reminders">View All</button>
                    </div>
                    ${classified.upcoming.length
            ? `<div class="medical-list">${classified.upcoming.slice(0, 5).map((slot) => `
                            <div class="medical-slot-row">
                                <div>
                                    <strong>${escapeHtml(slot.medicineName)}</strong>
                                    <div class="medical-muted">${escapeHtml(slot.date)} at ${escapeHtml(slot.time)}</div>
                                </div>
                                <span class="pill pill-cat">${escapeHtml(slot.prescribedSchedule)}</span>
                            </div>
                        `).join("")}</div>`
            : `<p class="medical-muted">No upcoming doses queued.</p>`}
                </section>
            </div>

            <section class="card">
                <div class="card-header">
                    <div>
                        <h3>🔎 Recent Medicine Searches</h3>
                        <p class="medical-muted">Quickly reopen your previous medicine lookups or check urgent availability.</p>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger" data-med-nav="medical-search">Urgent Availability</button>
                </div>
                ${searches.length
            ? `<div class="medical-chip-row">${searches.map((s) => `
                        <button type="button" class="template-chip home-recent-search" data-query="${escapeHtml(s.query)}">💊 ${escapeHtml(s.query)}</button>
                    `).join("")}</div>`
            : `<p class="medical-muted">Your recent medicine lookups will appear here for quick access.</p>`}
                <div class="medical-disclaimer-box" style="margin-top:16px;">${escapeHtml(MEDICAL_DISCLAIMER)}</div>
            </section>
        </div>
    `;

    container.querySelector("#medHomeQuickSearchForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const q = container.querySelector("#medHomeSearchInput").value.trim();
        if (!q) {
            showToast("Enter a medicine name to search.", "warning");
            return;
        }
        medicalUiState.searchQuery = q;
        medicalUiState.searchType = "all";
        medicalUiState.urgentMode = false;
        navigateTo("medical-search");
    });

    container.querySelector("#medHomeUrgentBtn")?.addEventListener("click", () => {
        medicalUiState.urgentMode = true;
        navigateTo("medical-search");
    });

    container.querySelectorAll("[data-med-nav]").forEach((btn) => {
        btn.addEventListener("click", () => navigateTo(btn.dataset.medNav));
    });

    container.querySelectorAll(".home-recent-search").forEach((btn) => {
        btn.addEventListener("click", () => {
            medicalUiState.searchQuery = btn.dataset.query;
            medicalUiState.searchType = "all";
            navigateTo("medical-search");
        });
    });

    container.querySelectorAll(".home-mark-dose").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const reminder = reminders.find((r) => r.id === btn.dataset.id);
            if (!reminder) return;
            btn.disabled = true;
            try {
                await markReminderDoseStatus(reminder, btn.dataset.slot, btn.dataset.status);
                showToast(`Marked ${reminder.medicineName} as ${btn.dataset.status}.`, "success");
            } catch (err) {
                console.error(err);
                showToast("Could not update reminder status.", "error");
                btn.disabled = false;
            }
        });
    });
}

export function renderMedicalSearch(container, state) {
    const med = state.medical || {};
    const effectiveUrgentArea = medicalUiState.userCoords
        ? medicalUiState.urgentArea
        : medicalUiState.urgentArea || state.profile?.location || "";
    const firestoreUrgentMatches = matchUrgentPharmacies(med.pharmacies || [], med.availability || [], {
        areaQuery: effectiveUrgentArea,
        medicineQuery: medicalUiState.urgentMedicine,
        userCoords: effectiveUrgentArea ? null : medicalUiState.userCoords
    });
    const firestoreUrgentIds = new Set(firestoreUrgentMatches.map((p) => p.id));
    const urgentMatches = [
        ...firestoreUrgentMatches,
        ...(medicalUiState.urgentOsmPharmacies || []).filter((p) => !firestoreUrgentIds.has(p.id))
    ];
    const urgentMapsUrl = buildPharmacySearchMapsUrl({
        areaQuery: effectiveUrgentArea,
        userCoords: medicalUiState.urgentResolvedLocation || medicalUiState.userCoords
    });

    const renderOptionalSection = (label, value, fallback = "", note = "") => {
        const text = String(value || "").trim();
        if (!text && !fallback) return "";
        const display = text || fallback;
        return `
            <div class="medical-drug-section">
                <strong>${escapeHtml(label)}</strong>
                ${note ? `<small class="medical-drug-section-note">${escapeHtml(note)}</small>` : ""}
                <p${!text ? ' class="medical-muted"' : ""}>${escapeHtml(display)}</p>
            </div>
        `;
    };

    const renderDrugCards = (items) => `
        <div class="medical-results-grid">${items.map((item) => {
        const isIndianSource = item.sourceOrigin === "Indian";
        const countryLabel = item.country || (isIndianSource ? "India" : "United States");
        const notAvailable = "Verified information for this medicine is currently unavailable.";
        return `
            <article class="card medical-drug-card">
                <div class="card-header">
                    <div>
                        <h3>${escapeHtml(item.medicineName)}</h3>
                        <p class="medical-muted">Brand: <strong>${escapeHtml(item.brandName)}</strong> · Generic: <strong>${escapeHtml(item.genericName)}</strong></p>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                        <span class="pill ${isIndianSource ? "pill-sent" : "pill-topic"}">${isIndianSource ? `🇮🇳 ${escapeHtml(countryLabel)} · Indian Verified Source` : `🌐 ${escapeHtml(countryLabel)} · International Source`}</span>
                        ${item.isVerifiedGenericAlternative ? `<span class="pill pill-active">Verified Generic Alternative</span>` : ""}
                        <span class="pill pill-cat">${escapeHtml(item.category)}</span>
                    </div>
                </div>
                <div class="medical-drug-fields">
                    ${renderOptionalSection("Composition / Active Ingredients (Salt Composition)", item.saltComposition || item.composition, notAvailable)}
                    ${renderOptionalSection("Strength & Dosage Form", item.strengthAndForm, notAvailable)}
                    ${renderOptionalSection("Uses / Approved Indications", item.uses || item.purpose, notAvailable)}
                    ${renderOptionalSection("Simple-Language Summary (Verified Data Only)", item.simpleExplanation, notAvailable)}
                    ${renderOptionalSection("How It Works", item.howItWorks, notAvailable)}
                    ${renderOptionalSection("Manufacturer", item.manufacturer, notAvailable)}
                    ${renderOptionalSection("Warnings & Contraindications (Precautions)", item.importantPrecautions || item.warningsAndContraindications || item.precautions, notAvailable)}
                    ${renderOptionalSection("Side Effects / Adverse Reactions", item.sideEffects, notAvailable)}
                    ${renderOptionalSection("Drug Interactions", item.drugInteractions, notAvailable)}
                    ${renderOptionalSection("Prescription Classification", item.prescriptionClassification, notAvailable)}
                    ${renderOptionalSection("Route of Administration", item.route)}
                    ${renderOptionalSection(
                        "Official Label Directions (Reference Only)",
                        item.officialDirections,
                        notAvailable,
                        "Manufacturer label directions only—not personal dosage advice. Never calculate, prescribe, or change your dose without consulting a doctor or pharmacist."
                    )}
                    ${renderOptionalSection("Storage Information", item.storage, notAvailable)}
                </div>
                <div class="medical-card-footer">
                    <small class="medical-muted">Country: <strong>${escapeHtml(countryLabel)}</strong> · Source of information: <strong>${escapeHtml(item.source)}</strong>${item.regulatoryNote ? ` · ${escapeHtml(item.regulatoryNote)}` : ""}</small>
                    ${item.referenceUrl ? `<a class="link-btn" href="${escapeHtml(item.referenceUrl)}" target="_blank" rel="noopener noreferrer">${item.splSetId ? "Official DailyMed Drug Label ↗" : "Official Drug Reference ↗"}</a>` : ""}
                </div>
            </article>
        `;
    }).join("")}</div>`;

    const indianConfigNote = medicalUiState.indianSourcesStatus && !medicalUiState.indianSourcesStatus.abdmDrugRegistry?.configured && !medicalUiState.indianSourcesStatus.nrcesDisb?.configured && !medicalUiState.indianSourcesStatus.indianDataset?.configured
        ? `<div class="medical-status-note">Indian official registries (ABDM Drug Registry, NRCeS DISB, CDSCO) are not yet configured with API credentials in backend env; showing verified international OpenFDA & RxNorm results where exact brand or generic matches.</div>`
        : "";

    const resultsHtml = medicalUiState.searchLoading
        ? `<div class="card"><p class="medical-muted">Searching verified Indian and international drug references...</p></div>`
        : medicalUiState.searchError
            ? `<div class="card">${indianConfigNote}<div class="form-error-banner">${escapeHtml(medicalUiState.searchError)}</div></div>`
            : medicalUiState.searchResults.length
                ? `${indianConfigNote}${medicalUiState.searchNote ? `<div class="medical-disclaimer-box">${escapeHtml(medicalUiState.searchNote)}</div>` : ""}<div class="medical-disclaimer-box">${escapeHtml(MEDICINE_REGULATORY_DISCLAIMER)}</div>${renderDrugCards(medicalUiState.searchResults)}`
                : `<div class="card"><p class="medical-muted">Enter an Indian or international brand name, generic salt, composition, manufacturer, or category above to view verified drug details.</p></div>`;

    const urgentResultsHtml = medicalUiState.urgentLoading
        ? `<p class="medical-muted">Searching medicine details and matching pharmacies...</p>`
        : !medicalUiState.urgentSearched
            ? `<p class="medical-muted">Enter a required medicine name and area/pincode above, then click <strong>Search Urgent Availability</strong>.</p>`
            : `
            <div style="display:flex;flex-direction:column;gap:14px;">
                ${medicalUiState.urgentNote ? `<div class="medical-disclaimer-box">${escapeHtml(medicalUiState.urgentNote)}</div>` : ""}
                ${medicalUiState.urgentError
                ? `<div class="form-error-banner">${escapeHtml(medicalUiState.urgentError)}</div>`
                : medicalUiState.urgentDrugResults.length
                    ? `<div><h4 style="margin-bottom:8px;color:#172554;">Verified Medicine Reference (${medicalUiState.urgentDrugResults.length})</h4>${renderDrugCards(medicalUiState.urgentDrugResults.slice(0, 2))}</div>`
                    : ""}
                <div>
                    <div class="card-header" style="margin-bottom:8px;">
                        <div>
                            <h4>Matching Pharmacies${effectiveUrgentArea ? ` near "${escapeHtml(effectiveUrgentArea)}"` : ""} (${urgentMatches.length})</h4>
                            ${medicalUiState.urgentResolvedLocation?.label
                ? `<p class="medical-muted">Location matched: <strong>${escapeHtml(medicalUiState.urgentResolvedLocation.label)}</strong></p>`
                : ""}
                        </div>
                        <a class="btn btn-sm btn-outline" href="${escapeHtml(urgentMapsUrl)}" target="_blank" rel="noopener noreferrer">🗺️ Find Pharmacies on Maps ↗</a>
                    </div>
                    ${medicalUiState.urgentPharmacyError ? `<div class="form-error-banner" style="margin-bottom:10px;">${escapeHtml(medicalUiState.urgentPharmacyError)}</div>` : ""}
                    ${urgentMatches.length
                ? `<div class="medical-list">${urgentMatches.map((p) => renderPharmacyCard(p, med.availability || [], medicalUiState.urgentMedicine)).join("")}</div>`
                : renderEmptyPharmaciesNotice(effectiveUrgentArea, medicalUiState.urgentResolvedLocation || medicalUiState.userCoords, medicalUiState.urgentNotFoundMessage)}
                </div>
            </div>
        `;

    container.innerHTML = `
        <div class="medical-workspace">
            ${renderMedicalFirestoreErrorBanner(med)}

            <section class="card">
                <div class="card-header">
                    <div>
                        <h3>🔍 Medicine Information Search</h3>
                        <p class="medical-muted">Search by medicine name, generic name, brand name, or therapeutic category.</p>
                    </div>
                    <button type="button" class="btn btn-sm ${medicalUiState.urgentMode ? "btn-danger" : "btn-outline"}" id="toggleUrgentPanelBtn">
                        🚨 Urgent Medicine Search
                    </button>
                </div>

                <form id="medSearchForm" class="medical-search-form" data-busy="${medicalUiState.searchLoading ? "true" : "false"}">
                    <div class="form-grid-3">
                        <div class="form-group">
                            <label for="medSearchQuery">Medicine / Brand / Salt / Composition / Manufacturer</label>
                            <input type="text" id="medSearchQuery" required maxlength="120" value="${escapeHtml(medicalUiState.searchQuery)}" placeholder="e.g., Dolo 650, Crocin, Pan 40, Pantakind, Paracetamol, Amoxicillin, Metformin">
                        </div>
                        <div class="form-group">
                            <label for="medSearchType">Search By</label>
                            <select id="medSearchType">
                                <option value="all" ${medicalUiState.searchType === "all" ? "selected" : ""}>All (Indian / International Names, Salts, Manufacturers)</option>
                                <option value="brand" ${medicalUiState.searchType === "brand" ? "selected" : ""}>Brand Name (Indian / International)</option>
                                <option value="generic" ${medicalUiState.searchType === "generic" ? "selected" : ""}>Generic Name / Active Ingredient (Salt)</option>
                                <option value="manufacturer" ${medicalUiState.searchType === "manufacturer" ? "selected" : ""}>Manufacturer</option>
                                <option value="category" ${medicalUiState.searchType === "category" ? "selected" : ""}>Medicine Category</option>
                            </select>
                        </div>
                        <div class="form-group" style="display:flex;align-items:flex-end;">
                            <button type="submit" class="btn btn-medical btn-full" id="medSearchSubmitBtn" ${medicalUiState.searchLoading ? "disabled" : ""}>
                                ${medicalUiState.searchLoading ? "Searching..." : "Search Medicine"}
                            </button>
                        </div>
                    </div>
                </form>

                <div class="medical-disclaimer-box">${escapeHtml(MEDICAL_DISCLAIMER)} ${escapeHtml(MEDICINE_REGULATORY_DISCLAIMER)}</div>
            </section>

            <section class="card medical-urgent-card ${medicalUiState.urgentMode ? "" : "hidden"}" id="urgentSearchCard">
                <div class="card-header">
                    <div>
                        <h3>🚨 Urgent Medicine Availability</h3>
                        <p class="medical-muted">Search for a medicine and locate nearby medical stores by city, town, village, PIN code, or device location.</p>
                    </div>
                    <button type="button" class="btn btn-sm btn-medical" id="urgentUseLocationBtn" ${medicalUiState.urgentLoading ? "disabled" : ""}>📍 Use Current Location</button>
                </div>
                <div class="medical-urgent-warning">
                    <strong>Important:</strong> Medicine availability must be confirmed by calling the pharmacy directly. SmartNotify does not provide emergency medical treatment.
                </div>
                <div class="form-group" style="margin:12px 0;">
                    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:#991b1b;">
                        <input type="checkbox" id="urgentLifeThreateningToggle" style="width:auto;height:auto;" ${medicalUiState.urgentEmergencyFlag ? "checked" : ""}>
                        This involves a life-threatening emergency (chest pain, breathing difficulty, severe bleeding, unconsciousness)
                    </label>
                </div>
                ${medicalUiState.urgentEmergencyFlag ? renderEmergencyAlertBox() : ""}
                ${medicalUiState.locationStatus ? `<p class="medical-status-note">${escapeHtml(medicalUiState.locationStatus)}</p>` : ""}
                ${medicalUiState.locationError ? `<div class="form-error-banner" style="margin-bottom:12px;">${escapeHtml(medicalUiState.locationError)}</div>` : ""}
                <form id="urgentMedicineForm" class="form-grid-3" data-busy="${medicalUiState.urgentLoading ? "true" : "false"}">
                    <div class="form-group">
                        <label for="urgentMedInput">Medicine Name</label>
                        <input type="text" id="urgentMedInput" maxlength="120" value="${escapeHtml(medicalUiState.urgentMedicine)}" placeholder="e.g., Paracetamol, Insulin, Epinephrine">
                    </div>
                    <div class="form-group">
                        <label for="urgentAreaInput">Location (City, Town, Village, or PIN Code)</label>
                        <input type="text" id="urgentAreaInput" maxlength="120" value="${escapeHtml(effectiveUrgentArea)}" placeholder="e.g., Gokak, Belagavi, Mysuru, or 591307">
                    </div>
                    <div class="form-group" style="display:flex;align-items:flex-end;gap:8px;">
                        <button type="submit" class="btn btn-danger btn-full" id="urgentSearchSubmitBtn" ${medicalUiState.urgentLoading ? "disabled" : ""}>
                            ${medicalUiState.urgentLoading ? "Searching..." : "Search Urgent Availability"}
                        </button>
                    </div>
                </form>
                <div style="margin-top:14px;">
                    ${urgentResultsHtml}
                </div>
            </section>

            ${resultsHtml}
        </div>
    `;

    const runSearch = async () => {
        const q = container.querySelector("#medSearchQuery")?.value.trim();
        const type = container.querySelector("#medSearchType")?.value || "all";
        if (!q) return;
        medicalUiState.searchQuery = q;
        medicalUiState.searchType = type;
        medicalUiState.searchLoading = true;
        medicalUiState.searchError = "";
        medicalUiState.searchNote = "";
        renderMedicalSearch(container, state);

        recordMedicineSearch(state.profile.uid, q, type).catch(() => { });
        const response = await searchMedicineInfo(q, type);
        medicalUiState.searchLoading = false;
        medicalUiState.searchResults = response.items || [];
        medicalUiState.searchError = response.error || "";
        medicalUiState.searchNote = response.note || "";
        medicalUiState.searchProvider = response.provider || "";
        medicalUiState.searchSourceOrigin = response.sourceOrigin || "";
        medicalUiState.indianSourcesStatus = response.indianSourcesStatus || null;
        renderMedicalSearch(container, state);
    };

    container.querySelector("#medSearchForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        runSearch();
    });

    container.querySelector("#toggleUrgentPanelBtn")?.addEventListener("click", () => {
        medicalUiState.urgentMode = !medicalUiState.urgentMode;
        renderMedicalSearch(container, state);
    });

    container.querySelector("#urgentLifeThreateningToggle")?.addEventListener("change", (e) => {
        medicalUiState.urgentEmergencyFlag = e.target.checked;
        renderMedicalSearch(container, state);
    });

    container.querySelector("#urgentMedInput")?.addEventListener("input", (e) => {
        medicalUiState.urgentMedicine = e.target.value;
    });

    container.querySelector("#urgentAreaInput")?.addEventListener("input", (e) => {
        medicalUiState.urgentArea = e.target.value;
    });

    container.querySelector("#urgentUseLocationBtn")?.addEventListener("click", () => {
        const currentMed = container.querySelector("#urgentMedInput")?.value.trim() || "";
        executeUrgentDeviceLocationSearch({
            medQuery: currentMed,
            firestorePharmacies: med.pharmacies || [],
            onRecordSearch: (q) => recordMedicineSearch(state.profile.uid, q, "urgent").catch(() => { }),
            onUpdate: () => renderMedicalSearch(container, state)
        });
    });

    container.querySelector("#urgentMedicineForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const medQuery = container.querySelector("#urgentMedInput").value.trim();
        const areaQuery = container.querySelector("#urgentAreaInput").value.trim();
        const resolvedArea = areaQuery || (!medicalUiState.userCoords ? state.profile?.location || "" : "");
        if (!medQuery && !resolvedArea && !medicalUiState.userCoords) {
            showToast("Enter a medicine name or location to search.", "warning");
            return;
        }
        executeUrgentAvailabilitySearch({
            medQuery,
            areaQuery: resolvedArea,
            coords: resolvedArea ? null : medicalUiState.userCoords,
            clearLocationStatus: Boolean(resolvedArea),
            firestorePharmacies: med.pharmacies || [],
            onRecordSearch: (q) => recordMedicineSearch(state.profile.uid, q, "urgent").catch(() => { }),
            onUpdate: () => renderMedicalSearch(container, state)
        });
    });

    if (medicalUiState.searchQuery && !medicalUiState.searchLoading && !medicalUiState.searchResults.length && !medicalUiState.searchError) {
        runSearch();
    }
}

export function renderMedicalReminders(container, state) {
    const med = state.medical || {};
    const reminders = med.reminders || [];
    const classified = classifyReminderSlots(reminders);
    const editItem = medicalUiState.editReminderId
        ? reminders.find((r) => r.id === medicalUiState.editReminderId)
        : null;
    const today = getLocalDateKey();
    const permission = "Notification" in window ? Notification.permission : "unsupported";
    const tabItems = classified[medicalUiState.reminderTab] || classified.today;

    container.innerHTML = `
        <div class="medical-workspace">
            ${renderMedicalFirestoreErrorBanner(med)}
            <section class="card">
                <div class="card-header">
                    <div>
                        <h3>⏰ Medication Schedule &amp; Reminders</h3>
                        <p class="medical-muted">Enter the exact schedule provided by your doctor or pharmacist.</p>
                    </div>
                    <button type="button" class="btn btn-sm ${permission === "granted" ? "btn-outline" : "btn-medical"}" id="remEnablePushBtn">
                        ${permission === "granted" ? "🔔 Browser Alerts Active" : "🔔 Enable Browser Reminders"}
                    </button>
                </div>

                <form id="medicationReminderForm">
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="remMedicineName">Medicine Name <span class="required">*</span></label>
                            <input type="text" id="remMedicineName" required maxlength="160" value="${escapeHtml(editItem?.medicineName || "")}" placeholder="e.g., Metformin 500mg">
                        </div>
                        <div class="form-group">
                            <label for="remPrescribedSchedule">Doctor / Pharmacist Schedule <span class="required">*</span></label>
                            <input type="text" id="remPrescribedSchedule" required maxlength="200" value="${escapeHtml(editItem?.prescribedSchedule || "")}" placeholder="e.g., Twice daily after meals">
                        </div>
                    </div>
                    <div class="form-grid-3">
                        <div class="form-group">
                            <label for="remTimes">Reminder Times (24h HH:MM, comma-separated) <span class="required">*</span></label>
                            <input type="text" id="remTimes" required value="${escapeHtml((editItem?.times || ["08:00", "20:00"]).join(", "))}" placeholder="08:00, 20:00">
                        </div>
                        <div class="form-group">
                            <label for="remStartDate">Start Date <span class="required">*</span></label>
                            <input type="date" id="remStartDate" required value="${escapeHtml(editItem?.startDate || today)}">
                        </div>
                        <div class="form-group">
                            <label for="remEndDate">End Date <span class="required">*</span></label>
                            <input type="date" id="remEndDate" required value="${escapeHtml(editItem?.endDate || today)}">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="remInstructions">Optional Instructions</label>
                        <textarea id="remInstructions" rows="2" maxlength="500" placeholder="e.g., Take with a full glass of water">${escapeHtml(editItem?.instructions || "")}</textarea>
                    </div>
                    <div class="modal-actions">
                        ${editItem ? `<button type="button" class="btn btn-outline" id="cancelRemEditBtn">Cancel Edit</button>` : ""}
                        <button type="submit" class="btn btn-medical" id="saveReminderBtn">
                            ${editItem ? "Save Reminder Changes" : "Add Medicine Reminder"}
                        </button>
                    </div>
                </form>
            </section>

            <section class="card">
                <div class="card-header">
                    <h3>Your Reminder Timeline</h3>
                    <div class="medical-tab-group" role="tablist">
                        <button type="button" class="btn btn-sm ${medicalUiState.reminderTab === "today" ? "btn-medical" : "btn-outline"}" data-rem-tab="today">Today (${classified.today.length})</button>
                        <button type="button" class="btn btn-sm ${medicalUiState.reminderTab === "upcoming" ? "btn-medical" : "btn-outline"}" data-rem-tab="upcoming">Upcoming (${classified.upcoming.length})</button>
                        <button type="button" class="btn btn-sm ${medicalUiState.reminderTab === "completed" ? "btn-medical" : "btn-outline"}" data-rem-tab="completed">Completed (${classified.completed.length})</button>
                        <button type="button" class="btn btn-sm ${medicalUiState.reminderTab === "missed" ? "btn-medical" : "btn-outline"}" data-rem-tab="missed">Missed (${classified.missed.length})</button>
                    </div>
                </div>

                ${tabItems.length
            ? `<div class="medical-list">${tabItems.map((slot) => `
                        <div class="medical-slot-row">
                            <div>
                                <strong>${escapeHtml(slot.medicineName)}</strong>
                                <div class="medical-muted">${escapeHtml(slot.date)} · ${escapeHtml(slot.time)} · ${escapeHtml(slot.prescribedSchedule)}</div>
                                ${slot.instructions ? `<div class="medical-muted">Note: ${escapeHtml(slot.instructions)}</div>` : ""}
                            </div>
                            <div class="medical-slot-actions">
                                <span class="pill ${slot.status === "taken" ? "pill-sent" : slot.status === "skipped" || slot.status === "missed" ? "pill-high" : "pill-topic"}">${escapeHtml(slot.status)}</span>
                                <button type="button" class="btn btn-sm btn-success mark-dose-btn" data-id="${escapeHtml(slot.reminderId)}" data-slot="${escapeHtml(slot.slotKey)}" data-status="taken">Taken</button>
                                <button type="button" class="btn btn-sm btn-outline mark-dose-btn" data-id="${escapeHtml(slot.reminderId)}" data-slot="${escapeHtml(slot.slotKey)}" data-status="skipped">Skip</button>
                            </div>
                        </div>
                    `).join("")}</div>`
            : `<p class="medical-muted">No ${escapeHtml(medicalUiState.reminderTab)} reminders to display.</p>`}
            </section>

            <section class="card">
                <div class="card-header"><h3>Saved Medication Schedules (${reminders.length})</h3></div>
                ${reminders.length
            ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Medicine</th><th>Schedule</th><th>Times</th><th>Dates</th><th>Actions</th></tr></thead><tbody>
                        ${reminders.map((r) => `
                            <tr>
                                <td><strong>${escapeHtml(r.medicineName)}</strong>${r.instructions ? `<div class="medical-muted">${escapeHtml(r.instructions)}</div>` : ""}</td>
                                <td>${escapeHtml(r.prescribedSchedule)}</td>
                                <td>${escapeHtml((r.times || []).join(", "))}</td>
                                <td>${escapeHtml(r.startDate)} → ${escapeHtml(r.endDate)}</td>
                                <td>
                                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                        <button type="button" class="btn btn-sm btn-outline edit-reminder-btn" data-id="${escapeHtml(r.id)}">Edit</button>
                                        <button type="button" class="btn btn-sm btn-danger delete-reminder-btn" data-id="${escapeHtml(r.id)}" data-name="${escapeHtml(r.medicineName)}">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody></table></div>`
            : `<p class="medical-muted">No medication schedules saved yet.</p>`}
            </section>
        </div>
    `;

    const form = container.querySelector("#medicationReminderForm");
    form?.addEventListener("input", () => { form.dataset.dirty = "true"; });

    container.querySelector("#remEnablePushBtn")?.addEventListener("click", async () => {
        await enableBrowserNotifications(state.profile.uid);
        renderMedicalReminders(container, state);
    });

    container.querySelector("#cancelRemEditBtn")?.addEventListener("click", () => {
        medicalUiState.editReminderId = "";
        renderMedicalReminders(container, state);
    });

    form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#saveReminderBtn");
        const times = container.querySelector("#remTimes").value
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        btn.disabled = true;
        btn.textContent = "Saving...";
        try {
            await saveMedicationReminder(
                state.profile.uid,
                {
                    medicineName: container.querySelector("#remMedicineName").value,
                    prescribedSchedule: container.querySelector("#remPrescribedSchedule").value,
                    times,
                    startDate: container.querySelector("#remStartDate").value,
                    endDate: container.querySelector("#remEndDate").value,
                    instructions: container.querySelector("#remInstructions").value
                },
                medicalUiState.editReminderId || null
            );
            form.dataset.dirty = "false";
            medicalUiState.editReminderId = "";
            showToast("Medication reminder saved.", "success");
        } catch (err) {
            showToast(err?.message || "Could not save medication reminder.", "error");
        } finally {
            btn.disabled = false;
            renderMedicalReminders(container, state);
        }
    });

    container.querySelectorAll("[data-rem-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            medicalUiState.reminderTab = btn.dataset.remTab;
            renderMedicalReminders(container, state);
        });
    });

    container.querySelectorAll(".mark-dose-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const reminder = reminders.find((r) => r.id === btn.dataset.id);
            if (!reminder) return;
            btn.disabled = true;
            try {
                await markReminderDoseStatus(reminder, btn.dataset.slot, btn.dataset.status);
                showToast(`Marked ${reminder.medicineName} as ${btn.dataset.status}.`, "success");
            } catch (err) {
                showToast("Could not update dose log.", "error");
                btn.disabled = false;
            }
        });
    });

    container.querySelectorAll(".edit-reminder-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            medicalUiState.editReminderId = btn.dataset.id;
            renderMedicalReminders(container, state);
        });
    });

    container.querySelectorAll(".delete-reminder-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Delete Medication Reminder",
                message: `Remove reminder for "${btn.dataset.name}"?`,
                confirmText: "Delete",
                danger: true
            });
            if (!ok) return;
            try {
                await deleteMedicationReminder(btn.dataset.id);
                showToast("Medication reminder deleted.", "success");
            } catch (err) {
                showToast("Could not delete reminder.", "error");
            }
        });
    });
}

export function renderMedicalDeliveries(container, state) {
    const med = state.medical || {};
    const pharmacies = med.pharmacies || [];
    const requests = med.deliveryRequests || [];
    const medicineSuggestions = [...new Set([
        ...(med.searches || []).map((s) => s.query),
        ...(med.reminders || []).map((r) => r.medicineName)
    ].filter(Boolean))].slice(0, 12);

    container.innerHTML = `
        <div class="medical-workspace">
            ${renderMedicalFirestoreErrorBanner(med)}

            <section class="card">
                <div class="card-header">
                    <div>
                        <h3>🚚 Medicine Delivery &amp; Pickup Requests</h3>
                        <p class="medical-muted">Submit a request saved to Firestore. Requests remain Pending until confirmed by a pharmacy.</p>
                    </div>
                    <span class="pill pill-topic">Pharmacy Confirmation Required</span>
                </div>

                <div class="medical-disclaimer-box" style="margin-bottom:16px;">
                    <strong>Workflow Notice:</strong> No online payment or automated courier dispatch is configured. Requests start as <strong>Pending</strong> and cannot be accepted or marked delivered by users—a pharmacy/admin account must confirm stock and update status.
                </div>

                <form id="deliveryRequestForm">
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="delMedicineName">Medicine Name <span class="required">*</span></label>
                            <input type="text" id="delMedicineName" required maxlength="160" list="delMedicineOptions" placeholder="e.g., Paracetamol 500mg (1 strip)">
                            <datalist id="delMedicineOptions">${medicineSuggestions.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("")}</datalist>
                        </div>
                        ${pharmacies.length ? `
                            <div class="form-group">
                                <label for="delPharmacySelect">Select Pharmacy <span class="required">*</span></label>
                                <select id="delPharmacySelect" required>
                                    <option value="">Select verified pharmacy</option>
                                    ${pharmacies.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} — ${escapeHtml(p.area || p.address || "")}</option>`).join("")}
                                    <option value="unassigned">Other / Preferred Pharmacy (Manual Entry)</option>
                                </select>
                            </div>
                        ` : `
                            <div class="form-group">
                                <label for="delManualPharmacy">Preferred Pharmacy Name <span class="required">*</span></label>
                                <input type="text" id="delManualPharmacy" required maxlength="160" placeholder="Enter local pharmacy name (pending onboarding)">
                                <small class="form-hint">No verified pharmacies are registered in Firestore yet; request will be saved as Pending.</small>
                            </div>
                        `}
                    </div>
                    ${pharmacies.length ? `
                        <div class="form-group hidden" id="delManualPharmacyGroup">
                            <label for="delManualPharmacy">Preferred Pharmacy Name <span class="required">*</span></label>
                            <input type="text" id="delManualPharmacy" maxlength="160" placeholder="Enter pharmacy name">
                        </div>
                    ` : ""}
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="delQuantity">Quantity <span class="required">*</span></label>
                            <input type="number" id="delQuantity" required min="1" max="100" value="1">
                        </div>
                        <div class="form-group">
                            <label for="delMode">Fulfillment Option <span class="required">*</span></label>
                            <select id="delMode">
                                <option value="delivery">Home Delivery Request</option>
                                <option value="pickup">Pharmacy Pickup Request</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group" id="delAddressGroup">
                        <label for="delAddress">Delivery Address <span class="required">*</span></label>
                        <textarea id="delAddress" rows="2" required maxlength="400" placeholder="House/Flat no., street, area, landmark, pincode">${escapeHtml(state.profile?.location || "")}</textarea>
                    </div>
                    <div class="form-group">
                        <label for="delNotes">Optional Note (e.g., prescription reference)</label>
                        <input type="text" id="delNotes" maxlength="200" placeholder="Optional instructions for the pharmacist">
                    </div>
                    <button type="submit" class="btn btn-medical" id="submitDeliveryBtn">Submit Request (Pending)</button>
                </form>
            </section>

            <section class="card">
                <div class="card-header">
                    <h3>Your Request History (${requests.length})</h3>
                    <span class="medical-muted">Statuses: ${escapeHtml(DELIVERY_STATUSES.join(" → "))}</span>
                </div>
                ${requests.length
            ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Medicine</th><th>Pharmacy</th><th>Qty &amp; Mode</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>
                        ${requests.map((req) => `
                            <tr>
                                <td><strong>${escapeHtml(req.medicineName)}</strong>${req.deliveryAddress ? `<div class="medical-muted">${escapeHtml(req.deliveryAddress)}</div>` : ""}</td>
                                <td>${escapeHtml(req.pharmacyName)}${req.pharmacyVerified === false ? ` <span class="pill pill-read">Unverified</span>` : ""}</td>
                                <td>${escapeHtml(String(req.quantity))} · ${escapeHtml(req.mode === "pickup" ? "Pickup" : "Delivery")}</td>
                                <td><span class="pill ${req.status === "Delivered" ? "pill-sent" : req.status === "Cancelled" ? "pill-high" : "pill-topic"}">${escapeHtml(req.status)}</span></td>
                                <td>${escapeHtml(formatFirestoreTimestamp(req.createdAt))}</td>
                                <td>${req.status === "Pending" ? `<button type="button" class="btn btn-sm btn-danger cancel-delivery-btn" data-id="${escapeHtml(req.id)}">Cancel</button>` : "—"}</td>
                            </tr>
                        `).join("")}
                    </tbody></table></div>`
            : `<p class="medical-muted">You have not submitted any medicine delivery or pickup requests yet.</p>`}
            </section>
        </div>
    `;

    const form = container.querySelector("#deliveryRequestForm");
    const pharmacySelect = container.querySelector("#delPharmacySelect");
    const manualGroup = container.querySelector("#delManualPharmacyGroup");
    const manualInput = container.querySelector("#delManualPharmacy");
    const modeSelect = container.querySelector("#delMode");
    const addressGroup = container.querySelector("#delAddressGroup");
    const addressInput = container.querySelector("#delAddress");

    form?.addEventListener("input", () => { form.dataset.dirty = "true"; });
    pharmacySelect?.addEventListener("change", () => {
        const isManual = pharmacySelect.value === "unassigned";
        manualGroup?.classList.toggle("hidden", !isManual);
        if (manualInput) manualInput.required = isManual;
    });
    modeSelect?.addEventListener("change", () => {
        const isDelivery = modeSelect.value === "delivery";
        addressGroup?.classList.toggle("hidden", !isDelivery);
        if (addressInput) addressInput.required = isDelivery;
    });

    form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#submitDeliveryBtn");
        const selectedId = pharmacySelect ? pharmacySelect.value : "unassigned";
        const selectedPharmacy = pharmacies.find((p) => p.id === selectedId);
        const pharmacyName = selectedId === "unassigned"
            ? (manualInput?.value.trim() || "")
            : (selectedPharmacy?.name || "");
        btn.disabled = true;
        btn.textContent = "Submitting...";
        try {
            await createMedicineDeliveryRequest(state.profile.uid, {
                medicineName: container.querySelector("#delMedicineName").value,
                pharmacyId: selectedId || "unassigned",
                pharmacyName,
                quantity: container.querySelector("#delQuantity").value,
                mode: modeSelect.value,
                deliveryAddress: addressInput?.value || "",
                notes: container.querySelector("#delNotes").value
            });
            form.dataset.dirty = "false";
            form.reset();
            showToast("Delivery request saved in Firestore with Pending status.", "success");
        } catch (err) {
            showToast(err?.message || "Could not submit request.", "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Submit Request (Pending)";
        }
    });

    container.querySelectorAll(".cancel-delivery-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Cancel Request",
                message: "Cancel this pending medicine request?",
                confirmText: "Cancel Request",
                danger: true
            });
            if (!ok) return;
            try {
                await cancelMedicineDeliveryRequest(btn.dataset.id);
                showToast("Request cancelled.", "success");
            } catch (err) {
                showToast("Could not cancel request.", "error");
            }
        });
    });
}

export function renderMedicalChat(container, state = {}) {
    const med = state?.medical || {};
    container.innerHTML = `
        <div class="medical-workspace">
            ${renderMedicalFirestoreErrorBanner(med)}
            <section class="card">
                <div class="card-header">
                    <div>
                        <h3>💬 Medical Information Assistant</h3>
                        <p class="medical-muted">General medicine purpose, precautions, storage, and pharmacist guidance.</p>
                    </div>
                    <span class="pill pill-cat">Non-Diagnostic Info</span>
                </div>

                <div class="medical-disclaimer-box" style="margin-bottom:14px;">${escapeHtml(MEDICAL_DISCLAIMER)}</div>

                <div class="template-bar" style="margin-bottom:14px;">
                    <span class="template-bar-label">Quick Questions:</span>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;">
                        ${MEDICAL_CHAT_QUICK_PROMPTS.map((q) => `
                            <button type="button" class="template-chip med-chat-prompt" data-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>
                        `).join("")}
                    </div>
                </div>

                <div class="medical-chat-log" id="medChatLog">
                    ${medicalUiState.chatMessages.map((msg) => `
                        <div class="medical-chat-msg ${msg.role === "user" ? "user" : "assistant"}">
                            <div class="medical-chat-bubble">
                                <p style="white-space:pre-line;">${escapeHtml(msg.text)}</p>
                                ${msg.source ? `<small>Source: ${escapeHtml(msg.source)}</small>` : ""}
                            </div>
                        </div>
                    `).join("")}
                </div>

                <form id="medChatForm" class="medical-chat-form">
                    <input type="text" id="medChatInput" maxlength="300" required placeholder="Ask e.g. 'What is ibuprofen generally used for?' or 'How should medicines be stored?'" ${medicalUiState.chatBusy ? "disabled" : ""}>
                    <button type="submit" class="btn btn-medical" ${medicalUiState.chatBusy ? "disabled" : ""}>
                        ${medicalUiState.chatBusy ? "Thinking..." : "Ask"}
                    </button>
                </form>
            </section>
        </div>
    `;

    const logEl = container.querySelector("#medChatLog");
    if (logEl) logEl.scrollTop = logEl.scrollHeight;

    const sendQuestion = async (question) => {
        const text = String(question || "").trim();
        if (!text || medicalUiState.chatBusy) return;
        medicalUiState.chatMessages.push({ role: "user", text });
        medicalUiState.chatBusy = true;
        renderMedicalChat(container, state);

        const result = await generateMedicalChatReply(text);
        medicalUiState.chatBusy = false;
        medicalUiState.chatMessages.push({
            role: "assistant",
            text: result.reply,
            source: result.source
        });
        renderMedicalChat(container, state);
    };

    container.querySelectorAll(".med-chat-prompt").forEach((btn) => {
        btn.addEventListener("click", () => sendQuestion(btn.dataset.prompt));
    });

    container.querySelector("#medChatForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = container.querySelector("#medChatInput");
        const q = input.value.trim();
        if (!q) return;
        input.value = "";
        sendQuestion(q);
    });
}
