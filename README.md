# CyberShield — AI Security Intelligence Platform

CyberShield is a full-stack cybersecurity awareness and threat analysis web application powered by **React**, **Express**, **Firebase Authentication**, **Cloud Firestore**, **Google Gemini (`gemini-4-hydrogen`)**, and **VirusTotal API v3**.

## Features

- **Firebase Authentication & Route Protection**: Email/password registration, sign-in, password reset, email verification, and Google Sign-In. Unauthenticated users are gated at the login screen.
- **AI Message Scanner (`/api/analyze`)**: Server-side Gemini analysis for phishing, OTP/payment fraud, social engineering, and digital arrest scams, plus an optional local heuristic scanner.
- **URL Scanner (`/api/virustotal/url`)**: Structural URL heuristic inspection combined with server-side VirusTotal URL reputation lookup.
- **APK Scanner (`/api/virustotal/file/:hash`)**: Local browser-side SHA-256 hashing and ZIP magic-byte inspection paired with server-side VirusTotal file hash lookup (APK binaries stay on the client).
- **Advanced Threat Analytics Dashboard**: Real-time Firestore analytics, animated Threat Radar, Daily/Weekly/Monthly activity timeline, risk distribution chart, threat category breakdown, and active threat alerts.
- **Downloadable PDF Threat Reports**: Export any scan assessment as a formatted PDF report via `jsPDF`.
- **Administrator Console**: Role-protected admin dashboard displaying total registered users, anonymized platform telemetry, and user role/status management without exposing private user scan text.

## Required Environment Variables & Configuration

Configure these secrets on the server (never expose private API keys to the browser):

| Variable | Required For | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | AI Message Scanner | Google Gemini API key used by `server.ts` (`/api/analyze`). |
| `VIRUSTOTAL_API_KEY` | URL & APK Lookups | VirusTotal v3 API key used by `server.ts` (`/api/virustotal/*`). |
| `APP_URL` | Hosting | Hosted application URL. |
| `PORT` | Server | HTTP listening port (defaults to `3000`). |

### Firebase Setup

`firebase-applet-config.json` holds the provisioned Firebase web configuration (`projectId`, `apiKey`, `authDomain`, `firestoreDatabaseId`).

1. **Deploy Security Rules**: `firestore.rules` is validated with `@firebase/eslint-plugin-security-rules` and restricts `/users/{userId}/scans/{scanId}` strictly to the owning `uid`.
2. **Enable Email/Password Sign-In**: In the [Firebase Console](https://console.firebase.google.com/), open **Authentication > Sign-in method** and enable **Email/Password** alongside **Google** so email registration, sign-in, and password reset work end-to-end.

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite development server starts on `http://localhost:3000`.

## Verification & Production Build

```bash
npm run lint        # TypeScript check (tsc --noEmit)
npm run lint:rules  # Firestore security rules ESLint check
npm run build       # Vite production bundle into dist/
NODE_ENV=production npm start
```
