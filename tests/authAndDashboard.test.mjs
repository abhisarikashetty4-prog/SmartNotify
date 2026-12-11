import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
    validateRegistrationInput,
    buildUserProfilePayload,
    friendlyAuthError,
    hasAdminRole,
    normalizeIndianPhoneNumber,
    waitForPendingRegistration,
    waitForPendingAdminCheck
} from "../src/js/auth.js";
import { canAccessRoute } from "../src/js/app.js";
import {
    filterNotificationsForCategory,
    sortNotificationsByDate
} from "../src/js/notifications.js";
import {
    decodeWmoWeatherCode,
    executeFarmerEquipmentSearch,
    executeFarmerFertilizerSearch,
    executeFarmerSeedSearch,
    fetchLiveWeatherByCoords,
    filterAndSortSeedCatalogue,
    filterEquipmentCatalogue,
    filterFertilizerCatalogue,
    filterUserNotifications,
    getFarmerDashboardTopics,
    isRainfallAlertNotification,
    isSeedAvailabilityNotification,
    loadFarmerEquipmentByBrowserLocation,
    loadFarmerEquipmentByLocationQuery,
    loadFarmerSeedsByBrowserLocation,
    loadFarmerSeedsByLocationQuery,
    loadFarmerWeatherByBrowserLocation,
    loadFarmerWeatherByLocationQuery,
    partitionFarmerDashboardSections,
    refreshFarmerSeedMarket,
    refreshFarmerWeather,
    renderFarmerCropGuidanceSection,
    renderFarmerEquipmentSection,
    renderFarmerFertilizerInfoSection,
    renderFarmerSeedsInformationSection,
    resetFarmerCropGuidanceState,
    resetFarmerEquipmentState,
    resetFarmerFertilizerState,
    resetFarmerSeedState,
    resetFarmerWeatherState,
    resetUserFilters,
    reverseGeocodeCoordinates,
    searchCropGuidance,
    selectCropGuidanceCrop
} from "../src/js/userDashboard.js";
import { CROP_GUIDANCE_CATALOGUE } from "../src/js/cropGuidanceData.js";
import { PRICE_UNAVAILABLE_MESSAGE, SEED_CATALOGUE, resolveSeedPriceRecord } from "../src/js/seedCatalogue.js";
import {
    EQUIPMENT_PRICE_UNAVAILABLE,
    FARM_EQUIPMENT_CATALOGUE,
    FERTILIZER_CATALOGUE,
    resolveEquipmentPriceRecord
} from "../src/js/farmerCatalogData.js";
import {
    academicNotificationStateId,
    aggregateAttendanceBySubject,
    calculateAttendancePercentage,
    calculateMarksPercentage,
    calculateOverallAttendance,
    getUpcomingAssignments,
    getUpcomingExams,
    isAiSubjectMark,
    isRelevantAcademicNotification,
    isTimetableNotification
} from "../src/js/academicDashboard.js";
import {
    CATEGORIES,
    CATEGORY_META,
    buildAudienceLocationKeys,
    buildUserLocationKeys
} from "../src/js/utils.js";
import teacherDomain from "../functions/teacherDomain.js";
import { resolveApiBaseUrl } from "../src/js/firebase.js";
import serverHandlers from "../server/handlers.js";
import serverAuthMiddleware from "../server/authMiddleware.js";
import pharmacyDirectory from "../server/pharmacyDirectory.js";
import medicineDirectory from "../server/medicineDirectory.js";
import seedDirectory from "../server/seedDirectory.js";
import equipmentDirectory from "../server/equipmentDirectory.js";
import loadEnv from "../server/loadEnv.js";
import { callHttpBackend } from "../src/js/api.js";
import {
    calculateDistanceKm,
    filterPharmacies,
    matchUrgentPharmacies,
    buildPharmacySearchMapsUrl,
    buildPharmacyMapsUrl,
    buildPharmacyMapLocationUrl,
    parseJsonResponseSafely,
    parseOverpassPharmacyElement,
    parseNominatimPharmacyResult,
    geocodeLocationQuery,
    fetchOverpassPharmacies,
    searchNearbyPharmacies,
    getConfirmedAvailabilityForPharmacy,
    parseOpenFdaLabelResult,
    parseMedicineSearchQuery,
    translateMedicineSynonyms,
    searchMedicineInfo,
    classifyReminderSlots,
    generateMedicalChatReply,
    DELIVERY_STATUSES,
    MEDICAL_EMERGENCY_MESSAGE
} from "../src/js/medicalService.js";
import {
    filterAdminNotificationsBySection,
    filterAdminUsersBySection,
    filterAdminDeliveryRequests
} from "../src/js/adminDashboard.js";
import {
    executeSequencedPharmacySearch,
    executeDeviceLocationPharmacySearch,
    executeUrgentAvailabilitySearch,
    executeUrgentDeviceLocationSearch,
    resolveBrowserCoordinates,
    getMedicalPharmacyState,
    getMedicalUrgentState,
    resetMedicalUiState
} from "../src/js/medicalDashboard.js";

const SAMPLE_NOTIFICATIONS = [
    {
        id: "n-student-sent-1",
        title: "DBMS Assignment 3 Due",
        message: "Submit ER diagram PDF by 5 PM.",
        category: "Student",
        topic: "Assignment Deadlines",
        priority: "High",
        notifyDate: "2026-12-01",
        notifyTime: "10:00",
        status: "Sent"
    },
    {
        id: "n-student-sched-2",
        title: "Upcoming Winter Break Notice",
        message: "Scheduled future notice.",
        category: "Student",
        topic: "Holiday Announcements",
        priority: "Low",
        notifyDate: "2026-12-15",
        notifyTime: "09:00",
        status: "Scheduled"
    },
    {
        id: "n-medical-sent-1",
        title: "24x7 Pharmacy Duty Roster",
        message: "City Care Pharmacy open overnight for emergency medicines.",
        category: "Medical",
        topic: "Emergency Medicine Shop Notifications",
        priority: "High",
        notifyDate: "2026-12-01",
        notifyTime: "20:00",
        status: "Sent"
    },
    {
        id: "n-farmer-sent-1",
        title: "Heavy Rainfall Alert",
        message: "Moderate to heavy rain expected across northern taluks.",
        category: "Farmer",
        topic: "Rainfall Alerts",
        priority: "High",
        notifyDate: "2026-12-02",
        notifyTime: "06:30",
        status: "Sent"
    },
    {
        id: "n-farmer-sent-2",
        title: "Paddy Seed Stock Update",
        message: "Certified seeds available at Block Agriculture Center.",
        category: "Farmer",
        topic: "Seed Availability Notifications",
        priority: "Medium",
        notifyDate: "2026-11-30",
        notifyTime: "08:00",
        status: "Sent"
    }
];

test("1-3. Student registration validation and fixed category roles in user profiles", () => {
    for (const category of ["Student", "Medical", "Farmer"]) {
        const validation = validateRegistrationInput({
            name: `${category} Test User`,
            email: `${category.toLowerCase()}@example.com`,
            password: "password123",
            confirmPassword: "password123",
            category: "Student",
            collegeName: "Test College",
            studentId: "USN001",
            studentClass: "CSE",
            semester: "3"
        });
        assert.equal(validation.valid, true, `${category} registration should validate`);

        const profile = buildUserProfilePayload({
            uid: `uid-${category.toLowerCase()}`,
            name: `  ${category} Test User `,
            email: ` ${category.toUpperCase()}@Example.com `,
            category,
            organization: "Test Org",
            createdAt: "SERVER_TS",
            updatedAt: "SERVER_TS"
        });

        assert.equal(profile.uid, `uid-${category.toLowerCase()}`);
        assert.equal(profile.name, `${category} Test User`);
        assert.equal(profile.email, `${category.toLowerCase()}@example.com`);
        assert.equal(profile.category, category);
        assert.equal(profile.role, category.toLowerCase(), "New accounts carry their fixed category role");
        assert.equal(profile.browserPushEnabled, false);
    }
});

test("4. Category-based notification filtering strictly isolates Student, Medical, and Farmer feeds", () => {
    const studentFeed = filterNotificationsForCategory(SAMPLE_NOTIFICATIONS, "Student", "Sent");
    assert.deepEqual(
        studentFeed.map((n) => n.id),
        ["n-student-sent-1"],
        "Student feed should only contain Sent Student notifications (excluding Scheduled & other categories)"
    );

    const medicalFeed = filterNotificationsForCategory(SAMPLE_NOTIFICATIONS, "Medical", "Sent");
    assert.deepEqual(
        medicalFeed.map((n) => n.id),
        ["n-medical-sent-1"],
        "Medical feed should only contain Sent Medical notifications"
    );

    const farmerFeed = sortNotificationsByDate(
        filterNotificationsForCategory(SAMPLE_NOTIFICATIONS, "Farmer", "Sent"),
        "newest"
    );
    assert.deepEqual(
        farmerFeed.map((n) => n.id),
        ["n-farmer-sent-1", "n-farmer-sent-2"],
        "Farmer feed should contain only Sent Farmer notifications sorted newest first"
    );
});

test("4c. Farmer and Medical feeds require matching location audiences and hide expired notices", () => {
    const userLocations = buildUserLocationKeys("Farmer", { village: "Hosa Halli", district: "Mysuru" });
    const today = new Date();
    const activeDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const notices = [
        { id: "local", category: "Farmer", status: "Sent", location: "Mysuru", audienceLocations: buildAudienceLocationKeys("Mysuru"), expiryDate: activeDate },
        { id: "other", category: "Farmer", status: "Sent", location: "Bengaluru", audienceLocations: buildAudienceLocationKeys("Bengaluru"), expiryDate: activeDate },
        { id: "expired", category: "Farmer", status: "Sent", audienceLocations: ["all"], expiryDate: "2000-01-01" }
    ];
    assert.deepEqual(
        filterNotificationsForCategory(notices, "Farmer", "Sent", userLocations).map((item) => item.id),
        ["local"]
    );
    assert.ok(buildUserLocationKeys("Medical", { location: "Mysuru, Karnataka" }).includes("place:mysuru"));
});

test("4b. User dashboard search, topic, priority, read/unread filtering and resetUserFilters", () => {
    const readStates = new Map([["n-farmer-sent-2", { read: true }]]);
    const farmerItems = filterNotificationsForCategory(SAMPLE_NOTIFICATIONS, "Farmer", "Sent");

    const unreadOnly = filterUserNotifications(farmerItems, readStates, {
        search: "",
        topic: "All",
        priority: "All",
        readStatus: "Unread",
        sortOrder: "newest"
    });
    assert.deepEqual(unreadOnly.map((n) => n.id), ["n-farmer-sent-1"]);

    const searchByTopic = filterUserNotifications(farmerItems, readStates, {
        search: "seed",
        topic: "Seed Availability Notifications",
        priority: "Medium",
        readStatus: "Read",
        sortOrder: "newest"
    });
    assert.deepEqual(searchByTopic.map((n) => n.id), ["n-farmer-sent-2"]);

    // Verify resetUserFilters clears stale state safely
    resetUserFilters();
    const afterReset = filterUserNotifications(farmerItems, readStates);
    assert.equal(afterReset.length, 2);
});

test("5. Firestore security rules enforce profile creation, academic ownership, and scoped notifications", () => {
    const rules = fs.readFileSync(
        path.join(process.cwd(), "firestore.rules"),
        "utf8"
    );

    assert.match(rules, /function validSelfRole\(data\)/);
    assert.match(rules, /category in \['Student', 'Medical', 'Farmer'\]/);
    assert.match(rules, /request\.auth\.token\.admin == true/);
    assert.match(rules, /request\.auth\.token\.phone_number/);
    assert.match(rules, /request\.resource\.data\.role == resource\.data\.role/);
    assert.match(rules, /match \/teachers\/\{uid\}/);
    assert.match(rules, /match \/notificationStates\/\{notificationId\}/);
    assert.match(rules, /match \/attendance\/\{recordId\}/);
    assert.match(rules, /match \/marks\/\{recordId\}/);
    assert.match(rules, /ownsAcademicRecord\(resource\.data\)/);
    assert.match(rules, /allow create: if isAdmin\(\) && validAttendanceRecord/);
    assert.match(rules, /allow update: if isAdmin\(\) && validMarksRecord/);
    assert.match(rules, /match \/academicNotifications\/\{notificationId\}/);
    assert.match(rules, /function hasLocationAudience\(data\)/);
    assert.match(rules, /audienceLocations\.hasAny\(profile\.locationKeys\)/);
    assert.match(rules, /match \/colleges\/\{collegeId\}/);
    assert.match(rules, /match \/classes\/\{classId\}/);
    assert.match(rules, /matchesStudentScope\(resource\.data\)/);
    assert.match(rules, /function teacherAssignmentMatches\(data\)/);
    assert.match(rules, /validTeacherAcademicNotification\(request\.resource\.data\)/);
    assert.match(rules, /match \/assignments\/\{assignmentId\}/);
    assert.match(rules, /allow delete: if isAdmin\(\);/);

    const indexes = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firestore.indexes.json"), "utf8"));
    assert.ok(indexes.indexes.some((index) => index.collectionGroup === "academicNotifications"));

    const functions = fs.readFileSync(path.join(process.cwd(), "functions", "index.js"), "utf8");
    assert.match(functions, /exports\.createTeacherAccount = onCall/);
    assert.match(functions, /if \(!\(await isVerifiedAdminUid\(request\.auth\)\)\)/);
    assert.match(functions, /exports\.saveTeacherAttendance = onCall/);
    assert.match(functions, /exports\.saveTeacherMarks = onCall/);
    assert.match(functions, /exports\.getTeacherClassRoster = onCall/);
    assert.match(functions, /exports\.saveCollegeRecord = onCall/);
    assert.match(functions, /exports\.updateStudentAcademicProfile = onCall/);
    assert.match(functions, /exports\.updateTeacherAssignments = onCall/);
    assert.match(functions, /exports\.migrateLocationScopedNotifications = onCall/);

    // Ensure all 3 categories have full metadata
    assert.deepEqual(CATEGORIES, ["Student", "Medical", "Farmer"]);
    assert.ok(CATEGORY_META.Student.topics.length >= 6);
    assert.ok(CATEGORY_META.Medical.topics.length >= 4);
    assert.ok(CATEGORY_META.Farmer.topics.length >= 6);
});

test("Teacher routes require a verified Teacher and session attendance aggregates by subject", () => {
    assert.equal(canAccessRoute("teacher-attendance", false, true, false), true);
    assert.equal(canAccessRoute("teacher-marks", false, false, true), false);
    assert.equal(canAccessRoute("teacher-exams", true, false, false), false);
    assert.equal(canAccessRoute("teacher-assignments", false, false, false), false);

    const subjects = aggregateAttendanceBySubject([
        { subject: "Artificial Intelligence", totalClasses: 1, attendedClasses: 1 },
        { subject: "Artificial Intelligence", totalClasses: 1, attendedClasses: 0 },
        { subject: "DBMS", totalClasses: 1, attendedClasses: 1 },
        { subject: "DBMS", totalClasses: 0, attendedClasses: 0 }
    ]);
    assert.deepEqual(subjects, [
        { subject: "Artificial Intelligence", totalClasses: 2, attendedClasses: 1 },
        { subject: "DBMS", totalClasses: 1, attendedClasses: 1 }
    ]);
});

test("Teacher assignment and academic record keys are deterministic and date validation rejects invalid dates", () => {
    const { assignmentDocumentId, academicRecordId, isValidDate, isAiSubject } = teacherDomain;
    assert.equal(
        assignmentDocumentId("ABC College", "CSE-A", 3),
        assignmentDocumentId(" abc college ", "cse-a", 3)
    );
    const attendanceKey = (uid, date) =>
        academicRecordId([uid, "assignment-1", "Artificial Intelligence", date]);
    assert.equal(attendanceKey("student-a", "2026-12-01"), attendanceKey("student-a", "2026-12-01"));
    assert.notEqual(attendanceKey("student-a", "2026-12-01"), attendanceKey("student-a", "2026-12-02"));
    assert.equal(isValidDate("2026-12-01"), true);
    assert.equal(isValidDate("2026-02-30"), false);
    assert.equal(isAiSubject("AI & Machine Learning"), true);
    assert.equal(isAiSubject("DBMS"), false);
});

test("6. Authentication validation & friendly Firebase error mapping", async () => {
    // Wait helper resolves immediately when no registration is in flight
    await assert.doesNotReject(() => waitForPendingRegistration());

    assert.equal(
        validateRegistrationInput({
            name: "   ",
            email: "a@b.com",
            password: "secret",
            category: "Student"
        }).valid,
        false
    );

    assert.equal(
        validateRegistrationInput({
            name: "Aarav",
            email: "invalid-email",
            password: "secret",
            category: "Student"
        }).valid,
        false
    );

    assert.equal(
        validateRegistrationInput({
            name: "Aarav",
            email: "a@b.com",
            password: "123",
            category: "Student"
        }).valid,
        false
    );

    assert.equal(
        validateRegistrationInput({
            name: "Aarav",
            email: "a@b.com",
            password: "password123",
            confirmPassword: "differentPassword",
            category: "Student"
        }).valid,
        false
    );

    assert.equal(
        validateRegistrationInput({
            name: "Aarav",
            email: "a@b.com",
            password: "password123",
            category: "UnknownRole"
        }).valid,
        false
    );

    const expectedErrorCodes = [
        "auth/email-already-in-use",
        "auth/invalid-email",
        "auth/missing-password",
        "auth/invalid-credential",
        "auth/wrong-password",
        "auth/user-not-found",
        "auth/weak-password",
        "auth/user-disabled",
        "auth/operation-not-allowed",
        "auth/popup-closed-by-user",
        "auth/popup-blocked",
        "auth/network-request-failed",
        "auth/too-many-requests"
    ];

    for (const code of expectedErrorCodes) {
        const msg = friendlyAuthError({ code });
        assert.ok(msg.length > 10 && !msg.includes("auth/"), `Expected friendly message for ${code}, got: ${msg}`);
    }
});

test("7. Admin role isolation, separate Admin Login error mapping, and route guards", async () => {
    await assert.doesNotReject(() => waitForPendingAdminCheck());

    // Regular users (Student, Medical, Farmer) must NEVER satisfy hasAdminRole
    for (const cat of ["Student", "Medical", "Farmer"]) {
        assert.equal(hasAdminRole({}, { role: "user", category: cat }), false);
        assert.equal(hasAdminRole({ admin: false }, { role: "user", category: cat }), false);
        assert.equal(hasAdminRole({}, { role: "admin", category: cat }), false);
    }

    // Admin authorization must come from the Firebase Auth custom claim only.
    assert.equal(hasAdminRole({ admin: true }, { role: "user" }), true);
    assert.equal(hasAdminRole({}, { role: "admin" }), false);

    // Non-admins must be blocked from all admin routes
    for (const adminRoute of [
        "admin-overview",
        "admin-manage",
        "admin-history",
        "admin-logs",
        "admin-users"
    ]) {
        assert.equal(canAccessRoute(adminRoute, false), false, `Non-admin blocked from ${adminRoute}`);
        assert.equal(canAccessRoute(adminRoute, true), true, `Admin allowed on ${adminRoute}`);
    }

    // Regular routes remain accessible
    assert.equal(canAccessRoute("dashboard", false), true);
    assert.equal(canAccessRoute("history", false), true);
    assert.equal(canAccessRoute("profile", false), true);
    assert.equal(canAccessRoute("teacher-dashboard", false, false), false);
    assert.equal(canAccessRoute("teacher-dashboard", false, true), true);
    assert.equal(canAccessRoute("admin-users", false, true), false);

    // Separate Admin Login denial message
    const deniedMsg = friendlyAuthError({ code: "smartnotify/not-admin" });
    assert.match(deniedMsg, /Access Denied/i);

    // Verify firestore.rules prevents self-promotion & mismatched UID
    const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    assert.match(rules, /request\.resource\.data\.uid == uid/);
    assert.match(rules, /request\.resource\.data\.role == resource\.data\.role/);
});

test("8. Student registration requires profile fields and phone numbers use +91 validation", () => {
    const base = {
        name: "Aarav",
        email: "aarav@example.com",
        password: "password123",
        confirmPassword: "password123",
        category: "Student",
        collegeName: "Test College",
        studentId: "USN100",
        studentClass: "CSE",
        semester: "5"
    };
    assert.equal(validateRegistrationInput(base).valid, true);
    assert.equal(validateRegistrationInput({ ...base, collegeName: "" }).valid, false);
    assert.equal(validateRegistrationInput({ ...base, category: "Farmer" }).valid, false);
    assert.equal(normalizeIndianPhoneNumber("98765 43210"), "+919876543210");
    assert.equal(normalizeIndianPhoneNumber("+91 98765 43210"), "+919876543210");
    assert.throws(() => normalizeIndianPhoneNumber("12345"), /Indian mobile number/);
    assert.throws(() => normalizeIndianPhoneNumber("+1 202 555 0100"), /Indian mobile number/);
});

test("9. Student-only routes, academic scope, and calculations preserve individual privacy", () => {
    assert.equal(canAccessRoute("student-dashboard", false, false, true), true);
    assert.equal(canAccessRoute("academic-history", false, false, false), false);
    assert.equal(canAccessRoute("category-alerts", false, false, false), false);
    assert.equal(canAccessRoute("student-dashboard", false, false, false), false);

    const profile = {
        uid: "auth-student-a",
        category: "Student",
        collegeName: "North College",
        class: "CSE-3A",
        semester: 3
    };
    const ownNotice = {
        collegeName: "North College",
        class: "CSE-3A",
        semester: 3
    };
    assert.equal(isRelevantAcademicNotification(ownNotice, profile), true);
    assert.equal(isRelevantAcademicNotification({ ...ownNotice, class: "CSE-3B" }, profile), false);
    assert.equal(isRelevantAcademicNotification({ ...ownNotice, semester: 4 }, profile), false);
    assert.equal(isRelevantAcademicNotification({ ...ownNotice, collegeName: "South College" }, profile), false);
    assert.equal(isRelevantAcademicNotification(ownNotice, { ...profile, category: "Farmer" }), false);
    assert.equal(academicNotificationStateId("notice-1"), "academic-notice-1");

    const academicSource = fs.readFileSync(
        path.join(process.cwd(), "src", "js", "academicDashboard.js"),
        "utf8"
    );
    assert.match(academicSource, /const uid = auth\.currentUser\?\.uid/);
    assert.match(academicSource, /where\("studentUid", "==", uid\)/);

    assert.equal(calculateAttendancePercentage(18, 20), 90);
    assert.equal(calculateAttendancePercentage(0, 0), null);
    assert.equal(calculateAttendancePercentage(21, 20), null);
    assert.deepEqual(
        calculateOverallAttendance([
            { attendedClasses: 9, totalClasses: 10 },
            { attendedClasses: 3, totalClasses: 5 }
        ]),
        { attendedClasses: 12, totalClasses: 15, percentage: 80 }
    );
    assert.equal(calculateOverallAttendance([]), null);
    assert.equal(calculateMarksPercentage(17, 20), 85);
    assert.equal(calculateMarksPercentage(10, 0), null);

    assert.equal(isAiSubjectMark({ subject: "Artificial Intelligence" }), true);
    assert.equal(isAiSubjectMark({ subject: "AI/ML" }), true);
    assert.equal(isAiSubjectMark({ subject: "Railway Engineering" }), false);

    const now = new Date("2026-12-09T12:00:00");
    const notifications = [
        { id: "late", type: "assignment", deadline: "2026-12-08" },
        { id: "soon", type: "assignment", deadline: "2026-12-10" },
        { id: "exam-today-late", type: "exam", examDate: "2026-12-09", examTime: "6:00 PM" },
        { id: "exam-today-past", type: "exam", examDate: "2026-12-09", examTime: "9:00 AM" },
        { id: "exam-later", type: "exam", examDate: "2026-12-11", examTime: "09:00" },
        { id: "exam-past", type: "exam", examDate: "2026-12-08", examTime: "09:00" }
    ];
    assert.deepEqual(getUpcomingAssignments(notifications, now).map((item) => item.id), ["soon"]);
    assert.deepEqual(getUpcomingExams(notifications, now).map((item) => item.id), ["exam-today-late", "exam-later"]);
});

test("10. Location key normalization, local/global filtering, Cloud Function scope, and rules integrity", () => {
    assert.deepEqual(buildAudienceLocationKeys("Mysuru"), ["place:mysuru"]);
    assert.deepEqual(buildAudienceLocationKeys("Mysuru, Mandya"), ["place:mysuru-mandya", "place:mysuru", "place:mandya"]);
    assert.deepEqual(buildAudienceLocationKeys("All locations"), ["all"]);
    assert.deepEqual(buildAudienceLocationKeys(""), ["all"]);

    const farmerKeys = buildUserLocationKeys("Farmer", { village: "Hosa Halli", district: "Mysuru" });
    const medicalKeys = buildUserLocationKeys("Medical", { location: "Bengaluru" });
    const mixedFeed = [
        { id: "f-local", category: "Farmer", status: "Sent", audienceLocations: ["place:mysuru"] },
        { id: "f-global", category: "Farmer", status: "Sent", audienceLocations: ["all"] },
        { id: "m-local", category: "Medical", status: "Sent", audienceLocations: ["place:bengaluru"] }
    ];

    const farmerMatching = filterNotificationsForCategory(mixedFeed, "Farmer", "Sent", farmerKeys);
    assert.deepEqual(farmerMatching.map((item) => item.id), ["f-local", "f-global"]);
    assert.deepEqual(
        filterUserNotifications(farmerMatching, new Map(), { locationScope: "Local" }).map((item) => item.id),
        ["f-local"]
    );
    assert.deepEqual(
        filterUserNotifications(farmerMatching, new Map(), { locationScope: "Global" }).map((item) => item.id),
        ["f-global"]
    );
    assert.deepEqual(
        filterNotificationsForCategory(mixedFeed, "Medical", "Sent", medicalKeys).map((item) => item.id),
        ["m-local"]
    );

    const functionsSource = fs.readFileSync(path.join(process.cwd(), "functions", "index.js"), "utf8");
    assert.match(functionsSource, /^function requireAdmin\(request\)/m);
    assert.match(functionsSource, /^function normalizeCatalogId\(value\)/m);
    assert.match(functionsSource, /^function validateCatalogText\(value, label\)/m);
    assert.match(functionsSource, /^function deriveUserLocationKeys\(category, profile\)/m);
    assert.match(functionsSource, /exports\.deleteCollegeRecord = onCall/);
    assert.match(functionsSource, /exports\.deleteClassRecord = onCall/);
    assert.match(functionsSource, /exports\.deleteUserAccount = onCall/);
    assert.match(functionsSource, /You cannot revoke your own Admin privileges/);
    assert.match(functionsSource, /deleteCollectionDocs\(db\.collection\("teachers"\)\.doc\(targetUid\)\.collection\("assignments"\)\)/);

    const rulesSource = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    assert.match(rulesSource, /match \/\{path=\*\*}\/assignments\/\{assignmentId\}/);
    assert.match(rulesSource, /resource\.data\.category == 'Farmer'/);
    assert.match(rulesSource, /resource\.data\.category == 'Medical'/);

    const indexes = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firestore.indexes.json"), "utf8"));
    assert.ok(
        indexes.fieldOverrides?.some(
            (override) => override.collectionGroup === "assignments" && override.fieldPath === "collegeName"
        )
    );

    const notificationsSource = fs.readFileSync(path.join(process.cwd(), "src", "js", "notifications.js"), "utf8");
    assert.doesNotMatch(notificationsSource, /\bpublish\(\)/);
    assert.match(notificationsSource, /profileUpdates\.role = profileUpdates\.category\.toLowerCase\(\)/);
});

test("11. Phase 6 RBAC route matrix, security rules hardening, and UI/CSS integrity", () => {
    const adminRoutes = ["admin-overview", "admin-manage", "admin-history", "admin-logs", "admin-users", "admin-setup"];
    const teacherRoutes = ["teacher-dashboard", "teacher-attendance", "teacher-marks", "teacher-assignments", "teacher-exams"];
    const studentRoutes = ["student-dashboard", "academic-history", "category-alerts"];
    const commonRoutes = ["dashboard", "history", "profile"];

    for (const route of adminRoutes) {
        assert.equal(canAccessRoute(route, true, false, false), true);
        assert.equal(canAccessRoute(route, false, true, false), false);
        assert.equal(canAccessRoute(route, false, false, true), false);
        assert.equal(canAccessRoute(route, false, false, false), false);
    }
    for (const route of teacherRoutes) {
        assert.equal(canAccessRoute(route, false, true, false), true);
        assert.equal(canAccessRoute(route, true, false, false), false);
        assert.equal(canAccessRoute(route, false, false, true), false);
        assert.equal(canAccessRoute(route, false, false, false), false);
    }
    for (const route of studentRoutes) {
        assert.equal(canAccessRoute(route, false, false, true), true);
        assert.equal(canAccessRoute(route, true, false, false), false);
        assert.equal(canAccessRoute(route, false, true, false), false);
        assert.equal(canAccessRoute(route, false, false, false), false);
    }
    for (const route of commonRoutes) {
        assert.equal(canAccessRoute(route, false, false, false), true, `Farmer/Medical allowed on ${route}`);
    }
    assert.equal(canAccessRoute("profile", true, false, false), true);
    assert.equal(canAccessRoute("profile", false, true, false), true);
    assert.equal(canAccessRoute("profile", false, false, true), true);

    const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    assert.doesNotMatch(rules, /if\s+true\b/);
    assert.match(rules, /match \/deliveryLogs\/\{logId\}/);

    const css = fs.readFileSync(path.join(process.cwd(), "src", "styles", "main.css"), "utf8");
    assert.match(css, /input\[type="number"\]/);
    assert.match(css, /\.recaptcha-container:empty/);

    const adminSource = fs.readFileSync(path.join(process.cwd(), "src", "js", "adminDashboard.js"), "utf8");
    assert.doesNotMatch(adminSource, /class="filter-bar"\s+style="grid-template-columns:/);
    assert.match(adminSource, /createAcademicAnnouncementForm/);

    const teacherSource = fs.readFileSync(path.join(process.cwd(), "src", "js", "teacherDashboard.js"), "utf8");
    assert.doesNotMatch(teacherSource, /window\.confirm/);
    assert.match(teacherSource, /confirmModal\(/);

    // Verify all relative JS imports resolve to existing files
    for (const file of fs.readdirSync(path.join(process.cwd(), "src", "js"))) {
        if (!file.endsWith(".js")) continue;
        const src = fs.readFileSync(path.join(process.cwd(), "src", "js", file), "utf8");
        const matches = src.matchAll(/from\s+["'](\.[^"']+)["']/g);
        for (const m of matches) {
            const target = path.resolve(process.cwd(), "src", "js", m[1]);
            assert.ok(fs.existsSync(target), `Missing imported file ${m[1]} in ${file}`);
        }
    }
});

test("12. Production deployment config: Vercel SPA rewrites, Render CORS/handlers, and env safety", async () => {
    assert.equal(resolveApiBaseUrl("https://smartnotify-api.onrender.com/", true), "https://smartnotify-api.onrender.com");
    assert.equal(resolveApiBaseUrl("http://localhost:3000", true), "");
    assert.equal(resolveApiBaseUrl("http://127.0.0.1:3000", true), "");
    assert.equal(resolveApiBaseUrl("http://localhost:3000", false), "http://localhost:3000");

    const { parseAllowedOrigins, isOriginAllowed, errorStatusCode, createHandlers, BackendError } = serverHandlers;
    const prodOrigins = parseAllowedOrigins("https://smartnotify.vercel.app/, https://app.example.com", "production");
    assert.deepEqual(prodOrigins, ["https://smartnotify.vercel.app", "https://app.example.com"]);
    assert.equal(isOriginAllowed("https://smartnotify.vercel.app", prodOrigins), true);
    assert.equal(isOriginAllowed("https://evil.example.com", prodOrigins), false);
    assert.deepEqual(parseAllowedOrigins("", "production"), []);

    assert.equal(errorStatusCode("unauthenticated"), 401);
    assert.equal(errorStatusCode("permission-denied"), 403);
    assert.equal(errorStatusCode("invalid-argument"), 400);

    const stubProxy = new Proxy(() => stubProxy, {
        get: (_t, prop) => (prop === "then" ? undefined : stubProxy),
        apply: () => stubProxy
    });
    const { handlers } = createHandlers({
        admin: { firestore: { FieldValue: { serverTimestamp: () => "TS", delete: () => "DEL" } }, auth: () => stubProxy },
        db: stubProxy,
        messaging: stubProxy
    });
    await assert.rejects(() => handlers.verifyAdminAccess(null), (err) => err instanceof BackendError && err.code === "unauthenticated");
    await assert.rejects(() => handlers.verifyAdminAccess({ uid: "u1", token: { admin: false } }), (err) => err instanceof BackendError && err.code === "permission-denied");
    await assert.rejects(() => handlers.setUserAdminRole({ uid: "a1", token: { admin: true } }, { targetUid: "a1", role: "user" }), (err) => err instanceof BackendError && err.code === "failed-precondition");
    await assert.rejects(() => handlers.deleteUserAccount({ uid: "a1", token: { admin: true } }, { targetUid: "a1" }), (err) => err instanceof BackendError && err.code === "failed-precondition");

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"));
    assert.equal(vercelConfig.buildCommand, "npm run build");
    assert.equal(vercelConfig.outputDirectory, "dist");
    assert.ok(vercelConfig.rewrites?.some((r) => r.source === "/(.*)" && r.destination === "/index.html"));

    const envExample = fs.readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
    assert.match(envExample, /VITE_API_BASE_URL=/);
    assert.match(envExample, /ALLOWED_ORIGINS=/);
    assert.match(envExample, /FIREBASE_PRIVATE_KEY=/);
    assert.doesNotMatch(envExample, /MIIEv/);
});

test("13. Medical Assistance route isolation, pharmacy/reminder/chat logic, and Firestore rules", async () => {
    const medicalRoutes = [
        "medical-home",
        "medical-search",
        "medical-reminders",
        "medical-deliveries",
        "medical-chat"
    ];
    for (const route of medicalRoutes) {
        assert.equal(canAccessRoute(route, false, false, false, true), true, `Medical user allowed on ${route}`);
        assert.equal(canAccessRoute(route, false, false, false, false), false, `Farmer blocked from ${route}`);
        assert.equal(canAccessRoute(route, false, false, true, false), false, `Student blocked from ${route}`);
        assert.equal(canAccessRoute(route, false, true, false, false), false, `Teacher blocked from ${route}`);
        assert.equal(canAccessRoute(route, true, false, false, false), false, `Admin blocked from ${route}`);
    }
    assert.equal(canAccessRoute("medical-pharmacies", false, false, false, true), false, "Removed Nearby Pharmacies route must not be active");
    assert.equal(canAccessRoute("dashboard", false, false, false, true), false, "Medical blocked from Farmer dashboard");
    assert.equal(canAccessRoute("student-dashboard", false, false, false, true), false);
    assert.equal(canAccessRoute("admin-overview", false, false, false, true), false);
    assert.equal(canAccessRoute("history", false, false, false, true), true);
    assert.equal(canAccessRoute("profile", false, false, false, true), true);

    assert.ok(calculateDistanceKm(12.2958, 76.6394, 12.3051, 76.6552) > 0);
    const sortedPharmacies = filterPharmacies(
        [
            { id: "p-far", name: "Far Pharmacy", area: "Mysuru", pincode: "570008", lat: 12.4, lng: 76.8 },
            { id: "p-near", name: "Near Pharmacy", area: "Mysuru", pincode: "570001", lat: 12.297, lng: 76.64 },
            { id: "p-other", name: "Other City", area: "Bengaluru", pincode: "560001", lat: 12.97, lng: 77.59 }
        ],
        { areaQuery: "Mysuru", userCoords: { lat: 12.2958, lng: 76.6394 } }
    );
    assert.deepEqual(sortedPharmacies.map((p) => p.id), ["p-near", "p-far"]);

    const confirmed = getConfirmedAvailabilityForPharmacy(
        [
            { pharmacyId: "p-near", medicineName: "Paracetamol", confirmedByPharmacy: true, available: true },
            { pharmacyId: "p-near", medicineName: "UnconfirmedDrug", confirmedByPharmacy: false, available: true },
            { pharmacyId: "p-near", medicineName: "OutOfStockDrug", confirmedByPharmacy: true, available: false }
        ],
        "p-near"
    );
    assert.deepEqual(confirmed.map((c) => c.medicineName), ["Paracetamol"]);

    const parsedDrug = parseOpenFdaLabelResult({
        id: "label-1",
        openfda: { brand_name: ["Crocin"], generic_name: ["Acetaminophen"] },
        purpose: ["Pain reliever and fever reducer."]
    });
    assert.equal(parsedDrug.medicineName, "Crocin");
    assert.equal(parsedDrug.genericName, "Acetaminophen");
    assert.equal(parsedDrug.storage, "Verified information for this medicine is currently unavailable.");

    const now = new Date("2026-12-09T10:00:00");
    const slots = classifyReminderSlots(
        [
            {
                id: "rem-1",
                medicineName: "Vitamin D",
                prescribedSchedule: "Twice daily",
                times: ["08:00", "20:00"],
                startDate: "2026-12-09",
                endDate: "2026-12-12",
                doseLogs: { "2026-12-09|08:00": { status: "taken" } }
            },
            {
                id: "rem-2",
                medicineName: "Iron",
                prescribedSchedule: "Morning",
                times: ["07:00"],
                startDate: "2026-12-09",
                endDate: "2026-12-10",
                doseLogs: {}
            }
        ],
        now
    );
    assert.equal(slots.today.length, 3);
    assert.equal(slots.completed.length, 1);
    assert.equal(slots.upcoming.length, 1);
    assert.equal(slots.missed.length, 1);

    const emergencyReply = await generateMedicalChatReply("I have chest pain and cannot breathe");
    assert.equal(emergencyReply.reply, MEDICAL_EMERGENCY_MESSAGE);

    const diagReply = await generateMedicalChatReply("What disease do I have and can I double my dose?");
    assert.match(diagReply.reply, /cannot diagnose medical conditions/i);

    const brandReply = await generateMedicalChatReply("What is the difference between a brand name and a generic name?");
    assert.match(brandReply.reply, /active pharmaceutical ingredient/i);

    const lookupReply = await generateMedicalChatReply("What is ibuprofen used for?", {
        lookupMedicine: async () => ({
            items: [{
                medicineName: "Ibuprofen",
                genericName: "IBUPROFEN",
                purpose: "NSAID pain reliever.",
                precautions: "Take with food if stomach upset occurs.",
                storage: "Store at room temperature.",
                source: "U.S. FDA / OpenFDA Drug Label"
            }]
        })
    });
    assert.match(lookupReply.reply, /Ibuprofen/i);
    assert.equal(lookupReply.source, "U.S. FDA / OpenFDA Drug Label");

    const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    for (const coll of [
        "medicalUsers",
        "pharmacies",
        "medicineAvailability",
        "medicationReminders",
        "medicineSearches",
        "deliveryRequests"
    ]) {
        assert.match(rules, new RegExp(`match /${coll}/`));
    }
    assert.match(rules, /function isMedicalUser\(\)/);
    assert.match(rules, /data\.status == 'Pending'/);
    assert.match(rules, /request\.resource\.data\.status == 'Cancelled'/);

    const html = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    assert.match(html, /<h2>Medical Assistance<\/h2>/);
    assert.match(html, /Find medicines, connect with nearby pharmacies, and manage your medication schedule\./);

    assert.deepEqual(DELIVERY_STATUSES, [
        "Pending",
        "Accepted",
        "Preparing",
        "Out for Delivery",
        "Delivered",
        "Cancelled"
    ]);
    assert.equal(
        buildPharmacySearchMapsUrl({ userCoords: { lat: 12.2958, lng: 76.6394 } }),
        "https://www.google.com/maps/search/pharmacy/@12.2958,76.6394,15z"
    );
    assert.match(buildPharmacySearchMapsUrl({ areaQuery: "570001" }), /570001/);

    const urgentRanked = matchUrgentPharmacies(
        [
            { id: "p1", name: "Alpha", area: "Mysuru", pincode: "570001", lat: 12.295, lng: 76.64 },
            { id: "p2", name: "Beta", area: "Mysuru", pincode: "570001", lat: 12.296, lng: 76.64 }
        ],
        [{ pharmacyId: "p2", medicineName: "Insulin", confirmedByPharmacy: true, available: true }],
        { areaQuery: "570001", medicineQuery: "Insulin" }
    );
    assert.equal(urgentRanked[0].id, "p2");
    assert.equal(urgentRanked[0].hasConfirmedStock, true);
    assert.equal(urgentRanked[1].hasConfirmedStock, false);

    assert.match(rules, /validAdminDeliveryStatus\(request\.resource\.data\.status\)/);
    assert.match(rules, /pharmacyId == 'unassigned'/);
    assert.match(rules, /'admin' in request\.auth\.token/);
    assert.match(rules, /'teacher' in request\.auth\.token/);
    assert.match(rules, /'phone_number' in request\.auth\.token/);

    const medDashboardSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    assert.doesNotMatch(medDashboardSrc, /\$\{pharmacies\.length\s*\?\s*`<form id="deliveryRequestForm">/);
    assert.match(medDashboardSrc, /<form id="deliveryRequestForm">/);
});

test("14. Admin dashboard strictly isolates Student, Farmer, and Medical sections, routes, and filters", () => {
    for (const route of ["admin-student", "admin-farmer", "admin-medical"]) {
        assert.equal(canAccessRoute(route, true, false, false, false), true, `Admin allowed on ${route}`);
        assert.equal(canAccessRoute(route, false, true, false, false), false, `Teacher blocked from ${route}`);
        assert.equal(canAccessRoute(route, false, false, true, false), false, `Student blocked from ${route}`);
        assert.equal(canAccessRoute(route, false, false, false, true), false, `Medical blocked from ${route}`);
        assert.equal(canAccessRoute(route, false, false, false, false), false, `Farmer blocked from ${route}`);
    }

    const studentNotifs = filterAdminNotificationsBySection(SAMPLE_NOTIFICATIONS, "Student", {
        topic: "Assignment Deadlines"
    });
    assert.deepEqual(studentNotifs.map((n) => n.id), ["n-student-sent-1"]);

    const farmerNotifs = filterAdminNotificationsBySection(
        [
            ...SAMPLE_NOTIFICATIONS,
            {
                id: "n-farmer-mysuru",
                title: "Mysuru Rain Alert",
                message: "Check drainage",
                category: "Farmer",
                topic: "Rainfall Alerts",
                priority: "High",
                location: "Mysuru",
                notifyDate: "2026-12-03",
                notifyTime: "07:00",
                status: "Sent"
            }
        ],
        "Farmer",
        { location: "Mysuru", topic: "Rainfall Alerts" }
    );
    assert.deepEqual(farmerNotifs.map((n) => n.id), ["n-farmer-mysuru"]);

    const medicalNotifs = filterAdminNotificationsBySection(SAMPLE_NOTIFICATIONS, "Medical");
    assert.deepEqual(medicalNotifs.map((n) => n.id), ["n-medical-sent-1"]);

    const mixedUsers = [
        { id: "admin-1", role: "admin", category: "Student", name: "Root Admin" },
        { id: "stu-1", role: "student", category: "Student", name: "Aarav", collegeName: "ABC", class: "CSE-A", semester: 6, studentId: "USN1" },
        { id: "tea-1", role: "teacher", category: "Student", name: "Prof. Rao", collegeName: "ABC" },
        { id: "far-1", role: "farmer", category: "Farmer", name: "Ramesh", village: "Hosa Halli", district: "Mysuru", phone: "+919876543210", browserPushEnabled: true },
        { id: "med-1", role: "medical", category: "Medical", name: "Ananya", location: "Mysuru, 570001", shopName: "City Care", phone: "+919811122233", browserPushEnabled: false }
    ];

    assert.deepEqual(
        filterAdminUsersBySection(mixedUsers, "Student").map((u) => u.id),
        ["stu-1", "tea-1"]
    );
    assert.deepEqual(
        filterAdminUsersBySection(mixedUsers, "Student", { accountType: "student", college: "ABC", semester: "6" }).map((u) => u.id),
        ["stu-1"]
    );
    assert.deepEqual(
        filterAdminUsersBySection(mixedUsers, "Farmer", { district: "Mysuru", pushStatus: "enabled" }).map((u) => u.id),
        ["far-1"]
    );
    assert.deepEqual(
        filterAdminUsersBySection(mixedUsers, "Medical", { pushStatus: "disabled", search: "City Care" }).map((u) => u.id),
        ["med-1"]
    );

    const requests = [
        { id: "req-1", uid: "med-1", medicineName: "Paracetamol", pharmacyName: "City Pharmacy", deliveryAddress: "Mysuru 570001", mode: "delivery", status: "Pending" },
        { id: "req-2", uid: "med-1", medicineName: "Insulin", pharmacyName: "Care Pharmacy", deliveryAddress: "", mode: "pickup", status: "Delivered" }
    ];
    assert.deepEqual(
        filterAdminDeliveryRequests(requests, [mixedUsers[4]], { status: "Pending", mode: "delivery", search: "Ananya" }).map((r) => r.id),
        ["req-1"]
    );
    assert.deepEqual(
        filterAdminDeliveryRequests(requests, [mixedUsers[4]], { mode: "pickup" }).map((r) => r.id),
        ["req-2"]
    );

    const appSource = fs.readFileSync(path.join(process.cwd(), "src", "js", "app.js"), "utf8");
    assert.match(appSource, /subscribeAdminNotificationsByCategory/);
    assert.match(appSource, /subscribeAdminUsersByCategory/);
    assert.match(appSource, /subscribeDeliveryLogsByCategory/);
    assert.match(appSource, /syncAdminSectionSubscriptions/);
    assert.match(appSource, /\? "admin-student"/);

    const adminDashboardSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "adminDashboard.js"), "utf8");
    assert.doesNotMatch(adminDashboardSrc, /Notifications by Category/);
    assert.doesNotMatch(adminDashboardSrc, /Category-wise Priority Breakdown/);
    assert.match(adminDashboardSrc, /route:\s*"admin-student"/);
    assert.match(adminDashboardSrc, /route:\s*"admin-farmer"/);
    assert.match(adminDashboardSrc, /route:\s*"admin-medical"/);
    assert.match(adminDashboardSrc, /data-admin-route="\$\{tab\.route\}"/);
    assert.match(adminDashboardSrc, /openDeliveryRequestDetailModal/);

    const devOrigins = serverHandlers.parseAllowedOrigins("", "development");
    assert.ok(devOrigins.includes("http://localhost:5175"));
    assert.ok(devOrigins.includes("http://localhost:5176"));

    assert.equal(isTimetableNotification({ topic: "College Timetable Updates", title: "Fall Schedule" }), true);
    assert.equal(isTimetableNotification({ topic: "Holiday Announcements", title: "Winter Break" }), false);

    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    assert.match(medDashSrc, /export function renderMedicalChat\(container, state = \{\}\)/);
});

test("15. Nearby Medical Stores search resolves any Indian city/town/village/PIN code with multi-provider & mirror fallbacks without fake stores", async () => {
    const parsedOsm = parseOverpassPharmacyElement(
        {
            type: "node",
            id: 101,
            lat: 15.852,
            lon: 74.502,
            tags: {
                name: "Shree Medicals",
                "addr:street": "Club Road",
                "addr:city": "Belagavi",
                "addr:postcode": "590001",
                shop: "chemist",
                phone: "+91 831 2400111",
                opening_hours: "Mo-Su 08:00-22:00"
            }
        },
        { lat: 15.8497, lng: 74.4977 }
    );
    assert.equal(parsedOsm.name, "Shree Medicals");
    assert.match(parsedOsm.address, /Club Road, Belagavi, 590001/);
    assert.equal(parsedOsm.verified, false);
    assert.equal(parsedOsm.source, "OpenStreetMap");
    assert.ok(parsedOsm.distanceKm > 0);
    assert.match(buildPharmacyMapsUrl(parsedOsm), /destination=15\.852%2C74\.502/);
    assert.match(buildPharmacyMapLocationUrl(parsedOsm), /query=15\.852%2C74\.502/);

    const calledUrls = [];
    const calledPayloads = [];
    const mockFetch = async (url, opts = {}) => {
        calledUrls.push(url);
        const payload = String(opts?.body || url);
        calledPayloads.push(payload);
        if (url.includes("nominatim.openstreetmap.org")) {
            if (url.includes("UnknownPlaceXYZ") || url.includes("KundapuraPhoton") || url.includes("576201")) {
                return { ok: true, json: async () => [] };
            }
            if (url.includes("Pune")) {
                return {
                    ok: true,
                    json: async () => [{ lat: "18.5204", lon: "73.8567", display_name: "Pune, Maharashtra, India" }]
                };
            }
            if (url.includes("Gokarna")) {
                return {
                    ok: true,
                    json: async () => [{ lat: "14.5479", lon: "74.3188", display_name: "Gokarna, Uttara Kannada, Karnataka, India" }]
                };
            }
            if (url.includes("Gokak")) {
                return {
                    ok: true,
                    json: async () => [{ lat: "16.1693033", lon: "74.8224338", display_name: "Gokak, Gokak taluku, Belagavi, Karnataka, 591307, India" }]
                };
            }
            if (url.includes("postalcode=400001")) {
                return {
                    ok: true,
                    json: async () => [{ lat: "18.9388", lon: "72.8354", display_name: "Mumbai GPO, 400001, Maharashtra, India" }]
                };
            }
            if (url.includes("Kundapura%2C%20Udupi")) {
                return {
                    ok: true,
                    json: async () => [{ lat: "13.621", lon: "74.691", display_name: "Kundapura, Udupi, Karnataka, India" }]
                };
            }
            return { ok: true, json: async () => [] };
        }
        if (url.includes("photon.komoot.io")) {
            if (url.includes("KundapuraPhoton")) {
                return {
                    ok: true,
                    json: async () => ({
                        features: [
                            {
                                geometry: { coordinates: [74.691, 13.621] },
                                properties: { name: "KundapuraPhoton Town", state: "Karnataka", countrycode: "IN" }
                            }
                        ]
                    })
                };
            }
            return { ok: true, json: async () => ({ features: [] }) };
        }
        if (url.includes("api.postalpincode.in/pincode/576201")) {
            return {
                ok: true,
                json: async () => [
                    {
                        Status: "Success",
                        PostOffice: [{ Name: "Kundapura", Block: "Kundapura", District: "Udupi", State: "Karnataka" }]
                    }
                ]
            };
        }
        if (url.includes("overpass-api.de/api/interpreter")) {
            // Simulate primary Overpass rate limit (429) for Pune to verify mirror fallback
            if (payload.includes("18.5204")) {
                return { ok: false, status: 429, json: async () => ({}) };
            }
            // Simulate 0 results at 8km for small village Gokarna so 20km fallback triggers
            if (payload.includes("around%3A8000%2C14.5479")) {
                return { ok: true, json: async () => ({ elements: [] }) };
            }
            // Simulate Gokak having 0 local stores within 8 km / 20 km (never returning Belagavi ~50km away)
            if (payload.includes("around%3A8000%2C16.1693033") || payload.includes("around%3A20000%2C16.1693033")) {
                return { ok: true, json: async () => ({ elements: [] }) };
            }
            // Simulate Kundapura GPS coords returning a local store within 1 km
            if (payload.includes("13.621")) {
                return {
                    ok: true,
                    json: async () => ({
                        elements: [
                            {
                                type: "node",
                                id: 205,
                                lat: 13.625,
                                lon: 74.695,
                                tags: { name: "Kundapura Medicals", shop: "chemist", "addr:town": "Kundapura" }
                            }
                        ]
                    })
                };
            }
            return {
                ok: true,
                json: async () => ({
                    elements: [
                        {
                            type: "node",
                            id: 201,
                            lat: 14.565,
                            lon: 74.335,
                            tags: { name: "Coastal Chemist", shop: "chemist", "addr:village": "Gokarna" }
                        }
                    ]
                })
            };
        }
        if (url.includes("overpass.kumi.systems/api/interpreter")) {
            return {
                ok: true,
                json: async () => ({
                    elements: [
                        {
                            type: "node",
                            id: 301,
                            lat: 18.525,
                            lon: 73.861,
                            tags: { name: "Far Chemist Pune", shop: "chemist", "addr:city": "Pune" }
                        },
                        {
                            type: "node",
                            id: 302,
                            lat: 18.5209,
                            lon: 73.857,
                            tags: { name: "Near Care Pharmacy", "addr:street": "MG Road", "addr:city": "Pune", "addr:postcode": "411001" }
                        }
                    ]
                })
            };
        }
        return { ok: false, status: 404, json: async () => ({}) };
    };

    // 1) Major city via primary Overpass 429 -> kumi mirror fallback
    const puneRes = await searchNearbyPharmacies({ areaQuery: "Pune", fetchImpl: mockFetch });
    assert.equal(puneRes.error, "");
    assert.equal(puneRes.notFoundMessage, "");
    assert.match(puneRes.resolvedLocation.label, /Pune/);
    assert.deepEqual(puneRes.items.map((i) => i.name), ["Near Care Pharmacy", "Far Chemist Pune"]);
    assert.ok(puneRes.items[0].distanceKm <= puneRes.items[1].distanceKm);

    // 2) Small village/town with 0 stores inside 8 km expanding to 20 km and picking up shop=chemist
    const villageRes = await searchNearbyPharmacies({ areaQuery: "Gokarna", fetchImpl: mockFetch });
    assert.equal(villageRes.error, "");
    assert.equal(villageRes.items.length, 1);
    assert.equal(villageRes.items[0].name, "Coastal Chemist");
    assert.ok(calledPayloads.some((p) => p.includes("around%3A20000%2C14.5479")));

    // 2b) Taluk town like Gokak with 0 OSM stores <= 20 km stays strictly local (never returns 50 km Belagavi)
    const gokakRes = await searchNearbyPharmacies({ areaQuery: "Gokak", fetchImpl: mockFetch });
    assert.equal(gokakRes.error, "");
    assert.match(gokakRes.resolvedLocation.label, /591307/);
    assert.equal(gokakRes.items.length, 0);
    assert.match(gokakRes.notFoundMessage, /within 20 km of "Gokak"/i);
    assert.match(
        buildPharmacySearchMapsUrl({ areaQuery: "Ghataprabha", userCoords: { lat: 16.2392, lng: 74.7623 } }),
        /query=pharmacy%20medical%20store%20near%20Ghataprabha/
    );

    // 3) Photon fallback when Nominatim returns empty
    const photonGeo = await geocodeLocationQuery("KundapuraPhoton", { fetchImpl: mockFetch });
    assert.equal(photonGeo.lat, 13.621);
    assert.match(photonGeo.label, /KundapuraPhoton Town/);

    // 4) Direct Indian PIN code (400001) + PostalPincode directory fallback (576201)
    const pin400001 = await geocodeLocationQuery("400001", { fetchImpl: mockFetch });
    assert.equal(pin400001.lat, 18.9388);
    assert.ok(calledUrls.some((u) => u.includes("postalcode=400001")));

    const pin576201 = await geocodeLocationQuery("576201", { fetchImpl: mockFetch });
    assert.equal(pin576201.lat, 13.621);
    assert.match(pin576201.label, /^576201 — /);

    // 5) Current GPS coords
    const gpsRes = await searchNearbyPharmacies({ userCoords: { lat: 13.621, lng: 74.691 }, fetchImpl: mockFetch });
    assert.equal(gpsRes.resolvedLocation.label, "your current location");
    assert.equal(gpsRes.items.length, 1);

    // 6) Unknown location must NOT fall back to previous userCoords; empty valid notFoundMessage
    const missingRes = await searchNearbyPharmacies({
        areaQuery: "UnknownPlaceXYZ",
        userCoords: { lat: 13.621, lng: 74.691 },
        fetchImpl: mockFetch
    });
    assert.equal(missingRes.items.length, 0);
    assert.match(missingRes.notFoundMessage, /No medical stores found/i);

    // 7) Complete network outage returns graceful error with no fake stores
    const offlineRes = await searchNearbyPharmacies({
        areaQuery: "AnyTown",
        fetchImpl: async () => {
            throw new Error("network down");
        }
    });
    assert.equal(offlineRes.items.length, 0);
    assert.match(offlineRes.error, /No fake stores are displayed/i);

    // 7b) Non-pharmacy Nominatim hits are excluded; valid POI parses cleanly with Haversine distance
    assert.equal(parseNominatimPharmacyResult({ category: "highway", type: "residential", lat: "15.8", lon: "74.5", display_name: "Pharmacy Road" }), null);
    const nomPoi = parseNominatimPharmacyResult(
        {
            osm_type: "node",
            osm_id: 901,
            category: "shop",
            type: "chemist",
            name: "Pai Medical Store",
            lat: "15.858",
            lon: "74.513",
            display_name: "Pai Medical Store, Khade Bazar, Belagavi, Karnataka, 590001, India",
            address: { postcode: "590001", city: "Belagavi", suburb: "Khade Bazar" },
            extratags: { phone: "+91 831 2420000" }
        },
        { lat: 15.8497, lng: 74.4977 }
    );
    assert.equal(nomPoi.name, "Pai Medical Store");
    assert.equal(nomPoi.pincode, "590001");
    assert.ok(nomPoi.distanceKm > 0);

    // 7c) Overpass HTTP 200 error payload is treated as an error, not silent empty results
    await assert.rejects(
        fetchOverpassPharmacies(
            { lat: 18.52, lng: 73.85 },
            { fetchImpl: async () => ({ ok: true, json: async () => ({ error: "Query rejected" }) }) }
        ),
        /Query rejected/
    );

    // 8) Unified Urgent Medicine Availability UI keeps manual search + geolocation permission/coordinate lookup and has no Quick Location shortcuts
    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    assert.doesNotMatch(medDashSrc, /med-quick-location-btn|Quick Locations/i);
    assert.match(medDashSrc, /id="urgentUseLocationBtn"/);
    assert.match(medDashSrc, /resolveBrowserCoordinates/);
    assert.match(medDashSrc, /id="urgentMedicineForm"/);
    assert.match(medDashSrc, /id="urgentAreaInput"/);
    assert.match(medDashSrc, /buildPharmacyMapLocationUrl/);
    assert.match(medDashSrc, /p\.source !== "Firestore Verified"/);
});

test("16. Pharmacy directory handles HTML/XML responses safely and supports server-side Google Places or OSM cleanly", async () => {
    // 1) HTML / XML responses are detected via Content-Type and body before JSON.parse
    await assert.rejects(
        parseJsonResponseSafely(
            {
                status: 406,
                headers: new Map([["content-type", "text/html"]]),
                text: async () => "<html><head><title>406 Not Acceptable</title></head><body>406</body></html>"
            },
            "Overpass directory"
        ),
        /Overpass directory returned an HTML\/XML response \(HTTP 406: 406 Not Acceptable\)/
    );
    await assert.rejects(
        parseJsonResponseSafely(
            {
                status: 200,
                headers: new Map([["content-type", "text/html; charset=utf-8"]]),
                text: async () =>
                    '<?xml version="1.0"?><title>OSM3S Response</title><p><strong style="color:#FF0000">Error</strong>: runtime error: open64: Unix_Socket::7</p>'
            },
            "Overpass directory"
        ),
        /returned an HTML\/XML response \(HTTP 200: Error runtime error/
    );

    // 2) Server handler enforces authentication & input validation
    const stubProxy = new Proxy({}, { get: () => () => stubProxy });
    const { handlers } = serverHandlers.createHandlers({ admin: {}, db: stubProxy, messaging: stubProxy });
    await assert.rejects(
        () => handlers.searchPharmacies(null, { areaQuery: "Gokak" }),
        (err) => err instanceof serverHandlers.BackendError && err.code === "unauthenticated"
    );
    await assert.rejects(
        () => handlers.searchPharmacies({ uid: "med-1", token: {} }, {}),
        (err) => err instanceof serverHandlers.BackendError && err.code === "invalid-argument"
    );

    // 3) Server Google Places API (New) integration parses official format, excludes non-pharmacy types, ignores stale GPS when searching a named location, calculates distances, and keeps key on backend
    let capturedPlacesHeaders = null;
    const googlePlacesRes = await pharmacyDirectory.searchPharmaciesDirectory(
        { areaQuery: "Gokak", lat: 12.9716, lng: 77.5946 }, // stale Bengaluru GPS must not override Gokak search
        {
            googlePlacesApiKey: "test-server-only-key",
            cache: new Map(),
            fetchImpl: async (url, opts = {}) => {
                if (url.includes("nominatim.openstreetmap.org")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify([{ lat: "16.1693", lon: "74.8224", display_name: "Gokak, Karnataka, 591307, India" }])
                    };
                }
                if (url.includes("places.googleapis.com")) {
                    capturedPlacesHeaders = opts.headers;
                    assert.equal(url, "https://places.googleapis.com/v1/places:searchText");
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                places: [
                                    {
                                        id: "gp-1",
                                        displayName: { text: "Gokak Medical Hall" },
                                        primaryType: "pharmacy",
                                        types: ["pharmacy", "drugstore", "health"],
                                        formattedAddress: "Main Road, Gokak, Karnataka 591307, India",
                                        location: { latitude: 16.1698, longitude: 74.823 },
                                        nationalPhoneNumber: "08332 225500",
                                        googleMapsUri: "https://maps.google.com/?cid=12345"
                                    },
                                    {
                                        id: "gp-hosp",
                                        displayName: { text: "City Hospital" },
                                        primaryType: "hospital",
                                        types: ["hospital", "pharmacy"],
                                        formattedAddress: "Hospital Road, Gokak, 591307",
                                        location: { latitude: 16.171, longitude: 74.821 }
                                    },
                                    {
                                        id: "gp-rest",
                                        displayName: { text: "Spice Garden Restaurant" },
                                        primaryType: "restaurant",
                                        types: ["restaurant", "food"],
                                        formattedAddress: "Main Road, Gokak, 591307",
                                        location: { latitude: 16.17, longitude: 74.822 }
                                    },
                                    {
                                        id: "gp-gen",
                                        displayName: { text: "General Provision Store" },
                                        primaryType: "general_store",
                                        types: ["general_store", "pharmacy"],
                                        formattedAddress: "Market Road, Gokak, 591307",
                                        location: { latitude: 16.17, longitude: 74.824 }
                                    },
                                    {
                                        id: "gp-vet",
                                        displayName: { text: "Unrelated Veterinary Wholesaler" },
                                        primaryType: "wholesaler",
                                        types: ["veterinary_care", "wholesaler", "pharmacy"],
                                        formattedAddress: "Bypass Road, Gokak, 591307",
                                        location: { latitude: 16.17, longitude: 74.825 }
                                    },
                                    {
                                        id: "gp-far",
                                        displayName: { text: "Distant Belagavi Pharmacy" },
                                        primaryType: "pharmacy",
                                        types: ["pharmacy", "drugstore"],
                                        formattedAddress: "Tilakwadi, Belagavi, 590006",
                                        location: { latitude: 15.836, longitude: 74.503 }
                                    }
                                ]
                            })
                    };
                }
                return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
            }
        }
    );
    assert.equal(capturedPlacesHeaders["X-Goog-Api-Key"], "test-server-only-key");
    assert.equal(googlePlacesRes.provider, "Google Places");
    assert.equal(googlePlacesRes.items.length, 1);
    assert.equal(googlePlacesRes.items[0].name, "Gokak Medical Hall");
    assert.equal(googlePlacesRes.items[0].pincode, "591307");
    assert.ok(googlePlacesRes.items[0].distanceKm !== null && googlePlacesRes.items[0].distanceKm < 5);

    // Also verify frontend searchNearbyPharmacies never sends stale GPS coords when areaQuery is explicitly provided
    let capturedRpcPayload = null;
    await searchNearbyPharmacies({
        areaQuery: "Jaipur",
        userCoords: { lat: 16.1693, lng: 74.8224 },
        backendSearch: async (payload) => {
            capturedRpcPayload = payload;
            return { data: { items: [], resolvedLocation: { lat: 26.9124, lng: 75.7873, label: "Jaipur" } } };
        }
    });
    assert.deepEqual(capturedRpcPayload, { areaQuery: "Jaipur", lat: null, lng: null });

    // 4) Google Places API errors (e.g. billing/permission missing) fail explicitly instead of faking results
    await assert.rejects(
        pharmacyDirectory.searchPharmaciesDirectory(
            { areaQuery: "Gokak" },
            {
                googlePlacesApiKey: "test-server-only-key",
                cache: new Map(),
                fetchImpl: async () => ({
                    ok: false,
                    status: 403,
                    headers: new Map([["content-type", "application/json"]]),
                    text: async () =>
                        JSON.stringify({
                            error: { status: "PERMISSION_DENIED", message: "Places API (New) has not been used or billing is disabled." }
                        })
                })
            }
        ),
        /PERMISSION_DENIED/
    );

    // 5) Backend OSM directory recovers gracefully when one Overpass mirror returns HTML/XML
    const backendOsmRes = await pharmacyDirectory.searchPharmaciesDirectory(
        { areaQuery: "Mysuru" },
        {
            googlePlacesApiKey: "",
            cache: new Map(),
            fetchImpl: async (url, opts = {}) => {
                if (url.includes("nominatim.openstreetmap.org") && url.includes("q=Mysuru")) {
                    assert.match(opts.headers["User-Agent"], /SmartNotifyMedicalDirectory/);
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify([{ lat: "12.2979", lon: "76.6392", display_name: "Mysuru, Karnataka, 570001, India" }])
                    };
                }
                if (url.includes("nominatim.openstreetmap.org") && url.includes("bounded=1")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify([])
                    };
                }
                if (url.includes("overpass-api.de")) {
                    return {
                        ok: false,
                        status: 406,
                        headers: new Map([["content-type", "text/html"]]),
                        text: async () => "<html><title>406 Not Acceptable</title></html>"
                    };
                }
                if (url.includes("overpass.kumi.systems")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "text/html"]]),
                        text: async () => '<?xml version="1.0"?><strong style="color:#FF0000">Error</strong>: runtime error: Unix_Socket::7'
                    };
                }
                if (url.includes("overpass.private.coffee")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                elements: [
                                    {
                                        type: "node",
                                        id: 701,
                                        lat: 12.2985,
                                        lon: 76.6401,
                                        tags: { name: "Mysuru Health Pharmacy", "addr:city": "Mysuru", "addr:postcode": "570001" }
                                    }
                                ]
                            })
                    };
                }
                return { ok: false, status: 404, headers: new Map(), text: async () => "{}" };
            }
        }
    );
    assert.equal(backendOsmRes.provider, "OpenStreetMap");
    assert.equal(backendOsmRes.items.length, 1);
    assert.equal(backendOsmRes.items[0].name, "Mysuru Health Pharmacy");

    // 6) Verify GOOGLE_PLACES_API_KEY is never exposed in frontend code or VITE_* env vars
    const medSvcSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalService.js"), "utf8");
    const envEx = fs.readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
    assert.doesNotMatch(medSvcSrc, /GOOGLE_PLACES_API_KEY|VITE_GOOGLE_PLACES/);
    assert.match(envEx, /^GOOGLE_PLACES_API_KEY=/m);
    assert.doesNotMatch(envEx, /VITE_GOOGLE_PLACES_API_KEY/);

    // 7) Verify server env loader parses BOM/CRLF/quotes cleanly and preserves pre-set environment variables
    const parsedEnv = loadEnv.parseEnvContent('\uFEFF# comment\r\nGOOGLE_PLACES_API_KEY="placeholder-key-value"\r\nPORT=3005\r\n');
    assert.equal(parsedEnv.GOOGLE_PLACES_API_KEY, "placeholder-key-value");
    assert.equal(parsedEnv.PORT, "3005");

    const osMod = await import("node:os");
    const tmpDir = fs.mkdtempSync(path.join(osMod.default.tmpdir(), "smartnotify-env-"));
    try {
        const rootEnv = path.join(tmpDir, "root.env");
        const srvEnv = path.join(tmpDir, "server.env");
        fs.writeFileSync(rootEnv, 'GOOGLE_PLACES_API_KEY="from-root"\nALLOWED_ORIGINS=http://localhost:5175\n', "utf8");
        fs.writeFileSync(srvEnv, 'PORT=4000\nALLOWED_ORIGINS=http://localhost:5176\n', "utf8");

        const targetEnv = { PORT: "3000" };
        const loadedFiles = loadEnv.loadBackendEnv([srvEnv, rootEnv], targetEnv);
        assert.equal(loadedFiles.length, 2);
        assert.equal(targetEnv.GOOGLE_PLACES_API_KEY, "from-root");
        assert.equal(targetEnv.ALLOWED_ORIGINS, "http://localhost:5176");
        assert.equal(targetEnv.PORT, "3000");
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const serverIdxSrc = fs.readFileSync(path.join(process.cwd(), "server", "index.js"), "utf8");
    assert.match(serverIdxSrc, /loadBackendEnv\(\)/);
});

test("17. Medicine Information Search extracts complete Rx/OTC OpenFDA fields, handles strengths/synonyms/HTML errors safely, and avoids fake Indian brand matches", async () => {
    // 1) Prescription drug fields: warnings_and_cautions, contraindications, adverse_reactions, dosage_and_administration, how_supplied, spl_set_id, manufacturer
    const rxParsed = parseOpenFdaLabelResult({
        id: "rx-amox-1",
        openfda: {
            brand_name: ["AmoxClav"],
            generic_name: ["AMOXICILLIN AND CLAVULANATE POTASSIUM"],
            substance_name: ["AMOXICILLIN", "CLAVULANATE POTASSIUM"],
            manufacturer_name: ["Sample Pharma LLC"],
            route: ["ORAL"],
            pharm_class_epc: ["Penicillin-class Antibacterial [EPC]"],
            spl_set_id: ["set-12345"]
        },
        indications_and_usage: ["1 INDICATIONS AND USAGE Used to treat susceptible bacterial infections."],
        dosage_forms_and_strengths: ["250 mg / 125 mg tablets"],
        adverse_reactions: ["6 ADVERSE REACTIONS Common reactions include diarrhea and nausea."],
        warnings_and_cautions: ["5 WARNINGS AND PRECAUTIONS Discontinue immediately if hypersensitivity occurs."],
        contraindications: ["4 CONTRAINDICATIONS Contraindicated in patients with penicillin allergy."],
        dosage_and_administration: ["2 DOSAGE AND ADMINISTRATION Administer as prescribed by the physician."],
        how_supplied: ["16 HOW SUPPLIED Store at controlled room temperature 20°C to 25°C."]
    });
    assert.equal(rxParsed.medicineName, "AmoxClav");
    assert.equal(rxParsed.composition, "AMOXICILLIN, CLAVULANATE POTASSIUM");
    assert.equal(rxParsed.strengthAndForm, "250 mg / 125 mg tablets");
    assert.equal(rxParsed.route, "ORAL");
    assert.equal(rxParsed.manufacturer, "Sample Pharma LLC");
    assert.match(rxParsed.sideEffects, /diarrhea and nausea/);
    assert.match(rxParsed.warningsAndContraindications, /hypersensitivity/i);
    assert.match(rxParsed.warningsAndContraindications, /penicillin allergy/i);
    assert.match(rxParsed.officialDirections, /Administer as prescribed/);
    assert.match(rxParsed.storage, /20°C to 25°C/);
    assert.equal(rxParsed.referenceUrl, "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=set-12345");

    // 2) Strength + multi-word synonym parsing
    const p500 = parseMedicineSearchQuery("Paracetamol 500 mg");
    assert.equal(p500.baseName, "Paracetamol");
    assert.equal(p500.translatedBase, "acetaminophen");
    assert.equal(p500.strengthValue, "500");

    const p650 = parseMedicineSearchQuery("Paracetamol 650");
    assert.equal(p650.baseName, "Paracetamol");
    assert.equal(p650.translatedBase, "acetaminophen");
    assert.equal(p650.strengthValue, "650");
    assert.equal(translateMedicineSynonyms("Amoxycillin"), "amoxicillin");

    // 3) searchMedicineInfo handles strength queries, non-JSON HTML responses without ReferenceError, and Indian-only brands cleanly
    const mockFdaUrls = [];
    const mockFdaFetch = async (url) => {
        mockFdaUrls.push(url);
        if (url.includes("acetaminophen") && url.includes("500")) {
            return {
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        results: [
                            {
                                id: "apap-500",
                                openfda: { brand_name: ["Acetaminophen 500"], generic_name: ["ACETAMINOPHEN"] },
                                active_ingredient: ["Acetaminophen 500 mg"],
                                purpose: ["Pain reliever/fever reducer"],
                                warnings: ["Liver warning: Do not exceed directed limit."]
                            }
                        ]
                    })
            };
        }
        return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
    };
    const res500 = await searchMedicineInfo("Paracetamol 500", "all", { fetchImpl: mockFdaFetch });
    assert.equal(res500.items.length, 1);
    assert.match(res500.note, /acetaminophen/i);
    assert.ok(mockFdaUrls.some((u) => u.includes("acetaminophen") && u.includes("500")));

    // Unknown/Indian-only brand must NOT fabricate results or falsely claim global unavailability
    const resIndianBrand = await searchMedicineInfo("Pantakind-DSR", "all", { fetchImpl: mockFdaFetch });
    assert.equal(resIndianBrand.items.length, 0);
    assert.match(resIndianBrand.error, /generic salt \/ active composition printed on the packaging/i);

    // Non-JSON HTML error page must fail cleanly without ReferenceError
    const resHtml = await searchMedicineInfo("Ibuprofen", "all", {
        fetchImpl: async () => ({
            ok: false,
            status: 503,
            headers: new Map([["content-type", "text/html"]]),
            text: async () => "<html><title>503 Service Unavailable</title></html>"
        })
    });
    assert.equal(resHtml.items.length, 0);
    assert.match(resHtml.error, /OpenFDA drug reference returned an HTML\/XML response/i);

    // Extensible additional provider hook works when supplied
    const resProviderHook = await searchMedicineInfo("Pantakind-DSR", "all", {
        fetchImpl: mockFdaFetch,
        additionalProviders: [
            {
                name: "CDSCO Test Provider",
                search: async () => ({
                    items: [{ medicineName: "Pantakind-DSR", brandName: "Pantakind-DSR", genericName: "Pantoprazole + Domperidone", category: "PPI", source: "CDSCO" }]
                })
            }
        ]
    });
    assert.equal(resProviderHook.items.length, 1);
    assert.equal(resProviderHook.provider, "CDSCO Test Provider");

    // 4) Dashboard UI contains all separated Medicine Search sections and disclaimers
    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    for (const label of [
        "Composition / Active Ingredients",
        "Uses / Approved Indications",
        "Strength & Dosage Form",
        "Route of Administration",
        "Side Effects / Adverse Reactions",
        "Warnings & Contraindications",
        "Official Label Directions (Reference Only)",
        "Storage Information",
        "Manufacturer",
        "Official DailyMed Drug Label",
        "MEDICINE_REGULATORY_DISCLAIMER"
    ]) {
        assert.ok(medDashSrc.includes(label), `Missing Medicine Search UI label: ${label}`);
    }
});

test("20. Firebase ID token attachment, 401 force-refresh retry, and Admin middleware projectId/verification", async () => {
    const {
        DEFAULT_FIREBASE_PROJECT_ID,
        resolveFirebaseProjectId,
        hasFirebaseAdminCredentials,
        createRequireFirebaseAuth
    } = serverAuthMiddleware;

    // 1) Project ID & credential detection defaults cleanly for local dev vs configured Admin SDK
    assert.equal(resolveFirebaseProjectId({}), DEFAULT_FIREBASE_PROJECT_ID);
    assert.equal(resolveFirebaseProjectId({ FIREBASE_PROJECT_ID: "custom-project-1" }), "custom-project-1");
    assert.equal(hasFirebaseAdminCredentials({ GOOGLE_PLACES_API_KEY: "abc", VITE_API_BASE_URL: "http://localhost:3000" }), false);
    assert.equal(hasFirebaseAdminCredentials({ GOOGLE_APPLICATION_CREDENTIALS: "C:/keys/sa.json" }), true);
    assert.equal(
        hasFirebaseAdminCredentials({
            FIREBASE_PROJECT_ID: "smartnotify-24d7d",
            FIREBASE_CLIENT_EMAIL: "firebase-adminsdk@example.iam.gserviceaccount.com",
            FIREBASE_PRIVATE_KEY: "key-placeholder"
        }),
        true
    );

    // 2) callHttpBackend rejects unauthenticated users before issuing a fetch
    let fetchCalledWhenLoggedOut = false;
    await assert.rejects(
        () =>
            callHttpBackend({
                action: "searchPharmacies",
                payload: { areaQuery: "Gokak" },
                apiBaseUrl: "http://localhost:3000",
                authInstance: { authStateReady: async () => {}, currentUser: null },
                fetchImpl: async () => {
                    fetchCalledWhenLoggedOut = true;
                    return { ok: true, status: 200, json: async () => ({ data: {} }) };
                }
            }),
        (err) => err?.code === "unauthenticated"
    );
    assert.equal(fetchCalledWhenLoggedOut, false);

    // 3) callHttpBackend waits for authStateReady, sends Bearer token via getIdToken(false), and does not force-refresh on 200
    const tokenCalls = [];
    const authHeaders = [];
    const okResult = await callHttpBackend({
        action: "searchPharmacies",
        payload: { areaQuery: "Mysuru" },
        apiBaseUrl: "http://localhost:3000/",
        authInstance: {
            async authStateReady() {
                this.currentUser = {
                    async getIdToken(forceRefresh = false) {
                        tokenCalls.push(Boolean(forceRefresh));
                        return "cached-id-token";
                    }
                };
            },
            currentUser: null
        },
        fetchImpl: async (_url, opts) => {
            authHeaders.push(opts.headers.Authorization);
            return { ok: true, status: 200, json: async () => ({ data: { items: [{ name: "Jan Aushadhi" }] } }) };
        }
    });
    assert.deepEqual(tokenCalls, [false]);
    assert.deepEqual(authHeaders, ["Bearer cached-id-token"]);
    assert.equal(okResult.data.items.length, 1);

    // 4) On HTTP 401, callHttpBackend retries ONCE with getIdToken(true)
    const retryTokenCalls = [];
    const retryAuthHeaders = [];
    let attempt = 0;
    const retryRes = await callHttpBackend({
        action: "searchPharmacies",
        payload: { areaQuery: "Belagavi" },
        apiBaseUrl: "http://localhost:3000",
        authInstance: {
            authStateReady: async () => {},
            currentUser: {
                async getIdToken(forceRefresh = false) {
                    retryTokenCalls.push(Boolean(forceRefresh));
                    return forceRefresh ? "fresh-id-token" : "stale-id-token";
                }
            }
        },
        fetchImpl: async (_url, opts) => {
            attempt += 1;
            retryAuthHeaders.push(opts.headers.Authorization);
            if (attempt === 1) {
                return {
                    ok: false,
                    status: 401,
                    json: async () => ({ error: { code: "unauthenticated", message: "Invalid or expired Firebase authentication token." } })
                };
            }
            return { ok: true, status: 200, json: async () => ({ data: { items: [{ name: "City Medicals" }] } }) };
        }
    });
    assert.deepEqual(retryTokenCalls, [false, true]);
    assert.deepEqual(retryAuthHeaders, ["Bearer stale-id-token", "Bearer fresh-id-token"]);
    assert.equal(retryRes.data.items[0].name, "City Medicals");

    // 5) searchNearbyPharmacies propagates explicit unauthenticated failure instead of masking it as backend unreachable
    const unauthSearch = await searchNearbyPharmacies({
        areaQuery: "Gokak",
        backendSearch: async () => {
            const e = new Error("Invalid or expired Firebase authentication token.");
            e.code = "unauthenticated";
            throw e;
        }
    });
    assert.equal(unauthSearch.items.length, 0);
    assert.match(unauthSearch.error, /expired|token/i);

    // 6) Backend requireFirebaseAuth middleware enforces Bearer token, sets req.auth, and never logs raw tokens
    const loggedWarnings = [];
    const mockLogger = { warn: (...args) => loggedWarnings.push(args.join(" ")) };
    const verifiedCalls = [];
    const middleware = createRequireFirebaseAuth({
        verifyIdToken: async (token, checkRevoked) => {
            verifiedCalls.push({ token, checkRevoked });
            if (token === "secret-valid-jwt") {
                return { uid: "med-user-1", phone_number: "+919876543210" };
            }
            const err = new Error("Firebase ID token has expired.");
            err.code = "auth/id-token-expired";
            throw err;
        },
        checkRevoked: false,
        logger: mockLogger
    });

    const createRes = () => {
        const res = { statusCode: 200, body: null };
        res.status = (code) => {
            res.statusCode = code;
            return res;
        };
        res.json = (payload) => {
            res.body = payload;
            return res;
        };
        return res;
    };

    // Missing header -> 401
    const missingRes = createRes();
    let nextCalled = false;
    await middleware({ headers: {} }, missingRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(missingRes.statusCode, 401);
    assert.equal(missingRes.body.error.code, "unauthenticated");

    // Invalid token -> 401 and token never leaked in logs or response
    const badRes = createRes();
    await middleware({ headers: { authorization: "Bearer secret-expired-jwt-xyz" } }, badRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(badRes.statusCode, 401);
    assert.equal(badRes.body.error.code, "unauthenticated");
    assert.equal(loggedWarnings.join("\n").includes("secret-expired-jwt-xyz"), false);
    assert.equal(JSON.stringify(badRes.body).includes("secret-expired-jwt-xyz"), false);

    // Valid token -> next() + req.auth set
    const okReq = { headers: { authorization: "Bearer secret-valid-jwt" } };
    const okRes = createRes();
    await middleware(okReq, okRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(okReq.auth.uid, "med-user-1");
    assert.deepEqual(verifiedCalls[1], { token: "secret-valid-jwt", checkRevoked: false });

    // 7) Real firebase-admin verifyIdToken(..., false) verification with RS256 ID token for smartnotify-24d7d
    const { createRequire } = await import("node:module");
    const require = createRequire(import.meta.url);
    const crypto = require("node:crypto");
    const jwt = require("../server/node_modules/jsonwebtoken");
    const admin = require("../server/node_modules/firebase-admin");
    const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
        modulusLength: 2048,
        publicKeyEncoding: { type: "spki", format: "pem" },
        privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });
    const appName = `smartnotify-auth-test-${Date.now()}`;
    const testAdminApp = admin.initializeApp(
        { credential: admin.credential.applicationDefault(), projectId: "smartnotify-24d7d" },
        appName
    );
    const authService = testAdminApp.auth();
    authService.idTokenVerifier.signatureVerifier.keyFetcher.publicKeys = { "kid-test-1": publicKey };
    authService.idTokenVerifier.signatureVerifier.keyFetcher.publicKeysExpireAt = Date.now() + 60000;

    const realAdminMiddleware = createRequireFirebaseAuth({
        verifyIdToken: (token, checkRevoked) => authService.verifyIdToken(token, checkRevoked),
        checkRevoked: false,
        projectId: "smartnotify-24d7d",
        logger: mockLogger
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const validJwt = jwt.sign(
        {
            iss: "https://securetoken.google.com/smartnotify-24d7d",
            aud: "smartnotify-24d7d",
            auth_time: nowSec,
            user_id: "med-real-uid",
            sub: "med-real-uid",
            iat: nowSec,
            exp: nowSec + 3600
        },
        privateKey,
        { algorithm: "RS256", keyid: "kid-test-1" }
    );
    const customTokenJwt = jwt.sign(
        {
            iss: "firebase-adminsdk@smartnotify-24d7d.iam.gserviceaccount.com",
            aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
            uid: "med-real-uid",
            iat: nowSec,
            exp: nowSec + 3600
        },
        privateKey,
        { algorithm: "RS256" }
    );
    const wrongProjectJwt = jwt.sign(
        {
            iss: "https://securetoken.google.com/other-project",
            aud: "other-project",
            auth_time: nowSec,
            user_id: "med-real-uid",
            sub: "med-real-uid",
            iat: nowSec,
            exp: nowSec + 3600
        },
        privateKey,
        { algorithm: "RS256", keyid: "kid-test-1" }
    );

    const realOkReq = { headers: { authorization: `Bearer ${validJwt}` } };
    const realOkRes = createRes();
    let realNext = false;
    await realAdminMiddleware(realOkReq, realOkRes, () => {
        realNext = true;
    });
    assert.equal(realNext, true);
    assert.equal(realOkReq.auth.uid, "med-real-uid");

    // Reject custom tokens explicitly instead of treating them as ID tokens
    const customRes = createRes();
    let customNext = false;
    await realAdminMiddleware({ headers: { authorization: `Bearer ${customTokenJwt}` } }, customRes, () => {
        customNext = true;
    });
    assert.equal(customNext, false);
    assert.equal(customRes.statusCode, 401);
    assert.match(customRes.body.error.message, /custom token/i);

    // Reject tokens from another Firebase project
    const wrongProjRes = createRes();
    let wrongProjNext = false;
    await realAdminMiddleware({ headers: { authorization: `Bearer ${wrongProjectJwt}` } }, wrongProjRes, () => {
        wrongProjNext = true;
    });
    assert.equal(wrongProjNext, false);
    assert.equal(wrongProjRes.statusCode, 401);
    assert.match(wrongProjRes.body.error.message, /smartnotify-24d7d/);

    // Verify full searchPharmacies handler succeeds once requireFirebaseAuth sets req.auth
    const { handlers } = serverHandlers.createHandlers({
        admin: { firestore: { FieldValue: { serverTimestamp: () => "TS", delete: () => "DEL" } }, auth: () => authService },
        db: {},
        messaging: {}
    });
    const handlerData = await handlers.searchPharmacies(realOkReq.auth, { lat: 16.1693, lng: 74.8224 }).catch((err) => err);
    assert.ok(!(handlerData instanceof serverHandlers.BackendError && handlerData.code === "unauthenticated"));

    await testAdminApp.delete();
});

test("21. Pharmacy geocoding accuracy, no empty cache, type filtering, request sequencing, and backend error propagation", async () => {
    // 1) parseGooglePlaceItem accepts primaryType=store, primaryType=medical_center, and hospital-associated pharmacies
    //    while still excluding City Hospital, General Provision Store, restaurants, and veterinary clinics.
    const storePharmacy = pharmacyDirectory.parseGooglePlaceItem({
        id: "gp-wf-1",
        displayName: { text: "Wellness Forever Pharmacy" },
        primaryType: "store",
        types: ["convenience_store", "drugstore", "pharmacy", "health", "store"],
        formattedAddress: "Khade Bazaar, Belagavi, Karnataka 590001, India",
        location: { latitude: 15.857, longitude: 74.506 }
    });
    assert.ok(storePharmacy && storePharmacy.name === "Wellness Forever Pharmacy");

    const medCenterPharmacy = pharmacyDirectory.parseGooglePlaceItem({
        id: "gp-kle-1",
        displayName: { text: "KLE Pharma" },
        primaryType: "medical_center",
        types: ["medical_center", "pharmacy", "hospital", "health", "store"],
        formattedAddress: "Gokak, Karnataka 591307, India",
        location: { latitude: 16.169, longitude: 74.822 }
    });
    assert.ok(medCenterPharmacy && medCenterPharmacy.name === "KLE Pharma");

    const hospitalAdjacentPharmacy = pharmacyDirectory.parseGooglePlaceItem({
        id: "gp-ss-1",
        displayName: { text: "S. S Medicals" },
        primaryType: "pharmacy",
        types: ["pharmacy", "hospital", "health", "store"],
        formattedAddress: "Indiranagar, Bengaluru, Karnataka 560008, India",
        location: { latitude: 12.973, longitude: 77.64 }
    });
    assert.ok(hospitalAdjacentPharmacy && hospitalAdjacentPharmacy.name === "S. S Medicals");

    assert.equal(
        pharmacyDirectory.parseGooglePlaceItem({
            id: "gp-hosp-only",
            displayName: { text: "City Hospital" },
            primaryType: "hospital",
            types: ["hospital", "pharmacy"],
            location: { latitude: 16.17, longitude: 74.82 }
        }),
        null
    );
    assert.equal(
        pharmacyDirectory.parseGooglePlaceItem({
            id: "gp-gen-store",
            displayName: { text: "General Provision Store" },
            primaryType: "general_store",
            types: ["general_store", "pharmacy"],
            location: { latitude: 16.17, longitude: 74.82 }
        }),
        null
    );
    assert.equal(
        pharmacyDirectory.parseGooglePlaceItem({
            id: "gp-vet",
            displayName: { text: "Paws Vet Clinic" },
            primaryType: "pharmacy",
            types: ["pharmacy", "veterinary_care"],
            location: { latitude: 16.17, longitude: 74.82 }
        }),
        null
    );
    assert.equal(
        pharmacyDirectory.parseGooglePlaceItem({
            id: "gp-rest",
            displayName: { text: "Spice Garden Restaurant" },
            primaryType: "restaurant",
            types: ["restaurant", "food"],
            location: { latitude: 16.17, longitude: 74.82 }
        }),
        null
    );

    // 2) Location geocoding: Nominatim road match ("Sankeshwar Road, Karad") must NOT override Sankeshwar town or wipe out Google Places results
    const sankeshwarRes = await pharmacyDirectory.searchPharmaciesDirectory(
        { areaQuery: "Sankeshwar" },
        {
            googlePlacesApiKey: "test-server-key",
            cache: new Map(),
            fetchImpl: async (url, opts = {}) => {
                if (url.includes("places.googleapis.com")) {
                    const body = JSON.parse(opts.body || "{}");
                    // Locality lookup with viewport vs pharmacy lookup with includedType
                    if (!body.includedType) {
                        return {
                            ok: true,
                            status: 200,
                            headers: new Map([["content-type", "application/json"]]),
                            text: async () =>
                                JSON.stringify({
                                    places: [
                                        {
                                            id: "loc-sankeshwar",
                                            displayName: { text: "Sankeshwar" },
                                            formattedAddress: "Sankeshwar, Karnataka 591313, India",
                                            types: ["locality", "political"],
                                            location: { latitude: 16.26, longitude: 74.4836 },
                                            viewport: {
                                                low: { latitude: 16.2342, longitude: 74.4545 },
                                                high: { latitude: 16.2784, longitude: 74.5066 }
                                            }
                                        }
                                    ]
                                })
                        };
                    }
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                places: [
                                    {
                                        id: "sk-1",
                                        displayName: { text: "Sri Laxmi Medicals" },
                                        primaryType: "pharmacy",
                                        types: ["pharmacy", "drugstore"],
                                        formattedAddress: "PB Road, Sankeshwar, Karnataka 591313, India",
                                        location: { latitude: 16.259, longitude: 74.484 }
                                    }
                                ]
                            })
                    };
                }
                return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
            }
        }
    );
    assert.equal(sankeshwarRes.items.length, 1);
    assert.equal(sankeshwarRes.items[0].name, "Sri Laxmi Medicals");
    assert.ok(Math.abs(sankeshwarRes.resolvedLocation.lat - 16.26) < 0.05);

    // Also verify external geocoder fallback rejects road hits and cluster guard prevents losing valid Google results if fallback drifts 120 km away
    const clusterGuardRes = await pharmacyDirectory.searchPharmaciesDirectory(
        { areaQuery: "TownX" },
        {
            googlePlacesApiKey: "test-server-key",
            cache: new Map(),
            fetchImpl: async (url, opts = {}) => {
                if (url.includes("places.googleapis.com")) {
                    const body = JSON.parse(opts.body || "{}");
                    if (!body.includedType) {
                        return { ok: true, status: 200, headers: new Map([["content-type", "application/json"]]), text: async () => JSON.stringify({ places: [] }) };
                    }
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                places: [
                                    {
                                        id: "tx-1",
                                        displayName: { text: "TownX Pharmacy 1" },
                                        primaryType: "pharmacy",
                                        types: ["pharmacy"],
                                        formattedAddress: "TownX, Karnataka, India",
                                        location: { latitude: 16.26, longitude: 74.48 }
                                    },
                                    {
                                        id: "tx-2",
                                        displayName: { text: "TownX Pharmacy 2" },
                                        primaryType: "store",
                                        types: ["pharmacy", "store"],
                                        formattedAddress: "TownX, Karnataka, India",
                                        location: { latitude: 16.261, longitude: 74.482 }
                                    }
                                ]
                            })
                    };
                }
                if (url.includes("nominatim.openstreetmap.org")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify([
                                { addresstype: "residential", lat: "17.285", lon: "74.186", display_name: "TownX Road, Far Away" }
                            ])
                    };
                }
                if (url.includes("geocoding-api.open-meteo.com")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                results: [{ name: "OtherTown", latitude: 17.5, longitude: 75.5, admin1: "Maharashtra", country: "India" }]
                            })
                    };
                }
                return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
            }
        }
    );
    assert.equal(clusterGuardRes.items.length, 2, "Cluster verification must prevent drifted external geocoder from wiping valid Google Places items");

    // 3) Empty results must NEVER be cached; a failed/empty search must not poison the next search for the same location
    const sharedCache = new Map();
    let emptyThenFullAttempt = 0;
    const alternatingFetch = async (url, opts = {}) => {
        if (url.includes("places.googleapis.com")) {
            const body = JSON.parse(opts.body || "{}");
            if (!body.includedType) {
                return {
                    ok: true,
                    status: 200,
                    headers: new Map([["content-type", "application/json"]]),
                    text: async () =>
                        JSON.stringify({
                            places: [
                                {
                                    id: "loc-gokak",
                                    displayName: { text: "Gokak" },
                                    formattedAddress: "Gokak, Karnataka, India",
                                    types: ["locality", "political"],
                                    location: { latitude: 16.1693, longitude: 74.8224 }
                                }
                            ]
                        })
                };
            }
            emptyThenFullAttempt += 1;
            return {
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        places:
                            emptyThenFullAttempt === 1
                                ? []
                                : [
                                      {
                                          id: "gk-recovered",
                                          displayName: { text: "Recovered Pharmacy" },
                                          primaryType: "pharmacy",
                                          types: ["pharmacy"],
                                          formattedAddress: "Gokak, 591307",
                                          location: { latitude: 16.1695, longitude: 74.8226 }
                                      }
                                  ]
                    })
            };
        }
        return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
    };
    const firstEmpty = await pharmacyDirectory.searchPharmaciesDirectory({ areaQuery: "Gokak" }, { googlePlacesApiKey: "test-server-key", cache: sharedCache, fetchImpl: alternatingFetch });
    assert.equal(firstEmpty.items.length, 0);
    assert.equal(sharedCache.size, 0, "Empty search results must not be stored in cache");
    const secondSuccess = await pharmacyDirectory.searchPharmaciesDirectory({ areaQuery: "Gokak" }, { googlePlacesApiKey: "test-server-key", cache: sharedCache, fetchImpl: alternatingFetch });
    assert.equal(secondSuccess.items.length, 1);
    assert.equal(sharedCache.size, 1, "Non-empty result should populate cache");

    // 4) Backend transient errors / timeouts / auth errors do NOT silently fall back to OpenStreetMap
    let osmFallbackCalled = false;
    const timeoutRes = await searchNearbyPharmacies({
        areaQuery: "Belagavi",
        fetchImpl: async () => {
            osmFallbackCalled = true;
            return { ok: true, status: 200, text: async () => "[]" };
        },
        backendSearch: async () => {
            const err = new Error("Google Places API request timed out after 9s.");
            err.code = "internal";
            err.status = 504;
            err.isTimeout = true;
            throw err;
        }
    });
    assert.equal(osmFallbackCalled, false);
    assert.equal(timeoutRes.items.length, 0);
    assert.match(timeoutRes.error, /timed out/i);

    const netErrRes = await searchNearbyPharmacies({
        areaQuery: "Mysuru",
        fetchImpl: async () => {
            osmFallbackCalled = true;
            return { ok: true, status: 200, text: async () => "[]" };
        },
        backendSearch: async () => {
            throw new TypeError("Failed to fetch");
        }
    });
    assert.equal(osmFallbackCalled, false);
    assert.match(netErrRes.error, /Unable to reach the SmartNotify pharmacy backend/i);

    // 5) Frontend request sequencing: older slower search must never overwrite newer search state
    resetMedicalUiState();
    let resolveSlow;
    const slowPromise = executeSequencedPharmacySearch({
        nextArea: "Belagavi",
        searchFn: () => new Promise((resolve) => {
            resolveSlow = resolve;
        })
    });
    const fastPromise = executeSequencedPharmacySearch({
        nextArea: "Gokak",
        searchFn: async () => ({
            items: [{ id: "gk-1", name: "Gokak Newer Store" }],
            resolvedLocation: { lat: 16.1693, lng: 74.8224, label: "Gokak" },
            error: "",
            notFoundMessage: ""
        })
    });
    const fastOutcome = await fastPromise;
    assert.equal(fastOutcome.stale, false);
    resolveSlow({
        items: [{ id: "bgm-stale", name: "Stale Belagavi Store" }],
        resolvedLocation: { lat: 15.857, lng: 74.507, label: "Belagavi" },
        error: "",
        notFoundMessage: ""
    });
    const slowOutcome = await slowPromise;
    assert.equal(slowOutcome.stale, true);
    const uiSnapshot = getMedicalPharmacyState();
    assert.equal(uiSnapshot.pharmacyArea, "Gokak");
    assert.equal(uiSnapshot.pharmacyLoading, false);
    assert.deepEqual(uiSnapshot.pharmacyResults.map((x) => x.name), ["Gokak Newer Store"]);
    resetMedicalUiState();
});

test("22. Device geolocation permissions, timeout/unavailable retries, secure context, and manual fallback independence", async () => {
    // 1) resolveApiBaseUrl keeps localhost backend active during local vite preview while ignoring localhost on public domains
    assert.equal(resolveApiBaseUrl("http://localhost:3000", true, "localhost"), "http://localhost:3000");
    assert.equal(resolveApiBaseUrl("http://localhost:3000", true, "127.0.0.1"), "http://localhost:3000");
    assert.equal(resolveApiBaseUrl("http://localhost:3000", true, "smartnotify.vercel.app"), "");

    // 2) Unsupported browser & insecure HTTP non-localhost origin
    const unsupported = await resolveBrowserCoordinates({ nav: {}, win: { isSecureContext: true } });
    assert.equal(unsupported.coords, null);
    assert.equal(unsupported.code, "unsupported");
    assert.match(unsupported.reason, /not supported/i);

    const insecure = await resolveBrowserCoordinates({
        nav: { geolocation: { getCurrentPosition: () => {} } },
        win: { isSecureContext: false }
    });
    assert.equal(insecure.coords, null);
    assert.equal(insecure.code, "insecure-context");
    assert.match(insecure.reason, /HTTPS or localhost/i);

    // 3) Permission denied (code 1): fail fast once without retrying, expose clear locationError, and manual search still works
    let deniedCalls = 0;
    const denied = await resolveBrowserCoordinates({
        nav: {
            geolocation: {
                getCurrentPosition: (_ok, errCb) => {
                    deniedCalls += 1;
                    errCb({ code: 1, message: "User denied Geolocation" });
                }
            }
        },
        win: { isSecureContext: true }
    });
    assert.equal(deniedCalls, 1);
    assert.equal(denied.coords, null);
    assert.equal(denied.code, "permission-denied");
    assert.match(denied.reason, /denied/i);

    resetMedicalUiState();
    await executeDeviceLocationPharmacySearch({
        locateFn: async () => denied
    });
    let stateAfterDeny = getMedicalPharmacyState();
    assert.match(stateAfterDeny.locationError, /denied/i);
    assert.equal(stateAfterDeny.pharmacyLoading, false);

    // Manual location search must still succeed immediately after device permission was denied
    await executeSequencedPharmacySearch({
        nextArea: "591307",
        clearLocationStatus: true,
        searchFn: async ({ areaQuery }) => ({
            items: [{ id: "pin-1", name: "MedPlus Gokak Bus Stand", pincode: areaQuery }],
            resolvedLocation: { lat: 16.1608, lng: 74.839, label: "Vivekanand Nagar, Gokak, Karnataka 591307" },
            error: "",
            notFoundMessage: ""
        })
    });
    const manualAfterDeny = getMedicalPharmacyState();
    assert.equal(manualAfterDeny.locationError, "");
    assert.equal(manualAfterDeny.pharmacyArea, "591307");
    assert.equal(manualAfterDeny.pharmacyResults[0].name, "MedPlus Gokak Bus Stand");

    // 4) Transient POSITION_UNAVAILABLE (code 2) / TIMEOUT (code 3) retries once with enableHighAccuracy:true and recovers
    const attemptOptions = [];
    const recoveredFromTimeout = await resolveBrowserCoordinates({
        nav: {
            geolocation: {
                getCurrentPosition: (okCb, errCb, opts) => {
                    attemptOptions.push(Boolean(opts?.enableHighAccuracy));
                    if (attemptOptions.length === 1) {
                        errCb({ code: 3, message: "Timeout expired" });
                        return;
                    }
                    okCb({ coords: { latitude: 15.8596, longitude: 74.5082 } });
                }
            }
        },
        win: { isSecureContext: true }
    });
    assert.deepEqual(attemptOptions, [false, true]);
    assert.deepEqual(recoveredFromTimeout.coords, { lat: 15.8596, lng: 74.5082 });

    // Persistent unavailable (code 2) -> clear friendly message (does not leak raw Google provider error text)
    const persistentUnavailable = await resolveBrowserCoordinates({
        nav: {
            geolocation: {
                getCurrentPosition: (_okCb, errCb) => {
                    errCb({ code: 2, message: "Network location provider at 'https://www.googleapis.com/' : Returned error code 403." });
                }
            }
        },
        win: { isSecureContext: true }
    });
    assert.equal(persistentUnavailable.coords, null);
    assert.equal(persistentUnavailable.code, "position-unavailable");
    assert.doesNotMatch(persistentUnavailable.reason, /googleapis/i);
    assert.match(persistentUnavailable.reason, /unavailable/i);

    // Persistent timeout (code 3) -> clear timeout error
    const persistentTimeout = await resolveBrowserCoordinates({
        nav: {
            geolocation: {
                getCurrentPosition: (_okCb, errCb) => {
                    errCb({ code: 3, message: "Timeout expired" });
                }
            }
        },
        win: { isSecureContext: true }
    });
    assert.equal(persistentTimeout.coords, null);
    assert.equal(persistentTimeout.code, "timeout");
    assert.match(persistentTimeout.reason, /timed out/i);

    // 5) Permission granted -> device coordinates pass cleanly to pharmacy search without areaQuery override
    resetMedicalUiState();
    let receivedArgs = null;
    await executeDeviceLocationPharmacySearch({
        locateFn: async () => ({ coords: { lat: 16.1693, lng: 74.8224 }, code: "ok", reason: "" }),
        searchFn: async (args) => {
            receivedArgs = args;
            return {
                items: [{ id: "gps-1", name: "Gokak Medical Hall", distanceKm: 0.4 }],
                resolvedLocation: { lat: 16.1693, lng: 74.8224, label: "Current coordinates" },
                error: "",
                notFoundMessage: ""
            };
        }
    });
    assert.equal(receivedArgs.areaQuery, "");
    assert.deepEqual(receivedArgs.userCoords, { lat: 16.1693, lng: 74.8224 });
    const gpsState = getMedicalPharmacyState();
    assert.equal(gpsState.pharmacyResults[0].name, "Gokak Medical Hall");
    assert.match(gpsState.locationStatus, /16\.1693, 74\.8224/);
    resetMedicalUiState();
});

test("23. Unified Urgent Medicine Availability replaces Nearby Pharmacies and preserves manual + GPS search", async () => {
    const appSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "app.js"), "utf8");
    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");

    // 1) Separate Nearby Pharmacies tab/route/section removed cleanly from Medical UI
    assert.equal(appSrc.includes("medical-pharmacies"), false);
    assert.equal(appSrc.includes("renderMedicalPharmacies"), false);
    assert.equal(medDashSrc.includes("export function renderMedicalPharmacies"), false);
    assert.equal(medDashSrc.includes('data-med-nav="medical-pharmacies"'), false);

    // 2) Unified Urgent Medicine Availability contains all 4 required UI controls
    assert.ok(medDashSrc.includes("Urgent Medicine Availability"));
    assert.ok(medDashSrc.includes('id="urgentMedInput"'));
    assert.ok(medDashSrc.includes('id="urgentAreaInput"'));
    assert.ok(medDashSrc.includes('id="urgentUseLocationBtn"'));
    assert.ok(medDashSrc.includes('id="urgentSearchSubmitBtn"'));

    // 3) Medicine + manual location search runs both lookups via shared pharmacy search
    resetMedicalUiState();
    let capturedPharmacyArgs = null;
    await executeUrgentAvailabilitySearch({
        medQuery: "Paracetamol",
        areaQuery: "Gokak",
        clearLocationStatus: true,
        searchMedicineFn: async (q) => ({
            items: [{ medicineName: "Acetaminophen", brandName: "Generic", genericName: q, category: "Analgesic", source: "OpenFDA" }],
            error: "",
            note: ""
        }),
        searchPharmaciesFn: async (args) => {
            capturedPharmacyArgs = args;
            return {
                items: [{ id: "gk-u-1", name: "Apollo Pharmacy Gokak", address: "Gokak, 591307", distanceKm: 0.6, phone: "08332220000", source: "Google Places" }],
                resolvedLocation: { lat: 16.163, lng: 74.8183, label: "Gokak, Karnataka" },
                error: "",
                notFoundMessage: ""
            };
        }
    });
    assert.equal(capturedPharmacyArgs.areaQuery, "Gokak");
    assert.equal(capturedPharmacyArgs.userCoords, null);
    let urgentState = getMedicalUrgentState();
    assert.equal(urgentState.urgentDrugResults.length, 1);
    assert.equal(urgentState.urgentOsmPharmacies.length, 1);
    assert.equal(urgentState.urgentResolvedLocation.label, "Gokak, Karnataka");

    // 4) Urgent Use Current Location: denial sets locationError while allowing immediate manual search
    await executeUrgentDeviceLocationSearch({
        medQuery: "Ibuprofen",
        locateFn: async () => ({ coords: null, code: "permission-denied", reason: "Location permission was denied." })
    });
    urgentState = getMedicalUrgentState();
    assert.match(urgentState.locationError, /denied/i);
    assert.equal(urgentState.urgentLoading, false);

    // 5) Urgent Use Current Location granted: passes device coords cleanly and surfaces backend outage if thrown
    await executeUrgentDeviceLocationSearch({
        medQuery: "Ibuprofen",
        locateFn: async () => ({ coords: { lat: 15.8609, lng: 74.5129 }, code: "ok", reason: "" }),
        searchMedicineFn: async () => ({ items: [], error: "", note: "" }),
        searchPharmaciesFn: async (args) => {
            assert.equal(args.areaQuery, "");
            assert.deepEqual(args.userCoords, { lat: 15.8609, lng: 74.5129 });
            return {
                items: [],
                resolvedLocation: { lat: 15.8609, lng: 74.5129, label: "Current coordinates" },
                error: "Unable to reach the SmartNotify pharmacy backend.",
                notFoundMessage: ""
            };
        }
    });
    urgentState = getMedicalUrgentState();
    assert.equal(urgentState.locationError, "");
    assert.match(urgentState.urgentPharmacyError, /Unable to reach the SmartNotify pharmacy backend/i);
    resetMedicalUiState();
});

test("24. Indian (ABDM/NRCeS/CDSCO) + International (OpenFDA) medicine search, 13-field details, safety & honesty", async () => {
    // 1) Server searchMedicines handler enforces auth & validation
    const stubProxy = new Proxy({}, { get: () => () => stubProxy });
    const { handlers } = serverHandlers.createHandlers({ admin: {}, db: stubProxy, messaging: stubProxy });
    await assert.rejects(
        () => handlers.searchMedicines(null, { query: "Paracetamol" }),
        (err) => err instanceof serverHandlers.BackendError && err.code === "unauthenticated"
    );
    await assert.rejects(
        () => handlers.searchMedicines({ uid: "med-1", token: {} }, { query: "   " }),
        (err) => err instanceof serverHandlers.BackendError && err.code === "invalid-argument"
    );

    // 2) Indian official registries (ABDM + CDSCO) take strict precedence when configured in backend env
    const abdmIndianRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Dolo 650", searchType: "brand" },
        {
            env: {
                ABDM_CLIENT_ID: "test-client",
                ABDM_CLIENT_SECRET: "test-secret",
                ABDM_DRUG_REGISTRY_BASE_URL: "https://drugregistrysbx.abdm.gov.in/dr/v3",
                CDSCO_API_URL: "https://cdsco.example.test/lookup"
            },
            fetchImpl: async (url, opts = {}) => {
                if (url.includes("/sessions")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify({ accessToken: "abdm-bearer-tok" })
                    };
                }
                if (url.includes("drugregistrysbx.abdm.gov.in")) {
                    assert.equal(opts.headers.Authorization, "Bearer abdm-bearer-tok");
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () =>
                            JSON.stringify({
                                items: [
                                    {
                                        id: "abdm-dolo-650",
                                        brandName: "Dolo 650",
                                        genericName: "Paracetamol",
                                        composition: "Paracetamol IP 650 mg",
                                        strength: "650 mg",
                                        doseForm: "Tablet",
                                        uses: "Relief of fever and mild-to-moderate pain (antipyretic and analgesic).",
                                        mechanismOfAction: "Inhibits prostaglandin synthesis in the central nervous system.",
                                        manufacturerName: "Micro Labs Ltd",
                                        precautions: "Avoid exceeding total daily paracetamol limits from combined products.",
                                        adverseReactions: "Rare skin rash or hepatic elevation with overdose.",
                                        drugInteractions: "Warfarin; hepatotoxic medicines.",
                                        schedule: "Non-Schedule / OTC (CDSCO India)"
                                    }
                                ]
                            })
                    };
                }
                if (url.includes("cdsco.example.test")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify({ schedule: "CDSCO Approved — OTC / Pharmacist-guided", approvalStatus: "Approved" })
                    };
                }
                throw new Error(`Unexpected fallback call: ${url}`);
            }
        }
    );
    assert.equal(abdmIndianRes.sourceOrigin, "Indian");
    assert.equal(abdmIndianRes.items.length, 1);
    assert.equal(abdmIndianRes.items[0].brandName, "Dolo 650");
    assert.equal(abdmIndianRes.items[0].manufacturer, "Micro Labs Ltd");
    assert.match(abdmIndianRes.items[0].uses, /fever reduction/i);
    assert.match(abdmIndianRes.items[0].howItWorks, /prostaglandin synthesis/i);
    assert.match(abdmIndianRes.items[0].prescriptionClassification, /CDSCO Approved/i);

    // 3) NRCeS DISB lookup works cleanly when NRCES_DISB_BASE_URL is configured
    const disbRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Metformin", searchType: "generic" },
        {
            env: { NRCES_DISB_BASE_URL: "https://disb.example.test" },
            fetchImpl: async (url) => {
                assert.match(url, /disb\.example\.test\/api\/drugs\/search\?q=Metformin/);
                return {
                    ok: true,
                    status: 200,
                    headers: new Map([["content-type", "application/json"]]),
                    text: async () =>
                        JSON.stringify({
                            items: [{ brandName: "Glycomet", genericName: "Metformin", strength: "500 mg", doseForm: "Tablet", manufacturerName: "USV Pvt Ltd", indications: "Used to manage blood sugar in type 2 diabetes mellitus." }]
                        })
                };
            }
        }
    );
    assert.equal(disbRes.sourceOrigin, "Indian");
    assert.equal(disbRes.items[0].saltComposition, medicineDirectory.NOT_AVAILABLE_MESSAGE);
    assert.match(disbRes.items[0].uses, /diabetes/i);

    // 4) International fallback (OpenFDA) handles manufacturer search, all 13 clinical fields, and honest missing values without fabrication
    const openFdaRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Pfizer", searchType: "manufacturer" },
        {
            env: {},
            fetchImpl: async (url) => {
                assert.match(url, /openfda\.manufacturer_name:/);
                return {
                    ok: true,
                    status: 200,
                    headers: new Map([["content-type", "application/json"]]),
                    text: async () =>
                        JSON.stringify({
                            results: [
                                {
                                    id: "pfizer-sample-1",
                                    openfda: {
                                        brand_name: ["Lipitor"],
                                        generic_name: ["ATORVASTATIN CALCIUM"],
                                        substance_name: ["ATORVASTATIN CALCIUM"],
                                        manufacturer_name: ["Pfizer Laboratories Div Pfizer Inc"],
                                        product_type: ["HUMAN PRESCRIPTION DRUG"],
                                        dosage_form: ["TABLET"]
                                    },
                                    indications_and_usage: ["Reduces elevated cholesterol and lipid levels."],
                                    mechanism_of_action: ["Inhibits HMG-CoA reductase in the liver."],
                                    drug_interactions: ["Strong CYP3A4 inhibitors may raise atorvastatin exposure."],
                                    warnings_and_cautions: ["Monitor liver function if clinically indicated."]
                                }
                            ]
                        })
                };
            }
        }
    );
    assert.equal(openFdaRes.sourceOrigin, "International");
    assert.equal(openFdaRes.items[0].brandName, "Lipitor");
    assert.equal(openFdaRes.items[0].manufacturer, "Pfizer Laboratories Div Pfizer Inc");
    assert.match(openFdaRes.items[0].uses, /managing cholesterol/i);
    assert.match(openFdaRes.items[0].howItWorks, /HMG-CoA reductase/i);
    assert.match(openFdaRes.items[0].drugInteractions, /CYP3A4 inhibitors/i);
    assert.match(openFdaRes.items[0].prescriptionClassification, /Prescription Only/i);
    assert.equal(openFdaRes.items[0].sideEffects, medicineDirectory.NOT_AVAILABLE_MESSAGE);

    // 5) Missing Indian credentials + OpenFDA API outage fails honestly without inventing medicine information
    const outageRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Pantakind-DSR", searchType: "brand" },
        {
            env: {},
            fetchImpl: async () => ({
                ok: false,
                status: 503,
                headers: new Map([["content-type", "application/json"]]),
                text: async () => "{}"
            })
        }
    );
    assert.equal(outageRes.items.length, 0);
    assert.match(outageRes.error, /503/);
    assert.match(outageRes.error, /Verified information for this medicine is currently unavailable/i);

    // 6) Client searchMedicineInfo supports authenticated backendSearch cleanly & UI renders all 13 fields + Manufacturer filter
    const clientBackendRes = await searchMedicineInfo("Lipitor", "brand", {
        backendSearch: async (payload) => {
            assert.deepEqual(payload, { query: "Lipitor", searchType: "brand" });
            return { data: openFdaRes };
        }
    });
    assert.equal(clientBackendRes.sourceOrigin, "International");
    assert.equal(clientBackendRes.items[0].brandName, "Lipitor");

    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    for (const expected of [
        '<option value="manufacturer"',
        "Salt Composition",
        "How It Works",
        "Drug Interactions",
        "Prescription Classification",
        "Indian Verified Source",
        "International Source",
        "Simple-Language Summary (Verified Data Only)",
        "Verified information for this medicine is currently unavailable."
    ]) {
        assert.ok(medDashSrc.includes(expected), `Missing upgraded medicine UI string: ${expected}`);
    }

    const envEx = fs.readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
    assert.match(envEx, /ABDM_CLIENT_ID=/);
    assert.match(envEx, /NRCES_DISB_BASE_URL=/);
    assert.match(envEx, /CDSCO_API_URL=/);
    assert.match(envEx, /INDIAN_MEDICINE_DATASET_PATH=/);
});

test("25. Medicine search accuracy: excludes DOLO-NeuroBion / Crocin MAX false matches, verifies Paracetamol strength, tags Country & Source for Tylenol/India", async () => {
    const realisticOpenFdaFetch = async (url) => {
        const jsonResponse = (results) => ({
            ok: true,
            status: 200,
            headers: new Map([["content-type", "application/json"]]),
            text: async () => JSON.stringify({ results })
        });
        if (url.includes("Dolo")) {
            return jsonResponse([
                {
                    id: "us-dolo-neuro",
                    openfda: {
                        brand_name: ["DOLO - NeuroBion Acetaminophen Max Extended-Release 650 mg"],
                        generic_name: ["ACETAMINOPHEN"],
                        manufacturer_name: ["BENARD INDUSTRIES INC"],
                        product_type: ["HUMAN OTC DRUG"]
                    },
                    active_ingredient: ["Acetaminophen 650 mg"],
                    purpose: ["Pain reliever/fever reducer"]
                },
                {
                    id: "us-dolo-gel",
                    openfda: {
                        brand_name: ["Dolo-NeuroBion Arthritis Pain"],
                        generic_name: ["DICLOFENAC SODIUM TOPICAL GEL, 1%"],
                        manufacturer_name: ["BENARD INDUSTRIES INC"],
                        product_type: ["HUMAN OTC DRUG"]
                    },
                    active_ingredient: ["Diclofenac sodium 1%"],
                    purpose: ["Arthritis pain"]
                }
            ]);
        }
        if (url.includes("Crocin")) {
            return jsonResponse([
                {
                    id: "us-crocin-max",
                    openfda: {
                        brand_name: ["Crocin MAX"],
                        generic_name: ["ACETAMINOPHEN"],
                        manufacturer_name: ["OPMX LLC"],
                        product_type: ["HUMAN OTC DRUG"]
                    },
                    active_ingredient: ["Acetaminophen 650 mg"],
                    purpose: ["Pain reliever/fever reducer"]
                }
            ]);
        }
        if (url.includes("acetaminophen") || url.includes("TYLENOL") || url.includes("Tylenol")) {
            if (url.includes("Tylenol") || url.includes("TYLENOL")) {
                return jsonResponse([
                    {
                        id: "us-tylenol-extra",
                        openfda: {
                            brand_name: ["TYLENOL Extra Strength"],
                            generic_name: ["ACETAMINOPHEN"],
                            substance_name: ["ACETAMINOPHEN"],
                            manufacturer_name: ["Kenvue Brands LLC"],
                            product_type: ["HUMAN OTC DRUG"],
                            dosage_form: ["TABLET"]
                        },
                        active_ingredient: ["Acetaminophen 500 mg"],
                        purpose: ["Temporarily relieves minor aches and pains and reduces fever."]
                    },
                    {
                        id: "us-tylenol-muscle",
                        openfda: {
                            brand_name: ["TYLENOL 8 HR MUSCLE ACHES AND PAIN"],
                            generic_name: ["ACETAMINOPHEN"],
                            manufacturer_name: ["Kenvue Brands LLC"]
                        },
                        active_ingredient: ["Acetaminophen 650 mg"]
                    }
                ]);
            }
            return jsonResponse([
                {
                    id: "us-apap-650",
                    openfda: {
                        brand_name: ["Pain Reliever"],
                        generic_name: ["ACETAMINOPHEN"],
                        substance_name: ["ACETAMINOPHEN"],
                        manufacturer_name: ["Kenvue Brands LLC"],
                        product_type: ["HUMAN OTC DRUG"],
                        dosage_form: ["CAPLET"]
                    },
                    active_ingredient: ["Acetaminophen 650 mg"],
                    purpose: ["Fever reducer and pain reliever."]
                },
                {
                    id: "us-apap-325-wrong",
                    openfda: {
                        brand_name: ["Generic Pain Relief"],
                        generic_name: ["ACETAMINOPHEN"],
                        substance_name: ["ACETAMINOPHEN"],
                        manufacturer_name: ["Other Co"]
                    },
                    active_ingredient: ["Acetaminophen 325 mg"],
                    purpose: ["Pain reliever."]
                }
            ]);
        }
        return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
    };

    // 1) Dolo 650 (both backend directory & client search): must NOT return U.S. "DOLO - NeuroBion..." as an exact match
    const doloDirRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Dolo 650", searchType: "all" },
        { env: {}, fetchImpl: realisticOpenFdaFetch }
    );
    assert.equal(doloDirRes.items.length, 0);
    assert.equal(doloDirRes.indianResults.length, 0);
    assert.equal(doloDirRes.internationalResults.length, 0);
    assert.match(doloDirRes.error, /no verified exact match/i);

    const doloClientRes = await searchMedicineInfo("Dolo 650", "all", { fetchImpl: realisticOpenFdaFetch });
    assert.equal(doloClientRes.items.length, 0);

    // Verified Indian registry hit for Dolo 650 IS tagged India & Indian sourceOrigin
    const doloIndianRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Dolo 650", searchType: "brand" },
        {
            env: { NRCES_DISB_BASE_URL: "https://disb.example.test" },
            fetchImpl: async () => ({
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        items: [{ brandName: "Dolo 650", genericName: "Paracetamol", strength: "650 mg", doseForm: "Tablet", manufacturerName: "Micro Labs Ltd", indications: "Fever and pain relief" }]
                    })
            })
        }
    );
    assert.equal(doloIndianRes.indianResults.length, 1);
    assert.equal(doloIndianRes.internationalResults.length, 0);
    assert.equal(doloIndianRes.indianResults[0].country, "India");
    assert.equal(doloIndianRes.indianResults[0].sourceOrigin, "Indian");

    // 2) Crocin: must NOT treat U.S. "Crocin MAX" (OPMX LLC) as exact match for Indian Crocin
    const crocinRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Crocin", searchType: "brand" },
        { env: {}, fetchImpl: realisticOpenFdaFetch }
    );
    assert.equal(crocinRes.items.length, 0);

    // 3) Paracetamol 650: resolves verified INN ACETAMINOPHEN 650 mg, excludes mismatched 325 mg, tags United States + International
    const paraRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Paracetamol 650", searchType: "all" },
        { env: {}, fetchImpl: realisticOpenFdaFetch }
    );
    assert.equal(paraRes.items.length, 1);
    assert.equal(paraRes.indianResults.length, 0);
    assert.equal(paraRes.internationalResults.length, 1);
    assert.equal(paraRes.verifiedGenericAlternatives.length, 1);
    assert.equal(paraRes.items[0].country, "United States");
    assert.equal(paraRes.items[0].sourceOrigin, "International");
    assert.match(paraRes.items[0].strengthAndForm, /650 mg/);

    // 4) Tylenol: exact U.S. brand match returns TYLENOL Extra Strength (country=United States, International), rejects multi-symptom combination variant
    const tylenolRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Tylenol", searchType: "brand" },
        { env: {}, fetchImpl: realisticOpenFdaFetch }
    );
    assert.equal(tylenolRes.items.length, 1);
    assert.equal(tylenolRes.items[0].brandName, "TYLENOL Extra Strength");
    assert.equal(tylenolRes.items[0].country, "United States");
    assert.equal(tylenolRes.items[0].sourceOrigin, "International");

    // 5) Unified Find Medicine cards preserve Country metadata & RxNorm spelling/partial + Indian dataset adapters work cleanly without inventing
    const medDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "medicalDashboard.js"), "utf8");
    assert.ok(medDashSrc.includes("Country:"));
    assert.ok(medDashSrc.includes("Verified Generic Alternative"));
    assert.equal(medDashSrc.includes("renderSeparatedMedicineResults"), false);

    // 6) NLM RxNorm spelling suggestion recovers misspelled generic query ("paracetmol" -> "paracetamol" -> ACETAMINOPHEN)
    const rxNormSpellRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "paracetmol", searchType: "all" },
        {
            env: {},
            fetchImpl: async (url) => {
                if (url.includes("rxnav.nlm.nih.gov/REST/spellingsuggestions.json")) {
                    return {
                        ok: true,
                        status: 200,
                        headers: new Map([["content-type", "application/json"]]),
                        text: async () => JSON.stringify({ suggestionGroup: { suggestionList: { suggestion: ["paracetamol"] } } })
                    };
                }
                if (url.includes("acetaminophen")) {
                    return realisticOpenFdaFetch("https://api.fda.gov/drug/label.json?search=acetaminophen");
                }
                return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
            }
        }
    );
    assert.equal(rxNormSpellRes.items.length, 2);
    assert.match(rxNormSpellRes.provider, /RxNorm/i);
    assert.match(rxNormSpellRes.items[0].simpleExplanation, /Pain reliever|Fever reducer/i);

    // 7) Verified Indian local dataset (INDIAN_MEDICINE_DATASET_PATH) resolves Indian brands (Dolo 650, Pan 40, Pantakind) accurately
    const osMod2 = await import("node:os");
    const dsDir = fs.mkdtempSync(path.join(osMod2.default.tmpdir(), "smartnotify-ind-ds-"));
    try {
        const dsFile = path.join(dsDir, "indian-meds.json");
        fs.writeFileSync(
            dsFile,
            JSON.stringify([
                {
                    brandName: "Pan 40",
                    genericName: "Pantoprazole",
                    saltComposition: "Pantoprazole Sodium IP 40 mg",
                    strengthAndForm: "40 mg · Gastro-resistant Tablet",
                    manufacturerName: "Alkem Laboratories Ltd",
                    uses: "Used for gastroesophageal reflux disease (GERD) and stomach acid reduction.",
                    precautions: "Consult a physician before long-term proton-pump inhibitor use."
                },
                {
                    brandName: "Pantakind",
                    genericName: "Pantoprazole",
                    saltComposition: "Pantoprazole 40 mg",
                    strengthAndForm: "40 mg · Tablet",
                    manufacturerName: "Mankind Pharma Ltd",
                    uses: "Used to treat acid reflux and peptic ulcer symptoms."
                }
            ]),
            "utf8"
        );
        const pan40Res = await medicineDirectory.searchMedicinesDirectory(
            { query: "Pan 40", searchType: "brand" },
            { env: { INDIAN_MEDICINE_DATASET_PATH: dsFile } }
        );
        assert.equal(pan40Res.indianResults.length, 1);
        assert.equal(pan40Res.indianResults[0].country, "India");
        assert.equal(pan40Res.indianResults[0].manufacturer, "Alkem Laboratories Ltd");
        assert.match(pan40Res.indianResults[0].simpleExplanation, /Uses:/i);
        assert.equal(pan40Res.indianResults[0].drugInteractions, medicineDirectory.NOT_AVAILABLE_MESSAGE);
    } finally {
        fs.rmSync(dsDir, { recursive: true, force: true });
    }
});

test("26. Indian Medicine Dataset (MIT CSV.GZ) resolves Crocin, Dolo 650, Pan 40, Pantakind & enriches verified salts cleanly", async () => {
    const mitLicensePath = path.join(process.cwd(), "server", "data", "LICENSE-Indian-Medicine-Dataset.txt");
    const bundledDatasetPath = path.join(process.cwd(), "server", "data", "indian_medicines.csv.gz");
    assert.ok(fs.existsSync(mitLicensePath), "Missing MIT License attribution file for Indian Medicine Dataset");
    assert.ok(fs.existsSync(bundledDatasetPath), "Missing compressed Indian Medicine Dataset (indian_medicines.csv.gz)");
    assert.match(fs.readFileSync(mitLicensePath, "utf8"), /MIT License/i);

    const status = medicineDirectory.getIndianMedicineSourcesStatus(process.env);
    assert.equal(status.indianDataset.configured, true);
    assert.equal(status.openFda.configured, true);
    assert.equal(status.rxNorm.configured, true);
    assert.equal(status.abdmDrugRegistry.configured, false);

    // Deterministic OpenFDA + RxNorm mock simulating real oral vs injectable labels without requiring live network in CI
    const clinicalOpenFdaFetch = async (url) => {
        const lowerUrl = String(url || "").toLowerCase();
        if (lowerUrl.includes("acetaminophen")) {
            return {
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        results: [
                            {
                                id: "fda-acet-650",
                                openfda: {
                                    brand_name: ["Acetaminophen Oral Tablet"],
                                    generic_name: ["ACETAMINOPHEN"],
                                    substance_name: ["ACETAMINOPHEN"],
                                    manufacturer_name: ["Verified USP Reference"],
                                    product_type: ["HUMAN OTC DRUG"],
                                    dosage_form: ["TABLET"],
                                    route: ["ORAL"],
                                    spl_set_id: ["set-acet-650"]
                                },
                                purpose: ["Pain reliever/fever reducer"],
                                indications_and_usage: ["Temporarily relieves minor aches and pains and reduces fever."],
                                warnings: ["Liver warning: severe liver damage may occur if exceeding maximum daily dose."],
                                adverse_reactions: ["Stop use and ask a doctor if pain lasts more than 10 days or fever worsens."]
                            }
                        ]
                    })
            };
        }
        if (lowerUrl.includes("pantoprazole")) {
            return {
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        results: [
                            {
                                id: "fda-panto-iv",
                                openfda: {
                                    generic_name: ["PANTOPRAZOLE SODIUM"],
                                    substance_name: ["PANTOPRAZOLE SODIUM"],
                                    route: ["INTRAVENOUS"],
                                    dosage_form: ["INJECTION, POWDER, LYOPHILIZED"],
                                    product_type: ["HUMAN PRESCRIPTION DRUG"]
                                },
                                indications_and_usage: ["Pantoprazole Sodium for Injection is indicated for short-term intravenous treatment."],
                                adverse_reactions: ["Injection Site Reactions and thrombophlebitis."]
                            },
                            {
                                id: "fda-panto-oral",
                                openfda: {
                                    generic_name: ["PANTOPRAZOLE SODIUM"],
                                    substance_name: ["PANTOPRAZOLE SODIUM"],
                                    route: ["ORAL"],
                                    dosage_form: ["TABLET, DELAYED RELEASE"],
                                    product_type: ["HUMAN PRESCRIPTION DRUG"],
                                    spl_set_id: ["set-panto-oral"]
                                },
                                indications_and_usage: ["Treatment of gastroesophageal reflux disease (GERD) and erosive esophagitis."],
                                mechanism_of_action: ["Proton pump inhibitor (PPI) that suppresses gastric acid secretion."],
                                adverse_reactions: ["Headache, diarrhea, nausea, abdominal pain."],
                                warnings_and_cautions: ["Symptomatic response does not preclude gastric malignancy."],
                                drug_interactions: ["May reduce absorption of drugs dependent on gastric pH such as rilpivirine or atazanavir."]
                            }
                        ]
                    })
            };
        }
        if (lowerUrl.includes("tylenol")) {
            return {
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        results: [
                            {
                                id: "us-tylenol-1",
                                openfda: {
                                    brand_name: ["TYLENOL Extra Strength"],
                                    generic_name: ["ACETAMINOPHEN"],
                                    substance_name: ["ACETAMINOPHEN"],
                                    manufacturer_name: ["Kenvue Brands LLC"],
                                    product_type: ["HUMAN OTC DRUG"],
                                    dosage_form: ["TABLET"]
                                },
                                active_ingredient: ["Acetaminophen 500 mg"],
                                purpose: ["Pain reliever/fever reducer"],
                                warnings: ["Liver warning: severe liver damage may occur with overdose."]
                            }
                        ]
                    })
            };
        }
        if (lowerUrl.includes("rxnav.nlm.nih.gov")) {
            return { ok: true, status: 200, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
        }
        return { ok: false, status: 404, headers: new Map([["content-type", "application/json"]]), text: async () => "{}" };
    };

    const opt = { env: { USE_BUNDLED_INDIAN_DATASET: "true" }, fetchImpl: clinicalOpenFdaFetch };

    // 1) Dolo 650 resolves verified Indian Micro Labs record + OpenFDA Paracetamol/Acetaminophen clinical fields
    const doloRes = await medicineDirectory.searchMedicinesDirectory({ query: "Dolo 650", searchType: "brand" }, opt);
    assert.equal(doloRes.indianResults.length, 1);
    assert.equal(doloRes.indianResults[0].brandName, "Dolo 650 Tablet");
    assert.equal(doloRes.indianResults[0].manufacturer, "Micro Labs Ltd");
    assert.equal(doloRes.indianResults[0].saltComposition, "Paracetamol (650mg)");
    assert.equal(doloRes.indianResults[0].country, "India");
    assert.match(doloRes.indianResults[0].uses, /pain relief/i);
    assert.match(doloRes.indianResults[0].importantPrecautions, /Liver warning/i);
    assert.match(doloRes.indianResults[0].source, /Indian Medicine Dataset \(MIT, India\)/);

    // 2) Crocin resolves GSK Indian Crocin products cleanly
    const crocinRes = await medicineDirectory.searchMedicinesDirectory({ query: "Crocin", searchType: "brand" }, opt);
    assert.ok(crocinRes.indianResults.length >= 2);
    assert.ok(crocinRes.indianResults.every((r) => r.country === "India" && /^Crocin\b/i.test(r.brandName)));
    assert.match(crocinRes.indianResults[0].manufacturer, /GlaxoSmithKline/i);

    // 3) Pan 40 resolves PAN 40 Tablet (Alkem Laboratories Ltd) and selects ORAL Pantoprazole clinical label (not Injection!)
    const pan40Res = await medicineDirectory.searchMedicinesDirectory({ query: "Pan 40", searchType: "brand" }, opt);
    assert.ok(pan40Res.indianResults.length >= 1);
    assert.equal(pan40Res.indianResults[0].brandName, "PAN 40 Tablet");
    assert.equal(pan40Res.indianResults[0].manufacturer, "Alkem Laboratories Ltd");
    assert.equal(pan40Res.indianResults[0].saltComposition, "Pantoprazole (40mg)");
    assert.match(pan40Res.indianResults[0].uses, /gastroesophageal reflux|GERD/i);
    assert.doesNotMatch(pan40Res.indianResults[0].sideEffects, /Injection Site Reactions/i);
    assert.match(pan40Res.indianResults[0].howItWorks, /Proton pump inhibitor/i);

    // 4) Pantakind-DSR resolves Mankind Pharma combo & clearly flags Domperidone as uncovered in OpenFDA without fabricating
    const pantakindDsrRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "Pantakind-DSR", searchType: "brand" },
        opt
    );
    assert.equal(pantakindDsrRes.indianResults.length, 1);
    assert.equal(pantakindDsrRes.indianResults[0].brandName, "Pantakind-DSR Capsule");
    assert.equal(pantakindDsrRes.indianResults[0].manufacturer, "Mankind Pharma Ltd");
    assert.equal(pantakindDsrRes.indianResults[0].saltComposition, "Domperidone (30mg) + Pantoprazole (40mg)");
    assert.match(pantakindDsrRes.indianResults[0].uses, /OpenFDA does not cover Domperidone/i);
    assert.match(pantakindDsrRes.indianResults[0].uses, /Pantoprazole/i);

    // 5) Amoxicillin (US spelling) matches Indian Amoxycillin formulations cleanly
    const amoxRes = await medicineDirectory.searchMedicinesDirectory({ query: "Amoxicillin", searchType: "all" }, opt);
    assert.ok(amoxRes.indianResults.length >= 1);
    assert.match(amoxRes.indianResults[0].saltComposition, /Amoxycillin|Amoxicillin/i);

    // 6) International US-only brand Tylenol falls through cleanly to OpenFDA with United States country & International origin
    const tylenolRes = await medicineDirectory.searchMedicinesDirectory({ query: "Tylenol", searchType: "brand" }, opt);
    assert.equal(tylenolRes.indianResults.length, 0);
    assert.equal(tylenolRes.internationalResults.length, 1);
    assert.equal(tylenolRes.internationalResults[0].brandName, "TYLENOL Extra Strength");
    assert.equal(tylenolRes.internationalResults[0].country, "United States");
    assert.equal(tylenolRes.internationalResults[0].sourceOrigin, "International");

    // 7) Unknown query returns exact unavailable message without inventing fields
    const unknownRes = await medicineDirectory.searchMedicinesDirectory(
        { query: "ZzzNonexistentMed999", searchType: "all" },
        opt
    );
    assert.equal(unknownRes.items.length, 0);
    assert.match(unknownRes.error, /^Verified information for this medicine is currently unavailable\./);
});

test("27. Farmer Dashboard removes Rainfall Alerts, nests Fertilizer Recommendations in Crop Guidance & merges Crop-Related Announcements into Farming Announcements", () => {
    const farmerTopics = getFarmerDashboardTopics(CATEGORY_META.Farmer.topics);
    assert.equal(farmerTopics.includes("Rainfall Alerts"), false);
    assert.equal(farmerTopics.includes("Fertilizer Recommendations"), false);
    assert.equal(farmerTopics.includes("Crop-Related Announcements"), false);
    assert.ok(farmerTopics.includes("Crop Guidance"));
    assert.ok(farmerTopics.includes("Farming Announcements"));
    assert.ok(farmerTopics.includes("Weather Updates"));
    assert.ok(farmerTopics.includes("Seeds Information"));

    const farmerFeed = [
        { id: "rain-1", category: "Farmer", topic: "Rainfall Alerts", title: "Rain Warning", message: "Heavy rain", notifyDate: "2026-12-01", notifyTime: "07:00" },
        { id: "crop-1", category: "Farmer", topic: "Crop Guidance", title: "Paddy Sowing Window", message: "Sow in optimal moisture", notifyDate: "2026-12-02", notifyTime: "08:00" },
        { id: "fert-1", category: "Farmer", topic: "Fertilizer Recommendations", title: "Split NPK Schedule", message: "Apply nitrogen top dressing", notifyDate: "2026-12-03", notifyTime: "09:00" },
        { id: "farm-ann-1", category: "Farmer", topic: "Farming Announcements", title: "Kisan Gram Sabha", message: "District agriculture meet", notifyDate: "2026-12-04", notifyTime: "10:00" },
        { id: "crop-ann-1", category: "Farmer", topic: "Crop-Related Announcements", title: "MSP Procurement Date", message: "Bring crop receipts", notifyDate: "2026-12-05", notifyTime: "11:00" },
        { id: "seed-1", category: "Farmer", topic: "Seeds Information", title: "Certified Seeds", message: "Available at center", notifyDate: "2026-12-06", notifyTime: "12:00" }
    ];

    assert.equal(isRainfallAlertNotification(farmerFeed[0]), true);
    assert.equal(isRainfallAlertNotification(farmerFeed[1]), false);

    const visibleFarmer = filterUserNotifications(
        farmerFeed,
        new Map(),
        { search: "", priority: "All", readStatus: "All", topic: "All", locationScope: "All", sortOrder: "newest" },
        "Farmer"
    );
    assert.equal(visibleFarmer.some((item) => item.id === "rain-1"), false);

    const sections = partitionFarmerDashboardSections(farmerFeed);
    assert.deepEqual(sections.cropGuidanceItems.map((i) => i.id), ["crop-1"]);
    assert.deepEqual(sections.fertilizerRecommendationItems.map((i) => i.id), ["fert-1"]);
    assert.deepEqual(sections.farmingAnnouncementItems.map((i) => i.id), ["farm-ann-1", "crop-ann-1"]);
    assert.deepEqual(sections.otherFarmerItems.map((i) => i.id), ["seed-1"]);

    // Topic filter for Crop Guidance also includes nested Fertilizer Recommendations
    const cropFiltered = filterUserNotifications(
        farmerFeed,
        new Map(),
        { search: "", priority: "All", readStatus: "All", topic: "Crop Guidance", locationScope: "All", sortOrder: "newest" },
        "Farmer"
    );
    assert.deepEqual(cropFiltered.map((i) => i.id), ["fert-1", "crop-1"]);

    // Topic filter for Farming Announcements includes both general farming and crop-related announcements
    const announcementsFiltered = filterUserNotifications(
        farmerFeed,
        new Map(),
        { search: "", priority: "All", readStatus: "All", topic: "Farming Announcements", locationScope: "All", sortOrder: "newest" },
        "Farmer"
    );
    assert.deepEqual(announcementsFiltered.map((i) => i.id), ["crop-ann-1", "farm-ann-1"]);

    // Shared Admin / Utils metadata remains untouched so other dashboards and tests stay intact
    assert.ok(CATEGORY_META.Farmer.topics.includes("Rainfall Alerts"));
    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    assert.ok(userDashSrc.includes('id="farmerCropGuidanceSection"'));
    assert.ok(userDashSrc.includes('id="farmerFertilizerRecommendationsSubsection"'));
    assert.ok(userDashSrc.includes('id="farmerAnnouncementsSection"'));
});

test("28. Farmer Weather Updates reuses Medical geolocation/geocoder and fetches real-time Open-Meteo metrics, forecast, manual PIN fallback & error states", async () => {
    resetFarmerWeatherState();

    // 1) WMO weather code decoding
    assert.deepEqual(decodeWmoWeatherCode(0), { label: "Clear Sky", icon: "☀️" });
    assert.deepEqual(decodeWmoWeatherCode(63), { label: "Moderate Rain", icon: "🌧️" });

    // 2) Device geolocation reused -> reverse geocoding -> live weather metrics + forecast
    const openMeteoMockFetch = async (url) => {
        if (url.includes("photon.komoot.io/reverse")) {
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    features: [{ properties: { city: "Gokak", state: "Karnataka" } }]
                })
            };
        }
        if (url.includes("api.open-meteo.com/v1/forecast")) {
            assert.match(url, /latitude=16\.17/);
            assert.match(url, /longitude=74\.82/);
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    timezone: "Asia/Kolkata",
                    current: {
                        time: "2026-12-12T00:15",
                        temperature_2m: 23.4,
                        relative_humidity_2m: 58,
                        apparent_temperature: 23.1,
                        weather_code: 2,
                        wind_speed_10m: 8.5
                    },
                    daily: {
                        time: ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"],
                        weather_code: [2, 1, 61, 0],
                        temperature_2m_min: [18.1, 18.4, 19.0, 17.8],
                        temperature_2m_max: [32.2, 33.0, 30.5, 31.8],
                        precipitation_probability_max: [5, 10, 65, 0]
                    }
                })
            };
        }
        return { ok: false, status: 404, json: async () => ({}) };
    };

    const gpsState = await loadFarmerWeatherByBrowserLocation({
        locateFn: async () => ({ coords: { lat: 16.17, lng: 74.82 }, code: "ok", reason: "" }),
        fetchImpl: openMeteoMockFetch
    });
    assert.equal(gpsState.error, "");
    assert.equal(gpsState.locationLabel, "Gokak, Karnataka");
    assert.equal(gpsState.weather.temperatureC, 23.4);
    assert.equal(gpsState.weather.feelsLikeC, 23.1);
    assert.equal(gpsState.weather.humidityPercent, 58);
    assert.equal(gpsState.weather.windSpeedKmh, 8.5);
    assert.equal(gpsState.weather.todayMinC, 18.1);
    assert.equal(gpsState.weather.todayMaxC, 32.2);
    assert.equal(gpsState.weather.condition.label, "Partly Cloudy");
    assert.equal(gpsState.weather.forecastDays.length, 3);
    assert.equal(gpsState.weather.forecastDays[1].condition.label, "Slight Rain");

    // 3) Denied geolocation leaves weather empty/manual-ready with clear reason (never falls back to hardcoded location)
    resetFarmerWeatherState();
    const deniedState = await loadFarmerWeatherByBrowserLocation({
        locateFn: async () => ({
            coords: null,
            code: "permission-denied",
            reason: "Location permission was denied. Allow location access in browser site settings, or enter any Indian city, area, or PIN code manually below."
        }),
        fetchImpl: openMeteoMockFetch
    });
    assert.equal(deniedState.weather, null);
    assert.match(deniedState.error, /permission was denied/i);

    // 4) Manual PIN / city fallback uses geocoder & refreshes live weather
    const manualState = await loadFarmerWeatherByLocationQuery("591307", {
        geocodeFn: async (q) => {
            assert.equal(q, "591307");
            return { lat: 16.17, lng: 74.82, label: "591307 — Gokak, Belagavi, Karnataka" };
        },
        fetchImpl: openMeteoMockFetch
    });
    assert.equal(manualState.error, "");
    assert.equal(manualState.locationLabel, "591307 — Gokak, Belagavi, Karnataka");
    assert.equal(manualState.weather.temperatureC, 23.4);

    // 5) Refresh updates timestamps & preserves active coordinates cleanly; HTTP error surfaces clearly
    const refreshedState = await refreshFarmerWeather({ fetchImpl: openMeteoMockFetch });
    assert.equal(refreshedState.error, "");
    assert.ok(refreshedState.weather.fetchedAtIso);

    const outageState = await refreshFarmerWeather({
        fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) })
    });
    assert.match(outageState.error, /503/);

    // Reverse geocoder fallback never crashes if Photon fails
    const fallbackPlace = await reverseGeocodeCoordinates(15.36, 75.12, {
        fetchImpl: async () => {
            throw new Error("Network unreachable");
        }
    });
    assert.match(fallbackPlace, /15\.3600, 75\.1200/);

    // Verify Farmer Dashboard weather markup & reuse of resolveBrowserCoordinates + geocodeLocationQuery
    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    for (const marker of [
        'from "./medicalDashboard.js"',
        "resolveBrowserCoordinates",
        'from "./medicalService.js"',
        "geocodeLocationQuery",
        'id="farmerWeatherUpdatesSection"',
        'id="farmerWeatherUseGpsBtn"',
        'id="farmerWeatherRefreshBtn"',
        'id="farmerWeatherLocationInput"',
        "Feels Like",
        "Humidity",
        "Wind Speed",
        "Min / Max Today",
        "Upcoming Days Forecast",
        "const isWeatherUpdatesView =",
        "const isSeedsInfoView =",
        "const hideDashboardAlertChrome =",
        "const identityHtml = hideDashboardAlertChrome",
        "const filtersToolbarHtml = hideDashboardAlertChrome"
    ]) {
        assert.ok(userDashSrc.includes(marker), `Missing Farmer weather feature: ${marker}`);
    }
    resetFarmerWeatherState();
});

test("29. Farmer Seed Information catalogue, honest prices, Google Places nearby seed shops, filters & hidden alert UI", async () => {
    resetFarmerSeedState();

    // 1) Catalogue includes all 11 required crop groups and complete agronomic fields
    const cropTypes = new Set(SEED_CATALOGUE.map((s) => s.cropType));
    for (const requiredCrop of [
        "Paddy",
        "Maize",
        "Wheat",
        "Ragi",
        "Jowar",
        "Groundnut",
        "Cotton",
        "Sunflower",
        "Pulses",
        "Vegetables",
        "Fruits"
    ]) {
        assert.ok(cropTypes.has(requiredCrop), `Missing required crop type: ${requiredCrop}`);
    }
    for (const seed of SEED_CATALOGUE) {
        assert.ok(seed.seedName && seed.variety && seed.season && seed.soilAndClimate && seed.growingDuration && seed.characteristics && seed.growingConditions);
    }

    // 2) Estimated Price fallback (when no verified supplier feed is configured): uses published institutional lists ONLY (no random/grain prices), and shows exact Unavailable message for uncovered varieties
    const defaultPrices = await seedDirectory.fetchVerifiedSeedPrices({ env: {} });
    assert.equal(defaultPrices.liveRetailPriceConnected, false);
    const estPaddy = defaultPrices.items.find((i) => i.id === "paddy-bpt5204");
    const estBtCotton = defaultPrices.items.find((i) => i.id === "cotton-bg2");
    const estJowar = defaultPrices.items.find((i) => i.id === "jowar-csh14");
    const estGroundnut = defaultPrices.items.find((i) => i.id === "groundnut-tmv2");
    const estSunflower = defaultPrices.items.find((i) => i.id === "sunflower-kbsh44");
    const estWatermelon = defaultPrices.items.find((i) => i.id === "fruit-watermelon-arkamanik");
    const unavailSuraj = defaultPrices.items.find((i) => i.id === "cotton-suraj");
    assert.equal(estPaddy.priceType, "Estimated");
    assert.equal(estPaddy.priceTypeBadge, "ESTIMATED PRICE");
    assert.equal(estPaddy.pricePerKg, null);
    assert.match(estPaddy.displayPrice, /₹40 – ₹65 \/ kg/);
    assert.match(estPaddy.priceSourceLabel, /National Seeds Corporation/i);
    assert.equal(estBtCotton.priceType, "Estimated");
    assert.match(estBtCotton.displayPrice, /₹901/);
    assert.match(estBtCotton.priceSourceLabel, /S\.O\. 2071\(E\)/);
    assert.equal(estJowar.priceType, "Estimated");
    assert.match(estJowar.displayPrice, /₹52\.00 \/ kg/);
    assert.equal(estGroundnut.priceType, "Estimated");
    assert.equal(estSunflower.priceType, "Estimated");
    assert.equal(estWatermelon.priceType, "Estimated");
    assert.equal(unavailSuraj.priceType, "Unavailable");
    assert.equal(unavailSuraj.displayPrice, "Price information currently unavailable.");
    assert.equal(defaultPrices.items.some((i) => /Agmarknet/i.test(i.priceSourceLabel || "")), false);

    // 3) Actual Price retrieval first (verified supplier feed overrides published Estimated price cleanly)
    const osMod3 = await import("node:os");
    const tmpSeedDir = fs.mkdtempSync(path.join(osMod3.default.tmpdir(), "smartnotify-seed-feed-"));
    try {
        const feedPath = path.join(tmpSeedDir, "seed_prices.json");
        fs.writeFileSync(
            feedPath,
            JSON.stringify([
                {
                    seedId: "paddy-bpt5204",
                    pricePerKg: 75,
                    pricePerBag: 1875,
                    bagWeightKg: 25,
                    supplier: "Karnataka State Seeds Corp",
                    marketOrShopName: "Raitha Samparka Kendra, Gokak",
                    availabilityStatus: "Available"
                },
                {
                    seedId: "maize-ganga11",
                    pricePerKg: 260,
                    supplier: "NSC Dealer",
                    marketOrShopName: "Belagavi Agri Market",
                    availabilityStatus: "Out of Stock"
                }
            ]),
            "utf8"
        );
        const verifiedPrices = await seedDirectory.fetchVerifiedSeedPrices({
            env: { SEED_PRICE_FEED_PATH: feedPath }
        });
        const paddy = verifiedPrices.items.find((i) => i.id === "paddy-bpt5204");
        const wheat = verifiedPrices.items.find((i) => i.id === "wheat-hd2967");
        const suraj = verifiedPrices.items.find((i) => i.id === "cotton-suraj");
        assert.equal(paddy.priceType, "Actual");
        assert.equal(paddy.priceTypeBadge, "ACTUAL PRICE");
        assert.equal(paddy.pricePerKg, 75);
        assert.match(paddy.pricePerBagDisplay, /1875\.00 \(25 kg bag\)/);
        assert.equal(paddy.availabilityStatus, "Available");
        assert.equal(wheat.priceType, "Estimated");
        assert.equal(wheat.priceTypeBadge, "ESTIMATED PRICE");
        assert.equal(suraj.priceType, "Unavailable");
        assert.equal(suraj.displayPrice, "Price information currently unavailable.");

        // Filter & sort logic supports Actual-only, Estimated-only, numeric ranges, and price sorting cleanly
        const actualOnly = filterAndSortSeedCatalogue(verifiedPrices.items, { priceRange: "actual-only" });
        assert.deepEqual(actualOnly.map((i) => i.id), ["paddy-bpt5204", "maize-ganga11"]);
        const under100 = filterAndSortSeedCatalogue(verifiedPrices.items, { priceRange: "under-100" });
        assert.ok(under100.some((i) => i.id === "paddy-bpt5204"));
        assert.equal(under100.some((i) => i.id === "cotton-suraj"), false);
        const sortedAsc = filterAndSortSeedCatalogue(verifiedPrices.items, { sortBy: "price-asc" });
        assert.ok(["veg-potato-kufrijyoti", "veg-potato-kufribahar", "paddy-mtu1010", "wheat-hd2967"].includes(sortedAsc[0].id));
        const mtuIdx = sortedAsc.findIndex((i) => i.id === "paddy-mtu1010");
        const onionIdx = sortedAsc.findIndex((i) => i.id === "veg-onion-arkakalyan");
        assert.ok(mtuIdx >= 0 && onionIdx > mtuIdx);
        const actualSorted = filterAndSortSeedCatalogue(verifiedPrices.items, { priceRange: "actual-only", sortBy: "price-asc" });
        assert.deepEqual(actualSorted.map((i) => i.id), ["paddy-bpt5204", "maize-ganga11"]);
    } finally {
        fs.rmSync(tmpSeedDir, { recursive: true, force: true });
    }

    // 4) Nearby seed shops exclude unrelated places and extract address, distance, phone, hours & mapsUri cleanly
    const shopsRes = await seedDirectory.searchSeedShopsDirectory(
        { lat: 16.17, lng: 74.82, areaQuery: "Gokak" },
        {
            env: { GOOGLE_PLACES_API_KEY: "test-server-key" },
            fetchImpl: async () => ({
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        places: [
                            {
                                id: "seed-shop-1",
                                primaryType: "store",
                                types: ["store", "supplier"],
                                displayName: { text: "Namma Gromor Agro Kendra" },
                                formattedAddress: "Yaragatti Road, Gokak 591307",
                                location: { latitude: 16.171, longitude: 74.837 },
                                nationalPhoneNumber: "070220 36785",
                                regularOpeningHours: { openNow: true, weekdayDescriptions: ["Mon: 8 AM - 8 PM"] },
                                googleMapsUri: "https://maps.google.com/?cid=12345"
                            },
                            {
                                id: "noise-restaurant",
                                primaryType: "restaurant",
                                types: ["restaurant", "food"],
                                displayName: { text: "Highway Hotel" },
                                formattedAddress: "Gokak",
                                location: { latitude: 16.171, longitude: 74.821 }
                            }
                        ]
                    })
            })
        }
    );
    assert.equal(shopsRes.error, "");
    assert.equal(shopsRes.shops.length, 1);
    assert.equal(shopsRes.shops[0].shopName, "Namma Gromor Agro Kendra");
    assert.equal(shopsRes.shops[0].phone, "070220 36785");
    assert.ok(typeof shopsRes.shops[0].distanceKm === "number" && shopsRes.shops[0].distanceKm >= 0);
    assert.match(shopsRes.shops[0].openingHours, /8 AM - 8 PM/);
    assert.equal(shopsRes.shops[0].priceInfo, PRICE_UNAVAILABLE_MESSAGE);

    // 5) Backend handler requires authentication cleanly
    const { handlers } = serverHandlers.createHandlers({ admin: {}, db: {}, messaging: {}, logger: console });
    await assert.rejects(() => handlers.searchSeedMarket(null, { areaQuery: "Gokak" }), /Sign in to search/i);

    // 6) Frontend Seed loaders handle GPS + manual PIN fallback & refresh cleanly
    const gpsSeedState = await loadFarmerSeedsByBrowserLocation({
        locateFn: async () => ({ coords: { lat: 16.17, lng: 74.82 }, code: "ok", reason: "" }),
        backendSearch: async (payload) => {
            assert.equal(payload.lat, 16.17);
            assert.equal(payload.lng, 74.82);
            return { data: { shops: shopsRes.shops, fetchedAtIso: "2026-12-12T00:00:00Z", priceSourceSummary: "Test Source" } };
        }
    });
    assert.equal(gpsSeedState.shops.length, 1);

    const manualSeedState = await loadFarmerSeedsByLocationQuery("591307", {
        backendSearch: async (payload) => ({
            data: {
                shops: shopsRes.shops,
                resolvedLocation: { lat: 16.17, lng: 74.82, label: "591307, Karnataka" },
                fetchedAtIso: "2026-12-12T00:05:00Z"
            }
        })
    });
    assert.equal(manualSeedState.locationLabel, "591307, Karnataka");

    const refreshedSeedState = await refreshFarmerSeedMarket({
        backendSearch: async (payload) => ({
            data: { shops: shopsRes.shops, fetchedAtIso: "2026-12-12T00:10:00Z" }
        })
    });
    assert.equal(refreshedSeedState.fetchedAtIso, "2026-12-12T00:10:00Z");

    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    for (const uiId of [
        'id="farmerSeedsInformationSection"',
        'id="farmerNearbySeedShopsCard"',
        'id="seedSearchInput"',
        'id="seedCropTypeFilter"',
        'id="seedVarietyFilter"',
        'id="seedPriceRangeFilter"',
        'id="seedShopFilter"',
        'id="seedSortBySelect"',
        'id="seedRefreshAllBtn"',
        'id="seedUseGpsBtn"',
        'id="farmerSeedLocationInput"',
        "Seed Price Details",
        "Price Type:",
        "Unit:",
        "Packet Size:",
        "Supplier / Reference Source:",
        "Last Updated / Publication Date:",
        "Coordinates:",
        "View on Map ↗",
        "Get Directions ↗"
    ]) {
        assert.ok(userDashSrc.includes(uiId), `Missing Seed Information UI marker: ${uiId}`);
    }
    assert.equal(PRICE_UNAVAILABLE_MESSAGE, "Price information currently unavailable.");
    resetFarmerSeedState();
});

test("30. Farmer Equipment Availability replaces Seed Availability Notification, Fertilizer Information & Seed UI", async () => {
    resetFarmerEquipmentState();
    resetFarmerFertilizerState();

    // 1) Topic bar replaces "Seed Availability Notifications" with "Equipment Availability" cleanly
    const topics = getFarmerDashboardTopics(CATEGORY_META.Farmer.topics);
    assert.equal(topics.includes("Seed Availability Notifications"), false);
    assert.ok(topics.includes("Equipment Availability"));
    assert.ok(topics.includes("Fertilizer Information"));
    assert.ok(topics.includes("Seeds Information"));
    assert.equal(isSeedAvailabilityNotification({ topic: "Seed Availability Notifications" }), true);

    // 2) Equipment catalogue covers all required machinery categories & buying/renting filters
    const equipCats = new Set(FARM_EQUIPMENT_CATALOGUE.map((e) => e.category));
    for (const cat of [
        "Tractors",
        "Harvesters",
        "Ploughs",
        "Cultivators",
        "Seed drills",
        "Sprayers",
        "Water pumps",
        "Rotavators",
        "Threshers",
        "Irrigation equipment",
        "Other agricultural machinery"
    ]) {
        assert.ok(equipCats.has(cat), `Missing equipment category: ${cat}`);
    }
    const rentOnly = filterEquipmentCatalogue(FARM_EQUIPMENT_CATALOGUE, { modeFilter: "rent" });
    assert.equal(rentOnly.some((e) => e.id === "equip-irrigation-sprinkler" || e.id === "equip-drip-irrigation"), false);
    const tractorSearch = filterEquipmentCatalogue(FARM_EQUIPMENT_CATALOGUE, { search: "rotavator", modeFilter: "all" });
    assert.ok(tractorSearch.some((e) => e.id === "equip-rotavator"));
    const sprayerSearch = filterEquipmentCatalogue(FARM_EQUIPMENT_CATALOGUE, { search: "sprayer", modeFilter: "all" });
    assert.deepEqual(sprayerSearch.map((e) => e.id), ["equip-sprayer"]);

    // 3) Backend searchEquipmentShopsDirectory filters unrelated businesses and returns real coordinates, phone, map/directions links & honest unavailable pricing
    const equipShopRes = await equipmentDirectory.searchEquipmentShopsDirectory(
        { lat: 16.17, lng: 74.82, areaQuery: "Gokak", equipmentQuery: "Tractor" },
        {
            env: { GOOGLE_PLACES_API_KEY: "test-key" },
            fetchImpl: async () => ({
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        places: [
                            {
                                id: "eq-dealer-1",
                                primaryType: "store",
                                types: ["store"],
                                displayName: { text: "Gokak Tractors & Agro Machinery" },
                                formattedAddress: "Station Road, Gokak, Karnataka 591307",
                                location: { latitude: 16.172, longitude: 74.835 },
                                nationalPhoneNumber: "098765 43210",
                                regularOpeningHours: { weekdayDescriptions: ["Mon: 9 AM - 7 PM"] },
                                googleMapsUri: "https://maps.google.com/?cid=55555"
                            },
                            {
                                id: "eq-pharmacy-noise",
                                primaryType: "pharmacy",
                                types: ["pharmacy"],
                                displayName: { text: "City Medicals" },
                                formattedAddress: "Gokak",
                                location: { latitude: 16.171, longitude: 74.821 }
                            }
                        ]
                    })
            })
        }
    );
    assert.equal(equipShopRes.error, "");
    assert.equal(equipShopRes.shops.length, 1);
    assert.equal(equipShopRes.shops[0].shopName, "Gokak Tractors & Agro Machinery");
    assert.equal(equipShopRes.shops[0].phone, "098765 43210");
    assert.match(equipShopRes.shops[0].viewOnMapUrl, /maps\.google\.com/);
    assert.match(equipShopRes.shops[0].directionsUrl, /google\.com\/maps\/dir/);

    // Backend handler auth check
    const { handlers } = serverHandlers.createHandlers({ admin: {}, db: {}, messaging: {}, logger: console });
    await assert.rejects(() => handlers.searchEquipmentMarket(null, { areaQuery: "Gokak" }), /Sign in to search/i);

    // Frontend GPS + manual query loaders
    const gpsEq = await loadFarmerEquipmentByBrowserLocation({
        locateFn: async () => ({ coords: { lat: 16.17, lng: 74.82 }, code: "ok", reason: "" }),
        backendSearch: async () => ({ data: { shops: equipShopRes.shops, fetchedAtIso: "2026-12-12T01:00:00Z" } })
    });
    assert.equal(gpsEq.shops.length, 1);

    const areaEq = await loadFarmerEquipmentByLocationQuery("591307", {
        backendSearch: async () => ({
            data: { shops: equipShopRes.shops, resolvedLocation: { lat: 16.17, lng: 74.82, label: "Gokak 591307" } }
        })
    });
    assert.equal(areaEq.locationLabel, "Gokak 591307");

    // 4) Fertilizer catalogue includes all required fertilizers & supports search/filter
    const fertNames = FERTILIZER_CATALOGUE.map((f) => f.fertilizerName.toLowerCase()).join(" | ");
    for (const term of ["urea", "dap", "npk", "potash", "organic", "compost", "biofertilizers"]) {
        assert.ok(fertNames.includes(term), `Missing fertilizer category: ${term}`);
    }
    const bioMatches = filterFertilizerCatalogue(FERTILIZER_CATALOGUE, { search: "rhizobium", type: "All" });
    assert.equal(bioMatches.length, 1);
    assert.equal(bioMatches[0].id, "fert-biofertilizer");

    const urea = FERTILIZER_CATALOGUE.find((f) => f.id === "fert-urea");
    assert.match(urea.priceInfo, /266\.50/);

    // 5) UI markers check
    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    for (const marker of [
        'id="farmerEquipmentSection"',
        'id="farmerNearbyEquipmentShopsCard"',
        'id="equipmentSearchInput"',
        'id="equipmentModeFilter"',
        'id="farmerFertilizerInfoSection"',
        'id="fertilizerSearchInput"',
        'id="fertilizerTypeFilter"',
        "Growing Conditions:"
    ]) {
        assert.ok(userDashSrc.includes(marker), `Missing Farmer feature marker: ${marker}`);
    }

    resetFarmerEquipmentState();
    resetFarmerFertilizerState();
});

test("31. Equipment estimated/actual pricing, Belagavi shop location details & unlimited expanded Seed Catalogue search", async () => {
    resetFarmerEquipmentState();
    resetFarmerSeedState();

    // 1) All 15 equipment categories & estimated SMAM/NABARD/PMKSY/CHC pricing
    const equipCats = new Set(FARM_EQUIPMENT_CATALOGUE.map((e) => e.category));
    for (const cat of [
        "Tractors",
        "Power tillers",
        "Harvesters",
        "Rotavators",
        "Cultivators",
        "Ploughs",
        "Seed drills",
        "Sprayers",
        "Water pumps",
        "Threshers",
        "Tractor trailers",
        "Irrigation equipment",
        "Drip irrigation systems",
        "Agricultural weeders",
        "Other agricultural machinery"
    ]) {
        assert.ok(equipCats.has(cat), `Missing required equipment category: ${cat}`);
    }

    const equipCatalog = await equipmentDirectory.resolveEquipmentCatalogue({ env: {} });
    assert.equal(equipCatalog.items.length, FARM_EQUIPMENT_CATALOGUE.length);
    const tractor = equipCatalog.items.find((e) => e.id === "equip-tractor-45hp");
    assert.equal(tractor.priceTypeBadge, "ESTIMATED PRICE");
    assert.match(tractor.buyingPrice, /₹5,00,000/);
    assert.match(tractor.rentalPrice, /₹350\s*[–-]\s*₹900/);
    assert.match(tractor.priceSource, /SMAM/i);
    assert.ok(tractor.specifications && tractor.condition);

    const harvester = equipCatalog.items.find((e) => e.id === "equip-combine-harvester");
    assert.equal(harvester.priceTypeBadge, "ESTIMATED PRICE");
    assert.match(harvester.buyingPrice, /Price information unavailable/i);
    assert.match(harvester.rentalPrice, /₹900\s*[–-]\s*₹1,200/);

    const actualTractor = resolveEquipmentPriceRecord(
        FARM_EQUIPMENT_CATALOGUE[0],
        { buyingPrice: 685000, rentalPrice: 550, dealerName: "Belagavi Agro Kendra", source: "Dealer Feed" },
        "2026-12-12T02:00:00Z"
    );
    assert.equal(actualTractor.priceTypeBadge, "ACTUAL PRICE");
    assert.equal(actualTractor.dealerName, "Belagavi Agro Kendra");
    assert.match(actualTractor.buyingPrice, /6,85,000/);
    assert.match(actualTractor.rentalPrice, /550/);

    // 2) Equipment shop location extraction (village/town, district, PIN, coordinates, map & directions links)
    const belagaviShopRes = await equipmentDirectory.searchEquipmentShopsDirectory(
        { areaQuery: "Belagavi", lat: 15.8497, lng: 74.4977, equipmentQuery: "Tractor" },
        {
            env: { GOOGLE_PLACES_API_KEY: "test-key" },
            fetchImpl: async () => ({
                ok: true,
                status: 200,
                headers: new Map([["content-type", "application/json"]]),
                text: async () =>
                    JSON.stringify({
                        places: [
                            {
                                id: "bgv-equip-1",
                                primaryType: "store",
                                types: ["store"],
                                displayName: { text: "KLE Agro Tractors & Implements" },
                                formattedAddress: "PB Road, Belagavi, Karnataka 590016",
                                addressComponents: [
                                    { types: ["locality"], longText: "Belagavi" },
                                    { types: ["administrative_area_level_2"], longText: "Belagavi" },
                                    { types: ["postal_code"], longText: "590016" }
                                ],
                                location: { latitude: 15.862, longitude: 74.511 },
                                nationalPhoneNumber: "0831 2456789"
                            }
                        ]
                    })
            })
        }
    );
    assert.equal(belagaviShopRes.shops.length, 1);
    assert.equal(belagaviShopRes.shops[0].villageOrTown, "Belagavi");
    assert.equal(belagaviShopRes.shops[0].district, "Belagavi");
    assert.equal(belagaviShopRes.shops[0].pinCode, "590016");
    assert.equal(belagaviShopRes.shops[0].equipmentSoldOrRented, "Contact shop to confirm availability.");
    assert.match(belagaviShopRes.shops[0].viewOnMapUrl, /google\.com\/maps/);
    assert.match(belagaviShopRes.shops[0].directionsUrl, /google\.com\/maps\/dir/);

    // 3) Full expanded Seed Catalogue without duplicates and with unlimited search past item 23
    const ids = SEED_CATALOGUE.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, "Seed catalogue must have zero duplicate IDs");
    assert.ok(SEED_CATALOGUE.length >= 44, `Expected expanded seed catalogue, got ${SEED_CATALOGUE.length}`);

    const cropHay = SEED_CATALOGUE.map((s) => `${s.seedName} ${s.cropType}`.toLowerCase()).join(" | ");
    for (const cropTerm of [
        "paddy",
        "maize",
        "wheat",
        "ragi",
        "jowar",
        "bajra",
        "green gram",
        "black gram",
        "red gram",
        "bengal gram",
        "cowpea",
        "horse gram",
        "groundnut",
        "sunflower",
        "sesame",
        "soybean",
        "mustard",
        "cotton",
        "sugarcane",
        "tobacco",
        "tomato",
        "chilli",
        "brinjal",
        "onion",
        "cabbage",
        "cauliflower",
        "okra",
        "cucumber",
        "beans",
        "carrot",
        "radish",
        "watermelon",
        "muskmelon",
        "papaya",
        "pomegranate"
    ]) {
        assert.ok(cropHay.includes(cropTerm), `Missing seed crop in catalogue: ${cropTerm}`);
    }

    const pricedSeeds = SEED_CATALOGUE.map((s) => resolveSeedPriceRecord(s));
    const paddyMatches = filterAndSortSeedCatalogue(pricedSeeds, { search: "Paddy", cropType: "All", variety: "All", priceRange: "All" });
    assert.ok(paddyMatches.length >= 4, `Expected >=4 Paddy varieties, got ${paddyMatches.length}`);
    assert.ok(paddyMatches.every((s) => s.priceType === "Estimated" && s.priceTypeBadge === "ESTIMATED PRICE"));

    const groundnutMatches = filterAndSortSeedCatalogue(pricedSeeds, { search: "Groundnut", cropType: "All", variety: "All", priceRange: "All" });
    assert.ok(groundnutMatches.length >= 3, `Expected >=3 Groundnut varieties, got ${groundnutMatches.length}`);

    const tomatoMatches = filterAndSortSeedCatalogue(pricedSeeds, { search: "Tomato", cropType: "All", variety: "All", priceRange: "All" });
    assert.ok(tomatoMatches.length >= 2, `Expected >=2 Tomato varieties, got ${tomatoMatches.length}`);

    // Tail seeds (past item 24 in SEED_CATALOGUE) remain searchable
    for (const tailTerm of ["Bajra", "Soybean", "Cucumber", "Radish", "Muskmelon", "Sugarcane", "Pomegranate"]) {
        const tailHits = filterAndSortSeedCatalogue(pricedSeeds, { search: tailTerm, cropType: "All", variety: "All", priceRange: "All" });
        assert.ok(tailHits.length >= 1, `Tail seed not returned by search: ${tailTerm}`);
    }

    // Actual vs Estimated vs Unavailable check
    const actualPaddy = resolveSeedPriceRecord(SEED_CATALOGUE[0], { pricePerKg: 58, seller: "Belagavi Seed Kendra" }, "2026-12-12T02:00:00Z");
    assert.equal(actualPaddy.priceTypeBadge, "ACTUAL PRICE");
    const unpricedCane = pricedSeeds.find((s) => s.id === "comm-sugarcane-co86032");
    assert.equal(unpricedCane.displayPrice, PRICE_UNAVAILABLE_MESSAGE);

    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    assert.ok(userDashSrc.includes('id="seedShowMoreBtn"'));
    assert.ok(userDashSrc.includes("Village / Town:"));
    assert.ok(userDashSrc.includes("PIN Code:"));

    resetFarmerEquipmentState();
    resetFarmerSeedState();
});

test("32. Seed, Fertilizer, and Equipment hide default cards before search, show loading while searching, display matches or empty prompt, and clear cleanly", async () => {
    resetFarmerSeedState();
    resetFarmerFertilizerState();
    resetFarmerEquipmentState();

    // 1) Before searching: ONLY search form & button render; no cards or default lists; no auto-GPS mount calls
    const seedInitialHtml = renderFarmerSeedsInformationSection([], () => "");
    assert.ok(seedInitialHtml.includes('id="seedSearchForm"'));
    assert.ok(seedInitialHtml.includes('id="seedSearchInput"'));
    assert.ok(seedInitialHtml.includes('id="seedSearchBtn"'));
    assert.equal(seedInitialHtml.includes('id="farmerSeedCatalogueGrid"'), false);
    assert.equal(seedInitialHtml.includes('id="farmerNearbySeedShopsCard"'), false);
    assert.equal(seedInitialHtml.includes("BPT 5204"), false);

    const fertInitialHtml = renderFarmerFertilizerInfoSection([], () => "");
    assert.ok(fertInitialHtml.includes('id="fertilizerSearchForm"'));
    assert.ok(fertInitialHtml.includes('id="fertilizerSearchInput"'));
    assert.ok(fertInitialHtml.includes('id="fertilizerSearchBtn"'));
    assert.equal(fertInitialHtml.includes('id="farmerFertilizerCatalogueGrid"'), false);
    assert.equal(fertInitialHtml.includes("Neem Coated Urea"), false);

    const equipInitialHtml = renderFarmerEquipmentSection();
    assert.ok(equipInitialHtml.includes('id="equipmentSearchForm"'));
    assert.ok(equipInitialHtml.includes('id="equipmentSearchInput"'));
    assert.ok(equipInitialHtml.includes('id="equipmentSearchBtn"'));
    assert.equal(equipInitialHtml.includes('id="farmerEquipmentCatalogueGrid"'), false);
    assert.equal(equipInitialHtml.includes('id="farmerNearbyEquipmentShopsCard"'), false);
    assert.equal(equipInitialHtml.includes("Agricultural Tractor"), false);

    const userDashSrc = fs.readFileSync(path.join(process.cwd(), "src", "js", "userDashboard.js"), "utf8");
    assert.equal(userDashSrc.includes("if (!farmerEquipmentState.autoAttempted"), false);
    assert.equal(userDashSrc.includes("if (!farmerSeedState.autoAttempted"), false);

    // 2) While searching (loading state hides old cards and displays loading indicator) & after searching (results display)
    const seedSnapshots = [];
    await executeFarmerSeedSearch("Paddy", {
        backendSearch: async () => {
            await Promise.resolve();
            return { data: { shops: [{ id: "s1", shopName: "Belagavi Seed Depot", address: "Club Rd", distanceKm: 1.2, openingHours: "9-6", availableSeedVarieties: "Contact shop", priceInfo: PRICE_UNAVAILABLE_MESSAGE, viewOnMapUrl: "https://maps.google.com", directionsUrl: "https://maps.google.com" }] } };
        },
        onUpdate: () => seedSnapshots.push(renderFarmerSeedsInformationSection([], () => ""))
    });
    assert.ok(seedSnapshots.length >= 2);
    assert.ok(seedSnapshots[0].includes('id="seedSearchLoadingIndicator"'));
    assert.equal(seedSnapshots[0].includes('id="farmerSeedCatalogueGrid"'), false);
    const seedResultHtml = seedSnapshots[seedSnapshots.length - 1];
    assert.ok(seedResultHtml.includes('id="farmerSeedCatalogueGrid"'));
    assert.ok(seedResultHtml.includes("BPT 5204"));
    assert.ok(seedResultHtml.includes("ESTIMATED PRICE"));
    assert.ok(seedResultHtml.includes("Belagavi Seed Depot"));

    // Subsequent seed search must hide previous Paddy results while loading
    const nextSeedSnapshots = [];
    await executeFarmerSeedSearch("Tomato", {
        backendSearch: async () => ({ data: { shops: [] } }),
        onUpdate: () => nextSeedSnapshots.push(renderFarmerSeedsInformationSection([], () => ""))
    });
    assert.ok(nextSeedSnapshots[0].includes('id="seedSearchLoadingIndicator"'));
    assert.equal(nextSeedSnapshots[0].includes("BPT 5204"), false);
    assert.ok(nextSeedSnapshots[nextSeedSnapshots.length - 1].includes("Arka Rakshak"));

    // Fertilizer loading + match check
    const fertSnapshots = [];
    await executeFarmerFertilizerSearch("Urea", {
        onUpdate: () => fertSnapshots.push(renderFarmerFertilizerInfoSection([], () => ""))
    });
    assert.ok(fertSnapshots[0].includes('id="fertilizerSearchLoadingIndicator"'));
    assert.equal(fertSnapshots[0].includes('id="farmerFertilizerCatalogueGrid"'), false);
    const fertResultHtml = fertSnapshots[fertSnapshots.length - 1];
    assert.ok(fertResultHtml.includes('id="farmerFertilizerCatalogueGrid"'));
    assert.ok(fertResultHtml.includes("Neem Coated Urea"));
    assert.ok(fertResultHtml.includes("266.50"));

    // Equipment loading + match + shops check
    const equipSnapshots = [];
    await executeFarmerEquipmentSearch("Tractor", {
        backendSearch: async () => ({
            data: {
                shops: [
                    {
                        id: "e1",
                        shopName: "Belagavi Tractors & Spares",
                        address: "PB Road, Belagavi 590016",
                        villageOrTown: "Belagavi",
                        district: "Belagavi",
                        pinCode: "590016",
                        lat: 15.86,
                        lng: 74.51,
                        distanceKm: 2.1,
                        phone: "0831 2400001",
                        equipmentSoldOrRented: "Contact shop to confirm availability.",
                        availabilityStatus: "Not Confirmed",
                        openingHours: "9 AM - 7 PM",
                        viewOnMapUrl: "https://maps.google.com",
                        directionsUrl: "https://maps.google.com/dir"
                    }
                ]
            }
        }),
        onUpdate: () => equipSnapshots.push(renderFarmerEquipmentSection())
    });
    assert.ok(equipSnapshots[0].includes('id="equipmentSearchLoadingIndicator"'));
    assert.equal(equipSnapshots[0].includes('id="farmerEquipmentCatalogueGrid"'), false);
    const equipResultHtml = equipSnapshots[equipSnapshots.length - 1];
    assert.ok(equipResultHtml.includes('id="farmerEquipmentCatalogueGrid"'));
    assert.ok(equipResultHtml.includes("Agricultural Tractor"));
    assert.ok(equipResultHtml.includes("ESTIMATED PRICE"));
    assert.ok(equipResultHtml.includes("Belagavi Tractors &amp; Spares"));

    // 3) No matching results displays exact message across all three sections
    await executeFarmerSeedSearch("NoSuchSeedXYZ123", { backendSearch: async () => ({ data: { shops: [] } }) });
    assert.ok(renderFarmerSeedsInformationSection([], () => "").includes("No results found. Try another search."));

    await executeFarmerFertilizerSearch("NoSuchFertXYZ123");
    assert.ok(renderFarmerFertilizerInfoSection([], () => "").includes("No results found. Try another search."));

    await executeFarmerEquipmentSearch("NoSuchEquipXYZ123", { backendSearch: async () => ({ data: { shops: [] } }) });
    assert.ok(renderFarmerEquipmentSection().includes("No results found. Try another search."));

    // 4) Clearing search input hides previous results across all three sections
    await executeFarmerSeedSearch("");
    assert.equal(renderFarmerSeedsInformationSection([], () => "").includes('id="farmerSeedCatalogueGrid"'), false);
    assert.equal(renderFarmerSeedsInformationSection([], () => "").includes("No results found"), false);

    await executeFarmerFertilizerSearch("");
    assert.equal(renderFarmerFertilizerInfoSection([], () => "").includes('id="farmerFertilizerCatalogueGrid"'), false);

    await executeFarmerEquipmentSearch("");
    assert.equal(renderFarmerEquipmentSection().includes('id="farmerEquipmentCatalogueGrid"'), false);

    resetFarmerSeedState();
    resetFarmerFertilizerState();
    resetFarmerEquipmentState();
});

test("33. Complete Indian Seed & Fertilizer catalogues cover all requested crops/inputs with zero duplicates, unlimited display, and pass all Section 4 searches", async () => {
    resetFarmerSeedState();
    resetFarmerFertilizerState();

    // 1) Seed catalogue uniqueness and full crop coverage across Cereals, Pulses, Oilseeds, Commercial, Vegetables & Fruits
    const seedIds = SEED_CATALOGUE.map((s) => s.id);
    assert.equal(new Set(seedIds).size, seedIds.length, "Seed catalogue must have zero duplicates");
    const seedHay = SEED_CATALOGUE.map((s) => `${s.seedName} ${s.cropType}`.toLowerCase()).join(" | ");
    for (const crop of [
        "paddy", "maize", "wheat", "ragi", "jowar", "bajra", "barley",
        "green gram", "black gram", "red gram", "bengal gram", "cowpea", "horse gram", "field pea",
        "groundnut", "sunflower", "soybean", "sesame", "mustard", "castor",
        "cotton", "sugarcane", "tobacco", "jute",
        "tomato", "chilli", "brinjal", "onion", "cabbage", "cauliflower", "okra", "cucumber",
        "beans", "carrot", "radish", "potato", "bitter gourd", "bottle gourd", "pumpkin",
        "watermelon", "muskmelon", "papaya", "mango", "banana", "guava"
    ]) {
        assert.ok(seedHay.includes(crop), `Missing requested seed crop: ${crop}`);
    }

    // Check unlimited seed display (> 24 varieties rendered simultaneously without 10/20/23/24 cap)
    await executeFarmerSeedSearch("Seeds", { backendSearch: async () => ({ data: { shops: [] } }) });
    const broadSeedHtml = renderFarmerSeedsInformationSection([], () => "");
    const renderedArticles = (broadSeedHtml.match(/<article class="notif-card/g) || []).length;
    assert.ok(renderedArticles > 40, `Expected >40 rendered seed cards with no limit, got ${renderedArticles}`);

    // 2) Fertilizer catalogue uniqueness and coverage of all 15 requested fertilizers
    const fertIds = FERTILIZER_CATALOGUE.map((f) => f.id);
    assert.equal(new Set(fertIds).size, fertIds.length, "Fertilizer catalogue must have zero duplicates");
    const fertHay = FERTILIZER_CATALOGUE.map((f) => `${f.fertilizerName} ${f.type}`.toLowerCase()).join(" | ");
    for (const fertTerm of [
        "urea", "dap", "npk", "mop", "potash", "ssp",
        "ammonium sulphate", "calcium ammonium nitrate", "zinc sulphate", "boron",
        "organic manure", "vermicompost", "compost", "biofertilizers", "neem cake", "micronutrient mixtures"
    ]) {
        assert.ok(fertHay.includes(fertTerm), `Missing requested fertilizer: ${fertTerm}`);
    }

    // 3) Section 4 required searches (Seed + Fertilizer)
    for (const [query, expectedVarietyOrText] of [
        ["Paddy", "BPT 5204"],
        ["Ragi", "GPU 28"],
        ["Groundnut", "TMV 2"],
        ["Tomato", "Arka Rakshak"],
        ["Cotton", "Bollgard-II"],
        ["Watermelon", "Arka Manik"]
    ]) {
        await executeFarmerSeedSearch(query, { backendSearch: async () => ({ data: { shops: [] } }) });
        const html = renderFarmerSeedsInformationSection([], () => "");
        assert.ok(html.includes('id="farmerSeedCatalogueGrid"'), `Seed search "${query}" should render catalogue grid`);
        assert.ok(html.includes(expectedVarietyOrText), `Seed search "${query}" missing ${expectedVarietyOrText}`);
    }

    for (const [query, expectedFertText] of [
        ["Urea", "Neem Coated Urea (46% N)"],
        ["DAP", "DAP (Di-Ammonium Phosphate 18-46-0)"],
        ["Vermicompost", "Vermicompost (FCO Grade Earthworm-Digested Manure)"]
    ]) {
        await executeFarmerFertilizerSearch(query);
        const html = renderFarmerFertilizerInfoSection([], () => "");
        assert.ok(html.includes('id="farmerFertilizerCatalogueGrid"'), `Fertilizer search "${query}" should render grid`);
        assert.ok(html.includes(expectedFertText), `Fertilizer search "${query}" missing ${expectedFertText}`);
    }

    resetFarmerSeedState();
    resetFarmerFertilizerState();
});

test("34. Seed & Fertilizer cards display all required agricultural fields, Clear button, and strictly exclude unrelated cross-matches", async () => {
    resetFarmerSeedState();
    resetFarmerFertilizerState();

    // 1) All 12 Seed fields & all 11 Fertilizer fields render cleanly, including Clear button & "Price unavailable"
    await executeFarmerSeedSearch("Cotton", { backendSearch: async () => ({ data: { shops: [] } }) });
    const cottonHtml = renderFarmerSeedsInformationSection([], () => "");
    assert.ok(cottonHtml.includes('id="seedClearSearchBtn"'));
    for (const label of [
        "Seed Name:",
        "Variety Name:",
        "Crop Category:",
        "Description &amp; Characteristics:",
        "Suitable Soil:",
        "Suitable Climate:",
        "Sowing Season:",
        "Water Requirements:",
        "Crop Duration:",
        "Recommended Seed Quantity per Acre:",
        "Information Source:"
    ]) {
        assert.ok(cottonHtml.includes(label), `Missing Seed field label: ${label}`);
    }
    assert.ok(cottonHtml.includes("Commercial Crops"));
    assert.ok(cottonHtml.includes("Price unavailable")); // Suraj unpriced cotton displays "Price unavailable"

    await executeFarmerFertilizerSearch("Urea");
    const ureaHtml = renderFarmerFertilizerInfoSection([], () => "");
    assert.ok(ureaHtml.includes('id="fertilizerClearSearchBtn"'));
    for (const label of [
        "Fertilizer Name:",
        "Fertilizer Type:",
        "Nutrient Composition:",
        "Description &amp; Purpose:",
        "Commonly Used For:",
        "Benefits:",
        "Application Method:",
        "Recommended Application Quantity:",
        "Suitable Application Timing:",
        "Estimated / Verified Price:",
        "Information Source:"
    ]) {
        assert.ok(ureaHtml.includes(label), `Missing Fertilizer field label: ${label}`);
    }

    // 2) Strict accuracy: NO unrelated results leak into Seed or Fertilizer searches
    const dapHits = filterFertilizerCatalogue(FERTILIZER_CATALOGUE, { search: "DAP", type: "All" });
    assert.deepEqual(dapHits.map((f) => f.id), ["fert-dap"]);

    const ureaHits = filterFertilizerCatalogue(FERTILIZER_CATALOGUE, { search: "Urea", type: "All" });
    assert.deepEqual(ureaHits.map((f) => f.id), ["fert-urea"]);

    const compostHits = filterFertilizerCatalogue(FERTILIZER_CATALOGUE, { search: "Compost", type: "All" });
    assert.deepEqual(compostHits.map((f) => f.id), ["fert-compost-prom"]);

    const peaHits = filterAndSortSeedCatalogue(SEED_CATALOGUE.map((s) => resolveSeedPriceRecord(s)), { search: "Pea" });
    assert.ok(peaHits.every((s) => s.id.startsWith("pulses-fieldpea")));

    const greenGramHits = filterAndSortSeedCatalogue(SEED_CATALOGUE.map((s) => resolveSeedPriceRecord(s)), { search: "Green Gram" });
    assert.ok(greenGramHits.length >= 2 && greenGramHits.every((s) => s.id.startsWith("pulses-moong")));

    resetFarmerSeedState();
    resetFarmerFertilizerState();
});

test("35. Crop Guidance provides crop-specific Water Requirements, Fertilizer Schedule & Harvesting Information per selected or searched crop", () => {
    resetFarmerCropGuidanceState();

    // 1) Before selecting/searching: keeps prompt clean alongside alerts & Fertilizer Recommendations subsection
    const initialHtml = renderFarmerCropGuidanceSection([], [], () => "");
    assert.ok(initialHtml.includes('id="farmerCropGuidanceSection"'));
    assert.ok(initialHtml.includes('id="farmerCropSpecificGuidancePanel"'));
    assert.ok(initialHtml.includes('id="cropGuidanceSelect"'));
    assert.ok(initialHtml.includes('id="cropGuidanceSearchForm"'));
    assert.ok(initialHtml.includes('id="cropGuidanceInitialPrompt"'));
    assert.ok(initialHtml.includes('id="farmerFertilizerRecommendationsSubsection"'));
    assert.equal(initialHtml.includes('id="farmerCropSpecificGuidanceGrid"'), false);

    // 2) Selecting Paddy shows Paddy-specific Water, Fertilizer & Harvesting guidance
    selectCropGuidanceCrop("cg-paddy");
    const paddyHtml = renderFarmerCropGuidanceSection([], [], () => "");
    assert.ok(paddyHtml.includes("1. Water Requirements"));
    assert.ok(paddyHtml.includes("2. Fertilizer Schedule"));
    assert.ok(paddyHtml.includes("3. Harvesting Information"));
    assert.ok(paddyHtml.includes("Panicle Initiation (PI)"));
    assert.ok(paddyHtml.includes("Zinc Sulphate"));
    assert.ok(paddyHtml.includes("Happy Seeder / Super Seeder"));

    // 3) Searching Onion shows Onion-specific neck-fall & early N stop guidance (distinct from Paddy!)
    searchCropGuidance("Onion");
    const onionHtml = renderFarmerCropGuidanceSection([], [], () => "");
    assert.ok(onionHtml.includes("neck-fall"));
    assert.ok(onionHtml.includes("10–15 days BEFORE harvest"));
    assert.equal(onionHtml.includes("Panicle Initiation (PI)"), false);

    // 4) Searching Tomato shows fruit cracking / BER & Breaker stage guidance
    searchCropGuidance("Tomato");
    const tomatoHtml = renderFarmerCropGuidanceSection([], [], () => "");
    assert.ok(tomatoHtml.includes("Fruit Cracking &amp; Blossom-End Rot"));
    assert.ok(tomatoHtml.includes("Breaker / Turning stage"));

    // 5) Every crop in CROP_GUIDANCE_CATALOGUE has genuinely distinct crop-specific content + soil/variety disclaimers
    const uniqueWaters = new Set(CROP_GUIDANCE_CATALOGUE.map((c) => c.waterRequirements.growthStageNeeds));
    const uniqueHarvests = new Set(CROP_GUIDANCE_CATALOGUE.map((c) => c.harvestingInfo.readinessSigns));
    assert.equal(uniqueWaters.size, CROP_GUIDANCE_CATALOGUE.length);
    assert.equal(uniqueHarvests.size, CROP_GUIDANCE_CATALOGUE.length);

    // 6) Unknown search shows empty state cleanly & Clear resets back to prompt
    searchCropGuidance("NoSuchCropXYZ999");
    assert.ok(renderFarmerCropGuidanceSection([], [], () => "").includes('id="cropGuidanceEmptyState"'));
    resetFarmerCropGuidanceState();
    assert.ok(renderFarmerCropGuidanceSection([], [], () => "").includes('id="cropGuidanceInitialPrompt"'));
});





