<div align="center">

# 📰 NewsPulse AI

### Your intelligent workspace for modern newsroom operations

**Research smarter. Edit faster. Publish with confidence.**

[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)

</div>

---

## ✨ About

**NewsPulse AI** is an AI-assisted editorial workspace built to bring newsroom research, content creation, and publishing operations together. The React application is backed by an Express API and integrates Google Gemini and Firebase to help editorial teams work from one configurable workspace.

## 🚀 Features

| | Capability | What it does |
|---|---|---|
| ✍️ | **AI editorial tools** | Draft and refine articles, generate headlines and metadata, analyze content, and get editorial assistance. |
| 🔎 | **Research & verification** | Create research summaries, chat with a research assistant, explore trade-news workflows, and check article content. |
| 📰 | **Newsroom workspace** | Manage dashboard reports, CMS content, SEO and AI settings, social sharing, ad slots, and breaking-news slides. |
| 🔐 | **Google sign-in** | Authenticate with Firebase Authentication and use server-managed sessions with role-based admin access. |
| ☁️ | **Cloud workspace** | Store newsroom configuration in Cloud Firestore; optionally share rate-limit counters with Redis. |
| 🛡️ | **Protected content** | Firestore rules allow public reads of published (`Live`) articles and deny unmatched access by default. |

## 🧰 Tech stack

| Area | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS |
| **Server** | Node.js 20.19+, Express 5 |
| **AI** | Google Gemini API |
| **Identity & data** | Firebase Authentication, Firebase Admin SDK, Cloud Firestore |
| **Optional infrastructure** | Redis for shared rate limiting |

## 🏗️ Architecture

The Vite-built React workspace communicates with an Express API for AI requests, authentication sessions, workspace storage, validation, and rate limiting. Firebase Authentication verifies Google sign-in, while the server uses Firebase Admin and Application Default Credentials to access Firestore. Gemini API calls are made server-side using `GEMINI_API_KEY`—never from the browser.

## 📁 Project structure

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

## ⚡ Getting started

### Prerequisites

- **Node.js 20.19 or later**
- A Firebase project with a web app, Google Authentication provider, and Cloud Firestore configured
- A Google Gemini API key
- Application Default Credentials (ADC) configured for Firebase Admin SDK access

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file and add your Gemini API key:

```bash
cp .env.example .env
```

At minimum, set `GEMINI_API_KEY` in `.env`.

### 3. Add Firebase web configuration

Create `firebase-applet-config.json` in the repository root using the settings from your Firebase web app. This file is git-ignored.

```json
{
  "apiKey": "<Firebase web API key>",
  "authDomain": "<Firebase auth domain>",
  "projectId": "<Firebase project ID>",
  "appId": "<Firebase web app ID>"
}
```

The Vite configuration requires `apiKey`, `authDomain`, `projectId`, and `appId`. You may also set `firestoreDatabaseId` when using a non-default Firestore database. Configure ADC wherever the server runs; **never commit service-account credentials**.

### 4. Start the development server

```bash
npm run dev
```

The development server defaults to `http://127.0.0.1:3000`. Check that it is responding:

```bash
curl http://127.0.0.1:3000/api/health
```

## 🔧 Configuration

| Variable | Required | Description |
|---|---:|---|
| `GEMINI_API_KEY` | ✅ Yes | Server-side Gemini API key. Replace the placeholder in `.env.example`. |
| `APP_URL` | No | App origin used for session and workspace write checks. Public production origins must use HTTPS. |
| `PORT` | No | HTTP port; defaults to `3000` and must be between `1` and `65535`. |
| `HOST` | No | Bind address; defaults to loopback in development and all interfaces in production. |
| `TRUST_PROXY_HOPS` | No | Trusted proxy hop count; defaults to `0`. Set only behind a trusted proxy. |
| `CORS_ALLOWED_ORIGINS` | No | Comma-separated exact origins. Empty keeps API requests same-origin. |
| `RATE_LIMIT_REDIS_URL` | No | Redis URL for shared rate-limit counters. Empty uses per-process counters. |
| `SSO_ALLOWED_DOMAINS` | No | Comma-separated Google account domains. Empty allows any verified Google account. |
| `ADMIN_API_PREFIX` | No | Admin diagnostics path; defaults to `/api/newsroom-operations`. |

## 📜 Available commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server. |
| `npm run lint` | Run the TypeScript check (`tsc --noEmit`). |
| `npm run test:rules` | Run Firestore rules tests. Requires a Firestore Emulator loaded with `firestore.rules` and `FIRESTORE_EMULATOR_HOST` set. |
| `npm run build` | Build the Vite frontend and bundle the production server. |
| `npm run start` | Start the production server after building. |
| `npm run admin:grant -- <firebase-uid>` | Grant admin access to an active account with verified Google sign-in, using authorized ADC. |

## 🔌 API overview

All routes are served by the Express application. Authenticated routes require a valid newsroom session.

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | Basic service health. |
| `/api/session/login` | `POST` | Exchange a verified Firebase Google ID token for a server session. |
| `/api/session` | `GET` | Read the current session. |
| `/api/session/logout` | `POST` | End the current session. |
| `/api/workspace` | `GET`, `PUT` | Read or save the signed-in user's workspace. |
| `/api/ai/edit` | `POST` | Edit articles, generate headlines, and fact-check content. |
| `/api/ai/research` | `POST` | Generate a structured research summary. |
| `/api/ai/meta`, `/api/ai/analyze` | `POST` | Generate metadata and analyze article content. |
| `/api/ai/research-chat` | `POST` | Chat with the editorial research assistant. |
| `/api/ai/validate-aio`, `/api/ai/humanize-aio` | `POST` | Validate or rewrite content for AI-oriented presentation. |
| `/api/ai/trade-news` | `POST` | Generate trade-news content. |
| `/api/utils/slug` | `POST` | Generate a validated slug. |
| `/api/validate-portal-sync` | `POST` | Validate portal synchronization data. |

## 🔒 Security

- Keep `.env`, Firebase credentials, and other private configuration out of version control.
- Firebase web app settings in `firebase-applet-config.json` are used by the client build; Firebase Admin uses ADC on the server.
- `firestore.rules` denies unmatched reads and writes by default. Review and deploy the rules for your Firebase project.
- Configure `APP_URL`, allowed Google sign-in domains, trusted proxy settings, and rate-limit storage for your deployment environment.

---

<div align="center">

**Built for better newsroom workflows. 🗞️**

</div>
