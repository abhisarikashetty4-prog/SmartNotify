# SmartNotify – Serverless Cloud-Based Notification System

SmartNotify is a responsive, serverless, cloud-based notification platform powered by **Firebase**. It automatically routes and filters real-time notifications by user category (**Student**, **Medical**, **Farmer**) so users only receive alerts relevant to them, while giving administrators a full analytics, scheduling, and broadcast console.

---

## 1. Architecture & Technology Stack

- **Frontend:** HTML5, CSS3 (Navy Blue & White responsive theme), Modular JavaScript (ES Modules), Chart.js, Vite
- **Authentication:** Firebase Authentication (Student Email/Password, Google Sign-In, Farmer/Medical Phone OTP + reCAPTCHA, staff custom claims)
- **Database:** Cloud Firestore (real-time category notification feeds and role-protected profiles)
- **Push & Browser Alerts:** Firebase Cloud Messaging (FCM) + Service Worker + Browser Notification API + Web Audio Chime
- **Serverless Backend:** Firebase Cloud Functions (`functions/index.js`) for scheduled dispatch & FCM multicast push
- **Hosting:** Firebase Hosting (`dist/` build output)

---

## 2. Folder Structure

```text
SmartNotify/
├── index.html                        # Main SPA entry point (Auth + App Shell)
├── package.json                      # Project dependencies & Vite scripts
├── vite.config.js                    # Vite build & publicDir configuration
├── firebase.json                     # Firebase Hosting, Firestore & Functions config
├── .firebaserc                       # Default Firebase project alias
├── firestore.rules                   # Production Firestore Security Rules
├── firestore.indexes.json            # Firestore composite indexes
├── README.md                         # Complete setup, testing & deployment guide
├── public/
│   ├── favicon.svg                   # App & notification icon
│   └── firebase-messaging-sw.js      # FCM background push service worker
├── functions/
│   ├── package.json                  # Cloud Functions dependencies
│   └── index.js                      # Scheduled dispatcher & FCM multicast trigger
└── src/
    ├── styles/
    │   └── main.css                  # Responsive Navy & White UI stylesheet
    └── js/
        ├── app.js                    # Router, auth state, sidebar & real-time lifecycle
        ├── auth.js                   # Register, login, reset password, Google onboarding
        ├── firebase.js               # Firebase App, Auth, Firestore & FCM setup
        ├── notifications.js          # Firestore queries, CRUD, read/unread & push logic
        ├── adminDashboard.js         # Admin stats, charts, notification CRUD & users
        ├── userDashboard.js          # Category dashboards (Student/Medical/Farmer) & profile
        └── utils.js                  # Category metadata, modals, toasts, sound & CSV export
```

---

## 3. Firestore Database Structure

### Collection: `users/{uid}`
Stores user profile, category subscription, role, and push status.
```json
{
  "uid": "firebase_auth_uid",
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "category": "Student",           // "Student" | "Medical" | "Farmer"
  "role": "student",               // "student" | "farmer" | "medical"; privileged roles use Auth custom claims
  "collegeName": "ABC College",
  "studentId": "USN001",
  "class": "6th Semester CSE",
  "semester": 6,
  "organization": "ABC College",
  "phone": "+91 9876543210",
  "village": "Hosa Halli",        // Farmer profile
  "district": "Mysuru",           // Farmer profile
  "shopName": "City Care",        // Medical profile
  "location": "Mysuru",           // Medical profile
  "locationKeys": ["all", "place:mysuru"],
  "browserPushEnabled": true,
  "fcmToken": "optional_fcm_token",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

### Subcollection: `users/{uid}/notificationStates/{notificationId}`
Per-user read/unread tracking without mutating shared notification documents.
```json
{
  "read": true,
  "updatedAt": "Timestamp"
}
```

### Collection: `teachers/{uid}`
Teacher accounts are provisioned only through the Admin-authorized Cloud Function. A Teacher must have the Firebase Auth `teacher` custom claim and a matching teacher profile created by that function. Each authorized class and semester is stored in `teachers/{uid}/assignments/{assignmentId}` with `collegeName`, `className`, `semester`, and the assigned `subjects`. These assignment documents are created by the backend and cannot be changed by Teachers.

### Academic collections

The Student Dashboard reads the authenticated student's profile from `users/{uid}`. It retrieves attendance and marks by the Firebase Auth UID, never by a user-entered ID.

- `attendance/{recordId}`: `studentUid`, `subject`, `date`, integer `totalClasses` / `attendedClasses` (one attendance session per document), `assignmentId`, `collegeName`, `class`, and `semester`.
- `marks/{recordId}`: `studentUid`, `subject`, `examType`, `marksObtained`, `totalMarks`, `assignmentId`, `collegeName`, `class`, and `semester`. Teacher-entered AI marks set `isAiSubject: true`.
- `academicNotifications/{notificationId}`: `type` (`assignment`, `exam`, or `announcement`), `title`, `description`, `collegeName`, `class`, `semester`, and the relevant subject/deadline or exam date/time fields. Teacher-published items additionally include `teacherUid`, `assignmentId`, `priority`, and `status: "Published"`.

Academic notifications are shared records scoped to the exact college, class, and semester. Read/unread state reuses each student's existing `users/{uid}/notificationStates/{notificationId}` subcollection (academic IDs are namespaced). Students can read only their own attendance/marks and matching scoped notices. Teacher attendance and marks are written only by authenticated Cloud Functions that verify the Teacher custom claim, active profile, class assignment, subject assignment, and student roster. Deterministic record IDs make saving the same attendance date or exam update the existing record. Firestore rules allow Teachers to create, edit, and delete academic notices only within their assigned scope. Students cannot edit or delete academic records. The existing category-wide `notifications` feed is unchanged.

### Admin catalog and location-scoped notifications

- `colleges/{collegeId}` stores Admin-managed college names and notes.
- `classes/{classId}` stores a college, class, semester, and its configured subjects. Teacher provisioning and student reassignment validate against these records. Identifiers cannot be renamed while student or teacher records reference them.
- `notifications/{notificationId}` keeps the existing category schema and adds `location`, `audienceLocations`, and `expiryDate` for Farmer/Medical broadcasts. `audienceLocations` contains normalized `place:<name>` tokens or `all`. Authenticated users can read only their own category and (for Farmer/Medical) a matching location audience; Firestore Rules enforce this, not just the UI.
- Existing Farmer/Medical profiles and notifications can be migrated by an Admin from **Colleges & Classes → Migrate Existing Farmer/Medical Notices**. Older notices without a target location are marked global. Expired location notices are hidden from the user feed.
- Admin student reassignment and Teacher permission changes use Admin-verified Cloud Functions. College/class catalog reads and writes are also protected by the Admin custom-claim Firestore Rules.

Example attendance and marks records:
```json
{
  "studentUid": "firebase_auth_uid",
  "date": "2026-12-01",
  "subject": "Mathematics",
  "totalClasses": 1,
  "attendedClasses": 1,
  "status": "Present"
}
```
```json
{
  "studentUid": "firebase_auth_uid",
  "subject": "Artificial Intelligence",
  "isAiSubject": true,
  "examType": "Internal",
  "marksObtained": 45,
  "totalMarks": 50
}
```

Example assignment:
```json
{
  "type": "assignment",
  "title": "Database design submission",
  "subject": "DBMS",
  "description": "Submit the ER diagram as a PDF.",
  "assignedAt": "2026-12-01",
  "deadline": "2026-12-15",
  "status": "Upcoming",
  "collegeName": "ABC College",
  "class": "6th Semester CSE",
  "semester": 6
}
```

Exam records use `type: "exam"` with `title`, `subject`, `examDate` (`YYYY-MM-DD`), `examTime` (`HH:MM` or `h:mm AM/PM`), `examType`, and optional `instructions`. Announcements use `type: "announcement"` and the same college/class/semester scope.

### Collection: `notifications/{notificationId}`
Stores all targeted notifications created by administrators.
```json
{
  "title": "Mid-Semester Exam Timetable",
  "message": "Exams begin from Monday at 9:30 AM in Block B.",
  "category": "Student",           // "Student" | "Medical" | "Farmer"
  "topic": "Examination Announcements",
  "priority": "High",              // "High" | "Medium" | "Low"
  "notifyDate": "2026-12-01",
  "notifyTime": "09:00",
  "scheduledIso": "2026-12-01T09:00:00.000Z",
  "status": "Sent",                // "Sent" | "Scheduled"
  "createdBy": "admin_uid",
  "createdByName": "Admin User",
  "createdAt": "Timestamp",
  "sentAt": "Timestamp"
}
```

### Collection: `deliveryLogs/{logId}`
Audit records generated by Cloud Functions when FCM multicast broadcasts execute, viewable in the **Admin Dashboard → Delivery Logs** tab.

---

## 4. Firebase Configuration Instructions

1. **Create or Open Firebase Project** in the [Firebase Console](https://console.firebase.google.com/).
2. **Enable Authentication Providers:**
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password**, **Google** (optional Student sign-in), and **Phone**.
   - Under **Authentication → Settings → Authorized domains**, add every deployment and local testing domain (for example `localhost` and your Firebase Hosting domain).
   - For Phone, set SMS regions to the regions you intend to serve; Firebase displays the reCAPTCHA verifier automatically when OTP is requested.
3. **Create Cloud Firestore Database:**
   - Go to **Build → Firestore Database → Create database**.
   - Deploy `firestore.rules` and `firestore.indexes.json` (see Section 7).
4. **Firebase Web configuration:**
   - This SmartNotify workspace retains its existing Firebase project config in `src/js/firebase.js`. No new project or frontend secret is required. Only change it if intentionally moving projects.
   - Never put service-account credentials in frontend files; `apiKey` in the Firebase Web SDK config is a public project identifier, not an Admin credential.
5. **Configure FCM Web Push VAPID Key (Optional for Background Push):**
   - Go to **Project Settings → Cloud Messaging → Web Push certificates → Generate key pair**.
   - Paste the public key string into `FCM_VAPID_KEY` in `src/js/firebase.js`.
6. **Create privileged accounts securely:**
   - Public registration creates only Student, Farmer, or Medical profiles with a category-matched role. Never grant privileged access by editing a Firestore role field.
   - Create a normal account for the initial administrator, then set the Firebase Auth custom claim using the Admin SDK script. Keep the service-account JSON outside the repository:
     ```bash
     node functions/set-admin.js admin@example.com
     ```
   - Deploy Cloud Functions. An authenticated Admin can then provision Teachers from **Admin Dashboard → User Management**, including their authorized college and assignments. Enter one assignment per line using `semester | class | subject, subject` (for example `3 | CSE-A | Artificial Intelligence, DBMS`). No public Admin or Teacher registration is available.
   - Existing Admins provisioned only with a Firestore `role: "admin"` field must be granted the `admin` custom claim using the script before rules/functions will authorize them.
7. **Phone OTP testing:**
   - In **Authentication → Sign-in method → Phone numbers for testing**, add a test phone number and test verification code. Firebase uses this configured code instead of sending a real SMS only for that test number.
   - Test OTP for real mobile numbers on an authorized domain. Do not add a code to the application; Firebase Phone Authentication verifies the OTP.
8. **Security rules and indexes:** Deploy the repository's `firestore.rules` and `firestore.indexes.json`. The rules restrict profile access to the owner/Admin, keep user roles immutable to the user, isolate category and location notifications, scope academic notices to a student's profile, and permit Teacher notice management only for server-provisioned class/subject assignments. Attendance and marks writes are callable-only; Students cannot edit or delete academic records.

Phone OTP uses Firebase's built-in SMS and reCAPTCHA protections; there is no hardcoded OTP or additional application secret. SMS quotas, regional delivery settings, and billing are controlled by Firebase.

---

## 5. Local Setup Instructions

```bash
# 1. Install frontend dependencies
npm install

# 2. Start Vite development server
npm run dev
```

Open the local URL shown in your terminal (typically `http://localhost:5173`).

---

## 6. Testing Instructions

1. **Role-specific authentication:**
   - Register a Student with college, USN, class, and semester; test Student email/password login and reject Farmer/Medical accounts at the Student portal.
   - Register and sign in Farmer and Medical test accounts using Firebase Phone OTP, including wrong OTP, resend, and change-number flows.
   - Verify each category receives only its own notification channel.
2. **Student Dashboard data setup and isolation:**
   - Register two Student accounts with different USNs and, ideally, different class/semester scopes.
   - In Firestore, add attendance and marks records under the root `attendance` and `marks` collections, setting `studentUid` to the corresponding Firebase Authentication UID.
   - Add `academicNotifications` documents with matching `collegeName`, `class`, and integer `semester`. Use `type: "assignment"`, `type: "exam"`, or `type: "announcement"` and the fields described above.
   - Sign in as each student and verify only that student's attendance and marks appear; verify only exact scope-matching academic notices appear. In Firestore Rules Playground, try reading the other student's attendance/marks and a notice for another class; each request must be denied.
   - Verify attendance overall is weighted from total attended/total classes, AI marks are separated, and unread academic notices can be marked read without changing the shared notification document.
3. **Admin and Teacher access:**
   - Sign in as an authorized **Admin** and provision a Teacher account with an authorized college and assignment lines such as `3 | CSE-A | Artificial Intelligence, DBMS`.
   - Deploy the updated Cloud Functions, Firestore rules, and indexes before using Teacher tools. Sign in with the provisioned Teacher credentials and verify the dashboard lists only provisioned classes and subjects.
   - Record attendance, reload the same date and save again to verify it updates rather than duplicates. Enter valid AI marks, then verify a mark greater than total marks is rejected. Publish/edit/delete an assignment and exam notice and check that only matching Student accounts receive them.
   - Verify Admin and Teacher accounts cannot use public registration, only Admins can provision Teachers, and ordinary users cannot access staff routes.
4. **Admin Notifications, Scheduling & Broadcasting:**
   - Verify the six Admin totals (Students, Teachers, Colleges, Classes, Assignments, Notifications), existing category metrics, and both Chart.js graphs load accurately.
   - Use **Quick Templates** and **Live Card Preview** in **Manage Notifications** to create a **Sent** notification for `Student` (High Priority) and a **Scheduled** notification for `Medical`.
   - Edit a notification using the **Edit** modal, test **Send Now** on a scheduled item, inspect **Delivery Logs**, and test **Delete** or **Remove** user in User Management.
5. **Real-Time Delivery & Browser Alerts:**
   - Open an incognito window signed in as the **Student** user and click **Enable Browser Notifications**.
   - Send a new notification to `Student` from the Admin window.
   - Confirm the Student dashboard updates instantaneously without refreshing, plays the notification chime, shows a toast, and triggers a native browser notification.
6. **Read/Unread, Search, Filter & Persistence:**
   - Toggle **Mark as Read / Unread** and **Mark All Read**, then refresh the page — verify read state persists in Firestore.
   - Test search, category/priority/status filters, date sorting, CSV export, and Print Report.
7. **Security Rules Check:**
   - Attempt to edit `role`, read another user's profile, or query another category's notifications from a regular account; Firestore Rules must reject the request.
   - Verify unauthenticated users cannot access protected data and only an Admin custom claim authorizes administrative Firestore operations.
8. **Admin, Farmer & Medical dashboards:**
   - In **Colleges & Classes**, add a college and its classes, semesters, and subjects. Use **User Management** to search by USN, filter by college/class/semester, edit a Student's academic placement, and create/update a Teacher's class permissions.
   - Sign in as a Farmer and Medical test account and verify the profile header, location, category-specific topic filters, notification history, and expiry details.
   - Create a Farmer or Medical notification from **Manage Notifications** with a target location and expiry date. Confirm a matching profile receives it, a different location does not, and an expired notice is hidden. Test Firestore Rules with category- and location-mismatched reads.
   - Run the one-time location migration for legacy data; it makes existing Farmer/Medical notices with no location target global.

---

## 7. Deployment Instructions

```bash
# 1. Install Firebase CLI globally (if not installed)
npm install -g firebase-tools

# 2. Log in to Firebase
firebase login

# 3. Build production frontend into ./dist
npm run build

# 4. Deploy Firestore Security Rules & Indexes
firebase deploy --only firestore

# 5. Deploy Frontend to Firebase Hosting
firebase deploy --only hosting

# 6. Install & deploy Cloud Functions (required for staff verification, Teacher provisioning/tools, scheduling, and FCM)
cd functions && npm install && cd ..
firebase deploy --only functions
```

Cloud Functions deployment requires the Firebase plan and billing configuration required by Firebase for your project. Teacher verification, roster access, attendance, and marks do not work in a frontend-only deployment.
