const {
    assignmentDocumentId,
    academicRecordId,
    isValidDate,
    isAiSubject
} = require("./teacherDomain");
const { searchPharmaciesDirectory } = require("./pharmacyDirectory");
const { searchMedicinesDirectory } = require("./medicineDirectory");
const { searchSeedMarketDirectory } = require("./seedDirectory");
const { searchEquipmentMarketDirectory } = require("./equipmentDirectory");

class BackendError extends Error {
    constructor(code, message) {
        super(message);
        this.name = "BackendError";
        this.code = code;
    }
}

function errorStatusCode(code) {
    switch (code) {
        case "unauthenticated":
            return 401;
        case "permission-denied":
            return 403;
        case "invalid-argument":
            return 400;
        case "not-found":
            return 404;
        case "already-exists":
            return 409;
        case "failed-precondition":
            return 412;
        case "resource-exhausted":
            return 429;
        default:
            return 500;
    }
}

function parseAllowedOrigins(rawValue, nodeEnv = process.env.NODE_ENV) {
    const origins = String(rawValue || "")
        .split(",")
        .map((item) => item.trim().replace(/\/+$/, ""))
        .filter(Boolean);
    if (origins.length > 0) return origins;
    if (nodeEnv !== "production") {
        return [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
            "http://localhost:5175",
            "http://127.0.0.1:5175",
            "http://localhost:5176",
            "http://127.0.0.1:5176",
            "http://localhost:5177",
            "http://127.0.0.1:5177",
            "http://localhost:5178",
            "http://127.0.0.1:5178",
            "http://localhost:4173",
            "http://127.0.0.1:4173"
        ];
    }
    return [];
}

function isOriginAllowed(origin, allowedOrigins) {
    if (!origin) return true;
    const normalized = String(origin).trim().replace(/\/+$/, "");
    return allowedOrigins.includes(normalized);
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
        throw new BackendError("invalid-argument", `${label} must be between 1 and 120 characters.`);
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

function normalizeTeacherAssignments(rawAssignments) {
    if (!Array.isArray(rawAssignments) || rawAssignments.length === 0 || rawAssignments.length > 30) {
        throw new BackendError("invalid-argument", "Add between 1 and 30 teaching assignments.");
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
            throw new BackendError(
                "invalid-argument",
                "Each assignment needs a valid semester, class, and at least one subject."
            );
        }

        const key = `${semester}|${className.toLowerCase()}`;
        const current = merged.get(key) || { semester, className, subjects: [] };
        for (const subject of subjects) {
            if (!current.subjects.some((saved) => saved.toLowerCase() === subject.toLowerCase())) {
                if (current.subjects.length === 30) {
                    throw new BackendError("invalid-argument", "A class can have no more than 30 assigned subjects.");
                }
                current.subjects.push(subject);
            }
        }
        merged.set(key, current);
    }
    return [...merged.values()];
}

function createHandlers({ admin, db, messaging, logger = console }) {
    const serverTimestamp = () => admin.firestore.FieldValue.serverTimestamp();

    function requireAdmin(authContext) {
        if (!authContext?.uid) {
            throw new BackendError("unauthenticated", "Authentication is required.");
        }
        if (authContext.token?.admin !== true) {
            throw new BackendError("permission-denied", "Only an authorized Admin can perform this action.");
        }
        return authContext.uid;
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

    async function getVerifiedTeacher(authContext) {
        if (!authContext?.uid) {
            throw new BackendError("unauthenticated", "Authentication is required.");
        }
        if (authContext.token?.teacher !== true || authContext.token?.admin === true) {
            throw new BackendError("permission-denied", "An authorized Teacher account is required.");
        }
        const teacherRef = db.collection("teachers").doc(authContext.uid);
        const teacherSnap = await teacherRef.get();
        if (
            !teacherSnap.exists ||
            teacherSnap.data()?.role !== "teacher" ||
            typeof teacherSnap.data()?.collegeName !== "string" ||
            !teacherSnap.data().collegeName.trim()
        ) {
            throw new BackendError("permission-denied", "The Teacher profile is not active.");
        }
        return { uid: authContext.uid, ref: teacherRef, profile: teacherSnap.data() };
    }

    async function getTeacherAssignment(teacher, assignmentId, subject) {
        if (typeof assignmentId !== "string" || !/^[a-f0-9]{64}$/.test(assignmentId)) {
            throw new BackendError("invalid-argument", "Select an assigned class and semester.");
        }
        const snap = await teacher.ref.collection("assignments").doc(assignmentId).get();
        if (!snap.exists) {
            throw new BackendError("permission-denied", "This class is not assigned to your Teacher account.");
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
            throw new BackendError("permission-denied", "This subject is not assigned to your Teacher account.");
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
            throw new BackendError("resource-exhausted", "Teacher tools currently support up to 450 students per assigned class.");
        }
        return snapshot.docs.map((studentDoc) => ({
            uid: studentDoc.id,
            name: studentDoc.data().name || "Student",
            studentId: studentDoc.data().studentId || ""
        }));
    }

    async function broadcastCategoryPush(notificationId, notificationData) {
        const category = notificationData?.category;
        if (!category) return { sentCount: 0, failureCount: 0 };

        const existingLogs = await db.collection("deliveryLogs")
            .where("notificationId", "==", notificationId)
            .limit(1)
            .get();
        if (!existingLogs.empty) {
            return { sentCount: 0, failureCount: 0, alreadyLogged: true };
        }

        const usersSnap = await db.collection("users").where("category", "==", category).get();
        const eligibleUsers = usersSnap.docs.filter((userDoc) => {
            const user = userDoc.data();
            if (user.role === "admin" || user.role === "teacher") return false;
            const audienceLocations = notificationData.audienceLocations;
            return category === "Student" ||
                !Array.isArray(audienceLocations) ||
                audienceLocations.includes("all") ||
                audienceLocations.some((key) => (user.locationKeys || []).includes(key));
        });

        const tokens = [];
        const tokenOwners = new Map();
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
                dispatchedAt: serverTimestamp(),
                note: "No active FCM device tokens; delivered via real-time Firestore listener."
            });
            return { sentCount: 0, failureCount: 0 };
        }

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

        await Promise.all(
            invalidTokens.map((token) => {
                const uid = tokenOwners.get(token);
                if (!uid) return Promise.resolve();
                return db.collection("users").doc(uid).update({
                    fcmToken: admin.firestore.FieldValue.delete()
                });
            })
        );

        await db.collection("deliveryLogs").add({
            notificationId,
            title: notificationData.title || "",
            category,
            priority: notificationData.priority || "Medium",
            targetUsers: eligibleUsers.length,
            pushTargets: tokens.length,
            successCount,
            failureCount,
            dispatchedAt: serverTimestamp()
        });

        return { sentCount: successCount, failureCount };
    }

    async function processScheduledNotifications() {
        const nowIso = new Date().toISOString();
        const scheduledSnap = await db.collection("notifications").where("status", "==", "Scheduled").get();
        let published = 0;
        for (const docSnap of scheduledSnap.docs) {
            const data = docSnap.data();
            const scheduledIso =
                data.scheduledIso ||
                (data.notifyDate && data.notifyTime
                    ? new Date(`${data.notifyDate}T${data.notifyTime}:00`).toISOString()
                    : null);
            if (scheduledIso && scheduledIso <= nowIso) {
                await docSnap.ref.update({
                    status: "Sent",
                    sentAt: serverTimestamp()
                });
                await broadcastCategoryPush(docSnap.id, { ...data, status: "Sent" });
                published += 1;
            }
        }
        return { published };
    }

    const handlers = {
        async verifyAdminAccess(authContext) {
            const uid = requireAdmin(authContext);
            return {
                isAdmin: true,
                uid,
                email: authContext.token.email || ""
            };
        },

        async verifyStaffAccess(authContext) {
            if (!authContext?.uid) {
                throw new BackendError("unauthenticated", "Authentication is required.");
            }
            if (authContext.token?.admin === true) {
                return { role: "admin", uid: authContext.uid };
            }
            if (authContext.token?.teacher === true) {
                await getVerifiedTeacher(authContext);
                return { role: "teacher", uid: authContext.uid };
            }
            throw new BackendError("permission-denied", "Authorized staff credentials are required.");
        },

        async getTeacherDashboardSummary(authContext) {
            const teacher = await getVerifiedTeacher(authContext);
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
        },

        async getTeacherClassRoster(authContext, data) {
            const teacher = await getVerifiedTeacher(authContext);
            const { assignmentId, subject, attendanceDate, examType } = data || {};
            if (typeof subject !== "string" || !subject.trim()) {
                throw new BackendError("invalid-argument", "Select an assigned subject.");
            }
            const assignment = await getTeacherAssignment(teacher, assignmentId, subject);
            if (attendanceDate !== undefined && !isValidDate(attendanceDate)) {
                throw new BackendError("invalid-argument", "Enter a valid attendance date.");
            }
            if (examType !== undefined && (typeof examType !== "string" || !examType.trim() || examType.length > 80)) {
                throw new BackendError("invalid-argument", "Enter a valid exam type.");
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
                        const row = record.data();
                        if (!row.studentUid || !rosterUids.has(row.studentUid)) return;
                        const current = attendanceByUid.get(row.studentUid) || { totalClasses: 0, attendedClasses: 0 };
                        current.totalClasses += Number(row.totalClasses) || 0;
                        current.attendedClasses += Number(row.attendedClasses) || 0;
                        if (row.date === attendanceDate) current.attendanceStatus = row.status;
                        attendanceByUid.set(row.studentUid, current);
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
                        const row = record.data();
                        if (
                            row.studentUid &&
                            rosterUids.has(row.studentUid) &&
                            String(row.examType || "").trim().toLowerCase() === examType.trim().toLowerCase()
                        ) {
                            marksByUid.set(row.studentUid, {
                                marksObtained: row.marksObtained,
                                totalMarks: row.totalMarks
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
        },

        async saveTeacherAttendance(authContext, data) {
            const teacher = await getVerifiedTeacher(authContext);
            const { assignmentId, subject, date, entries } = data || {};
            if (!isValidDate(date) || !Array.isArray(entries) || entries.length === 0 || entries.length > 450) {
                throw new BackendError("invalid-argument", "Provide a valid date and attendance for up to 450 students.");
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
                    throw new BackendError("invalid-argument", "Attendance contains an invalid or duplicate student entry.");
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
        },

        async saveTeacherMarks(authContext, data) {
            const teacher = await getVerifiedTeacher(authContext);
            const { assignmentId, subject, examType, totalMarks, entries } = data || {};
            const maxMarks = Number(totalMarks);
            if (
                typeof examType !== "string" || !examType.trim() || examType.length > 80 ||
                !Number.isFinite(maxMarks) || maxMarks <= 0 ||
                !Array.isArray(entries) || entries.length === 0 || entries.length > 450
            ) {
                throw new BackendError("invalid-argument", "Provide an exam type, valid total marks, and student marks.");
            }
            const assignment = await getTeacherAssignment(teacher, assignmentId, subject);
            if (!isAiSubject(subject)) {
                throw new BackendError("permission-denied", "Only assigned AI subjects can be managed in this marks section.");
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
                    throw new BackendError("invalid-argument", "Marks must be valid, unique, and cannot exceed total marks.");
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
        },

        async setUserAdminRole(authContext, data) {
            const adminUid = requireAdmin(authContext);
            const { targetUid, role } = data || {};
            if (!targetUid || !["admin", "user"].includes(role)) {
                throw new BackendError("invalid-argument", "Provide a valid targetUid and role ('admin' or 'user').");
            }
            if (targetUid === adminUid && role !== "admin") {
                throw new BackendError("failed-precondition", "You cannot revoke your own Admin privileges.");
            }

            const targetProfileRef = db.collection("users").doc(targetUid);
            const targetProfile = await targetProfileRef.get();
            if (!targetProfile.exists) {
                throw new BackendError("not-found", "The target user profile does not exist.");
            }
            const profileRole = role === "admin"
                ? "admin"
                : String(targetProfile.data()?.category || "Student").toLowerCase();
            await admin.auth().setCustomUserClaims(targetUid, { admin: role === "admin", teacher: false });

            await targetProfileRef.set({
                role: profileRole,
                updatedAt: serverTimestamp()
            }, { merge: true });
            await deleteCollectionDocs(db.collection("teachers").doc(targetUid).collection("assignments"));
            await db.collection("teachers").doc(targetUid).delete();

            return { success: true, targetUid, role };
        },

        async createTeacherAccount(authContext, data) {
            requireAdmin(authContext);
            const { email, password, name, collegeName } = data || {};
            if (
                typeof email !== "string" || !email.includes("@") ||
                typeof password !== "string" || password.length < 8 ||
                typeof name !== "string" || !name.trim() ||
                typeof collegeName !== "string" || !collegeName.trim()
            ) {
                throw new BackendError(
                    "invalid-argument",
                    "Provide a valid email, 8-character password, name, and college."
                );
            }
            const assignments = normalizeTeacherAssignments(data?.assignments);
            const normalizedCollege = collegeName.trim();
            const configuredClasses = await db.collection("classes").where("collegeName", "==", normalizedCollege).get();
            for (const assignment of assignments) {
                const catalog = configuredClasses.docs.find((item) =>
                    item.data().className === assignment.className &&
                    Number(item.data().semester) === assignment.semester
                );
                if (!catalog) {
                    throw new BackendError("failed-precondition", "Teacher assignments must use classes configured in the Admin catalog.");
                }
                const configuredSubjects = catalog.data().subjects || [];
                if (configuredSubjects.length && assignment.subjects.some((subject) => !configuredSubjects.includes(subject))) {
                    throw new BackendError("failed-precondition", "Teacher assignments must use subjects configured for the selected class.");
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
                const timestamp = serverTimestamp();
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
                        db.collection("teachers").doc(teacherUser.uid).collection("assignments").doc(assignment.id),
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
                if (error instanceof BackendError) throw error;
                if (error?.code === "auth/email-already-exists") {
                    throw new BackendError("already-exists", "An account with this email already exists.");
                }
                logger.error("Teacher account provisioning failed.", error);
                throw new BackendError("internal", "Teacher account could not be created.");
            }
        },

        async saveCollegeRecord(authContext, data) {
            requireAdmin(authContext);
            const { id, name, description = "" } = data || {};
            const normalizedName = validateCatalogText(name, "College name");
            const normalizedDescription = typeof description === "string" ? description.trim().slice(0, 500) : "";
            const collegeId = typeof id === "string" && id ? id : normalizeCatalogId(normalizedName);
            if (!collegeId) throw new BackendError("invalid-argument", "College name is not a valid catalog identifier.");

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
                    throw new BackendError("failed-precondition", "This college is in use. Add a new college instead of renaming it.");
                }
            }

            const duplicate = await db.collection("colleges").where("name", "==", normalizedName).limit(2).get();
            if (duplicate.docs.some((item) => item.id !== collegeId)) {
                throw new BackendError("already-exists", "A college with this name already exists.");
            }
            await ref.set({
                name: normalizedName,
                description: normalizedDescription,
                updatedAt: serverTimestamp(),
                ...(existing.exists ? {} : { createdAt: serverTimestamp() })
            }, { merge: true });
            return { id: collegeId, name: normalizedName };
        },

        async deleteCollegeRecord(authContext, data) {
            requireAdmin(authContext);
            const { id } = data || {};
            if (typeof id !== "string" || !id.trim()) {
                throw new BackendError("invalid-argument", "College ID is required.");
            }
            const ref = db.collection("colleges").doc(id.trim());
            const existing = await ref.get();
            if (!existing.exists) {
                throw new BackendError("not-found", "The selected college does not exist.");
            }
            const collegeName = existing.data().name;
            const [users, teachers, classes, assignments] = await Promise.all([
                db.collection("users").where("collegeName", "==", collegeName).limit(1).get(),
                db.collection("teachers").where("collegeName", "==", collegeName).limit(1).get(),
                db.collection("classes").where("collegeName", "==", collegeName).limit(1).get(),
                db.collectionGroup("assignments").where("collegeName", "==", collegeName).limit(1).get()
            ]);
            if (!users.empty || !teachers.empty || !classes.empty || !assignments.empty) {
                throw new BackendError("failed-precondition", "Cannot delete this college because classes, students, or teachers reference it.");
            }
            await ref.delete();
            return { deleted: true, id: id.trim() };
        },

        async saveClassRecord(authContext, data) {
            requireAdmin(authContext);
            const { id, collegeName, className, semester, subjects = [] } = data || {};
            const college = validateCatalogText(collegeName, "College name");
            const classValue = validateCatalogText(className, "Class name");
            const semesterValue = Number(semester);
            if (!Number.isInteger(semesterValue) || semesterValue < 1 || semesterValue > 12) {
                throw new BackendError("invalid-argument", "Semester must be between 1 and 12.");
            }
            if (!Array.isArray(subjects) || subjects.length > 30) {
                throw new BackendError("invalid-argument", "Add no more than 30 subjects.");
            }
            const normalizedSubjects = [...new Set(subjects.map((subject) => validateCatalogText(subject, "Subject")))];
            const collegeExists = await db.collection("colleges").where("name", "==", college).limit(1).get();
            if (collegeExists.empty) throw new BackendError("failed-precondition", "Create the college before adding its classes.");

            const classId = typeof id === "string" && id
                ? id
                : `${normalizeCatalogId(college)}--${normalizeCatalogId(classValue)}--${semesterValue}`;
            if (!classId) throw new BackendError("invalid-argument", "Class details are not a valid catalog identifier.");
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
                    const assignments = await db.collectionGroup("assignments").where("collegeName", "==", old.collegeName).get();
                    const referencedTeachers = assignments.docs.some((item) =>
                        item.data().className === old.className && Number(item.data().semester) === Number(old.semester)
                    );
                    if (referencedStudents || referencedTeachers) {
                        throw new BackendError("failed-precondition", "This class is in use. Keep its college, class, and semester unchanged.");
                    }
                }
            }
            const duplicates = await db.collection("classes").where("collegeName", "==", college).get();
            if (duplicates.docs.some((item) =>
                item.id !== classId &&
                item.data().className === classValue &&
                Number(item.data().semester) === semesterValue
            )) {
                throw new BackendError("already-exists", "This class and semester already exist for the selected college.");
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
        },

        async deleteClassRecord(authContext, data) {
            requireAdmin(authContext);
            const { id } = data || {};
            if (typeof id !== "string" || !id.trim()) {
                throw new BackendError("invalid-argument", "Class ID is required.");
            }
            const ref = db.collection("classes").doc(id.trim());
            const existing = await ref.get();
            if (!existing.exists) {
                throw new BackendError("not-found", "The selected class does not exist.");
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
                throw new BackendError("failed-precondition", "Cannot delete this class while students or teachers are assigned to it.");
            }
            await ref.delete();
            return { deleted: true, id: id.trim() };
        },

        async updateStudentAcademicProfile(authContext, data) {
            requireAdmin(authContext);
            const { uid, name, studentId, collegeName, className, semester } = data || {};
            if (typeof uid !== "string" || !uid) throw new BackendError("invalid-argument", "Student UID is required.");
            const profileRef = db.collection("users").doc(uid);
            const profileSnap = await profileRef.get();
            if (!profileSnap.exists || profileSnap.data().category !== "Student" || profileSnap.data().role !== "student") {
                throw new BackendError("failed-precondition", "The selected account is not an active Student.");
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
                throw new BackendError("invalid-argument", "Semester must be between 1 and 12.");
            }
            const matchingClass = await db.collection("classes").where("collegeName", "==", updates.collegeName).get();
            if (!matchingClass.docs.some((item) =>
                item.data().className === updates.class && Number(item.data().semester) === updates.semester
            )) {
                throw new BackendError("failed-precondition", "Select a class and semester configured for this college.");
            }
            await profileRef.update(updates);
            return { uid, ...updates, updatedAt: null };
        },

        async updateTeacherAssignments(authContext, data) {
            requireAdmin(authContext);
            const { uid, collegeName } = data || {};
            if (typeof uid !== "string" || !uid) throw new BackendError("invalid-argument", "Teacher UID is required.");
            const college = validateCatalogText(collegeName, "College name");
            const userRef = db.collection("users").doc(uid);
            const teacherRef = db.collection("teachers").doc(uid);
            const [userSnap, teacherSnap] = await Promise.all([userRef.get(), teacherRef.get()]);
            if (!userSnap.exists || userSnap.data().role !== "teacher" || !teacherSnap.exists) {
                throw new BackendError("failed-precondition", "The selected account is not an authorized Teacher.");
            }
            const rawAssignments = data?.assignments;
            const assignments = Array.isArray(rawAssignments) && rawAssignments.length === 0
                ? []
                : normalizeTeacherAssignments(rawAssignments);
            const configuredClasses = await db.collection("classes").where("collegeName", "==", college).get();
            for (const assignment of assignments) {
                const match = configuredClasses.docs.find((item) =>
                    item.data().className === assignment.className &&
                    Number(item.data().semester) === assignment.semester
                );
                if (!match) throw new BackendError("failed-precondition", "Every assigned class must exist in the college catalog.");
                const catalog = match.data();
                if (catalog.subjects?.length && assignment.subjects.some((subject) => !catalog.subjects.includes(subject))) {
                    throw new BackendError("failed-precondition", "A Teacher may only be assigned subjects configured for the class.");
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
        },

        async migrateLocationScopedNotifications(authContext) {
            requireAdmin(authContext);
            const profiles = await db.collection("users").where("category", "in", ["Farmer", "Medical"]).get();
            const notifications = await db.collection("notifications").where("category", "in", ["Farmer", "Medical"]).get();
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
            return {
                updatedProfiles: profiles.docs.filter((item) => !item.data().locationKeys?.length).length,
                updatedNotifications: notifications.docs.filter((item) => !item.data().audienceLocations?.length).length
            };
        },

        async deleteUserAccount(authContext, data) {
            const adminUid = requireAdmin(authContext);
            const { targetUid } = data || {};
            if (typeof targetUid !== "string" || !targetUid.trim()) {
                throw new BackendError("invalid-argument", "Target user UID is required.");
            }
            const uid = targetUid.trim();
            if (uid === adminUid) {
                throw new BackendError("failed-precondition", "You cannot remove your own Admin account.");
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
        },

        async dispatchNotificationPush(authContext, data) {
            requireAdmin(authContext);
            const { notificationId } = data || {};
            if (typeof notificationId !== "string" || !notificationId.trim()) {
                throw new BackendError("invalid-argument", "notificationId is required.");
            }
            const snap = await db.collection("notifications").doc(notificationId.trim()).get();
            if (!snap.exists || snap.data().status !== "Sent") {
                return { sentCount: 0, failureCount: 0, skipped: true };
            }
            return broadcastCategoryPush(snap.id, snap.data());
        },

        async searchPharmacies(authContext, data) {
            if (!authContext?.uid) {
                throw new BackendError("unauthenticated", "Sign in to search nearby medical stores.");
            }
            const rawArea = typeof data?.areaQuery === "string" ? data.areaQuery.trim() : "";
            const hasLatLng = data?.lat !== undefined && data?.lat !== null && data?.lng !== undefined && data?.lng !== null;
            if (!rawArea && !hasLatLng) {
                throw new BackendError("invalid-argument", "Provide a location name, area, PIN code, or coordinates.");
            }
            if (rawArea.length > 120) {
                throw new BackendError("invalid-argument", "Location query must be 120 characters or fewer.");
            }
            if (hasLatLng && (!Number.isFinite(Number(data.lat)) || !Number.isFinite(Number(data.lng)))) {
                throw new BackendError("invalid-argument", "Latitude and longitude must be valid numbers.");
            }
            try {
                return await searchPharmaciesDirectory({
                    areaQuery: rawArea,
                    lat: hasLatLng ? Number(data.lat) : null,
                    lng: hasLatLng ? Number(data.lng) : null
                });
            } catch (error) {
                const status = Number(error?.status || 0);
                if (status === 429 || error?.providerStatus === "RESOURCE_EXHAUSTED") {
                    throw new BackendError("resource-exhausted", error.message);
                }
                if (status === 401 || status === 403 || error?.providerStatus === "PERMISSION_DENIED") {
                    throw new BackendError("failed-precondition", error.message);
                }
                throw new BackendError("internal", error?.message || "Unable to reach the live pharmacy map directory.");
            }
        },

        async searchMedicines(authContext, data) {
            if (!authContext?.uid) {
                throw new BackendError("unauthenticated", "Sign in to search medicine information.");
            }
            const rawQuery = typeof data?.query === "string" ? data.query.trim() : "";
            const searchType = typeof data?.searchType === "string" ? data.searchType.trim() : "all";
            if (!rawQuery) {
                throw new BackendError("invalid-argument", "Provide a medicine brand name, generic name, salt, or manufacturer.");
            }
            if (rawQuery.length > 120) {
                throw new BackendError("invalid-argument", "Medicine search query must be 120 characters or fewer.");
            }
            return searchMedicinesDirectory({ query: rawQuery, searchType });
        },

        async searchSeedMarket(authContext, data) {
            if (!authContext?.uid) {
                throw new BackendError("unauthenticated", "Sign in to search nearby seed shops and prices.");
            }
            const rawArea = typeof data?.areaQuery === "string" ? data.areaQuery.trim() : "";
            const hasLatLng =
                data?.lat !== undefined && data?.lat !== null && data?.lng !== undefined && data?.lng !== null;
            if (rawArea.length > 120) {
                throw new BackendError("invalid-argument", "Location query must be 120 characters or fewer.");
            }
            if (hasLatLng && (!Number.isFinite(Number(data.lat)) || !Number.isFinite(Number(data.lng)))) {
                throw new BackendError("invalid-argument", "Latitude and longitude must be valid numbers.");
            }
            return searchSeedMarketDirectory({
                areaQuery: rawArea,
                lat: hasLatLng ? Number(data.lat) : null,
                lng: hasLatLng ? Number(data.lng) : null
            });
        },

        async searchEquipmentMarket(authContext, data) {
            if (!authContext?.uid) {
                throw new BackendError("unauthenticated", "Sign in to search agricultural equipment and nearby dealers.");
            }
            const rawArea = typeof data?.areaQuery === "string" ? data.areaQuery.trim() : "";
            const equipmentQuery = typeof data?.equipmentQuery === "string" ? data.equipmentQuery.trim() : "";
            const hasLatLng =
                data?.lat !== undefined && data?.lat !== null && data?.lng !== undefined && data?.lng !== null;
            if (rawArea.length > 120 || equipmentQuery.length > 120) {
                throw new BackendError("invalid-argument", "Search query must be 120 characters or fewer.");
            }
            if (hasLatLng && (!Number.isFinite(Number(data.lat)) || !Number.isFinite(Number(data.lng)))) {
                throw new BackendError("invalid-argument", "Latitude and longitude must be valid numbers.");
            }
            return searchEquipmentMarketDirectory({
                areaQuery: rawArea,
                lat: hasLatLng ? Number(data.lat) : null,
                lng: hasLatLng ? Number(data.lng) : null,
                equipmentQuery
            });
        }
    };

    return {
        handlers,
        broadcastCategoryPush,
        processScheduledNotifications
    };
}

module.exports = {
    BackendError,
    errorStatusCode,
    parseAllowedOrigins,
    isOriginAllowed,
    createHandlers
};
