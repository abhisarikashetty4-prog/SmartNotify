import { FCM_VAPID_KEY } from "./firebase.js";
import {
    CATEGORIES,
    CATEGORY_META,
    CATEGORY_TEMPLATES,
    UI_ICONS,
    escapeHtml,
    formatDateTime,
    formatFirestoreTimestamp,
    getLocalNowInputs,
    exportNotificationsCsv,
    openModal,
    confirmModal,
    showToast,
    buildAudienceLocationKeys,
    buildUserLocationKeys
} from "./utils.js";
import { DELIVERY_STATUSES } from "./medicalService.js";
import {
    createNotification,
    updateNotification,
    deleteNotification,
    sendNotificationNow,
    adminUpdateUser,
    adminDeleteUser,
    provisionTeacherAccount,
    sortNotificationsByDate,
    updateStudentAcademicProfile,
    updateTeacherAssignments,
    saveCollegeRecord,
    deleteCollegeRecord,
    saveClassRecord,
    deleteClassRecord,
    migrateLocationScopedNotifications,
    createAcademicAnnouncement,
    deleteAcademicAnnouncement,
    savePharmacyRecord,
    deletePharmacyRecord,
    saveMedicineAvailabilityRecord,
    deleteMedicineAvailabilityRecord,
    adminUpdateDeliveryRequestStatus,
    adminDeleteDeliveryRequest
} from "./notifications.js";

const PAGE_SIZE = 12;

const sectionUiState = {
    studentSubTab: "notifications",
    farmerSubTab: "notifications",
    medicalSubTab: "deliveries"
};

const sectionNotificationFilters = {
    Student: { search: "", topic: "All", priority: "All", status: "All", location: "All", sortOrder: "newest", visibleCount: PAGE_SIZE },
    Farmer: { search: "", topic: "All", priority: "All", status: "All", location: "All", sortOrder: "newest", visibleCount: PAGE_SIZE },
    Medical: { search: "", topic: "All", priority: "All", status: "All", location: "All", sortOrder: "newest", visibleCount: PAGE_SIZE }
};

const studentSectionUserFilter = {
    search: "",
    accountType: "All",
    college: "All",
    className: "All",
    semester: "All"
};

const farmerSectionUserFilter = {
    search: "",
    district: "All",
    pushStatus: "All"
};

const medicalSectionUserFilter = {
    search: "",
    location: "All",
    pushStatus: "All"
};

const medicalDeliveryFilter = {
    search: "",
    status: "All",
    mode: "All",
    sortOrder: "newest"
};

const medicalStockFilter = {
    search: "",
    pharmacyId: "All"
};

function dateAfterDays(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function renderAdminOverview(container, state, navigateTo = null) {
    renderAdminStudentManagement(container, state, navigateTo);
}

export function refreshAdminManageList() {}

export function renderAdminManageNotifications(container, state, navigateTo = null) {
    renderAdminStudentManagement(container, state, navigateTo);
}

export function renderAdminHistory(container, state, navigateTo = null) {
    renderAdminStudentManagement(container, state, navigateTo);
}

export function renderAdminDeliveryLogs(container, state, navigateTo = null) {
    sectionUiState.studentSubTab = "logs";
    renderAdminStudentManagement(container, state, navigateTo);
}

export function renderAdminUsers(container, state, navigateTo = null) {
    sectionUiState.studentSubTab = "users";
    renderAdminStudentManagement(container, state, navigateTo);
}

export function renderAdminAcademicSetup(container, state, navigateTo = null) {
    sectionUiState.studentSubTab = "catalogs";
    renderAdminStudentManagement(container, state, navigateTo);
}

function buildTopicOptionsHtml(category, selectedTopic = "") {
    const topics = CATEGORY_META[category]?.topics || [];
    const options = [...topics, "General Announcement"];
    return options
        .map(
            (topic) =>
                `<option value="${escapeHtml(topic)}" ${
                    selectedTopic === topic ? "selected" : ""
                }>${escapeHtml(topic)}</option>`
        )
        .join("");
}

function renderTemplateChipsHtml(category) {
    const templates = CATEGORY_TEMPLATES[category] || [];
    return templates
        .map(
            (tpl, idx) =>
                `<button type="button" class="template-chip" data-tpl-idx="${idx}">⚡ ${escapeHtml(
                    tpl.label
                )}</button>`
        )
        .join("");
}

/**
 * Opens an accessible Edit Notification Modal for Admins.
 * When `lockedCategory` is supplied (from a category-isolated Admin section),
 * the category remains locked so notifications cannot cross between sections.
 */
function openEditNotificationModal(notification, lockedCategory = null) {
    const activeCategory = lockedCategory || notification.category || "Student";
    const allowedCategories = lockedCategory ? [lockedCategory] : CATEGORIES;
    openModal({
        title: lockedCategory ? `Edit ${lockedCategory} Notification` : "Edit Notification",
        html: `
            <form id="editNotifForm">
                <div class="form-group">
                    <label for="editTitle">Notification Title</label>
                    <input type="text" id="editTitle" required maxlength="120" value="${escapeHtml(notification.title || "")}">
                </div>

                <div class="form-group">
                    <label for="editMessage">Notification Message</label>
                    <textarea id="editMessage" required maxlength="1000">${escapeHtml(notification.message || "")}</textarea>
                </div>

                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="editCategory">Target Category</label>
                        <select id="editCategory" ${lockedCategory ? "disabled" : ""}>
                            ${allowedCategories.map(
                                (cat) =>
                                    `<option value="${cat}" ${
                                        activeCategory === cat ? "selected" : ""
                                    }>${cat}</option>`
                            ).join("")}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="editTopic">Topic Tag</label>
                        <select id="editTopic">
                            ${buildTopicOptionsHtml(activeCategory, notification.topic)}
                        </select>
                    </div>
                </div>

                <div class="form-grid-3">
                    <div class="form-group">
                        <label for="editPriority">Priority</label>
                        <select id="editPriority">
                            <option value="High" ${notification.priority === "High" ? "selected" : ""}>High</option>
                            <option value="Medium" ${
                                (notification.priority || "Medium") === "Medium" ? "selected" : ""
                            }>Medium</option>
                            <option value="Low" ${notification.priority === "Low" ? "selected" : ""}>Low</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="editDate">Date</label>
                        <input type="date" id="editDate" required value="${escapeHtml(notification.notifyDate || "")}">
                    </div>
                    <div class="form-group">
                        <label for="editTime">Time</label>
                        <input type="time" id="editTime" required value="${escapeHtml(notification.notifyTime || "")}">
                    </div>
                </div>

                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="editLocation">Target Location</label>
                        <input type="text" id="editLocation" maxlength="120" value="${escapeHtml(notification.location === "All locations" ? "" : notification.location || "")}" placeholder="Leave blank to target all locations">
                    </div>
                    <div class="form-group">
                        <label for="editExpiryDate">Expiry Date</label>
                        <input type="date" id="editExpiryDate" value="${escapeHtml(notification.expiryDate || "")}">
                    </div>
                </div>

                <div class="form-group">
                    <label for="editStatus">Status</label>
                    <select id="editStatus">
                        <option value="Sent" ${notification.status === "Sent" ? "selected" : ""}>Sent (Published)</option>
                        <option value="Scheduled" ${
                            notification.status === "Scheduled" ? "selected" : ""
                        }>Scheduled (Pending Delivery)</option>
                    </select>
                </div>

                <div class="modal-actions">
                    <button type="button" class="btn btn-outline" id="cancelEditBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="saveEditBtn">Save Changes</button>
                </div>
            </form>
        `,
        onMount: (body, close) => {
            const catSelect = body.querySelector("#editCategory");
            const topicSelect = body.querySelector("#editTopic");
            const expiryInput = body.querySelector("#editExpiryDate");
            const syncExpiryRequirement = () => {
                expiryInput.required = ["Farmer", "Medical"].includes(catSelect.value);
            };
            catSelect.addEventListener("change", () => {
                topicSelect.innerHTML = buildTopicOptionsHtml(catSelect.value);
                syncExpiryRequirement();
            });
            syncExpiryRequirement();

            body.querySelector("#cancelEditBtn").onclick = close;

            body.querySelector("#editNotifForm").onsubmit = async (e) => {
                e.preventDefault();
                const saveBtn = body.querySelector("#saveEditBtn");
                saveBtn.disabled = true;
                saveBtn.textContent = "Updating...";

                try {
                    await updateNotification(notification.id, {
                        title: body.querySelector("#editTitle").value,
                        message: body.querySelector("#editMessage").value,
                        category: lockedCategory || catSelect.value,
                        topic: topicSelect.value,
                        priority: body.querySelector("#editPriority").value,
                        location: body.querySelector("#editLocation").value.trim(),
                        expiryDate: expiryInput.value,
                        notifyDate: body.querySelector("#editDate").value,
                        notifyTime: body.querySelector("#editTime").value,
                        status: body.querySelector("#editStatus").value
                    });
                    showToast("Notification updated successfully!", "success");
                    close();
                } catch (error) {
                    console.error(error);
                    showToast("Could not update notification.", "error");
                    saveBtn.disabled = false;
                    saveBtn.textContent = "Save Changes";
                }
            };
        }
    });
}

/* Legacy mixed-category notification & log views removed; all Admin views render via separated Student, Farmer, and Medical sections. */

/**
 * VIEW 5: Admin User Management
 */
function openStudentEditModal(user, state) {
    openModal({
        title: "Student Details & Academic Assignment",
        html: `
            <form id="adminStudentEditForm">
                <div class="form-grid-2">
                    <div class="form-group"><label for="studentEditName">Student Name</label><input id="studentEditName" required maxlength="120" value="${escapeHtml(user.name || "")}"></div>
                    <div class="form-group"><label for="studentEditId">USN / Student ID</label><input id="studentEditId" required maxlength="120" value="${escapeHtml(user.studentId || "")}"></div>
                    <div class="form-group"><label for="studentEditCollege">College</label><input id="studentEditCollege" required list="studentEditCollegeOptions" value="${escapeHtml(user.collegeName || "")}"><datalist id="studentEditCollegeOptions">${(state.admin?.colleges || []).map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join("")}</datalist></div>
                    <div class="form-group"><label for="studentEditClass">Class</label><input id="studentEditClass" required list="studentEditClassOptions" value="${escapeHtml(user.class || "")}"><datalist id="studentEditClassOptions">${(state.admin?.classes || []).map((item) => `<option value="${escapeHtml(item.className)}"></option>`).join("")}</datalist></div>
                    <div class="form-group"><label for="studentEditSemester">Semester</label><input id="studentEditSemester" type="number" min="1" max="12" required value="${escapeHtml(String(user.semester || 1))}"></div>
                </div>
                <div class="modal-actions"><button type="button" class="btn btn-outline" id="cancelStudentEdit">Cancel</button><button type="submit" class="btn btn-primary" id="saveStudentEdit">Save Student</button></div>
            </form>
        `,
        onMount: (body, close) => {
            body.querySelector("#cancelStudentEdit").onclick = close;
            body.querySelector("#adminStudentEditForm").onsubmit = async (event) => {
                event.preventDefault();
                const button = body.querySelector("#saveStudentEdit");
                button.disabled = true;
                button.textContent = "Saving...";
                try {
                    await updateStudentAcademicProfile({
                        uid: user.id,
                        name: body.querySelector("#studentEditName").value.trim(),
                        studentId: body.querySelector("#studentEditId").value.trim(),
                        collegeName: body.querySelector("#studentEditCollege").value.trim(),
                        className: body.querySelector("#studentEditClass").value.trim(),
                        semester: Number(body.querySelector("#studentEditSemester").value)
                    });
                    showToast("Student academic details updated.", "success");
                    close();
                } catch (error) {
                    console.error(error);
                    showToast(error?.message || "Could not update student details.", "error");
                    button.disabled = false;
                    button.textContent = "Save Student";
                }
            };
        }
    });
}

function openTeacherPermissionsModal(user, state) {
    const assignments = (state.admin?.teacherAssignments || []).filter((item) => item.teacherUid === user.id);
    const assignmentText = assignments
        .map((item) => `${item.semester} | ${item.className} | ${(item.subjects || []).join(", ")}`)
        .join("\n");
    openModal({
        title: "Update Teacher Permissions",
        html: `
            <form id="teacherPermissionsForm">
                <div class="form-group"><label for="teacherPermissionCollege">Authorized College</label><input id="teacherPermissionCollege" required maxlength="120" list="teacherPermissionCollegeOptions" value="${escapeHtml(user.collegeName || "")}"><datalist id="teacherPermissionCollegeOptions">${(state.admin?.colleges || []).map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join("")}</datalist></div>
                <div class="form-group"><label for="teacherPermissionAssignments">Assigned Classes &amp; Subjects</label><textarea id="teacherPermissionAssignments" rows="5" placeholder="Semester | class | subject, subject">${escapeHtml(assignmentText)}</textarea><small class="form-hint">Only catalogued classes and subjects can be assigned. One assignment per line. Leave empty to suspend class-level access.</small></div>
                <div class="modal-actions"><button type="button" class="btn btn-outline" id="cancelTeacherPermissions">Cancel</button><button type="submit" class="btn btn-primary" id="saveTeacherPermissions">Save Permissions</button></div>
            </form>
        `,
        onMount: (body, close) => {
            body.querySelector("#cancelTeacherPermissions").onclick = close;
            body.querySelector("#teacherPermissionsForm").onsubmit = async (event) => {
                event.preventDefault();
                const button = body.querySelector("#saveTeacherPermissions");
                button.disabled = true;
                button.textContent = "Saving...";
                try {
                    const assignmentsPayload = body.querySelector("#teacherPermissionAssignments").value
                        .split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
                            const [semesterText, className, subjectsText, ...extra] = line.split("|");
                            const semester = Number(semesterText?.trim());
                            const subjects = (subjectsText || "").split(",").map((subject) => subject.trim()).filter(Boolean);
                            if (extra.length || !Number.isInteger(semester) || !className?.trim() || !subjects.length) {
                                throw new Error("Use: semester | class | subject, subject.");
                            }
                            return { semester, className: className.trim(), subjects };
                        });
                    await updateTeacherAssignments({
                        uid: user.id,
                        collegeName: body.querySelector("#teacherPermissionCollege").value.trim(),
                        assignments: assignmentsPayload
                    });
                    showToast("Teacher permissions updated.", "success");
                    close();
                } catch (error) {
                    console.error(error);
                    showToast(error?.message || "Could not update Teacher permissions.", "error");
                    button.disabled = false;
                    button.textContent = "Save Permissions";
                }
            };
        }
    });
}

/* Legacy mixed user directory & filter bar helpers removed; each section manages only its own users and filters. */

function renderAdminNotificationCardHtml(n) {
    const prio = n.priority || "Medium";
    const status = n.status || "Sent";
    const meta = CATEGORY_META[n.category];

    return `
        <article class="notif-card priority-border-${prio.toLowerCase()}">
            <div>
                <div class="notif-meta-top">
                    <div class="notif-badges">
                        <span class="pill pill-cat">${meta?.icon || ""} ${escapeHtml(n.category)}</span>
                        <span class="pill pill-${prio.toLowerCase()}">${escapeHtml(prio)}</span>
                    </div>
                    <span class="pill ${status === "Sent" ? "pill-sent" : "pill-scheduled"}">
                        ${status === "Sent" ? "✓ Sent" : "⏰ Scheduled"}
                    </span>
                </div>

                <h4 class="notif-title">${escapeHtml(n.title || "Untitled")}</h4>
                <p class="notif-message">${escapeHtml(n.message || "")}</p>
            </div>

            <div class="notif-card-footer">
                <div class="notif-datetime">
                    <span class="notif-meta-item">${UI_ICONS.calendar} ${escapeHtml(
                        formatDateTime(n.notifyDate, n.notifyTime)
                    )}</span>
                    ${
                        n.topic
                            ? `<span class="notif-meta-item">${UI_ICONS.tag} ${escapeHtml(n.topic)}</span>`
                            : ""
                    }
                    ${
                        n.location && n.location !== "All locations"
                            ? `<span class="notif-meta-item">📍 ${escapeHtml(n.location)}</span>`
                            : ""
                    }
                    ${
                        n.expiryDate
                            ? `<span class="notif-meta-item">Expires ${escapeHtml(n.expiryDate)}</span>`
                            : ""
                    }
                </div>
                <div class="notif-actions">
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${
                            status === "Scheduled"
                                ? `<button type="button" class="btn btn-sm btn-success send-now-btn" data-id="${escapeHtml(
                                      n.id
                                  )}">⚡ Send Now</button>`
                                : ""
                        }
                        <button type="button" class="btn btn-sm btn-outline edit-notif-btn" data-id="${escapeHtml(
                            n.id
                        )}">✏️ Edit</button>
                        <button type="button" class="btn btn-sm btn-danger delete-notif-btn" data-id="${escapeHtml(
                            n.id
                        )}">🗑 Delete</button>
                    </div>
                </div>
            </div>
        </article>
    `;
}

/* Card actions bound per isolated section below. */

function bindAdminCardActions(container, notifications, lockedCategory = null) {
    container.querySelectorAll(".edit-notif-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = notifications.find((n) => n.id === btn.dataset.id);
            if (target) openEditNotificationModal(target, lockedCategory);
        });
    });

    container.querySelectorAll(".send-now-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            btn.disabled = true;
            try {
                await sendNotificationNow(btn.dataset.id);
                showToast("Notification dispatched immediately!", "success");
            } catch (error) {
                console.error(error);
                showToast("Could not send notification.", "error");
                btn.disabled = false;
            }
        });
    });

    container.querySelectorAll(".delete-notif-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Delete Notification",
                message: "Are you sure you want to permanently delete this notification?",
                confirmText: "Delete",
                danger: true
            });
            if (!ok) return;

            try {
                await deleteNotification(btn.dataset.id);
                showToast("Notification deleted.", "success");
            } catch (error) {
                console.error(error);
                showToast("Could not delete notification.", "error");
            }
        });
    });
}

/* ==========================================================================
   SEPARATED ADMIN SECTIONS (Student Management | Farmer Management | Medical Management)
   ========================================================================== */

function renderAdminSectionTabsHtml(activeRoute) {
    const tabs = [
        { route: "admin-student", icon: "🎓", label: "Student", desc: "Notifications, Academics & Staff" },
        { route: "admin-farmer", icon: "🌾", label: "Farmer", desc: "Advisories, Weather & Growers" },
        { route: "admin-medical", icon: "🏥", label: "Medical", desc: "Assistance, Pharmacies & Deliveries" }
    ];

    return `
        <nav class="admin-section-tabs no-print" role="tablist" aria-label="Admin Management Sections">
            ${tabs
                .map(
                    (tab) => `
                <button
                    type="button"
                    role="tab"
                    aria-selected="${activeRoute === tab.route ? "true" : "false"}"
                    class="admin-section-tab ${activeRoute === tab.route ? "active" : ""}"
                    data-admin-route="${tab.route}"
                >
                    <span>${tab.icon} ${tab.label}</span>
                </button>
            `
                )
                .join("")}
        </nav>
    `;
}

function renderSectionDeliveryLogsCardHtml(category, state) {
    const logs = (state.deliveryLogs || []).filter((log) => log.category === category);
    return `
        <div class="card">
            <div class="card-header">
                <div>
                    <h3>${UI_ICONS.logs} ${escapeHtml(category)} Delivery Audit Logs (${logs.length})</h3>
                    <p style="font-size:13px;color:#64748b;">Cloud Function FCM multicast delivery audit logs strictly for ${escapeHtml(category)} broadcasts.</p>
                </div>
                <span class="pill ${FCM_VAPID_KEY ? "pill-sent" : "pill-topic"}">
                    ${FCM_VAPID_KEY ? "VAPID Configured" : "Real-time Firestore Sync"}
                </span>
            </div>
            ${
                logs.length === 0
                    ? `<div class="empty-state"><div class="empty-state-icon">📡</div><h4>No ${escapeHtml(category)} delivery logs recorded yet</h4><p>Delivery logs appear here when ${escapeHtml(category)} notifications are dispatched via FCM.</p></div>`
                    : `
                        <div class="table-responsive">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Notification Title</th>
                                        <th>Priority</th>
                                        <th>Target Users</th>
                                        <th>FCM Targets</th>
                                        <th>Delivered / Failed</th>
                                        <th>Dispatched At</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${logs.map((log) => `
                                        <tr>
                                            <td>
                                                <strong style="color:#172554;display:block;">${escapeHtml(log.title || "Untitled")}</strong>
                                                ${log.note ? `<span style="font-size:12px;color:#64748b;">${escapeHtml(log.note)}</span>` : ""}
                                            </td>
                                            <td><span class="pill pill-${(log.priority || "Medium").toLowerCase()}">${escapeHtml(log.priority || "Medium")}</span></td>
                                            <td><strong>${log.targetUsers ?? 0}</strong></td>
                                            <td>${log.pushTargets ?? 0}</td>
                                            <td>
                                                <span class="pill pill-sent">${log.successCount ?? 0} ok</span>
                                                ${(log.failureCount ?? 0) > 0 ? `<span class="pill pill-high">${log.failureCount} fail</span>` : ""}
                                            </td>
                                            <td>${escapeHtml(formatFirestoreTimestamp(log.dispatchedAt))}</td>
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        </div>
                    `
            }
        </div>
    `;
}

function bindAdminSectionTabs(container, navigateTo) {
    if (typeof navigateTo !== "function") return;
    container.querySelectorAll("[data-admin-route]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const targetRoute = btn.dataset.adminRoute;
            if (targetRoute) navigateTo(targetRoute);
        });
    });
}

/**
 * Pure filter for category-isolated Admin notification views.
 * Strictly includes only notifications whose `category === sectionCategory`.
 */
export function filterAdminNotificationsBySection(list, sectionCategory, filters = {}) {
    const q = String(filters.search || "").trim().toLowerCase();
    const topic = filters.topic || "All";
    const priority = filters.priority || "All";
    const status = filters.status || "All";
    const location = filters.location || "All";
    const sortOrder = filters.sortOrder || "newest";

    return sortNotificationsByDate(
        (list || []).filter((item) => {
            if (!item || item.category !== sectionCategory) return false;
            const matchSearch =
                !q ||
                (item.title || "").toLowerCase().includes(q) ||
                (item.message || "").toLowerCase().includes(q) ||
                (item.topic || "").toLowerCase().includes(q) ||
                (item.location || "").toLowerCase().includes(q);
            const matchTopic = topic === "All" || (item.topic || "General Announcement") === topic;
            const matchPrio = priority === "All" || (item.priority || "Medium") === priority;
            const matchStatus = status === "All" || (item.status || "Sent") === status;
            const matchLocation =
                location === "All" ||
                (item.location || "All locations").toLowerCase() === location.toLowerCase();
            return matchSearch && matchTopic && matchPrio && matchStatus && matchLocation;
        }),
        sortOrder
    );
}

/**
 * Pure filter for category-isolated Admin user directories.
 * Prevents Student, Farmer, and Medical users from ever mixing across sections.
 */
export function filterAdminUsersBySection(users, sectionCategory, filters = {}) {
    const q = String(filters.search || "").trim().toLowerCase();

    return (users || []).filter((u) => {
        if (!u || u.role === "admin") return false;

        if (sectionCategory === "Student") {
            const isAcademicUser = u.role === "teacher" || (u.category === "Student" && u.role !== "admin");
            if (!isAcademicUser) return false;
            if (filters.accountType === "student" && u.role === "teacher") return false;
            if (filters.accountType === "teacher" && u.role !== "teacher") return false;
            if (filters.college && filters.college !== "All" && u.collegeName !== filters.college) return false;
            if (filters.className && filters.className !== "All" && u.class !== filters.className) return false;
            if (filters.semester && filters.semester !== "All" && String(u.semester || "") !== filters.semester) return false;
            return (
                !q ||
                (u.name || "").toLowerCase().includes(q) ||
                (u.email || "").toLowerCase().includes(q) ||
                (u.studentId || "").toLowerCase().includes(q) ||
                (u.collegeName || "").toLowerCase().includes(q) ||
                (u.organization || "").toLowerCase().includes(q)
            );
        }

        if (sectionCategory === "Farmer") {
            if (u.category !== "Farmer" || u.role === "teacher") return false;
            if (filters.district && filters.district !== "All" && (u.district || "") !== filters.district) return false;
            if (filters.pushStatus === "enabled" && !u.browserPushEnabled) return false;
            if (filters.pushStatus === "disabled" && u.browserPushEnabled) return false;
            return (
                !q ||
                (u.name || "").toLowerCase().includes(q) ||
                (u.phone || "").toLowerCase().includes(q) ||
                (u.village || "").toLowerCase().includes(q) ||
                (u.district || "").toLowerCase().includes(q) ||
                (u.organization || "").toLowerCase().includes(q)
            );
        }

        if (sectionCategory === "Medical") {
            if (u.category !== "Medical" || u.role === "teacher") return false;
            if (filters.location && filters.location !== "All" && (u.location || "") !== filters.location) return false;
            if (filters.pushStatus === "enabled" && !u.browserPushEnabled) return false;
            if (filters.pushStatus === "disabled" && u.browserPushEnabled) return false;
            return (
                !q ||
                (u.name || "").toLowerCase().includes(q) ||
                (u.phone || "").toLowerCase().includes(q) ||
                (u.location || "").toLowerCase().includes(q) ||
                (u.shopName || "").toLowerCase().includes(q) ||
                (u.organization || "").toLowerCase().includes(q)
            );
        }

        return false;
    });
}

/**
 * Pure filter for Medical Delivery Requests managed inside the Medical Admin section.
 */
export function filterAdminDeliveryRequests(requests, medicalUsers = [], filters = {}) {
    const q = String(filters.search || "").trim().toLowerCase();
    const status = filters.status || "All";
    const mode = filters.mode || "All";
    const sortOrder = filters.sortOrder || "newest";
    const userByUid = new Map((medicalUsers || []).map((u) => [u.id || u.uid, u]));

    const filtered = (requests || []).filter((req) => {
        if (!req) return false;
        const requester = userByUid.get(req.uid) || {};
        const matchStatus = status === "All" || (req.status || "Pending") === status;
        const matchMode = mode === "All" || (req.mode || "delivery") === mode;
        const matchSearch =
            !q ||
            (req.medicineName || "").toLowerCase().includes(q) ||
            (req.pharmacyName || "").toLowerCase().includes(q) ||
            (req.deliveryAddress || "").toLowerCase().includes(q) ||
            (req.notes || "").toLowerCase().includes(q) ||
            (requester.name || "").toLowerCase().includes(q) ||
            (requester.phone || "").toLowerCase().includes(q) ||
            (requester.location || "").toLowerCase().includes(q);
        return matchStatus && matchMode && matchSearch;
    });

    return filtered.sort((a, b) => {
        const msA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const msB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return sortOrder === "oldest" ? msA - msB : msB - msA;
    });
}

function renderCategoryNotificationStudioHtml({ category, users, notifications, locationDatalist = [], showMigrateBtn = false }) {
    const nowInputs = getLocalNowInputs();
    const meta = CATEGORY_META[category];
    const sectionUsersCount = users.filter((u) => u.category === category && u.role !== "admin" && u.role !== "teacher").length;
    const isLocationScoped = category === "Farmer" || category === "Medical";
    const uniqueLocations = [...new Set([
        ...locationDatalist,
        ...notifications.filter((n) => n.category === category && n.location && n.location !== "All locations").map((n) => n.location)
    ].filter(Boolean))].sort();

    return `
        <div class="card">
            <div class="card-header">
                <div>
                    <h3>${UI_ICONS.megaphone} Create ${escapeHtml(category)} Notification</h3>
                    <p style="font-size:13px;color:#64748b;">
                        Broadcasts strictly to ${escapeHtml(category)} users (${sectionUsersCount} active account(s)).
                    </p>
                </div>
                <span class="pill pill-cat">${meta.icon} ${escapeHtml(category)} Only</span>
            </div>

            <div class="template-bar">
                <span class="template-bar-label">${escapeHtml(category)} Templates:</span>
                <div id="sectionTemplateChipsWrap" style="display:flex;flex-wrap:wrap;gap:8px;">
                    ${renderTemplateChipsHtml(category)}
                </div>
            </div>

            <div class="create-preview-grid">
                <form id="sectionCreateNotifForm" data-category="${escapeHtml(category)}">
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="secNotifTitle">Notification Title <span class="required">*</span></label>
                            <input type="text" id="secNotifTitle" required maxlength="120" placeholder="Enter ${escapeHtml(category)} notification title...">
                            <div class="char-counter"><span id="secTitleCharCount">0</span>/120</div>
                        </div>
                        <div class="form-group">
                            <label for="secNotifCategoryBadge">Target Category</label>
                            <input type="text" id="secNotifCategoryBadge" value="${meta.icon} ${escapeHtml(category)} (Isolated)" disabled>
                        </div>
                    </div>

                    <div class="form-group">
                        <label for="secNotifMessage">Notification Message <span class="required">*</span></label>
                        <textarea id="secNotifMessage" required maxlength="1000" placeholder="Write clear, actionable details exclusively for ${escapeHtml(category)} users..."></textarea>
                        <div class="char-counter"><span id="secMsgCharCount">0</span>/1000</div>
                    </div>

                    <div class="form-grid-3">
                        <div class="form-group">
                            <label for="secNotifTopic">${escapeHtml(category)} Topic</label>
                            <select id="secNotifTopic">
                                ${buildTopicOptionsHtml(category)}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="secNotifPriority">Priority Level</label>
                            <select id="secNotifPriority">
                                <option value="High">🔴 High Priority</option>
                                <option value="Medium" selected>🟠 Medium Priority</option>
                                <option value="Low">🟢 Low Priority</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="secNotifDeliveryMode">Delivery Mode</label>
                            <select id="secNotifDeliveryMode">
                                <option value="Sent">⚡ Send Immediately</option>
                                <option value="Scheduled">⏰ Schedule for Later</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="secNotifDate">Notification Date <span class="required">*</span></label>
                            <input type="date" id="secNotifDate" required value="${nowInputs.date}">
                        </div>
                        <div class="form-group">
                            <label for="secNotifTime">Notification Time <span class="required">*</span></label>
                            <input type="time" id="secNotifTime" required value="${nowInputs.time}">
                        </div>
                    </div>

                    ${
                        isLocationScoped
                            ? `
                        <div class="form-grid-2">
                            <div class="form-group">
                                <label for="secNotifLocation">Target Location (${category === "Farmer" ? "Village / District" : "Area / City / Pincode"})</label>
                                <input type="text" id="secNotifLocation" maxlength="120" list="secLocationDatalist" placeholder="Leave blank for all ${escapeHtml(category)} locations">
                                <datalist id="secLocationDatalist">${uniqueLocations.map((loc) => `<option value="${escapeHtml(loc)}"></option>`).join("")}</datalist>
                                <small class="form-hint">Only ${escapeHtml(category)} users matching this location (or all if blank) receive this notice.</small>
                            </div>
                            <div class="form-group">
                                <label for="secNotifExpiryDate">Expiry Date <span class="required">*</span></label>
                                <input type="date" id="secNotifExpiryDate" required value="${dateAfterDays(90)}">
                            </div>
                        </div>
                    `
                            : `<input type="hidden" id="secNotifLocation" value=""><input type="hidden" id="secNotifExpiryDate" value="">`
                    }

                    <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
                        <button type="reset" class="btn btn-outline">Clear Form</button>
                        <button type="submit" class="btn btn-primary" id="secCreateNotifBtn">🚀 Send ${escapeHtml(category)} Notification</button>
                    </div>
                </form>

                <div class="preview-box">
                    <div class="preview-box-label">Live ${escapeHtml(category)} Card Preview</div>
                    <div id="secLiveNotifPreview"></div>
                </div>
            </div>
        </div>

        <div class="card" id="sectionNotifListCard" data-show-migrate="${showMigrateBtn ? "true" : "false"}"></div>
    `;
}

function bindCategoryNotificationStudio({ container, category, state, locationDatalist = [], showMigrateBtn = false }) {
    const form = container.querySelector("#sectionCreateNotifForm");
    if (!form) return;

    const filterState = sectionNotificationFilters[category];
    const titleInput = form.querySelector("#secNotifTitle");
    const msgInput = form.querySelector("#secNotifMessage");
    const topicSelect = form.querySelector("#secNotifTopic");
    const prioSelect = form.querySelector("#secNotifPriority");
    const modeSelect = form.querySelector("#secNotifDeliveryMode");
    const dateInput = form.querySelector("#secNotifDate");
    const timeInput = form.querySelector("#secNotifTime");
    const locationInput = form.querySelector("#secNotifLocation");
    const expiryInput = form.querySelector("#secNotifExpiryDate");
    const submitBtn = form.querySelector("#secCreateNotifBtn");
    const previewEl = container.querySelector("#secLiveNotifPreview");
    const listCard = container.querySelector("#sectionNotifListCard");
    const isLocationScoped = category === "Farmer" || category === "Medical";
    const meta = CATEGORY_META[category];

    const updatePreview = () => {
        container.querySelector("#secTitleCharCount").textContent = String(titleInput.value.length);
        container.querySelector("#secMsgCharCount").textContent = String(msgInput.value.length);
        const prio = prioSelect.value || "Medium";
        const previewTitle = titleInput.value.trim() || `${category} Notification Preview`;
        const previewMsg = msgInput.value.trim() || `Formatted ${category} alert preview.`;
        previewEl.innerHTML = `
            <article class="notif-card unread priority-border-${prio.toLowerCase()}" style="margin:0;">
                <div>
                    <div class="notif-meta-top">
                        <div class="notif-badges">
                            <span class="pill pill-${prio.toLowerCase()}">${escapeHtml(prio)} Priority</span>
                            <span class="pill pill-topic">${escapeHtml(topicSelect.value)}</span>
                        </div>
                        <span class="pill pill-unread">• Unread</span>
                    </div>
                    <h4 class="notif-title">${escapeHtml(previewTitle)}</h4>
                    <p class="notif-message">${escapeHtml(previewMsg)}</p>
                </div>
                <div class="notif-card-footer">
                    <div class="notif-datetime">
                        <span class="notif-meta-item">${UI_ICONS.calendar} ${escapeHtml(formatDateTime(dateInput.value, timeInput.value))}</span>
                        <span class="notif-meta-item">${meta.icon} ${escapeHtml(category)}</span>
                        ${locationInput?.value.trim() ? `<span class="notif-meta-item">📍 ${escapeHtml(locationInput.value.trim())}</span>` : ""}
                    </div>
                </div>
            </article>
        `;
    };

    container.querySelectorAll("#sectionTemplateChipsWrap .template-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const tpl = CATEGORY_TEMPLATES[category]?.[Number(chip.dataset.tplIdx)];
            if (!tpl) return;
            titleInput.value = tpl.title;
            msgInput.value = tpl.message;
            topicSelect.value = tpl.topic;
            prioSelect.value = tpl.priority;
            form.dataset.dirty = "true";
            updatePreview();
        });
    });

    modeSelect.addEventListener("change", () => {
        submitBtn.textContent = modeSelect.value === "Scheduled"
            ? `⏰ Schedule ${category} Notification`
            : `🚀 Send ${category} Notification`;
    });

    form.addEventListener("input", () => {
        form.dataset.dirty = "true";
        updatePreview();
    });
    form.addEventListener("change", () => {
        form.dataset.dirty = "true";
        updatePreview();
    });

    form.addEventListener("reset", () => {
        setTimeout(() => {
            form.dataset.dirty = "false";
            submitBtn.textContent = `🚀 Send ${category} Notification`;
            updatePreview();
        }, 0);
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = titleInput.value.trim();
        const message = msgInput.value.trim();
        const topic = topicSelect.value;
        const priority = prioSelect.value;
        const status = modeSelect.value;
        const notifyDate = dateInput.value;
        const notifyTime = timeInput.value;
        const location = (locationInput?.value || "").trim();
        const expiryDate = (expiryInput?.value || "").trim();

        if (!title || !message || !notifyDate || !notifyTime || (isLocationScoped && !expiryDate)) {
            showToast("Please complete all required fields.", "warning");
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
        try {
            await createNotification(
                { title, message, category, topic, priority, location, expiryDate, status, notifyDate, notifyTime },
                state.profile
            );
            const audienceKeys = buildAudienceLocationKeys(location);
            const targetCount = (state.allUsers || []).filter((user) =>
                user.category === category &&
                user.role !== "admin" &&
                user.role !== "teacher" &&
                (category === "Student" || audienceKeys.includes("all") || audienceKeys.some((k) => user.locationKeys?.includes(k)))
            ).length;
            showToast(
                status === "Sent"
                    ? `Sent to ${targetCount} ${category} user(s)!`
                    : `Scheduled for ${category} on ${notifyDate} at ${notifyTime}.`,
                "success"
            );
            form.dataset.dirty = "false";
            titleInput.value = "";
            msgInput.value = "";
            if (locationInput && isLocationScoped) locationInput.value = "";
            if (expiryInput && isLocationScoped) expiryInput.value = dateAfterDays(90);
            updatePreview();
        } catch (error) {
            console.error(error);
            showToast("Failed to save notification.", "error");
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = modeSelect.value === "Scheduled"
                ? `⏰ Schedule ${category} Notification`
                : `🚀 Send ${category} Notification`;
        }
    });

    const refreshList = () => {
        if (!listCard) return;
        const allSectionNotifications = (state.notifications || []).filter((n) => n.category === category);
        const filtered = filterAdminNotificationsBySection(state.notifications || [], category, filterState);
        const visibleItems = filtered.slice(0, filterState.visibleCount);
        const hasMore = filtered.length > visibleItems.length;
        const hasFilters =
            filterState.search.trim() !== "" ||
            filterState.topic !== "All" ||
            filterState.priority !== "All" ||
            filterState.status !== "All" ||
            filterState.location !== "All" ||
            filterState.sortOrder !== "newest";
        const uniqueLocations = [...new Set([
            ...locationDatalist,
            ...allSectionNotifications.map((n) => n.location).filter((loc) => loc && loc !== "All locations")
        ])].sort();
        const topicOptions = [...(meta.topics || []), "General Announcement"];

        listCard.innerHTML = `
            <div class="card-header">
                <div>
                    <h3>${meta.icon} ${escapeHtml(category)} Notifications (${filtered.length} of ${allSectionNotifications.length})</h3>
                    <p style="font-size:13px;color:#64748b;">Isolated ${escapeHtml(category)} broadcast feed and delivery history.</p>
                </div>
                <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap;">
                    ${hasFilters ? `<button type="button" class="btn btn-sm btn-outline" id="secResetNotifFiltersBtn">↺ Reset Filters</button>` : ""}
                    <button type="button" class="btn btn-sm btn-outline" id="secExportNotifCsvBtn">⬇ Export ${escapeHtml(category)} CSV</button>
                    ${showMigrateBtn ? `<button type="button" class="btn btn-sm btn-outline" id="secMigrateLocationBtn">📍 Migrate Location Scopes</button>` : ""}
                </div>
            </div>

            <div class="filter-bar ${isLocationScoped ? "cols-6" : "cols-5"}" style="margin-bottom:18px;">
                <div class="filter-field">
                    <label for="secFilterSearch">Search ${escapeHtml(category)} Notices</label>
                    <input type="text" id="secFilterSearch" value="${escapeHtml(filterState.search)}" placeholder="Title, message, topic...">
                </div>
                <div class="filter-field">
                    <label for="secFilterTopic">${escapeHtml(category)} Topic</label>
                    <select id="secFilterTopic">
                        <option value="All">All ${escapeHtml(category)} Topics</option>
                        ${topicOptions.map((t) => `<option value="${escapeHtml(t)}" ${filterState.topic === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
                    </select>
                </div>
                ${
                    isLocationScoped
                        ? `
                    <div class="filter-field">
                        <label for="secFilterLocation">Target Location</label>
                        <select id="secFilterLocation">
                            <option value="All">All Locations</option>
                            ${uniqueLocations.map((loc) => `<option value="${escapeHtml(loc)}" ${filterState.location === loc ? "selected" : ""}>${escapeHtml(loc)}</option>`).join("")}
                        </select>
                    </div>
                `
                        : ""
                }
                <div class="filter-field">
                    <label for="secFilterPriority">Priority</label>
                    <select id="secFilterPriority">
                        <option value="All" ${filterState.priority === "All" ? "selected" : ""}>All Priorities</option>
                        <option value="High" ${filterState.priority === "High" ? "selected" : ""}>High</option>
                        <option value="Medium" ${filterState.priority === "Medium" ? "selected" : ""}>Medium</option>
                        <option value="Low" ${filterState.priority === "Low" ? "selected" : ""}>Low</option>
                    </select>
                </div>
                <div class="filter-field">
                    <label for="secFilterStatus">Status</label>
                    <select id="secFilterStatus">
                        <option value="All" ${filterState.status === "All" ? "selected" : ""}>All Status</option>
                        <option value="Sent" ${filterState.status === "Sent" ? "selected" : ""}>Sent</option>
                        <option value="Scheduled" ${filterState.status === "Scheduled" ? "selected" : ""}>Scheduled</option>
                    </select>
                </div>
                <div class="filter-field">
                    <label for="secFilterSort">Sort By</label>
                    <select id="secFilterSort">
                        <option value="newest" ${filterState.sortOrder === "newest" ? "selected" : ""}>Newest First</option>
                        <option value="oldest" ${filterState.sortOrder === "oldest" ? "selected" : ""}>Oldest First</option>
                    </select>
                </div>
            </div>

            ${
                visibleItems.length === 0
                    ? `
                <div class="empty-state">
                    <div class="empty-state-icon">${meta.icon}</div>
                    <h4>No ${escapeHtml(category)} notifications match your filters</h4>
                    <p>Create a new ${escapeHtml(category)} alert above or reset your filters.</p>
                </div>
            `
                    : `
                <div class="notifications-grid">
                    ${visibleItems.map((n) => renderAdminNotificationCardHtml(n)).join("")}
                </div>
                ${
                    hasMore
                        ? `<div class="pagination-bar"><button type="button" class="btn btn-outline" id="secNotifLoadMoreBtn">Show More (${filtered.length - visibleItems.length} remaining)</button></div>`
                        : ""
                }
            `
            }
        `;

        listCard.querySelector("#secResetNotifFiltersBtn")?.addEventListener("click", () => {
            Object.assign(filterState, {
                search: "",
                topic: "All",
                priority: "All",
                status: "All",
                location: "All",
                sortOrder: "newest",
                visibleCount: PAGE_SIZE
            });
            refreshList();
        });

        listCard.querySelector("#secExportNotifCsvBtn")?.addEventListener("click", () => {
            exportNotificationsCsv(filtered, `SmartNotify_${category}_Notifications.csv`);
            showToast(`${category} notifications exported as CSV.`, "success");
        });

        listCard.querySelector("#secMigrateLocationBtn")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget;
            const confirmed = await confirmModal({
                title: "Migrate Location-Scoped Notices",
                message: "Derive locationKeys for existing Farmer and Medical profiles and mark legacy untargeted notices as global?",
                confirmText: "Migrate"
            });
            if (!confirmed) return;
            btn.disabled = true;
            try {
                const res = await migrateLocationScopedNotifications();
                showToast(`Updated ${res.data.updatedProfiles} profiles and ${res.data.updatedNotifications} notifications.`, "success");
            } catch (err) {
                console.error(err);
                showToast(err?.message || "Migration failed.", "error");
            } finally {
                btn.disabled = false;
            }
        });

        listCard.querySelector("#secNotifLoadMoreBtn")?.addEventListener("click", () => {
            filterState.visibleCount += PAGE_SIZE;
            refreshList();
        });

        const searchEl = listCard.querySelector("#secFilterSearch");
        searchEl?.addEventListener("input", (e) => {
            const pos = e.target.selectionStart;
            filterState.search = e.target.value;
            filterState.visibleCount = PAGE_SIZE;
            refreshList();
            const next = listCard.querySelector("#secFilterSearch");
            if (next) {
                next.focus();
                next.setSelectionRange(pos, pos);
            }
        });

        listCard.querySelector("#secFilterTopic")?.addEventListener("change", (e) => {
            filterState.topic = e.target.value;
            filterState.visibleCount = PAGE_SIZE;
            refreshList();
        });
        listCard.querySelector("#secFilterLocation")?.addEventListener("change", (e) => {
            filterState.location = e.target.value;
            filterState.visibleCount = PAGE_SIZE;
            refreshList();
        });
        listCard.querySelector("#secFilterPriority")?.addEventListener("change", (e) => {
            filterState.priority = e.target.value;
            filterState.visibleCount = PAGE_SIZE;
            refreshList();
        });
        listCard.querySelector("#secFilterStatus")?.addEventListener("change", (e) => {
            filterState.status = e.target.value;
            filterState.visibleCount = PAGE_SIZE;
            refreshList();
        });
        listCard.querySelector("#secFilterSort")?.addEventListener("change", (e) => {
            filterState.sortOrder = e.target.value;
            refreshList();
        });

        bindAdminCardActions(listCard, allSectionNotifications, category);
    };

    updatePreview();
    refreshList();
}

function renderAcademicAnnouncementsCardHtml(state) {
    const announcements = (state.admin?.academicNotifications || [])
        .filter((item) => item.type === "announcement")
        .sort((a, b) => {
            const msA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const msB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return msB - msA;
        });

    return `
        <div class="card">
            <div class="card-header">
                <div>
                    <h3>🎓 Publish Student Academic Announcement</h3>
                    <p style="font-size:13px;color:#64748b;">Delivered strictly to Students matching the selected College, Class, and Semester.</p>
                </div>
            </div>
            <form id="createAcademicAnnouncementForm" style="margin-bottom:18px;">
                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="acadAnnTitle">Announcement Title <span class="required">*</span></label>
                        <input type="text" id="acadAnnTitle" required maxlength="160" placeholder="e.g., Semester 6 Project Review Schedule">
                    </div>
                    <div class="form-group">
                        <label for="acadAnnPriority">Priority</label>
                        <select id="acadAnnPriority">
                            <option value="High">High</option>
                            <option value="Medium" selected>Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </div>
                </div>
                <div class="form-grid-3">
                    <div class="form-group">
                        <label for="acadAnnCollege">College <span class="required">*</span></label>
                        <input type="text" id="acadAnnCollege" required maxlength="120" list="acadAnnCollegeOptions" placeholder="Select or enter college">
                        <datalist id="acadAnnCollegeOptions">${(state.admin?.colleges || []).map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join("")}</datalist>
                    </div>
                    <div class="form-group">
                        <label for="acadAnnClass">Class <span class="required">*</span></label>
                        <input type="text" id="acadAnnClass" required maxlength="120" list="acadAnnClassOptions" placeholder="e.g., CSE-A">
                        <datalist id="acadAnnClassOptions">${[...new Set((state.admin?.classes || []).map((item) => item.className))].map((name) => `<option value="${escapeHtml(name)}"></option>`).join("")}</datalist>
                    </div>
                    <div class="form-group">
                        <label for="acadAnnSemester">Semester <span class="required">*</span></label>
                        <input type="number" id="acadAnnSemester" required min="1" max="12" placeholder="1-12">
                    </div>
                </div>
                <div class="form-group">
                    <label for="acadAnnDesc">Announcement Details <span class="required">*</span></label>
                    <textarea id="acadAnnDesc" required maxlength="2000" placeholder="Write the class-specific academic announcement..."></textarea>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="submit" class="btn btn-primary" id="createAcadAnnBtn">📢 Publish Academic Announcement</button>
                </div>
            </form>
            <div id="adminAcademicAnnouncementsList">
                ${announcements.length
                    ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Title</th><th>Scope (College · Class · Sem)</th><th>Priority</th><th>Action</th></tr></thead><tbody>
                        ${announcements.map((item) => `
                            <tr>
                                <td><strong style="color:#172554;display:block;">${escapeHtml(item.title)}</strong><span style="font-size:12.5px;color:#475569;">${escapeHtml(item.description || "")}</span></td>
                                <td>${escapeHtml(item.collegeName)} · ${escapeHtml(item.class)} (Sem ${escapeHtml(String(item.semester))})</td>
                                <td><span class="pill pill-${(item.priority || "Medium").toLowerCase()}">${escapeHtml(item.priority || "Medium")}</span></td>
                                <td><button type="button" class="btn btn-sm btn-danger delete-academic-announcement" data-id="${escapeHtml(item.id)}">Delete</button></td>
                            </tr>
                        `).join("")}
                    </tbody></table></div>`
                    : `<p class="form-hint">No class-scoped academic announcements published yet.</p>`}
            </div>
        </div>
    `;
}

function bindAcademicAnnouncementsCard(container, state) {
    const acadForm = container.querySelector("#createAcademicAnnouncementForm");
    acadForm?.addEventListener("input", () => { acadForm.dataset.dirty = "true"; });
    acadForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#createAcadAnnBtn");
        const title = container.querySelector("#acadAnnTitle").value.trim();
        const description = container.querySelector("#acadAnnDesc").value.trim();
        const collegeName = container.querySelector("#acadAnnCollege").value.trim();
        const className = container.querySelector("#acadAnnClass").value.trim();
        const semester = Number(container.querySelector("#acadAnnSemester").value);
        const priority = container.querySelector("#acadAnnPriority").value;
        if (!title || !description || !collegeName || !className || !Number.isInteger(semester) || semester < 1 || semester > 12) {
            showToast("Complete all academic announcement fields with a valid semester (1-12).", "warning");
            return;
        }
        btn.disabled = true;
        btn.textContent = "Publishing...";
        try {
            await createAcademicAnnouncement(
                { title, description, collegeName, className, semester, priority },
                state.profile
            );
            acadForm.dataset.dirty = "false";
            acadForm.reset();
            showToast("Student academic announcement published.", "success");
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Could not publish academic announcement.", "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "📢 Publish Academic Announcement";
        }
    });

    container.querySelectorAll(".delete-academic-announcement").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Delete Academic Announcement",
                message: "Remove this announcement from matching Student dashboards?",
                confirmText: "Delete",
                danger: true
            });
            if (!ok) return;
            try {
                await deleteAcademicAnnouncement(btn.dataset.id);
                showToast("Academic announcement deleted.", "success");
            } catch (error) {
                console.error(error);
                showToast("Could not delete academic announcement.", "error");
            }
        });
    });
}

function renderTeacherProvisionSectionHtml(state) {
    return `
        <section class="card" style="margin-bottom:18px;">
            <div class="card-header">
                <h3>Create Authorized Teacher Account</h3>
                <span class="pill pill-cat">Admin-Only Provisioning</span>
            </div>
            <form id="adminTeacherForm">
                <div class="form-grid-2">
                    <div class="form-group"><label for="teacherAccountName">Teacher Name</label><input id="teacherAccountName" required maxlength="120"></div>
                    <div class="form-group"><label for="teacherAccountEmail">Email</label><input id="teacherAccountEmail" type="email" required autocomplete="off"></div>
                    <div class="form-group"><label for="teacherAccountPassword">Temporary Password (8+ characters)</label><input id="teacherAccountPassword" type="password" required minlength="8" autocomplete="new-password"></div>
                    <div class="form-group"><label for="teacherAccountCollege">Authorized College</label><input id="teacherAccountCollege" required maxlength="120" list="teacherCollegeOptions" placeholder="Select or enter configured college"><datalist id="teacherCollegeOptions">${(state.admin?.colleges || []).map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join("")}</datalist></div>
                </div>
                <div class="form-group">
                    <label for="teacherAccountAssignments">Teaching Assignments <span class="required">*</span></label>
                    <textarea id="teacherAccountAssignments" required rows="3" placeholder="One per line: semester | class | subject, subject&#10;Example: 3 | CSE-A | Artificial Intelligence, DBMS"></textarea>
                    <small class="form-hint" id="teacherCatalogHint">Only catalogued class, semester, and subject combinations can be assigned to a Teacher.</small>
                </div>
                <button class="btn btn-primary" type="submit" id="createTeacherBtn">Create Teacher Account</button>
            </form>
        </section>
    `;
}

function bindTeacherProvisionSection(container, state) {
    const teacherFormEl = container.querySelector("#adminTeacherForm");
    if (!teacherFormEl) return;
    const teacherCollegeEl = container.querySelector("#teacherAccountCollege");
    const teacherHintEl = container.querySelector("#teacherCatalogHint");
    const updateTeacherCatalogHint = () => {
        if (!teacherHintEl) return;
        const enteredCollege = (teacherCollegeEl?.value || "").trim();
        const matching = (state.admin?.classes || []).filter(
            (item) => !enteredCollege || item.collegeName?.toLowerCase() === enteredCollege.toLowerCase()
        );
        if (!matching.length) {
            teacherHintEl.textContent = enteredCollege
                ? `No classes found for "${enteredCollege}" in Colleges, Classes & Subjects yet.`
                : "Only catalogued class, semester, and subject combinations can be assigned to a Teacher.";
            return;
        }
        teacherHintEl.textContent = `Available in catalog: ${matching
            .slice(0, 4)
            .map((c) => `${c.semester} | ${c.className} | ${(c.subjects || []).join(", ") || "No subjects"}`)
            .join(" ; ")}`;
    };
    teacherCollegeEl?.addEventListener("input", updateTeacherCatalogHint);
    teacherFormEl.addEventListener("input", () => { teacherFormEl.dataset.dirty = "true"; });
    updateTeacherCatalogHint();

    teacherFormEl.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = form.querySelector("#createTeacherBtn");
        button.disabled = true;
        button.textContent = "Creating account...";
        try {
            const assignments = form.querySelector("#teacherAccountAssignments").value
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line) => {
                    const [semesterText, className, subjectsText, ...extra] = line.split("|");
                    const semester = Number(semesterText?.trim());
                    const subjects = (subjectsText || "").split(",").map((subject) => subject.trim()).filter(Boolean);
                    if (
                        extra.length ||
                        !Number.isInteger(semester) ||
                        semester < 1 ||
                        semester > 12 ||
                        !className?.trim() ||
                        subjects.length === 0
                    ) {
                        throw new Error("Use one assignment per line in the format: semester | class | subject, subject.");
                    }
                    return { semester, className: className.trim(), subjects };
                });
            if (assignments.length === 0) {
                throw new Error("Add at least one teaching assignment.");
            }
            const result = await provisionTeacherAccount({
                name: form.querySelector("#teacherAccountName").value.trim(),
                email: form.querySelector("#teacherAccountEmail").value.trim(),
                password: form.querySelector("#teacherAccountPassword").value,
                collegeName: form.querySelector("#teacherAccountCollege").value.trim(),
                assignments
            });
            showToast(`Teacher account created for ${result.data.email}. Share the credentials securely.`, "success");
            form.dataset.dirty = "false";
            form.reset();
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Teacher account could not be created.", "error");
        } finally {
            button.disabled = false;
            button.textContent = "Create Teacher Account";
        }
    });
}

function openFarmerEditModal(user) {
    openModal({
        title: "Edit Farmer Profile & Location",
        html: `
            <form id="adminFarmerEditForm">
                <div class="form-group">
                    <label for="farmerEditName">Farmer Name <span class="required">*</span></label>
                    <input id="farmerEditName" required maxlength="120" value="${escapeHtml(user.name || "")}">
                </div>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="farmerEditVillage">Village <span class="required">*</span></label>
                        <input id="farmerEditVillage" required maxlength="100" value="${escapeHtml(user.village || "")}">
                    </div>
                    <div class="form-group">
                        <label for="farmerEditDistrict">District <span class="required">*</span></label>
                        <input id="farmerEditDistrict" required maxlength="100" value="${escapeHtml(user.district || "")}">
                    </div>
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-outline" id="cancelFarmerEdit">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="saveFarmerEdit">Save Changes</button>
                </div>
            </form>
        `,
        onMount: (body, close) => {
            body.querySelector("#cancelFarmerEdit").onclick = close;
            body.querySelector("#adminFarmerEditForm").onsubmit = async (event) => {
                event.preventDefault();
                const button = body.querySelector("#saveFarmerEdit");
                const name = body.querySelector("#farmerEditName").value.trim();
                const village = body.querySelector("#farmerEditVillage").value.trim();
                const district = body.querySelector("#farmerEditDistrict").value.trim();
                if (!name || !village || !district) {
                    showToast("Name, village, and district are required.", "warning");
                    return;
                }
                button.disabled = true;
                button.textContent = "Saving...";
                try {
                    await adminUpdateUser(user.id, {
                        name,
                        village,
                        district,
                        organization: `${village}, ${district}`,
                        locationKeys: buildUserLocationKeys("Farmer", { village, district })
                    });
                    showToast("Farmer profile and location keys updated.", "success");
                    close();
                } catch (error) {
                    console.error(error);
                    showToast(error?.message || "Could not update Farmer profile.", "error");
                    button.disabled = false;
                    button.textContent = "Save Changes";
                }
            };
        }
    });
}

function openMedicalUserEditModal(user) {
    openModal({
        title: "Edit Medical User Location & Care Details",
        html: `
            <form id="adminMedUserEditForm">
                <div class="form-group">
                    <label for="medEditName">Full Name <span class="required">*</span></label>
                    <input id="medEditName" required maxlength="120" value="${escapeHtml(user.name || "")}">
                </div>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="medEditLocation">Area / City / Pincode <span class="required">*</span></label>
                        <input id="medEditLocation" required maxlength="160" value="${escapeHtml(user.location || "")}">
                    </div>
                    <div class="form-group">
                        <label for="medEditShop">Preferred Pharmacy / Care Note</label>
                        <input id="medEditShop" maxlength="120" value="${escapeHtml(user.shopName || "")}">
                    </div>
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-outline" id="cancelMedUserEdit">Cancel</button>
                    <button type="submit" class="btn btn-medical" id="saveMedUserEdit">Save Changes</button>
                </div>
            </form>
        `,
        onMount: (body, close) => {
            body.querySelector("#cancelMedUserEdit").onclick = close;
            body.querySelector("#adminMedUserEditForm").onsubmit = async (event) => {
                event.preventDefault();
                const button = body.querySelector("#saveMedUserEdit");
                const name = body.querySelector("#medEditName").value.trim();
                const location = body.querySelector("#medEditLocation").value.trim();
                const shopName = body.querySelector("#medEditShop").value.trim();
                if (!name || !location) {
                    showToast("Name and location are required.", "warning");
                    return;
                }
                button.disabled = true;
                button.textContent = "Saving...";
                try {
                    await adminUpdateUser(user.id, {
                        name,
                        location,
                        shopName,
                        organization: shopName || location,
                        locationKeys: buildUserLocationKeys("Medical", { location })
                    });
                    showToast("Medical user profile updated.", "success");
                    close();
                } catch (error) {
                    console.error(error);
                    showToast(error?.message || "Could not update Medical user.", "error");
                    button.disabled = false;
                    button.textContent = "Save Changes";
                }
            };
        }
    });
}

/* --------------------------------------------------------------------------
   SECTION 1: STUDENT MANAGEMENT (Student-Only Alerts, Academic Announcements,
   Student & Teacher Accounts, Colleges / Classes / Subjects)
   -------------------------------------------------------------------------- */
export function renderAdminStudentManagement(container, state, navigateTo = null) {
    const users = state.allUsers || [];
    const studentAccounts = filterAdminUsersBySection(users, "Student", { accountType: "student" });
    const teacherAccounts = filterAdminUsersBySection(users, "Student", { accountType: "teacher" });
    const studentNotifications = (state.notifications || []).filter((n) => n.category === "Student");
    const academicNotices = state.admin?.academicNotifications || [];
    const colleges = state.admin?.colleges || [];
    const classes = state.admin?.classes || [];

    const activeTab = sectionUiState.studentSubTab;

    container.innerHTML = `
        ${renderAdminSectionTabsHtml("admin-student", state)}

        <section class="admin-section-banner theme-student">
            <div>
                <h3>🎓 Student Management</h3>
                <p>Manage Student-only notifications, academic announcements, Student &amp; Teacher accounts, and academic catalogs. No Farmer or Medical data is mixed here.</p>
            </div>
            <span class="pill ${state.adminSectionLoading?.notifications || state.adminSectionLoading?.catalogs ? "pill-scheduled" : "pill-cat"}">
                ${state.adminSectionLoading?.notifications || state.adminSectionLoading?.catalogs ? "Syncing Student Data..." : "Isolated Student & Academic Scope"}
            </span>
        </section>

        <div class="kpi-grid-4">
            <div class="stat-card navy">
                <div class="stat-top"><span class="stat-label">Student Accounts</span><span class="stat-icon-badge">🎓</span></div>
                <div class="stat-value">${studentAccounts.length}</div>
                <div class="stat-foot">Registered students</div>
            </div>
            <div class="stat-card">
                <div class="stat-top"><span class="stat-label">Teacher Accounts</span><span class="stat-icon-badge">🧑‍🏫</span></div>
                <div class="stat-value">${teacherAccounts.length}</div>
                <div class="stat-foot">Authorized academic staff</div>
            </div>
            <div class="stat-card cyan">
                <div class="stat-top"><span class="stat-label">Student Notices</span><span class="stat-icon-badge">📢</span></div>
                <div class="stat-value">${studentNotifications.length + academicNotices.length}</div>
                <div class="stat-foot">${studentNotifications.length} broadcasts · ${academicNotices.length} academic</div>
            </div>
            <div class="stat-card green">
                <div class="stat-top"><span class="stat-label">Colleges &amp; Classes</span><span class="stat-icon-badge">🏫</span></div>
                <div class="stat-value">${colleges.length} / ${classes.length}</div>
                <div class="stat-foot">Configured academic units</div>
            </div>
        </div>

        <div class="admin-subtabs" role="tablist" aria-label="Student Management Subsections">
            <button type="button" class="admin-subtab ${activeTab === "notifications" ? "active" : ""}" data-student-tab="notifications">
                📢 Student Notifications &amp; Announcements
            </button>
            <button type="button" class="admin-subtab ${activeTab === "users" ? "active" : ""}" data-student-tab="users">
                🎓 Students &amp; Teachers (${studentAccounts.length + teacherAccounts.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "catalogs" ? "active" : ""}" data-student-tab="catalogs">
                🏫 Colleges, Classes &amp; Subjects (${colleges.length} / ${classes.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "logs" ? "active" : ""}" data-student-tab="logs">
                📡 Delivery Logs
            </button>
        </div>

        <div id="studentSectionBody"></div>
    `;

    bindAdminSectionTabs(container, navigateTo);

    container.querySelectorAll("[data-student-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            sectionUiState.studentSubTab = btn.dataset.studentTab;
            renderAdminStudentManagement(container, state, navigateTo);
        });
    });

    const body = container.querySelector("#studentSectionBody");
    if (!body) return;

    if (activeTab === "logs") {
        body.innerHTML = renderSectionDeliveryLogsCardHtml("Student", state);
        return;
    }

    if (activeTab === "notifications") {
        body.innerHTML = `
            ${renderCategoryNotificationStudioHtml({ category: "Student", users, notifications: studentNotifications })}
            ${renderAcademicAnnouncementsCardHtml(state)}
        `;
        bindCategoryNotificationStudio({ container: body, category: "Student", state });
        bindAcademicAnnouncementsCard(body, state);
        return;
    }

    if (activeTab === "users") {
        const allAcademicUsers = filterAdminUsersBySection(users, "Student");
        const collegeNames = [...new Set([
            ...colleges.map((c) => c.name),
            ...allAcademicUsers.map((u) => u.collegeName)
        ].filter(Boolean))].sort();
        const classNames = [...new Set([
            ...classes.map((c) => c.className),
            ...allAcademicUsers.map((u) => u.class)
        ].filter(Boolean))].sort();
        const semesters = [...new Set([
            ...classes.map((c) => String(c.semester)),
            ...allAcademicUsers.map((u) => (u.semester ? String(u.semester) : ""))
        ].filter(Boolean))].sort((a, b) => Number(a) - Number(b));

        body.innerHTML = `
            ${renderTeacherProvisionSectionHtml(state)}
            <div class="card">
                <div class="card-header">
                    <div>
                        <h3 id="studentDirHeading">${UI_ICONS.users} Student &amp; Teacher Directory</h3>
                        <p style="font-size:13px;color:#64748b;">Manage Student academic placements, Teacher class permissions, and Student/Teacher accounts.</p>
                    </div>
                </div>
                <div class="filter-bar cols-5" style="margin-bottom:18px;">
                    <div class="filter-field">
                        <label for="stuUserSearch">Search Name, Email, or USN</label>
                        <input type="text" id="stuUserSearch" value="${escapeHtml(studentSectionUserFilter.search)}" placeholder="Name, email, USN, college...">
                    </div>
                    <div class="filter-field">
                        <label for="stuAccountType">Account Role</label>
                        <select id="stuAccountType">
                            <option value="All" ${studentSectionUserFilter.accountType === "All" ? "selected" : ""}>Students &amp; Teachers</option>
                            <option value="student" ${studentSectionUserFilter.accountType === "student" ? "selected" : ""}>Students Only</option>
                            <option value="teacher" ${studentSectionUserFilter.accountType === "teacher" ? "selected" : ""}>Teachers Only</option>
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="stuCollegeFilter">College</label>
                        <select id="stuCollegeFilter">
                            <option value="All">All Colleges</option>
                            ${collegeNames.map((name) => `<option value="${escapeHtml(name)}" ${studentSectionUserFilter.college === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="stuClassFilter">Class</label>
                        <select id="stuClassFilter">
                            <option value="All">All Classes</option>
                            ${classNames.map((name) => `<option value="${escapeHtml(name)}" ${studentSectionUserFilter.className === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="stuSemFilter">Semester</label>
                        <select id="stuSemFilter">
                            <option value="All">All Semesters</option>
                            ${semesters.map((sem) => `<option value="${escapeHtml(sem)}" ${studentSectionUserFilter.semester === sem ? "selected" : ""}>Semester ${escapeHtml(sem)}</option>`).join("")}
                        </select>
                    </div>
                </div>
                <div id="studentUsersTableWrap"></div>
            </div>
        `;

        bindTeacherProvisionSection(body, state);

        const refreshStudentUsersTable = () => {
            const filtered = filterAdminUsersBySection(users, "Student", studentSectionUserFilter);
            const heading = body.querySelector("#studentDirHeading");
            if (heading) {
                heading.innerHTML = `${UI_ICONS.users} Student &amp; Teacher Directory (${filtered.length} of ${allAcademicUsers.length})`;
            }
            const tableWrap = body.querySelector("#studentUsersTableWrap");
            if (!tableWrap) return;

            tableWrap.innerHTML = filtered.length === 0
                ? `<div class="empty-state"><div class="empty-state-icon">🎓</div><h4>No Student or Teacher accounts match your filters</h4><p>Adjust your filters or add a Teacher above.</p></div>`
                : `
                    <div class="table-responsive">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Name &amp; Contact</th>
                                    <th>Role</th>
                                    <th>Academic Scope (College · Class · Sem)</th>
                                    <th>Browser Push</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((u) => {
                                    const isUserTeacher = u.role === "teacher";
                                    const teacherScopes = isUserTeacher
                                        ? (state.admin?.teacherAssignments || []).filter((item) => item.teacherUid === u.id)
                                        : [];
                                    const scopeSummary = isUserTeacher
                                        ? [
                                              u.collegeName || u.organization || "—",
                                              ...teacherScopes.map((item) => `Sem ${item.semester} ${item.className}: ${(item.subjects || []).join(", ")}`)
                                          ].filter(Boolean).join(" • ")
                                        : [u.collegeName || u.organization, u.class, u.semester ? `Sem ${u.semester}` : ""].filter(Boolean).join(" · ") || "—";
                                    return `
                                        <tr>
                                            <td>
                                                <strong style="color:#172554;display:block;">${escapeHtml(u.name || "Unnamed")}</strong>
                                                <span style="color:#64748b;font-size:12px;">${escapeHtml(u.email || u.phone || "")}</span>
                                                ${u.studentId ? `<span style="display:block;color:#64748b;font-size:12px;">USN: ${escapeHtml(u.studentId)}</span>` : ""}
                                            </td>
                                            <td><span class="pill ${isUserTeacher ? "pill-topic" : "pill-cat"}">${isUserTeacher ? "Teacher" : "Student"}</span></td>
                                            <td style="max-width:280px;font-size:12.5px;color:#334155;">${escapeHtml(scopeSummary)}</td>
                                            <td><span class="pill ${u.browserPushEnabled ? "pill-sent" : "pill-read"}">${u.browserPushEnabled ? "Enabled" : "Not Enabled"}</span></td>
                                            <td>
                                                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                                    ${!isUserTeacher ? `<button type="button" class="btn btn-sm btn-outline stu-edit-btn" data-uid="${escapeHtml(u.id)}">Details / Assign Class</button>` : ""}
                                                    ${isUserTeacher ? `<button type="button" class="btn btn-sm btn-outline tea-perm-btn" data-uid="${escapeHtml(u.id)}">Edit Permissions</button>` : ""}
                                                    <button type="button" class="btn btn-sm btn-danger stu-del-btn" data-uid="${escapeHtml(u.id)}" data-name="${escapeHtml(u.name || u.email || "User")}">Remove</button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join("")}
                            </tbody>
                        </table>
                    </div>
                `;

            tableWrap.querySelectorAll(".stu-edit-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const user = users.find((u) => u.id === btn.dataset.uid);
                    if (user) openStudentEditModal(user, state);
                });
            });
            tableWrap.querySelectorAll(".tea-perm-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const user = users.find((u) => u.id === btn.dataset.uid);
                    if (user) openTeacherPermissionsModal(user, state);
                });
            });
            tableWrap.querySelectorAll(".stu-del-btn").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const ok = await confirmModal({
                        title: "Remove Academic Account",
                        message: `Remove account and Firestore profile for "${btn.dataset.name}"?`,
                        confirmText: "Remove",
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await adminDeleteUser(btn.dataset.uid);
                        showToast(`Removed user profile for ${btn.dataset.name}.`, "success");
                    } catch (err) {
                        console.error(err);
                        showToast(err?.message || "Failed to remove user.", "error");
                    }
                });
            });
        };

        body.querySelector("#stuUserSearch")?.addEventListener("input", (e) => {
            studentSectionUserFilter.search = e.target.value;
            refreshStudentUsersTable();
        });
        body.querySelector("#stuAccountType")?.addEventListener("change", (e) => {
            studentSectionUserFilter.accountType = e.target.value;
            refreshStudentUsersTable();
        });
        body.querySelector("#stuCollegeFilter")?.addEventListener("change", (e) => {
            studentSectionUserFilter.college = e.target.value;
            refreshStudentUsersTable();
        });
        body.querySelector("#stuClassFilter")?.addEventListener("change", (e) => {
            studentSectionUserFilter.className = e.target.value;
            refreshStudentUsersTable();
        });
        body.querySelector("#stuSemFilter")?.addEventListener("change", (e) => {
            studentSectionUserFilter.semester = e.target.value;
            refreshStudentUsersTable();
        });

        refreshStudentUsersTable();
        return;
    }

    // Subtab 3: Colleges, Classes & Subjects (Student Academic Catalogs Only)
    body.innerHTML = renderAcademicCatalogSectionsHtml(state, false);
    bindAcademicCatalogSections(body, state);
}

/* --------------------------------------------------------------------------
   SECTION 2: FARMER MANAGEMENT (Farmer-Only Alerts & Location-Based Farmer Users)
   -------------------------------------------------------------------------- */
export function renderAdminFarmerManagement(container, state, navigateTo = null) {
    const users = state.allUsers || [];
    const farmerUsers = filterAdminUsersBySection(users, "Farmer");
    const farmerNotifications = (state.notifications || []).filter((n) => n.category === "Farmer");
    const sentCount = farmerNotifications.filter((n) => (n.status || "Sent") === "Sent").length;
    const scheduledCount = farmerNotifications.filter((n) => n.status === "Scheduled").length;
    const districts = [...new Set(farmerUsers.map((u) => u.district).filter(Boolean))].sort();
    const locationSuggestions = [...new Set([
        ...farmerUsers.map((u) => u.district),
        ...farmerUsers.map((u) => u.village)
    ].filter(Boolean))].sort();

    const activeTab = sectionUiState.farmerSubTab;

    container.innerHTML = `
        ${renderAdminSectionTabsHtml("admin-farmer", state)}

        <section class="admin-section-banner theme-farmer">
            <div>
                <h3>🌾 Farmer Management</h3>
                <p>Manage weather warnings, rainfall alerts, seed &amp; fertilizer advisories, and location-based Farmer accounts. Strictly isolated from Student and Medical data.</p>
            </div>
            <span class="pill ${state.adminSectionLoading?.notifications || state.adminSectionLoading?.users ? "pill-scheduled" : "pill-medium"}">
                ${state.adminSectionLoading?.notifications || state.adminSectionLoading?.users ? "Syncing Farmer Data..." : "Isolated Farmer Advisory Scope"}
            </span>
        </section>

        <div class="kpi-grid-4">
            <div class="stat-card amber">
                <div class="stat-top"><span class="stat-label">Registered Farmers</span><span class="stat-icon-badge">🌾</span></div>
                <div class="stat-value">${farmerUsers.length}</div>
                <div class="stat-foot">Verified mobile OTP accounts</div>
            </div>
            <div class="stat-card green">
                <div class="stat-top"><span class="stat-label">Active Districts</span><span class="stat-icon-badge">📍</span></div>
                <div class="stat-value">${districts.length}</div>
                <div class="stat-foot">Location-targeted regions</div>
            </div>
            <div class="stat-card navy">
                <div class="stat-top"><span class="stat-label">Farmer Advisories</span><span class="stat-icon-badge">📢</span></div>
                <div class="stat-value">${farmerNotifications.length}</div>
                <div class="stat-foot">${sentCount} sent · ${scheduledCount} scheduled</div>
            </div>
            <div class="stat-card cyan">
                <div class="stat-top"><span class="stat-label">Scheduled Alerts</span><span class="stat-icon-badge">⏰</span></div>
                <div class="stat-value">${scheduledCount}</div>
                <div class="stat-foot">Queued Farmer broadcasts</div>
            </div>
        </div>

        <div class="admin-subtabs" role="tablist" aria-label="Farmer Management Subsections">
            <button type="button" class="admin-subtab ${activeTab === "notifications" ? "active" : ""}" data-farmer-tab="notifications">
                🌾 Farmer Notifications (${farmerNotifications.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "users" ? "active" : ""}" data-farmer-tab="users">
                👨‍🌾 Farmer Users (${farmerUsers.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "logs" ? "active" : ""}" data-farmer-tab="logs">
                📡 Delivery Logs
            </button>
        </div>

        <div id="farmerSectionBody"></div>
    `;

    bindAdminSectionTabs(container, navigateTo);

    container.querySelectorAll("[data-farmer-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            sectionUiState.farmerSubTab = btn.dataset.farmerTab;
            renderAdminFarmerManagement(container, state, navigateTo);
        });
    });

    const body = container.querySelector("#farmerSectionBody");
    if (!body) return;

    if (activeTab === "logs") {
        body.innerHTML = renderSectionDeliveryLogsCardHtml("Farmer", state);
        return;
    }

    if (activeTab === "notifications") {
        body.innerHTML = renderCategoryNotificationStudioHtml({
            category: "Farmer",
            users,
            notifications: farmerNotifications,
            locationDatalist: locationSuggestions,
            showMigrateBtn: true
        });
        bindCategoryNotificationStudio({
            container: body,
            category: "Farmer",
            state,
            locationDatalist: locationSuggestions,
            showMigrateBtn: true
        });
        return;
    }

    // Subtab 2: Farmer Users
    body.innerHTML = `
        <div class="card">
            <div class="card-header">
                <div>
                    <h3 id="farmerDirHeading">${UI_ICONS.users} Farmer User Directory</h3>
                    <p style="font-size:13px;color:#64748b;">View registered Farmers, filter by District, update village/district location keys, or remove Farmer records.</p>
                </div>
            </div>
            <div class="filter-bar cols-4" style="margin-bottom:18px;">
                <div class="filter-field">
                    <label for="farUserSearch">Search Farmer Name, Mobile, Village, or District</label>
                    <input type="text" id="farUserSearch" value="${escapeHtml(farmerSectionUserFilter.search)}" placeholder="Name, +91..., village, district...">
                </div>
                <div class="filter-field">
                    <label for="farDistrictFilter">District</label>
                    <select id="farDistrictFilter">
                        <option value="All">All Districts</option>
                        ${districts.map((d) => `<option value="${escapeHtml(d)}" ${farmerSectionUserFilter.district === d ? "selected" : ""}>${escapeHtml(d)}</option>`).join("")}
                    </select>
                </div>
                <div class="filter-field">
                    <label for="farPushFilter">Browser Push</label>
                    <select id="farPushFilter">
                        <option value="All" ${farmerSectionUserFilter.pushStatus === "All" ? "selected" : ""}>All Status</option>
                        <option value="enabled" ${farmerSectionUserFilter.pushStatus === "enabled" ? "selected" : ""}>Push Enabled</option>
                        <option value="disabled" ${farmerSectionUserFilter.pushStatus === "disabled" ? "selected" : ""}>Not Enabled</option>
                    </select>
                </div>
            </div>
            <div id="farmerUsersTableWrap"></div>
        </div>
    `;

    const refreshFarmerUsersTable = () => {
        const filtered = filterAdminUsersBySection(users, "Farmer", farmerSectionUserFilter);
        const heading = body.querySelector("#farmerDirHeading");
        if (heading) {
            heading.innerHTML = `${UI_ICONS.users} Farmer User Directory (${filtered.length} of ${farmerUsers.length})`;
        }
        const wrap = body.querySelector("#farmerUsersTableWrap");
        if (!wrap) return;

        wrap.innerHTML = filtered.length === 0
            ? `<div class="empty-state"><div class="empty-state-icon">🌾</div><h4>No Farmer users match your filters</h4><p>Farmers appear here when they register via Farmer OTP login.</p></div>`
            : `
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Farmer &amp; Mobile</th>
                                <th>Village &amp; District</th>
                                <th>Location Scopes</th>
                                <th>Browser Push</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filtered.map((u) => `
                                <tr>
                                    <td>
                                        <strong style="color:#172554;display:block;">${escapeHtml(u.name || "Farmer")}</strong>
                                        <span style="color:#64748b;font-size:12px;">${escapeHtml(u.phone || u.email || "")}</span>
                                    </td>
                                    <td>${escapeHtml([u.village, u.district].filter(Boolean).join(", ") || u.organization || "—")}</td>
                                    <td style="font-size:12px;color:#475569;">${escapeHtml((u.locationKeys || ["all"]).join(", "))}</td>
                                    <td><span class="pill ${u.browserPushEnabled ? "pill-sent" : "pill-read"}">${u.browserPushEnabled ? "Enabled" : "Not Enabled"}</span></td>
                                    <td>
                                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                            <button type="button" class="btn btn-sm btn-outline far-edit-btn" data-uid="${escapeHtml(u.id)}">Edit Location</button>
                                            <button type="button" class="btn btn-sm btn-danger far-del-btn" data-uid="${escapeHtml(u.id)}" data-name="${escapeHtml(u.name || u.phone || "Farmer")}">Remove</button>
                                        </div>
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            `;

        wrap.querySelectorAll(".far-edit-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const user = farmerUsers.find((u) => u.id === btn.dataset.uid);
                if (user) openFarmerEditModal(user);
            });
        });
        wrap.querySelectorAll(".far-del-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const ok = await confirmModal({
                    title: "Remove Farmer Profile",
                    message: `Remove Firestore profile for "${btn.dataset.name}"?`,
                    confirmText: "Remove",
                    danger: true
                });
                if (!ok) return;
                try {
                    await adminDeleteUser(btn.dataset.uid);
                    showToast(`Removed Farmer profile for ${btn.dataset.name}.`, "success");
                } catch (err) {
                    console.error(err);
                    showToast(err?.message || "Failed to remove Farmer account.", "error");
                }
            });
        });
    };

    body.querySelector("#farUserSearch")?.addEventListener("input", (e) => {
        farmerSectionUserFilter.search = e.target.value;
        refreshFarmerUsersTable();
    });
    body.querySelector("#farDistrictFilter")?.addEventListener("change", (e) => {
        farmerSectionUserFilter.district = e.target.value;
        refreshFarmerUsersTable();
    });
    body.querySelector("#farPushFilter")?.addEventListener("change", (e) => {
        farmerSectionUserFilter.pushStatus = e.target.value;
        refreshFarmerUsersTable();
    });

    refreshFarmerUsersTable();
}

function openDeliveryRequestDetailModal(req, requester) {
    const currentStatus = req.status || "Pending";
    openModal({
        title: `Delivery Request Details — ${req.medicineName || "Medicine"}`,
        html: `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                <span class="pill ${currentStatus === "Delivered" ? "pill-sent" : currentStatus === "Cancelled" ? "pill-high" : "pill-medium"}">${escapeHtml(currentStatus)}</span>
                <span class="pill pill-cat">${escapeHtml(req.mode === "pickup" ? "Pharmacy Pickup" : "Home Delivery")}</span>
                <span class="pill ${req.pharmacyVerified ? "pill-sent" : "pill-topic"}">${req.pharmacyVerified ? "Verified Pharmacy" : "Unassigned / Manual"}</span>
            </div>
            <div style="display:grid;gap:8px;font-size:13.5px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-bottom:16px;">
                <div><strong>Medicine:</strong> ${escapeHtml(req.medicineName || "—")} (Qty: ${escapeHtml(String(req.quantity || 1))})</div>
                <div><strong>Pharmacy:</strong> ${escapeHtml(req.pharmacyName || "Manual Entry")}</div>
                <div><strong>Requester:</strong> ${escapeHtml(requester?.name || "Medical User")} (${escapeHtml(requester?.phone || req.uid || "—")})</div>
                <div><strong>Address / Pickup:</strong> ${req.mode === "pickup" ? "Customer pickup at pharmacy" : escapeHtml(req.deliveryAddress || "—")}</div>
                <div><strong>User Notes:</strong> ${escapeHtml(req.notes || "None")}</div>
                <div><strong>Submitted:</strong> ${escapeHtml(formatFirestoreTimestamp(req.createdAt))}</div>
            </div>
            <form id="adminDeliveryModalForm">
                <div class="form-group">
                    <label for="modalDeliveryStatus">Update Request Status</label>
                    <select id="modalDeliveryStatus">
                        ${DELIVERY_STATUSES.map((s) => `<option value="${escapeHtml(s)}" ${currentStatus === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                    </select>
                </div>
                <div class="form-group">
                    <label for="modalDeliveryAdminNote">Admin / Pharmacy Note (Optional)</label>
                    <input type="text" id="modalDeliveryAdminNote" maxlength="200" value="${escapeHtml(req.adminNote || "")}" placeholder="e.g., Confirmed stock with pharmacy">
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-outline" id="cancelDeliveryModalBtn">Close</button>
                    <button type="submit" class="btn btn-medical" id="saveDeliveryModalBtn">Save Status</button>
                </div>
            </form>
        `,
        onMount: (body, close) => {
            body.querySelector("#cancelDeliveryModalBtn").onclick = close;
            body.querySelector("#adminDeliveryModalForm").onsubmit = async (event) => {
                event.preventDefault();
                const btn = body.querySelector("#saveDeliveryModalBtn");
                const nextStatus = body.querySelector("#modalDeliveryStatus").value;
                const adminNote = body.querySelector("#modalDeliveryAdminNote").value;
                btn.disabled = true;
                btn.textContent = "Saving...";
                try {
                    await adminUpdateDeliveryRequestStatus(req.id, nextStatus, adminNote);
                    showToast(`Delivery request updated to "${nextStatus}".`, "success");
                    close();
                } catch (err) {
                    console.error(err);
                    showToast(err?.message || "Could not update delivery request.", "error");
                    btn.disabled = false;
                    btn.textContent = "Save Status";
                }
            };
        }
    });
}

/* --------------------------------------------------------------------------
   SECTION 3: MEDICAL MANAGEMENT (Delivery Requests, Verified Pharmacies & Stock,
   Medical Notifications, Medical Users & Medicine Assistance Activity)
   -------------------------------------------------------------------------- */
export function renderAdminMedicalManagement(container, state, navigateTo = null) {
    const users = state.allUsers || [];
    const medicalUsers = filterAdminUsersBySection(users, "Medical");
    const medicalNotifications = (state.notifications || []).filter((n) => n.category === "Medical");
    const medData = state.adminMedical || {};
    const pharmacies = medData.pharmacies || [];
    const availability = medData.availability || [];
    const deliveryRequests = medData.deliveryRequests || [];
    const reminders = medData.reminders || [];
    const searches = medData.searches || [];
    const pendingDeliveries = deliveryRequests.filter((r) => (r.status || "Pending") === "Pending").length;
    const locations = [...new Set([
        ...medicalUsers.map((u) => u.location),
        ...pharmacies.map((p) => p.area),
        ...pharmacies.map((p) => p.city)
    ].filter(Boolean))].sort();

    const activeTab = sectionUiState.medicalSubTab;
    const medErrors = Object.entries(medData.errors || {});

    container.innerHTML = `
        ${renderAdminSectionTabsHtml("admin-medical", state)}

        <section class="admin-section-banner theme-medical">
            <div>
                <h3>🏥 Medical Management</h3>
                <p>Manage Medical notifications, medicine delivery requests, verified pharmacies &amp; confirmed stock, and Medical user assistance data. Strictly isolated from Student and Farmer data.</p>
            </div>
            <span class="pill ${state.adminSectionLoading?.medical || state.adminSectionLoading?.notifications ? "pill-scheduled" : "pill-sent"}">
                ${state.adminSectionLoading?.medical || state.adminSectionLoading?.notifications ? "Syncing Medical Data..." : "Isolated Medical Assistance Scope"}
            </span>
        </section>

        ${
            medErrors.length
                ? `<div class="form-error-banner" role="alert">Some Medical collections could not sync (${escapeHtml(medErrors.map(([k]) => k).join(", "))}). Confirm Admin claim and deployed Firestore rules.</div>`
                : ""
        }

        <div class="kpi-grid-4">
            <div class="stat-card green">
                <div class="stat-top"><span class="stat-label">Medical Users</span><span class="stat-icon-badge">🏥</span></div>
                <div class="stat-value">${medicalUsers.length}</div>
                <div class="stat-foot">${reminders.length} active med schedules</div>
            </div>
            <div class="stat-card amber">
                <div class="stat-top"><span class="stat-label">Delivery Requests</span><span class="stat-icon-badge">🚚</span></div>
                <div class="stat-value">${deliveryRequests.length}</div>
                <div class="stat-foot">${pendingDeliveries} pending confirmation</div>
            </div>
            <div class="stat-card navy">
                <div class="stat-top"><span class="stat-label">Verified Pharmacies</span><span class="stat-icon-badge">💊</span></div>
                <div class="stat-value">${pharmacies.length}</div>
                <div class="stat-foot">${availability.length} confirmed stock entries</div>
            </div>
            <div class="stat-card cyan">
                <div class="stat-top"><span class="stat-label">Medical Alerts</span><span class="stat-icon-badge">📢</span></div>
                <div class="stat-value">${medicalNotifications.length}</div>
                <div class="stat-foot">Health &amp; pharmacy notices</div>
            </div>
        </div>

        <div class="admin-subtabs" role="tablist" aria-label="Medical Management Subsections">
            <button type="button" class="admin-subtab ${activeTab === "deliveries" ? "active" : ""}" data-medical-tab="deliveries">
                🚚 Delivery Requests (${deliveryRequests.length}${pendingDeliveries > 0 ? ` · ${pendingDeliveries} Pending` : ""})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "pharmacies" ? "active" : ""}" data-medical-tab="pharmacies">
                🏥 Pharmacies &amp; Stock (${pharmacies.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "notifications" ? "active" : ""}" data-medical-tab="notifications">
                📢 Medical Notifications (${medicalNotifications.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "users" ? "active" : ""}" data-medical-tab="users">
                👥 Medical Users &amp; Assistance (${medicalUsers.length})
            </button>
            <button type="button" class="admin-subtab ${activeTab === "logs" ? "active" : ""}" data-medical-tab="logs">
                📡 Delivery Logs
            </button>
        </div>

        <div id="medicalSectionBody"></div>
    `;

    bindAdminSectionTabs(container, navigateTo);

    container.querySelectorAll("[data-medical-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            sectionUiState.medicalSubTab = btn.dataset.medicalTab;
            renderAdminMedicalManagement(container, state, navigateTo);
        });
    });

    const body = container.querySelector("#medicalSectionBody");
    if (!body) return;

    if (activeTab === "logs") {
        body.innerHTML = renderSectionDeliveryLogsCardHtml("Medical", state);
        return;
    }

    if (activeTab === "deliveries") {
        body.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div>
                        <h3 id="medDeliveryHeading">🚚 Medicine Delivery &amp; Pickup Requests</h3>
                        <p style="font-size:13px;color:#64748b;">Review Medical user delivery requests, update fulfillment status, or remove cancelled/invalid requests.</p>
                    </div>
                </div>
                <div class="filter-bar cols-4" style="margin-bottom:18px;">
                    <div class="filter-field">
                        <label for="medDelSearch">Search Medicine, Pharmacy, Address, or Requester</label>
                        <input type="text" id="medDelSearch" value="${escapeHtml(medicalDeliveryFilter.search)}" placeholder="Medicine, pharmacy, address, user...">
                    </div>
                    <div class="filter-field">
                        <label for="medDelStatus">Request Status</label>
                        <select id="medDelStatus">
                            <option value="All" ${medicalDeliveryFilter.status === "All" ? "selected" : ""}>All Statuses</option>
                            ${DELIVERY_STATUSES.map((s) => `<option value="${escapeHtml(s)}" ${medicalDeliveryFilter.status === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="medDelMode">Fulfillment Mode</label>
                        <select id="medDelMode">
                            <option value="All" ${medicalDeliveryFilter.mode === "All" ? "selected" : ""}>Delivery &amp; Pickup</option>
                            <option value="delivery" ${medicalDeliveryFilter.mode === "delivery" ? "selected" : ""}>Home Delivery</option>
                            <option value="pickup" ${medicalDeliveryFilter.mode === "pickup" ? "selected" : ""}>Pharmacy Pickup</option>
                        </select>
                    </div>
                    <div class="filter-field">
                        <label for="medDelSort">Sort By</label>
                        <select id="medDelSort">
                            <option value="newest" ${medicalDeliveryFilter.sortOrder === "newest" ? "selected" : ""}>Newest First</option>
                            <option value="oldest" ${medicalDeliveryFilter.sortOrder === "oldest" ? "selected" : ""}>Oldest First</option>
                        </select>
                    </div>
                </div>
                <div id="medDeliveriesTableWrap"></div>
            </div>
        `;

        const userByUid = new Map(medicalUsers.map((u) => [u.id, u]));
        const statusPillClass = (status) => {
            if (status === "Delivered") return "pill-sent";
            if (status === "Cancelled") return "pill-high";
            if (status === "Accepted" || status === "Preparing" || status === "Out for Delivery") return "pill-scheduled";
            return "pill-medium";
        };

        const refreshDeliveriesTable = () => {
            const filtered = filterAdminDeliveryRequests(deliveryRequests, medicalUsers, medicalDeliveryFilter);
            const heading = body.querySelector("#medDeliveryHeading");
            if (heading) {
                heading.textContent = `🚚 Medicine Delivery & Pickup Requests (${filtered.length} of ${deliveryRequests.length})`;
            }
            const wrap = body.querySelector("#medDeliveriesTableWrap");
            if (!wrap) return;

            wrap.innerHTML = filtered.length === 0
                ? `<div class="empty-state"><div class="empty-state-icon">🚚</div><h4>No matching medicine delivery requests</h4><p>Requests submitted by Medical users will appear here for workflow review.</p></div>`
                : `
                    <div class="table-responsive">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Medicine &amp; Qty</th>
                                    <th>Requester</th>
                                    <th>Pharmacy</th>
                                    <th>Address / Pickup</th>
                                    <th>Status</th>
                                    <th>Admin Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((req) => {
                                    const requester = userByUid.get(req.uid);
                                    const currentStatus = req.status || "Pending";
                                    return `
                                        <tr>
                                            <td>
                                                <strong style="color:#172554;display:block;">${escapeHtml(req.medicineName || "Medicine")}</strong>
                                                <span style="font-size:12px;color:#475569;">Qty: ${escapeHtml(String(req.quantity || 1))} · ${escapeHtml(req.mode === "pickup" ? "Pharmacy Pickup" : "Delivery")}</span>
                                                ${req.notes ? `<div style="font-size:11.5px;color:#64748b;margin-top:3px;">Note: ${escapeHtml(req.notes)}</div>` : ""}
                                            </td>
                                            <td>
                                                <strong style="display:block;font-size:13px;">${escapeHtml(requester?.name || "Medical User")}</strong>
                                                <span style="font-size:12px;color:#64748b;">${escapeHtml(requester?.phone || req.uid || "")}</span>
                                                ${requester?.location ? `<div style="font-size:11.5px;color:#64748b;">📍 ${escapeHtml(requester.location)}</div>` : ""}
                                            </td>
                                            <td>
                                                <strong style="display:block;font-size:13px;">${escapeHtml(req.pharmacyName || "Manual Entry")}</strong>
                                                <span class="pill ${req.pharmacyVerified ? "pill-sent" : "pill-topic"}" style="margin-top:4px;">${req.pharmacyVerified ? "Verified Store" : "Unassigned"}</span>
                                            </td>
                                            <td style="max-width:220px;font-size:12.5px;color:#334155;">
                                                ${req.mode === "pickup" ? "Customer pickup at pharmacy" : escapeHtml(req.deliveryAddress || "—")}
                                                <div style="font-size:11px;color:#64748b;margin-top:3px;">${escapeHtml(formatFirestoreTimestamp(req.createdAt))}</div>
                                            </td>
                                            <td><span class="pill ${statusPillClass(currentStatus)}">${escapeHtml(currentStatus)}</span></td>
                                            <td>
                                                <div class="admin-inline-status">
                                                    <button type="button" class="btn btn-sm btn-outline view-delivery-details-btn" data-id="${escapeHtml(req.id)}">Details</button>
                                                    <select class="delivery-status-select" data-id="${escapeHtml(req.id)}" aria-label="Status for ${escapeHtml(req.medicineName || "request")}">
                                                        ${DELIVERY_STATUSES.map((s) => `<option value="${escapeHtml(s)}" ${currentStatus === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                                                    </select>
                                                    <button type="button" class="btn btn-sm btn-primary update-delivery-status-btn" data-id="${escapeHtml(req.id)}">Update</button>
                                                    <button type="button" class="btn btn-sm btn-danger delete-delivery-btn" data-id="${escapeHtml(req.id)}" data-name="${escapeHtml(req.medicineName || "request")}">Delete</button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join("")}
                            </tbody>
                        </table>
                    </div>
                `;

            wrap.querySelectorAll(".view-delivery-details-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const req = deliveryRequests.find((r) => r.id === btn.dataset.id);
                    if (!req) return;
                    openDeliveryRequestDetailModal(req, userByUid.get(req.uid));
                });
            });

            wrap.querySelectorAll(".update-delivery-status-btn").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const id = btn.dataset.id;
                    const select = wrap.querySelector(`.delivery-status-select[data-id="${CSS.escape(id)}"]`);
                    const nextStatus = select?.value;
                    if (!nextStatus) return;
                    btn.disabled = true;
                    try {
                        await adminUpdateDeliveryRequestStatus(id, nextStatus);
                        showToast(`Delivery request updated to "${nextStatus}".`, "success");
                    } catch (err) {
                        console.error(err);
                        showToast(err?.message || "Could not update delivery request status.", "error");
                        btn.disabled = false;
                    }
                });
            });

            wrap.querySelectorAll(".delete-delivery-btn").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const ok = await confirmModal({
                        title: "Delete Delivery Request",
                        message: `Delete medicine delivery request for "${btn.dataset.name}"?`,
                        confirmText: "Delete",
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await adminDeleteDeliveryRequest(btn.dataset.id);
                        showToast("Delivery request deleted.", "success");
                    } catch (err) {
                        console.error(err);
                        showToast(err?.message || "Could not delete delivery request.", "error");
                    }
                });
            });
        };

        body.querySelector("#medDelSearch")?.addEventListener("input", (e) => {
            medicalDeliveryFilter.search = e.target.value;
            refreshDeliveriesTable();
        });
        body.querySelector("#medDelStatus")?.addEventListener("change", (e) => {
            medicalDeliveryFilter.status = e.target.value;
            refreshDeliveriesTable();
        });
        body.querySelector("#medDelMode")?.addEventListener("change", (e) => {
            medicalDeliveryFilter.mode = e.target.value;
            refreshDeliveriesTable();
        });
        body.querySelector("#medDelSort")?.addEventListener("change", (e) => {
            medicalDeliveryFilter.sortOrder = e.target.value;
            refreshDeliveriesTable();
        });

        refreshDeliveriesTable();
        return;
    }

    if (activeTab === "pharmacies") {
        body.innerHTML = `
            <div class="charts-grid">
                <section class="card">
                    <div class="card-header">
                        <h3>🏥 Verified Pharmacies (${pharmacies.length})</h3>
                        <span class="pill pill-sent">Firestore /pharmacies</span>
                    </div>
                    <form id="adminPharmacyForm">
                        <input type="hidden" id="adminPharmacyId">
                        <div class="form-grid-2">
                            <div class="form-group"><label for="pharmName">Pharmacy Name <span class="required">*</span></label><input id="pharmName" required maxlength="160" placeholder="e.g., Apollo Care Pharmacy"></div>
                            <div class="form-group"><label for="pharmPhone">Contact Phone</label><input id="pharmPhone" maxlength="30" placeholder="+91 98765 43210"></div>
                            <div class="form-group"><label for="pharmArea">Area / Locality <span class="required">*</span></label><input id="pharmArea" required maxlength="120" placeholder="e.g., Gokulam"></div>
                            <div class="form-group"><label for="pharmPincode">Pincode</label><input id="pharmPincode" maxlength="12" placeholder="e.g., 570002"></div>
                            <div class="form-group"><label for="pharmCity">City</label><input id="pharmCity" maxlength="100" placeholder="e.g., Mysuru"></div>
                            <div class="form-group"><label for="pharmHours">Operating Hours</label><input id="pharmHours" maxlength="80" placeholder="e.g., 8:00 AM - 10:00 PM"></div>
                            <div class="form-group"><label for="pharmLat">Latitude (Optional)</label><input id="pharmLat" type="number" step="any" placeholder="12.3051"></div>
                            <div class="form-group"><label for="pharmLng">Longitude (Optional)</label><input id="pharmLng" type="number" step="any" placeholder="76.6552"></div>
                        </div>
                        <div class="form-group"><label for="pharmAddress">Street Address</label><input id="pharmAddress" maxlength="250" placeholder="Full street address"></div>
                        <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:13.5px;color:#1e293b;">
                            <input type="checkbox" id="pharmVerified" checked style="width:auto;"> Verified pharmacy visible to Medical users
                        </label>
                        <div class="modal-actions">
                            <button type="reset" class="btn btn-outline">Clear</button>
                            <button type="submit" class="btn btn-medical" id="savePharmacyBtn">Save Pharmacy</button>
                        </div>
                    </form>
                    <div class="table-responsive" style="margin-top:16px;">
                        <table class="data-table">
                            <thead><tr><th>Pharmacy</th><th>Area / Pincode</th><th>Status</th><th>Actions</th></tr></thead>
                            <tbody>
                                ${pharmacies.length
                                    ? pharmacies.map((p) => `
                                        <tr>
                                            <td><strong style="display:block;color:#172554;">${escapeHtml(p.name)}</strong><span style="font-size:12px;color:#64748b;">${escapeHtml(p.phone || "No phone")}</span></td>
                                            <td>${escapeHtml([p.area, p.city, p.pincode].filter(Boolean).join(", ") || p.address || "—")}</td>
                                            <td><span class="pill ${p.verified !== false ? "pill-sent" : "pill-high"}">${p.verified !== false ? "Verified" : "Hidden"}</span></td>
                                            <td>
                                                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                                    <button type="button" class="btn btn-sm btn-outline edit-pharmacy-btn" data-id="${escapeHtml(p.id)}">Edit</button>
                                                    <button type="button" class="btn btn-sm btn-danger delete-pharmacy-btn" data-id="${escapeHtml(p.id)}" data-name="${escapeHtml(p.name)}">Delete</button>
                                                </div>
                                            </td>
                                        </tr>
                                    `).join("")
                                    : `<tr><td colspan="4">No pharmacies added yet.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section class="card">
                    <div class="card-header">
                        <h3>💊 Confirmed Medicine Availability (${availability.length})</h3>
                        <span class="pill pill-topic">Firestore /medicineAvailability</span>
                    </div>
                    ${pharmacies.length === 0
                        ? `<p class="form-hint">Add at least one pharmacy on the left before recording confirmed medicine stock.</p>`
                        : `
                            <form id="adminAvailabilityForm">
                                <input type="hidden" id="adminAvailabilityId">
                                <div class="form-group">
                                    <label for="availPharmacyId">Pharmacy <span class="required">*</span></label>
                                    <select id="availPharmacyId" required>
                                        <option value="">Select pharmacy</option>
                                        ${pharmacies.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(`${p.name} (${p.area || p.city || p.pincode || "Directory"})`)}</option>`).join("")}
                                    </select>
                                </div>
                                <div class="form-grid-2">
                                    <div class="form-group"><label for="availMedicineName">Medicine Name <span class="required">*</span></label><input id="availMedicineName" required maxlength="160" placeholder="e.g., Paracetamol 500mg"></div>
                                    <div class="form-group"><label for="availGenericName">Generic Name</label><input id="availGenericName" maxlength="160" placeholder="e.g., Acetaminophen"></div>
                                </div>
                                <div class="form-group"><label for="availNotes">Notes</label><input id="availNotes" maxlength="200" placeholder="Optional pack size / confirmation note"></div>
                                <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;">
                                    <label style="display:flex;align-items:center;gap:6px;font-size:13.5px;">
                                        <input type="checkbox" id="availInStock" checked style="width:auto;"> Currently in stock
                                    </label>
                                    <label style="display:flex;align-items:center;gap:6px;font-size:13.5px;">
                                        <input type="checkbox" id="availConfirmed" checked style="width:auto;"> Confirmed by pharmacy
                                    </label>
                                </div>
                                <div class="modal-actions">
                                    <button type="reset" class="btn btn-outline">Clear</button>
                                    <button type="submit" class="btn btn-medical" id="saveAvailabilityBtn">Save Stock Entry</button>
                                </div>
                            </form>
                        `}
                    <div class="filter-bar" style="margin:16px 0 12px;">
                        <div class="filter-field">
                            <label for="medStockSearch">Search Medicine</label>
                            <input type="text" id="medStockSearch" value="${escapeHtml(medicalStockFilter.search)}" placeholder="Medicine or generic name...">
                        </div>
                        <div class="filter-field">
                            <label for="medStockPharmacyFilter">Pharmacy</label>
                            <select id="medStockPharmacyFilter">
                                <option value="All">All Pharmacies</option>
                                ${pharmacies.map((p) => `<option value="${escapeHtml(p.id)}" ${medicalStockFilter.pharmacyId === p.id ? "selected" : ""}>${escapeHtml(p.name)}</option>`).join("")}
                            </select>
                        </div>
                    </div>
                    <div id="medAvailabilityTableWrap"></div>
                </section>
            </div>
        `;

        const pharmForm = body.querySelector("#adminPharmacyForm");
        pharmForm?.addEventListener("input", () => { pharmForm.dataset.dirty = "true"; });
        pharmForm?.addEventListener("reset", () => {
            body.querySelector("#adminPharmacyId").value = "";
            body.querySelector("#savePharmacyBtn").textContent = "Save Pharmacy";
            pharmForm.dataset.dirty = "false";
        });
        pharmForm?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const btn = body.querySelector("#savePharmacyBtn");
            btn.disabled = true;
            try {
                await savePharmacyRecord({
                    id: body.querySelector("#adminPharmacyId").value || undefined,
                    name: body.querySelector("#pharmName").value,
                    phone: body.querySelector("#pharmPhone").value,
                    area: body.querySelector("#pharmArea").value,
                    pincode: body.querySelector("#pharmPincode").value,
                    city: body.querySelector("#pharmCity").value,
                    hours: body.querySelector("#pharmHours").value,
                    lat: body.querySelector("#pharmLat").value,
                    lng: body.querySelector("#pharmLng").value,
                    address: body.querySelector("#pharmAddress").value,
                    verified: body.querySelector("#pharmVerified").checked
                });
                pharmForm.dataset.dirty = "false";
                pharmForm.reset();
                showToast("Pharmacy record saved.", "success");
            } catch (err) {
                console.error(err);
                showToast(err?.message || "Could not save pharmacy record.", "error");
            } finally {
                btn.disabled = false;
            }
        });

        body.querySelectorAll(".edit-pharmacy-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const p = pharmacies.find((item) => item.id === btn.dataset.id);
                if (!p) return;
                body.querySelector("#adminPharmacyId").value = p.id;
                body.querySelector("#pharmName").value = p.name || "";
                body.querySelector("#pharmPhone").value = p.phone || "";
                body.querySelector("#pharmArea").value = p.area || "";
                body.querySelector("#pharmPincode").value = p.pincode || "";
                body.querySelector("#pharmCity").value = p.city || "";
                body.querySelector("#pharmHours").value = p.hours || "";
                body.querySelector("#pharmLat").value = p.lat ?? "";
                body.querySelector("#pharmLng").value = p.lng ?? "";
                body.querySelector("#pharmAddress").value = p.address || "";
                body.querySelector("#pharmVerified").checked = p.verified !== false;
                body.querySelector("#savePharmacyBtn").textContent = "Update Pharmacy";
                pharmForm.dataset.dirty = "false";
            });
        });

        body.querySelectorAll(".delete-pharmacy-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const ok = await confirmModal({
                    title: "Delete Pharmacy",
                    message: `Delete pharmacy "${btn.dataset.name}" from Firestore?`,
                    confirmText: "Delete",
                    danger: true
                });
                if (!ok) return;
                try {
                    await deletePharmacyRecord(btn.dataset.id);
                    showToast("Pharmacy deleted.", "success");
                } catch (err) {
                    console.error(err);
                    showToast(err?.message || "Could not delete pharmacy.", "error");
                }
            });
        });

        const availForm = body.querySelector("#adminAvailabilityForm");
        availForm?.addEventListener("input", () => { availForm.dataset.dirty = "true"; });
        availForm?.addEventListener("reset", () => {
            body.querySelector("#adminAvailabilityId").value = "";
            body.querySelector("#saveAvailabilityBtn").textContent = "Save Stock Entry";
            availForm.dataset.dirty = "false";
        });
        availForm?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const pharmId = body.querySelector("#availPharmacyId").value;
            const pharm = pharmacies.find((p) => p.id === pharmId);
            const btn = body.querySelector("#saveAvailabilityBtn");
            btn.disabled = true;
            try {
                await saveMedicineAvailabilityRecord({
                    id: body.querySelector("#adminAvailabilityId").value || undefined,
                    pharmacyId: pharmId,
                    pharmacyName: pharm?.name || "",
                    medicineName: body.querySelector("#availMedicineName").value,
                    genericName: body.querySelector("#availGenericName").value,
                    notes: body.querySelector("#availNotes").value,
                    available: body.querySelector("#availInStock").checked,
                    confirmedByPharmacy: body.querySelector("#availConfirmed").checked
                });
                availForm.dataset.dirty = "false";
                availForm.reset();
                showToast("Medicine availability saved.", "success");
            } catch (err) {
                console.error(err);
                showToast(err?.message || "Could not save availability record.", "error");
            } finally {
                btn.disabled = false;
            }
        });

        const refreshAvailabilityTable = () => {
            const wrap = body.querySelector("#medAvailabilityTableWrap");
            if (!wrap) return;
            const sq = medicalStockFilter.search.trim().toLowerCase();
            const filtered = availability.filter((item) => {
                const matchPharm = medicalStockFilter.pharmacyId === "All" || item.pharmacyId === medicalStockFilter.pharmacyId;
                const matchSearch =
                    !sq ||
                    (item.medicineName || "").toLowerCase().includes(sq) ||
                    (item.genericName || "").toLowerCase().includes(sq) ||
                    (item.pharmacyName || "").toLowerCase().includes(sq);
                return matchPharm && matchSearch;
            });

            wrap.innerHTML = filtered.length === 0
                ? `<p class="form-hint">No medicine availability entries match your filter.</p>`
                : `
                    <div class="table-responsive">
                        <table class="data-table">
                            <thead><tr><th>Medicine</th><th>Pharmacy</th><th>Availability</th><th>Actions</th></tr></thead>
                            <tbody>
                                ${filtered.map((item) => `
                                    <tr>
                                        <td>
                                            <strong style="display:block;color:#172554;">${escapeHtml(item.medicineName)}</strong>
                                            ${item.genericName ? `<span style="font-size:12px;color:#64748b;">Generic: ${escapeHtml(item.genericName)}</span>` : ""}
                                        </td>
                                        <td>${escapeHtml(item.pharmacyName || "—")}</td>
                                        <td>
                                            <span class="pill ${item.available && item.confirmedByPharmacy ? "pill-sent" : "pill-high"}">
                                                ${item.available ? (item.confirmedByPharmacy ? "Confirmed In Stock" : "Unconfirmed") : "Out of Stock"}
                                            </span>
                                        </td>
                                        <td>
                                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                                <button type="button" class="btn btn-sm btn-outline toggle-avail-btn" data-id="${escapeHtml(item.id)}">${item.available ? "Mark Out" : "Mark Available"}</button>
                                                <button type="button" class="btn btn-sm btn-danger delete-avail-btn" data-id="${escapeHtml(item.id)}">Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    </div>
                `;

            wrap.querySelectorAll(".toggle-avail-btn").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const item = availability.find((a) => a.id === btn.dataset.id);
                    if (!item) return;
                    btn.disabled = true;
                    try {
                        await saveMedicineAvailabilityRecord({
                            id: item.id,
                            pharmacyId: item.pharmacyId,
                            pharmacyName: item.pharmacyName,
                            medicineName: item.medicineName,
                            genericName: item.genericName || "",
                            notes: item.notes || "",
                            available: !item.available,
                            confirmedByPharmacy: item.confirmedByPharmacy !== false
                        });
                        showToast(`Updated stock status for ${item.medicineName}.`, "success");
                    } catch (err) {
                        console.error(err);
                        showToast("Could not update stock status.", "error");
                        btn.disabled = false;
                    }
                });
            });

            wrap.querySelectorAll(".delete-avail-btn").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const ok = await confirmModal({
                        title: "Delete Stock Entry",
                        message: "Remove this medicine availability entry?",
                        confirmText: "Delete",
                        danger: true
                    });
                    if (!ok) return;
                    try {
                        await deleteMedicineAvailabilityRecord(btn.dataset.id);
                        showToast("Availability record deleted.", "success");
                    } catch (err) {
                        console.error(err);
                        showToast("Could not delete record.", "error");
                    }
                });
            });
        };

        body.querySelector("#medStockSearch")?.addEventListener("input", (e) => {
            medicalStockFilter.search = e.target.value;
            refreshAvailabilityTable();
        });
        body.querySelector("#medStockPharmacyFilter")?.addEventListener("change", (e) => {
            medicalStockFilter.pharmacyId = e.target.value;
            refreshAvailabilityTable();
        });
        refreshAvailabilityTable();
        return;
    }

    if (activeTab === "notifications") {
        body.innerHTML = renderCategoryNotificationStudioHtml({
            category: "Medical",
            users,
            notifications: medicalNotifications,
            locationDatalist: locations,
            showMigrateBtn: true
        });
        bindCategoryNotificationStudio({
            container: body,
            category: "Medical",
            state,
            locationDatalist: locations,
            showMigrateBtn: true
        });
        return;
    }

    // Subtab 4: Medical Users & Medicine Assistance Activity
    const userByUid = new Map(medicalUsers.map((u) => [u.id, u]));
    body.innerHTML = `
        <div class="card">
            <div class="card-header">
                <div>
                    <h3 id="medUserDirHeading">${UI_ICONS.users} Medical Users Directory</h3>
                    <p style="font-size:13px;color:#64748b;">Manage Medical user locations, preferred pharmacy notes, and account records.</p>
                </div>
            </div>
            <div class="filter-bar cols-4" style="margin-bottom:18px;">
                <div class="filter-field">
                    <label for="medUserSearch">Search Name, Mobile, Area, or Pharmacy Note</label>
                    <input type="text" id="medUserSearch" value="${escapeHtml(medicalSectionUserFilter.search)}" placeholder="Name, +91..., area, pincode...">
                </div>
                <div class="filter-field">
                    <label for="medUserLocFilter">Location / Area</label>
                    <select id="medUserLocFilter">
                        <option value="All">All Locations</option>
                        ${[...new Set(medicalUsers.map((u) => u.location).filter(Boolean))].sort().map((loc) => `<option value="${escapeHtml(loc)}" ${medicalSectionUserFilter.location === loc ? "selected" : ""}>${escapeHtml(loc)}</option>`).join("")}
                    </select>
                </div>
                <div class="filter-field">
                    <label for="medUserPushFilter">Browser Push</label>
                    <select id="medUserPushFilter">
                        <option value="All" ${medicalSectionUserFilter.pushStatus === "All" ? "selected" : ""}>All Status</option>
                        <option value="enabled" ${medicalSectionUserFilter.pushStatus === "enabled" ? "selected" : ""}>Push Enabled</option>
                        <option value="disabled" ${medicalSectionUserFilter.pushStatus === "disabled" ? "selected" : ""}>Not Enabled</option>
                    </select>
                </div>
            </div>
            <div id="medUsersTableWrap"></div>
        </div>

        <div class="charts-grid">
            <section class="card">
                <div class="card-header">
                    <h3>💊 Medication Schedules (${reminders.length})</h3>
                    <span class="pill pill-cat">Medical Assistance</span>
                </div>
                ${reminders.length
                    ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Medicine</th><th>User</th><th>Schedule Window</th></tr></thead><tbody>
                        ${reminders.slice(0, 10).map((rem) => {
                            const owner = userByUid.get(rem.uid);
                            return `
                                <tr>
                                    <td><strong>${escapeHtml(rem.medicineName || "Medicine")}</strong><div style="font-size:12px;color:#64748b;">${escapeHtml(rem.prescribedSchedule || "")}</div></td>
                                    <td>${escapeHtml(owner?.name || rem.uid || "Medical User")}</td>
                                    <td>${escapeHtml(rem.startDate || "")} → ${escapeHtml(rem.endDate || "")}</td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody></table></div>`
                    : `<p class="form-hint">No medication reminders created by Medical users yet.</p>`}
            </section>

            <section class="card">
                <div class="card-header">
                    <h3>🔎 Recent Medicine Assistance Searches (${searches.length})</h3>
                    <span class="pill pill-topic">Search Insights</span>
                </div>
                ${searches.length
                    ? `<div class="table-responsive"><table class="data-table"><thead><tr><th>Search Query</th><th>User</th><th>When</th></tr></thead><tbody>
                        ${searches.slice(0, 10).map((s) => {
                            const owner = userByUid.get(s.uid);
                            return `
                                <tr>
                                    <td><strong>${escapeHtml(s.query || "")}</strong></td>
                                    <td>${escapeHtml(owner?.name || s.uid || "Medical User")}</td>
                                    <td>${escapeHtml(formatFirestoreTimestamp(s.createdAt))}</td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody></table></div>`
                    : `<p class="form-hint">No medicine searches recorded yet.</p>`}
            </section>
        </div>
    `;

    const refreshMedUsersTable = () => {
        const filtered = filterAdminUsersBySection(users, "Medical", medicalSectionUserFilter);
        const heading = body.querySelector("#medUserDirHeading");
        if (heading) {
            heading.innerHTML = `${UI_ICONS.users} Medical Users Directory (${filtered.length} of ${medicalUsers.length})`;
        }
        const wrap = body.querySelector("#medUsersTableWrap");
        if (!wrap) return;

        wrap.innerHTML = filtered.length === 0
            ? `<div class="empty-state"><div class="empty-state-icon">🏥</div><h4>No Medical users match your filters</h4><p>Medical accounts appear here after registering via Medical OTP login.</p></div>`
            : `
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Medical User &amp; Mobile</th>
                                <th>Area / City / Pincode</th>
                                <th>Preferred Pharmacy / Care Note</th>
                                <th>Browser Push</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filtered.map((u) => `
                                <tr>
                                    <td>
                                        <strong style="color:#172554;display:block;">${escapeHtml(u.name || "Medical User")}</strong>
                                        <span style="color:#64748b;font-size:12px;">${escapeHtml(u.phone || u.email || "")}</span>
                                    </td>
                                    <td>${escapeHtml(u.location || u.organization || "—")}</td>
                                    <td>${escapeHtml(u.shopName || "—")}</td>
                                    <td><span class="pill ${u.browserPushEnabled ? "pill-sent" : "pill-read"}">${u.browserPushEnabled ? "Enabled" : "Not Enabled"}</span></td>
                                    <td>
                                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                            <button type="button" class="btn btn-sm btn-outline med-user-edit-btn" data-uid="${escapeHtml(u.id)}">Edit Location</button>
                                            <button type="button" class="btn btn-sm btn-danger med-user-del-btn" data-uid="${escapeHtml(u.id)}" data-name="${escapeHtml(u.name || u.phone || "Medical User")}">Remove</button>
                                        </div>
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            `;

        wrap.querySelectorAll(".med-user-edit-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const user = medicalUsers.find((u) => u.id === btn.dataset.uid);
                if (user) openMedicalUserEditModal(user);
            });
        });
        wrap.querySelectorAll(".med-user-del-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const ok = await confirmModal({
                    title: "Remove Medical User",
                    message: `Remove Firestore profile for "${btn.dataset.name}"?`,
                    confirmText: "Remove",
                    danger: true
                });
                if (!ok) return;
                try {
                    await adminDeleteUser(btn.dataset.uid);
                    showToast(`Removed Medical profile for ${btn.dataset.name}.`, "success");
                } catch (err) {
                    console.error(err);
                    showToast(err?.message || "Failed to remove Medical user.", "error");
                }
            });
        });
    };

    body.querySelector("#medUserSearch")?.addEventListener("input", (e) => {
        medicalSectionUserFilter.search = e.target.value;
        refreshMedUsersTable();
    });
    body.querySelector("#medUserLocFilter")?.addEventListener("change", (e) => {
        medicalSectionUserFilter.location = e.target.value;
        refreshMedUsersTable();
    });
    body.querySelector("#medUserPushFilter")?.addEventListener("change", (e) => {
        medicalSectionUserFilter.pushStatus = e.target.value;
        refreshMedUsersTable();
    });
    refreshMedUsersTable();
}

function renderAcademicCatalogSectionsHtml(state, includeMigration = false) {
    const colleges = state.admin?.colleges || [];
    const classes = state.admin?.classes || [];
    const collegeOptions = colleges.map((item) =>
        `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`
    ).join("");

    return `
        <div class="card">
            <div class="card-header">
                <div><h3>Academic Catalogs &amp; Subject Management</h3><p style="font-size:13px;color:#64748b;">Catalogues secure student placement and authorized Teacher assignments.</p></div>
                ${includeMigration ? `<button type="button" class="btn btn-outline" id="migrateLocationNotifications">Migrate Existing Farmer/Medical Notices</button>` : ""}
            </div>
            <p class="form-hint">College, class, and semester identifiers cannot be renamed or deleted while student or teacher records depend on them. Manage subjects below or per class.</p>
        </div>

        <div class="charts-grid">
            <section class="card">
                <div class="card-header"><h3>Colleges (${colleges.length})</h3></div>
                <form id="collegeCatalogForm">
                    <input type="hidden" id="collegeCatalogId">
                    <div class="form-group"><label for="collegeCatalogName">College Name</label><input id="collegeCatalogName" required maxlength="120"></div>
                    <div class="form-group"><label for="collegeCatalogDescription">Description / Notes</label><textarea id="collegeCatalogDescription" rows="2" maxlength="500"></textarea></div>
                    <div class="modal-actions"><button type="reset" class="btn btn-outline">Clear</button><button type="submit" class="btn btn-primary" id="saveCollegeCatalog">Add College</button></div>
                </form>
                <div class="table-responsive"><table class="data-table"><thead><tr><th>College</th><th>Description</th><th>Actions</th></tr></thead><tbody>
                    ${colleges.length ? colleges.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.description || "—")}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-sm btn-outline edit-college-catalog" data-id="${escapeHtml(item.id)}">Edit</button><button type="button" class="btn btn-sm btn-danger delete-college-catalog" data-id="${escapeHtml(item.id)}" data-name="${escapeHtml(item.name)}">Delete</button></div></td></tr>`).join("") : `<tr><td colspan="3">No colleges configured yet.</td></tr>`}
                </tbody></table></div>
            </section>

            <section class="card">
                <div class="card-header"><h3>Classes, Semesters &amp; Subjects (${classes.length})</h3></div>
                <form id="classCatalogForm">
                    <input type="hidden" id="classCatalogId">
                    <div class="form-group"><label for="classCatalogCollege">College</label><select id="classCatalogCollege" required><option value="">Select college</option>${collegeOptions}</select></div>
                    <div class="form-grid-2">
                        <div class="form-group"><label for="classCatalogName">Class</label><input id="classCatalogName" required maxlength="120"></div>
                        <div class="form-group"><label for="classCatalogSemester">Semester</label><input id="classCatalogSemester" type="number" min="1" max="12" required></div>
                    </div>
                    <div class="form-group"><label for="classCatalogSubjects">Subjects</label><textarea id="classCatalogSubjects" rows="3" placeholder="One subject per line or comma-separated"></textarea></div>
                    <div class="modal-actions"><button type="reset" class="btn btn-outline">Clear</button><button type="submit" class="btn btn-primary" id="saveClassCatalog">Add Class</button></div>
                </form>
                <div class="table-responsive"><table class="data-table"><thead><tr><th>College</th><th>Class / Semester</th><th>Subjects</th><th>Actions</th></tr></thead><tbody>
                    ${classes.length ? classes.map((item) => `<tr><td>${escapeHtml(item.collegeName)}</td><td>${escapeHtml(item.className)} / ${escapeHtml(String(item.semester))}</td><td>${escapeHtml((item.subjects || []).join(", ") || "—")}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-sm btn-outline edit-class-catalog" data-id="${escapeHtml(item.id)}">Edit</button><button type="button" class="btn btn-sm btn-danger delete-class-catalog" data-id="${escapeHtml(item.id)}" data-name="${escapeHtml(`${item.collegeName} - ${item.className} Sem ${item.semester}`)}">Delete</button></div></td></tr>`).join("") : `<tr><td colspan="4">No classes configured yet.</td></tr>`}
                </tbody></table></div>
            </section>
        </div>

        <section class="card">
            <div class="card-header">
                <div><h3>Subject Management</h3><p style="font-size:13px;color:#64748b;">Add or remove individual subjects for any configured class and semester.</p></div>
            </div>
            ${classes.length ? `
                <form id="subjectCatalogForm">
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="subjectClassSelect">Target Class &amp; Semester</label>
                            <select id="subjectClassSelect" required>
                                ${classes.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(`${item.collegeName} — ${item.className} (Sem ${item.semester})`)}</option>`).join("")}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="newSubjectNameInput">Add Subject</label>
                            <div style="display:flex;gap:8px;">
                                <input id="newSubjectNameInput" maxlength="120" placeholder="e.g., Artificial Intelligence">
                                <button type="submit" class="btn btn-primary" id="addSubjectBtn">Add Subject</button>
                            </div>
                        </div>
                    </div>
                </form>
                <div id="subjectChipsContainer" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;"></div>
            ` : `<p class="form-hint">Add a college and class above before managing subjects.</p>`}
        </section>
    `;
}

function bindAcademicCatalogSections(container, state) {
    const colleges = state.admin?.colleges || [];
    const classes = state.admin?.classes || [];
    const collegeForm = container.querySelector("#collegeCatalogForm");
    const classForm = container.querySelector("#classCatalogForm");
    const subjectForm = container.querySelector("#subjectCatalogForm");
    [collegeForm, classForm, subjectForm].filter(Boolean).forEach((form) => {
        form.addEventListener("input", () => { form.dataset.dirty = "true"; });
        form.addEventListener("change", () => { form.dataset.dirty = "true"; });
    });

    const renderSubjectChips = () => {
        const select = container.querySelector("#subjectClassSelect");
        const chipsWrap = container.querySelector("#subjectChipsContainer");
        if (!select || !chipsWrap) return;
        const selected = classes.find((item) => item.id === select.value);
        const subjects = selected?.subjects || [];
        if (!subjects.length) {
            chipsWrap.innerHTML = `<span class="form-hint">No subjects configured for this class yet.</span>`;
            return;
        }
        chipsWrap.innerHTML = subjects.map((subject) => `
            <span class="teacher-chip" style="display:inline-flex;align-items:center;gap:8px;">
                ${escapeHtml(subject)}
                <button type="button" class="remove-subject-chip" data-subject="${escapeHtml(subject)}" aria-label="Remove ${escapeHtml(subject)}" style="background:none;border:none;color:#dc2626;cursor:pointer;font-weight:700;">✕</button>
            </span>
        `).join("");
        chipsWrap.querySelectorAll(".remove-subject-chip").forEach((btn) => {
            btn.addEventListener("click", async () => {
                if (!selected) return;
                const subjectToRemove = btn.dataset.subject;
                const nextSubjects = (selected.subjects || []).filter((s) => s !== subjectToRemove);
                btn.disabled = true;
                try {
                    await saveClassRecord({
                        id: selected.id,
                        collegeName: selected.collegeName,
                        className: selected.className,
                        semester: Number(selected.semester),
                        subjects: nextSubjects
                    });
                    showToast(`Removed subject "${subjectToRemove}".`, "success");
                } catch (error) {
                    console.error(error);
                    showToast(error?.message || "Could not remove subject.", "error");
                    btn.disabled = false;
                }
            });
        });
    };

    container.querySelector("#subjectClassSelect")?.addEventListener("change", () => {
        if (subjectForm) subjectForm.dataset.dirty = "false";
        renderSubjectChips();
    });
    subjectForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const select = container.querySelector("#subjectClassSelect");
        const input = container.querySelector("#newSubjectNameInput");
        const btn = container.querySelector("#addSubjectBtn");
        const selected = classes.find((item) => item.id === select?.value);
        const newSubject = input?.value.trim();
        if (!selected || !newSubject) {
            showToast("Select a class and enter a subject name.", "warning");
            return;
        }
        if ((selected.subjects || []).some((s) => s.toLowerCase() === newSubject.toLowerCase())) {
            showToast("This subject is already configured for the selected class.", "warning");
            return;
        }
        btn.disabled = true;
        try {
            await saveClassRecord({
                id: selected.id,
                collegeName: selected.collegeName,
                className: selected.className,
                semester: Number(selected.semester),
                subjects: [...(selected.subjects || []), newSubject]
            });
            subjectForm.dataset.dirty = "false";
            input.value = "";
            showToast(`Added subject "${newSubject}".`, "success");
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Could not add subject.", "error");
        } finally {
            btn.disabled = false;
        }
    });
    renderSubjectChips();

    container.querySelectorAll(".delete-college-catalog").forEach((button) => {
        button.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Delete College",
                message: `Delete college "${button.dataset.name}"? Only unused colleges can be removed.`,
                confirmText: "Delete College",
                danger: true
            });
            if (!ok) return;
            button.disabled = true;
            try {
                await deleteCollegeRecord(button.dataset.id);
                showToast("College deleted.", "success");
            } catch (error) {
                console.error(error);
                showToast(error?.message || "Could not delete college.", "error");
                button.disabled = false;
            }
        });
    });

    container.querySelectorAll(".delete-class-catalog").forEach((button) => {
        button.addEventListener("click", async () => {
            const ok = await confirmModal({
                title: "Delete Class",
                message: `Delete class "${button.dataset.name}"? Only unused classes can be removed.`,
                confirmText: "Delete Class",
                danger: true
            });
            if (!ok) return;
            button.disabled = true;
            try {
                await deleteClassRecord(button.dataset.id);
                showToast("Class deleted.", "success");
            } catch (error) {
                console.error(error);
                showToast(error?.message || "Could not delete class.", "error");
                button.disabled = false;
            }
        });
    });

    container.querySelectorAll(".edit-college-catalog").forEach((button) => {
        button.addEventListener("click", () => {
            const college = colleges.find((item) => item.id === button.dataset.id);
            if (!college) return;
            collegeForm.querySelector("#collegeCatalogId").value = college.id;
            collegeForm.querySelector("#collegeCatalogName").value = college.name || "";
            collegeForm.querySelector("#collegeCatalogDescription").value = college.description || "";
            collegeForm.querySelector("#saveCollegeCatalog").textContent = "Save College";
            collegeForm.dataset.dirty = "false";
        });
    });
    collegeForm?.addEventListener("reset", () => {
        collegeForm.querySelector("#collegeCatalogId").value = "";
        collegeForm.dataset.dirty = "false";
        collegeForm.querySelector("#saveCollegeCatalog").textContent = "Add College";
    });
    collegeForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = collegeForm.querySelector("#saveCollegeCatalog");
        button.disabled = true;
        try {
            await saveCollegeRecord({
                id: collegeForm.querySelector("#collegeCatalogId").value || undefined,
                name: collegeForm.querySelector("#collegeCatalogName").value.trim(),
                description: collegeForm.querySelector("#collegeCatalogDescription").value.trim()
            });
            collegeForm.dataset.dirty = "false";
            collegeForm.reset();
            showToast("College record saved.", "success");
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Could not save college.", "error");
        } finally {
            button.disabled = false;
        }
    });

    container.querySelectorAll(".edit-class-catalog").forEach((button) => {
        button.addEventListener("click", () => {
            const classRecord = classes.find((item) => item.id === button.dataset.id);
            if (!classRecord) return;
            classForm.querySelector("#classCatalogId").value = classRecord.id;
            classForm.querySelector("#classCatalogCollege").value = classRecord.collegeName || "";
            classForm.querySelector("#classCatalogName").value = classRecord.className || "";
            classForm.querySelector("#classCatalogSemester").value = String(classRecord.semester || "");
            classForm.querySelector("#classCatalogSubjects").value = (classRecord.subjects || []).join("\n");
            classForm.querySelector("#saveClassCatalog").textContent = "Save Class";
            classForm.dataset.dirty = "false";
        });
    });
    classForm?.addEventListener("reset", () => {
        classForm.querySelector("#classCatalogId").value = "";
        classForm.dataset.dirty = "false";
        classForm.querySelector("#saveClassCatalog").textContent = "Add Class";
    });
    classForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = classForm.querySelector("#saveClassCatalog");
        button.disabled = true;
        try {
            const subjects = classForm.querySelector("#classCatalogSubjects").value
                .split(/[\n,]/).map((subject) => subject.trim()).filter(Boolean);
            await saveClassRecord({
                id: classForm.querySelector("#classCatalogId").value || undefined,
                collegeName: classForm.querySelector("#classCatalogCollege").value,
                className: classForm.querySelector("#classCatalogName").value.trim(),
                semester: Number(classForm.querySelector("#classCatalogSemester").value),
                subjects
            });
            classForm.dataset.dirty = "false";
            classForm.reset();
            showToast("Class record saved.", "success");
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Could not save class.", "error");
        } finally {
            button.disabled = false;
        }
    });

    container.querySelector("#migrateLocationNotifications")?.addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const confirmed = await confirmModal({
            title: "Migrate Existing Location Data",
            message: "This marks existing Farmer and Medical notifications without location targeting as global and derives location keys for existing profiles.",
            confirmText: "Migrate"
        });
        if (!confirmed) return;
        button.disabled = true;
        try {
            const result = await migrateLocationScopedNotifications();
            showToast(`Updated ${result.data.updatedProfiles} profiles and ${result.data.updatedNotifications} notifications.`, "success");
        } catch (error) {
            console.error(error);
            showToast(error?.message || "Migration failed.", "error");
        } finally {
            button.disabled = false;
        }
    });
}
