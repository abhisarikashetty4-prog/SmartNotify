const fs = require("fs");
const path = require("path");

/**
 * Parses KEY=VALUE lines from an env file string safely (handles CRLF, BOM, comments, quotes).
 */
function parseEnvContent(content) {
    const parsed = {};
    const lines = String(content || "")
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        const cleanedLine = line.startsWith("export ") ? line.slice(7).trim() : line;
        const eqIdx = cleanedLine.indexOf("=");
        if (eqIdx <= 0) continue;

        const key = cleanedLine.slice(0, eqIdx).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

        let value = cleanedLine.slice(eqIdx + 1).trim();
        const quote = value[0];
        if ((quote === '"' || quote === "'") && value.length >= 2 && value.endsWith(quote)) {
            value = value.slice(1, -1);
            if (quote === '"') {
                value = value.replace(/\\n/g, "\n").replace(/\\r/g, "\r");
            }
        } else {
            const inlineCommentIdx = value.search(/\s+#/);
            if (inlineCommentIdx !== -1) {
                value = value.slice(0, inlineCommentIdx).trim();
            }
        }

        parsed[key] = value;
    }

    return parsed;
}

/**
 * Loads environment variables from backend/root .env files without overwriting pre-set env vars.
 * Precedence: existing process.env > server/.env > project-root .env.
 */
function loadBackendEnv(envPaths = null, targetEnv = process.env) {
    const candidates = Array.isArray(envPaths)
        ? envPaths
        : [
              path.resolve(__dirname, ".env"),
              path.resolve(__dirname, "..", ".env")
          ];

    const loadedFiles = [];
    for (const filePath of candidates) {
        if (!filePath || !fs.existsSync(filePath)) continue;
        try {
            const content = fs.readFileSync(filePath, "utf8");
            const entries = parseEnvContent(content);
            for (const [key, value] of Object.entries(entries)) {
                if (targetEnv[key] === undefined) {
                    targetEnv[key] = value;
                }
            }
            loadedFiles.push(filePath);
        } catch {
            // Skip unreadable env files rather than crashing startup.
        }
    }

    return loadedFiles;
}

module.exports = {
    parseEnvContent,
    loadBackendEnv
};
