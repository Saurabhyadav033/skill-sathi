# Skill Sathi

Smart workforce hiring and management platform — “Right Skills. Right People. Right Work.”

## Current state

Phase 1 architecture is in [docs/architecture.md](docs/architecture.md). Phase 2 established the React/TypeScript and Android Java/XML foundations plus Firebase configuration. Phase 3 now implements Android role-specific registration/sign-in, email verification, password reset, and worker/contractor profile creation and editing. Web product flows and live Firebase deployment remain future work.

## Web preview

Requirements: Node.js 20.19+ (or 22.12+) and npm. Firebase Emulator Suite requires JDK 21+ with the current Firebase CLI; Android Gradle builds require JDK 17+.

On Windows, if Java 8 is still first on `PATH`, select the installed JDK for the current PowerShell session before running Firebase or Gradle:

```powershell
$env:JAVA_HOME = "C:\Program Files\Zulu\zulu-21"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
```

1. Copy `web/.env.example` to `web/.env.local` for local emulator use. Its `demo-skill-sathi` values are intentionally non-production placeholders.
2. Keep `VITE_USE_FIREBASE_EMULATORS=true` for local development. The client factory connects to emulators when a feature initializes Firebase; the current visual-only preview does not initialize client services.
3. From the repository root, run `npm install` and `npm --prefix web install` if dependencies are not installed.
4. Start the emulators in one terminal with `npm run firebase:emulators`.
5. Start the web app in another terminal with `npm run web:dev`.

The visual preview remains usable without Firebase configuration and explicitly shows whether client config values are present. Before using a real Firebase dev project, replace the values with that project's Firebase Web App config and set the emulator flag to `false`; never put service-account credentials or Gemini API keys here.

Checks:

```powershell
npm run web:build
npm run web:lint
npm run rules:test
```

## Firebase project and local emulators

- The default Firebase CLI project is `demo-skill-sathi`, reserved for local emulator use. It is not a real cloud project.
- Create separate Firebase projects for development, staging, and production before deploying. Enable Email/Password Authentication, Firestore, and Storage in each project; register a Web App and an Android App (`com.skillsathi`).
- For local emulators, keep the demo project ID and placeholder config in `web/.env.local`. For a real dev project, copy its Web App config and set `VITE_USE_FIREBASE_EMULATORS=false`.
- Android debug builds use demo-only Firebase options and local emulators, so they do not need `google-services.json`. For release builds, download the Android app's configuration into `android/app/`. This file is ignored by git, and the Google Services plugin is applied only when it is present.
- Keep deployed projects explicit in CLI commands. Do not deploy the `demo-skill-sathi` emulator configuration or use its placeholder values against a live project.
- The rules currently deny unlisted access by default. Run `npm run rules:test` to verify account provisioning, verification activation, and worker-profile access in the Firestore Emulator Suite before deploying.

Emulator ports: Auth `9099`, Firestore `8080`, Storage `9199`, Emulator UI `4000`.
Email verification and password-reset links are captured locally; use the Emulator UI at `http://localhost:4000` when testing those flows.

## Android application

Open the `android` directory in Android Studio, sync the project, and run the `app` configuration on an emulator/device. From PowerShell, build with `.\gradlew.bat :app:assembleDebug` in that directory. Debug builds initialize demo-only Firebase options and route Auth, Firestore, and Storage to local emulators using Android Emulator host `10.0.2.2`; start the emulators first with `npm run firebase:emulators`. Physical devices need a reachable host configuration. Release builds require `google-services.json`.

## Render deployment

The root `render.yaml` configures the React web app as a Render Static Site with SPA routing. Connect the GitHub repository to Render and deploy the Blueprint; Render builds `web/` and publishes `web/dist`. Only the web app runs on Render—the Android app is included in GitHub as source code and is built separately.

The current web UI is a design preview. Authentication and database features require a real Firebase project and its web app configuration in Render's environment variables; never add `.env.local`, service-account credentials, or Gemini keys to the repository.

## Security notes

- Admin privileges come from a trusted Firebase Auth custom claim, never a client-editable profile field.
- Do not commit `google-services.json`, `.env.local`, service-account keys, or Gemini credentials.
- The rules are a first baseline and must receive Emulator Suite tests and query-specific review before production deployment.
