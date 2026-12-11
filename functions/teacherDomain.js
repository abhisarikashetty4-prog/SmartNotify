const crypto = require("crypto");

function assignmentDocumentId(collegeName, className, semester) {
    return crypto
        .createHash("sha256")
        .update(`${collegeName.trim().toLowerCase()}|${className.trim().toLowerCase()}|${semester}`)
        .digest("hex");
}

function academicRecordId(parts) {
    return crypto.createHash("sha256").update(parts.join("|")).digest("hex");
}

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isAiSubject(subject) {
    return /(^|[^a-z])ai([^a-z]|$)|artificial intelligence/i.test(String(subject || ""));
}

module.exports = {
    assignmentDocumentId,
    academicRecordId,
    isValidDate,
    isAiSubject
};
