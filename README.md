# SunMedX — Biomedical Services CMMS

Hospital-wide Biomedical Engineering Computerized Maintenance Management System (CMMS) designed for medical equipment lifecycle management, preventive maintenance, calibration governance, safety compliance, and AI-assisted reliability and training workflows.

## Key Capabilities

- **Assets & History Cards**: Asset Master register for all hospital medical equipment categories, criticality classification, quarantine tagging, and printable consolidated Equipment History Cards (EHC).
- **Maintenance, Calibration & Safety**:
  - **Service Hub**: Daily shift pre-use checklists with weekly unit in-charge countersignatures.
  - **Complaint Logger**: Breakdown logging, root cause analysis (RCA), spare part tracking, verification tests, and automatic MTBF calculation.
  - **PPM Program**: Planned preventive maintenance scheduling and electrical leakage testing.
  - **Calibration & Performance**: Traceable calibration records, sticker validity tracking, and overdue alerts.
  - **Safety Measures**: IS/IEC 60601-1 electrical safety verification certificates and CSV exports.
- **Commerce, Finance & Governance**: Procurement Hub, New Purchase (IQ/OQ/PQ commissioning), Supply Chain spare parts inventory, Budget Planner, KPI & Targets, Approvals, and Escalation Matrix.
- **AI Intelligence & Training**:
  - **Predictive Insights**: Server-side Gemini AI fleet diagnostics forecasting failure risk and spare stocking priorities.
  - **AI Course Builder**: Curriculum generator inside Training & Courses for clinical and equipment competency sessions.
  - **Deliverables - Utility & ROI** and **Reports & Analysis** with CSV/print exports.
- **Records, Support & Setup**:
  - Record & Docs archival, NABH Compliance readiness, Training & Certification logs, Support AI Assistant, Help & Docs, and Master Data Centre.
  - **Settings & Access Governance** (Super Admin): 4-role RBAC permission matrix, JSON backup/restore, and a 4-step **Brevo Email Setup Wizard** for transactional alert notifications.

## Access Roles

| Role | Access Scope |
| --- | --- |
| **Super Admin** | Full access to all operational modules, Settings, RBAC matrix, JSON backup/restore, and Brevo Email Wizard. |
| **Admin** | Operational, governance, finance, and reporting modules (excluding Settings). |
| **BME Admin** | Biomedical assets, maintenance, calibration, safety, commerce, and records. |
| **Clinical User** | Daily checklists, breakdown logging, safety status, compliance records, and training. |

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js + Express (`server.ts`)
- **AI Integration**: `@google/genai` (server-side only via `/api/predictive-maintenance` and `/api/ai-course-builder`)
- **Transactional Email**: Brevo v3 REST API (server-side only via `/api/brevo/*`)

## Environment Variables

Configure these environment variables in your server secrets or local `.env` file (see `.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI features | Server-side Gemini API key for Predictive Insights and AI Course Builder. |
| `BREVO_API_KEY` | For email alerts | Server-side Brevo v3 API key used by the Brevo Email Setup Wizard. |
| `BREVO_SENDER_EMAIL` | Optional | Default verified Brevo sender email address. |
| `BREVO_SENDER_NAME` | Optional | Default sender display name (defaults to `SunMedX Biomedical Services`). |
| `APP_URL` | Optional | Public URL where the application is hosted. |
| `SESSION_SECRET` | Recommended in prod | Secret key used to sign authenticated Bearer session tokens. |

## Local Development

```bash
# Install dependencies
npm install

# Start development server (Express + Vite middleware on port 3000)
npm run dev

# Type-check TypeScript
npm run lint

# Build production frontend bundle into dist/
npm run build

# Start production server
npm run start
```

## Persistence & Deployment Notes

- **Workspace Storage**: CMMS equipment, checklists, calibration certificates, and configuration currently persist in browser `localStorage` with full **Export / Restore JSON Backup** support under **Settings**.
- **Node.js Hosting**: Running `npm run build` followed by `npm run start` serves both the static `dist/` frontend and the `/api/*` Express routes on port `3000`.
- **Cloudflare Hosting**: Deploying `dist/` to Cloudflare Pages serves the frontend application; to run `/api/*` endpoints (AI diagnostics, AI course builder, Brevo email dispatch) or shared multi-device persistence on Cloudflare, port the `/api/*` handlers in `server.ts` to Cloudflare Pages Functions / Workers and configure environment secrets plus a Cloudflare D1 database binding.
