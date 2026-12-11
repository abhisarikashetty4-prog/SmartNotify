import { httpsCallable } from "firebase/functions";
import { API_BASE_URL, auth, functions } from "./firebase.js";

function createUnauthenticatedError(message = "Authentication required. Please sign in and try again.") {
    const error = new Error(message);
    error.code = "unauthenticated";
    error.status = 401;
    return error;
}

async function sendAuthenticatedBackendRequest(baseUrl, action, payload, token, fetchImpl) {
    const response = await fetchImpl(`${baseUrl}/api/${encodeURIComponent(action)}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload || {})
    });
    const body = await response.json().catch(() => ({}));
    return { response, body };
}

/**
 * Calls the HTTP backend with a verified Firebase ID token, waiting for auth hydration,
 * using `getIdToken()` for valid cached tokens, and force-refreshing (`getIdToken(true)`) once on HTTP 401.
 */
export async function callHttpBackend({
    action,
    payload = {},
    apiBaseUrl = API_BASE_URL,
    authInstance = auth,
    fetchImpl = fetch
} = {}) {
    const baseUrl = String(apiBaseUrl || "").trim().replace(/\/+$/, "");
    if (!baseUrl) {
        throw new Error("Backend API URL is not configured.");
    }

    if (typeof authInstance?.authStateReady === "function") {
        await authInstance.authStateReady();
    }

    const user = authInstance?.currentUser;
    if (!user || typeof user.getIdToken !== "function") {
        throw createUnauthenticatedError("Your session has expired. Please sign in again.");
    }

    const token = await user.getIdToken();
    if (!token) {
        throw createUnauthenticatedError("Unable to obtain a Firebase authentication token. Please sign in again.");
    }

    let { response, body } = await sendAuthenticatedBackendRequest(baseUrl, action, payload, token, fetchImpl);

    const isUnauthenticatedResponse =
        response.status === 401 || body?.error?.code === "unauthenticated";
    if (isUnauthenticatedResponse && authInstance?.currentUser && typeof authInstance.currentUser.getIdToken === "function") {
        let refreshedToken = "";
        try {
            refreshedToken = await authInstance.currentUser.getIdToken(true);
        } catch {
            throw createUnauthenticatedError("Your session expired or could not be refreshed. Please sign in again.");
        }
        if (refreshedToken) {
            ({ response, body } = await sendAuthenticatedBackendRequest(baseUrl, action, payload, refreshedToken, fetchImpl));
        }
    }

    if (!response.ok) {
        const error = new Error(body?.error?.message || `Backend request failed (${response.status}).`);
        error.code = body?.error?.code || (response.status === 401 ? "unauthenticated" : "internal");
        error.status = response.status;
        throw error;
    }

    return { data: body?.data };
}

/**
 * Calls a privileged SmartNotify backend action via either:
 * 1. The deployed Render/Express backend (`VITE_API_BASE_URL`) with a verified Firebase ID token, or
 * 2. Firebase Cloud Functions (`httpsCallable`) when `VITE_API_BASE_URL` is not configured.
 */
export async function callBackend(action, payload = {}) {
    if (!API_BASE_URL) {
        return httpsCallable(functions, action)(payload);
    }

    return callHttpBackend({
        action,
        payload,
        apiBaseUrl: API_BASE_URL,
        authInstance: auth,
        fetchImpl: fetch
    });
}
