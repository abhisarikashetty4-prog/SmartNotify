import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    serverTimestamp,
    updateDoc,
    where
} from "firebase/firestore";
import { auth, db } from "./firebase.js";
import { callBackend } from "./api.js";
import { escapeHtml, showToast, confirmModal } from "./utils.js";

const workspace = {
    uid: null,
    attendance: {},
    marks: {},
    assignmentNotice: {},
    examNotice: {}
};

function resetWorkspace(uid) {
    if (workspace.uid === uid) return;
    workspace.uid = uid;
    workspace.attendance = {};
    workspace.marks = {};
    workspace.assignmentNotice = {};
    workspace.examNotice = {};
}

function callable(name, payload) {
    return callBackend(name, payload).then((response) => response.data);
}

function getAssignment(assignments, id) {
    return (assignments || []).find((assignment) => assignment.id === id) || null;
}

function getSubjects(assignment, aiOnly = false) {
    const subjects = Array.isArray(assignment?.subjects) ? assignment.subjects : [];
    return aiOnly
        ? subjects.filter((subject) => /(^|[^a-z])ai([^a-z]|$)|artificial intelligence/i.test(String(subject)))
        : subjects;
}

function assignmentLabel(assignment) {
    return `${assignment.className} · Semester ${assignment.semester}`;
}

function assignmentOptions(assignments, selectedId) {
    return assignments.map((assignment) => `
        <option value="${escapeHtml(assignment.id)}" ${assignment.id === selectedId ? "selected" : ""}>
            ${escapeHtml(assignmentLabel(assignment))}
        </option>
    `).join("");
}

function subjectOptions(subjects, selectedSubject) {
    return subjects.map((subject) => `
        <option value="${escapeHtml(subject)}" ${subject === selectedSubject ? "selected" : ""}>
            ${escapeHtml(subject)}
        </option>
    `).join("");
}

function localDateInput() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function timestampMillis(value) {
    if (value?.toMillis) return value.toMillis();
    if (value instanceof Date) return value.getTime();
    const parsed = new Date(value || "").getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
}

export function subscribeTeacherDashboard(profile, onData, onError = () => {}) {
    const uid = auth.currentUser?.uid;
    if (!uid || profile?.uid !== uid) {
        throw new Error("Teacher data must be loaded for the currently authenticated Firebase user.");
    }
    resetWorkspace(uid);

    let teacherProfile = null;
    let assignments = [];
    let profileLoaded = false;
    let assignmentsLoaded = false;
    let totalStudents = 0;
    let streamError = null;
    let summaryRequest = 0;
    const noticeItemsByAssignment = new Map();
    const noticeUnsubscribers = new Map();
    const subscriptions = [];

    const emit = () => {
        const academicNotifications = [...noticeItemsByAssignment.values()]
            .flat()
            .sort((a, b) => timestampMillis(b.createdAt?.toDate?.() || b.createdAt) -
                timestampMillis(a.createdAt?.toDate?.() || a.createdAt));
        onData({
            profile: teacherProfile,
            assignments,
            academicNotifications,
            totalStudents,
            loading: !profileLoaded || !assignmentsLoaded,
            error: streamError
        });
    };

    function syncNotificationSubscriptions() {
        const assignmentSignatures = new Map(
            assignments
                .filter((assignment) => Array.isArray(assignment.subjects) && assignment.subjects.length > 0)
                .map((assignment) => [assignment.id, `${assignment.id}:${assignment.subjects.join("|")}`])
        );
        for (const [assignmentId, entry] of noticeUnsubscribers) {
            if (assignmentSignatures.get(assignmentId) !== entry.signature) {
                entry.unsubscribe();
                noticeUnsubscribers.delete(assignmentId);
                noticeItemsByAssignment.delete(assignmentId);
            }
        }

        for (const assignment of assignments) {
            if (!Array.isArray(assignment.subjects) || assignment.subjects.length === 0) continue;
            const signature = assignmentSignatures.get(assignment.id);
            if (noticeUnsubscribers.has(assignment.id)) continue;
            const noticeQuery = query(
                collection(db, "academicNotifications"),
                where("assignmentId", "==", assignment.id),
                where("teacherUid", "==", uid),
                where("collegeName", "==", assignment.collegeName),
                where("class", "==", assignment.className),
                where("semester", "==", assignment.semester),
                where("subject", "in", assignment.subjects)
            );
            const unsubscribe = onSnapshot(
                noticeQuery,
                (snapshot) => {
                    noticeItemsByAssignment.set(
                        assignment.id,
                        snapshot.docs.map((notice) => ({ id: notice.id, ...notice.data() }))
                    );
                    emit();
                },
                (error) => {
                    streamError = error;
                    onError(error);
                    emit();
                }
            );
            noticeUnsubscribers.set(assignment.id, { signature, unsubscribe });
        }
    }

    subscriptions.push(onSnapshot(
        doc(db, "teachers", uid),
        (snapshot) => {
            if (!snapshot.exists()) {
                streamError = new Error("The verified Teacher profile is unavailable.");
                onError(streamError);
            } else {
                teacherProfile = { uid, ...snapshot.data() };
                streamError = null;
            }
            profileLoaded = true;
            emit();
        },
        (error) => {
            streamError = error;
            onError(error);
            profileLoaded = true;
            emit();
        }
    ));

    subscriptions.push(onSnapshot(
        collection(db, "teachers", uid, "assignments"),
        (snapshot) => {
            assignments = snapshot.docs
                .map((assignment) => ({ id: assignment.id, ...assignment.data() }))
                .sort((a, b) => assignmentLabel(a).localeCompare(assignmentLabel(b)));
            assignmentsLoaded = true;
            syncNotificationSubscriptions();
            emit();

            const requestNumber = ++summaryRequest;
            callable("getTeacherDashboardSummary")
                .then((result) => {
                    if (requestNumber !== summaryRequest) return;
                    totalStudents = Number(result.totalStudents) || 0;
                    streamError = null;
                    emit();
                })
                .catch((error) => {
                    if (requestNumber !== summaryRequest) return;
                    streamError = error;
                    onError(error);
                    emit();
                });
        },
        (error) => {
            streamError = error;
            onError(error);
            assignmentsLoaded = true;
            emit();
        }
    ));

    return () => {
        subscriptions.forEach((unsubscribe) => unsubscribe());
        noticeUnsubscribers.forEach((entry) => entry.unsubscribe());
        noticeUnsubscribers.clear();
        noticeItemsByAssignment.clear();
    };
}

function renderTeacherState(container, data) {
    if (data.loading) {
        container.innerHTML = `<section class="card"><p class="teacher-state">Loading your authorized Teacher profile and assignments…</p></section>`;
        return true;
    }
    if (data.error && !data.profile) {
        container.innerHTML = `<section class="card"><p class="teacher-state teacher-error">${escapeHtml(data.error.message || "Teacher data could not be loaded.")}</p></section>`;
        return true;
    }
    return false;
}

export function renderTeacherDashboard(container, data, userProfile) {
    if (renderTeacherState(container, data)) return;
    const profile = data.profile || {};
    const assignments = data.assignments || [];
    const classes = [...new Set(assignments.map((assignment) => assignmentLabel(assignment)))];
    const subjects = [...new Set(assignments.flatMap((assignment) => assignment.subjects || []))];
    const semesters = [...new Set(assignments.map((assignment) => assignment.semester))].sort((a, b) => a - b);
    const notices = data.academicNotifications || [];

    container.innerHTML = `
        <div class="teacher-workspace">
            <section class="teacher-hero">
                <div>
                    <span class="student-dashboard-eyebrow">AUTHORIZED TEACHER WORKSPACE</span>
                    <h3>Welcome, ${escapeHtml(profile.name || userProfile?.name || "Teacher")}</h3>
                    <p>Manage academic work only for your provisioned classes and subjects.</p>
                </div>
                <div class="teacher-hero-college">${escapeHtml(profile.collegeName || userProfile?.collegeName || "College not set")}</div>
            </section>

            <div class="kpi-grid-4 teacher-kpis">
                <div class="stat-card navy"><div class="stat-label">Assigned Classes</div><div class="stat-value">${classes.length}</div><div class="stat-foot">${semesters.length ? `Semesters ${semesters.map(escapeHtml).join(", ")}` : "No class assignments"}</div></div>
                <div class="stat-card cyan"><div class="stat-label">Assigned Subjects</div><div class="stat-value">${subjects.length}</div><div class="stat-foot">Provisioned by an Admin</div></div>
                <div class="stat-card green"><div class="stat-label">Students in Scope</div><div class="stat-value">${Number(data.totalStudents) || 0}</div><div class="stat-foot">Unique students in your classes</div></div>
                <div class="stat-card amber"><div class="stat-label">Published Academic Notices</div><div class="stat-value">${notices.length}</div><div class="stat-foot">Assignments and exams</div></div>
            </div>

            <div class="charts-grid teacher-info-grid">
                <section class="card teacher-card">
                    <div class="card-header"><div><h3>Your Assigned Classes</h3><p class="academic-section-subtitle">These scopes are enforced by Firebase backend permissions.</p></div></div>
                    ${classes.length ? `<div class="teacher-chip-list">${classes.map((item) => `<span class="teacher-chip">${escapeHtml(item)}</span>`).join("")}</div>` : `<p class="teacher-state">No classes have been assigned. Ask an Admin to update your Teacher account.</p>`}
                </section>
                <section class="card teacher-card">
                    <div class="card-header"><div><h3>Your Subjects</h3><p class="academic-section-subtitle">Subjects permitted for attendance, marks, and academic notices.</p></div></div>
                    ${subjects.length ? `<div class="teacher-chip-list">${subjects.map((item) => `<span class="teacher-chip">${escapeHtml(item)}</span>`).join("")}</div>` : `<p class="teacher-state">No subjects have been assigned.</p>`}
                </section>
            </div>

            <section class="card teacher-card">
                <div class="card-header"><div><h3>Teaching Assignments</h3><p class="academic-section-subtitle">Class, semester, and subject mapping authorized for this account.</p></div></div>
                ${assignments.length ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Class</th><th>Semester</th><th>Assigned Subjects</th></tr></thead><tbody>${assignments.map((assignment) => `<tr><td>${escapeHtml(assignment.className)}</td><td>${escapeHtml(assignment.semester)}</td><td>${escapeHtml((assignment.subjects || []).join(", "))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="teacher-state">No teaching assignments are configured for this account.</p>`}
            </section>
            ${data.error ? `<p class="teacher-state teacher-error">${escapeHtml(data.error.message || "Some Teacher dashboard data could not be refreshed.")}</p>` : ""}
        </div>`;
}

function renderRosterRows(students, mode, totalMarks = 100) {
    if (!students.length) {
        return `<tr><td colspan="${mode === "attendance" ? 6 : 4}">Load the assigned class roster to begin.</td></tr>`;
    }
    if (mode === "attendance") {
        return students.map((student) => {
            const total = Number(student.totalClasses) || 0;
            const attended = Number(student.attendedClasses) || 0;
            const percentage = total > 0 ? `${Math.round((attended / total) * 1000) / 10}%` : "—";
            return `<tr>
                <td>${escapeHtml(student.name)}</td>
                <td>${escapeHtml(student.studentId || "—")}</td>
                <td>${total}</td>
                <td>${attended}</td>
                <td>${percentage}</td>
                <td><select class="teacher-attendance-status" data-uid="${escapeHtml(student.uid)}" aria-label="Attendance for ${escapeHtml(student.name)}" required>
                    <option value="" ${!["Present", "Absent"].includes(student.attendanceStatus) ? "selected" : ""}>Select</option>
                    <option value="Present" ${student.attendanceStatus === "Present" ? "selected" : ""}>Present</option>
                    <option value="Absent" ${student.attendanceStatus === "Absent" ? "selected" : ""}>Absent</option>
                </select></td>
            </tr>`;
        }).join("");
    }
    return students.map((student) => `<tr>
        <td>${escapeHtml(student.name)}</td>
        <td>${escapeHtml(student.studentId || "—")}</td>
        <td><input class="teacher-mark-input" data-uid="${escapeHtml(student.uid)}" type="number" min="0" max="${Number(totalMarks) || 1}" step="0.1" value="${student.marksObtained ?? ""}" aria-label="Marks for ${escapeHtml(student.name)}"></td>
        <td>${student.totalMarks == null ? Number(totalMarks) || 0 : Number(student.totalMarks)}</td>
    </tr>`).join("");
}

function renderClassSubjectFields(data, state, aiOnly = false) {
    const selectedAssignment = getAssignment(data.assignments, state.assignmentId) || data.assignments?.[0] || null;
    const subjects = getSubjects(selectedAssignment, aiOnly);
    if (!state.assignmentId && selectedAssignment) state.assignmentId = selectedAssignment.id;
    if (!subjects.includes(state.subject)) state.subject = subjects[0] || "";
    return {
        assignment: selectedAssignment,
        subjects,
        html: `
            <div class="form-grid-2">
                <div class="form-group">
                    <label>Assigned Class &amp; Semester</label>
                    <select class="teacher-assignment-select" ${data.assignments?.length ? "" : "disabled"}>
                        ${assignmentOptions(data.assignments || [], selectedAssignment?.id)}
                    </select>
                </div>
                <div class="form-group">
                    <label>Assigned Subject</label>
                    <select class="teacher-subject-select" ${subjects.length ? "" : "disabled"}>
                        ${subjectOptions(subjects, state.subject)}
                    </select>
                </div>
            </div>`
    };
}

export function renderTeacherAttendance(container, data) {
    if (renderTeacherState(container, data)) return;
    const state = workspace.attendance;
    if (!state.assignmentId && data.assignments?.length) state.assignmentId = data.assignments[0].id;
    if (!state.date) state.date = localDateInput();
    const fields = renderClassSubjectFields(data, state);

    container.innerHTML = `
        <div class="teacher-workspace">
            <section class="card teacher-card">
                <div class="card-header"><div><h3>Attendance Management</h3><p class="academic-section-subtitle">Existing entries for the same student, subject, and date are updated instead of duplicated.</p></div></div>
                ${data.assignments?.length ? `
                    <form id="teacherAttendanceForm">
                        ${fields.html}
                        <div class="teacher-toolbar">
                            <div class="form-group"><label for="teacherAttendanceDate">Attendance Date</label><input id="teacherAttendanceDate" type="date" required value="${escapeHtml(state.date)}"></div>
                            <button class="btn btn-outline" type="button" id="loadAttendanceRoster" ${fields.subjects.length ? "" : "disabled"}>${state.loading ? "Loading…" : "Load Students"}</button>
                        </div>
                        ${state.error ? `<p class="teacher-state teacher-error">${escapeHtml(state.error)}</p>` : ""}
                        <div class="table-responsive">
                            <table class="data-table"><thead><tr><th>Student</th><th>USN</th><th>Total Classes</th><th>Attended</th><th>Attendance</th><th>Today</th></tr></thead>
                            <tbody>${renderRosterRows(state.students || [], "attendance")}</tbody></table>
                        </div>
                        ${(state.students || []).length ? `<div class="teacher-form-actions"><button class="btn btn-primary" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "Saving…" : "Save Attendance"}</button></div>` : ""}
                    </form>
                ` : `<p class="teacher-state">No class assignments are available for this account.</p>`}
            </section>
        </div>`;

    const form = container.querySelector("#teacherAttendanceForm");
    form?.querySelector(".teacher-assignment-select")?.addEventListener("change", (event) => {
        state.assignmentId = event.target.value;
        state.subject = "";
        state.students = [];
        state.error = "";
        renderTeacherAttendance(container, data);
    });
    form?.querySelector(".teacher-subject-select")?.addEventListener("change", (event) => {
        state.subject = event.target.value;
        state.students = [];
    });
    form?.querySelector("#teacherAttendanceDate")?.addEventListener("change", (event) => {
        state.date = event.target.value;
        state.students = [];
    });
    form?.querySelector("#loadAttendanceRoster")?.addEventListener("click", async () => {
        state.date = form.querySelector("#teacherAttendanceDate").value;
        if (!state.assignmentId || !state.subject || !state.date) {
            showToast("Select an assigned class, subject, and date.", "warning");
            return;
        }
        state.loading = true;
        state.error = "";
        renderTeacherAttendance(container, data);
        try {
            const result = await callable("getTeacherClassRoster", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                attendanceDate: state.date
            });
            state.students = result.students || [];
        } catch (error) {
            state.error = error.message || "The assigned class roster could not be loaded.";
            showToast(state.error, "error");
        } finally {
            state.loading = false;
            renderTeacherAttendance(container, data);
        }
    });
    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const entries = [...form.querySelectorAll(".teacher-attendance-status")].map((select) => ({
            studentUid: select.dataset.uid,
            status: select.value
        }));
        if (entries.some((entry) => !entry.status)) {
            showToast("Choose Present or Absent for every student before saving.", "warning");
            return;
        }
        state.saving = true;
        state.error = "";
        renderTeacherAttendance(container, data);
        try {
            const result = await callable("saveTeacherAttendance", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                date: state.date,
                entries
            });
            showToast(`Attendance saved for ${result.saved} student(s).`, "success");
            const roster = await callable("getTeacherClassRoster", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                attendanceDate: state.date
            });
            state.students = roster.students || [];
        } catch (error) {
            state.error = error.message || "Attendance could not be saved.";
            showToast(state.error, "error");
        } finally {
            state.saving = false;
            renderTeacherAttendance(container, data);
        }
    });
}

export function renderTeacherMarks(container, data) {
    if (renderTeacherState(container, data)) return;
    const state = workspace.marks;
    if (!state.assignmentId && data.assignments?.length) state.assignmentId = data.assignments[0].id;
    if (!state.examType) state.examType = "Internal Assessment";
    if (!state.totalMarks) state.totalMarks = "100";
    const fields = renderClassSubjectFields(data, state, true);

    container.innerHTML = `
        <div class="teacher-workspace">
            <section class="card teacher-card">
                <div class="card-header"><div><h3>AI Subject Marks</h3><p class="academic-section-subtitle">Only assigned AI subjects can be managed here. Saving the same exam type updates existing marks.</p></div></div>
                ${data.assignments?.length ? fields.subjects.length ? `
                    <form id="teacherMarksForm">
                        ${fields.html}
                        <div class="form-grid-2">
                            <div class="form-group"><label for="teacherExamType">Exam Type</label><input id="teacherExamType" required maxlength="80" value="${escapeHtml(state.examType)}" placeholder="Internal Assessment"></div>
                            <div class="form-group"><label for="teacherTotalMarks">Total Marks</label><input id="teacherTotalMarks" type="number" min="0.1" step="0.1" required value="${escapeHtml(state.totalMarks)}"></div>
                        </div>
                        <div class="teacher-toolbar">
                            <span class="academic-section-subtitle">Marks obtained must be between zero and the total marks.</span>
                            <button class="btn btn-outline" type="button" id="loadMarksRoster" ${state.loading ? "disabled" : ""}>${state.loading ? "Loading…" : "Load Students"}</button>
                        </div>
                        ${state.error ? `<p class="teacher-state teacher-error">${escapeHtml(state.error)}</p>` : ""}
                        <div class="table-responsive"><table class="data-table"><thead><tr><th>Student</th><th>USN</th><th>Marks Obtained</th><th>Total Marks</th></tr></thead><tbody>${renderRosterRows(state.students || [], "marks", state.totalMarks)}</tbody></table></div>
                        ${(state.students || []).length ? `<div class="teacher-form-actions"><button class="btn btn-primary" type="submit" ${state.saving ? "disabled" : ""}>${state.saving ? "Saving…" : "Save Marks"}</button></div>` : ""}
                    </form>
                ` : `<p class="teacher-state">No AI subject is assigned to your classes. Ask an Admin to assign an AI subject before entering marks.</p>` : `<p class="teacher-state">No teaching assignments are available for this account.</p>`}
            </section>
        </div>`;

    const form = container.querySelector("#teacherMarksForm");
    form?.querySelector(".teacher-assignment-select")?.addEventListener("change", (event) => {
        state.assignmentId = event.target.value;
        state.subject = "";
        state.students = [];
        renderTeacherMarks(container, data);
    });
    form?.querySelector(".teacher-subject-select")?.addEventListener("change", (event) => {
        state.subject = event.target.value;
        state.students = [];
    });
    form?.querySelector("#teacherExamType")?.addEventListener("input", (event) => {
        state.examType = event.target.value;
        state.students = [];
    });
    form?.querySelector("#teacherTotalMarks")?.addEventListener("input", (event) => {
        state.totalMarks = event.target.value;
        form.querySelectorAll(".teacher-mark-input").forEach((input) => {
            input.max = state.totalMarks || "1";
        });
    });
    form?.querySelector("#loadMarksRoster")?.addEventListener("click", async () => {
        state.examType = form.querySelector("#teacherExamType").value.trim();
        state.totalMarks = form.querySelector("#teacherTotalMarks").value;
        if (!state.assignmentId || !state.subject || !state.examType || Number(state.totalMarks) <= 0) {
            showToast("Select an assigned class and AI subject, exam type, and total marks.", "warning");
            return;
        }
        state.loading = true;
        state.error = "";
        renderTeacherMarks(container, data);
        try {
            const result = await callable("getTeacherClassRoster", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                examType: state.examType
            });
            state.students = result.students || [];
        } catch (error) {
            state.error = error.message || "The assigned class roster could not be loaded.";
            showToast(state.error, "error");
        } finally {
            state.loading = false;
            renderTeacherMarks(container, data);
        }
    });
    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        state.examType = form.querySelector("#teacherExamType").value.trim();
        state.totalMarks = form.querySelector("#teacherTotalMarks").value;
        const entries = [...form.querySelectorAll(".teacher-mark-input")]
            .filter((input) => input.value !== "")
            .map((input) => ({ studentUid: input.dataset.uid, marksObtained: Number(input.value) }));
        if (!entries.length) {
            showToast("Enter marks for at least one student.", "warning");
            return;
        }
        state.saving = true;
        state.error = "";
        renderTeacherMarks(container, data);
        try {
            const result = await callable("saveTeacherMarks", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                examType: state.examType,
                totalMarks: Number(state.totalMarks),
                entries
            });
            showToast(`Marks saved for ${result.saved} student(s).`, "success");
            const roster = await callable("getTeacherClassRoster", {
                assignmentId: state.assignmentId,
                subject: state.subject,
                examType: state.examType
            });
            state.students = roster.students || [];
        } catch (error) {
            state.error = error.message || "Marks could not be saved. Check that no mark exceeds the total.";
            showToast(state.error, "error");
        } finally {
            state.saving = false;
            renderTeacherMarks(container, data);
        }
    });
}

function renderNoticeCards(notices, type, state) {
    const items = (notices || []).filter((item) => item.type === type);
    if (!items.length) return `<p class="teacher-state">No ${type === "assignment" ? "assignments" : "exam notices"} have been published yet.</p>`;
    return `<div class="teacher-notice-list">${items.map((item) => `
        <article class="teacher-notice-card">
            <div class="teacher-notice-heading">
                <div><span class="teacher-chip">${escapeHtml(item.subject)}</span> <span class="teacher-chip">${escapeHtml(item.class)} · Semester ${escapeHtml(item.semester)}</span></div>
                <span class="pill ${item.priority === "High" ? "pill-high" : item.priority === "Low" ? "pill-read" : "pill-active"}">${escapeHtml(item.priority || "Medium")} Priority</span>
            </div>
            <h4>${escapeHtml(item.title)}</h4>
            <p>${escapeHtml(item.description || item.instructions || "")}</p>
            <small>${type === "assignment" ? `Deadline: ${escapeHtml(item.deadline || "—")} ${escapeHtml(item.deadlineTime || "")}` : `Exam: ${escapeHtml(item.examDate || "—")} ${escapeHtml(item.examTime || "")} · ${escapeHtml(item.examType || "Exam")}`}</small>
            <div class="teacher-form-actions">
                <button class="btn btn-sm btn-outline teacher-edit-notice" type="button" data-id="${escapeHtml(item.id)}">Edit</button>
                <button class="btn btn-sm btn-danger teacher-delete-notice" type="button" data-id="${escapeHtml(item.id)}">Delete</button>
            </div>
        </article>`).join("")}</div>`;
}

export function renderTeacherAcademicNotifications(container, data, type) {
    if (renderTeacherState(container, data)) return;
    const isAssignment = type === "assignment";
    const workspaceKey = isAssignment ? "assignmentNotice" : "examNotice";
    const state = workspace[workspaceKey];
    if (!state.assignmentId && data.assignments?.length) state.assignmentId = data.assignments[0].id;
    const selectedAssignment = getAssignment(data.assignments, state.assignmentId) || data.assignments?.[0] || null;
    if (selectedAssignment) state.assignmentId = selectedAssignment.id;
    const subjects = getSubjects(selectedAssignment);
    if (!subjects.includes(state.subject)) state.subject = subjects[0] || "";
    const edit = state.editId
        ? (data.academicNotifications || []).find((item) => item.id === state.editId && item.type === type)
        : null;

    container.innerHTML = `
        <div class="teacher-workspace">
            <section class="card teacher-card">
                <div class="card-header"><div><h3>${isAssignment ? "Create or Update Assignment" : "Publish Exam Notice"}</h3><p class="academic-section-subtitle">Recipients are scoped to this assigned college, class, and semester.</p></div></div>
                ${data.assignments?.length ? `
                    <form id="teacherNoticeForm">
                        <div class="form-grid-2">
                            <div class="form-group"><label>Assigned Class &amp; Semester</label><select class="teacher-assignment-select">${assignmentOptions(data.assignments, state.assignmentId)}</select></div>
                            <div class="form-group"><label>Assigned Subject</label><select class="teacher-subject-select">${subjectOptions(subjects, state.subject)}</select></div>
                        </div>
                        <div class="form-grid-2">
                            <div class="form-group"><label for="teacherNoticeTitle">${isAssignment ? "Assignment Title" : "Exam Name"}</label><input id="teacherNoticeTitle" required maxlength="160" value="${escapeHtml(edit?.title || "")}"></div>
                            <div class="form-group"><label for="teacherNoticePriority">Priority</label><select id="teacherNoticePriority">
                                <option value="Medium" ${edit?.priority !== "High" && edit?.priority !== "Low" ? "selected" : ""}>Medium</option>
                                <option value="High" ${edit?.priority === "High" ? "selected" : ""}>High</option>
                                <option value="Low" ${edit?.priority === "Low" ? "selected" : ""}>Low</option>
                            </select></div>
                        </div>
                        <div class="form-group"><label for="teacherNoticeDescription">${isAssignment ? "Description" : "Important Instructions"}</label><textarea id="teacherNoticeDescription" required maxlength="2000">${escapeHtml(edit?.description || edit?.instructions || "")}</textarea></div>
                        ${isAssignment ? `
                            <div class="form-grid-3">
                                <div class="form-group"><label for="teacherAssignedDate">Assigned Date</label><input id="teacherAssignedDate" type="date" required value="${escapeHtml(edit?.assignedAt || localDateInput())}"></div>
                                <div class="form-group"><label for="teacherDeadline">Submission Deadline</label><input id="teacherDeadline" type="date" required value="${escapeHtml(edit?.deadline || "")}"></div>
                                <div class="form-group"><label for="teacherDeadlineTime">Deadline Time</label><input id="teacherDeadlineTime" type="time" value="${escapeHtml(edit?.deadlineTime || "")}"></div>
                            </div>
                        ` : `
                            <div class="form-grid-3">
                                <div class="form-group"><label for="teacherExamDate">Exam Date</label><input id="teacherExamDate" type="date" required value="${escapeHtml(edit?.examDate || "")}"></div>
                                <div class="form-group"><label for="teacherExamTimeNotice">Exam Time</label><input id="teacherExamTimeNotice" type="time" required value="${escapeHtml(edit?.examTime || "")}"></div>
                                <div class="form-group"><label for="teacherNoticeExamType">Exam Type</label><input id="teacherNoticeExamType" required maxlength="80" value="${escapeHtml(edit?.examType || "")}" placeholder="Internal / Final"></div>
                            </div>
                        `}
                        <div class="teacher-form-actions">
                            ${edit ? `<button type="button" class="btn btn-outline" id="cancelTeacherNoticeEdit">Cancel Edit</button>` : ""}
                            <button class="btn btn-primary" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "Saving…" : edit ? "Save Changes" : isAssignment ? "Publish Assignment" : "Publish Exam Notice"}</button>
                        </div>
                    </form>
                ` : `<p class="teacher-state">No assigned classes are available for this account.</p>`}
            </section>
            <section class="card teacher-card">
                <div class="card-header"><div><h3>Published ${isAssignment ? "Assignments" : "Exam Notices"}</h3><p class="academic-section-subtitle">Only notices in your authorized assignment scopes are shown.</p></div></div>
                ${renderNoticeCards(data.academicNotifications, type, state)}
            </section>
        </div>`;

    const form = container.querySelector("#teacherNoticeForm");
    form?.querySelector(".teacher-assignment-select")?.addEventListener("change", (event) => {
        state.assignmentId = event.target.value;
        state.subject = "";
        state.editId = "";
        renderTeacherAcademicNotifications(container, data, type);
    });
    form?.querySelector(".teacher-subject-select")?.addEventListener("change", (event) => {
        state.subject = event.target.value;
    });
    form?.querySelector("#cancelTeacherNoticeEdit")?.addEventListener("click", () => {
        state.editId = "";
        renderTeacherAcademicNotifications(container, data, type);
    });
    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const assignment = getAssignment(data.assignments, state.assignmentId);
        if (!assignment || !state.subject) {
            showToast("Select an assigned class and subject.", "warning");
            return;
        }
        const now = serverTimestamp();
        const payload = {
            type,
            title: form.querySelector("#teacherNoticeTitle").value.trim(),
            description: form.querySelector("#teacherNoticeDescription").value.trim(),
            subject: state.subject,
            collegeName: assignment.collegeName,
            class: assignment.className,
            semester: Number(assignment.semester),
            assignmentId: assignment.id,
            teacherUid: auth.currentUser.uid,
            priority: form.querySelector("#teacherNoticePriority").value,
            status: "Published",
            updatedAt: now
        };
        if (isAssignment) {
            payload.assignedAt = form.querySelector("#teacherAssignedDate").value;
            payload.deadline = form.querySelector("#teacherDeadline").value;
            payload.deadlineTime = form.querySelector("#teacherDeadlineTime").value || "";
        } else {
            payload.examDate = form.querySelector("#teacherExamDate").value;
            payload.examTime = form.querySelector("#teacherExamTimeNotice").value;
            payload.examType = form.querySelector("#teacherNoticeExamType").value.trim();
            payload.instructions = payload.description;
        }
        if (!payload.title || !payload.description) {
            showToast("Complete the title and description fields.", "warning");
            return;
        }

        state.busy = true;
        renderTeacherAcademicNotifications(container, data, type);
        try {
            if (state.editId) {
                await updateDoc(doc(db, "academicNotifications", state.editId), payload);
                showToast(`${isAssignment ? "Assignment" : "Exam notice"} updated.`, "success");
            } else {
                payload.createdAt = now;
                await addDoc(collection(db, "academicNotifications"), payload);
                showToast(`${isAssignment ? "Assignment" : "Exam notice"} published to the assigned class.`, "success");
            }
            state.editId = "";
        } catch (error) {
            state.error = error.message;
            showToast(error.message || "The academic notice could not be saved.", "error");
        } finally {
            state.busy = false;
            renderTeacherAcademicNotifications(container, data, type);
        }
    });

    container.querySelectorAll(".teacher-edit-notice").forEach((button) => {
        button.addEventListener("click", () => {
            const item = (data.academicNotifications || []).find((notice) => notice.id === button.dataset.id);
            if (!item) return;
            state.assignmentId = item.assignmentId;
            state.subject = item.subject;
            state.editId = item.id;
            renderTeacherAcademicNotifications(container, data, type);
        });
    });
    container.querySelectorAll(".teacher-delete-notice").forEach((button) => {
        button.addEventListener("click", async () => {
            const item = (data.academicNotifications || []).find((notice) => notice.id === button.dataset.id);
            if (!item) return;
            const ok = await confirmModal({
                title: `Delete ${isAssignment ? "Assignment" : "Exam Notice"}`,
                message: `Delete "${item.title}"? This removes it from the student dashboard.`,
                confirmText: "Delete",
                danger: true
            });
            if (!ok) return;
            try {
                await deleteDoc(doc(db, "academicNotifications", item.id));
                showToast(`${isAssignment ? "Assignment" : "Exam notice"} deleted.`, "success");
            } catch (error) {
                showToast(error.message || "The academic notice could not be deleted.", "error");
            }
        });
    });
}
