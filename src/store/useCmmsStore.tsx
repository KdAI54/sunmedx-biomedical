import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { DEFAULT_ROLE_SETTINGS, DEMO_CMMS_STATE, INITIAL_CMMS_STATE, SUNMEDX_MODULES } from '../data/seedData';
import {
  appendImmutableAuditToFirestore,
  auth,
  ensureOrganizationMembership,
  getFirebaseIdToken,
  loadWorkspaceFromFirestore,
  saveEquipmentToFirestore,
  saveVendorSubmissionToFirestore,
  saveWorkOrderWithCapaToFirestore,
  signInWithFirebaseGoogle,
  signOutFirebase,
  syncWorkspaceToFirestore,
  testFirebaseConnection,
} from '../lib/firebaseClient';
import {
  AccessRole,
  AmcVendorRecord,
  ApprovalItem,
  AuditTrailEntry,
  BrandConfiguration,
  BreakdownLog,
  BrevoEmailSettings,
  BudgetEntry,
  CalibrationRecord,
  CalibrationStatus,
  CloudArchitectureConfig,
  CmmsState,
  ComplianceClauseReadiness,
  DailyChecklistEntry,
  DepartmentUnit,
  EmailCampaignRecord,
  EquipmentAsset,
  EquipmentSopItem,
  EscalationRule,
  IncidentReport,
  IoTTelemetryReading,
  MarketingContact,
  ModuleId,
  NewPurchaseOrder,
  OfflineSyncAction,
  PmTask,
  ProcurementRequest,
  RecordDocument,
  SafetyCertificate,
  SiteLocation,
  SpareInventoryItem,
  StaffTrainingRecord,
  TrainingCourse,
  UtilizationRecord,
  VendorMaster,
  VendorPortalSubmission,
  VendorServiceVisit,
} from '../types/cmms';

const STORAGE_KEY = 'sunmedx_nabh_cmms_clean_v2';

export interface AuthenticatedUser {
  name: string;
  email: string;
  role: AccessRole;
  hospitalName: string;
  authProvider?: 'firebase' | 'cloudflare_access' | 'staff_session';
  uid?: string;
}

export interface AuditReadinessItem {
  id: string;
  label: string;
  standardRef: string;
  passed: boolean;
  detail: string;
}

export interface CloudStatusSnapshot {
  runtime: string;
  firebaseConfigured: boolean;
  cloudflareD1Configured: boolean;
  cloudflareKvConfigured: boolean;
  cloudflareR2Configured: boolean;
  cloudflareAccessConfigured: boolean;
  cfAccessHeaderDetected: boolean;
  cfAccessEmail: string | null;
  aiConfigured: boolean;
  brevoConfigured: boolean;
  deploymentMode: string;
  dataResidency: string;
}

interface CapaClosurePayload {
  downtimeEnd: string;
  downtimeHours: number;
  rcaSummary: string;
  correctiveAction: string;
  returnedToServiceAt: string;
  verificationTestResult: string;
  engineerName: string;
  engineerEmpId: string;
  fiveWhys: string[];
  effectivenessVerificationDate: string;
}

interface CmmsContextValue {
  state: CmmsState;
  currentUser: AuthenticatedUser | null;
  authToken: string | null;
  firebaseConnected: boolean;
  firebaseUserEmail: string | null;
  cloudStatus: CloudStatusSnapshot | null;
  activeSite: string;
  setActiveSite: (site: string) => void;
  refreshCloudStatus: () => Promise<void>;
  signIn: (payload: AuthenticatedUser) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogleZeroTrust: (role?: AccessRole, hospitalName?: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithCloudflareAccess: (role?: AccessRole, hospitalName?: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  activeModule: ModuleId;
  setActiveModule: (id: ModuleId) => void;
  selectedEhcEquipmentId: string | null;
  openEhcModal: (equipmentId: string) => void;
  closeEhcModal: () => void;
  focusedEquipmentId: string | null;
  setFocusedEquipmentId: (id: string | null) => void;
  allowedModules: Set<ModuleId>;
  setActiveRole: (role: AccessRole) => void;
  toggleRoleModule: (role: AccessRole, moduleId: ModuleId) => void;
  setHospitalName: (name: string) => void;
  // Equipment & EHC
  addEquipment: (eq: Omit<EquipmentAsset, 'id'>) => void;
  updateEquipmentStatus: (id: string, status: EquipmentAsset['status'], segregatedTag?: string) => void;
  // Daily Checklists
  addDailyChecklist: (entry: Omit<DailyChecklistEntry, 'id'>) => void;
  countersignWeeklyChecklist: (id: string, inChargeName: string) => void;
  // Breakdowns & CAPA
  addBreakdown: (b: Omit<BreakdownLog, 'id'>) => void;
  resolveBreakdown: (
    id: string,
    payload: {
      downtimeEnd: string;
      downtimeHours: number;
      rcaSummary: string;
      correctiveAction: string;
      returnedToServiceAt: string;
      verificationTestResult: string;
      engineerName: string;
      engineerEmpId: string;
    }
  ) => void;
  closeWorkOrderWithCapa: (id: string, payload: CapaClosurePayload) => Promise<{ ok: boolean; error?: string; auditHash?: string }>;
  markCapaEffectivenessVerified: (id: string) => void;
  getEquipmentMtbf: (equipmentId: string) => { mtbfHours: number; failureCount: number; needsFormalRca: boolean };
  // PM & Calibration & Safety
  addPmTask: (task: Omit<PmTask, 'id'>) => void;
  completePmTask: (id: string, engineerName: string, engineerEmpId: string, leakageUa: number) => void;
  addCalibration: (cal: Omit<CalibrationRecord, 'id'>) => void;
  addSafetyCertificate: (cert: Omit<SafetyCertificate, 'id'>) => void;
  // Incidents
  addIncident: (inc: Omit<IncidentReport, 'id'>) => void;
  updateIncidentRca: (id: string, rcaStatus: IncidentReport['rcaStatus'], rcaFindings: string, preventiveAction: string) => void;
  // AMC/CMC & Sandboxed Vendor Portal
  addAmcRecord: (rec: Omit<AmcVendorRecord, 'id'>) => void;
  addVendorServiceVisit: (amcId: string, visit: Omit<VendorServiceVisit, 'id'>) => void;
  submitVendorPortalReport: (payload: {
    vendorName: string;
    assetTag: string;
    workOrderRef: string;
    certificateNo: string;
    summary: string;
    postServiceTestPassed: boolean;
    attachmentKey?: string;
    attachmentName?: string;
    vendorToken?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  verifyVendorSubmission: (id: string, approved: boolean) => void;
  createVendorPortalToken: (payload: {
    vendorName: string;
    allowedAssetTag: string;
    workOrderRef?: string;
    validHours?: number;
  }) => Promise<{ ok: boolean; token?: string; url?: string; expiresAt?: string; error?: string }>;
  uploadCloudAttachment: (
    file: File,
    vendorToken?: string
  ) => Promise<{ ok: boolean; objectKey?: string; fileName?: string; error?: string }>;
  // IoT Risk Engine
  submitIoTTelemetry: (payload: {
    equipmentId: string;
    assetTag: string;
    vibrationRms: number;
    tempCelsius: number;
    pressureDrift?: number;
    calStatus?: CalibrationStatus;
    operatingHours: number;
    failureCount: number;
  }) => Promise<{ ok: boolean; reading?: IoTTelemetryReading; error?: string }>;
  getLatestAssetRiskScore: (equipmentId: string) => number | null;
  // Commerce & Governance
  addProcurement: (req: Omit<ProcurementRequest, 'id'>) => void;
  advanceProcurement: (id: string) => void;
  addNewPurchase: (po: Omit<NewPurchaseOrder, 'id'>) => void;
  advanceNewPurchaseIqOqPq: (id: string) => void;
  adjustSpareStock: (id: string, delta: number, reference: string, byUser: string) => void;
  addSpareItem: (item: Omit<SpareInventoryItem, 'id'>) => void;
  addApproval: (item: Omit<ApprovalItem, 'id'>) => void;
  advanceApproval: (id: string, decision: 'advance' | 'reject') => void;
  addEscalationRule: (rule: Omit<EscalationRule, 'id'>) => void;
  addBudgetEntry: (entry: Omit<BudgetEntry, 'id'>) => void;
  addUtilizationRecord: (rec: Omit<UtilizationRecord, 'id'>) => void;
  // People & Records & Master
  addCourse: (course: Omit<TrainingCourse, 'id'>) => void;
  addStaffTraining: (rec: Omit<StaffTrainingRecord, 'id'>) => void;
  addDocument: (doc: Omit<RecordDocument, 'id'>) => void;
  addEquipmentSop: (sop: Omit<EquipmentSopItem, 'id'>) => void;
  addSite: (site: Omit<SiteLocation, 'id'>) => void;
  addDepartment: (dept: Omit<DepartmentUnit, 'id'>) => void;
  addVendor: (vendor: Omit<VendorMaster, 'id'>) => void;
  toggleManualAuditCheck: (key: string) => void;
  updateBrevoConfig: (patch: Partial<BrevoEmailSettings>) => void;
  updateBrandConfig: (patch: Partial<BrandConfiguration>) => void;
  updateCloudConfig: (patch: Partial<CloudArchitectureConfig>) => void;
  syncWorkspaceToCloud: () => Promise<{ ok: boolean; message: string }>;
  pullWorkspaceFromCloud: () => Promise<{ ok: boolean; message: string }>;
  flushOfflineQueue: () => Promise<{ synced: number; remaining: number }>;
  appendAuditEvent: (actionType: string, entityRef: string, summary: string) => Promise<void>;
  verifyAuditLedgerChain: () => {
    valid: boolean;
    checkedCount: number;
    brokenIds: string[];
    message: string;
  };
  addMarketingContact: (contact: Omit<MarketingContact, 'id' | 'createdAt'>) => void;
  removeMarketingContact: (id: string) => void;
  toggleContactSubscribed: (id: string) => void;
  addEmailCampaign: (campaign: Omit<EmailCampaignRecord, 'id'>) => void;
  // Computed metrics
  ppmCompletionRate: number;
  overdueCalibrationsCount: number;
  fleetMtbfHours: number;
  auditReadiness: AuditReadinessItem[];
  complianceClauses: ComplianceClauseReadiness[];
  overallReadinessPct: number;
  // Backup / Demo / Reset
  exportJsonBackup: () => void;
  importJsonBackup: (raw: string) => { ok: boolean; message: string };
  loadDemoData: () => void;
  clearAllData: () => void;
}

const CmmsContext = createContext<CmmsContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function computeSha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

const CLEAR_FLAG_KEY = 'sunmedx_explicit_cleared';

export function CmmsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CmmsState>(() => {
    const wasExplicitlyCleared =
      typeof localStorage !== 'undefined' && localStorage.getItem(CLEAR_FLAG_KEY) === '1';

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CmmsState;
        if (parsed && Array.isArray(parsed.equipments) && Array.isArray(parsed.roleSettings)) {
          const validModuleSet = new Set<ModuleId>(SUNMEDX_MODULES.map((m) => m.id));
          const newModuleIds: ModuleId[] = ['safety', 'equipmentsop'];
          const mergedRoles = parsed.roleSettings.map((rs) => {
            const defaultRole = DEFAULT_ROLE_SETTINGS.find((d) => d.role === rs.role);
            if (!defaultRole) return rs;
            const cleanedExisting = rs.enabledModules.filter((id) => validModuleSet.has(id));
            const extra = newModuleIds.filter(
              (id) => defaultRole.enabledModules.includes(id) && !cleanedExisting.includes(id)
            );
            const mergedModules = extra.length > 0 ? [...cleanedExisting, ...extra] : [...cleanedExisting];
            if (rs.role === 'super_admin' && !mergedModules.includes('settings')) {
              mergedModules.push('settings');
            }
            return {
              ...rs,
              label: defaultRole.label,
              description: defaultRole.description,
              enabledModules: mergedModules,
            };
          });

          const isWorkspaceEmpty =
            parsed.equipments.length === 0 &&
            (parsed.sites?.length ?? 0) === 0 &&
            (parsed.breakdowns?.length ?? 0) === 0;

          const baseState = !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE : INITIAL_CMMS_STATE;

          return {
            ...baseState,
            ...parsed,
            hospitalName:
              !wasExplicitlyCleared && isWorkspaceEmpty && parsed.hospitalName === INITIAL_CMMS_STATE.hospitalName
                ? DEMO_CMMS_STATE.hospitalName
                : parsed.hospitalName,
            equipments: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.equipments : parsed.equipments,
            sites: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.sites : parsed.sites || [],
            departments:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.departments : parsed.departments || [],
            vendors: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.vendors : parsed.vendors || [],
            dailyChecklists:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.dailyChecklists
                : parsed.dailyChecklists || [],
            breakdowns: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.breakdowns : parsed.breakdowns,
            pmTasks: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.pmTasks : parsed.pmTasks || [],
            calibrations:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.calibrations : parsed.calibrations || [],
            safetyCertificates:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.safetyCertificates
                : Array.isArray(parsed.safetyCertificates)
                  ? parsed.safetyCertificates
                  : [],
            incidents: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.incidents : parsed.incidents || [],
            amcRecords:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.amcRecords : parsed.amcRecords || [],
            procurements:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.procurements : parsed.procurements || [],
            newPurchases:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.newPurchases : parsed.newPurchases || [],
            spares: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.spares : parsed.spares || [],
            stockTransactions:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.stockTransactions
                : parsed.stockTransactions || [],
            budgets: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.budgets : parsed.budgets || [],
            approvals: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.approvals : parsed.approvals || [],
            escalationRules:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.escalationRules
                : parsed.escalationRules || [],
            utilization:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.utilization : parsed.utilization || [],
            courses: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.courses : parsed.courses || [],
            staffTrainings:
              !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.staffTrainings : parsed.staffTrainings || [],
            documents: !wasExplicitlyCleared && isWorkspaceEmpty ? DEMO_CMMS_STATE.documents : parsed.documents || [],
            manualAuditChecks:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.manualAuditChecks
                : parsed.manualAuditChecks || INITIAL_CMMS_STATE.manualAuditChecks,
            brevoConfig: {
              ...INITIAL_CMMS_STATE.brevoConfig,
              ...(parsed.brevoConfig || {}),
              triggers: {
                ...INITIAL_CMMS_STATE.brevoConfig.triggers,
                ...(parsed.brevoConfig?.triggers || {}),
              },
            },
            brandConfig: {
              ...INITIAL_CMMS_STATE.brandConfig,
              ...(parsed.brandConfig || {}),
              brandMode: parsed.brandConfig?.brandMode === 'whitelabel' ? 'whitelabel' : 'provider',
              showPoweredBySunMedX:
                typeof parsed.brandConfig?.showPoweredBySunMedX === 'boolean'
                  ? parsed.brandConfig.showPoweredBySunMedX
                  : true,
            },
            cloudConfig: {
              ...INITIAL_CMMS_STATE.cloudConfig,
              ...(parsed.cloudConfig || {}),
            },
            auditLogs:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.auditLogs
                : Array.isArray(parsed.auditLogs)
                  ? parsed.auditLogs
                  : [],
            iotReadings:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.iotReadings
                : Array.isArray(parsed.iotReadings)
                  ? parsed.iotReadings
                  : [],
            vendorSubmissions:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.vendorSubmissions
                : Array.isArray(parsed.vendorSubmissions)
                  ? parsed.vendorSubmissions
                  : [],
            equipmentSops:
              Array.isArray(parsed.equipmentSops) && parsed.equipmentSops.length > 0
                ? parsed.equipmentSops
                : !wasExplicitlyCleared
                  ? DEMO_CMMS_STATE.equipmentSops
                  : [],
            offlineQueue: Array.isArray(parsed.offlineQueue) ? parsed.offlineQueue : [],
            marketingContacts:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.marketingContacts
                : Array.isArray(parsed.marketingContacts)
                  ? parsed.marketingContacts
                  : [],
            emailCampaigns:
              !wasExplicitlyCleared && isWorkspaceEmpty
                ? DEMO_CMMS_STATE.emailCampaigns
                : Array.isArray(parsed.emailCampaigns)
                  ? parsed.emailCampaigns
                  : [],
            roleSettings: mergedRoles,
          };
        }
      }
    } catch {
      // Fallback to demo or clean state
    }
    return wasExplicitlyCleared ? INITIAL_CMMS_STATE : DEMO_CMMS_STATE;
  });

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [selectedEhcEquipmentId, setSelectedEhcEquipmentId] = useState<string | null>(null);
  const [focusedEquipmentId, setFocusedEquipmentId] = useState<string | null>(null);
  const [activeSite, setActiveSite] = useState<string>('ALL');
  const [firebaseConnected, setFirebaseConnected] = useState<boolean>(true);
  const [firebaseUserEmail, setFirebaseUserEmail] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudStatusSnapshot | null>(null);

  const refreshCloudStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/cloud/status');
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = (await res.json()) as CloudStatusSnapshot;
        setCloudStatus(data);
      }
    } catch {
      // Offline or static mode
    }
  }, []);

  useEffect(() => {
    testFirebaseConnection().then(setFirebaseConnected);
    refreshCloudStatus();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUserEmail(fbUser?.email || null);
    });
    return () => unsub();
  }, [refreshCloudStatus]);

  const appendAuditEvent = useCallback(
    async (actionType: string, entityRef: string, summary: string) => {
      const prevHash = state.auditLogs[0]?.entryHash || '0'.repeat(64);
      const nextSeq = (state.auditLogs[0]?.seq || 0) + 1;
      const timestamp = new Date().toISOString();
      const actorName = currentUser?.name || 'System User';
      const actorEmail = currentUser?.email || 'system@sunmedx.local';
      const actorRole = currentUser?.role || state.activeRole;

      let entry: AuditTrailEntry | null = null;
      if (authToken && typeof navigator !== 'undefined' && navigator.onLine) {
        try {
          const res = await fetch('/api/audit/append', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              orgId: state.cloudConfig.orgId,
              seq: nextSeq,
              prevHash,
              actionType,
              entityRef,
              summary,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { entry?: AuditTrailEntry };
            if (data.entry) entry = data.entry;
          }
        } catch {
          // Fall back to deterministic client SHA-256 chain
        }
      }

      if (!entry) {
        const canonical = JSON.stringify({
          seq: nextSeq,
          timestamp,
          actorEmail,
          actorRole,
          actionType,
          entityRef,
          summary,
        });
        const entryHash = await computeSha256Hex(`${prevHash}:${canonical}`);
        entry = {
          id: makeId('AUD').toUpperCase(),
          seq: nextSeq,
          timestamp,
          actorName,
          actorEmail,
          actorRole,
          actionType,
          entityRef,
          summary,
          prevHash,
          entryHash,
        };
      }

      setState((prev) => ({
        ...prev,
        auditLogs: [entry!, ...prev.auditLogs].slice(0, 400),
      }));

      if (state.cloudConfig.provider === 'firebase' && auth.currentUser) {
        appendImmutableAuditToFirestore(state.cloudConfig.orgId, entry).catch(() => {});
      }
    },
    [authToken, currentUser, state.activeRole, state.auditLogs, state.cloudConfig.orgId, state.cloudConfig.provider]
  );

  const enqueueOfflineAction = useCallback((action: Omit<OfflineSyncAction, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      offlineQueue: [
        ...prev.offlineQueue,
        { ...action, id: makeId('sync'), createdAt: new Date().toISOString() },
      ],
    }));
  }, []);

  const flushOfflineQueue = useCallback(async (): Promise<{ synced: number; remaining: number }> => {
    if (state.offlineQueue.length === 0) return { synced: 0, remaining: 0 };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { synced: 0, remaining: state.offlineQueue.length };
    }
    let synced = 0;
    const remaining: OfflineSyncAction[] = [];

    for (const item of state.offlineQueue) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetch(item.endpoint, {
          method: item.method,
          headers,
          body: JSON.stringify(item.payload),
        });
        if (res.ok) {
          synced += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    setState((prev) => ({
      ...prev,
      offlineQueue: remaining,
    }));
    return { synced, remaining: remaining.length };
  }, [authToken, state.offlineQueue]);

  useEffect(() => {
    const onOnline = () => {
      flushOfflineQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOfflineQueue]);

  const exchangeSessionToken = async (
    payload: AuthenticatedUser,
    firebaseIdToken?: string | null
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanHospital = payload.hospitalName.trim() || 'SunMedX Biomedical Services';

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          role: payload.role,
          hospitalName: cleanHospital,
          authProvider: payload.authProvider || 'staff_session',
          firebaseIdToken: firebaseIdToken || undefined,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { token?: string; user?: AuthenticatedUser };
        if (data?.token && data?.user) {
          setAuthToken(data.token);
          setCurrentUser({ ...data.user, uid: payload.uid, authProvider: payload.authProvider || data.user.authProvider });
          setState((prev) => ({
            ...prev,
            activeRole: payload.role,
            hospitalName: cleanHospital,
          }));
          setActiveModule('dashboard');
          return { ok: true };
        }
      }
      if ((res.status === 400 || res.status === 401 || res.status === 403) && contentType.includes('application/json')) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        if (errBody.error) return { ok: false, error: errBody.error };
      }
    } catch {
      // Offline / static fallback
    }

    setAuthToken(null);
    setCurrentUser({
      name: cleanName,
      email: cleanEmail,
      role: payload.role,
      hospitalName: cleanHospital,
      authProvider: payload.authProvider || 'staff_session',
      uid: payload.uid,
    });
    setState((prev) => ({
      ...prev,
      activeRole: payload.role,
      hospitalName: cleanHospital,
    }));
    setActiveModule('dashboard');
    return { ok: true };
  };

  const signIn = async (payload: AuthenticatedUser): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid staff name and work email address.' };
    }
    return exchangeSessionToken({ ...payload, authProvider: 'staff_session' });
  };

  const signInWithGoogleZeroTrust = async (
    role: AccessRole = 'super_admin',
    hospitalName?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const fbUser = await signInWithFirebaseGoogle();
      const targetHospital = hospitalName?.trim() || state.hospitalName || 'SunMedX Biomedical Services';
      const firebaseIdToken = await getFirebaseIdToken();
      await ensureOrganizationMembership(
        fbUser,
        state.cloudConfig.orgId,
        targetHospital,
        role,
        state.cloudConfig.residencyRegion,
        state.cloudConfig.deploymentMode
      );
      const result = await exchangeSessionToken(
        {
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Biomedical Staff',
          email: fbUser.email || 'staff@sunmedx.org',
          role,
          hospitalName: targetHospital,
          authProvider: 'firebase',
          uid: fbUser.uid,
        },
        firebaseIdToken
      );
      return result;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Zero Trust sign-in was cancelled or blocked.';
      return { ok: false, error: msg };
    }
  };

  const signInWithCloudflareAccess = async (
    role: AccessRole = 'super_admin',
    hospitalName?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const cfEmail = cloudStatus?.cfAccessEmail;
    if (!cfEmail) {
      return { ok: false, error: 'No Cloudflare Access edge identity header was detected on this request.' };
    }
    return exchangeSessionToken({
      name: cfEmail.split('@')[0] || 'Zero Trust Engineer',
      email: cfEmail,
      role,
      hospitalName: hospitalName?.trim() || state.hospitalName || 'SunMedX Biomedical Services',
      authProvider: 'cloudflare_access',
    });
  };

  const signOut = async () => {
    setAuthToken(null);
    setCurrentUser(null);
    try {
      if (auth.currentUser) {
        await signOutFirebase();
      }
    } catch {
      // Ignore Firebase sign-out errors
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
    const brandName = state.brandConfig?.brandName?.trim() || 'SunMedX';
    const subtitle = state.brandConfig?.brandSubtitle?.trim() || 'Biomedical Services';
    document.title = `${brandName} — ${subtitle}`;
  }, [state]);

  const allowedModules = useMemo(() => {
    const roleConfig = state.roleSettings.find((r) => r.role === state.activeRole);
    return new Set<ModuleId>(roleConfig ? roleConfig.enabledModules : ['dashboard']);
  }, [state.activeRole, state.roleSettings]);

  useEffect(() => {
    if (!allowedModules.has(activeModule)) {
      setActiveModule('dashboard');
    }
  }, [allowedModules, activeModule]);

  const getEquipmentMtbf = (equipmentId: string) => {
    const eq = state.equipments.find((v) => v.id === equipmentId);
    const failures = state.breakdowns.filter((b) => b.equipmentId === equipmentId);
    const totalDowntime = failures.reduce((sum, b) => sum + (b.downtimeHours || 0), 0);
    const opHours = eq ? eq.operatingHours : 0;
    const count = failures.length;
    const mtbfHours = count > 0 ? Math.max(0, Math.round((opHours - totalDowntime) / count)) : opHours;
    return {
      mtbfHours,
      failureCount: count,
      needsFormalRca: count > 2,
    };
  };

  const ppmCompletionRate = useMemo(() => {
    const relevant = state.pmTasks.filter((t) => {
      const eq = state.equipments.find((v) => v.id === t.equipmentId);
      return eq?.status !== 'Condemned';
    });
    if (relevant.length === 0) return 0;
    const completed = relevant.filter((t) => t.status === 'Completed').length;
    return Math.round((completed / relevant.length) * 100);
  }, [state.pmTasks, state.equipments]);

  const overdueCalibrationsCount = useMemo(() => {
    return state.equipments.filter((v) => v.status !== 'Condemned' && v.calStatus === 'Overdue').length;
  }, [state.equipments]);

  const fleetMtbfHours = useMemo(() => {
    const activeEq = state.equipments.filter((v) => v.status !== 'Condemned');
    if (activeEq.length === 0) return 0;
    const totalOp = activeEq.reduce((s, v) => s + v.operatingHours, 0);
    const totalFailures = Math.max(1, state.breakdowns.length);
    return Math.round(totalOp / totalFailures);
  }, [state.equipments, state.breakdowns]);

  const auditReadiness: AuditReadinessItem[] = useMemo(() => {
    const activeEq = state.equipments.filter((v) => v.status !== 'Condemned');
    const hasEquipment = activeEq.length > 0;
    const allStickersValid = hasEquipment && activeEq.every((v) => v.calStatus !== 'Overdue' && Boolean(v.calStickerNo));
    const hasChecklists = state.dailyChecklists.length > 0;
    const repeatBreakdownWithoutRca = activeEq.some((v) => {
      const fails = state.breakdowns.filter((b) => b.equipmentId === v.id);
      if (fails.length <= 2) return false;
      return !fails.some((f) => f.rcaSummary.trim().length > 10);
    });
    const staffLinked = state.staffTrainings.some((s) => s.certified);
    const segregatedUnitsOk = state.equipments
      .filter((v) => v.status === 'Condemned' || v.status === 'Under Repair')
      .every((v) => v.segregatedTag.trim().length > 0);

    return [
      {
        id: 'cal_stickers',
        label: 'All active biomedical equipment carry current calibration stickers (not expired)',
        standardRef: 'NABH FMS.5 · Section C',
        passed: allStickersValid && Boolean(state.manualAuditChecks.sticker_physical_verified),
        detail: hasEquipment
          ? allStickersValid
            ? `${activeEq.length}/${activeEq.length} active units carry valid calibration stickers`
            : 'Missing or expired calibration sticker detected'
          : 'No equipment registered yet',
      },
      {
        id: 'ppm_rate',
        label: 'PPM completion rate >= 95% for the audit period',
        standardRef: 'NABH FMS.5 · Section B',
        passed: state.pmTasks.length > 0 && ppmCompletionRate >= 95,
        detail:
          state.pmTasks.length > 0
            ? `Current PPM completion: ${ppmCompletionRate}% (Target >= 95%)`
            : 'No PPM tasks scheduled yet',
      },
      {
        id: 'zero_overdue_cal',
        label: 'No overdue calibrations in the past 12 months',
        standardRef: 'TJC EC.02.04.01',
        passed: state.calibrations.length > 0 && overdueCalibrationsCount === 0,
        detail:
          state.calibrations.length > 0
            ? `${overdueCalibrationsCount} overdue calibration(s)`
            : 'No calibration certificates logged yet',
      },
      {
        id: 'daily_checklists_3m',
        label: 'Daily pre-use checklists available & archived (3-yr retention)',
        standardRef: 'NABH COP · Section D',
        passed: hasChecklists && Boolean(state.manualAuditChecks.daily_checklist_3m_archived),
        detail: hasChecklists
          ? `${state.dailyChecklists.length} signed checklist log(s) archived`
          : 'No daily pre-use checklists logged yet',
      },
      {
        id: 'rca_gt_2',
        label: 'All repeat or critical breakdown closures include 5-Whys CAPA & Effectiveness Verification',
        standardRef: 'JCI FMS.8 · Section E',
        passed:
          state.breakdowns.length > 0 &&
          !repeatBreakdownWithoutRca &&
          state.breakdowns
            .filter((b) => b.status === 'Resolved')
            .every((b) => (b.fiveWhys?.length || 0) >= 3 || b.rcaSummary.trim().length > 10),
        detail:
          state.breakdowns.length > 0
            ? !repeatBreakdownWithoutRca
              ? 'All breakdown closures verified with structured RCA/CAPA'
              : 'Repeat failure (>2) missing formal RCA'
            : 'No breakdown logs recorded yet',
      },
      {
        id: 'staff_training_linked',
        label: 'Staff training records linked to specific equipment operation',
        standardRef: 'NABH HR / Competency',
        passed: staffLinked,
        detail: staffLinked
          ? `${state.staffTrainings.length} staff competency record(s) linked`
          : 'No staff competency records logged yet',
      },
      {
        id: 'condemned_segregated',
        label: 'Condemned / under-repair equipment clearly tagged and segregated',
        standardRef: 'NABH FMS.5 · Segregation',
        passed: hasEquipment && segregatedUnitsOk,
        detail: hasEquipment
          ? segregatedUnitsOk
            ? 'All out-of-service units carry physical quarantine tags'
            : 'Untagged out-of-service unit detected'
          : 'No equipment registered yet',
      },
    ];
  }, [state, ppmCompletionRate, overdueCalibrationsCount]);

  const complianceClauses: ComplianceClauseReadiness[] = useMemo(() => {
    const activeEq = state.equipments.filter((e) => e.status !== 'Condemned');
    const calValidCount = activeEq.filter((e) => e.calStatus === 'Valid').length;
    const calScore = activeEq.length > 0 ? Math.round((calValidCount / activeEq.length) * 100) : 0;

    const resolvedBreakdowns = state.breakdowns.filter((b) => b.status === 'Resolved');
    const capaComplete = resolvedBreakdowns.filter((b) => (b.fiveWhys?.length || 0) >= 3).length;
    const capaScore =
      resolvedBreakdowns.length > 0
        ? Math.round((capaComplete / resolvedBreakdowns.length) * 100)
        : state.breakdowns.length === 0 && activeEq.length > 0
          ? 100
          : 0;

    const safetyPass = state.safetyCertificates.filter((s) => s.result === 'Pass').length;
    const safetyScore =
      state.safetyCertificates.length > 0 ? Math.round((safetyPass / state.safetyCertificates.length) * 100) : 0;

    const auditScore = state.auditLogs.length > 0 ? 100 : 0;
    const ppmScore = state.pmTasks.length > 0 ? ppmCompletionRate : 0;

    const toStatus = (score: number): ComplianceClauseReadiness['status'] =>
      score >= 90 ? 'Ready' : score >= 60 ? 'Attention Needed' : 'Action Required';

    return [
      {
        id: 'nabh-fms5',
        standard: 'NABH 2023',
        clauseCode: 'FMS.5',
        title: 'PPM Schedule & Biomedical Lifecycle Coverage',
        scorePct: ppmScore,
        status: toStatus(ppmScore),
        detail: state.pmTasks.length > 0 ? `${ppmScore}% planned preventive maintenance completed` : 'Schedule first PPM cycle',
      },
      {
        id: 'tjc-cal',
        standard: 'TJC',
        clauseCode: 'EC.02.04.01',
        title: 'NABL Traceable Calibration & Valid Stickers',
        scorePct: calScore,
        status: toStatus(calScore),
        detail: activeEq.length > 0 ? `${calValidCount}/${activeEq.length} active assets within calibration window` : 'Register fleet assets',
      },
      {
        id: 'jci-fms8',
        standard: 'JCI FMS',
        clauseCode: 'FMS.8 / CAPA',
        title: '5-Whys Root Cause & Effectiveness Verification',
        scorePct: capaScore,
        status: toStatus(capaScore),
        detail:
          resolvedBreakdowns.length > 0
            ? `${capaComplete}/${resolvedBreakdowns.length} closures carry enforced 5-Whys CAPA`
            : 'No resolved work orders yet',
      },
      {
        id: 'iec-60601',
        standard: 'IEC 60601-1',
        clauseCode: 'Safety Test',
        title: 'Electrical Leakage & Earth Continuity Verification',
        scorePct: safetyScore,
        status: toStatus(safetyScore),
        detail:
          state.safetyCertificates.length > 0
            ? `${safetyPass}/${state.safetyCertificates.length} certificates passed analyzer threshold`
            : 'Log electrical safety analyzer checks',
      },
      {
        id: 'part11-audit',
        standard: '21 CFR Part 11',
        clauseCode: 'Hash Ledger',
        title: 'Immutable SHA-256 Electronic Audit Trail',
        scorePct: auditScore,
        status: toStatus(auditScore),
        detail:
          state.auditLogs.length > 0
            ? `${state.auditLogs.length} hash-chained immutable entries logged`
            : 'Perform an auditable CMMS action to initialize ledger',
      },
    ];
  }, [state.equipments, state.breakdowns, state.safetyCertificates, state.auditLogs.length, state.pmTasks.length, ppmCompletionRate]);

  const overallReadinessPct = useMemo(() => {
    if (complianceClauses.length === 0) return 0;
    const sum = complianceClauses.reduce((acc, c) => acc + c.scorePct, 0);
    return Math.round(sum / complianceClauses.length);
  }, [complianceClauses]);

  const closeWorkOrderWithCapa = async (
    id: string,
    payload: CapaClosurePayload
  ): Promise<{ ok: boolean; error?: string; auditHash?: string }> => {
    const target = state.breakdowns.find((b) => b.id === id);
    if (!target) return { ok: false, error: 'Work order not found.' };
    const asset = state.equipments.find((e) => e.id === target.equipmentId);
    const assetCriticality = asset?.criticality || 'Medium Risk';
    const cleanWhys = payload.fiveWhys.map((w) => w.trim()).filter((w) => w.length >= 3);

    const requiresStrictCapa =
      assetCriticality.includes('Life-Support') ||
      assetCriticality.includes('High Risk') ||
      assetCriticality.includes('Medium Risk');

    if (requiresStrictCapa && cleanWhys.length < 5) {
      return {
        ok: false,
        error: 'CAPA Gate: Complete all 5 steps of the 5-Whys Root Cause Analysis before closing this critical/medium asset.',
      };
    }
    if (requiresStrictCapa && !payload.effectivenessVerificationDate.trim()) {
      return {
        ok: false,
        error: 'CAPA Gate: Schedule a 30-day Effectiveness Verification date before closing.',
      };
    }

    const prevHash = state.auditLogs[0]?.entryHash || '0'.repeat(64);
    const nextSeq = (state.auditLogs[0]?.seq || 0) + 1;
    let auditHash = '';
    let serverClosed = false;

    const reqBody = {
      orgId: state.cloudConfig.orgId,
      breakdownId: target.id,
      equipmentId: target.equipmentId,
      complaintCode: target.complaintCode,
      assetTag: target.assetTag,
      assetCriticality,
      rcaSummary: payload.rcaSummary,
      correctiveAction: payload.correctiveAction,
      verificationTestResult: payload.verificationTestResult,
      returnedToServiceAt: payload.returnedToServiceAt,
      fiveWhys: cleanWhys,
      effectivenessVerificationDate: payload.effectivenessVerificationDate,
      prevHash,
      nextSeq,
    };

    if (authToken && typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const res = await fetch('/api/work-orders/close', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(reqBody),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          auditHash?: string;
          serverClosed?: boolean;
        };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Server CAPA Gate rejected this work order closure.' };
        }
        auditHash = data.auditHash || '';
        serverClosed = Boolean(data.serverClosed);
      } catch {
        enqueueOfflineAction({
          type: 'CAPA_CLOSE',
          label: `CAPA Closure ${target.complaintCode}`,
          endpoint: '/api/work-orders/close',
          method: 'POST',
          payload: reqBody,
        });
      }
    } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction({
        type: 'CAPA_CLOSE',
        label: `CAPA Closure ${target.complaintCode}`,
        endpoint: '/api/work-orders/close',
        method: 'POST',
        payload: reqBody,
      });
    }

    if (!auditHash) {
      auditHash = await computeSha256Hex(`${prevHash}:${JSON.stringify(reqBody)}`);
    }

    const updatedBreakdown: BreakdownLog = {
      ...target,
      ...payload,
      fiveWhys: cleanWhys,
      effectivenessStatus: payload.effectivenessVerificationDate ? 'Scheduled' : 'Verified Effective',
      serverClosed,
      auditHash,
      status: 'Resolved',
    };

    setState((prev) => ({
      ...prev,
      breakdowns: prev.breakdowns.map((b) => (b.id === id ? updatedBreakdown : b)),
      equipments: prev.equipments.map((v) =>
        v.id === target.equipmentId ? { ...v, status: 'Active', segregatedTag: '' } : v
      ),
    }));

    if (state.cloudConfig.provider === 'firebase' && auth.currentUser) {
      saveWorkOrderWithCapaToFirestore(state.cloudConfig.orgId, updatedBreakdown, assetCriticality, asset).catch(() => {});
    }
    await appendAuditEvent(
      'CAPA_WORK_ORDER_CLOSED',
      target.complaintCode,
      `Closed ${target.complaintCode} (${target.assetTag}) with ${cleanWhys.length}-step 5-Whys RCA; Effectiveness check ${payload.effectivenessVerificationDate || 'N/A'}.`
    );

    return { ok: true, auditHash };
  };

  const markCapaEffectivenessVerified = (id: string) => {
    const target = state.breakdowns.find((b) => b.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      breakdowns: prev.breakdowns.map((b) =>
        b.id === id ? { ...b, effectivenessStatus: 'Verified Effective' } : b
      ),
    }));
    appendAuditEvent(
      'CAPA_EFFECTIVENESS_VERIFIED',
      target.complaintCode,
      `30-day Effectiveness Verification passed for ${target.complaintCode} (${target.assetTag}).`
    );
  };

  const submitIoTTelemetry: CmmsContextValue['submitIoTTelemetry'] = async (payload) => {
    const pressureDrift = Math.max(0, Number(payload.pressureDrift) || 0);
    const calStatus: CalibrationStatus = payload.calStatus || 'Valid';
    const reqBody = { orgId: state.cloudConfig.orgId, ...payload, pressureDrift, calStatus };
    let reading: IoTTelemetryReading | undefined;

    if (authToken && typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const res = await fetch('/api/iot/telemetry', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(reqBody),
        });
        if (res.ok) {
          const data = (await res.json()) as { reading?: IoTTelemetryReading };
          reading = data.reading;
        }
      } catch {
        enqueueOfflineAction({
          type: 'IOT_TELEMETRY',
          label: `IoT Telemetry ${payload.assetTag}`,
          endpoint: '/api/iot/telemetry',
          method: 'POST',
          payload: reqBody,
        });
      }
    } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction({
        type: 'IOT_TELEMETRY',
        label: `IoT Telemetry ${payload.assetTag}`,
        endpoint: '/api/iot/telemetry',
        method: 'POST',
        payload: reqBody,
      });
    }

    if (!reading) {
      const vibScore = Math.round(Math.min(30, payload.vibrationRms * 5.5));
      const thermalPressureScore = Math.round(
        Math.min(25, Math.max(0, payload.tempCelsius - 34) * 1.6 + pressureDrift * 1.2)
      );
      const wearScore = Math.round(Math.min(20, (payload.operatingHours / 12000) * 20));
      const faultScore = Math.round(Math.min(15, payload.failureCount * 4));
      const calScore = calStatus === 'Overdue' ? 10 : calStatus === 'Expiring Soon' ? 5 : 0;
      const riskScore = Math.round(Math.min(100, vibScore + thermalPressureScore + wearScore + faultScore + calScore));
      reading = {
        id: makeId('IOT').toUpperCase(),
        equipmentId: payload.equipmentId,
        assetTag: payload.assetTag,
        vibrationRms: payload.vibrationRms,
        tempCelsius: payload.tempCelsius,
        pressureDrift,
        calStatus,
        operatingHours: payload.operatingHours,
        riskScore,
        breakdown: { vibScore, thermalPressureScore, wearScore, faultScore, calScore },
        recordedAt: new Date().toISOString(),
      };
    }

    setState((prev) => ({
      ...prev,
      iotReadings: [reading!, ...prev.iotReadings].slice(0, 250),
    }));

    if (reading.riskScore >= 75) {
      await appendAuditEvent(
        'IOT_HIGH_RISK_ALERT',
        payload.assetTag,
        `High predictive risk score ${reading.riskScore}/100 recorded (Vib ${payload.vibrationRms} mm/s, Temp ${payload.tempCelsius} C, Drift ${pressureDrift}).`
      );
    }

    return { ok: true, reading };
  };

  const getLatestAssetRiskScore = (equipmentId: string): number | null => {
    const match = state.iotReadings.find((r) => r.equipmentId === equipmentId);
    return match ? match.riskScore : null;
  };

  const uploadCloudAttachment: CmmsContextValue['uploadCloudAttachment'] = async (file, vendorToken) => {
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read attachment file.'));
        reader.readAsDataURL(file);
      });
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (vendorToken) {
        headers['X-Vendor-Token'] = vendorToken;
      } else if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/cloud/r2-upload', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orgId: state.cloudConfig.orgId,
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          contentBase64,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        objectKey?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !data.objectKey) {
        return { ok: false, error: data.error || 'Attachment upload rejected by edge storage API.' };
      }
      return { ok: true, objectKey: data.objectKey, fileName: data.fileName || file.name };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unable to upload attachment.' };
    }
  };

  const createVendorPortalToken: CmmsContextValue['createVendorPortalToken'] = async (payload) => {
    if (!authToken) {
      return { ok: false, error: 'Sign in with a verified staff session to issue external vendor tokens.' };
    }
    try {
      const res = await fetch('/api/vendor-portal/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          orgId: state.cloudConfig.orgId,
          vendorName: payload.vendorName,
          allowedAssetTag: payload.allowedAssetTag,
          workOrderRef: payload.workOrderRef || '',
          validHours: payload.validHours || 72,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Failed to mint vendor token.' };
      }
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/?vendorToken=${encodeURIComponent(data.token)}`;
      return { ok: true, token: data.token, url, expiresAt: data.expiresAt };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unable to create vendor portal token.' };
    }
  };

  const verifyAuditLedgerChain = () => {
    const entries = state.auditLogs;
    if (entries.length === 0) {
      return { valid: true, checkedCount: 0, brokenIds: [], message: 'Ledger is empty; no links to verify yet.' };
    }
    const brokenIds: string[] = [];
    for (let i = 0; i < entries.length; i += 1) {
      const cur = entries[i];
      if (!/^[a-f0-9]{16,128}$/i.test(cur.entryHash || '')) {
        brokenIds.push(cur.id);
        continue;
      }
      if (i + 1 < entries.length) {
        const older = entries[i + 1];
        if (cur.prevHash !== older.entryHash) {
          brokenIds.push(cur.id);
        }
      }
    }
    return {
      valid: brokenIds.length === 0,
      checkedCount: entries.length,
      brokenIds,
      message:
        brokenIds.length === 0
          ? `All ${entries.length} sequential hash-chain links verified intact (zero breaks).`
          : `Integrity mismatch detected on ${brokenIds.length} entry ID(s): ${brokenIds.join(', ')}.`,
    };
  };

  const submitVendorPortalReport: CmmsContextValue['submitVendorPortalReport'] = async (payload) => {
    const reqBody = { orgId: state.cloudConfig.orgId, ...payload };
    let submission: VendorPortalSubmission | undefined;
    const canSendOnline = Boolean(payload.vendorToken || authToken) && typeof navigator !== 'undefined' && navigator.onLine;

    if (canSendOnline) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (payload.vendorToken) {
          headers['X-Vendor-Token'] = payload.vendorToken;
        } else if (authToken) {
          headers.Authorization = `Bearer ${authToken}`;
        }
        const res = await fetch('/api/vendor-portal/submit', {
          method: 'POST',
          headers,
          body: JSON.stringify(reqBody),
        });
        const data = (await res.json().catch(() => ({}))) as { submission?: VendorPortalSubmission; error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Vendor submission failed validation.' };
        }
        submission = data.submission;
      } catch {
        enqueueOfflineAction({
          type: 'VENDOR_SUBMIT',
          label: `Vendor Report ${payload.assetTag}`,
          endpoint: '/api/vendor-portal/submit',
          method: 'POST',
          payload: reqBody,
        });
      }
    } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction({
        type: 'VENDOR_SUBMIT',
        label: `Vendor Report ${payload.assetTag}`,
        endpoint: '/api/vendor-portal/submit',
        method: 'POST',
        payload: reqBody,
      });
    }

    if (!submission) {
      submission = {
        id: makeId('VSUB').toUpperCase(),
        vendorName: payload.vendorName,
        assetTag: payload.assetTag,
        workOrderRef: payload.workOrderRef,
        certificateNo: payload.certificateNo,
        summary: payload.summary,
        postServiceTestPassed: payload.postServiceTestPassed,
        status: 'Pending BME Verification',
        submittedAt: new Date().toISOString(),
        attachmentKey: payload.attachmentKey,
        attachmentName: payload.attachmentName,
      };
    }

    setState((prev) => ({
      ...prev,
      vendorSubmissions: [submission!, ...prev.vendorSubmissions],
    }));

    if (state.cloudConfig.provider === 'firebase' && auth.currentUser) {
      saveVendorSubmissionToFirestore(state.cloudConfig.orgId, submission).catch(() => {});
    }

    await appendAuditEvent(
      'VENDOR_DELIVERABLE_SUBMITTED',
      payload.assetTag,
      `${payload.vendorName} submitted ${payload.certificateNo} awaiting BME verification.`
    );

    return { ok: true };
  };

  const verifyVendorSubmission = (id: string, approved: boolean) => {
    const target = state.vendorSubmissions.find((s) => s.id === id);
    if (!target) return;
    const verifier = currentUser?.name || 'BME Admin';
    setState((prev) => ({
      ...prev,
      vendorSubmissions: prev.vendorSubmissions.map((s) =>
        s.id === id
          ? {
              ...s,
              status: approved ? 'Verified into EHC' : 'Rejected',
              verifiedBy: verifier,
            }
          : s
      ),
      documents: approved
        ? [
            {
              id: makeId('doc'),
              docCode: target.certificateNo,
              title: `Vendor Service Certificate — ${target.vendorName} (${target.assetTag})`,
              logType: 'Calibration Certificates',
              assetTag: target.assetTag,
              department: 'Biomedical / Vendor Portal',
              createdDate: new Date().toISOString().slice(0, 10),
              retentionPolicy: 'Life of equipment + 3 years',
              retainUntil: 'Active + 3 yrs',
              custodian: verifier,
            },
            ...prev.documents,
          ]
        : prev.documents,
    }));
    appendAuditEvent(
      approved ? 'VENDOR_SUBMISSION_VERIFIED' : 'VENDOR_SUBMISSION_REJECTED',
      target.assetTag,
      `${verifier} ${approved ? 'verified & archived' : 'rejected'} certificate ${target.certificateNo} from ${target.vendorName}.`
    );
  };

  const syncWorkspaceToCloud = async (): Promise<{ ok: boolean; message: string }> => {
    const provider = state.cloudConfig.provider;
    if (provider === 'local') {
      return { ok: true, message: 'Local Browser-Only mode active — state persisted cleanly to localStorage.' };
    }
    if (provider === 'firebase') {
      if (!auth.currentUser) {
        return {
          ok: false,
          message: 'Sign in with Google (Firebase Auth) to push your workspace snapshot to Cloud Firestore.',
        };
      }
      try {
        const syncedAt = await syncWorkspaceToFirestore(state.cloudConfig.orgId, state);
        setState((prev) => ({
          ...prev,
          cloudConfig: { ...prev.cloudConfig, lastCloudSyncAt: syncedAt },
        }));
        await appendAuditEvent('CLOUD_SYNC_FIRESTORE', state.cloudConfig.orgId, `Workspace synchronized to Firebase Firestore.`);
        return { ok: true, message: `Synced cleanly to Firebase Firestore (${syncedAt.slice(11, 19)} UTC).` };
      } catch (err: unknown) {
        return { ok: false, message: err instanceof Error ? err.message : 'Firebase sync failed.' };
      }
    }

    // Cloudflare D1 + KV sync
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/cloud/workspace', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ orgId: state.cloudConfig.orgId, state }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        syncedToD1?: boolean;
        cachedInKv?: boolean;
        updatedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Cloudflare Worker workspace sync rejected.' };
      }
      const updatedAt = data.updatedAt || new Date().toISOString();
      setState((prev) => ({
        ...prev,
        cloudConfig: { ...prev.cloudConfig, lastCloudSyncAt: updatedAt },
      }));
      return {
        ok: true,
        message: data.syncedToD1
          ? `Synced to Cloudflare D1${data.cachedInKv ? ' & KV Edge Cache' : ''} (${updatedAt.slice(11, 19)} UTC).`
          : `Synced to Edge API Gateway (${updatedAt.slice(11, 19)} UTC). Attach D1 DB binding in wrangler.jsonc for durable edge SQLite.`,
      };
    } catch (err: unknown) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloudflare workspace sync failed.' };
    }
  };

  const pullWorkspaceFromCloud = async (): Promise<{ ok: boolean; message: string }> => {
    const provider = state.cloudConfig.provider;
    if (provider === 'local') {
      return { ok: false, message: 'Switch provider to Firebase or Cloudflare before pulling cloud snapshots.' };
    }
    if (provider === 'firebase') {
      if (!auth.currentUser) {
        return { ok: false, message: 'Sign in with Google (Firebase Auth) first to restore from Firestore.' };
      }
      try {
        const snap = await loadWorkspaceFromFirestore(state.cloudConfig.orgId);
        if (!snap) {
          return { ok: false, message: 'No Firestore workspace snapshot found yet for this Organization ID.' };
        }
        setState((prev) => ({ ...INITIAL_CMMS_STATE, ...snap, cloudConfig: prev.cloudConfig }));
        return { ok: true, message: 'Workspace restored from Firebase Firestore.' };
      } catch (err: unknown) {
        return { ok: false, message: err instanceof Error ? err.message : 'Firestore restore failed.' };
      }
    }

    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/cloud/workspace?orgId=${encodeURIComponent(state.cloudConfig.orgId)}`, { headers });
      const data = (await res.json().catch(() => ({}))) as { snapshot?: CmmsState | null; error?: string };
      if (!res.ok) return { ok: false, message: data.error || 'Failed to read Cloudflare D1 workspace.' };
      if (!data.snapshot) return { ok: false, message: 'No workspace snapshot saved in Cloudflare D1 yet.' };
      setState((prev) => ({ ...INITIAL_CMMS_STATE, ...data.snapshot!, cloudConfig: prev.cloudConfig }));
      return { ok: true, message: 'Workspace restored from Cloudflare D1.' };
    } catch (err: unknown) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloudflare restore failed.' };
    }
  };

  const value: CmmsContextValue = {
    state,
    currentUser,
    authToken,
    firebaseConnected,
    firebaseUserEmail,
    cloudStatus,
    activeSite,
    setActiveSite,
    refreshCloudStatus,
    signIn,
    signInWithGoogleZeroTrust,
    signInWithCloudflareAccess,
    signOut,
    activeModule,
    setActiveModule,
    selectedEhcEquipmentId,
    openEhcModal: (id) => setSelectedEhcEquipmentId(id),
    closeEhcModal: () => setSelectedEhcEquipmentId(null),
    focusedEquipmentId,
    setFocusedEquipmentId,
    allowedModules,
    setActiveRole: (role) => setState((prev) => ({ ...prev, activeRole: role })),
    toggleRoleModule: (role, moduleId) =>
      setState((prev) => ({
        ...prev,
        roleSettings: prev.roleSettings.map((rs) => {
          if (rs.role !== role || (role === 'super_admin' && moduleId === 'settings')) return rs;
          const exists = rs.enabledModules.includes(moduleId);
          return {
            ...rs,
            enabledModules: exists ? rs.enabledModules.filter((m) => m !== moduleId) : [...rs.enabledModules, moduleId],
          };
        }),
      })),
    setHospitalName: (hospitalName) => setState((prev) => ({ ...prev, hospitalName })),
    addEquipment: (eq) => {
      const id = makeId('eq');
      const fullEq: EquipmentAsset = { ...eq, id };
      setState((prev) => ({
        ...prev,
        equipments: [fullEq, ...prev.equipments],
        documents: [
          {
            id: makeId('doc'),
            docCode: `EHC-${eq.assetTag.slice(-6)}`,
            title: `Consolidated Equipment History Card — ${eq.name} (${eq.model})`,
            logType: 'Equipment History Card',
            assetTag: eq.assetTag,
            department: eq.department,
            createdDate: new Date().toISOString().slice(0, 10),
            retentionPolicy: 'Life of equipment + 3 years',
            retainUntil: 'Active + 3 yrs post-disposal',
            custodian: 'BME Admin',
          },
          ...prev.documents,
        ],
      }));
      if (state.cloudConfig.provider === 'firebase' && auth.currentUser) {
        saveEquipmentToFirestore(state.cloudConfig.orgId, fullEq).catch(() => {});
      }
      appendAuditEvent('ASSET_REGISTERED', eq.assetTag, `Registered ${eq.name} (${eq.criticality}) in ${eq.department}.`);
    },
    updateEquipmentStatus: (id, status, segregatedTag) => {
      const target = state.equipments.find((e) => e.id === id);
      setState((prev) => ({
        ...prev,
        equipments: prev.equipments.map((v) =>
          v.id === id ? { ...v, status, segregatedTag: segregatedTag !== undefined ? segregatedTag : v.segregatedTag } : v
        ),
      }));
      if (target) {
        appendAuditEvent('ASSET_STATUS_CHANGED', target.assetTag, `Changed status to ${status}${segregatedTag ? ` (${segregatedTag})` : ''}.`);
      }
    },
    addDailyChecklist: (entry) => {
      setState((prev) => ({
        ...prev,
        dailyChecklists: [{ ...entry, id: makeId('dchk') }, ...prev.dailyChecklists],
      }));
      appendAuditEvent('DAILY_CHECKLIST_SIGNED', entry.assetTag, `${entry.shift} pre-use check signed (${entry.status}) by ${entry.staffName}.`);
    },
    countersignWeeklyChecklist: (id, inChargeName) =>
      setState((prev) => ({
        ...prev,
        dailyChecklists: prev.dailyChecklists.map((d) =>
          d.id === id
            ? {
                ...d,
                unitInChargeCountersign: inChargeName,
                countersignedAt: new Date().toISOString().slice(0, 19),
              }
            : d
        ),
      })),
    addBreakdown: (b) => {
      setState((prev) => ({
        ...prev,
        breakdowns: [{ ...b, id: makeId('brk') }, ...prev.breakdowns],
        equipments: prev.equipments.map((v) =>
          v.id === b.equipmentId && b.status !== 'Resolved'
            ? { ...v, status: 'Under Repair', segregatedTag: `RED TAG: ${b.complaintCode} — Under BME Repair` }
            : v
        ),
      }));
      appendAuditEvent('BREAKDOWN_LOGGED', b.complaintCode, `Logged ${b.criticality} fault on ${b.assetTag}: ${b.natureOfFault.slice(0, 80)}.`);
    },
    resolveBreakdown: (id, payload) =>
      setState((prev) => {
        const target = prev.breakdowns.find((b) => b.id === id);
        return {
          ...prev,
          breakdowns: prev.breakdowns.map((b) => (b.id === id ? { ...b, ...payload, status: 'Resolved' } : b)),
          equipments: prev.equipments.map((v) =>
            target && v.id === target.equipmentId ? { ...v, status: 'Active', segregatedTag: '' } : v
          ),
        };
      }),
    closeWorkOrderWithCapa,
    markCapaEffectivenessVerified,
    getEquipmentMtbf,
    addPmTask: (task) =>
      setState((prev) => ({
        ...prev,
        pmTasks: [{ ...task, id: makeId('pm') }, ...prev.pmTasks],
      })),
    completePmTask: (id, engineerName, engineerEmpId, leakageUa) => {
      const target = state.pmTasks.find((t) => t.id === id);
      setState((prev) => {
        const today = new Date().toISOString().slice(0, 10);
        const retainDate = `${Number(today.slice(0, 4)) + 3}${today.slice(4)}`;
        return {
          ...prev,
          pmTasks: prev.pmTasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: 'Completed',
                  completedDate: today,
                  engineerName,
                  engineerEmpId,
                  electricalSafetyLeakageUa: leakageUa,
                  checklistItems: t.checklistItems.map((ci) => ({ ...ci, passed: true })),
                  retentionUntil: retainDate,
                }
              : t
          ),
          equipments: prev.equipments.map((v) =>
            target && v.id === target.equipmentId ? { ...v, lastPmDate: today } : v
          ),
        };
      });
      if (target) {
        appendAuditEvent('PPM_COMPLETED', target.pmCode, `Completed PPM on ${target.assetTag} (Leakage ${leakageUa} uA) by ${engineerName}.`);
      }
    },
    addCalibration: (cal) => {
      setState((prev) => ({
        ...prev,
        calibrations: [{ ...cal, id: makeId('cal') }, ...prev.calibrations],
        equipments: prev.equipments.map((v) =>
          v.id === cal.equipmentId
            ? {
                ...v,
                lastCalDate: cal.calibrationDate,
                nextCalDate: cal.dueDate,
                calStickerNo: cal.stickerNumber,
                calStatus: cal.status,
              }
            : v
        ),
      }));
      appendAuditEvent('CALIBRATION_LOGGED', cal.assetTag, `NABL Cert ${cal.nablCertNo} (${cal.result}) logged by ${cal.agencyName}.`);
    },
    addSafetyCertificate: (cert) => {
      setState((prev) => ({
        ...prev,
        safetyCertificates: [{ ...cert, id: makeId('saf') }, ...prev.safetyCertificates],
      }));
      appendAuditEvent('SAFETY_CERT_ISSUED', cert.assetTag, `${cert.safetyType} result: ${cert.result} (${cert.certCode}).`);
    },
    addIncident: (inc) => {
      setState((prev) => ({
        ...prev,
        incidents: [{ ...inc, id: makeId('inc') }, ...prev.incidents],
      }));
      appendAuditEvent('INCIDENT_LOGGED', inc.incidentCode, `${inc.category} on ${inc.assetTag}.`);
    },
    updateIncidentRca: (id, rcaStatus, rcaFindings, preventiveAction) =>
      setState((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) => (i.id === id ? { ...i, rcaStatus, rcaFindings, preventiveAction } : i)),
      })),
    addAmcRecord: (rec) =>
      setState((prev) => ({
        ...prev,
        amcRecords: [{ ...rec, id: makeId('amc') }, ...prev.amcRecords],
      })),
    addVendorServiceVisit: (amcId, visit) =>
      setState((prev) => ({
        ...prev,
        amcRecords: prev.amcRecords.map((a) =>
          a.id === amcId ? { ...a, serviceVisits: [{ ...visit, id: makeId('sv') }, ...a.serviceVisits] } : a
        ),
      })),
    submitVendorPortalReport,
    verifyVendorSubmission,
    createVendorPortalToken,
    uploadCloudAttachment,
    submitIoTTelemetry,
    getLatestAssetRiskScore,
    addProcurement: (req) =>
      setState((prev) => ({
        ...prev,
        procurements: [{ ...req, id: makeId('proc') }, ...prev.procurements],
      })),
    advanceProcurement: (id) =>
      setState((prev) => {
        const order: ProcurementRequest['stage'][] = ['Requested', 'BME Review', 'PO Issued', 'Delivered'];
        return {
          ...prev,
          procurements: prev.procurements.map((p) => {
            if (p.id !== id) return p;
            const idx = order.indexOf(p.stage);
            return { ...p, stage: order[Math.min(order.length - 1, idx + 1)] };
          }),
        };
      }),
    addNewPurchase: (po) =>
      setState((prev) => ({
        ...prev,
        newPurchases: [{ ...po, id: makeId('np') }, ...prev.newPurchases],
      })),
    advanceNewPurchaseIqOqPq: (id) =>
      setState((prev) => {
        const order: NewPurchaseOrder['iqOqPqStatus'][] = ['Pending IQ', 'OQ In Progress', 'PQ Passed & Commissioned'];
        return {
          ...prev,
          newPurchases: prev.newPurchases.map((n) => {
            if (n.id !== id) return n;
            const idx = order.indexOf(n.iqOqPqStatus);
            return { ...n, iqOqPqStatus: order[Math.min(order.length - 1, idx + 1)] };
          }),
        };
      }),
    adjustSpareStock: (id, delta, reference, byUser) =>
      setState((prev) => {
        const spare = prev.spares.find((s) => s.id === id);
        if (!spare) return prev;
        const nextQty = Math.max(0, spare.stockQty + delta);
        return {
          ...prev,
          spares: prev.spares.map((s) =>
            s.id === id ? { ...s, stockQty: nextQty, lastRestocked: delta > 0 ? new Date().toISOString().slice(0, 10) : s.lastRestocked } : s
          ),
          stockTransactions: [
            {
              id: makeId('st'),
              date: new Date().toISOString().slice(0, 10),
              partNumber: spare.partNumber,
              partName: spare.name,
              type: delta >= 0 ? 'Inward' : 'Issued',
              qty: Math.abs(delta),
              reference,
              byUser,
            },
            ...prev.stockTransactions,
          ],
        };
      }),
    addSpareItem: (item) =>
      setState((prev) => ({
        ...prev,
        spares: [{ ...item, id: makeId('sp') }, ...prev.spares],
      })),
    addApproval: (item) =>
      setState((prev) => ({
        ...prev,
        approvals: [{ ...item, id: makeId('app') }, ...prev.approvals],
      })),
    advanceApproval: (id, decision) =>
      setState((prev) => {
        const stages: ApprovalItem['stage'][] = ['With BME', 'With Administrator', 'With Management', 'Approved'];
        return {
          ...prev,
          approvals: prev.approvals.map((a) => {
            if (a.id !== id) return a;
            if (decision === 'reject') return { ...a, stage: 'Rejected' };
            const idx = stages.indexOf(a.stage);
            if (idx === -1) return a;
            return { ...a, stage: stages[Math.min(stages.length - 1, idx + 1)] };
          }),
        };
      }),
    addEscalationRule: (rule) =>
      setState((prev) => ({
        ...prev,
        escalationRules: [...prev.escalationRules, { ...rule, id: makeId('esc') }],
      })),
    addBudgetEntry: (entry) =>
      setState((prev) => ({
        ...prev,
        budgets: [{ ...entry, id: makeId('bud') }, ...prev.budgets],
      })),
    addUtilizationRecord: (rec) =>
      setState((prev) => ({
        ...prev,
        utilization: [{ ...rec, id: makeId('ut') }, ...prev.utilization],
      })),
    addCourse: (course) =>
      setState((prev) => ({
        ...prev,
        courses: [{ ...course, id: makeId('crs') }, ...prev.courses],
      })),
    addStaffTraining: (rec) =>
      setState((prev) => ({
        ...prev,
        staffTrainings: [{ ...rec, id: makeId('str') }, ...prev.staffTrainings],
      })),
    addDocument: (doc) =>
      setState((prev) => ({
        ...prev,
        documents: [{ ...doc, id: makeId('doc') }, ...prev.documents],
      })),
    addEquipmentSop: (sop) => {
      setState((prev) => ({
        ...prev,
        equipmentSops: [{ ...sop, id: makeId('sop') }, ...prev.equipmentSops],
      }));
      appendAuditEvent('SOP_PUBLISHED', sop.sopCode, `Published controlled SOP "${sop.title}" (${sop.revision}).`);
    },
    addSite: (site) =>
      setState((prev) => ({
        ...prev,
        sites: [...prev.sites, { ...site, id: makeId('site') }],
      })),
    addDepartment: (dept) =>
      setState((prev) => ({
        ...prev,
        departments: [...prev.departments, { ...dept, id: makeId('dep') }],
      })),
    addVendor: (vendor) =>
      setState((prev) => ({
        ...prev,
        vendors: [...prev.vendors, { ...vendor, id: makeId('ven') }],
      })),
    toggleManualAuditCheck: (key) =>
      setState((prev) => ({
        ...prev,
        manualAuditChecks: {
          ...prev.manualAuditChecks,
          [key]: !prev.manualAuditChecks[key],
        },
      })),
    updateBrevoConfig: (patch) =>
      setState((prev) => ({
        ...prev,
        brevoConfig: {
          ...prev.brevoConfig,
          ...patch,
          triggers: {
            ...prev.brevoConfig.triggers,
            ...(patch.triggers || {}),
          },
        },
      })),
    updateBrandConfig: (patch) =>
      setState((prev) => ({
        ...prev,
        brandConfig: {
          ...prev.brandConfig,
          ...patch,
        },
      })),
    updateCloudConfig: (patch) => {
      setState((prev) => ({
        ...prev,
        cloudConfig: {
          ...prev.cloudConfig,
          ...patch,
        },
      }));
      if (patch.provider || patch.deploymentMode) {
        appendAuditEvent(
          'CLOUD_ARCHITECTURE_UPDATED',
          'CloudConfig',
          `Cloud architecture switched (${patch.provider || state.cloudConfig.provider} / ${patch.deploymentMode || state.cloudConfig.deploymentMode}).`
        );
      }
    },
    syncWorkspaceToCloud,
    pullWorkspaceFromCloud,
    flushOfflineQueue,
    appendAuditEvent,
    verifyAuditLedgerChain,
    addMarketingContact: (contact) =>
      setState((prev) => ({
        ...prev,
        marketingContacts: [
          {
            ...contact,
            id: makeId('cnt'),
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.marketingContacts,
        ],
      })),
    removeMarketingContact: (id) =>
      setState((prev) => ({
        ...prev,
        marketingContacts: prev.marketingContacts.filter((c) => c.id !== id),
      })),
    toggleContactSubscribed: (id) =>
      setState((prev) => ({
        ...prev,
        marketingContacts: prev.marketingContacts.map((c) =>
          c.id === id ? { ...c, subscribed: !c.subscribed } : c
        ),
      })),
    addEmailCampaign: (campaign) =>
      setState((prev) => ({
        ...prev,
        emailCampaigns: [{ ...campaign, id: makeId('cmp') }, ...prev.emailCampaigns],
      })),
    ppmCompletionRate,
    overdueCalibrationsCount,
    fleetMtbfHours,
    auditReadiness,
    complianceClauses,
    overallReadinessPct,
    exportJsonBackup: () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sunmedx-nabh-cmms-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
    importJsonBackup: (raw) => {
      try {
        const parsed = JSON.parse(raw) as CmmsState;
        if (!parsed || !Array.isArray(parsed.equipments) || !Array.isArray(parsed.breakdowns)) {
          return { ok: false, message: 'Invalid SunMedX backup JSON structure.' };
        }
        setState({ ...INITIAL_CMMS_STATE, ...parsed });
        return { ok: true, message: 'Hospital CMMS backup restored successfully.' };
      } catch {
        return { ok: false, message: 'Failed to parse JSON file.' };
      }
    },
    loadDemoData: () => {
      try {
        localStorage.removeItem(CLEAR_FLAG_KEY);
      } catch {
        // Ignore storage errors
      }
      setState((prev) => ({
        ...DEMO_CMMS_STATE,
        activeRole: prev.activeRole,
        brandConfig: prev.brandConfig,
        brevoConfig: prev.brevoConfig,
        cloudConfig: prev.cloudConfig,
        roleSettings: prev.roleSettings,
      }));
    },
    clearAllData: () => {
      try {
        localStorage.setItem(CLEAR_FLAG_KEY, '1');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_CMMS_STATE));
      } catch {
        // Ignore storage errors
      }
      setState(INITIAL_CMMS_STATE);
    },
  };

  return <CmmsContext.Provider value={value}>{children}</CmmsContext.Provider>;
}

export function useCmms() {
  const ctx = useContext(CmmsContext);
  if (!ctx) throw new Error('useCmms must be used inside CmmsProvider');
  return ctx;
}

export function getModuleLabel(id: ModuleId): string {
  return SUNMEDX_MODULES.find((m) => m.id === id)?.label ?? 'Dashboard';
}
