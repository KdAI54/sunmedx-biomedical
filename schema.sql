-- SunMedX Biomedical CMMS — Cloudflare D1 Relational Schema (SQLite)
-- Apply via: npx wrangler d1 execute sunmedx-cmms-db --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  deployment_mode TEXT NOT NULL DEFAULT 'public_saas',
  residency_region TEXT NOT NULL DEFAULT 'India (DPDP Act 2023)',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_snapshots (
  org_id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_order_closures (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  complaint_code TEXT NOT NULL,
  equipment_id TEXT NOT NULL,
  asset_tag TEXT NOT NULL,
  equipment_criticality TEXT NOT NULL,
  rca_summary TEXT NOT NULL,
  corrective_action TEXT NOT NULL,
  five_whys_json TEXT NOT NULL,
  effectiveness_date TEXT NOT NULL,
  closed_by TEXT NOT NULL,
  entry_hash TEXT NOT NULL,
  closed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS immutable_audit_logs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  timestamp TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action_type TEXT NOT NULL,
  entity_ref TEXT NOT NULL,
  summary TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_org_seq ON immutable_audit_logs (org_id, seq DESC);

CREATE TABLE IF NOT EXISTS iot_telemetry (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  equipment_id TEXT NOT NULL,
  asset_tag TEXT NOT NULL,
  vibration_rms REAL NOT NULL,
  temp_celsius REAL NOT NULL,
  pressure_drift REAL NOT NULL DEFAULT 0,
  operating_hours REAL NOT NULL,
  cal_status TEXT NOT NULL DEFAULT 'Valid',
  risk_score INTEGER NOT NULL,
  breakdown_json TEXT NOT NULL DEFAULT '{}',
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_submissions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  asset_tag TEXT NOT NULL,
  work_order_ref TEXT NOT NULL,
  certificate_no TEXT NOT NULL,
  summary TEXT NOT NULL,
  r2_object_key TEXT,
  attachment_name TEXT,
  post_service_passed INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Submitted',
  submitted_at TEXT NOT NULL
);
