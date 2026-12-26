# NIVASA — Archimate AI (Vastu Home Planner)

> **A smarter way to shape your home.**

NIVASA is an intelligent full-stack web application and Progressive Web App (PWA) for designing, visualizing, and auditing Vastu-aligned residential house plans. It brings together a guided project setup wizard, an interactive 2D architectural blueprint editor, a real-time 3D house viewer powered by Three.js, automated Vastu Shastra analysis, PDF report generation, and an AI Copilot backed by Gemini.

---

## Features

- **Executive Architectural Dashboard** — Overview of active projects, quick navigation, and project management controls.
- **Guided Project Setup Wizard** — Multi-step workflow covering plot orientation, setbacks, Vastu mode, room requirements, and plan generation.
- **Interactive 2D Blueprint & Vastu CAD Editor** — Room palette, blueprint canvas, and room inspector for customizing residential floor plans.
- **Interactive 3D House Viewer** — Real-time 3D visualization built with Three.js (`three`).
- **Vastu Shastra Analysis Engine** — Automated evaluation of directional zoning, room placement, and architectural alignment.
- **PDF Report Generation** — Client-side export of architectural and Vastu project reports using `jspdf`.
- **Saved Projects Library** — Create, duplicate, switch between, and delete projects persisted locally in the browser (`localStorage`).
- **AI Copilot Drawer** — Built-in assistant powered by **Gemini 3.8 Flash** (`@google/genai`) with a built-in server-side fallback knowledge engine (`src/server/copilotKnowledgeEngine.ts`) when no API key is configured.
- **Progressive Web App (PWA)** — Installable web app with offline asset caching via `vite-plugin-pwa` and Workbox.
- **Keyboard Navigation** — Fast screen switching and overlay shortcuts throughout the workspace.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, Motion, Lucide React |
| **2D / 3D & Export** | Three.js, jsPDF |
| **Backend** | Node.js, Express 4, `tsx`, `dotenv` |
| **AI Integration** | `@google/genai` (server-side proxy) + local fallback knowledge engine |
| **PWA** | `vite-plugin-pwa` (Workbox service worker & Web App Manifest) |

---

## Project Structure

```text
.
├── server.ts                          # Express server, API routes, Vite dev middleware & prod static serving
├── index.html                         # HTML entry point & metadata
├── vite.config.ts                     # Vite & PWA configuration
├── tsconfig.json                      # TypeScript configuration
├── .env.example                       # Environment variable template
├── public/                            # PWA icons, manifest, and public static image assets
└── src/
    ├── App.tsx                        # Main application shell, screen routing & keyboard shortcuts
    ├── main.tsx                       # React entry point
    ├── index.css                      # Tailwind CSS & blueprint grid utility styles
    ├── assets/                        # Bundled project images
    ├── hooks/                         # Custom hooks (e.g., usePWAInstall)
    ├── server/
    │   └── copilotKnowledgeEngine.ts  # Fallback knowledge engine for /api/ai/copilot
    ├── services/
    │   ├── api.ts                     # Client API helpers
    │   ├── blueprintGenerator.ts      # Floor plan generation logic
    │   ├── pdfGenerator.ts            # PDF report builder
    │   ├── storage.ts                 # localStorage project & profile persistence
    │   └── vastuEngine.ts             # Vastu analysis rules engine
    ├── types/                         # Shared TypeScript interfaces
    └── components/
        ├── ai/                        # AI Copilot drawer
        ├── auth/                      # Login / Sign-up screen
        ├── blueprint/                 # 2D CAD canvas, palette & inspector
        ├── dashboard/                 # Dashboard views
        ├── layout/                    # Sidebar, navbar & PWA install button
        ├── modals/                    # Settings, shortcuts & project modals
        ├── projects/                  # Saved projects screen
        ├── report/                    # Report generation screen
        ├── threed/                    # Three.js 3D house viewer & screen
        ├── vastu/                     # Vastu analysis screen
        └── wizard/                    # Multi-step project setup stepper
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18 or later recommended)
- **npm** (or Bun)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description |
| :--- | :--- |
| `GEMINI_API_KEY` | Optional Gemini API key used server-side by `/api/ai/copilot`. If omitted or left as the placeholder value, the server falls back to the built-in `nivasa-engine`. |
| `APP_URL` | Base URL where the app is hosted (optional). |
| `PORT` | Server port (defaults to `3000`). |
| `NODE_ENV` | Set to `production` when serving the compiled `dist/` build. |
| `DISABLE_HMR` | Set to `true` to disable Vite HMR and file watching in development. |

### 3. Run in Development

```bash
npm run dev
```

The Express server mounts Vite middleware and serves the app at `http://localhost:3000`.

### 4. Build & Run for Production

```bash
npm run build
NODE_ENV=production npm start
```

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the development server (`tsx server.ts`) with Vite middleware. |
| `npm start` | Start the server (`tsx server.ts`). Use with `NODE_ENV=production` after building. |
| `npm run build` | Build the frontend production bundle into `dist/`. |
| `npm run preview` | Preview the built frontend with Vite. |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`). |
| `npm run clean` | Remove build output (`dist` and `server.js`). |

---

## API Endpoints

The Express server exposes two endpoints under `/api`:

- **`GET /api/health`** — Returns service status, system name, and whether a `GEMINI_API_KEY` is active.
- **`POST /api/ai/copilot`** — Accepts `{ message, projectSummary, history }` and returns `{ reply, source }` using `gemini-3.8-flash` (with automatic fallback to `nivasa-engine` if the key is missing or the API call fails).

---

## Keyboard Shortcuts

When focus is outside text inputs:

| Key | Action |
| :--- | :--- |
| `1` | Dashboard |
| `2` | 2D Blueprint & Vastu CAD |
| `3` | 3D House Viewer |
| `4` | Vastu Analysis |
| `5` | Project Setup Wizard |
| `6` | Saved Projects |
| `7` | Reports |
| `C` | Toggle AI Copilot Drawer |
| `S` | Toggle Settings Modal |
| `?` | Toggle Keyboard Shortcuts Modal |
| `Esc` | Close open overlays |

---

## Credits

- **Project Done By:** Sahana.C.J & Shruthi.M
- **Project Guides:** Prof. Sindhu & Prof. Sowmya.B.S
