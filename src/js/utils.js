/**
 * SmartNotify Shared Utilities
 * Category metadata, quick templates, safe HTML escaping, toasts, modals, sound chime, and CSV export.
 */

export const CATEGORIES = ["Student", "Medical", "Farmer"];

export const UI_ICONS = {
    overview: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
    megaphone: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>`,
    history: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
    logs: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
    users: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    profile: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    bell: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    calendar: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    tag: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>`
};

export const CATEGORY_META = {
    Student: {
        name: "Student",
        icon: "🎓",
        title: "Student Notification Hub",
        subtitle: "Stay ahead of deadlines, schedules, and campus announcements.",
        topics: [
            "Assignment Deadlines",
            "Attendance Notifications",
            "Examination Announcements",
            "College Timetable Updates",
            "Holiday Announcements",
            "Important College Notices"
        ]
    },
    Medical: {
        name: "Medical",
        icon: "🏥",
        title: "Medical & Pharmacy Alert Center",
        subtitle: "Track medicine stock, emergency pharmacy availability, and health bulletins.",
        topics: [
            "Medicine Availability Updates",
            "Medicine Availability",
            "Medical Shop Announcements",
            "Healthcare Updates",
            "Emergency Medicine Shop Notifications",
            "Emergency Medicine Information",
            "Medical Community Announcements",
            "Health-Related Announcements",
            "Medical Store Updates"
        ]
    },
    Farmer: {
        name: "Farmer",
        icon: "🌾",
        title: "Farmer Advisory & Weather Center",
        subtitle: "Receive timely weather warnings, seed stock notices, and crop guidance.",
        topics: [
            "Weather Updates",
            "Rainfall Alerts",
            "Seeds Information",
            "Seed Availability Notifications",
            "Fertilizer Information",
            "Fertilizer Recommendations",
            "Crop Guidance",
            "Farming Announcements",
            "Crop-Related Announcements",
            "Agriculture Updates"
        ]
    }
};

export const CATEGORY_TEMPLATES = {
    Student: [
        {
            label: "Assignment Deadline",
            title: "Assignment Submission Reminder",
            topic: "Assignment Deadlines",
            priority: "High",
            message: "Reminder: Please submit your pending lab/theory assignment on the student portal before 5:00 PM today."
        },
        {
            label: "Exam Notice",
            title: "Semester Examination Timetable Released",
            topic: "Examination Announcements",
            priority: "High",
            message: "The updated semester examination timetable has been published. Verify your hall ticket and room allocation."
        },
        {
            label: "Holiday Alert",
            title: "Campus Holiday Announcement",
            topic: "Holiday Announcements",
            priority: "Low",
            message: "Classes and administrative offices will remain closed tomorrow on account of the declared holiday."
        }
    ],
    Medical: [
        {
            label: "Medicine Stock",
            title: "Essential Medicine Stock Replenished",
            topic: "Medicine Availability Updates",
            priority: "Medium",
            message: "Insulin, pediatric antibiotics, and cardiac care refills are now available at participating district medical stores."
        },
        {
            label: "24x7 Pharmacy",
            title: "Emergency 24x7 Medical Shop Active",
            topic: "Emergency Medicine Shop Notifications",
            priority: "High",
            message: "City Care Pharmacy (Main Hospital Road) is open 24 hours tonight for emergency prescriptions and oxygen supplies."
        },
        {
            label: "Health Drive",
            title: "Free Community Health Screening Camp",
            topic: "Health-Related Announcements",
            priority: "Low",
            message: "A free blood pressure, glucose, and vaccination awareness camp will run from 9:00 AM to 2:00 PM at Community Health Center."
        }
    ],
    Farmer: [
        {
            label: "Rainfall Alert",
            title: "Heavy Rainfall & Wind Advisory",
            topic: "Rainfall Alerts",
            priority: "High",
            message: "IMD forecasts moderate to heavy rainfall over the next 24 hours. Postpone pesticide spraying and safeguard harvested grain."
        },
        {
            label: "Seed Stock",
            title: "Certified Kharif Seed Stock Available",
            topic: "Seed Availability Notifications",
            priority: "Medium",
            message: "Subsidized high-yield paddy and pulse seeds are now stocked at the Block Agriculture Center. Bring your farmer ID."
        },
        {
            label: "Fertilizer Tip",
            title: "Balanced Urea & NPK Application Advisory",
            topic: "Fertilizer Recommendations",
            priority: "Low",
            message: "Apply split nitrogen top-dressing only after soil moisture check for optimal crop uptake and reduced runoff."
        }
    ]
};

export function normalizeLocationKey(value) {
    return String(value || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export function buildUserLocationKeys(category, profile = {}) {
    const rawLocations = category === "Farmer"
        ? [profile.village, profile.district, [profile.village, profile.district].filter(Boolean).join(", ")]
        : category === "Medical"
          ? [profile.location, ...String(profile.location || "").split(",")]
          : [];
    const keys = new Set(["all"]);
    rawLocations.forEach((value) => {
        const normalized = normalizeLocationKey(value);
        if (normalized) keys.add(`place:${normalized}`);
    });
    return [...keys].slice(0, 10);
}

export function buildAudienceLocationKeys(location) {
    const raw = String(location || "").trim();
    if (!raw || /^all(\s+locations?)?$/i.test(raw)) {
        return ["all"];
    }
    const candidates = [raw, ...raw.split(",")];
    const keys = new Set();
    candidates.forEach((value) => {
        const normalized = normalizeLocationKey(value);
        if (normalized && normalized !== "all" && normalized !== "all-locations") {
            keys.add(`place:${normalized}`);
        }
    });
    return keys.size > 0 ? [...keys].slice(0, 10) : ["all"];
}

/**
 * Escapes HTML special characters to prevent XSS when inserting Firestore data into templates.
 */
export function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Formats YYYY-MM-DD and HH:MM into a readable date-time string.
 */
export function formatDateTime(dateStr, timeStr) {
    if (!dateStr) return "Not scheduled";
    const timePart = timeStr || "00:00";
    const parsed = new Date(`${dateStr}T${timePart}:00`);
    if (Number.isNaN(parsed.getTime())) {
        return `${dateStr} ${timePart}`;
    }
    return parsed.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

/**
 * Formats a Firestore Timestamp / ISO string / Date into a readable local timestamp.
 */
export function formatFirestoreTimestamp(ts) {
    if (!ts) return "Just now";
    const date = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

/**
 * Converts YYYY-MM-DD + HH:MM into an ISO timestamp string for reliable comparison & sorting.
 */
export function buildScheduledIso(dateStr, timeStr) {
    if (!dateStr) return new Date().toISOString();
    const safeTime = timeStr || "00:00";
    const dt = new Date(`${dateStr}T${safeTime}:00`);
    return Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
}

/**
 * Returns today's date (YYYY-MM-DD) and current time (HH:MM) in local timezone.
 */
export function getLocalNowInputs() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return {
        date: `${year}-${month}-${day}`,
        time: `${hours}:${minutes}`
    };
}

/**
 * Displays a non-blocking toast notification in the bottom-right corner.
 */
export function showToast(message, type = "info", title = "") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const content = document.createElement("div");
    if (title) {
        const heading = document.createElement("strong");
        heading.style.display = "block";
        heading.style.marginBottom = "2px";
        heading.textContent = title;
        content.appendChild(heading);
    }

    const body = document.createElement("span");
    body.textContent = message;
    content.appendChild(body);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.style.cssText =
        "background:none;border:none;color:#cbd5e1;cursor:pointer;font-size:14px;padding:0 2px;";
    closeBtn.onclick = () => toast.remove();

    toast.append(content, closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
        if (toast.isConnected) toast.remove();
    }, 4500);
}

/**
 * Sound preference helper + singleton Web Audio API chime (avoids AudioContext resource leaks).
 */
let sharedAudioCtx = null;

export function isSoundEnabled() {
    return localStorage.getItem("smartnotify_sound") !== "off";
}

export function toggleSoundPreference() {
    const next = !isSoundEnabled();
    localStorage.setItem("smartnotify_sound", next ? "on" : "off");
    return next;
}

export function playNotificationSound() {
    if (!isSoundEnabled()) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
            sharedAudioCtx = new AudioCtx();
        }
        if (sharedAudioCtx.state === "suspended") {
            sharedAudioCtx.resume().catch(() => {});
        }

        const now = sharedAudioCtx.currentTime;

        // Play two pleasant harmonic tones (C5 -> G5)
        [523.25, 783.99].forEach((freq, idx) => {
            const osc = sharedAudioCtx.createOscillator();
            const gain = sharedAudioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.12);

            gain.gain.setValueAtTime(0.001, now + idx * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.28);

            osc.connect(gain);
            gain.connect(sharedAudioCtx.destination);
            osc.start(now + idx * 0.12);
            osc.stop(now + idx * 0.12 + 0.3);
        });
    } catch (error) {
        console.debug("Audio chime skipped:", error);
    }
}

/**
 * Accessible Reusable Modal Dialogs with clean Escape-key & dismissible handling.
 */
let activeEscapeHandler = null;

export function openModal({ title, html, onMount, dismissible = true, onDismiss = null }) {
    const overlay = document.getElementById("modalOverlay");
    const titleEl = document.getElementById("modalTitle");
    const bodyEl = document.getElementById("modalBody");
    const closeBtn = document.getElementById("modalCloseBtn");

    if (!overlay || !titleEl || !bodyEl) return;

    // Clean up any prior Escape listener
    if (activeEscapeHandler) {
        document.removeEventListener("keydown", activeEscapeHandler);
        activeEscapeHandler = null;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = html;
    overlay.classList.remove("hidden");
    closeBtn.classList.toggle("hidden", !dismissible);

    const dismiss = () => {
        closeModal();
        if (typeof onDismiss === "function") onDismiss();
    };

    if (dismissible) {
        activeEscapeHandler = (e) => {
            if (e.key === "Escape") {
                dismiss();
            }
        };
        document.addEventListener("keydown", activeEscapeHandler);
        closeBtn.onclick = dismiss;
        overlay.onclick = (e) => {
            if (e.target === overlay) dismiss();
        };
    } else {
        closeBtn.onclick = null;
        overlay.onclick = null;
    }

    if (typeof onMount === "function") {
        onMount(bodyEl, closeModal);
    }
}

export function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    const bodyEl = document.getElementById("modalBody");
    if (activeEscapeHandler) {
        document.removeEventListener("keydown", activeEscapeHandler);
        activeEscapeHandler = null;
    }
    if (overlay) overlay.classList.add("hidden");
    if (bodyEl) bodyEl.innerHTML = "";
}

export function confirmModal({ title, message, confirmText = "Confirm", danger = false }) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
            if (settled) return;
            settled = true;
            resolve(val);
        };

        openModal({
            title,
            dismissible: true,
            onDismiss: () => finish(false),
            html: `
                <p style="color:#475569;font-size:14.5px;margin-bottom:18px;">${escapeHtml(message)}</p>
                <div class="modal-actions">
                    <button type="button" class="btn btn-outline" id="modalCancelAction">Cancel</button>
                    <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" id="modalConfirmAction">
                        ${escapeHtml(confirmText)}
                    </button>
                </div>
            `,
            onMount: (body, close) => {
                body.querySelector("#modalCancelAction").onclick = () => {
                    close();
                    finish(false);
                };
                body.querySelector("#modalConfirmAction").onclick = () => {
                    close();
                    finish(true);
                };
            }
        });
    });
}

/**
 * Exports an array of notification objects to a downloadable CSV file.
 */
export function exportNotificationsCsv(notifications, filename = "SmartNotify_Report.csv") {
    const headers = ["Title", "Category", "Topic", "Message", "Date", "Time", "Priority", "Status"];
    const rows = notifications.map((item) => [
        item.title || "",
        item.category || "",
        item.topic || "",
        item.message || "",
        item.notifyDate || "",
        item.notifyTime || "",
        item.priority || "Medium",
        item.status || "Sent"
    ]);

    const csvContent = [headers, ...rows]
        .map((row) =>
            row.map((val) => `"${String(val ?? "").replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}
