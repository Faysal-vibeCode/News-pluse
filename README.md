# NewsPulse AI

**An AI-assisted editorial workspace for newsroom research, publishing, and site operations.**

![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-339933?style=flat-square&logo=nodedotjs&logoColor=white)

NewsPulse AI brings editorial research and newsroom operations into one React application, backed by an Express server. It includes AI-assisted editing and research, a configurable news workspace, and Firebase-backed sign-in and workspace storage.

## Features

- **Editorial tools:** draft and refine articles, create headlines and metadata, analyze content, and chat with a research assistant.
- **Research and verification:** research workflows, trade-news tools, and article checks for AI-oriented content quality.
- **Newsroom operations:** dashboard and reports, website CMS, SEO and AI settings, social sharing configuration, ad slots, and a breaking-news slider.
- **Google sign-in:** Firebase Authentication with server-managed sessions and role-based admin access.
- **Cloud workspace:** save newsroom configuration to Firestore; optionally use Redis to share rate-limit counters across server instances.
- **Protected public content:** Firestore rules allow public reads of published (`Live`) articles while denying unmatched access by default.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Server | Node.js 20.19+, Express 5 |
| AI | Google Gemini API |
| Identity and data | Firebase Authentication, Firebase Admin SDK, Cloud Firestore |
| Optional infrastructure | Redis for shared rate limiting |

## How it fits together

The Vite-built React workspace calls an Express API that handles AI requests, authentication sessions, workspace storage, validation, and rate limiting. Firebase Authentication verifies Google sign-in; the server uses Firebase Admin and Application Default Credentials to access Firestore. Gemini requests are made server-side using `GEMINI_API_KEY`, not from the browser.

## Project structure

```text
.
├── server.ts                 # Express server and API routes
├── server/                   # Authentication, validation, Firestore, and rate limits
├── src/
│   ├── components/
│   ├── context/
│   ├── screens/              # Newsroom, CMS, research, SEO, ads, and reports
│   ├── services/
│   └── ...
├── firestore.rules
├── firestore.rules.test.ts
├── firebase-blueprint.json
├── package.json
├── vite.config.ts
└── .env.example
```

## Getting started

### Prerequisites

- Node.js 20.19 or later
- A Firebase project with a web app, Google Authentication provider, and Firestore configured
- A Google Gemini API key
- Application Default Credentials for the Firebase Admin SDK

### Install and configure

Install the dependencies:

```bash
npm install
```

Copy the environment template and set at least `GEMINI_API_KEY`:

```bash
cp .env.example .env
```

Create `firebase-applet-config.json` in the repository root using the web app settings from Firebase. This file is git-ignored.

```json
{
  "apiKey": "<Firebase web API key>",
  "authDomain": "<Firebase auth domain>",
  "projectId": "<Firebase project ID>",
  "appId": "<Firebase web app ID>"
}
```

The Vite configuration requires `apiKey`, `authDomain`, `projectId`, and `appId`. `firestoreDatabaseId` may also be set when using a non-default Firestore database. Configure Application Default Credentials in the environment where the server runs; do not commit service-account credentials.

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Server-side Gemini API key. Replace the placeholder in `.env.example`. |
| `APP_URL` | No | App origin used for session and workspace write checks. Public production origins must use HTTPS. |
| `PORT` | No | HTTP port; defaults to `3000` and must be between `1` and `65535`. |
| `HOST` | No | Bind address; defaults to loopback in development and all interfaces in production. |
| `TRUST_PROXY_HOPS` | No | Trusted proxy hop count; defaults to `0`. Set only behind a trusted proxy. |
| `CORS_ALLOWED_ORIGINS` | No | Comma-separated exact origins. Empty keeps API requests same-origin. |
| `RATE_LIMIT_REDIS_URL` | No | Redis connection URL for shared rate-limit counters. Empty uses per-process counters. |
| `SSO_ALLOWED_DOMAINS` | No | Comma-separated Google account domains. Empty allows any verified Google account. |
| `ADMIN_API_PREFIX` | No | Admin diagnostics path; defaults to `/api/newsroom-operations`. |

### Run locally

```bash
npm run dev
```

The development server defaults to `http://127.0.0.1:3000`. Check that it is responding:

```bash
curl http://127.0.0.1:3000/api/health
```

### Build and test

| Command | Purpose |
|---|---|
| `npm run lint` | TypeScript check (`tsc --noEmit`) |
| `npm run test:rules` | Run Firestore rules tests; requires a Firestore Emulator loaded with `firestore.rules` and `FIRESTORE_EMULATOR_HOST` set |
| `npm run build` | Build the Vite frontend and bundle the production server |
| `npm run start` | Start the production server after building |
| `npm run admin:grant -- <firebase-uid>` | Grant admin access to an active account with verified Google sign-in, using authorized Application Default Credentials |

## API overview

All routes are served by the Express application. Authenticated routes require a valid newsroom session.

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Basic service health |
| `/api/session/login` | `POST` | Exchange a verified Firebase Google ID token for a server session |
| `/api/session` | `GET` | Read the current session |
| `/api/session/logout` | `POST` | End the current session |
| `/api/workspace` | `GET`, `PUT` | Read or save the signed-in user's workspace |
| `/api/ai/edit` | `POST` | Article editing, headline generation, and editorial fact-checking |
| `/api/ai/research` | `POST` | Generate a structured research summary |
| `/api/ai/meta`, `/api/ai/analyze` | `POST` | Generate metadata and analyze article content |
| `/api/ai/research-chat` | `POST` | Use the editorial research assistant |
| `/api/ai/validate-aio`, `/api/ai/humanize-aio` | `POST` | Validate or rewrite article content for AI-oriented presentation |
| `/api/ai/trade-news` | `POST` | Generate trade-news content |
| `/api/utils/slug` | `POST` | Generate a validated slug |
| `/api/validate-portal-sync` | `POST` | Validate portal synchronization data |

## Security notes

- Keep `.env`, Firebase credentials, and other private configuration out of version control.
- The Firebase web app settings in `firebase-applet-config.json` are used by the client build; the server's Firebase Admin access uses Application Default Credentials.
- `firestore.rules` defaults to denying unmatched reads and writes. Review and deploy the rules for your Firebase project.
- Set `APP_URL`, `SSO_ALLOWED_DOMAINS`, proxy settings, and rate-limit storage to match the deployment environment.
