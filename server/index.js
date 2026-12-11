const { loadBackendEnv } = require("./loadEnv");
loadBackendEnv();

const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const {
    BackendError,
    errorStatusCode,
    parseAllowedOrigins,
    isOriginAllowed,
    createHandlers
} = require("./handlers");
const {
    resolveFirebaseProjectId,
    hasFirebaseAdminCredentials,
    createRequireFirebaseAuth
} = require("./authMiddleware");

function initializeFirebaseAdmin() {
    if (admin.apps.length > 0) return admin.app();

    const defaultProjectId = resolveFirebaseProjectId();
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (serviceAccountJson && serviceAccountJson.trim()) {
        const parsed = JSON.parse(serviceAccountJson);
        return admin.initializeApp({
            credential: admin.credential.cert(parsed),
            projectId: String(parsed.project_id || defaultProjectId).trim()
        });
    }

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    if (projectId && clientEmail && privateKey) {
        return admin.initializeApp({
            credential: admin.credential.cert({
                projectId: projectId.trim(),
                clientEmail: clientEmail.trim(),
                privateKey: privateKey.replace(/\\n/g, "\n")
            }),
            projectId: projectId.trim()
        });
    }

    return admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId: defaultProjectId
    });
}

initializeFirebaseAdmin();

const db = admin.firestore();
const messaging = admin.messaging();
const { handlers, processScheduledNotifications } = createHandlers({ admin, db, messaging, logger: console });

const app = express();
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS, process.env.NODE_ENV);

app.disable("x-powered-by");
app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    next();
});

app.use(
    cors({
        origin(origin, callback) {
            if (isOriginAllowed(origin, allowedOrigins)) {
                callback(null, true);
                return;
            }
            callback(new BackendError("permission-denied", "CORS origin not allowed."));
        },
        methods: ["GET", "POST", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        maxAge: 86400
    })
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
    res.json({ ok: true, service: "smartnotify-backend" });
});

app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "smartnotify-backend", timestamp: new Date().toISOString() });
});

const firebaseProjectId = resolveFirebaseProjectId();
const adminRevocationCheckEnabled = hasFirebaseAdminCredentials();

const requireFirebaseAuth = createRequireFirebaseAuth({
    verifyIdToken: (token, checkRevoked) => admin.auth().verifyIdToken(token, checkRevoked),
    checkRevoked: adminRevocationCheckEnabled,
    projectId: firebaseProjectId,
    logger: console
});

app.post("/api/:action", requireFirebaseAuth, async (req, res) => {
    const { action } = req.params;
    const handler = Object.prototype.hasOwnProperty.call(handlers, action) ? handlers[action] : null;
    if (!handler) {
        res.status(404).json({ error: { code: "not-found", message: `Unknown API action: ${action}` } });
        return;
    }
    try {
        const data = await handler(req.auth, req.body || {});
        res.json({ data });
    } catch (error) {
        const code = error instanceof BackendError ? error.code : "internal";
        const message = error instanceof BackendError ? error.message : "An internal server error occurred.";
        if (!(error instanceof BackendError)) {
            console.error(`Unhandled error in /api/${action}:`, error);
        }
        res.status(errorStatusCode(code)).json({ error: { code, message } });
    }
});

app.use((error, _req, res, _next) => {
    if (error instanceof BackendError) {
        res.status(errorStatusCode(error.code)).json({ error: { code: error.code, message: error.message } });
        return;
    }
    res.status(500).json({ error: { code: "internal", message: "Unexpected server error." } });
});

const PORT = Number(process.env.PORT) || 3000;
const server = app.listen(PORT, "0.0.0.0", () => {
    const placesReady = Boolean(process.env.GOOGLE_PLACES_API_KEY && process.env.GOOGLE_PLACES_API_KEY.trim());
    console.log(
        `SmartNotify backend listening on port ${PORT} ` +
            `(Firebase project: ${firebaseProjectId}, ` +
            `revocationCheck: ${adminRevocationCheckEnabled ? "enabled" : "public-cert-only"}, ` +
            `Google Places API: ${placesReady ? "configured" : "not configured"}, ` +
            `serverUTC: ${new Date().toISOString()})`
    );
});

if (process.env.ENABLE_SCHEDULED_DISPATCH !== "false") {
    const timer = setInterval(() => {
        processScheduledNotifications().catch((err) => {
            console.error("Scheduled notification dispatch error:", err.message);
        });
    }, 60000);
    if (typeof timer.unref === "function") timer.unref();
}

module.exports = { app, server };
