import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_CMMS_STATE, SUNMEDX_MODULES } from '../data/seedData';
import {
  AccessRole,
  AmcVendorRecord,
  ApprovalItem,
  BrandConfiguration,
  BreakdownLog,
  BrevoEmailSettings,
  BudgetEntry,
  CalibrationRecord,
  CmmsState,
  DailyChecklistEntry,
  DepartmentUnit,
  EmailCampaignRecord,
  EquipmentAsset,
  EscalationRule,
  IncidentReport,
  MarketingContact,
  ModuleId,
  NewPurchaseOrder,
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
  VendorServiceVisit,
} from '../types/cmms';
import { DEFAULT_ROLE_SETTINGS } from '../data/seedData';

const STORAGE_KEY = 'sunmedx_nabh_cmms_clean_v2';

export interface AuthenticatedUser {
  name: string;
  email: string;
  role: AccessRole;
  hospitalName: string;
}

export interface AuditReadinessItem {
  id: string;
  label: string;
  standardRef: string;
  passed: boolean;
  detail: string;
}

interface CmmsContextValue {
  state: CmmsState;
  currentUser: AuthenticatedUser | null;
  authToken: string | null;
  signIn: (payload: AuthenticatedUser) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => void;
  activeModule: ModuleId;
  setActiveModule: (id: ModuleId) => void;
  selectedEhcEquipmentId: string | null;
  openEhcModal: (equipmentId: string) => void;
  closeEhcModal: () => void;
  allowedModules: Set<ModuleId>;
  setActiveRole: (role: AccessRole) => void;
  toggleRoleModule: (role: AccessRole, moduleId: ModuleId) => void;
  setHospitalName: (name: string) => void;
  // Equipment & EHC
  addEquipment: (eq: Omit<EquipmentAsset, 'id'>) => void;
  updateEquipmentStatus: (id: string, status: EquipmentAsset['status'], segregatedTag?: string) => void;
  // Daily Checklists (Section D)
  addDailyChecklist: (entry: Omit<DailyChecklistEntry, 'id'>) => void;
  countersignWeeklyChecklist: (id: string, inChargeName: string) => void;
  // Breakdowns & MTBF (Section E)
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
  getEquipmentMtbf: (equipmentId: string) => { mtbfHours: number; failureCount: number; needsFormalRca: boolean };
  // PM & Calibration & Safety
  addPmTask: (task: Omit<PmTask, 'id'>) => void;
  completePmTask: (id: string, engineerName: string, engineerEmpId: string, leakageUa: number) => void;
  addCalibration: (cal: Omit<CalibrationRecord, 'id'>) => void;
  addSafetyCertificate: (cert: Omit<SafetyCertificate, 'id'>) => void;
  // Incidents (Section F)
  addIncident: (inc: Omit<IncidentReport, 'id'>) => void;
  updateIncidentRca: (id: string, rcaStatus: IncidentReport['rcaStatus'], rcaFindings: string, preventiveAction: string) => void;
  // AMC/CMC (Section G)
  addAmcRecord: (rec: Omit<AmcVendorRecord, 'id'>) => void;
  addVendorServiceVisit: (amcId: string, visit: Omit<VendorServiceVisit, 'id'>) => void;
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
  addSite: (site: Omit<SiteLocation, 'id'>) => void;
  addDepartment: (dept: Omit<DepartmentUnit, 'id'>) => void;
  addVendor: (vendor: Omit<VendorMaster, 'id'>) => void;
  toggleManualAuditCheck: (key: string) => void;
  updateBrevoConfig: (patch: Partial<BrevoEmailSettings>) => void;
  updateBrandConfig: (patch: Partial<BrandConfiguration>) => void;
  addMarketingContact: (contact: Omit<MarketingContact, 'id' | 'createdAt'>) => void;
  removeMarketingContact: (id: string) => void;
  toggleContactSubscribed: (id: string) => void;
  addEmailCampaign: (campaign: Omit<EmailCampaignRecord, 'id'>) => void;
  // Computed metrics
  ppmCompletionRate: number;
  overdueCalibrationsCount: number;
  fleetMtbfHours: number;
  auditReadiness: AuditReadinessItem[];
  // Backup / Reset
  exportJsonBackup: () => void;
  importJsonBackup: (raw: string) => { ok: boolean; message: string };
  clearAllData: () => void;
}

const CmmsContext = createContext<CmmsContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function CmmsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CmmsState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CmmsState;
        if (parsed && Array.isArray(parsed.equipments) && Array.isArray(parsed.roleSettings)) {
          const newModuleIds: ModuleId[] = ['safety', 'agentlog', 'equipmentsop'];
          const mergedRoles = parsed.roleSettings.map((rs) => {
            const defaultRole = DEFAULT_ROLE_SETTINGS.find((d) => d.role === rs.role);
            if (!defaultRole) return rs;
            const extra = newModuleIds.filter(
              (id) => defaultRole.enabledModules.includes(id) && !rs.enabledModules.includes(id)
            );
            const mergedModules = extra.length > 0 ? [...rs.enabledModules, ...extra] : [...rs.enabledModules];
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
          return {
            ...INITIAL_CMMS_STATE,
            ...parsed,
            safetyCertificates: Array.isArray(parsed.safetyCertificates) ? parsed.safetyCertificates : [],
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
            marketingContacts: Array.isArray(parsed.marketingContacts) ? parsed.marketingContacts : [],
            emailCampaigns: Array.isArray(parsed.emailCampaigns) ? parsed.emailCampaigns : [],
            roleSettings: mergedRoles,
          };
        }
      }
    } catch {
      // Fallback to clean state
    }
    return INITIAL_CMMS_STATE;
  });

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [selectedEhcEquipmentId, setSelectedEhcEquipmentId] = useState<string | null>(null);

  const signIn = async (payload: AuthenticatedUser): Promise<{ ok: boolean; error?: string }> => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanHospital = payload.hospitalName.trim() || 'SunMedX Biomedical Services';

    if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid staff name and work email address.' };
    }

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          role: payload.role,
          hospitalName: cleanHospital,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { token?: string; user?: AuthenticatedUser };
        if (data?.token && data?.user) {
          setAuthToken(data.token);
          setCurrentUser(data.user);
          setState((prev) => ({
            ...prev,
            activeRole: payload.role,
            hospitalName: cleanHospital,
          }));
          setActiveModule('dashboard');
          return { ok: true };
        }
      }

      if (
        (res.status === 400 || res.status === 401 || res.status === 403) &&
        contentType.includes('application/json')
      ) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        if (errBody.error) {
          return { ok: false, error: errBody.error };
        }
      }
    } catch {
      // Static edge hosting without API server: proceed with local workspace session
    }

    setAuthToken(null);
    setCurrentUser({
      name: cleanName,
      email: cleanEmail,
      role: payload.role,
      hospitalName: cleanHospital,
    });
    setState((prev) => ({
      ...prev,
      activeRole: payload.role,
      hospitalName: cleanHospital,
    }));
    setActiveModule('dashboard');
    return { ok: true };
  };

  const signOut = () => {
    setAuthToken(null);
    setCurrentUser(null);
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
        standardRef: 'IM.2 · Section C',
        passed: allStickersValid && Boolean(state.manualAuditChecks.sticker_physical_verified),
        detail: hasEquipment
          ? allStickersValid
            ? `${activeEq.length}/${activeEq.length} active units carry valid calibration stickers`
            : 'Missing or expired calibration sticker detected'
          : 'No equipment registered yet',
      },
      {
        id: 'ppm_rate',
        label: 'PPM completion rate ≥ 95% for the audit period',
        standardRef: 'IM.2 · Section B',
        passed: state.pmTasks.length > 0 && ppmCompletionRate >= 95,
        detail:
          state.pmTasks.length > 0
            ? `Current PPM completion: ${ppmCompletionRate}% (Target ≥ 95%)`
            : 'No PPM tasks scheduled yet',
      },
      {
        id: 'zero_overdue_cal',
        label: 'No overdue calibrations in the past 12 months',
        standardRef: 'IM.2 · Section C',
        passed: state.calibrations.length > 0 && overdueCalibrationsCount === 0,
        detail:
          state.calibrations.length > 0
            ? `${overdueCalibrationsCount} overdue calibration(s)`
            : 'No calibration certificates logged yet',
      },
      {
        id: 'daily_checklists_3m',
        label: 'Daily pre-use checklists available for last 3 months minimum',
        standardRef: 'IM.2 · Section D',
        passed: hasChecklists && Boolean(state.manualAuditChecks.daily_checklist_3m_archived),
        detail: hasChecklists
          ? `${state.dailyChecklists.length} signed checklist log(s) archived (3-yr retention)`
          : 'No daily pre-use checklists logged yet',
      },
      {
        id: 'rca_gt_2',
        label: 'All breakdown logs have RCA for failures > 2 occurrences',
        standardRef: 'IM.2 · Section E',
        passed: state.breakdowns.length > 0 && !repeatBreakdownWithoutRca,
        detail:
          state.breakdowns.length > 0
            ? !repeatBreakdownWithoutRca
              ? 'All repeat-failure (>2) breakdown logs include RCA'
              : 'Repeat failure (>2) missing RCA'
            : 'No breakdown logs recorded yet',
      },
      {
        id: 'staff_training_linked',
        label: 'Staff training records linked to specific equipment operation',
        standardRef: 'IM.2 / HR · Section 4',
        passed: staffLinked,
        detail: staffLinked
          ? `${state.staffTrainings.length} staff competency record(s) linked`
          : 'No staff competency records logged yet',
      },
      {
        id: 'condemned_segregated',
        label: 'Condemned / under-repair equipment clearly tagged and segregated',
        standardRef: 'IM.2 · Section 4',
        passed: hasEquipment && segregatedUnitsOk,
        detail: hasEquipment
          ? segregatedUnitsOk
            ? 'All out-of-service units carry physical quarantine tags'
            : 'Untagged out-of-service unit detected'
          : 'No equipment registered yet',
      },
    ];
  }, [state, ppmCompletionRate, overdueCalibrationsCount]);

  const value: CmmsContextValue = {
    state,
    currentUser,
    authToken,
    signIn,
    signOut,
    activeModule,
    setActiveModule,
    selectedEhcEquipmentId,
    openEhcModal: (id) => setSelectedEhcEquipmentId(id),
    closeEhcModal: () => setSelectedEhcEquipmentId(null),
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
    addEquipment: (eq) =>
      setState((prev) => {
        const id = makeId('eq');
        return {
          ...prev,
          equipments: [{ ...eq, id }, ...prev.equipments],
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
        };
      }),
    updateEquipmentStatus: (id, status, segregatedTag) =>
      setState((prev) => ({
        ...prev,
        equipments: prev.equipments.map((v) =>
          v.id === id ? { ...v, status, segregatedTag: segregatedTag !== undefined ? segregatedTag : v.segregatedTag } : v
        ),
      })),
    addDailyChecklist: (entry) =>
      setState((prev) => ({
        ...prev,
        dailyChecklists: [{ ...entry, id: makeId('dchk') }, ...prev.dailyChecklists],
      })),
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
    addBreakdown: (b) =>
      setState((prev) => ({
        ...prev,
        breakdowns: [{ ...b, id: makeId('brk') }, ...prev.breakdowns],
        equipments: prev.equipments.map((v) =>
          v.id === b.equipmentId && b.status !== 'Resolved'
            ? { ...v, status: 'Under Repair', segregatedTag: `RED TAG: ${b.complaintCode} — Under BME Repair` }
            : v
        ),
      })),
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
    getEquipmentMtbf,
    addPmTask: (task) =>
      setState((prev) => ({
        ...prev,
        pmTasks: [{ ...task, id: makeId('pm') }, ...prev.pmTasks],
      })),
    completePmTask: (id, engineerName, engineerEmpId, leakageUa) =>
      setState((prev) => {
        const today = new Date().toISOString().slice(0, 10);
        const retainDate = `${Number(today.slice(0, 4)) + 3}${today.slice(4)}`;
        const target = prev.pmTasks.find((t) => t.id === id);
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
      }),
    addCalibration: (cal) =>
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
        })),
    addSafetyCertificate: (cert) =>
      setState((prev) => ({
        ...prev,
        safetyCertificates: [{ ...cert, id: makeId('saf') }, ...prev.safetyCertificates],
      })),
    addIncident: (inc) =>
      setState((prev) => ({
        ...prev,
        incidents: [{ ...inc, id: makeId('inc') }, ...prev.incidents],
      })),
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
        setState(parsed);
        return { ok: true, message: 'Hospital CMMS backup restored successfully.' };
      } catch {
        return { ok: false, message: 'Failed to parse JSON file.' };
      }
    },
    clearAllData: () => {
      setState(INITIAL_CMMS_STATE);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_CMMS_STATE));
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
