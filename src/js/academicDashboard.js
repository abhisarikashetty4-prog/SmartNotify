import {
    collection,
    onSnapshot,
    query,
    where
} from "firebase/firestore";
import { auth, db } from "./firebase.js";
import { escapeHtml, showToast } from "./utils.js";
import { setNotificationReadState } from "./notifications.js";

const ACADEMIC_NOTIFICATION_STATE_PREFIX = "academic-";
const ACADEMIC_DATA_KEYS = ["attendance", "marks", "notifications"];

function getTimestamp(value, time = "", dateOnlyAtEnd = false) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        const date = value.toDate();
        return Number.isNaN(date.getTime()) ? null : date;
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }

    const raw = String(value);
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    const timeParts = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(time.trim());
    let hours = timeParts ? Number(timeParts[1]) : null;
    if (timeParts && timeParts[3]) {
        hours = (hours % 12) + (timeParts[3].toUpperCase() === "PM" ? 12 : 0);
    }
    if (timeParts && (hours > 23 || Number(timeParts[2]) > 59)) return null;
    const date = dateOnly
        ? new Date(
              Number(dateOnly[1]),
              Number(dateOnly[2]) - 1,
              Number(dateOnly[3]),
              timeParts ? hours : dateOnlyAtEnd ? 23 : 0,
              timeParts ? Number(timeParts[2]) : dateOnlyAtEnd ? 59 : 0,
              dateOnlyAtEnd && !timeParts ? 59 : 0,
              dateOnlyAtEnd && !timeParts ? 999 : 0
          )
        : new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatAcademicDate(value, time = "") {
    const date = getTimestamp(value, time);
    return date
        ? date.toLocaleString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
              ...(time ? { hour: "2-digit", minute: "2-digit" } : {})
          })
        : "Not specified";
}

function validRatio(numerator, denominator) {
    const value = Number(numerator);
    const total = Number(denominator);
    if (
        !Number.isFinite(value) ||
        !Number.isFinite(total) ||
        total <= 0 ||
        value < 0 ||
        value > total
    ) {
        return null;
    }
    return (value / total) * 100;
}

export function calculateAttendancePercentage(attendedClasses, totalClasses) {
    const percentage = validRatio(attendedClasses, totalClasses);
    return percentage === null ? null : Math.round(percentage * 10) / 10;
}

export function calculateOverallAttendance(records) {
    const totals = (records || []).reduce(
        (sum, record) => {
            const attended = Number(record.attendedClasses);
            const total = Number(record.totalClasses);
            if (
                Number.isFinite(attended) &&
                Number.isFinite(total) &&
                total > 0 &&
                attended >= 0 &&
                attended <= total
            ) {
                sum.attended += attended;
                sum.total += total;
            }
            return sum;
        },
        { attended: 0, total: 0 }
    );
    return totals.total
        ? {
              attendedClasses: totals.attended,
              totalClasses: totals.total,
              percentage: calculateAttendancePercentage(totals.attended, totals.total)
          }
        : null;
}

export function aggregateAttendanceBySubject(records) {
    const subjects = new Map();
    for (const record of records || []) {
        const subject = String(record.subject || "—");
        const totalClasses = Number(record.totalClasses);
        const attendedClasses = Number(record.attendedClasses);
        if (
            !Number.isFinite(totalClasses) ||
            !Number.isFinite(attendedClasses) ||
            totalClasses <= 0 ||
            attendedClasses < 0 ||
            attendedClasses > totalClasses
        ) {
            continue;
        }
        const current = subjects.get(subject) || { subject, totalClasses: 0, attendedClasses: 0 };
        current.totalClasses += totalClasses;
        current.attendedClasses += attendedClasses;
        subjects.set(subject, current);
    }
    return [...subjects.values()];
}

export function calculateMarksPercentage(marksObtained, totalMarks) {
    const percentage = validRatio(marksObtained, totalMarks);
    return percentage === null ? null : Math.round(percentage * 10) / 10;
}

export function isAiSubjectMark(mark) {
    return (
        mark?.isAiSubject === true ||
        /(^|[^a-z])ai([^a-z]|$)|artificial intelligence/i.test(String(mark?.subject || ""))
    );
}

export function academicNotificationStateId(notificationId) {
    return `${ACADEMIC_NOTIFICATION_STATE_PREFIX}${notificationId}`;
}

export function isRelevantAcademicNotification(notification, profile) {
    return Boolean(
        notification &&
        profile?.category === "Student" &&
        notification.collegeName === profile.collegeName &&
        notification.class === profile.class &&
        Number(notification.semester) === Number(profile.semester)
    );
}

function getNotificationType(item) {
    const type = String(item?.type || "announcement").toLowerCase();
    return ["assignment", "exam", "announcement"].includes(type) ? type : "announcement";
}

function getAssignmentDeadline(item) {
    return getTimestamp(item.deadline, item.deadlineTime, true);
}

function getExamDate(item) {
    return getTimestamp(item.examDate, item.examTime, true);
}

export function getUpcomingAssignments(items, now = new Date()) {
    const nowTime = now instanceof Date ? now.getTime() : Number(now);
    return (items || [])
        .filter((item) => {
            const deadline = getAssignmentDeadline(item);
            return getNotificationType(item) === "assignment" && deadline && deadline.getTime() >= nowTime;
        })
        .sort((a, b) => getAssignmentDeadline(a) - getAssignmentDeadline(b));
}

export function getUpcomingExams(items, now = new Date()) {
    const nowTime = now instanceof Date ? now.getTime() : Number(now);
    return (items || [])
        .filter((item) => {
            const examDate = getExamDate(item);
            return getNotificationType(item) === "exam" && examDate && examDate.getTime() >= nowTime;
        })
        .sort((a, b) => getExamDate(a) - getExamDate(b));
}

function emptyAcademicData() {
    return {
        attendance: [],
        marks: [],
        notifications: [],
        loaded: { attendance: false, marks: false, notifications: false },
        errors: {}
    };
}

/**
 * Subscribes only to records for the current Firebase user and their profile scope.
 * The UID is read from Firebase Auth; callers cannot supply or override it.
 */
export function subscribeStudentAcademic(profile, onData, onError = () => {}) {
    const uid = auth.currentUser?.uid;
    if (!uid || profile?.uid !== uid || profile?.category !== "Student") {
        throw new Error("A signed-in Student profile is required to load academic records.");
    }

    const result = emptyAcademicData();
    const unsubscribers = [];
    let active = true;
    const emit = () => onData({ ...result, loaded: { ...result.loaded }, errors: { ...result.errors } });

    const subscribe = (key, ref, transform = (docs) => docs) => {
        unsubscribers.push(
            onSnapshot(
                ref,
                (snapshot) => {
                    if (!active) return;
                    result[key] = transform(snapshot.docs.map((document) => ({
                        id: document.id,
                        ...document.data()
                    })));
                    result.loaded[key] = true;
                    delete result.errors[key];
                    emit();
                },
                (error) => {
                    if (!active) return;
                    console.error(`Student academic ${key} subscription failed:`, error);
                    result[key] = [];
                    result.loaded[key] = true;
                    result.errors[key] = error;
                    onError(error, key);
                    emit();
                }
            )
        );
    };

    subscribe(
        "attendance",
        query(collection(db, "attendance"), where("studentUid", "==", uid))
    );
    subscribe(
        "marks",
        query(collection(db, "marks"), where("studentUid", "==", uid))
    );

    const hasStudentScope =
        typeof profile.collegeName === "string" &&
        profile.collegeName.trim() &&
        typeof profile.class === "string" &&
        profile.class.trim() &&
        Number.isInteger(Number(profile.semester)) &&
        Number(profile.semester) >= 1 &&
        Number(profile.semester) <= 12;

    if (hasStudentScope) {
        subscribe(
            "notifications",
            query(
                collection(db, "academicNotifications"),
                where("collegeName", "==", profile.collegeName),
                where("class", "==", profile.class),
                where("semester", "==", Number(profile.semester))
            ),
            (items) => items.filter((item) => isRelevantAcademicNotification(item, profile))
        );
    } else {
        result.loaded.notifications = true;
        result.errors.notifications = new Error(
            "Your student profile is missing its college, class, or semester."
        );
        emit();
    }

    return () => {
        active = false;
        unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
}

function formatPercentage(value) {
    return value === null || value === undefined ? "—" : `${Number(value).toFixed(1)}%`;
}

function renderLoadMessage(loading, error, emptyMessage) {
    if (loading) return '<p class="academic-state">Loading your records…</p>';
    if (error) return '<p class="academic-state academic-error">Unable to load this section. Check your connection or Firestore permissions.</p>';
    return `<p class="academic-state">${emptyMessage}</p>`;
}

function renderAttendance(records, loading, error) {
    const overall = calculateOverallAttendance(records);
    const rows = records.length
        ? records.map((record) => {
              const percentage = calculateAttendancePercentage(
                  record.attendedClasses,
                  record.totalClasses
              );
              return `
                <tr>
                    <td>${escapeHtml(record.subject || "—")}</td>
                    <td>${Number(record.totalClasses) || 0}</td>
                    <td>${Number(record.attendedClasses) || 0}</td>
                    <td>${formatPercentage(percentage)}</td>
                </tr>`;
          }).join("")
        : `<tr><td colspan="4">${renderLoadMessage(loading, error, "Attendance has not been published yet.")}</td></tr>`;

    return `
        <section class="card student-academic-card">
            <div class="card-header">
                <div><h3>Attendance</h3><p class="academic-section-subtitle">Overall attendance is weighted by classes held.</p></div>
                <div class="academic-attendance-summary">
                    <strong>${formatPercentage(overall?.percentage)}</strong>
                    <span>${overall ? `${overall.attendedClasses} of ${overall.totalClasses} classes` : "No attendance records"}</span>
                </div>
            </div>
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Subject</th><th>Total Classes</th><th>Attended</th><th>Attendance</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </section>`;
}

function renderMarksTable(records, emptyMessage, loading, error) {
    if (!records.length) return renderLoadMessage(loading, error, emptyMessage);
    return `
        <div class="table-responsive">
            <table class="data-table">
                <thead><tr><th>Subject</th><th>Exam Type</th><th>Marks</th><th>Percentage</th></tr></thead>
                <tbody>
                    ${records.map((record) => `
                        <tr>
                            <td>${escapeHtml(record.subject || "—")}</td>
                            <td>${escapeHtml(record.examType || "Assessment")}</td>
                            <td>${Number(record.marksObtained) || 0} / ${Number(record.totalMarks) || 0}</td>
                            <td>${formatPercentage(calculateMarksPercentage(record.marksObtained, record.totalMarks))}</td>
                        </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

function getAcademicUnreadCount(items, readStates) {
    return (items || []).filter(
        (item) => readStates?.get(academicNotificationStateId(item.id))?.read !== true
    ).length;
}

function renderAcademicNotificationCards(items, readStates, emptyMessage = "No academic notifications yet.") {
    if (!items.length) return `<p class="academic-state">${escapeHtml(emptyMessage)}</p>`;
    return `
        <div class="academic-notification-list">
            ${items.map((item) => {
                const read = readStates?.get(academicNotificationStateId(item.id))?.read === true;
                const type = getNotificationType(item);
                const date = type === "assignment"
                    ? formatAcademicDate(item.deadline, item.deadlineTime)
                    : type === "exam"
                      ? formatAcademicDate(item.examDate, item.examTime)
                      : formatAcademicDate(item.createdAt || item.date);
                return `
                    <article class="academic-notification-card ${read ? "read" : "unread"}">
                        <div class="academic-notification-heading">
                            <span class="pill pill-topic">${escapeHtml(type)}</span>
                            <span class="pill ${read ? "pill-read" : "pill-unread"}">${read ? "Read" : "Unread"}</span>
                        </div>
                        <h4>${escapeHtml(item.title || "Academic update")}</h4>
                        <p>${escapeHtml(item.description || "")}</p>
                        ${item.subject ? `<small>Subject: ${escapeHtml(item.subject)}</small>` : ""}
                        <div class="academic-notification-footer">
                            <small>${escapeHtml(date)}</small>
                            <button type="button" class="btn btn-sm btn-outline academic-toggle-read"
                                data-notification-id="${escapeHtml(item.id)}" data-read="${read}">
                                Mark as ${read ? "Unread" : "Read"}
                            </button>
                        </div>
                    </article>`;
            }).join("")}
        </div>`;
}

function bindAcademicReadButtons(container, profile, readStates) {
    container.querySelectorAll(".academic-toggle-read").forEach((button) => {
        button.addEventListener("click", async () => {
            button.disabled = true;
            const id = academicNotificationStateId(button.dataset.notificationId);
            const nextRead = button.dataset.read !== "true";
            try {
                await setNotificationReadState(profile.uid, id, nextRead);
            } catch (error) {
                console.error("Academic notification read state update failed:", error);
                showToast("Could not update academic notification status.", "error");
                button.disabled = false;
            }
        });
    });
}

function renderUpcomingAssignments(items, loading, error, now) {
    const assignments = getUpcomingAssignments(items, now);
    if (!assignments.length) {
        return renderLoadMessage(loading, error, "No upcoming assignments.");
    }
    return `
        <div class="academic-upcoming-list">
            ${assignments.map((item) => {
                const deadline = getAssignmentDeadline(item);
                const status = item.status || (deadline.getTime() < now.getTime() ? "Past due" : "Upcoming");
                return `
                    <article class="academic-upcoming-card">
                        <div class="academic-notification-heading">
                            <span class="pill pill-topic">${escapeHtml(item.subject || "General")}</span>
                            <span class="pill ${String(status).toLowerCase().includes("overdue") || String(status).toLowerCase().includes("past") ? "pill-high" : "pill-active"}">${escapeHtml(status)}</span>
                        </div>
                        <h4>${escapeHtml(item.title || "Assignment")}</h4>
                        <p>${escapeHtml(item.description || "")}</p>
                        <small>Assigned: ${escapeHtml(formatAcademicDate(item.assignedAt || item.assignedDate))}</small>
                        <small>Deadline: ${escapeHtml(formatAcademicDate(item.deadline, item.deadlineTime))}</small>
                    </article>`;
            }).join("")}
        </div>`;
}

function renderUpcomingExams(items, loading, error, now) {
    const exams = getUpcomingExams(items, now);
    if (!exams.length) return renderLoadMessage(loading, error, "No upcoming exams.");
    return `
        <div class="academic-upcoming-list">
            ${exams.map((item) => `
                <article class="academic-upcoming-card">
                    <div class="academic-notification-heading">
                        <span class="pill pill-topic">${escapeHtml(item.subject || "General")}</span>
                        <span class="pill pill-high">${escapeHtml(item.examType || "Exam")}</span>
                    </div>
                    <h4>${escapeHtml(item.title || "Exam")}</h4>
                    <p>${escapeHtml(item.description || item.instructions || "")}</p>
                    ${item.instructions && item.instructions !== item.description ? `<small>Instructions: ${escapeHtml(item.instructions)}</small>` : ""}
                    <small>Date &amp; time: ${escapeHtml(formatAcademicDate(item.examDate, item.examTime))}</small>
                </article>`).join("")}
        </div>`;
}

export function isTimetableNotification(item) {
    if (!item) return false;
    const topic = String(item.topic || "").toLowerCase();
    const title = String(item.title || "").toLowerCase();
    const type = String(item.type || "").toLowerCase();
    return type === "timetable" || topic.includes("timetable") || /\btimetable\b/.test(title);
}

function renderStudentCategoryNotificationCards(items, readStates, emptyMessage) {
    if (!items.length) return `<p class="academic-state">${escapeHtml(emptyMessage)}</p>`;
    return `
        <div class="academic-notification-list">
            ${items.map((item) => {
                const read = readStates?.get(item.id)?.read === true;
                const priority = item.priority || "Medium";
                const when = item.notifyDate ? `${item.notifyDate}${item.notifyTime ? ` ${item.notifyTime}` : ""}` : formatAcademicDate(item.createdAt);
                return `
                    <article class="academic-notification-card ${read ? "read" : "unread"}">
                        <div class="academic-notification-heading">
                            <span class="pill pill-topic">${escapeHtml(item.topic || "Student Notice")}</span>
                            <span class="pill pill-${priority.toLowerCase()}">${escapeHtml(priority)}</span>
                            <span class="pill ${read ? "pill-read" : "pill-unread"}">${read ? "Read" : "Unread"}</span>
                        </div>
                        <h4>${escapeHtml(item.title || "Student Notification")}</h4>
                        <p>${escapeHtml(item.message || item.description || "")}</p>
                        <div class="academic-notification-footer">
                            <small>${escapeHtml(when)}</small>
                            <button type="button" class="btn btn-sm btn-outline student-cat-toggle-read"
                                data-notification-id="${escapeHtml(item.id)}" data-read="${read}">
                                Mark as ${read ? "Unread" : "Read"}
                            </button>
                        </div>
                    </article>`;
            }).join("")}
        </div>`;
}

export function renderStudentAcademicDashboard(container, profile, academic, readStates = new Map(), now = new Date(), studentNotifications = []) {
    const data = academic || emptyAcademicData();
    const attendance = data.attendance || [];
    const subjectAttendance = aggregateAttendanceBySubject(attendance);
    const marks = data.marks || [];
    const notifications = data.notifications || [];
    const categoryStudentNotices = (studentNotifications || []).filter(
        (item) => item && item.category === "Student" && (!item.status || item.status === "Sent")
    );
    const timetableNotices = [
        ...categoryStudentNotices.filter(isTimetableNotification),
        ...notifications.filter(isTimetableNotification)
    ];
    const generalStudentNotices = categoryStudentNotices.filter((item) => !isTimetableNotification(item));
    const aiMarks = marks.filter(isAiSubjectMark);
    const otherMarks = marks.filter((mark) => !isAiSubjectMark(mark));
    const academicUnread = getAcademicUnreadCount(notifications, readStates);
    const categoryUnread = categoryStudentNotices.filter((item) => readStates?.get(item.id)?.read !== true).length;
    const unreadCount = academicUnread + categoryUnread;
    const announcements = notifications.filter((item) => getNotificationType(item) === "announcement" && !isTimetableNotification(item));
    const overall = calculateOverallAttendance(attendance);

    container.innerHTML = `
        <div class="student-dashboard">
            <section class="student-dashboard-hero">
                <div>
                    <span class="student-dashboard-eyebrow">PERSONAL STUDENT DASHBOARD</span>
                    <h3>Welcome, ${escapeHtml(profile.name || "Student")}</h3>
                    <p>Your academic records and updates for your authenticated student account.</p>
                </div>
                <div class="student-identity-grid">
                    <div><span>College</span><strong>${escapeHtml(profile.collegeName || "—")}</strong></div>
                    <div><span>USN / Student ID</span><strong>${escapeHtml(profile.studentId || "—")}</strong></div>
                    <div><span>Class</span><strong>${escapeHtml(profile.class || "—")}</strong></div>
                    <div><span>Semester</span><strong>${escapeHtml(profile.semester ?? "—")}</strong></div>
                </div>
            </section>

            <div class="kpi-grid-4 student-academic-kpis">
                <div class="stat-card navy"><div class="stat-label">Overall Attendance</div><div class="stat-value">${formatPercentage(overall?.percentage)}</div><div class="stat-foot">${overall ? `${overall.attendedClasses} / ${overall.totalClasses} classes` : "Awaiting records"}</div></div>
                <div class="stat-card cyan"><div class="stat-label">Subjects Tracked</div><div class="stat-value">${subjectAttendance.length}</div><div class="stat-foot">Attendance by subject</div></div>
                <div class="stat-card green"><div class="stat-label">AI Subject Marks</div><div class="stat-value">${aiMarks.length}</div><div class="stat-foot">Published assessments</div></div>
                <div class="stat-card amber"><div class="stat-label">Unread Student Updates</div><div class="stat-value">${unreadCount}</div><div class="stat-foot">Academic &amp; category alerts</div></div>
            </div>

            ${renderAttendance(subjectAttendance, !data.loaded.attendance, data.errors.attendance)}

            <div class="charts-grid student-marks-grid">
                <section class="card student-academic-card">
                    <div class="card-header"><div><h3>AI Subject Marks</h3><p class="academic-section-subtitle">Artificial Intelligence assessments.</p></div></div>
                    ${renderMarksTable(aiMarks, "No AI subject marks have been published.", !data.loaded.marks, data.errors.marks)}
                </section>
                <section class="card student-academic-card">
                    <div class="card-header"><div><h3>Subject-wise Marks</h3><p class="academic-section-subtitle">Published marks for your subjects.</p></div></div>
                    ${renderMarksTable(otherMarks, "No other subject marks have been published.", !data.loaded.marks, data.errors.marks)}
                </section>
            </div>

            <div class="charts-grid student-upcoming-grid">
                <section class="card student-academic-card">
                    <div class="card-header"><div><h3>Upcoming Assignments</h3><p class="academic-section-subtitle">Deadlines for your class and semester.</p></div></div>
                    ${renderUpcomingAssignments(notifications, !data.loaded.notifications, data.errors.notifications, now)}
                </section>
                <section class="card student-academic-card">
                    <div class="card-header"><div><h3>Upcoming Exams</h3><p class="academic-section-subtitle">Exam schedule and instructions.</p></div></div>
                    ${renderUpcomingExams(notifications, !data.loaded.notifications, data.errors.notifications, now)}
                </section>
            </div>

            <div class="charts-grid">
                <section class="card student-academic-card">
                    <div class="card-header">
                        <div><h3>Timetable Notifications</h3><p class="academic-section-subtitle">Class schedule and college timetable updates.</p></div>
                    </div>
                    ${renderStudentCategoryNotificationCards(
                        timetableNotices,
                        readStates,
                        "No timetable notifications have been published yet."
                    )}
                </section>

                <section class="card student-academic-card">
                    <div class="card-header">
                        <div><h3>Student Notifications</h3><p class="academic-section-subtitle">Important college notices and holiday announcements.</p></div>
                    </div>
                    ${renderStudentCategoryNotificationCards(
                        generalStudentNotices,
                        readStates,
                        "No Student category notifications published yet."
                    )}
                </section>
            </div>

            <section class="card student-academic-card">
                <div class="card-header">
                    <div><h3>Academic Notifications</h3><p class="academic-section-subtitle">Only updates for your college, class, and semester.</p></div>
                    <span class="pill ${academicUnread ? "pill-unread" : "pill-active"}">${academicUnread} unread</span>
                </div>
                ${!data.loaded.notifications
                    ? renderLoadMessage(true, null, "")
                    : data.errors.notifications
                      ? renderLoadMessage(false, data.errors.notifications, "")
                      : renderAcademicNotificationCards(
                            announcements,
                            readStates,
                            "No college announcements yet."
                        )}
            </section>
        </div>`;

    bindAcademicReadButtons(container, profile, readStates);
    container.querySelectorAll(".student-cat-toggle-read").forEach((button) => {
        button.addEventListener("click", async () => {
            button.disabled = true;
            const id = button.dataset.notificationId;
            const nextRead = button.dataset.read !== "true";
            try {
                await setNotificationReadState(profile.uid, id, nextRead);
            } catch (error) {
                console.error("Student notification read state update failed:", error);
                showToast("Could not update notification status.", "error");
                button.disabled = false;
            }
        });
    });
}

export function renderStudentAcademicHistory(container, profile, academic, readStates = new Map()) {
    const data = academic || emptyAcademicData();
    const notifications = [...(data.notifications || [])].sort((a, b) => {
        const aDate = getTimestamp(a.createdAt || a.deadline || a.examDate)?.getTime() || 0;
        const bDate = getTimestamp(b.createdAt || b.deadline || b.examDate)?.getTime() || 0;
        return bDate - aDate;
    });
    const unreadCount = getAcademicUnreadCount(notifications, readStates);

    container.innerHTML = `
        <section class="card student-academic-card">
            <div class="card-header">
                <div><h3>Academic Notification History</h3><p class="academic-section-subtitle">${escapeHtml(profile.collegeName || "College")} · ${escapeHtml(profile.class || "Class")} · Semester ${escapeHtml(profile.semester ?? "—")}</p></div>
                <span class="pill ${unreadCount ? "pill-unread" : "pill-active"}">${unreadCount} unread</span>
            </div>
            ${!data.loaded.notifications
                ? renderLoadMessage(true, null, "")
                : data.errors.notifications
                  ? renderLoadMessage(false, data.errors.notifications, "")
                  : renderAcademicNotificationCards(notifications, readStates)}
        </section>`;
    bindAcademicReadButtons(container, profile, readStates);
}
