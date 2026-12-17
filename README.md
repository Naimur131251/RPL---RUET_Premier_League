<div align="center">

<img src="public/og.png" alt="RPL — RUET Premier League" width="100%" />

# 🏏 RPL — RUET Premier League

### The official tournament management platform of RUET

A complete cricket tournament experience — from team management and fixtures to ball-by-ball live scoring, player statistics, and real-time communication.

<br/>

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Better Auth](https://img.shields.io/badge/Auth-Better_Auth-CB6A28?style=for-the-badge)](https://www.better-auth.com/)
[![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

<br/>

**🌐 Live Demo:** _https://ruet-premier-league.vercel.app_
**🌐 Live Server Demo:** _https://rpl-api-lc6k.onrender.com_

</div>

---

## 📌 Table of Contents

<details open>
<summary><strong>Explore the README</strong> — click to expand or collapse</summary>

- [✨ Overview](#-overview)
- [🎯 User Roles](#-user-roles)
- [🚀 Features](#-features)
- [🏗️ System Architecture](#️-system-architecture)
- [🔐 Authentication Flow](#-authentication-flow)
- [🧰 Technology Stack](#-technology-stack)
- [🗺️ Application Pages](#️-application-pages)
- [⚙️ Getting Started](#️-getting-started)
- [🔑 Environment Variables](#-environment-variables)
- [📜 Available Scripts](#-available-scripts)
- [📁 Project Structure](#-project-structure)
- [🌗 Language & Theme](#-language--theme)
- [☁️ Deployment](#️-deployment)
- [👨‍💻 Developer](#-developer)

</details>

---

## ✨ Overview

**RPL (RUET Premier League)** is a role-based cricket tournament management platform built for RUET. It brings the complete tournament workflow into one place:

- Tournament and team management
- Squad building and tournament applications
- Match fixtures and live scorecards
- Ball-by-ball scoring
- Automatic points table and Net Run Rate (NRR)
- Player statistics and leaderboards
- Team and captains group chats
- Announcements and push notifications
- Player cards with captain-first sorting and private payment tracking
- Live Google Sheet sync of all key data as an always-on backup

The platform supports four user roles, each with a dedicated dashboard and permissions.

> **One platform. Every role. Every match. Every run.**

---

## 🎯 User Roles

<table>
<thead>
<tr>
<th align="center">Role</th>
<th>Responsibilities</th>
<th align="center">Dashboard</th>
</tr>
</thead>
<tbody>
<tr>
<td align="center">🛡️ <strong>Admin</strong></td>
<td>Manages the platform, tournaments, teams, user roles, approvals, and result verification.</td>
<td align="center"><code>/admin/*</code></td>
</tr>
<tr>
<td align="center">👑 <strong>Captain</strong></td>
<td>Creates a team, builds the squad, manages squad requests, and applies to tournaments.</td>
<td align="center"><code>/captain/*</code></td>
</tr>
<tr>
<td align="center">🏏 <strong>Player</strong></td>
<td>Maintains a profile, joins a team, follows matches, views statistics, and participates in chats.</td>
<td align="center"><code>/player/*</code></td>
</tr>
<tr>
<td align="center">🎯 <strong>Moderator</strong></td>
<td>Handles assigned matches and enters live ball-by-ball scores.</td>
<td align="center"><code>/moderator/*</code></td>
</tr>
</tbody>
</table>

<details>
<summary><strong>💡 How roles work</strong></summary>

Every account is a **Player by default**. Admin, Captain, and Moderator are additional roles that an admin can grant to an account.

</details>

---

## 🚀 Features

<details open>
<summary><strong>🏏 Match & Tournament Management</strong></summary>

- Tournament creation and management
- Lightweight tournament applications
- Team and squad management
- Match fixtures and match details
- Result verification by admins
- Public tournament, team, and match pages

</details>

<details>
<summary><strong>📡 Live Cricket Scoring</strong></summary>

- Ball-by-ball score entry
- Striker, non-striker, and bowler selection
- Dismissal picker
- Maiden tracking and score updates
- Undo scoring action
- Single active scorer lock for each match
- Live scorecard updates

</details>

<details>
<summary><strong>📊 Statistics & Leaderboards</strong></summary>

- Automatic points table and Net Run Rate (NRR)
- Most runs and most wickets
- Most sixes
- Player of the Match leaderboard
- Per-player career statistics
- Recent form and player badges

</details>

<details>
<summary><strong>🪪 Player Cards & Payments</strong></summary>

- Card-based squads on public team, captain squad, and My Team pages
- Captain always first, with a (C) badge and crown
- Sort players by name, position, category (A–J), or amount paid
- Captain records how much each player has paid (৳100–৳500 presets or custom)
- Players can report a payment and request an update; the captain approves or rejects
- Amounts are private — visible only to the player, their captain, and admins

</details>

<details>
<summary><strong>📊 Google Sheet Live Sync</strong></summary>

- Players, Teams, Tournaments, Matches, Payments, and Applications sync live to a Google Sheet (one tab each) via an Apps Script webhook
- New registrations and every key change update the Sheet automatically
- Admin Settings includes a one-click **"Sync all to Google Sheet"** backfill button
- An always-up-to-date backup outside the database — no passwords or PINs are ever synced

</details>

<details>
<summary><strong>💬 Communication & Notifications</strong></summary>

- Private group chat for each team
- Dedicated Captains chat
- Realtime message delivery
- Offline message cache
- Unread-message badge and floating chat bubble
- In-app notifications
- Web Push notifications, including when the app is closed

</details>

<details>
<summary><strong>🔐 Account & Device Security</strong></summary>

- Phone number + 4-digit PIN login
- Gmail verification
- Forgot-PIN recovery
- Maximum two active devices: one web device and one phone
- Device-swap confirmation when the device limit is reached
- JWT access and refresh token flow
- Fixed-admin protection — admins marked `isFixedAdmin` in MongoDB can never be demoted or blocked

</details>

<details>
<summary><strong>🎨 Personalization & Accessibility</strong></summary>

- Bangla by default, with English support
- Dark theme by default, with Light theme support
- Language and theme preferences synced across devices
- Installable Progressive Web App (PWA)
- Animated splash screen
- Offline support
- Modern glass UI with mobile bottom navigation and Framer Motion animations
- Link-preview card (`og.png`) when the site URL is shared
- Installs to the home screen as **RPL**

</details>

---

## 🏗️ System Architecture

This repository contains the **Next.js frontend**. It communicates with the companion **`rpl-server`** Express API, which is maintained in a separate repository. Both applications use the same MongoDB database.

```mermaid
flowchart LR
    U["📱 Player / Captain / Admin"] --> C["Next.js Client<br/>(This repository)"]
    C -->|"Better Auth session"| DB[("MongoDB<br/>(Shared database)")]
    C -->|"REST API + Socket.io<br/>JWT access / refresh"| S["Express Server<br/>(rpl-server)"]
    S --> DB
    S -->|"Web Push"| U
    S -->|"Apps Script webhook"| GS["📊 Google Sheet<br/>(Live backup)"]

    classDef client fill:#172554,stroke:#60A5FA,color:#fff
    classDef server fill:#4C0519,stroke:#FB7185,color:#fff
    classDef database fill:#422006,stroke:#FBBF24,color:#fff
    classDef sheet fill:#052e16,stroke:#4ade80,color:#fff
    class GS sheet
    class C client
    class S server
    class DB database
```

<details>
<summary><strong>🔄 Communication overview</strong></summary>

| Connection | Purpose |
|---|---|
| Next.js ↔ Better Auth | User authentication and session |
| Next.js → Express API | REST API requests using JWT |
| Next.js ↔ Express Socket.io | Realtime chat and live updates |
| Next.js / Express → MongoDB | Shared application data |
| Express → User | Web Push notifications |
| Express → Google Sheet | Live data sync via Apps Script webhook |

**Token lifetime:** Access token — 15 minutes · Refresh token — 7 days.

</details>

---

## 🔐 Authentication Flow

RPL uses phone + PIN login, with Gmail verification during registration.

<details>
<summary><strong>View the complete login and device flow</strong></summary>

1. **Register:** The user provides their name, phone number, Gmail address, verification code, and a 4-digit PIN.
2. **Verify:** The Gmail address is verified using the email verification code.
3. **Login:** The user signs in using their phone number and PIN. The PIN is stored as a Better Auth credential hash.
4. **Exchange session:** The client exchanges its Better Auth session with the Express server.
5. **Issue tokens:** The server issues an access and refresh JWT pair associated with a device record.
6. **Enforce device limit:** A maximum of two devices is allowed — one web device and one phone.
7. **Swap device:** If another device of the same type tries to log in, a confirmation popup appears:
   - **Cancel:** Stops the new login.
   - **Swap:** Logs out the previous device and continues.
8. **Refresh safely:** Refresh tokens rotate with a short grace window to prevent multiple open tabs from logging each other out.
9. **Recover session:** If the token pair is lost, the client can automatically exchange the active login session again.

</details>

---

## 🧰 Technology Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 — App Router |
| UI Library | React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Authentication | Better Auth |
| Data Fetching | TanStack Query |
| Realtime | Socket.io Client with polling fallback |
| Forms & Validation | Zod |
| Charts | Recharts |
| Animation | Framer Motion |
| i18n | next-intl (Bangla / English) |
| Icons | [NIconHub](https://www.npmjs.com/package/niconhub) (developer's own npm package) + Lucide fallback |
| Image Uploads | ImgBB |
| Email | Nodemailer with Gmail |
| Database | MongoDB |
| Backend API | Express — separate `rpl-server` repository |

---

## 🗺️ Application Pages

<details>
<summary><strong>🌍 Public Pages</strong></summary>

| Route | Description |
|---|---|
| `/` | Home |
| `/tournaments` | Tournament listing |
| `/tournaments/[id]` | Tournament details |
| `/teams` | Team listing |
| `/teams/[id]` | Team details and roster |
| `/matches` | Tournament and normal match tabs |
| `/matches/[id]` | Match details and live scorecard |
| `/standings` | Points table with NRR |
| `/leaderboards` | Runs, wickets, sixes, and MOTM leaders |
| `/players/[id]` | Public player profile and statistics |
| `/announcements` | News and announcements |
| `/about` | About RPL |

</details>

<details>
<summary><strong>🎛️ Role-based Dashboards</strong></summary>

| Route | Main sections |
|---|---|
| `/player/*` | Dashboard, profile, stats, team, tournaments, matches, results, standings, chat, notifications |
| `/captain/*` | Team creation, squad requests, tournament applications, chat |
| `/admin/*` | Users and roles, team and squad approvals, applications, tournaments, matches, result verification, reports, activity logs, system settings with Google Sheet sync |
| `/moderator/*` | Assigned matches, live scoring console, results |
| `/settings` | Theme, language, chat icon, push notifications, account settings |

</details>

<details>
<summary><strong>🔑 Authentication Pages</strong></summary>

- `/login`
- `/register`
- `/complete-profile`
- `/forgot-pin`

</details>

---

## ⚙️ Getting Started

Follow the steps below to run the frontend locally.

### 1. Prerequisites

Make sure you have the following installed or configured:

- [Node.js 20+](https://nodejs.org/)
- npm
- A MongoDB database (for example, a free MongoDB Atlas cluster)
- The companion **`rpl-server`** Express API running
- A Gmail account with an App Password
- An ImgBB API key

### 2. Clone the repository

```bash
git clone <your-repository-url>
cd <your-project-folder>
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and add the required values. See [Environment Variables](#-environment-variables).

### 5. Start the development server

```bash
npm run dev
```

Open **http://localhost:3000** in your browser.

<details>
<summary><strong>🛠️ Troubleshooting checklist</strong></summary>

- [ ] Node.js 20 or later is installed.
- [ ] Dependencies were installed successfully.
- [ ] `.env.local` exists and contains valid values.
- [ ] MongoDB is reachable.
- [ ] The `rpl-server` API is running.
- [ ] API and Socket.io URLs point to the correct server.
- [ ] Gmail App Password and ImgBB API key are valid.

</details>

---

## 🔑 Environment Variables

Create a `.env.local` file in the project root.

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string — shared with the server |
| `MONGODB_DB` | Database name; defaults to `rpl_db` |
| `BETTER_AUTH_SECRET` | Secret used by Better Auth to sign sessions |
| `BETTER_AUTH_URL` | Public base URL of the frontend |
| `GMAIL_USER` | Gmail address used to send verification emails |
| `GMAIL_APP_PASSWORD` | Gmail App Password |
| `IMGBB_API_KEY` | API key for image uploads |
| `NEXT_PUBLIC_API_URL` | Base URL of the Express API |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.io server URL |

> ⚠️ **Security:** Never commit `.env.local` or expose secret keys in client-side code. Keep private credentials on the server.

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Run ESLint |

---

## 📁 Project Structure

```text
src/
├── app/                  # Public pages, dashboards, auth pages, API routes
│   ├── ...               # pin-login, forgot-pin, account, upload-image
│   └── manifest.ts       # PWA manifest
├── components/           # UI components and application shells
│   ├── ...               # chat, settings, theme/language providers
│   └── ...               # splash screen and dashboard layouts
└── lib/                  # API client, auth, roles, sockets, validations

messages/
├── bn.json               # Bangla translations
└── en.json               # English translations

public/
├── og.png                # Link-preview image (1200×630)
├── ...                   # PWA service worker and static assets
└── icons/                # Application icons
```

**Translation coverage:** `bn.json` and `en.json` contain 949 keys each, with full key parity.

---

## 🌗 Language & Theme

| Preference | Default | Alternative |
|---|---|---|
| Language | 🇧🇩 Bangla | 🇬🇧 English |
| Theme | 🌑 Dark | ☀️ Light |

- Bangla and Dark mode are enabled by default.
- User preferences are saved on the server and applied across devices.
- All UI text is managed through `messages/bn.json` and `messages/en.json`.
- Navigation, headers, footers, sidebars, and other shared UI elements follow the selected theme and language.

---

## ☁️ Deployment

The frontend is built for deployment on **[Vercel](https://vercel.com/)**.

1. Import the frontend repository into Vercel.
2. Configure all required environment variables.
3. Deploy the application.
4. Confirm that the frontend can communicate with MongoDB and the Express API.

The Express server runs on **[Render](https://render.com/)** (always-on host) so Socket.io chat stays reliably realtime, and it syncs key data live to Google Sheets via an Apps Script webhook (`GOOGLE_SHEET_WEBHOOK_URL` + `GOOGLE_SHEET_SECRET` on the server).

---

## 👨‍💻 Developer

<div align="center">

### MD NAIMUR RAHMAN

**Developer of RPL — RUET Premier League**

_Built to bring every part of a cricket tournament together in one place._

🏏 **RPL — RUET Premier League**

</div>

---

<div align="center">

**If you find this project useful, consider giving the repository a ⭐**

<sub>Made with passion for cricket and technology.</sub>

</div>
