# D4 Academy

Independent Next.js + TypeScript project with Firebase Authentication, Firestore and Storage. Seven Seas Engineering is untouched.

## Run

`npm install`, then `npm run dev`. Open http://localhost:3000. Validate with `npx tsc --noEmit`, `npx eslint .` and `npm run build`.

## Connect Firebase

1. Create an academy-owned Firebase project. Register a web app and enable Email/Password Authentication, Firestore and Storage.
2. Copy `.env.example` to `.env.local` and fill web configuration and server service-account credentials. Never commit secrets or service-account JSON. Server private keys must never use NEXT_PUBLIC variables.
3. Configure App Check with reCAPTCHA v3 and the allowed domains. Add Authentication authorized domains.
4. Deploy rules to the correct D4 project with Firebase CLI: `firebase deploy --only firestore:rules,storage`. Student file reads go through the authenticated Next.js server; direct client Storage access is owner-only.
5. Bootstrap the single owner with `node --env-file=.env scripts/bootstrap-owner.mjs OWNER_EMAIL` (use `.env.local` if that is your environment file). This pins `system/owner`, creates an account only if needed, and assigns the owner claim. Set the password through Forgot password, then sign in with email/password. No permanent password is disclosed.
6. Keep ADMISSIONS_ENABLED=false until final privacy approval, durable abuse controls and owner notifications are ready.

## Foundation implemented

Responsive public homepage and division/information pages; validated admission form with App Check and server-only saving; daily duplicate suppression; email/password login, reset and logout; owner enquiry list/status updates; linked student profile reads; Firestore and Storage access rules.

No accounts or sample student records are fabricated. No permanent developer administrator is created. Account acceptance status does not create enrolment or user accounts.

## Data structure

- applications/{dailyHash}: application fields, status, reference, createdAt. Server creates; owner reads and manages.
- students/{studentId}: name, studentId, level, viewerUids (verified student/guardian account UIDs). Linked viewers read the whole profile: never store draft marks here.
- students/{studentId}/records/{recordId}: enrolmentId, division, kind, published and record-specific fields. Linked viewers read published records only.
- Storage students/{studentId}/{fileName}: only files ready for linked viewers; keep drafts elsewhere. Use the authenticated portal download API rather than publishing permanent token download URLs.

## Remaining before launch

English/Sinhala routing and full translations; original logo and approved photographs; confirmed contacts, teachers, classes, fees and timetable; owner MFA enforcement; guardian verification and secure activation; owner account/enrolment management; owner attendance/assessment/report editing; notifications; upload inspection; durable rate limits; emulator authorization tests; full signed-in browser/accessibility QA; backups, restoration, hosting and incident procedures. Privacy is currently a clearly marked draft. This is a working starting foundation, not a launch-ready student management platform.

## Student login and dashboard

The `/login` page provides English/Sinhala labels, email-as-username password login, show/hide, password reset, and session-only browser persistence. No public account registration is available. The `/portal` page redirects signed-out users, supports multiple linked children and separate Chess/Education enrolments, and provides overview, attendance month/history, assessments, subject/skill score charts, milestones/goals, timetable, homework, resources, reports/certificates, chess tournaments, and password changes with current-password reauthentication. Missing scores are not shown as zero. Attendance is (present + late) / (present + late + absent); excused sessions are excluded. Progress averages are grouped by subject/skill and are simple assessment-percentage means, not weighted term averages.

Private APIs verify Firebase ID tokens with revocation/disabled-user checks on every call, confirm active student linkage, and only return published records for the selected enrolment. Owner claims do not bypass student linkage on the student endpoints. Profiles and records use explicit response allowlists; internal notes and Storage paths are not sent to the client. Downloads are authenticated responses with no-store headers rather than permanent public URLs. They accept PDF/JPEG/PNG/WebP up to 15 MiB. All unimplemented write methods return 405. Owner administration remains at `/admin`.

### Link an academy-approved account

Create the student or guardian account in Firebase Console → Authentication → Users (Email/Password must be enabled). Send secure password-reset/activation instructions rather than sending a permanent password. Verify a guardian before adding their UID to a student. In Firestore create `students/STUDENT_DOCUMENT_ID`, using letters, digits, underscores or hyphens in the document ID:

```json
{
  "studentId": "D4-0001",
  "name": "ACADEMY_APPROVED_STUDENT_NAME",
  "grade": "6",
  "active": true,
  "viewerUids": ["VERIFIED_AUTHENTICATION_UID"],
  "enrolments": [
    {
      "id": "chess-1",
      "division": "chess",
      "level": "Beginner",
      "classGroup": "Saturday A",
      "enrolmentDate": "2026-12-01",
      "active": true
    },
    {
      "id": "education-1",
      "division": "education",
      "level": "Grade 6",
      "classGroup": "Mathematics",
      "enrolmentDate": "2026-12-01",
      "active": true
    }
  ]
}
```

Optional `photoPath` is a private bucket path under `students/STUDENT_DOCUMENT_ID/`.

Create records under `students/STUDENT_DOCUMENT_ID/records/RECORD_ID`. Every record requires `published: true`, `division` and preferably `enrolmentId`; ISO date strings or Firestore Timestamps work for `date`, `updatedAt`, and `dueDate`.

| kind                 | fields                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| attendance           | date, title, status: present / late / absent / excused                                           |
| assessment           | date, title (or topic), subject or skill, score, maximum, feedback                               |
| milestone            | date, title, subject or skill, status, feedback, goals                                           |
| lesson               | date, title, time, teacher, subject                                                              |
| homework             | date, title, dueDate, status, feedback, filePath (optional)                                      |
| resource             | date, title, subject, filePath                                                                   |
| report / certificate | date, title, period, feedback, goals, updatedAt, filePath (optional)                             |
| announcement         | date, title, feedback                                                                            |
| tournament           | date, title, category, rounds, score, placing, rating, ratingVerified: true, filePath (optional) |

Keep draft records `published: false`. Store private PDFs/images under `students/STUDENT_DOCUMENT_ID/` and place their bucket paths in `filePath`. Do not put public download-token URLs in records. Updated Storage rules deliberately disallow direct student downloads; the Next.js server checks the matching record's publication before streaming. Rules are source-controlled here and must be deployed to the correct D4 project before production. No live user accounts, student data, or rules are created/deployed by this change.

Run `npm test`, `npm run lint`, and `npm run build`. Remaining work includes owner account/enrolment/record editing tools, verified-guardian workflow, production abuse controls, backup/restore, security-rules emulator tests, live signed-in end-to-end testing with approved accounts, and fluent review of Sinhala translations.

## Owner / super admin workspace

Open `/admin` after signing in with the pinned owner email. The initial owner chosen for this project is `admind4@gmail.com`. Owner checks verify the Firebase token with revocation checks, retrieve current custom claims, check the pinned UID in `system/owner`. Mandatory email verification and authenticator enrolment are disabled at the owner’s request. Students/guardians cannot call owner APIs. The web UI cannot create other owner accounts or disable the owner.

### Initial owner activation

1. Open `/login`, choose Forgot password and enter the owner email to request the initial password-setup email. The bootstrap script itself sends no email.
2. Sign in with the owner email/password and open `/admin`. The dashboard opens directly after the server confirms the owner claim and pinned UID.
3. Mandatory email-verification and TOTP setup screens are disabled. This change does not alter Firebase project settings or unenrol optional factors already configured on an account.

### Management tools

- Overview: persisted student and division counts, new enquiries, recent audit changes, and admission-to-activation workflow.
- Admissions: search loaded enquiries, review details, update status, and idempotently convert an enquiry into a student with enrolments.
- Students: create/edit/archive profiles; manage separate stable enrolments; upload private photos; link/unlink verified student/guardian accounts. Profile archiving blocks linked portal access without deleting history.
- Accounts: create a random-password read-only student/guardian account, or register an existing Firebase account; link it to a student; generate a Firebase password-reset setup link; deactivate/reactivate accounts. Deactivation disables Firebase Auth and revokes sessions. Setup links are returned only to the verified owner, held in UI memory, and never written to audit logs or sent automatically.
- Attendance: choose division/group/date and a stable session key; review each status or explicitly mark all present; save the roster atomically. Reusing date/key corrects the session instead of creating duplicates. Load all student pages before saving a class roster. Maximum 200 roster entries per transaction.
- Learning records: assessments, milestones, lessons, homework, resources, announcements, chess tournaments, monthly/term reports and certificates; save drafts, preview, edit, publish/unpublish and export formula-safe CSV. No unverified chess ratings are shown in the student portal.
- Files: owner-only uploads validate actual PDF/JPEG/PNG/WebP signatures and size; raster images are re-encoded to WebP with metadata stripped. Private downloads check identity and ownership/publication as appropriate. PDF malware scanning is not provided.
- Audit: latest 100 owner actions with actor, action, target and timestamp. Application mutation and its audit entry share a Firestore transaction/batch where possible. Auth and Firestore are separate systems: failed account creation rolls back only the newly created Auth user; account lists reconcile disabled status against Firebase Auth. After a partial failure, refresh before retrying.

Student, enquiry and managed-account lists load 100 at a time with Load more controls. Search is explicitly scoped to loaded records. Student records currently load per student. The owner console is English; Sinhala is supported on student/parent login and portal. Public website content editing, automated activation delivery, scheduled retention/deletion, backup/recovery operations and full signed-in end-to-end verification remain separate work. Updated Firestore/Storage rules are source files and need deployment before production; student/guardian data access is through the checked Next.js endpoints.
