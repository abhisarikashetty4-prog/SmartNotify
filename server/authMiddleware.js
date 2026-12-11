const DEFAULT_FIREBASE_PROJECT_ID = "smartnotify-24d7d";

/**
 * Resolves the Firebase project ID for Admin SDK token verification even when
 * Google Cloud ADC metadata env vars are absent in local development.
 */
function resolveFirebaseProjectId(env = process.env) {
    const candidate = env?.FIREBASE_PROJECT_ID || env?.GCLOUD_PROJECT || env?.GOOGLE_CLOUD_PROJECT || DEFAULT_FIREBASE_PROJECT_ID;
    return String(candidate || DEFAULT_FIREBASE_PROJECT_ID).trim() || DEFAULT_FIREBASE_PROJECT_ID;
}

/**
 * Checks whether explicit Firebase Admin credentials are configured in the environment.
 * Revocation checks (`verifyIdToken(token, true)`) require Firebase Admin OAuth credentials;
 * without them, `verifyIdToken(token, false)` still cryptographically verifies RS256 signatures,
 * expiration, issuer, and `smartnotify-24d7d` audience against Google's public certificates.
 */
function hasFirebaseAdminCredentials(env = process.env) {
    if (env?.FIREBASE_SERVICE_ACCOUNT_JSON && env.FIREBASE_SERVICE_ACCOUNT_JSON.trim()) {
        return true;
    }
    if (
        env?.FIREBASE_PROJECT_ID?.trim() &&
        env?.FIREBASE_CLIENT_EMAIL?.trim() &&
        env?.FIREBASE_PRIVATE_KEY?.trim()
    ) {
        return true;
    }
    if (env?.GOOGLE_APPLICATION_CREDENTIALS && env.GOOGLE_APPLICATION_CREDENTIALS.trim()) {
        return true;
    }
    return false;
}

/**
 * Maps a `verifyIdToken` error to a safe HTTP status, error code, log tag, and user-safe message
 * without ever exposing Bearer tokens, raw JWTs, or secret credentials.
 */
function classifyTokenVerificationError(error, projectId = DEFAULT_FIREBASE_PROJECT_ID) {
    const code = typeof error?.code === "string" ? error.code : "auth/verify-failed";
    const msg = typeof error?.message === "string" ? error.message : "";

    if (
        msg.includes("Unable to detect a Project Id") ||
        msg.includes("Must initialize app with a cert credential") ||
        code === "app/invalid-credential"
    ) {
        return {
            status: 500,
            errorCode: "internal",
            reason: "admin-project-or-credential-unconfigured",
            message: "Backend Firebase Admin configuration error (project ID or credentials)."
        };
    }

    if (
        msg.includes("Error while making request") ||
        msg.includes("Error fetching Json Web Keys") ||
        msg.includes("ENOTFOUND") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT")
    ) {
        return {
            status: 503,
            errorCode: "unavailable",
            reason: "google-public-cert-fetch-failed",
            message: "Unable to verify Firebase authentication right now. Check backend internet/DNS access to Google public keys."
        };
    }

    if (msg.includes("custom token")) {
        return {
            status: 401,
            errorCode: "unauthenticated",
            reason: "custom-token-provided",
            message: "Firebase ID token is required; a custom token cannot be used."
        };
    }

    if (msg.includes('incorrect "aud"') || msg.includes('incorrect "iss"')) {
        return {
            status: 401,
            errorCode: "unauthenticated",
            reason: "project-mismatch",
            message: `Firebase token does not belong to project ${projectId}.`
        };
    }

    if (code === "auth/id-token-revoked" || code === "auth/user-disabled") {
        return {
            status: 401,
            errorCode: "unauthenticated",
            reason: code,
            message: "Firebase session has been revoked. Please sign in again."
        };
    }

    if (code === "auth/id-token-expired") {
        return {
            status: 401,
            errorCode: "unauthenticated",
            reason: `${code} (serverUtc=${new Date().toISOString()})`,
            message: "Firebase authentication token has expired. Sign in again, and if this persists immediately after login, verify the backend system clock matches UTC time."
        };
    }

    return {
        status: 401,
        errorCode: "unauthenticated",
        reason: code,
        message: "Invalid or expired Firebase authentication token."
    };
}

/**
 * Creates Express middleware that enforces a verified Firebase ID token on all protected `/api/:action` routes.
 * Never logs or exposes the raw Bearer token.
 */
function createRequireFirebaseAuth({
    verifyIdToken,
    checkRevoked = false,
    projectId = DEFAULT_FIREBASE_PROJECT_ID,
    logger = console
} = {}) {
    if (typeof verifyIdToken !== "function") {
        throw new TypeError("createRequireFirebaseAuth requires a verifyIdToken function.");
    }

    return async function requireFirebaseAuth(req, res, next) {
        const authHeader = typeof req?.headers?.authorization === "string" ? req.headers.authorization : "";
        const match = /^Bearer\s+([^\s]+)\s*$/i.exec(authHeader);
        if (!match || !match[1]) {
            res.status(401).json({
                error: {
                    code: "unauthenticated",
                    message: "Authorization Bearer token is required."
                }
            });
            return;
        }

        try {
            const decoded = await verifyIdToken(match[1], Boolean(checkRevoked));
            if (!decoded || !decoded.uid) {
                res.status(401).json({
                    error: {
                        code: "unauthenticated",
                        message: "Invalid or expired Firebase authentication token."
                    }
                });
                return;
            }
            req.auth = { uid: decoded.uid, token: decoded };
            next();
        } catch (error) {
            const classified = classifyTokenVerificationError(error, projectId);
            if (logger && typeof logger.warn === "function") {
                logger.warn("Firebase authentication rejected:", classified.reason);
            }
            res.status(classified.status).json({
                error: {
                    code: classified.errorCode,
                    message: classified.message
                }
            });
        }
    };
}

module.exports = {
    DEFAULT_FIREBASE_PROJECT_ID,
    resolveFirebaseProjectId,
    hasFirebaseAdminCredentials,
    classifyTokenVerificationError,
    createRequireFirebaseAuth
};
