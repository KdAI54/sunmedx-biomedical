export type AccessRole = 'super_admin' | 'hospital_admin' | 'bme_admin' | 'clinical_user';

export type ModuleId =
  | 'dashboard'
  | 'inventory'
  | 'assets'
  | 'complaints'
  | 'pm'
  | 'calibration'
  | 'safety'
  | 'procurement'
  | 'newpurchase'
  | 'supply'
  | 'budgetplan'
  | 'kpi'
  | 'approvals'
  | 'escalation'
  | 'predictive'
  | 'roi'
  | 'reports'
  | 'records'
  | 'equipmentsop'
  | 'compliance'
  | 'training'
  | 'stafftraining'
  | 'help'
  | 'master'
  | 'settings';

export type NavGroup =
  | 'Overview'
  | 'Assets'
  | 'Maintenance'
  | 'Commerce'
  | 'Finance'
  | 'Governance'
  | 'Intelligence'
  | 'Records'
  | 'People'
  | 'Support'
  | 'Setup';

export interface NavModuleDef {
  id: ModuleId;
  label: string;
  group: NavGroup;
}

export type EquipmentStatus = 'Active' | 'Under Repair' | 'Condemned' | 'Idle';
export type CalibrationStatus = 'Valid' | 'Expiring Soon' | 'Overdue';
export type CriticalityClass = 'Life-Support / High Risk' | 'Medium Risk' | 'Low Risk';

export interface EquipmentAsset {
  id: string;
  assetTag: string;
  name: string;
  equipmentType: string;
  model: string;
  manufacturer: string;
  serialNumber: string;
  cdscoRegNo: string;
  iecStandards: string[];
  department: string;
  locationDetail: string;
  site: string;
  criticality: CriticalityClass;
  status: EquipmentStatus;
  purchaseDate: string;
  commissioningDate: string;
  purchaseCost: number;
  warrantyEnd: string;
  amcCmcType: 'AMC' | 'CMC' | 'Warranty' | 'None';
  vendorId: string;
  operatingHours: number;
  lastPmDate: string;
  nextPmDate: string;
  lastCalDate: string;
  nextCalDate: string;
  calStickerNo: string;
  calStatus: CalibrationStatus;
  segregatedTag: string;
  notes: string;
}

export interface DailyChecklistEntry {
  id: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  shiftDate: string;
  shift: 'Morning' | 'Evening' | 'Night';
  checks: {
    powerAndBattery: boolean;
    alarmsAndIndicators: boolean;
    sensorsAndCalibration: boolean;
    accessoriesAndTubing: boolean;
    cleanlinessAndSafety: boolean;
  };
  status: 'Pass' | 'Fail - Flagged';
  staffName: string;
  staffRole: 'Registered Nurse' | 'Respiratory Therapist' | 'OT Technician' | 'Clinical User';
  staffRegNo: string;
  signedAt: string;
  unitInChargeCountersign: string;
  countersignedAt: string;
  weeklyReviewPeriod: string;
  retentionUntil: string;
}

export interface SparePartLine {
  partName: string;
  partNumber: string;
  qty: number;
  cost: number;
}

export interface BreakdownLog {
  id: string;
  complaintCode: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  complaintAt: string;
  natureOfFault: string;
  reportedBy: string;
  downtimeStart: string;
  downtimeEnd: string;
  downtimeHours: number;
  rcaSummary: string;
  correctiveAction: string;
  sparePartsUsed: SparePartLine[];
  returnedToServiceAt: string;
  verificationTestResult: string;
  engineerName: string;
  engineerEmpId: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  criticality: 'Critical' | 'High' | 'Medium' | 'Low';
  escalationLevel: number;
  fiveWhys?: string[];
  effectivenessVerificationDate?: string;
  effectivenessStatus?: 'Scheduled' | 'Verified Effective' | 'Reopened';
  serverClosed?: boolean;
  auditHash?: string;
  attachmentKey?: string;
  attachmentName?: string;
}

export interface PmChecklistItem {
  label: string;
  passed: boolean;
}

export interface PmTask {
  id: string;
  pmCode: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  frequency: 'Quarterly' | 'Bi-Annual' | 'Annual';
  scheduledDate: string;
  completedDate: string;
  status: 'Completed' | 'Due Soon' | 'Overdue' | 'Scheduled';
  checklistItems: PmChecklistItem[];
  electricalSafetyLeakageUa: number;
  engineerName: string;
  engineerEmpId: string;
  retentionUntil: string;
}

export interface CalibrationRecord {
  id: string;
  calCode: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  calibrationDate: string;
  dueDate: string;
  agencyName: string;
  nablCertNo: string;
  stickerNumber: string;
  parameterSummary: string;
  result: 'Pass' | 'Conditional' | 'Fail';
  status: CalibrationStatus;
  retentionUntil: string;
}

export interface SafetyCertificate {
  id: string;
  certCode: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  safetyType:
    | 'Electrical Safety (IS/IEC 60601-1)'
    | 'Radiation & Imaging Safety'
    | 'Medical Gas & Pressure Safety'
    | 'Defibrillator Energy Safety'
    | 'Sterilization & Thermal Safety';
  testDate: string;
  validUntil: string;
  earthResistanceOhm: number;
  enclosureLeakageUa: number;
  patientLeakageUa: number;
  analyzerModel: string;
  testedBy: string;
  result: 'Pass' | 'Fail - Quarantine';
  notes: string;
}

export interface IncidentReport {
  id: string;
  incidentCode: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  incidentDate: string;
  category: 'Adverse Event (Patient Harm)' | 'Near-Miss (Silent Alarm / Fault)' | 'Equipment Malfunction';
  description: string;
  immediateAction: string;
  reportedToRiskCommittee: boolean;
  riskCommitteeRef: string;
  rcaStatus: 'Pending' | 'Completed' | 'Filed';
  rcaFindings: string;
  preventiveAction: string;
  reportedBy: string;
  retentionUntil: string;
}

export interface VendorServiceVisit {
  id: string;
  date: string;
  engineerName: string;
  summary: string;
  genuinePartsDeclared: boolean;
  postServiceTestPassed: boolean;
  reportRef: string;
}

export interface AmcVendorRecord {
  id: string;
  contractCode: string;
  vendorId: string;
  vendorName: string;
  contractType: 'AMC' | 'CMC';
  equipmentIds: string[];
  startDate: string;
  endDate: string;
  annualCost: number;
  agreementOnFile: boolean;
  isoCertNumber: string;
  engineerCredentials: string;
  serviceVisits: VendorServiceVisit[];
}

export interface ProcurementRequest {
  id: string;
  reqCode: string;
  title: string;
  category: 'Spare Parts' | 'Consumables' | 'Accessories' | 'Calibration Service' | 'Biomedical Equipment';
  department: string;
  vendorName: string;
  estimatedCost: number;
  cdscoVerified: boolean;
  bisCompliant: boolean;
  stage: 'Requested' | 'BME Review' | 'PO Issued' | 'Delivered';
  requestedBy: string;
  requestedDate: string;
}

export interface NewPurchaseOrder {
  id: string;
  poCode: string;
  equipmentName: string;
  equipmentType: string;
  manufacturer: string;
  targetDepartment: string;
  qty: number;
  unitCost: number;
  cdscoRegNo: string;
  iecVerified: boolean;
  iqOqPqStatus: 'Pending IQ' | 'OQ In Progress' | 'PQ Passed & Commissioned';
  expectedDelivery: string;
}

export interface SpareInventoryItem {
  id: string;
  partNumber: string;
  name: string;
  compatibleEquipment: string;
  category: 'Sensors' | 'Valves & Modules' | 'Filters & Circuits' | 'Batteries & Cables' | 'Accessories';
  stockQty: number;
  minReorderLevel: number;
  unitCost: number;
  vendorName: string;
  lastRestocked: string;
}

export interface StockTransaction {
  id: string;
  date: string;
  partNumber: string;
  partName: string;
  type: 'Inward' | 'Issued';
  qty: number;
  reference: string;
  byUser: string;
}

export interface BudgetEntry {
  id: string;
  fiscalYear: string;
  head: 'AMC / CMC Contracts' | 'Spares & Consumables' | 'NABL Calibration' | 'New Equipment CapEx';
  department: string;
  allocated: number;
  spent: number;
}

export interface ApprovalItem {
  id: string;
  refCode: string;
  title: string;
  category: 'Condemnation' | 'High-Value Spare' | 'AMC Renewal' | 'New Purchase';
  amount: number;
  stage: 'With BME' | 'With Administrator' | 'With Management' | 'Approved' | 'Rejected';
  requestedBy: string;
  requestedDate: string;
  notes: string;
}

export interface EscalationRule {
  id: string;
  level: number;
  triggerAfterMinutes: number;
  criticality: 'Critical' | 'High' | 'Medium';
  notifyRole: string;
  contactPerson: string;
  phone: string;
  actionProtocol: string;
}

export interface UtilizationRecord {
  id: string;
  equipmentId: string;
  assetTag: string;
  equipmentName: string;
  department: string;
  usageDaysMonth: number;
  activeHoursMonth: number;
  standbyHoursMonth: number;
  downtimeHoursMonth: number;
  revenuePerDayInr: number;
}

export interface TrainingCourseModule {
  moduleNo: number;
  title: string;
  durationMinutes: number;
  keyObjectives: string[];
}

export interface TrainingCourse {
  id: string;
  title: string;
  category: 'Equipment Operational Training' | 'Application Training' | 'NABH Training';
  level: 'Basic' | 'Advanced';
  mode: 'Hands-On Clinical' | 'Classroom + Lab';
  trainer: string;
  modulesCount: number;
  startDate: string;
  endDate: string;
  seats: number;
  enrolled: number;
  site: string;
  syllabus: string;
  modules?: TrainingCourseModule[];
  competencyChecklist?: string[];
  aiGenerated?: boolean;
}

export interface StaffTrainingRecord {
  id: string;
  staffName: string;
  empId: string;
  designation: 'Registered Nurse' | 'Respiratory Therapist' | 'Biomedical Engineer' | 'Doctor / Resident' | 'OT Technician';
  department: string;
  equipmentCategory: string;
  courseTitle: string;
  completedDate: string;
  validUntil: string;
  competencyScore: number;
  certified: boolean;
}

export interface RecordDocument {
  id: string;
  docCode: string;
  title: string;
  logType:
    | 'PPM Logs'
    | 'Calibration Certificates'
    | 'Breakdown Logs'
    | 'Incident Reports'
    | 'Equipment History Card'
    | 'Daily Checklists'
    | 'AMC/CMC Agreements';
  assetTag: string;
  department: string;
  createdDate: string;
  retentionPolicy: string;
  retainUntil: string;
  custodian: string;
}

export interface SiteLocation {
  id: string;
  name: string;
  city: string;
  nabhStatus: string;
}

export interface DepartmentUnit {
  id: string;
  name: string;
  site: string;
  inChargeName: string;
  phone: string;
  email: string;
}

export interface VendorMaster {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  isoCert: string;
  cdscoAuth: string;
  specialty: string;
}

export interface RolePermissionSetting {
  role: AccessRole;
  label: string;
  description: string;
  enabledModules: ModuleId[];
}

export interface BrevoEmailSettings {
  senderName: string;
  senderEmail: string;
  replyToEmail: string;
  defaultRecipientEmail: string;
  triggers: {
    calibrationDue: boolean;
    ppmDue: boolean;
    criticalBreakdown: boolean;
    weeklyChecklistDigest: boolean;
  };
  lastVerifiedAt?: string;
  lastTestSentAt?: string;
}

export interface BrandConfiguration {
  brandMode: 'provider' | 'whitelabel';
  brandName: string;
  brandSubtitle: string;
  voice: string;
  positioning: string;
  audience: string;
  accentColor: string;
  customLogoDataUrl: string;
  superAdminDisplayName: string;
  supportEmail: string;
  footerText: string;
  showPoweredBySunMedX: boolean;
  wizardCompleted: boolean;
}

export interface MarketingContact {
  id: string;
  name: string;
  email: string;
  interest: string;
  organization: string;
  subscribed: boolean;
  createdAt: string;
}

export interface EmailCampaignRecord {
  id: string;
  title: string;
  subject: string;
  previewText: string;
  body: string;
  segment: string;
  recipientCount: number;
  sentAt: string;
  status: 'Sent' | 'Partial' | 'Draft';
}

export interface AuditTrailEntry {
  id: string;
  seq: number;
  timestamp: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  actionType: string;
  entityRef: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface IoTTelemetryRiskBreakdown {
  vibScore: number;
  thermalPressureScore: number;
  wearScore: number;
  faultScore: number;
  calScore: number;
}

export interface IoTTelemetryReading {
  id: string;
  equipmentId: string;
  assetTag: string;
  vibrationRms: number;
  tempCelsius: number;
  pressureDrift?: number;
  calStatus?: CalibrationStatus;
  operatingHours: number;
  riskScore: number;
  breakdown?: IoTTelemetryRiskBreakdown;
  recordedAt: string;
}

export interface VendorPortalSubmission {
  id: string;
  vendorName: string;
  assetTag: string;
  workOrderRef: string;
  certificateNo: string;
  summary: string;
  postServiceTestPassed: boolean;
  status: 'Pending BME Verification' | 'Verified into EHC' | 'Rejected';
  submittedAt: string;
  verifiedBy?: string;
  attachmentKey?: string;
  attachmentName?: string;
}

export interface EquipmentSopItem {
  id: string;
  sopCode: string;
  title: string;
  equipmentType: string;
  category: 'Critical Care' | 'OT & Anesthesia' | 'Monitoring & Diagnostics' | 'Renal & Dialysis' | 'Neonatal Care';
  iecStandard: string;
  revision: string;
  approvedBy: string;
  approvedDate: string;
  startupChecklist: string[];
  alarmThresholds: Array<{ alarm: string; action: string }>;
  disinfectionProtocol: string;
  safetyPrecautions: string[];
}

export interface OfflineSyncAction {
  id: string;
  type: 'CAPA_CLOSE' | 'IOT_TELEMETRY' | 'VENDOR_SUBMIT' | 'WORKSPACE_SYNC';
  label: string;
  endpoint: string;
  method: 'POST' | 'PUT';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface CloudArchitectureConfig {
  provider: 'firebase' | 'cloudflare' | 'local';
  zeroTrustMode: 'dual' | 'firebase' | 'cloudflare_access' | 'staff_session';
  deploymentMode: 'public_saas' | 'private_cloud' | 'on_premises';
  residencyRegion: string;
  dpdpActCompliant: boolean;
  cloudflareWorkerUrl: string;
  cfAccessTeamDomain: string;
  orgId: string;
  lastCloudSyncAt?: string;
}

export interface ComplianceClauseReadiness {
  id: string;
  standard: 'NABH 2023' | 'JCI FMS' | 'TJC' | 'IEC 60601-1' | '21 CFR Part 11';
  clauseCode: string;
  title: string;
  scorePct: number;
  status: 'Ready' | 'Attention Needed' | 'Action Required';
  detail: string;
}

export interface CmmsState {
  hospitalName: string;
  activeRole: AccessRole;
  equipments: EquipmentAsset[];
  dailyChecklists: DailyChecklistEntry[];
  breakdowns: BreakdownLog[];
  pmTasks: PmTask[];
  calibrations: CalibrationRecord[];
  safetyCertificates: SafetyCertificate[];
  incidents: IncidentReport[];
  amcRecords: AmcVendorRecord[];
  procurements: ProcurementRequest[];
  newPurchases: NewPurchaseOrder[];
  spares: SpareInventoryItem[];
  stockTransactions: StockTransaction[];
  budgets: BudgetEntry[];
  approvals: ApprovalItem[];
  escalationRules: EscalationRule[];
  utilization: UtilizationRecord[];
  courses: TrainingCourse[];
  staffTrainings: StaffTrainingRecord[];
  documents: RecordDocument[];
  sites: SiteLocation[];
  departments: DepartmentUnit[];
  vendors: VendorMaster[];
  roleSettings: RolePermissionSetting[];
  manualAuditChecks: Record<string, boolean>;
  brevoConfig: BrevoEmailSettings;
  brandConfig: BrandConfiguration;
  marketingContacts: MarketingContact[];
  emailCampaigns: EmailCampaignRecord[];
  cloudConfig: CloudArchitectureConfig;
  auditLogs: AuditTrailEntry[];
  iotReadings: IoTTelemetryReading[];
  vendorSubmissions: VendorPortalSubmission[];
  equipmentSops: EquipmentSopItem[];
  offlineQueue: OfflineSyncAction[];
}
