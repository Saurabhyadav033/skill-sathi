# Skill Sathi — Phase 1 Architecture

**Product:** Smart workforce hiring and management platform
**Tagline:** Right Skills. Right People. Right Work.
**Status:** Architecture baseline; Phase 2 foundations and the Phase 3 Android authentication/profile vertical slice are implemented. The web app remains a preview, and marketplace workflows are future work.

## 1. Product and architecture decisions

- **Clients:** Native Android app (Java, XML, MVVM) and responsive web app (React, TypeScript).
- **Shared backend:** Firebase Authentication, Cloud Firestore, Cloud Storage, Firebase Cloud Messaging, and callable/triggered Cloud Functions.
- **AI:** Gemini is called only by a Cloud Function. The function owns the API secret, validates requests, limits input, and returns structured explanations. A recommendation is advisory; contractors make hiring decisions.
- **Trust boundaries:** Clients authenticate with Firebase Auth and access only data allowed by Firestore/Storage Rules. Privileged changes, role assignment, matching that needs private data, notification fan-out, and AI requests run on trusted server code.
- **Roles:** `worker`, `contractor`, and `admin`. Admin authorization is represented by a Firebase Auth custom claim set only by a trusted administrative process—not by a client-editable profile field.
- **Initial release scope:** English, one deployment region, and a single Firebase project per environment (`dev`, `staging`, `prod`). Localization and multi-region requirements can be added without changing the domain model.
- **Architecture style:** Modular monolith on Firebase. Keep Android, web, and Functions in one repository, but separate their code and deployable units. Avoid microservices until scale or operational needs justify them.

## 2. System architecture

```mermaid
flowchart LR
  W[Worker] --> A[Android app - Java/XML]
  C[Contractor] --> A
  C --> WEB[Responsive web - React/TypeScript]
  AD[Admin] --> WEB
  A --> AUTH[Firebase Authentication]
  WEB --> AUTH
  A --> FS[Cloud Firestore]
  WEB --> FS
  A --> ST[Cloud Storage]
  WEB --> ST
  FS --> FN[Cloud Functions]
  AUTH --> FN
  FN --> FS
  FN --> FCM[Firebase Cloud Messaging]
  FN --> GEM[Gemini API]
  A --> FCM
  WEB --> FCM
```

### Responsibilities

| Component | Responsibilities |
|---|---|
| Android | Authentication, role-specific flows, profile/job/request screens, client-side input validation, FCM token registration. Java UI/domain/data layers; XML layouts and Material components. |
| Web | Responsive contractor, worker, and admin workspaces. Route guards improve UX but are not an authorization boundary. |
| Authentication | Email/password initially; verified email; password reset. Optional phone sign-in can be evaluated later. |
| Firestore | Authoritative structured domain data. Rules enforce user ownership, role boundaries, and allowed writes. |
| Storage | Profile images and certificates under per-user paths. Rules enforce ownership, size/type limits, and access scope. |
| Cloud Functions | Trusted role/bootstrap administration, state transitions, notifications, matching, AI proxy, and other operations that require secrets or cross-document invariants. |
| FCM | Push delivery. Notification records in Firestore remain the in-app source of truth; pushes are best-effort. |
| Gemini | Natural-language job requirement parsing and candidate explanation through a server-side function. It must not make or execute hiring decisions. |

### Key flows

```mermaid
flowchart TD
  S[Open app] --> R{Authenticated?}
  R -- No --> L[Sign in or register]
  L --> V[Verify email / complete profile]
  R -- Yes --> P[Load role and profile]
  V --> P
  P --> Q{Role}
  Q -- Worker --> WD[Worker dashboard]
  Q -- Contractor --> CD[Contractor dashboard]
  Q -- Admin claim --> AD[Admin dashboard]
  WD --> JB[Browse jobs and apply]
  WD --> HR[Review hiring requests]
  CD --> JP[Post job / find workers]
  JP --> MT[Rank eligible workers]
  MT --> EX[Review match explanations]
  EX --> SR[Send hiring request]
  SR --> DEC[Worker accepts or declines]
  DEC --> HI[Update hiring status and notify parties]
```

### Matching boundary

The deterministic matching service is authoritative for the published score. The initial weights are: skills 35%, location 20%, experience 15%, availability 15%, salary compatibility 10%, and verified qualifications 5%. Its implementation must document normalization, missing-data behavior, and eligibility filters before release. AI can extract structured requirements and produce explanations, but must not silently change the deterministic score or rank based on protected/sensitive attributes. Explanations should reference relevant job/profile fields and be reviewable by the contractor.

## 3. Repository structure

```text
skill-sathi/
├── android/
│   ├── app/src/main/java/com/skillsathi/
│   │   ├── core/                 # shared UI, validation, result types
│   │   ├── data/                 # Firebase adapters and repositories
│   │   ├── domain/               # models, use cases, repository contracts
│   │   ├── feature/
│   │   │   ├── auth/
│   │   │   ├── worker/
│   │   │   ├── contractor/
│   │   │   ├── jobs/
│   │   │   ├── matching/
│   │   │   ├── requests/
│   │   │   └── settings/
│   │   └── navigation/
│   ├── app/src/main/res/layout/
│   └── app/src/test/
├── web/
│   ├── src/
│   │   ├── app/                  # router, providers, route guards
│   │   ├── components/           # reusable accessible UI
│   │   ├── features/             # auth, jobs, workers, admin, etc.
│   │   ├── firebase/             # client SDK initialization
│   │   ├── hooks/
│   │   ├── types/
│   │   └── styles/
│   └── public/
├── functions/
│   └── src/
│       ├── auth/
│       ├── jobs/
│       ├── matching/
│       ├── requests/
│       ├── notifications/
│       ├── ai/
│       └── shared/
├── firebase/
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   └── storage.rules
├── docs/
│   ├── architecture.md
│   ├── data-dictionary.md        # expand with implementation
│   └── testing-and-deployment.md # expand with implementation
└── README.md
```

The three deployables share documented data contracts, not UI code. Keep Firebase-specific calls behind repositories/adapters so business rules can be tested independently. Do not commit Firebase service-account keys, Gemini keys, or production secrets.

## 4. Firestore data design

Firestore is document-oriented, so this is a logical entity relationship model rather than a normalized SQL schema. Use Firebase Auth UID as the document ID for `users`, `worker_profiles`, and `contractor_profiles`. Store timestamps as Firestore `Timestamp`, money as integer minor units plus ISO currency, and status values as fixed strings. Keep documents small; store image/certificate bytes in Storage and only their paths/metadata in Firestore.

```mermaid
erDiagram
  USERS ||--o| WORKER_PROFILES : has
  USERS ||--o| CONTRACTOR_PROFILES : has
  CONTRACTOR_PROFILES ||--o{ JOBS : posts
  WORKER_PROFILES ||--o{ APPLICATIONS : submits
  JOBS ||--o{ APPLICATIONS : receives
  JOBS ||--o{ HIRING_REQUESTS : relates_to
  WORKER_PROFILES ||--o{ HIRING_REQUESTS : receives
  CONTRACTOR_PROFILES ||--o{ HIRING_REQUESTS : sends
  HIRING_REQUESTS ||--o| REVIEWS : may_result_in
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ REPORTS : submits
```

### Collections and document shapes

All fields below are the proposed initial contract; fields marked optional may be absent. Reject unknown client writes to sensitive documents where practical, and validate types, bounds, and enums in both client and trusted server code.

| Collection | Document ID and fields | Access intent |
|---|---|---|
| `users/{uid}` | `uid`, `role` (`worker\|contractor`), `displayName`, `email`, `phone` (private), `photoPath` (optional), `accountStatus` (`pending\|active\|suspended`), `emailVerified`, `createdAt`, `updatedAt` | Owner reads/updates a safe allowlist. Role is immutable after creation. Account activation is allowed once only after the refreshed Firebase Auth token confirms email verification. Admin reads as needed. |
| `worker_profiles/{uid}` | `uid`, `category` (`skilled\|unskilled`), `headline`, `bio`, `skills[]`, `experienceMonths`, `expectedSalary` `{minMinor,maxMinor,currency}`, `location` `{countryCode,region,city,geohash?}`, `availability` (`available\|busy\|not_available`), `qualificationSummary[]`, `certificatePaths[]`, `profileVisibility` (`public\|hidden`), `completionPercent`, `verifiedAt` (optional), `updatedAt` | Owner creates/updates own editable fields. Active contractors may read visible, active profiles. Certificate access is private/authorized; do not expose personal contact details in this collection. Verification/completion are server-managed. |
| `demo_workers/{workerId}` | `id`, `name`, `initials`, `role`, `location`, `qualification`, `experience`, `summary`, `skills[]` | Fictional, contact-free preview records. Public read; writes require the trusted admin claim. Never use for registered worker accounts. |
| `contractor_profiles/{uid}` | `uid`, `organizationName`, `contactName`, `businessType`, `location`, `description`, `logoPath` (optional), `verificationStatus` (`unverified\|pending\|verified`), `createdAt`, `updatedAt` | Owner manages editable fields; verified/admin status is server-managed. Workers read only public contractor information required for a job/request. |
| `jobs/{jobId}` | `jobId`, `contractorId`, `title`, `description`, `category`, `requiredSkills[]`, `experienceMonthsMin`, `location`, `workType`, `schedule`, `salaryRange` `{minMinor,maxMinor,currency}`, `positions`, `status` (`draft\|open\|paused\|filled\|closed`), `createdAt`, `updatedAt`, `expiresAt` | Contractor owns create/update. Workers read open, non-expired jobs. Server validates status transitions and derived counters. |
| `applications/{applicationId}` | `applicationId`, `jobId`, `workerId`, `contractorId`, `message` (optional), `status` (`submitted\|withdrawn\|shortlisted\|rejected\|hired`), `createdAt`, `updatedAt` | Worker creates/reads own and may withdraw. Job owner reads applications for own jobs and performs permitted review transitions. Enforce one active application per worker/job with a deterministic ID or trusted transaction. |
| `hiring_requests/{requestId}` | `requestId`, `jobId` (optional), `workerId`, `contractorId`, `message`, `status` (`pending\|accepted\|declined\|cancelled\|completed`), `createdAt`, `updatedAt`, `respondedAt` (optional) | Sender creates/cancels pending requests; recipient accepts/declines. State transitions should be validated transactionally by Functions or narrowly constrained rules. |
| `reviews/{reviewId}` | `reviewId`, `hiringRequestId`, `reviewerId`, `revieweeId`, `rating` (integer 1–5), `comment` (optional, bounded), `createdAt`, `visibility` (`visible\|hidden`) | Only a participant of a completed engagement may submit one review in the allowed direction. Moderation is admin/server-managed. |
| `notifications/{notificationId}` | `notificationId`, `recipientId`, `type`, `title`, `body`, `resourceType`, `resourceId`, `readAt` (optional), `createdAt` | Created by Functions only; recipient can read and mark read. Never include sensitive profile data in push payloads. |
| `reports/{reportId}` | `reportId`, `reporterId`, `subjectType`, `subjectId`, `reason`, `details` (bounded), `status` (`open\|under_review\|resolved\|dismissed`), `createdAt`, `updatedAt`, `resolutionNote` (optional) | Authenticated user creates and reads own report. Admin manages status and resolution. |

### Relationships and query patterns

- Use scalar `uid` fields as references; Firestore does not enforce foreign keys. Trusted operations verify referenced documents and ownership before mutation.
- Do not duplicate private email/phone/contact fields into jobs, search results, notifications, or public profiles.
- Avoid unbounded arrays and counters in hot documents. Skills/qualifications are bounded profile attributes; applications, notifications, and reviews are separate documents.
- Paginate all lists using stable ordering and cursors. Use server timestamps for creation/update times.
- For worker search, constrain by visibility/status and indexed filters; matching can read a bounded eligible set and compute score server-side. Do not download the full worker collection to clients.
- For public search needs that cannot be handled efficiently by Firestore indexes, add a dedicated search service only after validating product scale and privacy requirements.

### Initial composite index candidates

Exact index requirements should be confirmed by Emulator Suite/query tests; Firestore's error links identify additional required composites.

| Collection | Fields (equality filters first, then ordering) | Use |
|---|---|---|
| `jobs` | `status ASC`, `location.region ASC`, `createdAt DESC` | Open jobs by region |
| `jobs` | `status ASC`, `contractorId ASC`, `createdAt DESC` | Contractor's job management |
| `applications` | `workerId ASC`, `status ASC`, `createdAt DESC` | Worker's applications |
| `applications` | `contractorId ASC`, `status ASC`, `createdAt DESC` | Contractor review queue |
| `hiring_requests` | `workerId ASC`, `status ASC`, `createdAt DESC` | Requests received by worker |
| `hiring_requests` | `contractorId ASC`, `status ASC`, `createdAt DESC` | Requests sent by contractor |
| `notifications` | `recipientId ASC`, `createdAt DESC` | In-app notification feed |
| `reports` | `status ASC`, `createdAt DESC` | Admin report queue |
| `worker_profiles` | `profileVisibility ASC`, `availability ASC`, `location.region ASC` | Candidate discovery filters |

Firestore may not support every compound/range combination implied by product filters. Validate actual queries in emulator, keep a documented supported-filter set, and avoid promising arbitrary multi-field combinations until indexed.

## 5. Authorization and security design

Security rules are deny-by-default. Authentication alone does not grant access. Admin checks use `request.auth.token.admin == true`; never authorize from a client-editable `users/{uid}.role` field. Set custom claims only from a privileged Admin SDK process after a controlled admin approval process. Role assignment during registration is validated server-side and then immutable to the client.

| Resource/operation | Worker | Contractor | Admin |
|---|---|---|---|
| Own account/profile | Read and update approved fields | Read and update approved fields | Support access as policy allows; audit access |
| Visible worker profile | Own full profile; public fields only for others if product enables it | Read fields needed for hiring, excluding private contact/certificates absent authorization | Moderation/support access |
| Job | Read open jobs; create/update none | Read open jobs; CRUD own jobs with allowed transitions | Moderate/manage |
| Application | Create/read/withdraw own | Read applications for own jobs; review state only | Moderate |
| Hiring request | Read/respond to requests addressed to self | Create/read/cancel own sent requests | Moderate |
| Review | Create eligible review and read visible relevant reviews | Same | Hide/moderate |
| Notification | Read/mark own read; no create/delete | Same | Operational access only |
| Report | Create/read own | Create/read own | Read/manage all |

Additional controls:

- Registration atomically creates the `users/{uid}` document and its matching role profile. Firestore Rules use `getAfter()` to reject either half of an incomplete account; email verification is required before active-user operations.
- Rules validate `request.resource.data` fields, types, immutable ownership IDs, and changed-field allowlists. Sensitive state transitions and multi-document invariants use authenticated Cloud Functions with Admin SDK checks; Admin SDK bypasses Firestore Rules, so every function must repeat authorization and validation.
- Storage paths are user-scoped (`users/{uid}/profile/{file}` and `users/{uid}/certificates/{file}`). Require authenticated owner for upload, enforce MIME type and size limits, and do not allow executable content. Certificate reads require owner or an authorized, explicit hiring context; never assume a guessed Storage URL is private.
- Use Firebase App Check where supported, rate-limit expensive search/AI/report operations, bound request sizes, and validate all user text/arrays/numbers. App Check supplements—not replaces—authorization.
- Keep secrets in Secret Manager/Functions configuration. Do not put Gemini API keys or service credentials in Android/web builds.
- Minimize personal data, define retention/deletion policy, audit administrative actions, and do not expose precise location or contact data in public search.
- Before production, add automated Firestore and Storage Rules tests for unauthenticated access, cross-user access, role escalation, invalid state transitions, and private file access.

## 6. UI/UX plan

### Visual system

- Deep navy `#102B50` for primary navigation and headings; blue `#1769AA` for primary actions; light `#F4F7FB` surfaces; green `#16A36A` for success/availability.
- Roboto on Android and Inter (with system fallback) on web. Use an accessible type scale, clear labels, high-contrast controls, large touch targets, and text alongside status colors/icons.
- Rounded cards, consistent spacing, restrained icon use, explicit loading/empty/error states, and plain-language confirmation messages. Avoid dense forms; group fields and preserve drafts where practical.
- English is the initial locale. Use string resources on Android and centralized message/constants on web so localization can be added without rewriting screens.

### Android screen and navigation plan

| Flow | Screens |
|---|---|
| First launch/auth | Splash → onboarding → role selection → role-specific login/registration → forgot password → profile completion |
| Contractor | Dashboard → create job; find workers → filters/results → worker details → compare/matching results → hiring request → requests/status; active jobs |
| Worker | Dashboard → worker profile/edit profile → available jobs → job details/apply → applications; hiring requests → accept/reject → work history |
| Shared | Notifications, settings, account/security, help/report |

Use separate role-specific navigation graphs after authentication. Provide a persistent bottom navigation for the most common destinations and a visible primary action (contractor: “Post a job”/“Find workers”; worker: “Find jobs”). Gate admin functions to the web dashboard in the first release unless an Android admin use case is approved.

### Responsive web dashboards

| Role | Primary layout and information hierarchy |
|---|---|
| Contractor | Sidebar/top navigation; overview statistics; prominent Post Job and Find Workers actions; recommended candidates; hiring request queue; active jobs |
| Worker | Simple navigation; profile completion with next-step guidance; available jobs; application status; hiring requests; work history |
| Admin | Protected route; totals for users/workers/contractors/jobs; hiring metrics; searchable moderation/report queues; category/activity management |

At narrow widths, collapse side navigation into an accessible menu, stack dashboard cards, preserve key actions near the top, and use horizontally scrollable tables only as a last resort. Use labeled filters and clear reset/apply actions.

### Key screen states and UX safeguards

- Registration clearly explains which profile fields are public. Show visibility controls and previews.
- Search distinguishes “no matches” from loading/error and offers filter relaxation. Candidate recommendations show score components and plain-language reasons, not just a percentage.
- Hiring and application actions show the relevant job/person and require confirmation for irreversible transitions. Display status labels and next steps to both parties.
- Forms provide inline validation, keyboard-appropriate input types, and retryable upload progress. Never report success until the backend confirms persistence.
- Admin routes show access-denied states and require re-authentication/step-up protection for sensitive operations.

## 7. Decisions to validate before implementation

The architecture uses safe defaults but these product decisions affect rules, workflows, and compliance:

1. Supported countries/currencies and location granularity.
2. Whether email verification is required before workers apply or contractors post.
3. Whether a contractor can view a worker's certificates/contact details only after a worker responds to a request.
4. Whether workers can receive multiple concurrent hiring requests and how an accepted request affects availability.
5. Account deletion, profile retention, report retention, and review moderation policy.
6. Whether admin access needs Android support or is web-only for the first release.

These are not blockers to building the initial authentication/profile vertical slice, but should be confirmed before corresponding production rules and flows are finalized.

## 8. Phase 1 completion and next module

The Phase 1 architecture, repository layout, logical data model, initial index candidates, authorization matrix, and UI/navigation plan are documented here. Phase 2 established web/Android design foundations and Firebase configuration. The Phase 3 Android authentication/profile vertical slice is implemented, with focused Firestore Emulator Suite authorization tests. The web worker directory and helper are preview-only and use fictional profiles and local responses.

Phase 4 marketplace screens and live web product flows are not implemented. Do not present the preview as a production service or deploy the current baseline rules until query-specific authorization and storage access have been tested for the production flows.
