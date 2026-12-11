import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    setDoc,
    query,
    where,
    collectionGroup,
    onSnapshot,
    serverTimestamp,
    writeBatch
} from "firebase/firestore";
import { getToken, onMessage } from "firebase/messaging";
import { API_BASE_URL, db, getMessagingInstance, FCM_VAPID_KEY } from "./firebase.js";
import { callBackend } from "./api.js";
import {
    buildScheduledIso,
    playNotificationSound,
    showToast,
    buildAudienceLocationKeys
} from "./utils.js";

/**
 * Sorts notification items by scheduledIso (or notifyDate/notifyTime) descending/ascending.
 */
export function sortNotificationsByDate(list, order = "newest") {
    return [...list].sort((a, b) => {
        const timeA = new Date(
            a.scheduledIso || buildScheduledIso(a.notifyDate, a.notifyTime)
        ).getTime();
        const timeB = new Date(
            b.scheduledIso || buildScheduledIso(b.notifyDate, b.notifyTime)
        ).getTime();
        return order === "oldest" ? timeA - timeB : timeB - timeA;
    });
}

/**
 * Defensive client-side filter ensuring only Sent notifications for a specific
 * category are passed to category dashboards (mirrors firestore.rules).
 */
export function filterNotificationsForCategory(list, category, requiredStatus = "Sent", locationKeys = null) {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return (list || []).filter(
        (item) =>
            item &&
            item.category === category &&
            (!requiredStatus || item.status === requiredStatus) &&
            (!item.expiryDate || item.expiryDate >= todayKey) &&
            (!locationKeys ||
                !item.audienceLocations ||
                item.audienceLocations.some((key) => locationKeys.includes(key)))
    );
}

/**
 * Real-time listener for regular users:
 * Subscribes strictly to Sent notifications matching the user's assigned category.
 */
export function subscribeUserNotifications(category, locationKeys = [], onData, onError) {
    const constraints = [
        where("category", "==", category),
        where("status", "==", "Sent")
    ];
    if (category === "Farmer" || category === "Medical") {
        constraints.push(where("audienceLocations", "array-contains-any", locationKeys.length ? locationKeys : ["all"]));
    }
    const q = query(collection(db, "notifications"), ...constraints);

    return onSnapshot(
        q,
        (snapshot) => {
            const rawItems = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
            const categoryItems = filterNotificationsForCategory(
                rawItems,
                category,
                "Sent",
                category === "Farmer" || category === "Medical" ? locationKeys : null
            );
            onData(sortNotificationsByDate(categoryItems, "newest"));
        },
        (error) => {
            console.error("User notifications subscription error:", error);
            if (onError) onError(error);
        }
    );
}

/**
 * Real-time listener for per-user read/unread notification states.
 * Stored under /users/{uid}/notificationStates/{notificationId}.
 */
export function subscribeUserReadStates(uid, onData) {
    const statesRef = collection(db, "users", uid, "notificationStates");
    return onSnapshot(
        statesRef,
        (snapshot) => {
            const stateMap = new Map();
            snapshot.forEach((docSnap) => {
                stateMap.set(docSnap.id, docSnap.data());
            });
            onData(stateMap);
        },
        (error) => {
            console.error("Read state subscription error:", error);
        }
    );
}

/**
 * Real-time listener for Admins: retrieves notifications (Scheduled + Sent),
 * optionally scoped to a single category (`Student`, `Farmer`, or `Medical`).
 */
export function subscribeAdminNotifications(onData, onError, category = null) {
    const source = category
        ? query(collection(db, "notifications"), where("category", "==", category))
        : collection(db, "notifications");
    return onSnapshot(
        source,
        (snapshot) => {
            const items = snapshot.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((item) => !category || item.category === category);
            onData(sortNotificationsByDate(items, "newest"));
        },
        (error) => {
            console.error("Admin notifications subscription error:", error);
            if (onError) onError(error);
        }
    );
}

/**
 * Real-time listener for Admins scoped strictly to one category's notifications.
 */
export function subscribeAdminNotificationsByCategory(category, onData, onError) {
    return subscribeAdminNotifications(onData, onError, category);
}

/**
 * Real-time listener for Admins: retrieves registered users,
 * optionally scoped to a single category (`Student`, `Farmer`, or `Medical`).
 */
export function subscribeAllUsers(onData, onError, category = null) {
    const source = category
        ? query(collection(db, "users"), where("category", "==", category))
        : collection(db, "users");
    return onSnapshot(
        source,
        (snapshot) => {
            const users = snapshot.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((u) => !category || u.category === category);
            onData(users);
        },
        (error) => {
            console.error("Admin users subscription error:", error);
            if (onError) onError(error);
        }
    );
}

/**
 * Real-time listener for Admins scoped strictly to one category's users.
 */
export function subscribeAdminUsersByCategory(category, onData, onError) {
    return subscribeAllUsers(onData, onError, category);
}

/**
 * Real-time listener for Admins: retrieves delivery audit logs from /deliveryLogs,
 * optionally scoped to a single category (`Student`, `Farmer`, or `Medical`).
 */
export function subscribeDeliveryLogs(onData, onError, category = null) {
    const source = category
        ? query(collection(db, "deliveryLogs"), where("category", "==", category))
        : collection(db, "deliveryLogs");
    return onSnapshot(
        source,
        (snapshot) => {
            const logs = snapshot.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((log) => !category || log.category === category);
            logs.sort((a, b) => {
                const msA = a.dispatchedAt?.toMillis ? a.dispatchedAt.toMillis() : 0;
                const msB = b.dispatchedAt?.toMillis ? b.dispatchedAt.toMillis() : 0;
                return msB - msA;
            });
            onData(logs);
        },
        (error) => {
            console.error("Delivery logs subscription error:", error);
            if (onError) onError(error);
        }
    );
}

/**
 * Real-time listener for Admins scoped strictly to one category's delivery audit logs.
 */
export function subscribeDeliveryLogsByCategory(category, onData, onError) {
    return subscribeDeliveryLogs(onData, onError, category);
}

export function subscribeAdminCatalogs(onData, onError) {
    let colleges = [];
    let classes = [];
    let academicNotifications = [];
    let teacherAssignments = [];
    const sources = [
        ["colleges", collection(db, "colleges"), (items) => { colleges = items; }],
        ["classes", collection(db, "classes"), (items) => { classes = items; }],
        ["academicNotifications", collection(db, "academicNotifications"), (items) => { academicNotifications = items; }],
        ["teacherAssignments", collectionGroup(db, "assignments"), (items) => { teacherAssignments = items; }]
    ];
    const publishWithAssignments = () => onData({ colleges, classes, academicNotifications, teacherAssignments });
    const subscriptions = sources.map(([collectionName, source, update]) =>
        onSnapshot(
            source,
            (snapshot) => {
                update(snapshot.docs.map((item) => ({ id: item.id, ...item.data(), teacherUid: item.ref.parent.parent?.id })));
                publishWithAssignments();
            },
            (error) => {
                console.error(`Admin ${collectionName} subscription error:`, error);
                if (onError) onError(error);
            }
        )
    );
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
}

/**
 * Real-time listener for Admins: subscribes to Medical Assistance & Delivery collections.
 */
export function subscribeAdminMedicalData(onData, onError) {
    const medicalData = {
        pharmacies: [],
        availability: [],
        deliveryRequests: [],
        reminders: [],
        searches: [],
        errors: {}
    };

    const sortByCreatedDesc = (items) =>
        [...items].sort((a, b) => {
            const msA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const msB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return msB - msA;
        });

    const emit = () =>
        onData({
            ...medicalData,
            errors: { ...medicalData.errors }
        });

    const sources = [
        [
            "pharmacies",
            collection(db, "pharmacies"),
            (items) => {
                medicalData.pharmacies = [...items].sort((a, b) =>
                    String(a.name || "").localeCompare(String(b.name || ""))
                );
            }
        ],
        [
            "medicineAvailability",
            collection(db, "medicineAvailability"),
            (items) => {
                medicalData.availability = sortByCreatedDesc(items);
            }
        ],
        [
            "deliveryRequests",
            collection(db, "deliveryRequests"),
            (items) => {
                medicalData.deliveryRequests = sortByCreatedDesc(items);
            }
        ],
        [
            "medicationReminders",
            collection(db, "medicationReminders"),
            (items) => {
                medicalData.reminders = sortByCreatedDesc(items);
            }
        ],
        [
            "medicineSearches",
            collection(db, "medicineSearches"),
            (items) => {
                medicalData.searches = sortByCreatedDesc(items);
            }
        ]
    ];

    const subscriptions = sources.map(([key, source, update]) =>
        onSnapshot(
            source,
            (snapshot) => {
                delete medicalData.errors[key];
                update(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
                emit();
            },
            (error) => {
                console.error(`Admin ${key} subscription error:`, error);
                medicalData.errors[key] = error;
                emit();
                if (onError) onError(error, key);
            }
        )
    );

    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
}

/**
 * Admin Action: Create a new notification (either Send Immediately or Scheduled).
 */
export async function createNotification(payload, adminUser) {
    const status = payload.status === "Scheduled" ? "Scheduled" : "Sent";
    const scheduledIso = buildScheduledIso(payload.notifyDate, payload.notifyTime);

    const docData = {
        title: payload.title.trim(),
        message: payload.message.trim(),
        category: payload.category,
        topic: payload.topic || "General Announcement",
        priority: payload.priority || "Medium",
        location: payload.location || "All locations",
        audienceLocations: buildAudienceLocationKeys(payload.location),
        expiryDate: payload.expiryDate || "",
        notifyDate: payload.notifyDate,
        notifyTime: payload.notifyTime,
        scheduledIso,
        status,
        createdBy: adminUser.uid,
        createdByName: adminUser.name || adminUser.email || "Admin",
        createdAt: serverTimestamp(),
        sentAt: status === "Sent" ? serverTimestamp() : null
    };

    const docRef = await addDoc(collection(db, "notifications"), docData);
    if (API_BASE_URL && status === "Sent") {
        callBackend("dispatchNotificationPush", { notificationId: docRef.id }).catch(() => {});
    }
    return docRef;
}

/**
 * Admin Action: Update an existing notification.
 */
export async function updateNotification(notificationId, payload) {
    const status = payload.status === "Scheduled" ? "Scheduled" : "Sent";
    const scheduledIso = buildScheduledIso(payload.notifyDate, payload.notifyTime);

    const updates = {
        title: payload.title.trim(),
        message: payload.message.trim(),
        category: payload.category,
        topic: payload.topic || "General Announcement",
        priority: payload.priority || "Medium",
        location: payload.location || "All locations",
        audienceLocations: buildAudienceLocationKeys(payload.location),
        expiryDate: payload.expiryDate || "",
        notifyDate: payload.notifyDate,
        notifyTime: payload.notifyTime,
        scheduledIso,
        status,
        updatedAt: serverTimestamp()
    };

    if (status === "Sent") {
        updates.sentAt = serverTimestamp();
    }

    return updateDoc(doc(db, "notifications", notificationId), updates);
}

/**
 * Admin Action: Delete a notification.
 */
export async function deleteNotification(notificationId) {
    return deleteDoc(doc(db, "notifications", notificationId));
}

/**
 * Admin Action: Immediately publish a Scheduled notification.
 */
export async function sendNotificationNow(notificationId) {
    await updateDoc(doc(db, "notifications", notificationId), {
        status: "Sent",
        sentAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });
    if (API_BASE_URL) {
        callBackend("dispatchNotificationPush", { notificationId }).catch(() => {});
    }
}

/**
 * Admin Action: Update a user's category or role from User Management.
 * When updating `role`, attempts to sync Firebase Auth custom claims via Cloud Functions
 * first, falling back cleanly to Firestore update when Cloud Functions aren't deployed.
 */
export async function adminUpdateUser(userId, updates) {
    const profileUpdates = { ...updates };
    if (updates && typeof updates.role === "string") {
        await callBackend("setUserAdminRole", { targetUid: userId, role: updates.role });
        delete profileUpdates.role;
    }

    if (typeof profileUpdates.category === "string" && profileUpdates.role === undefined) {
        profileUpdates.role = profileUpdates.category.toLowerCase();
    }

    if (Object.keys(profileUpdates).length === 0) {
        return;
    }

    return updateDoc(doc(db, "users", userId), {
        ...profileUpdates,
        updatedAt: serverTimestamp()
    });
}

export async function provisionTeacherAccount(payload) {
    return callBackend("createTeacherAccount", payload);
}

export async function saveCollegeRecord(payload) {
    return callBackend("saveCollegeRecord", payload);
}

export async function deleteCollegeRecord(id) {
    return callBackend("deleteCollegeRecord", { id });
}

export async function saveClassRecord(payload) {
    return callBackend("saveClassRecord", payload);
}

export async function deleteClassRecord(id) {
    return callBackend("deleteClassRecord", { id });
}

export async function updateStudentAcademicProfile(payload) {
    return callBackend("updateStudentAcademicProfile", payload);
}

export async function updateTeacherAssignments(payload) {
    return callBackend("updateTeacherAssignments", payload);
}

export async function migrateLocationScopedNotifications() {
    return callBackend("migrateLocationScopedNotifications", {});
}

export async function createAcademicAnnouncement(payload, adminUser) {
    return addDoc(collection(db, "academicNotifications"), {
        type: "announcement",
        title: payload.title.trim(),
        description: payload.description.trim(),
        collegeName: payload.collegeName.trim(),
        class: payload.className.trim(),
        semester: Number(payload.semester),
        priority: payload.priority || "Medium",
        status: "Published",
        createdBy: adminUser.uid,
        createdByName: adminUser.name || adminUser.email || "Admin",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });
}

export async function deleteAcademicAnnouncement(id) {
    return deleteDoc(doc(db, "academicNotifications", id));
}

const ADMIN_DELIVERY_STATUSES = [
    "Pending",
    "Accepted",
    "Preparing",
    "Out for Delivery",
    "Delivered",
    "Cancelled"
];

/**
 * Admin Action: Create or update a verified pharmacy record in /pharmacies.
 */
export async function savePharmacyRecord(payload) {
    const name = String(payload.name || "").trim();
    const phone = String(payload.phone || "").trim();
    const area = String(payload.area || "").trim();
    const city = String(payload.city || "").trim();
    const pincode = String(payload.pincode || "").trim();
    const address = String(payload.address || "").trim();
    const hours = String(payload.hours || "").trim();
    const lat = payload.lat !== "" && payload.lat !== null && payload.lat !== undefined ? Number(payload.lat) : null;
    const lng = payload.lng !== "" && payload.lng !== null && payload.lng !== undefined ? Number(payload.lng) : null;

    if (!name) {
        throw new Error("Pharmacy name is required.");
    }
    if (!area && !address && !pincode && !city) {
        throw new Error("Provide at least an area, city, pincode, or address.");
    }

    const docData = {
        name,
        phone,
        area,
        city,
        pincode,
        address,
        hours,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        verified: payload.verified !== false,
        updatedAt: serverTimestamp()
    };

    if (payload.id) {
        await updateDoc(doc(db, "pharmacies", payload.id), docData);
        return payload.id;
    }

    const created = await addDoc(collection(db, "pharmacies"), {
        ...docData,
        createdAt: serverTimestamp()
    });
    return created.id;
}

/**
 * Admin Action: Delete a pharmacy record.
 */
export async function deletePharmacyRecord(pharmacyId) {
    return deleteDoc(doc(db, "pharmacies", pharmacyId));
}

/**
 * Admin Action: Create or update confirmed medicine availability for a pharmacy.
 */
export async function saveMedicineAvailabilityRecord(payload) {
    const pharmacyId = String(payload.pharmacyId || "").trim();
    const pharmacyName = String(payload.pharmacyName || "").trim();
    const medicineName = String(payload.medicineName || "").trim();
    const genericName = String(payload.genericName || "").trim();
    const notes = String(payload.notes || "").trim();

    if (!pharmacyId || !pharmacyName || !medicineName) {
        throw new Error("Select a pharmacy and enter a medicine name.");
    }

    const docData = {
        pharmacyId,
        pharmacyName,
        medicineName,
        genericName,
        available: payload.available !== false,
        confirmedByPharmacy: payload.confirmedByPharmacy !== false,
        notes,
        updatedAt: serverTimestamp()
    };

    if (payload.id) {
        await updateDoc(doc(db, "medicineAvailability", payload.id), docData);
        return payload.id;
    }

    const created = await addDoc(collection(db, "medicineAvailability"), {
        ...docData,
        createdAt: serverTimestamp()
    });
    return created.id;
}

/**
 * Admin Action: Delete a medicine availability record.
 */
export async function deleteMedicineAvailabilityRecord(recordId) {
    return deleteDoc(doc(db, "medicineAvailability", recordId));
}

/**
 * Admin Action: Update the workflow status of a Medical delivery request.
 */
export async function adminUpdateDeliveryRequestStatus(requestId, status, adminNote = "") {
    if (!ADMIN_DELIVERY_STATUSES.includes(status)) {
        throw new Error("Invalid delivery request status.");
    }
    return updateDoc(doc(db, "deliveryRequests", requestId), {
        status,
        pharmacyConfirmed: ["Accepted", "Preparing", "Out for Delivery", "Delivered"].includes(status),
        adminNote: String(adminNote || "").trim(),
        updatedAt: serverTimestamp()
    });
}

/**
 * Admin Action: Delete a Medical delivery request record.
 */
export async function adminDeleteDeliveryRequest(requestId) {
    return deleteDoc(doc(db, "deliveryRequests", requestId));
}

/**
 * Admin Action: Delete a user account and associated records via Cloud Function.
 */
export async function adminDeleteUser(userId) {
    return callBackend("deleteUserAccount", { targetUid: userId });
}

/**
 * Client-side scheduler helper (runs while an Admin is signed in).
 * Uses an in-flight guard so overlapping 15-second ticks do not re-dispatch the same item.
 */
let isProcessingSchedule = false;

export async function processDueScheduledNotifications(notifications) {
    if (isProcessingSchedule) return 0;

    const nowMs = Date.now();
    const dueItems = notifications.filter((item) => {
        if (item.status !== "Scheduled") return false;
        const scheduledMs = new Date(
            item.scheduledIso || buildScheduledIso(item.notifyDate, item.notifyTime)
        ).getTime();
        return !Number.isNaN(scheduledMs) && scheduledMs <= nowMs;
    });

    if (dueItems.length === 0) return 0;

    isProcessingSchedule = true;
    try {
        await Promise.all(
            dueItems.map(async (item) => {
                await updateDoc(doc(db, "notifications", item.id), {
                    status: "Sent",
                    sentAt: serverTimestamp()
                });
                if (API_BASE_URL) {
                    callBackend("dispatchNotificationPush", { notificationId: item.id }).catch(() => {});
                }
            })
        );
        return dueItems.length;
    } finally {
        isProcessingSchedule = false;
    }
}

/**
 * Per-User Action: Mark a notification as Read or Unread.
 */
export async function setNotificationReadState(uid, notificationId, isRead) {
    const ref = doc(db, "users", uid, "notificationStates", notificationId);
    return setDoc(
        ref,
        {
            read: Boolean(isRead),
            updatedAt: serverTimestamp()
        },
        { merge: true }
    );
}

/**
 * Per-User Action: Mark all visible unread notifications as Read in a batch.
 */
export async function markAllNotificationsAsRead(uid, notificationIds) {
    if (!notificationIds.length) return;
    const batch = writeBatch(db);
    notificationIds.forEach((id) => {
        const ref = doc(db, "users", uid, "notificationStates", id);
        batch.set(
            ref,
            { read: true, updatedAt: serverTimestamp() },
            { merge: true }
        );
    });
    return batch.commit();
}

/**
 * Browser Notification & FCM Registration
 */
export async function enableBrowserNotifications(uid) {
    if (!("Notification" in window)) {
        showToast("This browser does not support desktop notifications.", "warning");
        return false;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
        showToast("Notification permission was denied or dismissed.", "warning");
        return false;
    }

    let fcmToken = null;
    try {
        if ("serviceWorker" in navigator) {
            const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
            const messaging = await getMessagingInstance();

            if (messaging && FCM_VAPID_KEY) {
                fcmToken = await getToken(messaging, {
                    vapidKey: FCM_VAPID_KEY,
                    serviceWorkerRegistration: registration
                });
            }
        }
    } catch (error) {
        console.warn("FCM token setup skipped (real-time Web Notifications still active):", error);
    }

    const userUpdate = {
        browserPushEnabled: true,
        updatedAt: serverTimestamp()
    };
    if (fcmToken) {
        userUpdate.fcmToken = fcmToken;
    }

    await updateDoc(doc(db, "users", uid), userUpdate);

    playNotificationSound();
    new Notification("SmartNotify Alerts Enabled", {
        body: "You will now receive real-time notifications for your category.",
        icon: "/favicon.svg"
    });

    showToast("Browser notifications enabled successfully!", "success");
    return true;
}

/**
 * Attaches foreground FCM push listener when messaging is supported.
 */
export async function attachForegroundFcmListener() {
    const messaging = await getMessagingInstance();
    if (!messaging) return null;

    return onMessage(messaging, (payload) => {
        const title = payload.notification?.title || payload.data?.title || "SmartNotify Alert";
        const body = payload.notification?.body || payload.data?.message || "";
        playNotificationSound();
        showToast(body, "info", title);

        if ("Notification" in window && Notification.permission === "granted") {
            new Notification(title, {
                body,
                icon: "/favicon.svg"
            });
        }
    });
}

/**
 * Triggers a browser notification + chime for newly arrived real-time Sent notifications
 * without re-alerting for notifications the user has already seen.
 */
export function notifyNewIncomingAlerts(uid, notifications, readStatesMap, isInitialLoad) {
    const storageKey = `smartnotify_seen_push_${uid}`;
    const alertedIds = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]"));

    // On initial snapshot load, seed existing Sent IDs so login doesn't spam old alerts
    if (isInitialLoad) {
        notifications.forEach((n) => alertedIds.add(n.id));
        localStorage.setItem(storageKey, JSON.stringify([...alertedIds]));
        return;
    }

    let alertedAny = false;

    notifications.forEach((notif) => {
        const isRead = readStatesMap.get(notif.id)?.read === true;
        if (alertedIds.has(notif.id) || isRead) return;

        alertedIds.add(notif.id);
        alertedAny = true;

        showToast(
            notif.message,
            notif.priority === "High" ? "warning" : "info",
            `New ${notif.category} Alert: ${notif.title}`
        );

        if ("Notification" in window && Notification.permission === "granted") {
            new Notification(`[${notif.category} • ${notif.priority}] ${notif.title}`, {
                body: notif.message,
                icon: "/favicon.svg",
                tag: notif.id
            });
        }
    });

    if (alertedAny) {
        playNotificationSound();
        localStorage.setItem(storageKey, JSON.stringify([...alertedIds]));
    }
}
