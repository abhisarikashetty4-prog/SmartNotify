import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    signInWithPhoneNumber,
    RecaptchaVerifier,
    sendPasswordResetEmail,
    signOut,
    updateProfile
} from "firebase/auth";
import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    serverTimestamp
} from "firebase/firestore";
import { auth, db, googleProvider } from "./firebase.js";
import { callBackend } from "./api.js";
import { showToast, openModal, escapeHtml, buildUserLocationKeys } from "./utils.js";

/**
 * Tracks an in-flight Email/Password registration or Admin role verification
 * so onAuthStateChanged waits before deciding which dashboard to render.
 */
let pendingRegistrationPromise = null;
let pendingAdminCheckPromise = null;

export async function waitForPendingRegistration() {
    if (pendingRegistrationPromise) {
        try {
            await pendingRegistrationPromise;
        } catch {
            // Registration failed and will be handled by the submit handler
        }
    }
}

export async function waitForPendingAdminCheck() {
    if (pendingAdminCheckPromise) {
        try {
            await pendingAdminCheckPromise;
        } catch {
            // Admin check rejected unauthorized user and signed them out
        }
    }
}

/**
 * Checks whether an authenticated user has verified Administrator privileges
 * via Firebase Auth custom claims (`admin === true`) or Firestore (`role === "admin"`).
 */
export function hasAdminRole(claims, profile) {
    return claims?.admin === true;
}

export async function checkIsAdmin(firebaseUser, profile) {
    if (!firebaseUser) return false;

    let claims = {};
    try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        claims = tokenResult?.claims || {};
    } catch (error) {
        console.warn("Could not read Auth token claims:", error);
    }

    if (claims.admin !== true) {
        return false;
    }

    try {
        const response = await callBackend("verifyAdminAccess");
        return response?.data?.isAdmin === true;
    } catch (err) {
        console.error("Admin backend verification failed:", err);
        return false;
    }
}

export async function checkIsTeacher(firebaseUser) {
    if (!firebaseUser) return false;
    try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult?.claims?.teacher !== true) return false;
        const response = await callBackend("verifyStaffAccess");
        return response?.data?.role === "teacher";
    } catch (error) {
        console.warn("Teacher backend verification failed:", error);
        return false;
    }
}

/**
 * Validates registration fields before calling Firebase Auth.
 * Returns { valid: boolean, error: string }.
 */
export function validateRegistrationInput({
    name,
    email,
    password,
    confirmPassword,
    category = "Student",
    collegeName,
    studentId,
    studentClass,
    semester
}) {
    if (!name || !name.trim()) {
        return { valid: false, error: "Please enter your full name." };
    }
    if (!email || !email.trim() || !email.includes("@")) {
        return { valid: false, error: "Please enter a valid email address." };
    }
    if (category !== "Student") {
        return { valid: false, error: "Email and password registration is for Students only." };
    }
    if (!collegeName || !collegeName.trim()) {
        return { valid: false, error: "Please enter your college name." };
    }
    if (!studentId || !studentId.trim()) {
        return { valid: false, error: "Please enter your USN or Student ID." };
    }
    if (!studentClass || !studentClass.trim()) {
        return { valid: false, error: "Please enter your class." };
    }
    if (!Number.isInteger(Number(semester)) || Number(semester) < 1 || Number(semester) > 12) {
        return { valid: false, error: "Please enter a valid semester (1–12)." };
    }
    if (!password || password.length < 6) {
        return { valid: false, error: "Password must be at least 6 characters long." };
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
        return { valid: false, error: "Passwords do not match." };
    }
    return { valid: true, error: "" };
}

/**
 * Builds the standardized Firestore user profile object for /users/{uid}.
 */
export function buildUserProfilePayload({
    uid,
    name,
    email,
    category = "Student",
    organization = "",
    collegeName = "",
    studentId = "",
    studentClass = "",
    semester = "",
    phone = "",
    createdAt,
    updatedAt
}) {
    return {
        uid,
        name: (name || "").trim() || "SmartNotify User",
        email: (email || "").trim().toLowerCase(),
        category,
        organization: (organization || collegeName || "").trim(),
        collegeName: (collegeName || organization || "").trim(),
        studentId: (studentId || "").trim(),
        class: (studentClass || "").trim(),
        semester: semester === "" ? "" : Number(semester),
        phone: (phone || "").trim(),
        role: String(category || "Student").toLowerCase(),
        browserPushEnabled: false,
        createdAt: createdAt ?? serverTimestamp(),
        updatedAt: updatedAt ?? serverTimestamp()
    };
}

/**
 * Registers a new user with Email/Password and creates their Firestore profile
 * with their chosen category (Student, Medical, or Farmer).
 */
export async function registerWithEmail({
    name,
    email,
    password,
    category = "Student",
    organization = "",
    collegeName,
    studentId,
    studentClass,
    semester
}) {
    const check = validateRegistrationInput({
        name, email, password, category, collegeName, studentId, studentClass, semester
    });
    if (!check.valid) {
        throw new Error(check.error);
    }

    const registrationTask = (async () => {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const user = credential.user;

        await updateProfile(user, { displayName: name.trim() });

        const profileData = buildUserProfilePayload({
            uid: user.uid,
            name,
            email,
            category: "Student",
            organization: collegeName,
            collegeName,
            studentId,
            studentClass,
            semester
        });

        await setDoc(doc(db, "users", user.uid), profileData);
        return profileData;
    })();

    pendingRegistrationPromise = registrationTask;
    try {
        return await registrationTask;
    } finally {
        pendingRegistrationPromise = null;
    }
}

/**
 * Signs in an existing user with Email and Password.
 */
export async function loginWithEmail(email, password) {
    if (!email || !email.trim()) {
        throw { code: "auth/invalid-email" };
    }
    if (!password) {
        throw { code: "auth/missing-password" };
    }
    return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function loginAsStudent(email, password) {
    const task = (async () => {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const firebaseUser = credential.user;
        const profile = await fetchUserProfile(firebaseUser.uid);
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (
            !profile ||
            profile.category !== "Student" ||
            tokenResult.claims.admin === true ||
            tokenResult.claims.teacher === true
        ) {
            await signOut(auth);
            const error = new Error("This account cannot sign in through Student Login.");
            error.code = "smartnotify/wrong-account-type";
            throw error;
        }
        return credential;
    })();
    pendingAdminCheckPromise = task;
    try {
        return await task;
    } finally {
        pendingAdminCheckPromise = null;
    }
}

/**
 * Dedicated Admin Portal sign-in.
 * Signs in via Firebase Auth and strictly verifies the user holds Admin privileges.
 * Regular Student/Medical/Farmer accounts are immediately signed out and denied access.
 */
export async function loginAsAdmin(email, password) {
    if (!email || !email.trim()) {
        throw { code: "auth/invalid-email" };
    }
    if (!password) {
        throw { code: "auth/missing-password" };
    }

    const result = await loginAsStaff(email, password);
    if (result.role !== "admin") {
        await signOut(auth);
        const error = new Error("Access denied: an Admin account is required.");
        error.code = "smartnotify/not-admin";
        throw error;
    }
    return result;
}

export async function loginAsStaff(email, password) {
    const task = (async () => {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const firebaseUser = credential.user;
        const profile = await fetchUserProfile(firebaseUser.uid);
        const admin = await checkIsAdmin(firebaseUser, profile);
        const teacher = admin ? false : await checkIsTeacher(firebaseUser);
        if (!admin && !teacher) {
            await signOut(auth);
            const error = new Error("This account is not an authorized Admin or Teacher.");
            error.code = "smartnotify/not-authorized-staff";
            throw error;
        }
        return { firebaseUser, profile, role: admin ? "admin" : "teacher" };
    })();
    pendingAdminCheckPromise = task;
    try {
        return await task;
    } finally {
        pendingAdminCheckPromise = null;
    }
}

export function normalizeIndianPhoneNumber(value) {
    const digits = String(value || "").replace(/\D/g, "");
    const nationalNumber = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
    if (!/^[6-9]\d{9}$/.test(nationalNumber)) {
        throw new Error("Enter a valid 10-digit Indian mobile number.");
    }
    return `+91${nationalNumber}`;
}

const recaptchaVerifiers = new Map();

export function resetPhoneRecaptcha(containerId) {
    const verifier = recaptchaVerifiers.get(containerId);
    if (verifier) {
        try {
            verifier.clear();
        } catch {
            // Ignore cleanup errors when DOM element was detached
        }
        recaptchaVerifiers.delete(containerId);
    }
    const container = typeof document !== "undefined" ? document.getElementById(containerId) : null;
    if (container) container.innerHTML = "";
}

export async function sendPhoneOtp(phoneInput, containerId) {
    const phoneNumber = normalizeIndianPhoneNumber(phoneInput);
    resetPhoneRecaptcha(containerId);
    const verifier = new RecaptchaVerifier(auth, containerId, { size: "normal" });
    recaptchaVerifiers.set(containerId, verifier);
    try {
        const confirmation = await signInWithPhoneNumber(auth, phoneNumber, verifier);
        return { confirmation, phoneNumber };
    } catch (error) {
        resetPhoneRecaptcha(containerId);
        throw error;
    }
}

async function finishPhoneOtp({ confirmation, otp, category, registration }) {
    if (!/^\d{6}$/.test(String(otp || "").trim())) {
        throw new Error("Enter the 6-digit verification code sent to your phone.");
    }
    const credential = await confirmation.confirm(String(otp).trim());
    const firebaseUser = credential.user;
    const existing = await fetchUserProfile(firebaseUser.uid);
    if (existing) {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (
            existing.category !== category ||
            existing.role !== category.toLowerCase() ||
            tokenResult.claims.admin === true ||
            tokenResult.claims.teacher === true
        ) {
            await signOut(auth);
            const error = new Error("This mobile number is registered under a different account type.");
            error.code = "smartnotify/wrong-account-type";
            throw error;
        }
        return { firebaseUser, profile: existing, isNew: false };
    }
    if (!registration) {
        await signOut(auth);
        const error = new Error("No account exists for this number. Choose Register to create one.");
        error.code = "smartnotify/phone-account-not-found";
        throw error;
    }

    const profile = buildUserProfilePayload({
        uid: firebaseUser.uid,
        name: registration.name,
        email: firebaseUser.email || "",
        category,
        organization: registration.organization,
        phone: firebaseUser.phoneNumber || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });
    Object.assign(profile, registration.profileFields || {});
    try {
        await setDoc(doc(db, "users", firebaseUser.uid), profile);
        if (category === "Medical") {
            await setDoc(doc(db, "medicalUsers", firebaseUser.uid), {
                uid: firebaseUser.uid,
                name: profile.name,
                phone: profile.phone,
                location: profile.location || "",
                shopName: profile.shopName || "",
                locationKeys: profile.locationKeys || ["all"],
                category: "Medical",
                role: "medical",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }, { merge: true });
        }
    } catch (error) {
        await signOut(auth);
        throw error;
    }
    return { firebaseUser, profile, isNew: true };
}

export async function completePhoneOtp(input) {
    const task = finishPhoneOtp(input);
    pendingRegistrationPromise = task;
    try {
        return await task;
    } finally {
        pendingRegistrationPromise = null;
    }
}

/**
 * Signs in with Google OAuth popup.
 */
export async function loginWithGoogle() {
    return signInWithPopup(auth, googleProvider);
}

export async function loginWithGoogleStudent() {
    const task = (async () => {
        const credential = await signInWithPopup(auth, googleProvider);
        const profile = await fetchUserProfile(credential.user.uid);
        if (profile && profile.category !== "Student") {
            await signOut(auth);
            const error = new Error("Google sign-in is available for Student accounts only.");
            error.code = "smartnotify/wrong-account-type";
            throw error;
        }
        return credential;
    })();
    pendingAdminCheckPromise = task;
    try {
        return await task;
    } finally {
        pendingAdminCheckPromise = null;
    }
}

/**
 * Sends a Firebase password reset email.
 */
export async function sendPasswordReset(email) {
    if (!email || !email.trim() || !email.includes("@")) {
        throw { code: "auth/invalid-email" };
    }
    return sendPasswordResetEmail(auth, email.trim());
}

/**
 * Signs out the currently authenticated user.
 */
export async function logoutUser() {
    return signOut(auth);
}

/**
 * Fetches the user's profile document from Firestore /users/{uid}.
 */
export async function fetchUserProfile(uid) {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
}

/**
 * Prompts a first-time Google Student account to complete its required profile details.
 */
export function promptGoogleCategoryOnboarding(firebaseUser) {
    return new Promise((resolve, reject) => {
        const fallbackName =
            firebaseUser.displayName ||
            (firebaseUser.email ? firebaseUser.email.split("@")[0] : "SmartNotify User");

        openModal({
            title: "Complete Your SmartNotify Profile",
            dismissible: false,
            html: `
                <p style="color:#475569;font-size:14px;margin-bottom:16px;">
                    Welcome, <strong>${escapeHtml(firebaseUser.displayName || firebaseUser.email || "Student")}</strong>!
                    Complete your Student profile to continue.
                </p>
                <div id="onboardingError" class="form-error-banner hidden" role="alert"></div>
                <form id="googleCategoryForm">
                    <p class="form-subtitle">Google sign-in is available for Student accounts.</p>
                    <div class="form-group">
                        <label for="googleCollegeInput">College Name <span class="required">*</span></label>
                        <input type="text" id="googleCollegeInput" required maxlength="120">
                    </div>
                    <div class="form-grid-2">
                        <div class="form-group">
                            <label for="googleStudentIdInput">USN / Student ID <span class="required">*</span></label>
                            <input type="text" id="googleStudentIdInput" required maxlength="40">
                        </div>
                        <div class="form-group">
                            <label for="googleClassInput">Class <span class="required">*</span></label>
                            <input type="text" id="googleClassInput" required maxlength="60">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="googleSemesterInput">Semester <span class="required">*</span></label>
                        <input type="number" id="googleSemesterInput" required min="1" max="12">
                    </div>
                    <div class="modal-actions">
                        <button type="button" class="btn btn-outline" id="googleCancelOnboardingBtn">Cancel &amp; Sign Out</button>
                        <button type="submit" class="btn btn-primary" id="googleSaveOnboardingBtn">Save &amp; Continue</button>
                    </div>
                </form>
            `,
            onMount: (body, close) => {
                const form = body.querySelector("#googleCategoryForm");
                const cancelBtn = body.querySelector("#googleCancelOnboardingBtn");
                const saveBtn = body.querySelector("#googleSaveOnboardingBtn");
                const errBox = body.querySelector("#onboardingError");

                cancelBtn.onclick = async () => {
                    cancelBtn.disabled = true;
                    try {
                        await logoutUser();
                    } finally {
                        close();
                        reject(new Error("Onboarding canceled"));
                    }
                };

                form.onsubmit = async (e) => {
                    e.preventDefault();
                    errBox.classList.add("hidden");

                    const collegeName = body.querySelector("#googleCollegeInput").value.trim();
                    const studentId = body.querySelector("#googleStudentIdInput").value.trim();
                    const studentClass = body.querySelector("#googleClassInput").value.trim();
                    const semester = body.querySelector("#googleSemesterInput").value;
                    const validation = validateRegistrationInput({
                        name: fallbackName,
                        email: firebaseUser.email || "",
                        password: "google-account",
                        category: "Student",
                        collegeName,
                        studentId,
                        studentClass,
                        semester
                    });
                    if (!validation.valid) {
                        errBox.textContent = validation.error;
                        errBox.classList.remove("hidden");
                        return;
                    }

                    saveBtn.disabled = true;
                    saveBtn.textContent = "Saving...";

                    const profileData = buildUserProfilePayload({
                        uid: firebaseUser.uid,
                        name: fallbackName,
                        email: firebaseUser.email || "",
                        category: "Student",
                        organization: collegeName,
                        collegeName,
                        studentId,
                        studentClass,
                        semester
                    });

                    try {
                        await setDoc(doc(db, "users", firebaseUser.uid), profileData);
                        close();
                        resolve(profileData);
                    } catch (err) {
                        saveBtn.disabled = false;
                        saveBtn.textContent = "Save & Continue";
                        errBox.textContent =
                            err?.message || "Could not save profile to Firestore. Please try again.";
                        errBox.classList.remove("hidden");
                    }
                };
            }
        });
    });
}

/**
 * Updates editable profile fields for the currently logged-in user.
 */
export async function updateOwnUserProfile(uid, updates, currentProfile = null) {
    const category = currentProfile?.category || updates.category;
    const allowedUpdates = {
        name: updates.name.trim(),
        updatedAt: serverTimestamp()
    };

    if (category === "Farmer") {
        const village = (updates.village ?? currentProfile?.village ?? "").trim();
        const district = (updates.district ?? currentProfile?.district ?? "").trim();
        if (!village || !district) {
            throw new Error("Village and District are required for Farmer profiles.");
        }
        allowedUpdates.village = village;
        allowedUpdates.district = district;
        allowedUpdates.organization = `${village}, ${district}`;
        allowedUpdates.locationKeys = buildUserLocationKeys("Farmer", { village, district });
    } else if (category === "Medical") {
        const shopName = (updates.shopName ?? currentProfile?.shopName ?? "").trim();
        const location = (updates.location ?? currentProfile?.location ?? "").trim();
        if (!location) {
            throw new Error("Location is required for Medical Assistance profiles.");
        }
        allowedUpdates.shopName = shopName;
        allowedUpdates.location = location;
        allowedUpdates.organization = shopName || location;
        allowedUpdates.locationKeys = buildUserLocationKeys("Medical", { location });
    } else {
        allowedUpdates.organization = (updates.organization || "").trim();
        allowedUpdates.phone = (updates.phone || "").trim();
    }

    if (auth.currentUser && allowedUpdates.name) {
        await updateProfile(auth.currentUser, { displayName: allowedUpdates.name });
    }

    await updateDoc(doc(db, "users", uid), allowedUpdates);
    if (category === "Medical") {
        await setDoc(doc(db, "medicalUsers", uid), {
            uid,
            name: allowedUpdates.name,
            phone: currentProfile?.phone || auth.currentUser?.phoneNumber || "",
            location: allowedUpdates.location,
            shopName: allowedUpdates.shopName || "",
            locationKeys: allowedUpdates.locationKeys,
            category: "Medical",
            role: "medical",
            updatedAt: serverTimestamp()
        }, { merge: true });
    }
    return allowedUpdates;
}

/**
 * Formats Firebase Auth errors into beginner-friendly user-facing messages.
 */
export function friendlyAuthError(error) {
    const code = error?.code || "";
    switch (code) {
        case "auth/email-already-in-use":
            return "An account with this email already exists. Try signing in instead.";
        case "auth/invalid-email":
            return "Please enter a valid email address.";
        case "auth/missing-password":
            return "Please enter your password.";
        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "Invalid email or password. Please double-check and try again.";
        case "auth/weak-password":
            return "Password is too weak. Use at least 6 characters.";
        case "auth/user-disabled":
            return "This account has been disabled. Contact the administrator.";
        case "auth/operation-not-allowed":
            return "Phone or email sign-in was rejected by Firebase. Ensure the provider is enabled, +91 is allowed in SMS Region Policy, or use your saved Firebase test phone number.";
        case "auth/popup-closed-by-user":
            return "Google sign-in popup was closed before completing.";
        case "auth/popup-blocked":
            return "Pop-up was blocked by your browser. Allow pop-ups for this site and retry.";
        case "auth/cancelled-popup-request":
            return "Previous sign-in popup was cancelled. Please try again.";
        case "auth/network-request-failed":
            return "Network error. Check your internet connection and try again.";
        case "smartnotify/not-admin":
            return "Access Denied: This account does not have Administrator privileges. Please use User Sign In.";
        case "auth/too-many-requests":
            return "Too many failed attempts. Please wait a minute and try again.";
        case "auth/invalid-phone-number":
            return "Enter a valid Indian mobile number including its 10-digit number.";
        case "auth/invalid-verification-code":
            return "That OTP is incorrect. Check the message and try again.";
        case "auth/code-expired":
            return "That OTP has expired. Request a new verification code.";
        case "auth/captcha-check-failed":
        case "auth/invalid-app-credential":
            return "reCAPTCHA verification failed. Complete the challenge and try again.";
        case "smartnotify/wrong-account-type":
            return "This account belongs to a different login category.";
        case "smartnotify/phone-account-not-found":
            return "No account exists for this number. Choose Register to create one.";
        case "smartnotify/not-authorized-staff":
            return "Access denied. This login is restricted to authorized Admins and Teachers.";
        default:
            return error?.message || "Authentication failed. Please try again.";
    }
}

function setFormError(elementId, message) {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (message) {
        el.textContent = message;
        el.classList.remove("hidden");
    } else {
        el.textContent = "";
        el.classList.add("hidden");
    }
}

/**
 * Wires up the Auth screen tabs, inline error banners, password toggles, and form submissions.
 */
export function bindAuthUI() {
    const tabs = document.querySelectorAll("[data-auth-tab]");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const adminLoginForm = document.getElementById("adminLoginForm");
    const forgotForm = document.getElementById("forgotForm");
    const farmerForm = document.getElementById("farmerAuthForm");
    const medicalForm = document.getElementById("medicalAuthForm");

    function clearAllErrors() {
        setFormError("loginError", "");
        setFormError("registerError", "");
        setFormError("adminLoginError", "");
        setFormError("forgotError", "");
        setFormError("farmerAuthError", "");
        setFormError("farmerAuthSuccess", "");
        setFormError("medicalAuthError", "");
        setFormError("medicalAuthSuccess", "");
    }

    function switchTab(target) {
        clearAllErrors();
        tabs.forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.authTab === target);
        });
        const forms = {
            login: loginForm,
            register: registerForm,
            farmer: farmerForm,
            medical: medicalForm,
            admin: adminLoginForm,
            forgot: forgotForm
        };
        Object.entries(forms).forEach(([name, form]) => form?.classList.toggle("hidden", target !== name));
    }

    tabs.forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.authTab));
    });

    document.getElementById("adminSetupHelpBtn")?.addEventListener("click", () => {
        openModal({
            title: "Authorized Admin Setup Guide",
            html: `
                <p style="font-size:14px;color:#334155;margin-bottom:14px;">
                    For security, <strong>Admin accounts cannot be created from the public Register page</strong>.
                    Assign an administrator using either authorized method below:
                </p>
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-bottom:12px;">
                    <strong style="color:#172554;display:block;margin-bottom:6px;">Assign an Admin</strong>
                    <ol style="margin-left:18px;font-size:13px;color:#475569;line-height:1.7;">
                        <li>Register a user account normally via the <strong>Register</strong> tab.</li>
                        <li>Use the Admin SDK script to set the verified custom claim. A Firestore role field alone is not sufficient.</li>
                        <li>Sign in through this restricted <strong>Admin / Teacher</strong> portal.</li>
                    </ol>
                </div>
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                    <strong style="color:#172554;display:block;margin-bottom:6px;">Option 2: Firebase Admin SDK Script</strong>
                    <p style="font-size:13px;color:#475569;margin-bottom:8px;">
                        Run the authorized CLI script with your <code>GOOGLE_APPLICATION_CREDENTIALS</code> service account:
                    </p>
                    <pre style="background:#0f172a;color:#e2e8f0;padding:10px;border-radius:8px;font-size:12px;overflow-x:auto;">node functions/set-admin.js admin@example.com</pre>
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-primary" id="closeAdminHelpBtn">Got It</button>
                </div>
            `,
            onMount: (body, close) => {
                body.querySelector("#closeAdminHelpBtn").onclick = close;
            }
        });
    });

    document.getElementById("goToForgotBtn")?.addEventListener("click", () => {
        const typedEmail = document.getElementById("loginEmail")?.value?.trim();
        if (typedEmail) {
            document.getElementById("forgotEmail").value = typedEmail;
        }
        switchTab("forgot");
    });

    document.getElementById("backToLoginBtn")?.addEventListener("click", () => switchTab("login"));

    // Password visibility toggles
    document.querySelectorAll(".toggle-password-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const targetInput = document.getElementById(btn.dataset.target);
            if (!targetInput) return;
            const isHidden = targetInput.type === "password";
            targetInput.type = isHidden ? "text" : "password";
            btn.textContent = isHidden ? "🙈" : "👁️";
            btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
        });
    });

    const phoneFlows = {
        farmer: {
            form: farmerForm,
            category: "Farmer",
            prefix: "farmer",
            recaptchaId: "farmerRecaptchaContainer"
        },
        medical: {
            form: medicalForm,
            category: "Medical",
            prefix: "medical",
            recaptchaId: "medicalRecaptchaContainer"
        }
    };
    Object.values(phoneFlows).forEach((flow) => {
        flow.confirmation = null;
        flow.mode = "login";
        flow.countdown = 0;
        flow.timer = null;

        flow.form.querySelectorAll("[data-phone-mode]").forEach((button) => {
            button.addEventListener("click", () => {
                flow.mode = button.dataset.phoneMode;
                flow.form.querySelectorAll("[data-phone-mode]").forEach((item) => {
                    item.classList.toggle("active", item === button);
                });
                flow.form.querySelector(`#${flow.prefix}RegistrationFields`)
                    .classList.toggle("hidden", flow.mode !== "register");
                flow.confirmation = null;
                if (flow.timer) {
                    clearInterval(flow.timer);
                    flow.timer = null;
                }
                flow.form.querySelector(`#${flow.prefix}OtpGroup`).classList.add("hidden");
                flow.form.querySelector(`#${flow.prefix}OtpActions`).classList.add("hidden");
                setFormError(`${flow.prefix}AuthError`, "");
                setFormError(`${flow.prefix}AuthSuccess`, "");
            });
        });

        const startCountdown = () => {
            if (flow.timer) clearInterval(flow.timer);
            flow.countdown = 30;
            const resend = document.getElementById(`${flow.prefix}ResendOtpBtn`);
            const label = document.getElementById(`${flow.prefix}OtpCountdown`);
            resend.disabled = true;
            const update = () => {
                label.textContent = flow.countdown > 0
                    ? `Resend available in ${flow.countdown}s`
                    : "You can request another code.";
                resend.disabled = flow.countdown > 0;
                if (flow.countdown <= 0) {
                    clearInterval(flow.timer);
                    flow.timer = null;
                }
                flow.countdown -= 1;
            };
            update();
            flow.timer = setInterval(update, 1000);
        };

        const sendCode = async () => {
            setFormError(`${flow.prefix}AuthError`, "");
            setFormError(`${flow.prefix}AuthSuccess`, "");
            const phone = document.getElementById(`${flow.prefix}Phone`).value;
            let registration = null;
            if (flow.mode === "register") {
                if (flow.category === "Farmer") {
                    const name = document.getElementById("farmerFullName").value.trim();
                    const village = document.getElementById("farmerVillage").value.trim();
                    const district = document.getElementById("farmerDistrict").value.trim();
                    if (!name || !village || !district) {
                        setFormError("farmerAuthError", "Enter your name, village, and district to register.");
                        return;
                    }
                    registration = {
                        name,
                        organization: `${village}, ${district}`,
                        profileFields: {
                            village,
                            district,
                            locationKeys: buildUserLocationKeys("Farmer", { village, district })
                        }
                    };
                } else {
                    const shopName = document.getElementById("medicalShopName").value.trim();
                    const name = document.getElementById("medicalOwnerName").value.trim();
                    const location = document.getElementById("medicalLocation").value.trim();
                    if (!name || !location) {
                        setFormError("medicalAuthError", "Enter your full name and area, city, or pincode to register.");
                        return;
                    }
                    registration = {
                        name,
                        organization: shopName || location,
                        profileFields: {
                            shopName,
                            location,
                            locationKeys: buildUserLocationKeys("Medical", { location })
                        }
                    };
                }
            }

            const button = document.getElementById(`${flow.prefix}SendOtpBtn`);
            const resend = document.getElementById(`${flow.prefix}ResendOtpBtn`);
            button.disabled = true;
            resend.disabled = true;
            button.textContent = "Verifying reCAPTCHA...";
            try {
                const result = await sendPhoneOtp(phone, flow.recaptchaId);
                flow.confirmation = result.confirmation;
                flow.phoneNumber = result.phoneNumber;
                flow.registration = registration;
                document.getElementById(`${flow.prefix}OtpGroup`).classList.remove("hidden");
                document.getElementById(`${flow.prefix}OtpActions`).classList.remove("hidden");
                document.getElementById(`${flow.prefix}Otp`).focus();
                setFormError(`${flow.prefix}AuthSuccess`, `Verification code sent to ${result.phoneNumber}.`);
                startCountdown();
            } catch (error) {
                console.error(`${flow.category} OTP send error:`, error?.code || "", error);
                setFormError(`${flow.prefix}AuthError`, friendlyAuthError(error));
            } finally {
                button.disabled = false;
                button.textContent = "Send OTP";
                if (flow.countdown <= 0) resend.disabled = false;
            }
        };

        document.getElementById(`${flow.prefix}SendOtpBtn`).addEventListener("click", sendCode);
        document.getElementById(`${flow.prefix}ResendOtpBtn`).addEventListener("click", sendCode);
        document.getElementById(`${flow.prefix}ChangePhoneBtn`).addEventListener("click", () => {
            flow.confirmation = null;
            if (flow.timer) {
                clearInterval(flow.timer);
                flow.timer = null;
            }
            document.getElementById(`${flow.prefix}Otp`).value = "";
            document.getElementById(`${flow.prefix}OtpGroup`).classList.add("hidden");
            document.getElementById(`${flow.prefix}OtpActions`).classList.add("hidden");
            setFormError(`${flow.prefix}AuthError`, "");
            setFormError(`${flow.prefix}AuthSuccess`, "");
            document.getElementById(`${flow.prefix}Phone`).focus();
            resetPhoneRecaptcha(flow.recaptchaId);
        });
        document.getElementById(`${flow.prefix}VerifyOtpBtn`).addEventListener("click", async () => {
            if (!flow.confirmation) return;
            const verifyButton = document.getElementById(`${flow.prefix}VerifyOtpBtn`);
            verifyButton.disabled = true;
            verifyButton.textContent = "Verifying...";
            setFormError(`${flow.prefix}AuthError`, "");
            try {
                const result = await completePhoneOtp({
                    confirmation: flow.confirmation,
                    otp: document.getElementById(`${flow.prefix}Otp`).value,
                    category: flow.category,
                    registration: flow.registration
                });
                if (flow.timer) {
                    clearInterval(flow.timer);
                    flow.timer = null;
                }
                flow.confirmation = null;
                flow.registration = null;
                flow.form.reset();
                document.getElementById(`${flow.prefix}OtpGroup`).classList.add("hidden");
                document.getElementById(`${flow.prefix}OtpActions`).classList.add("hidden");
                setFormError(
                    `${flow.prefix}AuthSuccess`,
                    result.isNew ? "Phone verified. Your account has been created." : "Phone verified. You are signed in."
                );
                showToast(`${flow.category} phone verified successfully.`, "success");
            } catch (error) {
                console.error(`${flow.category} OTP send error:`, error?.code || "", error);
                setFormError(`${flow.prefix}AuthError`, friendlyAuthError(error));
            } finally {
                verifyButton.disabled = false;
                verifyButton.textContent = "Verify OTP";
            }
        });
    });

    // Admin Portal Login
    adminLoginForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        setFormError("adminLoginError", "");

        const btn = document.getElementById("adminLoginSubmitBtn");
        const email = document.getElementById("adminLoginEmail").value;
        const password = document.getElementById("adminLoginPassword").value;

        btn.disabled = true;
        btn.textContent = "Verifying Admin Access...";
        try {
            const result = await loginAsStaff(email, password);
            showToast(`${result.role === "admin" ? "Admin" : "Teacher"} access verified.`, "success");
            adminLoginForm.reset();
        } catch (error) {
            const msg = friendlyAuthError(error);
            setFormError("adminLoginError", msg);
            showToast(msg, "error", "Admin Access Denied");
        } finally {
            btn.disabled = false;
            btn.textContent = "🔐 Sign In to Staff Dashboard";
        }
    });

    // Email/Password Login
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        setFormError("loginError", "");

        const btn = document.getElementById("loginSubmitBtn");
        const email = document.getElementById("loginEmail").value;
        const password = document.getElementById("loginPassword").value;

        btn.disabled = true;
        btn.textContent = "Signing in...";
        try {
            await loginAsStudent(email, password);
            showToast("Signed in successfully!", "success");
        } catch (error) {
            const msg = friendlyAuthError(error);
            setFormError("loginError", msg);
            showToast(msg, "error", "Sign-In Failed");
        } finally {
            btn.disabled = false;
            btn.textContent = "Sign In";
        }
    });

    // Registration with Category Selection
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        setFormError("registerError", "");

        const btn = document.getElementById("registerSubmitBtn");
        const name = document.getElementById("registerName").value.trim();
        const email = document.getElementById("registerEmail").value.trim();
        const password = document.getElementById("registerPassword").value;
        const confirmPassword = document.getElementById("registerConfirmPassword").value;
        const collegeName = document.getElementById("registerCollege").value.trim();
        const studentId = document.getElementById("registerStudentId").value.trim();
        const studentClass = document.getElementById("registerClass").value.trim();
        const semester = document.getElementById("registerSemester").value;

        const validation = validateRegistrationInput({
            name,
            email,
            password,
            confirmPassword,
            category: "Student",
            collegeName,
            studentId,
            studentClass,
            semester
        });
        if (!validation.valid) {
            setFormError("registerError", validation.error);
            showToast(validation.error, "warning");
            return;
        }

        btn.disabled = true;
        btn.textContent = "Creating account...";
        try {
            await registerWithEmail({
                name, email, password, category: "Student", collegeName, studentId, studentClass, semester
            });
            showToast(`Welcome ${name}! Your Student account is ready.`, "success");
            registerForm.reset();
        } catch (error) {
            const msg = friendlyAuthError(error);
            setFormError("registerError", msg);
            showToast(msg, "error", "Registration Failed");
        } finally {
            btn.disabled = false;
            btn.textContent = "Create Account";
        }
    });

    // Password Reset
    forgotForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        setFormError("forgotError", "");

        const btn = document.getElementById("forgotSubmitBtn");
        const email = document.getElementById("forgotEmail").value.trim();

        btn.disabled = true;
        btn.textContent = "Sending...";
        try {
            await sendPasswordReset(email);
            showToast(`Password reset email sent to ${email}.`, "success", "Check Your Inbox");
            switchTab("login");
        } catch (error) {
            const msg = friendlyAuthError(error);
            setFormError("forgotError", msg);
            showToast(msg, "error", "Reset Failed");
        } finally {
            btn.disabled = false;
            btn.textContent = "Send Reset Link";
        }
    });

    // Google Sign-In / Sign-Up buttons
    const handleGoogle = async () => {
        clearAllErrors();
        try {
            await loginWithGoogleStudent();
        } catch (error) {
            const msg = friendlyAuthError(error);
            setFormError("loginError", msg);
            showToast(msg, "error", "Google Sign-In Failed");
        }
    };

    document.getElementById("googleLoginBtn")?.addEventListener("click", handleGoogle);
    document.getElementById("googleRegisterBtn")?.addEventListener("click", handleGoogle);
}
