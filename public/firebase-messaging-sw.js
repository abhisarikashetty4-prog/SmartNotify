/* eslint-disable no-undef */
// Firebase Cloud Messaging Background Service Worker for SmartNotify.
// Handles push notifications received when the web app is in the background or closed.

importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");

firebase.initializeApp({
    apiKey: "AIzaSyBHDrhHgKfUP_CpkfnG9a1IQjZdwAixMuc",
    authDomain: "smartnotify-24d7d.firebaseapp.com",
    projectId: "smartnotify-24d7d",
    storageBucket: "smartnotify-24d7d.firebasestorage.app",
    messagingSenderId: "124845269857",
    appId: "1:124845269857:web:a2d7068f8cf413c8bddb20",
    measurementId: "G-B6HVT0MJXH"
});

const messaging = firebase.messaging();

// Display background push notifications sent via FCM
messaging.onBackgroundMessage((payload) => {
    const title = payload.notification?.title || payload.data?.title || "SmartNotify Alert";
    const body = payload.notification?.body || payload.data?.message || "You have a new category notification.";
    const category = payload.data?.category || "General";
    const priority = payload.data?.priority || "Medium";

    const options = {
        body: `[${category} • ${priority} Priority] ${body}`,
        icon: "/favicon.svg",
        badge: "/favicon.svg",
        tag: payload.data?.notificationId || `smartnotify-${Date.now()}`,
        data: {
            url: "/",
            category,
            notificationId: payload.data?.notificationId || ""
        }
    };

    return self.registration.showNotification(title, options);
});

// Focus or open SmartNotify when a user clicks the notification
self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || "/";

    event.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if ("focus" in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
            return null;
        })
    );
});
