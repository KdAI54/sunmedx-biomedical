# SunMedX — Cloud Architecture & BME Pain Points

Dec 3, 2026 · @Mlg

## Why cloud over browser-based

This is not a preference — it is a structural consequence of what SunMedX needs to do.

A browser-based tool (a web UI that talks to a server on the hospital's own local network) was the right architecture in 2005. The hospital IT team owns the server, the backups, the upgrades, and the disaster recovery. Data never leaves the building.

The problem is that every capability that makes SunMedX genuinely useful — predictive maintenance, real-time IoT sensor feeds, mandatory CAPA enforcement, vendor self-service portals, multi-site unified dashboards, and immutable audit trails — requires persistent server-side compute and a centralised database that every authorised user, device, and external party can reach simultaneously. A local LAN server cannot provide this. A browser-only offline app cannot provide this.

Cloud-based SaaS is not just a deployment preference. It is the only architecture that makes the three core BME pain points technically solvable.

## The three real BME pain points SunMedX solves

These are not feature gaps. They are workflow failures that happen every day in biomedical engineering departments and that no existing CMMS tool structurally prevents.

### 1. Reactive maintenance instead of predictive clinical safety

Every BME department knows the drill: a ventilator alarms at 2 AM, a technician scrambles to fix it, and the root cause turns out to be a bearing that had been vibrating abnormally for three weeks. The data existed. Nobody was watching it.

Existing CMMS tools schedule PMs by calendar date. They record what happened after a failure. They do not watch equipment continuously between service visits and flag deteriorating assets before they cause clinical downtime.

SunMedX runs a continuous risk score on every device — updated hourly — using vibration patterns from IoT sensors, run-hour counters, failure history, and manufacturer MTBF data. A device approaching failure surfaces on the BME head's dashboard days before it trips a clinical alarm. The BME role shifts from firefighting to proactive clinical safety management.

### 2. Work order closure with no accountability loop

Every existing CMMS tool allows a corrective work order to be closed with a one-line technician note: "repaired and tested." For a Life Support device, that is not a closed loop — it is a documentation gap waiting to become an audit finding or, worse, a repeat failure.

NABH, JCI, and TJC all require that corrective maintenance on critical devices includes documented root cause analysis and a corrective action plan verified for effectiveness. In practice, this requirement is met with paper forms that are filed and forgotten. No existing tool enforces it in the digital workflow.

SunMedX makes CAPA closure mandatory at the system level. A corrective work order on a Life Support or Diagnostic device cannot be marked closed until the technician has completed a 5-Whys root cause entry and linked a corrective action. That CAPA's effectiveness is then auto-scheduled as a follow-up verification task. The closed loop is documented, timestamped, and audit-ready — not because someone remembered to do it, but because the system will not proceed without it.

### 3. Compliance as a periodic panic instead of a continuous state

The NABH or JCI survey arrives, and the BME department spends two weeks pulling paper logs, chasing vendor certificates, compiling PM completion rates by hand, and discovering that three calibration records are missing. The survey team finds gaps. The hospital gets an observation or a non-conformity.

This happens not because the work was not done, but because the records were not kept in a way that is instantly retrievable, standard-mapped, and tamper-evident. Paper logs and spreadsheets do not constitute an auditable system under NABH 2023 or JCI FMS standards.

SunMedX maintains a continuous accreditation readiness score — a live percentage broken down by standard clause. At any point, the BME head knows exactly which clause has an open gap: an unsigned checklist, an overdue calibration, an incomplete CAPA. The compliance binder for NABH, JCI, or TJC is generated in one click with all evidence timestamped and standard-mapped. Survey preparation becomes a one-hour task, not a two-week crisis.

## Browser-based vs cloud-based: full comparison

Cloud-based SaaS wins on every dimension that matters for a clinical-grade BME platform.

| Dimension | Browser-based (LAN) | Cloud-based SaaS |
| --- | --- | --- |
| Data storage | Local server or machine; backup depends on IT | Managed cloud database; automated backups, 99.9% uptime SLA |
| Multi-site access | Each site is a separate database; cross-site reporting is manual | All facilities share one live database; unified dashboard |
| Software updates | Manual IT rollout; weeks of change-ticket delays | Instant server-side updates; every user on the latest version |
| Audit trail integrity | Local records can be altered or deleted | Server-side, immutable, timestamped; tamper-evident for NABH/JCI/FDA |
| Mobile and field access | Desktop-bound; technicians carry paper to the ward | Opens in any smartphone browser; QR scan, voice WO, photo upload at point of work |
| Offline resilience | Full offline on the hospital LAN | PWA service workers cache the technician's active queue; syncs on reconnect |
| Security | Perimeter-only; stolen laptop = full database exposure | Zero-trust, encrypted at rest and in transit; instant access revocation; SOC 2, ISO 27001 |
| Vendor and lab access | No external access; certificates arrive by email, manually uploaded | Sandboxed vendor portal; external labs upload certificates directly into the work order |
| AI and IoT features | No persistent compute layer; AI cannot run server-side | Continuous sensor pipeline and risk-scoring engine running 24/7 in the cloud |
| Cost model | High upfront licence + hidden IT infrastructure and maintenance cost | Predictable per-user SaaS subscription; zero server infrastructure; scales without capex |

## Architecture recommendation: three deployment modes

SunMedX should be built as a cloud-native SaaS web application — but designed from day one to support three deployment modes, because hospital IT procurement in India and other markets has legitimate data-residency concerns that a single public-cloud model cannot always satisfy.

### Mode 1 — Public SaaS (shared cloud, multi-tenant)

The default offering. SunMedX infrastructure hosted on AWS or Azure, shared across hospital customers with strong data isolation between tenants. Lowest cost, fastest to deploy. Suited to private hospitals, mid-sized chains, and SME healthcare operators. Fully HIPAA, ISO 27001, and SOC 2 aligned. Data centres in India (Mumbai/Pune region) to satisfy domestic data residency requirements under the DPDP Act 2023.

### Mode 2 — Private cloud (single-tenant)

SunMedX deployed on the hospital group's own AWS or Azure account — or a government-approved Indian cloud provider such as NIC Cloud or Meghraj. The hospital group owns the cloud environment; SunMedX manages the application layer. Data never leaves the hospital's cloud boundary. Suited to large private hospital groups (Apollo, Fortis, Max) and institutions with procurement policies requiring data sovereignty. Pricing is higher due to dedicated infrastructure.

### Mode 3 — On-premises (containerised)

SunMedX packaged as a Docker/Kubernetes container set, deployed on the hospital's own physical servers or private data centre. Zero external network dependency. Suited to government hospitals, defence medical facilities, and institutions that cannot use any form of cloud hosting. The hospital's IT team manages the infrastructure; SunMedX provides the application container and update packages. Updates are delivered as container image releases rather than automatic server-side pushes.

### Offline resilience across all three modes

All three deployment modes support the Progressive Web App (PWA) offline layer. When a technician enters an MRI room, a basement, or any RF-shielded or connectivity-dead zone, the app continues to function. Checklists can be completed, work orders updated, and photos attached — all cached locally on the device. The moment the technician returns to a connected zone, every action syncs to the server. No data is lost, no manual re-entry is needed.

## Why these pain points are only solvable with cloud architecture

Each of the three core pain points has a specific technical dependency that a browser-based or LAN-hosted tool cannot satisfy.

### Pain point 1 — Predictive maintenance requires persistent server-side compute

Continuous equipment risk scoring means an AI model that is running 24 hours a day, ingesting sensor data streams, recalculating failure probability scores, and updating a live dashboard. This requires a persistent compute process — a server that never sleeps.

A browser-based tool has no such compute layer. The browser runs code only while a user has the page open. The hospital's LAN server runs a database and a web server, not a continuously executing AI inference engine. There is nowhere for the prediction to run. The moment the last user closes their browser tab, the model stops.

In a cloud architecture, the AI risk engine runs as a background service independently of any user session. It processes sensor feeds, recalculates scores, and pushes alerts at any hour — without anyone being logged in.

### Pain point 2 — Mandatory CAPA enforcement requires server-side business logic

Enforcing that a work order cannot close without a completed 5-Whys and a linked CAPA means that the enforcement rule must live somewhere the user cannot bypass.

In a browser-based tool, business logic lives in JavaScript that runs in the user's browser. A determined administrator can open the browser's developer console, disable the validation script, and close the work order anyway. This is not a hypothetical — it is a known failure mode of client-side-only validation.

In a cloud architecture, the work order closure API endpoint on the server checks for CAPA completion before writing the closure record to the database. The user's browser never receives the closure confirmation unless the server allows it. No browser-side manipulation can bypass a server-side rule.

### Pain point 3 — Immutable audit trails require server-controlled writes

An audit trail is only credible to a NABH or JCI surveyor if the records it contains cannot have been altered after the fact. This means the records must be written to a system the user cannot access directly.

In a browser-based tool backed by a hospital LAN server, any database administrator with server access can modify records — intentionally or accidentally. There is no technical control preventing it. The audit trail is not tamper-evident; it is merely tamper-inconvenient.

In a cloud architecture with proper role separation, the application server writes records to the database using a service account. No user — including system administrators — has direct database write access. Every record is timestamped server-side at the moment of writing. The audit trail is cryptographically linked to server time, not to the user's local clock. This is what NABH, JCI, and FDA 21 CFR Part 11 mean when they require tamper-evident electronic records.

## Bottom line and next steps

SunMedX should be built as a cloud-native Progressive Web App, deployed initially as public SaaS with private cloud and on-premises options available for institutional procurement requirements. This is the only architecture that makes the platform's three defining capabilities — predictive risk scoring, enforced CAPA closure, and continuous compliance readiness — technically reliable and audit-defensible.

The offline gap, the most common objection to cloud-based tools in hospital settings, is closed by PWA service worker caching. The data-residency concern, the most common procurement blocker in Indian hospitals, is addressed by offering a single-tenant private cloud mode with an Indian-region data centre.

### Recommended next steps

- [ ] Confirm target deployment mode for the first pilot hospital (public SaaS vs private cloud)
- [ ] Define data residency requirements under DPDP Act 2023 and map to AWS Mumbai or NIC Cloud
- [ ] Finalise the device criticality classification schema (Life Support / Diagnostic / Therapeutic) that drives all PM, escalation, and CAPA rules
- [ ] Sketch the CAPA enforcement workflow in detail — the specific server-side states a work order must pass through before closure is permitted
- [ ] Define the accreditation readiness score algorithm — which NABH/JCI clauses are tracked, and what constitutes a gap vs a compliant state
- [ ] Decide on tech stack: Node.js or Python backend, PostgreSQL or cloud-native DB, React or Next.js frontend, AWS or Azure hosting
