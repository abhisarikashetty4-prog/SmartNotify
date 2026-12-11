import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFunctions } from "firebase/functions";
import { getMessaging, isSupported } from "firebase/messaging";

const env = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};

export function resolveApiBaseUrl(
    rawUrl = env.VITE_API_BASE_URL,
    isProd = Boolean(env.PROD),
    browserHostname = ""
) {
    const cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");
    if (!cleaned) return "";
    const runningOnLocalhost = browserHostname === "localhost" || browserHostname === "127.0.0.1";
    if (isProd && !runningOnLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(cleaned)) {
        console.warn("Ignoring localhost VITE_API_BASE_URL in production build.");
        return "";
    }
    return cleaned;
}

/**
 * Optional Render/Express backend URL (set via VITE_API_BASE_URL on Vercel).
 * When empty, authenticated RPC calls use Firebase Cloud Functions directly.
 */
export const API_BASE_URL = resolveApiBaseUrl(
    env.VITE_API_BASE_URL,
    Boolean(env.PROD),
    typeof window !== "undefined" ? String(window.location?.hostname || "").toLowerCase() : ""
);

/**
 * Firebase Web App Configuration for SmartNotify.
 * Override via VITE_FIREBASE_* environment variables on Vercel or keep project defaults.
 */
export const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyBHDrhHgKfUP_CpkfnG9a1IQjZdwAixMuc",
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "smartnotify-24d7d.firebaseapp.com",
    projectId: env.VITE_FIREBASE_PROJECT_ID || "smartnotify-24d7d",
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "smartnotify-24d7d.firebasestorage.app",
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "124845269857",
    appId: env.VITE_FIREBASE_APP_ID || "1:124845269857:web:a2d7068f8cf413c8bddb20",
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-B6HVT0MJXH"
};

/**
 * Optional Web Push VAPID Key from Firebase Console:
 * Project Settings -> Cloud Messaging -> Web Push certificates -> Generate key pair.
 */
export const FCM_VAPID_KEY = env.VITE_FCM_VAPID_KEY || "";

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const functions = getFunctions(app);
export const googleProvider = new GoogleAuthProvider();

/**
 * Safely resolves the Firebase Cloud Messaging instance only when supported by the browser.
 */
export async function getMessagingInstance() {
    try {
        const supported = await isSupported();
        if (!supported) return null;
        return getMessaging(app);
    } catch (error) {
        console.warn("FCM is not supported in this environment:", error);
        return null;
    }
}
