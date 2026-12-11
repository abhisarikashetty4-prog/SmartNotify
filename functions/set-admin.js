/**
 * SmartNotify Authorized Admin Provisioning Script
 * ----------------------------------------------
 * Grants or revokes the Admin role for an existing Firebase Auth user by email.
 * Sets BOTH the Firebase Auth custom claim (`admin: true`) AND Firestore `users/{uid}.role`.
 *
 * Usage (requires GOOGLE_APPLICATION_CREDENTIALS pointing to your service account JSON):
 *   node functions/set-admin.js admin@example.com
 *   node functions/set-admin.js user@example.com --revoke
 *
 * SECURITY: Never commit your service account JSON key file to Git or frontend code.
 */

const admin = require("firebase-admin");

const emailArg = process.argv[2];
const revoke = process.argv.includes("--revoke");

if (!emailArg || !emailArg.includes("@")) {
    console.error("Usage: node functions/set-admin.js <user-email> [--revoke]");
    process.exit(1);
}

admin.initializeApp({
    credential: admin.credential.applicationDefault()
});

async function run() {
    const email = emailArg.trim().toLowerCase();
    const userRecord = await admin.auth().getUserByEmail(email);
    const nextRole = revoke ? "user" : "admin";

    await admin.auth().setCustomUserClaims(userRecord.uid, {
        admin: !revoke
    });

    await admin
        .firestore()
        .collection("users")
        .doc(userRecord.uid)
        .set(
            {
                uid: userRecord.uid,
                name: userRecord.displayName || email.split("@")[0],
                email,
                role: nextRole,
                category: "Student",
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            },
            { merge: true }
        );

    console.log(
        `Success: ${email} (uid: ${userRecord.uid}) is now role="${nextRole}" (custom claim admin=${!revoke}).`
    );
    process.exit(0);
}

run().catch((err) => {
    console.error("Failed to update admin role:", err.message);
    process.exit(1);
});
