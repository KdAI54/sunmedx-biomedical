# SunMedX Enterprise Cloud, Compliance & UX Architecture Upgrade

This upgrade transforms SunMedX from a browser-persisted CMMS prototype into a cloud-native, audit-defensible Biomedical Services & Digital Solutions platform that structurally solves the three core BME operational failures: reactive maintenance, unverified work-order closure, and periodic compliance scrambles. It adds optional cloud persistence switching (Firebase Firestore & Auth as the default with a Cloudflare D1, KV, and R2 adapter), Zero Trust verification, mandatory 5-Whys CAPA enforcement, tamper-evident audit trails, continuous NABH/JCI/TJC readiness scoring, PWA offline resilience, and an interactive in-app Architecture & Compliance Manual.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All four architectural decisions from discovery are locked in below. Once you approve this plan, the interactive Firebase provisioning prompt will appear first so Firestore and Firebase Auth are provisioned cleanly for your project before database rules and backend routes are wired.

- **Confirmed Decision 1 — Dual Cloud Backend (Firebase Default + Cloudflare Switcher)**: Firebase Firestore and Firebase Authentication serve as the primary cloud persistence and identity layer, paired with an optional runtime provider switcher in Settings to connect Cloudflare D1 (relational SQLite ledger), KV (hourly risk-score cache & Zero Trust session state), and R2 (calibration certificates, safety PDFs, and point-of-work photo storage).
- **Confirmed Decision 2 — Dual Zero Trust Authentication**: Supports Google Sign-In via Firebase Authentication alongside Cloudflare Access Zero Trust JWT verification (`Cf-Access-Jwt-Assertion`) and organization-scoped RBAC tokens, plus time-boxed sandboxed portal links for external NABL labs and OEM vendors.
- **Confirmed Decision 3 — Three Deployment Modes & India DPDP Act 2023**: Supports configuring and inspecting all three deployment postures directly in Settings & Documentation—Multi-Tenant Public SaaS (default, India region residency), Single-Tenant Private Cloud (hospital-group boundary), and On-Premises Containerized—all backed by PWA offline sync queues.
- **Confirmed Decision 4 — Full Feature, Compliance & UX Overhaul**: Delivers mandatory server-validated 5-Whys CAPA closure gates, cryptographically chained immutable audit logs, clause-by-clause NABH/JCI/TJC readiness scoring with a one-click Compliance Binder export, live IoT vibration/run-hour risk scoring, QR point-of-work rapid triage, a refreshed glassmorphic UI, and full incorporation of the *SunMedX — Cloud Architecture & BME Pain Points* reference inside **Help & Docs**.

---

## 1. Overview & Core Concept

- **What It Does**: Unifies biomedical asset registers, Equipment History Cards, preventive maintenance, NABL calibration, IS/IEC 60601-1 electrical safety, continuous IoT sensor risk scoring, mandatory 5-Whys CAPA workflows, immutable audit logs, vendor certificate portals, and automated compliance readiness across multi-site clinical networks.
- **Target Audience / Persona**:
  - **Super Admin / Biomedical Service Providers**: White-label governance, cloud provider & deployment mode control, DPDP Act 2023 residency settings, Brevo email alerts, and RBAC matrix management.
  - **BME Admin & Field Engineers**: QR code equipment lookup, hourly IoT predictive risk alerts, server-gated 5-Whys CAPA resolution, offline-capable rounds, and NABL/safety verification.
  - **Admin / Quality Leadership**: Continuous NABH 2023 / JCI FMS / TJC clause-mapped readiness dashboard and one-click survey binder generation.
  - **Clinical Users & External Vendors**: Rapid shift pre-use checklists with offline queuing, instant fault reporting, and a sandboxed vendor upload portal limited strictly to assigned contracts/work orders.
- **Key Value**: Shifts biomedical engineering from reactive 2 AM firefighting and two-week pre-survey paper chases to continuous predictive safety, enforced closed-loop accountability, and one-hour accreditation readiness.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero Trust Entry & Cloud Sync Flow**: Users arrive at an uncluttered editorial landing page and sign in via Firebase Google Sign-In, Cloudflare Access SSO header verification (when behind Zero Trust edge), or scoped staff session credentials without a role selector cluttering the login form. On entry, active cloud sync status (Firebase / Cloudflare / Offline Cache) and multi-site filter appear cleanly in the workspace toolbar.
2. **QR Point-of-Work & Offline Field Flow**: Biomedical engineers and nurses scan or enter an Asset Tag from a dedicated Point-of-Work drawer to open checklists, voice-dictate fault descriptions, attach inspection photos, or jump straight to the consolidated Equipment History Card—even inside RF-shielded MRI rooms or basements via PWA background queuing that auto-syncs upon reconnect.
3. **Mandatory 5-Whys CAPA Closure Flow**: When resolving a corrective work order on a *Life-Support / High Risk* or *Diagnostic* device, the interface walks the engineer through an enforced 5-Whys chain, corrective action summary, and effectiveness verification date. Both the UI and the backend closure endpoint reject closure until all required CAPA evidence is present, automatically scheduling the follow-up effectiveness check.
4. **Continuous Compliance Readiness & One-Click Binder Flow**: The Compliance & Audit Readiness hub displays an interactive overall accreditation readiness percentage broken down by standard clauses (e.g., NABH FMS/COP, JCI FMS.8, TJC EC.02.04.01, FDA 21 CFR Part 11 traceability). Clicking any open gap navigates straight to the missing checklist, overdue calibration, or pending CAPA; clicking **Generate Compliance Binder** builds a printable, timestamped evidence dossier in one step.
5. **Cloud Architecture & BME Pain Points Manual**: **Help & Docs** incorporates the complete *SunMedX — Cloud Architecture & BME Pain Points* blueprint—featuring interactive comparison tables (LAN vs. Cloud SaaS), the three BME pain-point deep dives, the three deployment architecture modes, and live readiness against the document's implementation checklist.

### Visual Identity & Theme

- **Aesthetic Direction**: Calm, clinical-grade GlassmorphismUI—precision frosted surfaces floating over an airy cerulean radial atmosphere, pairing crisp tabular telemetry with generous whitespace so dense biomedical data stays effortless to scan.
- **Color Palette & Mood**:
  - *60% Neutral Canvas*: Soft clinical mist (`#EAF2F9` radial atmosphere) and high-contrast slate ink (`#0F172A` primary text, `#475569` secondary metadata).
  - *30% Structural Surfaces*: Frosted translucent panels (`bg-white/75 backdrop-blur-xl`), crisp hairline borders (`border-white/85`), and a deep obsidian-navy left navigation rail (`#0B1324`).
  - *10% Semantic & Brand Accents*: Clinical Blue primary (`--accent` defaulting to `#0B7CB8`, customizable via White-Label Brand Studio) and strict state-paired semantic signals—Emerald (`#16A34A`) with nominal labels, Amber (`#D97706`) for approaching deadlines/elevated risk, and Crimson (`#DC2626`) for critical alerts/overdue compliance.
- **Typography & Hierarchy**: Retained **Bricolage Grotesque** for display headlines, **Public Sans** for scannable clinical prose and tables, and **IBM Plex Mono** with strict `tabular-nums` on every asset tag, MTBF metric, electrical leakage value, readiness percentage, and audit hash.
- **Component Styling & Restraint**:
  - Zero static pill enclosures—metadata such as department, dates, site, and standard clauses render as clean unboxed inline text separated by typographic dots (`·`).
  - Single-level card elevation with clean hairline dividers (`border-slate-200/70`) instead of nested boxes or thick left accent stripes.
  - Strict single-row, three-zone landing top bar and single-line (`whitespace-nowrap shrink-0`) action controls throughout.
  - Dedicated PWA **Install App** trigger in the workspace header/settings and a non-intrusive bottom **Offline Mode / Pending Sync** banner when connectivity drops.

### Interactive Feedback & Motion

- Smooth `160ms` eased viewport transitions (`cubic-bezier(0.16, 1, 0.3, 1)`), subtle hover elevation on actionable fleet tiles, inline validation banners on CAPA gates, skeleton placeholders during cloud sync, and instant toast confirmations for audit writes and offline queue flushes.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Cloud Persistence Abstraction (Firebase Primary + Cloudflare D1/KV/R2 Adapter)**
  - *Chosen Approach*: Build a clean repository adapter layer with **Firebase Firestore + Firebase Auth** as the provisioned default and a live **Cloudflare Worker (D1 SQL + KV Cache + R2 Bucket)** adapter selectable in Settings → Cloud & Deployment, while preserving an offline PWA cache queue.
  - *Why*: Delivers immediate, zero-ops cloud sync and real-time listeners through Firebase while preserving full portability to Cloudflare's edge D1/KV/R2 stack for edge-first deployments.
  - *Alternatives Considered*: Hard-coding only Cloudflare D1 or only browser storage; rejected because the platform requires multi-site real-time sync and explicit provider optionality.
- **Decision 2 — Server-Enforced Mandatory CAPA Closure**
  - *Chosen Approach*: Enforce 5-Whys root cause fields, corrective action description, post-repair safety check, and scheduled effectiveness verification date in both the client workflow and the backend closure endpoint (`/api/work-orders/close`) + Firestore rules.
  - *Why*: Prevents browser console tampering from bypassing Life-Support closure requirements under NABH/JCI audits.
  - *Alternatives Considered*: Client-side form validation alone; rejected because it fails audit defensibility.
- **Decision 3 — Tamper-Evident Hash-Chained Audit Ledger**
  - *Chosen Approach*: Append every critical mutation (asset status change, calibration entry, safety cert, CAPA closure, incident RCA, RBAC edit) to an append-only audit log where each entry carries a server timestamp, actor identity, and SHA-256 chain digest referencing the previous entry.
  - *Why*: Ensures records are chronologically verifiable and tamper-evident for NABH 2023, JCI, and FDA 21 CFR Part 11 traceability.
  - *Alternatives Considered*: Mutable updated-at fields on records; rejected because deletions or backdated edits cannot be detected.
- **Decision 4 — Continuous Hourly Risk Scoring & IoT Telemetry Pipeline**
  - *Chosen Approach*: Combine IoT vibration RMS, temperature/pressure drift, operating hours, failure frequency, and calibration overdue status into a deterministic continuous risk score (0–100) surfaced on the dashboard and Predictive Insights, augmented on demand by server-side Gemini AI diagnostics and automated edge/server alert checks.
  - *Why*: Surfaces bearing wear or sensor drift days before a 2 AM clinical alarm without fabricating opaque scores.
  - *Alternatives Considered*: On-demand manual AI triggers only; rejected because continuous monitoring is central to solving reactive maintenance.
- **Decision 5 — Sandboxed External Vendor & NABL Lab Portal**
  - *Chosen Approach*: Add a scoped external portal view accessible via time-limited tokenized verification or Cloudflare Access external policy where NABL labs and OEM vendors only see assigned equipment/contracts and can directly submit calibration certificates or service reports for BME sign-off.
  - *Why*: Eliminates manual email-attachment chasing while ensuring external parties never gain broad hospital database access.

---

## 4. Technical Architecture & Data Strategy

### System Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────────────┐
│                   Browser / Installable PWA Client Shell                   │
│  ┌────────────────────┐  ┌──────────────────────┐  ┌────────────────────┐  │
│  │ Multi-Site Header, │  │ Operational Modules  │  │ QR Point-of-Work,  │  │
│  │ Role Switcher &    │  │ (CAPA Gate, IoT Risk │  │ Offline Sync Queue │  │
│  │ Install App UI     │  │ Readiness, Vendor)   │  │ & Service Worker   │  │
│  └─────────┬──────────┘  └──────────┬───────────┘  └─────────┬──────────┘  │
└────────────┼────────────────────────┼────────────────────────┼─────────────┘
             │                        │                        │
             ▼                        ▼                        ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                 Zero Trust Identity & Request Gateway                      │
│  • Firebase Auth ID Token verification (Google Sign-In / RBAC lookup)      │
│  • Cloudflare Access JWT header verification (Cf-Access-Jwt-Assertion)     │
│  • HMAC-SHA256 fallback session + time-boxed Vendor Portal tokens          │
└──────────────────────────┬───────────────────────────┬─────────────────────┘
                           │                           │
         ┌─────────────────▼─────────┐       ┌─────────▼─────────────────────┐
         │   Primary Cloud Backend   │       │  Optional Cloudflare Backend  │
         │  (Firebase Default Mode)  │       │  (Cloudflare Switcher Mode)   │
         │  • Firestore Multi-Tenant │       │  • Worker API + CAPA Gate     │
         │    Collections + Rules    │       │  • D1 (SQLite Ledger & Audit) │
         │  • Real-Time Sync Stream  │       │  • KV (Risk Cache & Sessions) │
         │  • Client SDK + ErrorBoundary     │  • R2 (Certs & Photo Objects) │
         └─────────────────┬─────────┘       └─────────┬─────────────────────┘
                           │                           │
                           └─────────────┬─────────────┘
                                         ▼
┌────────────────────────────────────────────────────────────────────────────┐
│               Server Compute, AI & Notification Services                   │
│  • Mandatory 5-Whys CAPA Closure & SHA-256 Audit Chain API                 │
│  • Continuous Fleet Risk Scoring & NABH/JCI Readiness Evaluator            │
│  • Gemini AI Diagnostics / Courses / Email Drafter (Server-Only Key)       │
│  • Brevo v3 Alert & Campaign Dispatcher (Server-Only Key)                  │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Multi-Tenant & Site Context (`organizationId`, `siteId`, `deploymentMode`, `residencyRegion`)**: Scopes all assets, checklists, work orders, and compliance scores cleanly across single-site or multi-hospital groups while honoring India DPDP Act 2023 residency metadata.
- **Asset & Continuous Telemetry (`EquipmentAsset`, `IoTTelemetryReading`, `RiskScoreSnapshot`)**: Links device criticality (*Life-Support / High Risk*, *Medium Risk*, *Low Risk*), IEC/CDSCO identifiers, run hours, vibration RMS, temperature drift, and hourly risk scores (0–100).
- **Enforced CAPA Work Orders (`BreakdownLog` & `CapaVerificationRecord`)**: Extends breakdowns with structured `fiveWhys` (5 sequential root-cause steps), `correctiveActionPlan`, `effectivenessVerificationDate`, `effectivenessStatus` (`Scheduled` | `Verified Effective` | `Reopened`), and server lock status preventing closure without complete CAPA data on critical/diagnostic equipment.
- **Immutable Audit Ledger (`AuditTrailEntry`)**: Append-only records storing `seq`, `timestamp`, `actorEmail`, `actorRole`, `actionType`, `entityRef`, `summary`, `prevHash`, and `entryHash` (SHA-256), rendered in a dedicated verifiable audit timeline.
- **Continuous Clause-Mapped Readiness (`ComplianceClauseState`)**: Tracks live compliance percentages across mapped NABH 2023, JCI FMS, TJC, and 21 CFR Part 11 clauses, identifying exact asset/task gaps and compiling a printable Compliance Binder.
- **Sandboxed Vendor Portal (`VendorPortalSubmission`)**: Links OEM/NABL vendor submissions (calibration certificate metadata, traceability ID, R2/object reference or attachment metadata, post-service safety pass flag) directly to open PM/calibration work orders pending BME verification.
- **Cloud & Auth Configuration (`CloudArchitectureConfig`)**: Persists active persistence provider (`firebase` default vs. `cloudflare` D1/KV/R2 vs. `local-offline`), Zero Trust auth mode, deployment posture (`Public SaaS` | `Private Cloud` | `On-Premises`), and DPDP 2023 residency tag.

### Interactive Component & State Mapping

- **Dashboard**: Adds a Multi-Site filter bar, Continuous Accreditation Readiness gauge with live clause status, Top High-Risk IoT Fleet Watchlist card, and Pending CAPA Effectiveness alerts while preserving all 6 core KPI tiles, department distribution, approval pipeline, Safety Measures, Agent Decision Log, and Equipment SOP cards.
- **Complaint Logger & Work Order Closure**: Enforces the 5-Whys Root Cause & Effectiveness Schedule drawer when closing Life-Support/Diagnostic work orders, submitting through `/api/work-orders/close` (which validates rules server-side and appends an immutable audit hash) and queuing cleanly if offline.
- **Compliance & Audit Readiness**: Upgrades the Audit Checklist tab with clause-by-clause NABH/JCI/TJC progress bars, live gap deep-links, an immutable **Audit Ledger Viewer** tab, and a **Generate Compliance Binder** printable dossier action.
- **Predictive Insights & IoT Risk Engine**: Adds real-time simulated/ingested IoT sensor stream inspection (vibration RMS, thermal delta, run hours), hourly risk-score breakdown per asset, and server-side Gemini AI fleet diagnostics.
- **Biomedical Service Hub + QR Point-of-Work + Sandboxed Vendor Portal**: Adds a QR Tag Quick-Lookup & Mobile Point-of-Work triage drawer (with voice dictation support where browser speech recognition exists and offline queue badges) plus a Vendor Portal Submission & Verification workflow under AMC/CMC & Calibration.
- **Help & Docs**: Integrates the full *SunMedX — Cloud Architecture & BME Pain Points* blueprint as dedicated interactive manual chapters (Executive Thesis, Three BME Pain Points, LAN vs. Cloud Comparison Matrix, Deployment & Residency Architecture, and Verification Roadmap) alongside the existing Biomedical Services User Manual.
- **Settings & Cloud Architecture**: Adds a dedicated **Cloud, Database & Zero Trust** tab letting Super Admins switch between **Firebase Firestore & Auth (Default)** and **Cloudflare D1 / KV / R2**, configure Cloudflare Access Zero Trust domain/audience verification, test live connectivity/bindings, choose Deployment Mode (Public SaaS / Private Cloud / On-Premises), and toggle India DPDP Act 2023 residency controls—alongside fixing `wrangler.jsonc` D1/KV/R2 bindings and user-provided environment variables.

### Security & Verification Safeguards

- **Server-Only Secrets & Access Gates**: Gemini API keys, Brevo API keys, Cloudflare Access/session signing secrets, and database credentials stay strictly on the server or platform runtime configuration—never placed in client source or UI input fields.
- **Hardened Database & Zero Trust Verification**: Firestore security rules validate every entity shape, field size, server timestamp, and RBAC permission; Cloudflare Worker/Express routes validate Firebase ID tokens, Cloudflare Access JWTs, and HMAC Bearer tokens before executing privileged mutations or CAPA closures.
- **Append-Only Audit & Safe Rendering**: Audit trail records reject client-side overwrites or deletes, and all user-entered fields, report previews, and uploaded logo URLs use strict scheme validation and framework text bindings.
