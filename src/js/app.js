import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase.js";
import {
    bindAuthUI,
    checkIsAdmin,
    checkIsTeacher,
    fetchUserProfile,
    logoutUser,
    promptGoogleCategoryOnboarding,
    waitForPendingAdminCheck,
    waitForPendingRegistration
} from "./auth.js";
import {
    subscribeUserNotifications,
    subscribeUserReadStates,
    subscribeAdminNotificationsByCategory,
    subscribeAdminUsersByCategory,
    subscribeAdminCatalogs,
    subscribeAdminMedicalData,
    subscribeDeliveryLogsByCategory,
    enableBrowserNotifications,
    attachForegroundFcmListener,
    notifyNewIncomingAlerts,
    processDueScheduledNotifications
} from "./notifications.js";
import { renderUserView, renderProfileView, resetUserFilters } from "./userDashboard.js";
import {
    subscribeMedicalWorkspace,
    checkDueMedicationReminders,
    syncMedicalUserDoc
} from "./medicalService.js";
import {
    renderMedicalHome,
    renderMedicalSearch,
    renderMedicalReminders,
    renderMedicalDeliveries,
    renderMedicalChat,
    resetMedicalUiState
} from "./medicalDashboard.js";
import {
    academicNotificationStateId,
    renderStudentAcademicDashboard,
    renderStudentAcademicHistory,
    subscribeStudentAcademic
} from "./academicDashboard.js";
import {
    renderAdminStudentManagement,
    renderAdminFarmerManagement,
    renderAdminMedicalManagement
} from "./adminDashboard.js";
import {
    renderTeacherDashboard,
    renderTeacherAttendance,
    renderTeacherMarks,
    renderTeacherAcademicNotifications,
    subscribeTeacherDashboard
} from "./teacherDashboard.js";
import {
    CATEGORIES,
    CATEGORY_META,
    UI_ICONS,
    isSoundEnabled,
    toggleSoundPreference,
    showToast,
    buildUserLocationKeys
} from "./utils.js";

/**
 * Global Application State
 */
const state = {
    firebaseUser: null,
    profile: null,
    activeRoute: "dashboard",
    notifications: [],
    readStates: new Map(),
    allUsers: [],
    deliveryLogs: [],
    academic: {
        attendance: [],
        marks: [],
        notifications: [],
        loaded: { attendance: false, marks: false, notifications: false },
        errors: {}
    },
    teacher: {
        profile: null,
        assignments: [],
        academicNotifications: [],
        totalStudents: 0,
        loading: true,
        error: null
    },
    admin: {
        colleges: [],
        classes: [],
        academicNotifications: [],
        teacherAssignments: []
    },
    adminMedical: {
        pharmacies: [],
        availability: [],
        deliveryRequests: [],
        reminders: [],
        searches: [],
        errors: {}
    },
    adminSectionLoading: {
        notifications: false,
        users: false,
        logs: false,
        catalogs: false,
        medical: false
    },
    medical: {
        pharmacies: [],
        availability: [],
        reminders: [],
        searches: [],
        deliveryRequests: [],
        loaded: {
            pharmacies: false,
            availability: false,
            reminders: false,
            searches: false,
            deliveryRequests: false
        }
    },
    initialNotifLoad: true,
    readStatesReady: false
};

let unsubNotifications = null;
let unsubReadStates = null;
let unsubAcademic = null;
let unsubUsers = null;
let unsubDeliveryLogs = null;
let unsubTeacher = null;
let unsubAdminCatalogs = null;
let unsubAdminMedical = null;
let unsubMedical = null;
let subscribedAdminSection = null;
let schedulerInterval = null;
let medReminderInterval = null;
let fcmUnsubscribe = null;

function teardownAdminDataListeners() {
    if (unsubNotifications) {
        unsubNotifications();
        unsubNotifications = null;
    }
    if (unsubUsers) {
        unsubUsers();
        unsubUsers = null;
    }
    if (unsubDeliveryLogs) {
        unsubDeliveryLogs();
        unsubDeliveryLogs = null;
    }
    if (unsubAdminCatalogs) {
        unsubAdminCatalogs();
        unsubAdminCatalogs = null;
    }
    if (unsubAdminMedical) {
        unsubAdminMedical();
        unsubAdminMedical = null;
    }
    subscribedAdminSection = null;
}

/**
 * Cleans up all active Firestore listeners and intervals when signing out or switching categories.
 */
function teardownListeners() {
    teardownAdminDataListeners();
    if (unsubReadStates) {
        unsubReadStates();
        unsubReadStates = null;
    }
    if (unsubAcademic) {
        unsubAcademic();
        unsubAcademic = null;
    }
    if (unsubTeacher) {
        unsubTeacher();
        unsubTeacher = null;
    }
    if (unsubMedical) {
        unsubMedical();
        unsubMedical = null;
    }
    if (schedulerInterval) {
        clearInterval(schedulerInterval);
        schedulerInterval = null;
    }
    if (medReminderInterval) {
        clearInterval(medReminderInterval);
        medReminderInterval = null;
    }
}

/**
 * Updates Topbar & Sidebar status indicators (unread count, push status, user pill).
 */
function syncHeaderAndSidebarUI() {
    const profile = state.profile;
    if (!profile) return;

    const isAdmin = profile.role === "admin";
    const isTeacher = profile.role === "teacher";
    const isMedical = !isAdmin && !isTeacher && profile.category === "Medical";
    const meta = CATEGORY_META[profile.category] || CATEGORY_META.Student;

    const roleBadge = document.getElementById("sidebarRoleBadge");
    const catLabel = document.getElementById("sidebarCategoryLabel");
    const emailEl = document.getElementById("sidebarUserEmail");
    roleBadge.textContent = isAdmin ? "ADMIN PANEL" : isTeacher ? "TEACHER" : isMedical ? "MEDICAL CARE" : "CATEGORY USER";
    roleBadge.classList.toggle("admin", isAdmin || isTeacher);
    catLabel.textContent = isAdmin
        ? "Full System Control"
        : isTeacher
          ? "Authorized staff account"
          : isMedical
            ? "🏥 Medical Assistance"
            : `${meta.icon} ${profile.category} Dashboard`;
    if (emailEl) {
        emailEl.textContent = profile.email || profile.phone || "";
    }

    const avatar = document.getElementById("topbarAvatar");
    const userName = document.getElementById("topbarUserName");
    const userRole = document.getElementById("topbarUserRole");
    avatar.textContent = (profile.name || profile.email || "U").charAt(0).toUpperCase();
    userName.textContent = profile.name || "User";
    userRole.textContent = isAdmin ? "Administrator" : isTeacher ? "Teacher" : `${profile.category} Category`;

    const unreadChip = document.getElementById("topbarUnreadChip");
    const unreadCountEl = document.getElementById("topbarUnreadCount");
    const categoryUnreadCount = state.notifications.filter(
        (n) => state.readStates.get(n.id)?.read !== true
    ).length;
    const academicUnreadCount =
        !isAdmin && !isTeacher && profile.category === "Student"
            ? state.academic.notifications.filter(
                  (item) => state.readStates.get(academicNotificationStateId(item.id))?.read !== true
              ).length
            : 0;
    const unreadCount = categoryUnreadCount + academicUnreadCount;

    if (isAdmin || isTeacher) {
        unreadChip.classList.add("hidden");
    } else {
        unreadChip.classList.remove("hidden");
        unreadCountEl.textContent = String(unreadCount);
    }

    const perm = "Notification" in window ? Notification.permission : "denied";
    const pushPill = document.getElementById("sidebarPushStatus");
    const topPushBtn = document.getElementById("enableNotificationsBtn");
    const sidePushBtn = document.getElementById("enablePushSidebarBtn");

    if (perm === "granted") {
        pushPill.textContent = "Active";
        pushPill.className = "pill pill-active";
        topPushBtn.textContent = "🔔 Browser Alerts On";
        sidePushBtn.textContent = "Test Browser Alert";
    } else {
        pushPill.textContent = perm === "denied" ? "Blocked" : "Off";
        pushPill.className = "pill pill-muted";
        topPushBtn.textContent = "🔔 Enable Browser Notifications";
        sidePushBtn.textContent = "Enable Browser Alerts";
    }

    const soundBtn = document.getElementById("soundToggleBtn");
    soundBtn.textContent = isSoundEnabled() ? "🔊 Sound On" : "🔇 Muted";

    renderSidebarNav(unreadCount);
}

/**
 * Renders role-specific grouped sidebar links with crisp SVG icons.
 */
function renderSidebarNav(unreadCount) {
    const nav = document.getElementById("sidebarNav");
    const isAdmin = state.profile?.role === "admin";
    const isTeacher = state.profile?.role === "teacher";
    const isStudent = state.profile?.category === "Student" && state.profile?.role === "user";
    const isMedical = state.profile?.category === "Medical" && state.profile?.role === "user";

    const groups = isAdmin
        ? [
              {
                  heading: "Admin Sections",
                  items: [
                      { id: "admin-student", icon: UI_ICONS.users, label: "Student" },
                      { id: "admin-farmer", icon: UI_ICONS.megaphone, label: "Farmer" },
                      { id: "admin-medical", icon: UI_ICONS.bell, label: "Medical" }
                  ]
              },
              {
                  heading: "Account",
                  items: [{ id: "profile", icon: UI_ICONS.profile, label: "My Profile" }]
              }
          ]
        : isTeacher
            ? [
                  {
                      heading: "Staff",
                      items: [
                          { id: "teacher-dashboard", icon: UI_ICONS.overview, label: "Overview" },
                          { id: "teacher-attendance", icon: UI_ICONS.history, label: "Attendance" },
                          { id: "teacher-marks", icon: UI_ICONS.users, label: "AI Marks" },
                          { id: "teacher-assignments", icon: UI_ICONS.megaphone, label: "Assignments" },
                          { id: "teacher-exams", icon: UI_ICONS.bell, label: "Exam Notices" }
                      ]
                  },
                  { heading: "Account", items: [{ id: "profile", icon: UI_ICONS.profile, label: "My Profile" }] }
              ]
        : isStudent
          ? [
                {
                    heading: "Student",
                    items: [
                        { id: "student-dashboard", icon: UI_ICONS.overview, label: "My Dashboard" },
                        { id: "academic-history", icon: UI_ICONS.history, label: "Academic History" }
                    ]
                },
                {
                    heading: "SmartNotify",
                    items: [
                        { id: "category-alerts", icon: UI_ICONS.bell, label: "Category Alerts", badge: unreadCount > 0 ? unreadCount : null },
                        { id: "history", icon: UI_ICONS.history, label: "Alert History" }
                    ]
                },
                { heading: "Account", items: [{ id: "profile", icon: UI_ICONS.profile, label: "My Profile" }] }
            ]
        : isMedical
          ? [
                {
                    heading: "Medical Assistance",
                    items: [
                        { id: "medical-home", icon: UI_ICONS.overview, label: "Home" },
                        { id: "medical-search", icon: UI_ICONS.megaphone, label: "Find Medicine" },
                        { id: "medical-reminders", icon: UI_ICONS.history, label: "My Reminders" },
                        { id: "medical-deliveries", icon: UI_ICONS.users, label: "Delivery Requests" },
                        { id: "medical-chat", icon: UI_ICONS.bell, label: "Medicine Chat" },
                        { id: "history", icon: UI_ICONS.bell, label: "Medical Alerts", badge: unreadCount > 0 ? unreadCount : null }
                    ]
                },
                {
                    heading: "Account",
                    items: [{ id: "profile", icon: UI_ICONS.profile, label: "Profile" }]
                }
            ]
        : [
              {
                  heading: "Notifications",
                  items: [
                      {
                          id: "dashboard",
                          icon: UI_ICONS.bell,
                          label: `${state.profile.category} Feed`,
                          badge: unreadCount > 0 ? unreadCount : null
                      },
                      { id: "history", icon: UI_ICONS.history, label: "Notification History" }
                  ]
              },
              {
                  heading: "Account",
                  items: [{ id: "profile", icon: UI_ICONS.profile, label: "My Profile" }]
              }
          ];

    nav.innerHTML = groups
        .map(
            (group) => `
        <div class="nav-section-label">${group.heading}</div>
        ${group.items
            .map(
                (r) => `
            <button
                type="button"
                class="nav-item ${state.activeRoute === r.id ? "active" : ""}"
                data-route="${r.id}"
            >
                <span class="nav-item-left">
                    <span class="nav-icon" aria-hidden="true">${r.icon}</span>
                    <span>${r.label}</span>
                </span>
                ${r.badge ? `<span class="nav-badge">${r.badge}</span>` : ""}
            </button>
        `
            )
            .join("")}
    `
        )
        .join("");

    nav.querySelectorAll(".nav-item").forEach((btn) => {
        btn.addEventListener("click", () => {
            closeMobileSidebar();
            navigateToRoute(btn.dataset.route);
        });
    });
}

const ADMIN_ROUTES = new Set([
    "admin-overview",
    "admin-student",
    "admin-farmer",
    "admin-medical",
    "admin-manage",
    "admin-history",
    "admin-logs",
    "admin-users",
    "admin-setup"
]);
const STAFF_ROUTES = new Set([
    "teacher-dashboard",
    "teacher-attendance",
    "teacher-marks",
    "teacher-assignments",
    "teacher-exams"
]);
const STUDENT_ROUTES = new Set(["student-dashboard", "academic-history", "category-alerts"]);
const MEDICAL_ROUTES = new Set([
    "medical-home",
    "medical-search",
    "medical-reminders",
    "medical-deliveries",
    "medical-chat"
]);

/**
 * Route-level authorization guard:
 * Prevents regular Student, Medical, or Farmer users from accessing Admin routes.
 */
export function canAccessRoute(route, isAdmin, isTeacher = false, isStudent = false, isMedical = false) {
    if (ADMIN_ROUTES.has(route)) {
        return Boolean(isAdmin);
    }
    if (STAFF_ROUTES.has(route)) return Boolean(isTeacher && !isAdmin);
    if (STUDENT_ROUTES.has(route)) return Boolean(isStudent && !isAdmin && !isTeacher);
    if (MEDICAL_ROUTES.has(route)) return Boolean(isMedical && !isAdmin && !isTeacher && !isStudent);
    if (isAdmin || isTeacher) return route === "profile" || STAFF_ROUTES.has(route);
    if (isMedical) return MEDICAL_ROUTES.has(route) || route === "history" || route === "profile";
    return true;
}

function activeAdminSectionCategory(route) {
    if (route === "admin-farmer") return "Farmer";
    if (route === "admin-medical") return "Medical";
    return "Student";
}

function navigateToRoute(route) {
    state.activeRoute = route;
    if (state.profile?.uid && typeof sessionStorage !== "undefined") {
        sessionStorage.setItem(`smartnotify_route_${state.profile.uid}`, route);
    }
    if (state.profile?.role === "admin" && route !== "profile") {
        syncAdminSectionSubscriptions();
    }
    syncHeaderAndSidebarUI();
    renderActiveView();
}

/**
 * Renders the currently active view into #mainContent.
 * @param {boolean} isBackgroundUpdate - True when triggered by a Firestore snapshot listener.
 */
function renderActiveView(isBackgroundUpdate = false) {
    const main = document.getElementById("mainContent");
    const titleEl = document.getElementById("pageTitle");
    const subtitleEl = document.getElementById("pageSubtitle");
    const isAdmin = state.profile?.role === "admin";
    const isTeacher = state.profile?.role === "teacher";
    const isStudent = state.profile?.category === "Student" && state.profile?.role === "user";
    const isMedical = state.profile?.category === "Medical" && state.profile?.role === "user";

    if (!main || !state.profile) return;

    // Enforce route guard so regular users can never render Admin views
    if (!canAccessRoute(state.activeRoute, isAdmin, isTeacher, isStudent, isMedical)) {
        const deniedRoute = state.activeRoute;
        state.activeRoute = isAdmin
            ? "admin-student"
            : isTeacher
              ? "teacher-dashboard"
              : isStudent
                ? "student-dashboard"
                : isMedical
                  ? "medical-home"
                  : "dashboard";
        showToast(
            STUDENT_ROUTES.has(deniedRoute)
                ? "Access Denied: this dashboard is restricted to Student accounts."
                : MEDICAL_ROUTES.has(deniedRoute)
                  ? "Access Denied: this dashboard is restricted to Medical accounts."
                  : "Access Denied: Admin Dashboard is restricted to administrators.",
            "error"
        );
    }

    if (state.activeRoute === "profile") {
        // Don't wipe unsaved profile form edits during background snapshots
        if (isBackgroundUpdate && main.querySelector("#profileForm")) return;
        titleEl.textContent = "My Profile & Settings";
        subtitleEl.textContent = "Manage your category, contact info, and alert preferences";
        renderProfileView(main, state, (updatedProfile) => {
            const prevKeys = JSON.stringify(state.profile?.locationKeys || []);
            const nextKeys = JSON.stringify(updatedProfile?.locationKeys || []);
            state.profile = updatedProfile;
            if (prevKeys !== nextKeys) {
                startDataSubscriptions();
            }
            syncHeaderAndSidebarUI();
            renderActiveView();
        });
        return;
    }

    if (isTeacher) {
        const views = {
            "teacher-dashboard": ["Teacher Dashboard", "Your assigned classes, subjects, and academic tools.", renderTeacherDashboard],
            "teacher-attendance": ["Attendance Management", "Record or update attendance for your assigned classes.", renderTeacherAttendance],
            "teacher-marks": ["AI Marks Management", "Enter and update marks for assigned AI subjects.", renderTeacherMarks],
            "teacher-assignments": ["Assignment Management", "Publish assignments to your assigned classes.", (el, data) => renderTeacherAcademicNotifications(el, data, "assignment")],
            "teacher-exams": ["Exam Notifications", "Publish exam schedules to your assigned classes.", (el, data) => renderTeacherAcademicNotifications(el, data, "exam")]
        };
        const [title, subtitle, render] = views[state.activeRoute] || views["teacher-dashboard"];
        titleEl.textContent = title;
        subtitleEl.textContent = subtitle;
        render(main, state.teacher, state.profile);
        return;
    }

    if (isAdmin) {
        if (!["admin-student", "admin-farmer", "admin-medical"].includes(state.activeRoute)) {
            state.activeRoute = "admin-student";
        }
        syncAdminSectionSubscriptions();

        const hasFocusedAdminInput = () =>
            Boolean(
                isBackgroundUpdate &&
                    (main.querySelector("form[data-dirty='true']") ||
                        main.querySelector("form")?.contains(document.activeElement) ||
                        main.querySelector(".filter-bar")?.contains(document.activeElement) ||
                        main.querySelector("#collegeCatalogId")?.value ||
                        main.querySelector("#classCatalogId")?.value ||
                        main.querySelector("#adminPharmacyId")?.value ||
                        main.querySelector("#adminAvailabilityId")?.value)
            );

        switch (state.activeRoute) {
            case "admin-farmer":
                titleEl.textContent = "Farmer Management";
                subtitleEl.textContent = "Farmer weather/crop notifications and location-based farmer directory";
                if (hasFocusedAdminInput()) break;
                renderAdminFarmerManagement(main, state, navigateToRoute);
                break;
            case "admin-medical":
                titleEl.textContent = "Medical Management";
                subtitleEl.textContent = "Medical alerts, medicine assistance, and delivery requests";
                if (hasFocusedAdminInput()) break;
                renderAdminMedicalManagement(main, state, navigateToRoute);
                break;
            default:
                state.activeRoute = "admin-student";
                titleEl.textContent = "Student Management";
                subtitleEl.textContent = "Student notifications, academic announcements, students, teachers, and catalogs";
                if (hasFocusedAdminInput()) break;
                renderAdminStudentManagement(main, state, navigateToRoute);
                break;
        }
        return;
    }

    if (isStudent && state.activeRoute === "student-dashboard") {
        titleEl.textContent = "Student Dashboard";
        subtitleEl.textContent = "Your personal academic progress and upcoming college updates";
        renderStudentAcademicDashboard(main, state.profile, state.academic, state.readStates, new Date(), state.notifications);
        return;
    }

    if (isStudent && state.activeRoute === "academic-history") {
        titleEl.textContent = "Academic Notification History";
        subtitleEl.textContent = "Assignments, exams, and announcements for your academic group";
        renderStudentAcademicHistory(main, state.profile, state.academic, state.readStates);
        return;
    }

    if (isStudent && state.activeRoute === "category-alerts") {
        titleEl.textContent = "Student Category Alerts";
        subtitleEl.textContent = "Your existing Student category notification feed";
        renderUserView(main, state, "dashboard");
        return;
    }

    if (isMedical && MEDICAL_ROUTES.has(state.activeRoute)) {
        if (isBackgroundUpdate && (
            main.querySelector("#medicationReminderForm[data-dirty='true']") ||
            main.querySelector("#deliveryRequestForm[data-dirty='true']") ||
            main.querySelector("#medSearchForm[data-busy='true']") ||
            main.querySelector("#urgentMedicineForm[data-busy='true']") ||
            main.querySelector("#medSearchForm")?.contains(document.activeElement) ||
            main.querySelector("#urgentMedicineForm")?.contains(document.activeElement) ||
            main.querySelector("#medChatForm")?.contains(document.activeElement)
        )) {
            return;
        }
        switch (state.activeRoute) {
            case "medical-search":
                titleEl.textContent = "Find Medicine & Urgent Availability";
                subtitleEl.textContent = "Search verified medicine labels and nearby pharmacy availability";
                renderMedicalSearch(main, state);
                break;
            case "medical-reminders":
                titleEl.textContent = "My Reminders";
                subtitleEl.textContent = "Manage your doctor-prescribed medication schedule";
                renderMedicalReminders(main, state);
                break;
            case "medical-deliveries":
                titleEl.textContent = "Delivery Requests";
                subtitleEl.textContent = "Request medicine delivery or pharmacy pickup";
                renderMedicalDeliveries(main, state);
                break;
            case "medical-chat":
                titleEl.textContent = "Medicine Chat";
                subtitleEl.textContent = "Ask general medicine, storage, and pharmacist questions";
                renderMedicalChat(main, state);
                break;
            default:
                state.activeRoute = "medical-home";
                titleEl.textContent = "Medical Assistance Home";
                subtitleEl.textContent = "Medicines, urgent availability, reminders, and delivery requests";
                renderMedicalHome(main, state, navigateToRoute);
                break;
        }
        return;
    }

    const cat = state.profile.category || "Student";
    if (state.activeRoute === "history") {
        titleEl.textContent = `${cat} Notification History`;
        subtitleEl.textContent = `Archive of all delivered ${cat} notifications`;
        renderUserView(main, state, "history");
    } else {
        state.activeRoute = "dashboard";
        titleEl.textContent = `${cat} Dashboard`;
        subtitleEl.textContent = `Real-time alerts tailored for ${cat} users`;
        renderUserView(main, state, "dashboard");
    }
}

function syncAdminSectionSubscriptions() {
    if (state.profile?.role !== "admin") return;
    const targetCategory = activeAdminSectionCategory(state.activeRoute);
    if (subscribedAdminSection === targetCategory) return;

    teardownAdminDataListeners();
    subscribedAdminSection = targetCategory;

    state.notifications = [];
    state.allUsers = [];
    state.deliveryLogs = [];
    state.admin = { colleges: [], classes: [], academicNotifications: [], teacherAssignments: [] };
    state.adminMedical = {
        pharmacies: [],
        availability: [],
        deliveryRequests: [],
        reminders: [],
        searches: [],
        errors: {}
    };
    state.adminSectionLoading = {
        notifications: true,
        users: true,
        logs: true,
        catalogs: targetCategory === "Student",
        medical: targetCategory === "Medical"
    };

    unsubNotifications = subscribeAdminNotificationsByCategory(
        targetCategory,
        (items) => {
            state.notifications = items;
            state.adminSectionLoading.notifications = false;
            syncHeaderAndSidebarUI();
            renderActiveView(true);
        },
        () => {
            state.adminSectionLoading.notifications = false;
            showToast(`Could not sync ${targetCategory} notifications. Check Firestore permissions.`, "error");
        }
    );

    unsubUsers = subscribeAdminUsersByCategory(
        targetCategory,
        (users) => {
            state.allUsers = users;
            state.adminSectionLoading.users = false;
            syncHeaderAndSidebarUI();
            renderActiveView(true);
        },
        () => {
            state.adminSectionLoading.users = false;
            showToast(`Could not load ${targetCategory} users.`, "error");
        }
    );

    unsubDeliveryLogs = subscribeDeliveryLogsByCategory(
        targetCategory,
        (logs) => {
            state.deliveryLogs = logs;
            state.adminSectionLoading.logs = false;
            renderActiveView(true);
        },
        () => {
            state.adminSectionLoading.logs = false;
            console.warn(`${targetCategory} delivery logs listener unavailable.`);
        }
    );

    if (targetCategory === "Student") {
        unsubAdminCatalogs = subscribeAdminCatalogs(
            (adminData) => {
                state.admin = adminData;
                state.adminSectionLoading.catalogs = false;
                if (state.activeRoute === "admin-student") {
                    renderActiveView(true);
                }
            },
            () => {
                state.adminSectionLoading.catalogs = false;
                showToast("Could not load academic catalogs.", "error");
            }
        );
    }

    if (targetCategory === "Medical") {
        unsubAdminMedical = subscribeAdminMedicalData(
            (medData) => {
                state.adminMedical = medData;
                state.adminSectionLoading.medical = false;
                syncHeaderAndSidebarUI();
                if (state.activeRoute === "admin-medical") {
                    renderActiveView(true);
                }
            },
            () => {
                state.adminSectionLoading.medical = false;
                console.warn("Admin Medical data listener unavailable.");
            }
        );
    }
}

/**
 * Starts real-time Firestore listeners for the authenticated user or admin.
 */
function startDataSubscriptions() {
    teardownListeners();

    const profile = state.profile;
    const isAdmin = profile.role === "admin";
    const isTeacher = profile.role === "teacher";

    // Clear stale data before subscribing to new category/role streams
    state.notifications = [];
    state.readStates = new Map();
    state.allUsers = [];
    state.deliveryLogs = [];
    state.admin = { colleges: [], classes: [], academicNotifications: [], teacherAssignments: [] };
    state.adminMedical = {
        pharmacies: [],
        availability: [],
        deliveryRequests: [],
        reminders: [],
        searches: [],
        errors: {}
    };
    state.academic = {
        attendance: [],
        marks: [],
        notifications: [],
        loaded: { attendance: false, marks: false, notifications: false },
        errors: {}
    };
    state.initialNotifLoad = true;
    state.readStatesReady = false;

    if (isAdmin) {
        syncAdminSectionSubscriptions();

        schedulerInterval = setInterval(async () => {
            try {
                const count = await processDueScheduledNotifications(state.notifications);
                if (count > 0) {
                    showToast(`Dispatched ${count} scheduled notification(s)!`, "success");
                }
            } catch (err) {
                console.error("Scheduler check error:", err);
            }
        }, 15000);
    } else if (isTeacher) {
        state.teacher = {
            profile: null,
            assignments: [],
            academicNotifications: [],
            totalStudents: 0,
            loading: true,
            error: null
        };
        unsubTeacher = subscribeTeacherDashboard(
            profile,
            (teacher) => {
                state.teacher = teacher;
                renderActiveView(true);
            },
            (error) => {
                console.error("Teacher dashboard subscription failed:", error);
                state.teacher = { ...state.teacher, loading: false, error };
                renderActiveView(true);
            }
        );
        return;
    } else {
        unsubReadStates = subscribeUserReadStates(profile.uid, (stateMap) => {
            state.readStates = stateMap;
            state.readStatesReady = true;
            syncHeaderAndSidebarUI();
            renderActiveView(true);
        });

        unsubNotifications = subscribeUserNotifications(
            profile.category,
            Array.isArray(profile.locationKeys)
                ? profile.locationKeys
                : buildUserLocationKeys(profile.category, profile),
            (items) => {
                state.notifications = items;
                notifyNewIncomingAlerts(
                    profile.uid,
                    items,
                    state.readStates,
                    state.initialNotifLoad || !state.readStatesReady
                );
                state.initialNotifLoad = false;
                syncHeaderAndSidebarUI();
                renderActiveView(true);
            },
            () => {
                showToast("Could not load your category notifications.", "error");
            }
        );

        if (profile.category === "Medical") {
            syncMedicalUserDoc(profile.uid, profile).catch(() => {});
            try {
                unsubMedical = subscribeMedicalWorkspace(
                    profile,
                    (medicalData) => {
                        state.medical = medicalData;
                        checkDueMedicationReminders(profile.uid, medicalData.reminders);
                        syncHeaderAndSidebarUI();
                        renderActiveView(true);
                    },
                    (error, section) => {
                        console.warn(`Medical ${section} subscription unavailable:`, error);
                    }
                );
                medReminderInterval = setInterval(() => {
                    checkDueMedicationReminders(profile.uid, state.medical?.reminders || []);
                }, 30000);
            } catch (error) {
                console.error("Could not start Medical workspace subscriptions:", error);
            }
        }

        if (profile.category === "Student") {
            try {
                unsubAcademic = subscribeStudentAcademic(
                    profile,
                    (academic) => {
                        state.academic = academic;
                        syncHeaderAndSidebarUI();
                        renderActiveView(true);
                    },
                    (error, section) => {
                        console.warn(`Student ${section} records are unavailable:`, error);
                    }
                );
            } catch (error) {
                console.error("Could not start Student academic subscriptions:", error);
                state.academic.loaded = { attendance: true, marks: true, notifications: true };
                state.academic.errors = {
                    attendance: error,
                    marks: error,
                    notifications: error
                };
            }
        }
    }
}

function openMobileSidebar() {
    document.getElementById("sidebar")?.classList.add("open");
    document.getElementById("sidebarBackdrop")?.classList.remove("hidden");
}

function closeMobileSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarBackdrop")?.classList.add("hidden");
}

function bindShellControls() {
    document.getElementById("openSidebarBtn")?.addEventListener("click", openMobileSidebar);
    document.getElementById("closeSidebarBtn")?.addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        try {
            await logoutUser();
            showToast("Signed out of SmartNotify.", "info");
        } catch (error) {
            console.error(error);
            showToast("Sign out failed.", "error");
        }
    });

    const handleEnablePush = async () => {
        if (!state.profile) return;
        await enableBrowserNotifications(state.profile.uid);
        syncHeaderAndSidebarUI();
    };

    document.getElementById("enableNotificationsBtn")?.addEventListener("click", handleEnablePush);
    document.getElementById("enablePushSidebarBtn")?.addEventListener("click", handleEnablePush);

    document.getElementById("soundToggleBtn")?.addEventListener("click", () => {
        const enabled = toggleSoundPreference();
        syncHeaderAndSidebarUI();
        showToast(enabled ? "Notification sound enabled." : "Notification sound muted.", "info");
    });

    document.getElementById("topbarProfileBtn")?.addEventListener("click", () => {
        state.activeRoute = "profile";
        if (state.profile?.uid && typeof sessionStorage !== "undefined") {
            sessionStorage.setItem(`smartnotify_route_${state.profile.uid}`, state.activeRoute);
        }
        syncHeaderAndSidebarUI();
        renderActiveView();
    });
}

function initApp() {
    const loader = document.getElementById("appLoader");
    const authView = document.getElementById("authView");
    const appShell = document.getElementById("appShell");

    bindAuthUI();
    bindShellControls();

    onAuthStateChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) {
            teardownListeners();
            resetUserFilters();
            resetMedicalUiState();
            state.firebaseUser = null;
            state.profile = null;
            state.notifications = [];
            state.readStates = new Map();
            state.allUsers = [];
            state.deliveryLogs = [];
            state.admin = { colleges: [], classes: [], academicNotifications: [], teacherAssignments: [] };
            state.adminMedical = { pharmacies: [], availability: [], deliveryRequests: [], reminders: [], searches: [], errors: {} };
            state.academic = {
                attendance: [],
                marks: [],
                notifications: [],
                loaded: { attendance: false, marks: false, notifications: false },
                errors: {}
            };

            authView.classList.remove("hidden");
            appShell.classList.add("hidden");
            loader.classList.add("hidden");
            return;
        }

        try {
            loader.classList.remove("hidden");
            state.firebaseUser = firebaseUser;

            // Ensure registration writes and admin portal checks complete before bootstrapping UI
            await waitForPendingRegistration();
            await waitForPendingAdminCheck();
            if (!auth.currentUser) {
                return;
            }

            let profile = await fetchUserProfile(firebaseUser.uid);
            const verifiedAdmin = await checkIsAdmin(firebaseUser, profile);
            const verifiedTeacher = verifiedAdmin ? false : await checkIsTeacher(firebaseUser);
            if (
                (profile?.role === "admin" && !verifiedAdmin) ||
                (profile?.role === "teacher" && !verifiedTeacher)
            ) {
                await logoutUser();
                showToast("Staff access requires a valid Firebase custom claim.", "error");
                return;
            }

            // Normalize category casing if present, or prompt onboarding if profile/category is missing
            const normalizedCategory = CATEGORIES.find(
                (cat) => cat.toLowerCase() === String(profile?.category || "").toLowerCase()
            );

            if (!profile && !verifiedAdmin && !verifiedTeacher) {
                loader.classList.add("hidden");
                profile = await promptGoogleCategoryOnboarding(firebaseUser);
                loader.classList.remove("hidden");
            } else if (!profile && (verifiedAdmin || verifiedTeacher)) {
                // Admin authenticated via custom claim without a Firestore user doc yet
                profile = {
                    uid: firebaseUser.uid,
                    name: firebaseUser.displayName || "Administrator",
                    email: firebaseUser.email || "",
                    category: "Student",
                    role: verifiedAdmin ? "admin" : "teacher"
                };
            } else if (!verifiedAdmin && !verifiedTeacher && !normalizedCategory) {
                loader.classList.add("hidden");
                profile = await promptGoogleCategoryOnboarding(firebaseUser);
                loader.classList.remove("hidden");
            } else if (normalizedCategory && profile.category !== normalizedCategory) {
                profile = { ...profile, category: normalizedCategory };
            }

            resetUserFilters();
            state.profile = {
                ...profile,
                uid: firebaseUser.uid,
                role: verifiedAdmin ? "admin" : verifiedTeacher ? "teacher" : "user"
            };
            const isMedicalUser = !verifiedAdmin && !verifiedTeacher && state.profile.category === "Medical";
            const defaultRoute = verifiedAdmin
                ? "admin-student"
                : verifiedTeacher
                  ? "teacher-dashboard"
                  : state.profile.category === "Student"
                    ? "student-dashboard"
                    : isMedicalUser
                      ? "medical-home"
                      : "dashboard";
            const savedRoute = typeof sessionStorage !== "undefined"
                ? sessionStorage.getItem(`smartnotify_route_${firebaseUser.uid}`)
                : null;
            const isStudentRole = !verifiedAdmin && !verifiedTeacher && state.profile.category === "Student";
            const validSavedAdminRoute = !verifiedAdmin || ["admin-student", "admin-farmer", "admin-medical", "profile"].includes(savedRoute);
            state.activeRoute = savedRoute && validSavedAdminRoute && canAccessRoute(savedRoute, verifiedAdmin, verifiedTeacher, isStudentRole, isMedicalUser)
                ? savedRoute
                : defaultRoute;

            authView.classList.add("hidden");
            appShell.classList.remove("hidden");

            syncHeaderAndSidebarUI();
            startDataSubscriptions();
            renderActiveView();

            if (!fcmUnsubscribe) {
                fcmUnsubscribe = await attachForegroundFcmListener();
            }
        } catch (error) {
            if (error?.message !== "Onboarding canceled") {
                console.error("Session bootstrap error:", error);
                showToast("Failed to load your profile. Please sign in again.", "error");
            }
        } finally {
            loader.classList.add("hidden");
        }
    });
}

if (typeof document !== "undefined") {
    initApp();
}
