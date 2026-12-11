/**
 * SmartNotify Cloud Functions (Serverless Backend)
 * ------------------------------------------------
 * 1. dispatchNotificationOnSend:
 *    Triggers when a notification is created or updated with status === "Sent".
 *    Broadcasts an FCM push notification to all registered FCM tokens belonging
 *    to users in the target category and records a delivery log entry.
 *
 * 2. processScheduledNotifications:
 *    Runs every 1 minute via Cloud Scheduler.
 *    Finds notifications with status === "Scheduled" whose scheduledAt timestamp
 *    has passed, updates their status to "Sent", and triggers FCM delivery.
 */

const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const {
    assignmentDocumentId,
    academicRecordId,
    isValidDate,
    isAiSubject
} = require("./teacherDomain");

admin.initializeApp();

const db = admin.firestore();
const messaging = admin.messaging();
const serverTimestamp = () => admin.firestore.FieldValue.serverTimestamp();

function requireAdmin(request) {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }
    if (request.auth.token.admin !== true) {
        throw new HttpsError("permission-denied", "Only an authorized Admin can perform this action.");
    }
    return request.auth.uid;
}

function normalizeCatalogId(value) {
    return String(value || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 100);
}

function validateCatalogText(value, label) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > 120) {
        throw new HttpsError("invalid-argument", `${label} must be between 1 and 120 characters.`);
    }
    return value.trim();
}

function normalizeAudienceLocation(value) {
    const normalized = normalizeCatalogId(value);
    return normalized ? `place:${normalized}` : "all";
}

function deriveUserLocationKeys(category, profile) {
    const values = category === "Farmer"
        ? [profile.village, profile.district, [profile.village, profile.district].filter(Boolean).join(", ")]
        : [profile.location, ...String(profile.location || "").split(",")];
    return [...new Set(["all", ...values.map(normalizeAudienceLocation).filter((key) => key !== "all")])].slice(0, 10);
}

async function deleteCollectionDocs(collectionRef) {
    const snapshot = await collectionRef.get();
    if (snapshot.empty) return;
    for (let offset = 0; offset < snapshot.docs.length; offset += 450) {
        const batch = db.batch();
        snapshot.docs.slice(offset, offset + 450).forEach((docSnap) => batch.delete(docSnap.ref));
        await batch.commit();
    }
}

function normalizeTeacherAssignments(rawAssignments) {
    if (!Array.isArray(rawAssignments) || rawAssignments.length === 0 || rawAssignments.length > 30) {
        throw new HttpsError("invalid-argument", "Add between 1 and 30 teaching assignments.");
    }

    const merged = new Map();
    for (const raw of rawAssignments) {
        const semester = Number(raw?.semester);
        const className = typeof raw?.className === "string" ? raw.className.trim() : "";
        const subjects = Array.isArray(raw?.subjects)
            ? raw.subjects.map((subject) => (typeof subject === "string" ? subject.trim() : ""))
            : [];
        if (
            !Number.isInteger(semester) || semester < 1 || semester > 12 ||
            !className || className.length > 120 ||
            subjects.length === 0 || subjects.length > 30 ||
            subjects.some((subject) => !subject || subject.length > 120)
        ) {
            throw new HttpsError(
                "invalid-argument",
                "Each assignment needs a valid semester, class, and at least one subject."
            );
        }

        const key = `${semester}|${className.toLowerCase()}`;
        const current = merged.get(key) || { semester, className, subjects: [] };
        for (const subject of subjects) {
            if (!current.subjects.some((saved) => saved.toLowerCase() === subject.toLowerCase())) {
                if (current.subjects.length === 30) {
                    throw new HttpsError("invalid-argument", "A class can have no more than 30 assigned subjects.");
                }
                current.subjects.push(subject);
            }
        }
        merged.set(key, current);
    }
    return [...merged.values()];
}

async function getVerifiedTeacher(request) {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }
    if (request.auth.token.teacher !== true || request.auth.token.admin === true) {
        throw new HttpsError("permission-denied", "An authorized Teacher account is required.");
    }
    const teacherRef = db.collection("teachers").doc(request.auth.uid);
    const teacherSnap = await teacherRef.get();
    if (
        !teacherSnap.exists ||
        teacherSnap.data()?.role !== "teacher" ||
        typeof teacherSnap.data()?.collegeName !== "string" ||
        !teacherSnap.data().collegeName.trim()
    ) {
        throw new HttpsError("permission-denied", "The Teacher profile is not active.");
    }
    return { uid: request.auth.uid, ref: teacherRef, profile: teacherSnap.data() };
}

async function getTeacherAssignment(teacher, assignmentId, subject) {
    if (typeof assignmentId !== "string" || !/^[a-f0-9]{64}$/.test(assignmentId)) {
        throw new HttpsError("invalid-argument", "Select an assigned class and semester.");
    }
    const snap = await teacher.ref.collection("assignments").doc(assignmentId).get();
    if (!snap.exists) {
        throw new HttpsError("permission-denied", "This class is not assigned to your Teacher account.");
    }
    const assignment = snap.data();
    if (
        assignment.collegeName !== teacher.profile.collegeName ||
        snap.id !== assignmentDocumentId(
            teacher.profile.collegeName,
            assignment.className,
            assignment.semester
        ) ||
        !Array.isArray(assignment.subjects) ||
        (subject && !assignment.subjects.includes(subject))
    ) {
        throw new HttpsError("permission-denied", "This subject is not assigned to your Teacher account.");
    }
    return { ...assignment, id: snap.id };
}

async function getStudentsForAssignment(assignment) {
    const snapshot = await db.collection("users")
        .where("category", "==", "Student")
        .where("role", "==", "student")
        .where("collegeName", "==", assignment.collegeName)
        .where("class", "==", assignment.className)
        .where("semester", "==", assignment.semester)
        .limit(451)
        .get();
    if (snapshot.size > 450) {
        throw new HttpsError("resource-exhausted", "Teacher tools currently support up to 450 students per assigned class.");
    }
    return snapshot.docs.map((studentDoc) => ({
        uid: studentDoc.id,
        name: studentDoc.data().name || "Student",
        studentId: studentDoc.data().studentId || ""
    }));
}

/**
 * Sends FCM multicast push messages to all users in a given category.
 * Cleans up invalid/expired FCM tokens automatically.
 */
async function broadcastCategoryPush(notificationId, notificationData) {
    const category = notificationData.category;
    if (!category) return { sentCount: 0, failureCount: 0 };

    // Fetch all users subscribed to the notification's target category
    const usersSnap = await db
        .collection("users")
        .where("category", "==", category)
        .get();

    const tokens = [];
    const tokenOwners = new Map();

    const eligibleUsers = usersSnap.docs.filter((userDoc) => {
        const user = userDoc.data();
        if (user.role === "admin" || user.role === "teacher") return false;
        const audienceLocations = notificationData.audienceLocations;
        return category === "Student" ||
            !Array.isArray(audienceLocations) ||
            audienceLocations.includes("all") ||
            audienceLocations.some((key) => (user.locationKeys || []).includes(key));
    });

    eligibleUsers.forEach((userDoc) => {
        const user = userDoc.data();
        if (user.fcmToken && user.browserPushEnabled !== false) {
            tokens.push(user.fcmToken);
            tokenOwners.set(user.fcmToken, userDoc.id);
        }
    });

    if (tokens.length === 0) {
        await db.collection("deliveryLogs").add({
            notificationId,
            title: notificationData.title || "",
            category,
            priority: notificationData.priority || "Medium",
            targetUsers: eligibleUsers.length,
            pushTargets: 0,
            successCount: 0,
            failureCount: 0,
            dispatchedAt: admin.firestore.FieldValue.serverTimestamp(),
            note: "No active FCM device tokens; delivered via real-time Firestore listener."
        });
        return { sentCount: 0, failureCount: 0 };
    }

    // FCM sendEachForMulticast accepts up to 500 tokens per batch
    let successCount = 0;
    let failureCount = 0;
    const invalidTokens = [];

    for (let i = 0; i < tokens.length; i += 500) {
        const batchTokens = tokens.slice(i, i + 500);
        const response = await messaging.sendEachForMulticast({
            tokens: batchTokens,
            notification: {
                title: `[${category}] ${notificationData.title || "SmartNotify Alert"}`,
                body: notificationData.message || ""
            },
            data: {
                notificationId,
                category,
                priority: notificationData.priority || "Medium",
                title: notificationData.title || "",
                message: notificationData.message || ""
            }
        });

        successCount += response.successCount;
        failureCount += response.failureCount;

        response.responses.forEach((res, idx) => {
            if (!res.success) {
                const code = res.error?.code;
                if (
                    code === "messaging/invalid-registration-token" ||
                    code === "messaging/registration-token-not-registered"
                ) {
                    invalidTokens.push(batchTokens[idx]);
                }
            }
        });
    }

    // Remove stale FCM tokens from user documents
    await Promise.all(
        invalidTokens.map((token) => {
            const uid = tokenOwners.get(token);
            if (!uid) return Promise.resolve();
            return db.collection("users").doc(uid).update({
                fcmToken: admin.firestore.FieldValue.delete()
            });
        })
    );

    // Record delivery analytics
    await db.collection("deliveryLogs").add({
        notificationId,
        title: notificationData.title || "",
        category,
        priority: notificationData.priority || "Medium",
        targetUsers: eligibleUsers.length,
        pushTargets: tokens.length,
        successCount,
        failureCount,
        dispatchedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return { sentCount: successCount, failureCount };
}

/**
 * Trigger 1: Broadcast immediately when a notification transitions to "Sent".
 */
exports.dispatchNotificationOnSend = onDocumentWritten(
    "notifications/{notificationId}",
    async (event) => {
        const afterData = event.data?.after?.data();
        const beforeData = event.data?.before?.data();

        // Ignore deletions or notifications that are still Scheduled
        if (!afterData || afterData.status !== "Sent") {
            return null;
        }

        // Only dispatch when newly created as Sent OR transitioned from Scheduled -> Sent
        const alreadySent = beforeData && beforeData.status === "Sent";
        if (alreadySent) {
            return null;
        }

        const notificationId = event.params.notificationId;
        logger.info(`Dispatching notification ${notificationId} to category ${afterData.category}`);

        const result = await broadcastCategoryPush(notificationId, afterData);
        logger.info("FCM broadcast complete:", result);
        return result;
    }
);

/**
 * Trigger 2: Scheduled job running every minute to publish due notifications.
 */
exports.processScheduledNotifications = onSchedule("every 1 minutes", async () => {
    const nowIso = new Date().toISOString();

    const scheduledSnap = await db
        .collection("notifications")
        .where("status", "==", "Scheduled")
        .get();

    const updates = [];

    scheduledSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const scheduledIso =
            data.scheduledIso ||
            (data.notifyDate && data.notifyTime
                ? new Date(`${data.notifyDate}T${data.notifyTime}:00`).toISOString()
                : null);

        if (scheduledIso && scheduledIso <= nowIso) {
            updates.push(
                docSnap.ref.update({
                    status: "Sent",
                    sentAt: admin.firestore.FieldValue.serverTimestamp()
                })
            );
        }
    });

    if (updates.length > 0) {
        await Promise.all(updates);
        logger.info(`Published ${updates.length} scheduled notification(s).`);
    }
});

/**
 * Privileged access is based only on Admin SDK-managed Firebase Auth custom claims.
 */
async function isVerifiedAdminUid(authContext) {
    return Boolean(authContext?.uid && authContext.token?.admin === true);
}

/**
 * Trigger 3 (Callable): Backend verification endpoint for Admin Dashboard access.
 * Rejects unauthenticated or non-admin users with `permission-denied`.
 */
exports.verifyAdminAccess = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const verified = await isVerifiedAdminUid(request.auth);
    if (!verified) {
        throw new HttpsError(
            "permission-denied",
            "Access denied: administrator privileges are required."
        );
    }

    return {
        isAdmin: true,
        uid: request.auth.uid,
        email: request.auth.token.email || ""
    };
});

exports.verifyStaffAccess = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }
    if (await isVerifiedAdminUid(request.auth)) {
        return { role: "admin", uid: request.auth.uid };
    }
    if (request.auth.token.teacher === true) {
        await getVerifiedTeacher(request);
        return { role: "teacher", uid: request.auth.uid };
    }
    throw new HttpsError("permission-denied", "Authorized staff credentials are required.");
});

exports.getTeacherDashboardSummary = onCall(async (request) => {
    const teacher = await getVerifiedTeacher(request);
    const assignmentSnap = await teacher.ref.collection("assignments").get();
    const assignments = assignmentSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    const classKeys = new Set();
    const studentUids = new Set();

    await Promise.all(assignments.map(async (assignment) => {
        if (assignment.collegeName !== teacher.profile.collegeName) return;
        const key = `${assignment.className}|${assignment.semester}`;
        if (classKeys.has(key)) return;
        classKeys.add(key);
        const students = await getStudentsForAssignment(assignment);
        students.forEach((student) => studentUids.add(student.uid));
    }));

    return { totalStudents: studentUids.size, assignedClasses: classKeys.size };
});

exports.getTeacherClassRoster = onCall(async (request) => {
    const teacher = await getVerifiedTeacher(request);
    const { assignmentId, subject, attendanceDate, examType } = request.data || {};
    if (typeof subject !== "string" || !subject.trim()) {
        throw new HttpsError("invalid-argument", "Select an assigned subject.");
    }
    const assignment = await getTeacherAssignment(teacher, assignmentId, subject);
    if (attendanceDate !== undefined && !isValidDate(attendanceDate)) {
        throw new HttpsError("invalid-argument", "Enter a valid attendance date.");
    }
    if (examType !== undefined && (typeof examType !== "string" || !examType.trim() || examType.length > 80)) {
        throw new HttpsError("invalid-argument", "Enter a valid exam type.");
    }

    const students = await getStudentsForAssignment(assignment);
    const rosterUids = new Set(students.map((student) => student.uid));
    const attendanceByUid = new Map();
    const marksByUid = new Map();
    const queries = [];

    if (attendanceDate) {
        queries.push((async () => {
            const records = await db.collection("attendance")
                .where("assignmentId", "==", assignment.id)
                .where("subject", "==", subject)
                .get();
            records.forEach((record) => {
                const data = record.data();
                if (!data.studentUid || !rosterUids.has(data.studentUid)) return;
                const current = attendanceByUid.get(data.studentUid) || { totalClasses: 0, attendedClasses: 0 };
                current.totalClasses += Number(data.totalClasses) || 0;
                current.attendedClasses += Number(data.attendedClasses) || 0;
                if (data.date === attendanceDate) current.attendanceStatus = data.status;
                attendanceByUid.set(data.studentUid, current);
            });
        })());
    }

    if (examType) {
        queries.push((async () => {
            const records = await db.collection("marks")
                .where("assignmentId", "==", assignment.id)
                .where("subject", "==", subject)
                .get();
            records.forEach((record) => {
                const data = record.data();
                if (
                    data.studentUid &&
                    rosterUids.has(data.studentUid) &&
                    String(data.examType || "").trim().toLowerCase() === examType.trim().toLowerCase()
                ) {
                    marksByUid.set(data.studentUid, {
                        marksObtained: data.marksObtained,
                        totalMarks: data.totalMarks
                    });
                }
            });
        })());
    }
    await Promise.all(queries);

    return {
        students: students.map((student) => ({
            ...student,
            ...(attendanceByUid.get(student.uid) || { totalClasses: 0, attendedClasses: 0 }),
            ...(marksByUid.get(student.uid) || {})
        }))
    };
});

exports.saveTeacherAttendance = onCall(async (request) => {
    const teacher = await getVerifiedTeacher(request);
    const { assignmentId, subject, date, entries } = request.data || {};
    if (!isValidDate(date) || !Array.isArray(entries) || entries.length === 0 || entries.length > 450) {
        throw new HttpsError("invalid-argument", "Provide a valid date and attendance for up to 450 students.");
    }
    const assignment = await getTeacherAssignment(teacher, assignmentId, subject);
    const students = await getStudentsForAssignment(assignment);
    const allowedUids = new Set(students.map((student) => student.uid));
    const seenUids = new Set();
    const batch = db.batch();
    const now = serverTimestamp();

    for (const entry of entries) {
        if (
            typeof entry?.studentUid !== "string" ||
            !allowedUids.has(entry.studentUid) ||
            seenUids.has(entry.studentUid) ||
            !["Present", "Absent"].includes(entry.status)
        ) {
            throw new HttpsError("invalid-argument", "Attendance contains an invalid or duplicate student entry.");
        }
        seenUids.add(entry.studentUid);
        const id = academicRecordId([entry.studentUid, assignment.id, subject, date]);
        batch.set(db.collection("attendance").doc(id), {
            studentUid: entry.studentUid,
            collegeName: assignment.collegeName,
            class: assignment.className,
            semester: assignment.semester,
            assignmentId: assignment.id,
            teacherUid: teacher.uid,
            subject,
            date,
            status: entry.status,
            totalClasses: 1,
            attendedClasses: entry.status === "Present" ? 1 : 0,
            createdAt: now,
            updatedAt: now
        });
    }

    await batch.commit();
    return { saved: entries.length };
});

exports.saveTeacherMarks = onCall(async (request) => {
    const teacher = await getVerifiedTeacher(request);
    const { assignmentId, subject, examType, totalMarks, entries } = request.data || {};
    const maxMarks = Number(totalMarks);
    if (
        typeof examType !== "string" || !examType.trim() || examType.length > 80 ||
        !Number.isFinite(maxMarks) || maxMarks <= 0 ||
        !Array.isArray(entries) || entries.length === 0 || entries.length > 450
    ) {
        throw new HttpsError("invalid-argument", "Provide an exam type, valid total marks, and student marks.");
    }
    const assignment = await getTeacherAssignment(teacher, assignmentId, subject);
    if (!isAiSubject(subject)) {
        throw new HttpsError("permission-denied", "Only assigned AI subjects can be managed in this marks section.");
    }
    const students = await getStudentsForAssignment(assignment);
    const allowedUids = new Set(students.map((student) => student.uid));
    const seenUids = new Set();
    const batch = db.batch();
    const now = serverTimestamp();

    for (const entry of entries) {
        const score = Number(entry?.marksObtained);
        if (
            typeof entry?.studentUid !== "string" ||
            !allowedUids.has(entry.studentUid) ||
            seenUids.has(entry.studentUid) ||
            !Number.isFinite(score) || score < 0 || score > maxMarks
        ) {
            throw new HttpsError("invalid-argument", "Marks must be valid, unique, and cannot exceed total marks.");
        }
        seenUids.add(entry.studentUid);
        const id = academicRecordId([
            entry.studentUid,
            assignment.id,
            subject,
            examType.trim().toLowerCase()
        ]);
        batch.set(db.collection("marks").doc(id), {
            studentUid: entry.studentUid,
            collegeName: assignment.collegeName,
            class: assignment.className,
            semester: assignment.semester,
            assignmentId: assignment.id,
            teacherUid: teacher.uid,
            subject,
            isAiSubject: true,
            examType: examType.trim(),
            marksObtained: score,
            totalMarks: maxMarks,
            createdAt: now,
            updatedAt: now
        });
    }

    await batch.commit();
    return { saved: entries.length };
});

/**
 * Trigger 4 (Callable): Allows an existing verified Admin to promote/demote a user
 * by syncing both Firebase Auth custom claims and Firestore `/users/{targetUid}.role`.
 */
exports.setUserAdminRole = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const callerIsAdmin = await isVerifiedAdminUid(request.auth);
    if (!callerIsAdmin) {
        throw new HttpsError(
            "permission-denied",
            "Only verified administrators can change user roles."
        );
    }

    const { targetUid, role } = request.data || {};
    if (!targetUid || !["admin", "user"].includes(role)) {
        throw new HttpsError(
            "invalid-argument",
            "Provide a valid targetUid and role ('admin' or 'user')."
        );
    }
    if (targetUid === request.auth.uid && role !== "admin") {
        throw new HttpsError(
            "failed-precondition",
            "You cannot revoke your own Admin privileges."
        );
    }

    const targetProfileRef = db.collection("users").doc(targetUid);
    const targetProfile = await targetProfileRef.get();
    if (!targetProfile.exists) {
        throw new HttpsError("not-found", "The target user profile does not exist.");
    }
    const profileRole = role === "admin"
        ? "admin"
        : String(targetProfile.data()?.category || "Student").toLowerCase();
    await admin.auth().setCustomUserClaims(targetUid, { admin: role === "admin", teacher: false });

    await targetProfileRef.set(
        {
            role: profileRole,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
    );
    await deleteCollectionDocs(db.collection("teachers").doc(targetUid).collection("assignments"));
    await db.collection("teachers").doc(targetUid).delete();

    logger.info(`Admin ${request.auth.uid} updated role of ${targetUid} to ${role}`);
    return { success: true, targetUid, role };
});

exports.createTeacherAccount = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Authentication is required.");
    }
    if (!(await isVerifiedAdminUid(request.auth))) {
        throw new HttpsError("permission-denied", "Only an authorized Admin can create Teacher accounts.");
    }

    const { email, password, name, collegeName } = request.data || {};
    if (
        typeof email !== "string" ||
        !email.includes("@") ||
        typeof password !== "string" ||
        password.length < 8 ||
        typeof name !== "string" ||
        !name.trim() ||
        typeof collegeName !== "string" ||
        !collegeName.trim()
    ) {
        throw new HttpsError(
            "invalid-argument",
            "Provide a valid email, 8-character password, name, and college."
        );
    }
    const assignments = normalizeTeacherAssignments(request.data?.assignments);
    const normalizedCollege = collegeName.trim();
    const configuredClasses = await db.collection("classes")
        .where("collegeName", "==", normalizedCollege).get();
    for (const assignment of assignments) {
        const catalog = configuredClasses.docs.find((item) =>
            item.data().className === assignment.className &&
            Number(item.data().semester) === assignment.semester
        );
        if (!catalog) {
            throw new HttpsError("failed-precondition", "Teacher assignments must use classes configured in the Admin catalog.");
        }
        const configuredSubjects = catalog.data().subjects || [];
        if (configuredSubjects.length && assignment.subjects.some((subject) => !configuredSubjects.includes(subject))) {
            throw new HttpsError("failed-precondition", "Teacher assignments must use subjects configured for the selected class.");
        }
    }
    const teacherAssignments = assignments.map((assignment) => ({
        ...assignment,
        id: assignmentDocumentId(normalizedCollege, assignment.className, assignment.semester)
    }));

    let teacherUser;
    try {
        teacherUser = await admin.auth().createUser({
            email: email.trim().toLowerCase(),
            password,
            displayName: name.trim()
        });
        await admin.auth().setCustomUserClaims(teacherUser.uid, { admin: false, teacher: true });
        const timestamp = admin.firestore.FieldValue.serverTimestamp();
        const batch = db.batch();
        batch.set(db.collection("users").doc(teacherUser.uid), {
            uid: teacherUser.uid,
            name: name.trim(),
            email: email.trim().toLowerCase(),
            category: "Student",
            role: "teacher",
            collegeName: normalizedCollege,
            organization: normalizedCollege,
            createdAt: timestamp,
            updatedAt: timestamp
        });
        batch.set(db.collection("teachers").doc(teacherUser.uid), {
            uid: teacherUser.uid,
            name: name.trim(),
            email: email.trim().toLowerCase(),
            collegeName: normalizedCollege,
            role: "teacher",
            createdAt: timestamp
        });
        teacherAssignments.forEach((assignment) => {
            batch.set(
                db.collection("teachers").doc(teacherUser.uid)
                    .collection("assignments").doc(assignment.id),
                {
                    collegeName: normalizedCollege,
                    className: assignment.className,
                    semester: assignment.semester,
                    subjects: assignment.subjects,
                    createdAt: timestamp
                }
            );
        });
        await batch.commit();
        return { uid: teacherUser.uid, email: teacherUser.email };
    } catch (error) {
        if (teacherUser) {
            await admin.auth().deleteUser(teacherUser.uid).catch((cleanupError) => {
                logger.error("Could not clean up incomplete Teacher account.", cleanupError);
            });
        }
        if (error instanceof HttpsError) throw error;
        if (error?.code === "auth/email-already-exists") {
            throw new HttpsError("already-exists", "An account with this email already exists.");
        }
        logger.error("Teacher account provisioning failed.", error);
        throw new HttpsError("internal", "Teacher account could not be created.");
    }
});

exports.saveCollegeRecord = onCall(async (request) => {
    requireAdmin(request);
    const { id, name, description = "" } = request.data || {};
    const normalizedName = validateCatalogText(name, "College name");
    const normalizedDescription = typeof description === "string" ? description.trim().slice(0, 500) : "";
    const collegeId = typeof id === "string" && id ? id : normalizeCatalogId(normalizedName);
    if (!collegeId) throw new HttpsError("invalid-argument", "College name is not a valid catalog identifier.");

    const ref = db.collection("colleges").doc(collegeId);
    const existing = await ref.get();
    if (existing.exists && existing.data().name !== normalizedName) {
        const oldName = existing.data().name;
        const [users, teachers, classes, assignments] = await Promise.all([
            db.collection("users").where("collegeName", "==", oldName).limit(1).get(),
            db.collection("teachers").where("collegeName", "==", oldName).limit(1).get(),
            db.collection("classes").where("collegeName", "==", oldName).limit(1).get(),
            db.collectionGroup("assignments").where("collegeName", "==", oldName).limit(1).get()
        ]);
        if (!users.empty || !teachers.empty || !classes.empty || !assignments.empty) {
            throw new HttpsError("failed-precondition", "This college is in use. Add a new college instead of renaming it.");
        }
    }

    const duplicate = await db.collection("colleges").where("name", "==", normalizedName).limit(2).get();
    if (duplicate.docs.some((item) => item.id !== collegeId)) {
        throw new HttpsError("already-exists", "A college with this name already exists.");
    }
    await ref.set({
        name: normalizedName,
        description: normalizedDescription,
        updatedAt: serverTimestamp(),
        ...(existing.exists ? {} : { createdAt: serverTimestamp() })
    }, { merge: true });
    return { id: collegeId, name: normalizedName };
});

exports.saveClassRecord = onCall(async (request) => {
    requireAdmin(request);
    const { id, collegeName, className, semester, subjects = [] } = request.data || {};
    const college = validateCatalogText(collegeName, "College name");
    const classValue = validateCatalogText(className, "Class name");
    const semesterValue = Number(semester);
    if (!Number.isInteger(semesterValue) || semesterValue < 1 || semesterValue > 12) {
        throw new HttpsError("invalid-argument", "Semester must be between 1 and 12.");
    }
    if (!Array.isArray(subjects) || subjects.length > 30) {
        throw new HttpsError("invalid-argument", "Add no more than 30 subjects.");
    }
    const normalizedSubjects = [...new Set(subjects.map((subject) => validateCatalogText(subject, "Subject")))];
    const collegeExists = await db.collection("colleges").where("name", "==", college).limit(1).get();
    if (collegeExists.empty) throw new HttpsError("failed-precondition", "Create the college before adding its classes.");

    const classId = typeof id === "string" && id
        ? id
        : `${normalizeCatalogId(college)}--${normalizeCatalogId(classValue)}--${semesterValue}`;
    if (!classId) throw new HttpsError("invalid-argument", "Class details are not a valid catalog identifier.");
    const ref = db.collection("classes").doc(classId);
    const existing = await ref.get();
    if (existing.exists) {
        const old = existing.data();
        const identityChanged = old.collegeName !== college ||
            old.className !== classValue ||
            Number(old.semester) !== semesterValue;
        if (identityChanged) {
            const students = await db.collection("users").where("collegeName", "==", old.collegeName).get();
            const referencedStudents = students.docs.some((item) =>
                item.data().class === old.className && Number(item.data().semester) === Number(old.semester)
            );
            const assignments = await db.collectionGroup("assignments")
                .where("collegeName", "==", old.collegeName).get();
            const referencedTeachers = assignments.docs.some((item) =>
                item.data().className === old.className && Number(item.data().semester) === Number(old.semester)
            );
            if (referencedStudents || referencedTeachers) {
                throw new HttpsError("failed-precondition", "This class is in use. Keep its college, class, and semester unchanged.");
            }
        }
    }
    const duplicates = await db.collection("classes")
        .where("collegeName", "==", college).get();
    if (duplicates.docs.some((item) =>
        item.id !== classId &&
        item.data().className === classValue &&
        Number(item.data().semester) === semesterValue
    )) {
        throw new HttpsError("already-exists", "This class and semester already exist for the selected college.");
    }
    await ref.set({
        collegeName: college,
        className: classValue,
        semester: semesterValue,
        subjects: normalizedSubjects,
        updatedAt: serverTimestamp(),
        ...(existing.exists ? {} : { createdAt: serverTimestamp() })
    }, { merge: true });
    return { id: classId };
});

exports.updateStudentAcademicProfile = onCall(async (request) => {
    requireAdmin(request);
    const { uid, name, studentId, collegeName, className, semester } = request.data || {};
    if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Student UID is required.");
    const profileRef = db.collection("users").doc(uid);
    const profileSnap = await profileRef.get();
    if (!profileSnap.exists || profileSnap.data().category !== "Student" || profileSnap.data().role !== "student") {
        throw new HttpsError("failed-precondition", "The selected account is not an active Student.");
    }
    const updates = {
        name: validateCatalogText(name, "Student name"),
        studentId: validateCatalogText(studentId, "Student ID"),
        collegeName: validateCatalogText(collegeName, "College name"),
        class: validateCatalogText(className, "Class name"),
        semester: Number(semester),
        updatedAt: serverTimestamp()
    };
    if (!Number.isInteger(updates.semester) || updates.semester < 1 || updates.semester > 12) {
        throw new HttpsError("invalid-argument", "Semester must be between 1 and 12.");
    }
    const matchingClass = await db.collection("classes")
        .where("collegeName", "==", updates.collegeName).get();
    if (!matchingClass.docs.some((item) =>
        item.data().className === updates.class && Number(item.data().semester) === updates.semester
    )) {
        throw new HttpsError("failed-precondition", "Select a class and semester configured for this college.");
    }
    await profileRef.update(updates);
    return { uid, ...updates, updatedAt: null };
});

exports.updateTeacherAssignments = onCall(async (request) => {
    requireAdmin(request);
    const { uid, collegeName } = request.data || {};
    if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Teacher UID is required.");
    const college = validateCatalogText(collegeName, "College name");
    const userRef = db.collection("users").doc(uid);
    const teacherRef = db.collection("teachers").doc(uid);
    const [userSnap, teacherSnap] = await Promise.all([userRef.get(), teacherRef.get()]);
    if (!userSnap.exists || userSnap.data().role !== "teacher" || !teacherSnap.exists) {
        throw new HttpsError("failed-precondition", "The selected account is not an authorized Teacher.");
    }
    const rawAssignments = request.data?.assignments;
    const assignments = Array.isArray(rawAssignments) && rawAssignments.length === 0
        ? []
        : normalizeTeacherAssignments(rawAssignments);
    const configuredClasses = await db.collection("classes").where("collegeName", "==", college).get();
    for (const assignment of assignments) {
        const exists = configuredClasses.docs.some((item) =>
            item.data().className === assignment.className &&
            Number(item.data().semester) === assignment.semester
        );
        if (!exists) throw new HttpsError("failed-precondition", "Every assigned class must exist in the college catalog.");
        const catalog = configuredClasses.docs.find((item) =>
            item.data().className === assignment.className &&
            Number(item.data().semester) === assignment.semester
        ).data();
        if (catalog.subjects?.length && assignment.subjects.some((subject) => !catalog.subjects.includes(subject))) {
            throw new HttpsError("failed-precondition", "A Teacher may only be assigned subjects configured for the class.");
        }
    }
    const assignmentCollection = teacherRef.collection("assignments");
    const oldAssignments = await assignmentCollection.get();
    const batch = db.batch();
    oldAssignments.docs.forEach((item) => batch.delete(item.ref));
    const timestamp = serverTimestamp();
    assignments.forEach((assignment) => {
        const id = assignmentDocumentId(college, assignment.className, assignment.semester);
        batch.set(assignmentCollection.doc(id), {
            collegeName: college,
            className: assignment.className,
            semester: assignment.semester,
            subjects: assignment.subjects,
            updatedAt: timestamp
        });
    });
    batch.set(teacherRef, { collegeName: college, updatedAt: timestamp }, { merge: true });
    batch.set(userRef, { collegeName: college, organization: college, updatedAt: timestamp }, { merge: true });
    await batch.commit();
    return { uid, assignments: assignments.length };
});

exports.migrateLocationScopedNotifications = onCall(async (request) => {
    requireAdmin(request);
    const profiles = await db.collection("users")
        .where("category", "in", ["Farmer", "Medical"]).get();
    const notifications = await db.collection("notifications")
        .where("category", "in", ["Farmer", "Medical"]).get();
    const writes = [];
    profiles.docs.forEach((profileDoc) => {
        const profile = profileDoc.data();
        if (!Array.isArray(profile.locationKeys) || !profile.locationKeys.length) {
            writes.push({
                ref: profileDoc.ref,
                data: { locationKeys: deriveUserLocationKeys(profile.category, profile), updatedAt: serverTimestamp() }
            });
        }
    });
    notifications.docs.forEach((notificationDoc) => {
        const notification = notificationDoc.data();
        if (!Array.isArray(notification.audienceLocations) || !notification.audienceLocations.length) {
            writes.push({
                ref: notificationDoc.ref,
                data: {
                    location: "All locations",
                    audienceLocations: ["all"],
                    expiryDate: notification.expiryDate || "",
                    updatedAt: serverTimestamp()
                }
            });
        }
    });
    for (let offset = 0; offset < writes.length; offset += 450) {
        const batch = db.batch();
        writes.slice(offset, offset + 450).forEach(({ ref, data }) => batch.update(ref, data));
        await batch.commit();
    }
    return { updatedProfiles: profiles.docs.filter((item) => !item.data().locationKeys?.length).length, updatedNotifications: notifications.docs.filter((item) => !item.data().audienceLocations?.length).length };
});

exports.deleteCollegeRecord = onCall(async (request) => {
    requireAdmin(request);
    const { id } = request.data || {};
    if (typeof id !== "string" || !id.trim()) {
        throw new HttpsError("invalid-argument", "College ID is required.");
    }
    const ref = db.collection("colleges").doc(id.trim());
    const existing = await ref.get();
    if (!existing.exists) {
        throw new HttpsError("not-found", "The selected college does not exist.");
    }
    const collegeName = existing.data().name;
    const [users, teachers, classes, assignments] = await Promise.all([
        db.collection("users").where("collegeName", "==", collegeName).limit(1).get(),
        db.collection("teachers").where("collegeName", "==", collegeName).limit(1).get(),
        db.collection("classes").where("collegeName", "==", collegeName).limit(1).get(),
        db.collectionGroup("assignments").where("collegeName", "==", collegeName).limit(1).get()
    ]);
    if (!users.empty || !teachers.empty || !classes.empty || !assignments.empty) {
        throw new HttpsError("failed-precondition", "Cannot delete this college because classes, students, or teachers reference it.");
    }
    await ref.delete();
    return { deleted: true, id: id.trim() };
});

exports.deleteClassRecord = onCall(async (request) => {
    requireAdmin(request);
    const { id } = request.data || {};
    if (typeof id !== "string" || !id.trim()) {
        throw new HttpsError("invalid-argument", "Class ID is required.");
    }
    const ref = db.collection("classes").doc(id.trim());
    const existing = await ref.get();
    if (!existing.exists) {
        throw new HttpsError("not-found", "The selected class does not exist.");
    }
    const { collegeName, className, semester } = existing.data();
    const [students, assignments] = await Promise.all([
        db.collection("users").where("collegeName", "==", collegeName).get(),
        db.collectionGroup("assignments").where("collegeName", "==", collegeName).get()
    ]);
    const hasStudents = students.docs.some((item) =>
        item.data().class === className && Number(item.data().semester) === Number(semester)
    );
    const hasTeachers = assignments.docs.some((item) =>
        item.data().className === className && Number(item.data().semester) === Number(semester)
    );
    if (hasStudents || hasTeachers) {
        throw new HttpsError("failed-precondition", "Cannot delete this class while students or teachers are assigned to it.");
    }
    await ref.delete();
    return { deleted: true, id: id.trim() };
});

exports.deleteUserAccount = onCall(async (request) => {
    const adminUid = requireAdmin(request);
    const { targetUid } = request.data || {};
    if (typeof targetUid !== "string" || !targetUid.trim()) {
        throw new HttpsError("invalid-argument", "Target user UID is required.");
    }
    const uid = targetUid.trim();
    if (uid === adminUid) {
        throw new HttpsError("failed-precondition", "You cannot remove your own Admin account.");
    }
    const userRef = db.collection("users").doc(uid);
    const teacherRef = db.collection("teachers").doc(uid);
    await deleteCollectionDocs(userRef.collection("notificationStates"));
    await deleteCollectionDocs(teacherRef.collection("assignments"));
    await Promise.all([userRef.delete(), teacherRef.delete()]);
    try {
        await admin.auth().deleteUser(uid);
    } catch (error) {
        if (error?.code !== "auth/user-not-found") {
            logger.warn(`Could not delete Firebase Auth user ${uid}:`, error.message);
        }
    }
    return { deleted: true, targetUid: uid };
});
