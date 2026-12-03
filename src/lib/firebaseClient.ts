import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AuditTrailEntry,
  BreakdownLog,
  CmmsState,
  EquipmentAsset,
  VendorPortalSubmission,
} from '../types/cmms';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const INITIAL_SUPER_ADMIN_EMAIL = 'gml87518@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function sanitizeId(raw: string, fallback = 'doc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function testFirebaseConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.error('Firebase connection test failed: client is offline or config is unreachable.');
      return false;
    }
    return true;
  }
}

export async function signInWithFirebaseGoogle(): Promise<User> {
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

async function isCurrentUserAdmin(user: User): Promise<boolean> {
  if ((user.email || '').toLowerCase() === INITIAL_SUPER_ADMIN_EMAIL) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function ensureOrganizationMembership(
  user: User,
  orgId: string,
  hospitalName: string,
  requestedRole: CmmsState['activeRole'],
  residencyRegion: string,
  deploymentMode: CmmsState['cloudConfig']['deploymentMode']
): Promise<void> {
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const userProfilePath = `users/${user.uid}`;
  const userPrivatePath = `users/${user.uid}/private/credentials`;
  const orgPath = `organizations/${safeOrgId}`;
  const memberPath = `organizations/${safeOrgId}/members/${user.uid}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Biomedical Staff').slice(0, 120);
  const isAdminUser = await isCurrentUserAdmin(user);

  // 1. users/{uid} (exact keys: uid, displayName, role, organizationId, createdAt, updatedAt)
  try {
    const userRef = doc(db, 'users', user.uid);
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        role: isAdminUser ? requestedRole : 'clinical_user',
        organizationId: safeOrgId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (isAdminUser) {
      await updateDoc(userRef, {
        displayName,
        role: requestedRole,
        organizationId: safeOrgId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userProfilePath);
  }

  // 2. users/{uid}/private/credentials (exact keys: uid, email, hospitalName?, updatedAt)
  try {
    await setDoc(doc(db, 'users', user.uid, 'private', 'credentials'), {
      uid: user.uid,
      email: (user.email || 'user@sunmedx.org').slice(0, 160),
      hospitalName: (hospitalName || 'SunMedX Facility').slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPrivatePath);
  }

  // 3. Check membership first because reading organizations/{orgId} requires isOrgMember(orgId) || isAdmin()
  let memberExists = false;
  try {
    const existingMember = await getDoc(doc(db, 'organizations', safeOrgId, 'members', user.uid));
    memberExists = existingMember.exists();
  } catch {
    memberExists = false;
  }

  // 4. Create organizations/{orgId} if missing (exact keys: id, name, ownerId, deploymentMode, residencyRegion, createdAt, updatedAt)
  if (!memberExists) {
    let orgReadable = false;
    try {
      const existingOrg = await getDoc(doc(db, 'organizations', safeOrgId));
      orgReadable = existingOrg.exists();
    } catch {
      orgReadable = false;
    }

    if (!orgReadable) {
      try {
        await setDoc(doc(db, 'organizations', safeOrgId), {
          id: safeOrgId,
          name: (hospitalName || 'SunMedX Biomedical Services').slice(0, 160),
          ownerId: user.uid,
          deploymentMode,
          residencyRegion: (residencyRegion || 'India (DPDP Act 2023)').slice(0, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, orgPath);
      }
    }
  }

  // 5. Create organizations/{orgId}/members/{uid} if missing
  // Exact keys: uid, email, displayName, role, active, createdAt, updatedAt
  if (!memberExists) {
    try {
      await setDoc(doc(db, 'organizations', safeOrgId, 'members', user.uid), {
        uid: user.uid,
        email: (user.email || 'user@sunmedx.org').slice(0, 160),
        displayName,
        role: isAdminUser ? requestedRole : 'hospital_admin',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memberPath);
    }
  }
}

export async function saveEquipmentToFirestore(orgId: string, eq: EquipmentAsset, riskScore?: number): Promise<void> {
  if (!auth.currentUser) return;
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const safeEqId = sanitizeId(eq.id, 'eq');
  const path = `organizations/${safeOrgId}/equipments/${safeEqId}`;

  const basePayload: Record<string, unknown> = {
    id: safeEqId,
    ownerId: auth.currentUser.uid,
    assetTag: (eq.assetTag || safeEqId).slice(0, 64),
    name: (eq.name || 'Biomedical Asset').slice(0, 160),
    equipmentType: (eq.equipmentType || '').slice(0, 120),
    model: (eq.model || '').slice(0, 120),
    manufacturer: (eq.manufacturer || '').slice(0, 120),
    serialNumber: (eq.serialNumber || '').slice(0, 120),
    department: (eq.department || '').slice(0, 120),
    site: (eq.site || '').slice(0, 120),
    criticality: eq.criticality,
    status: eq.status,
    calStatus: eq.calStatus,
    operatingHours: Math.max(0, Number(eq.operatingHours) || 0),
    payloadJson: JSON.stringify({
      cdscoRegNo: eq.cdscoRegNo,
      iecStandards: eq.iecStandards,
      locationDetail: eq.locationDetail,
      amcCmcType: eq.amcCmcType,
      nextPmDate: eq.nextPmDate,
      nextCalDate: eq.nextCalDate,
    }).slice(0, 16384),
  };

  if (typeof riskScore === 'number' && riskScore >= 0 && riskScore <= 100) {
    basePayload.riskScore = Math.round(riskScore);
  }

  try {
    const ref = doc(db, 'organizations', safeOrgId, 'equipments', safeEqId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...basePayload,
        ownerId: existing.data()?.ownerId || auth.currentUser.uid,
        createdAt: existing.data()?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncWorkspaceToFirestore(orgId: string, state: CmmsState): Promise<string> {
  if (!auth.currentUser) {
    throw new Error('Sign in with Google (Firebase Auth) to sync workspace state to Firestore.');
  }
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const shardPath = `organizations/${safeOrgId}/workspaceShards/main`;
  const syncedAt = new Date().toISOString();

  // Keep workspace shard under Firestore 1 MiB limit by trimming oversized inline data URLs if > 150 KB
  const cloned = stripUndefinedDeep(state);
  if (cloned.brandConfig?.customLogoDataUrl && cloned.brandConfig.customLogoDataUrl.length > 150000) {
    cloned.brandConfig = { ...cloned.brandConfig, customLogoDataUrl: '' };
  }

  try {
    await setDoc(doc(db, 'organizations', safeOrgId, 'workspaceShards', 'main'), {
      shardId: 'main',
      updatedByUid: auth.currentUser.uid,
      data: cloned,
      updatedAt: serverTimestamp(),
    });
    return syncedAt;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, shardPath);
  }
}

export async function loadWorkspaceFromFirestore(orgId: string): Promise<CmmsState | null> {
  if (!auth.currentUser) return null;
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const shardPath = `organizations/${safeOrgId}/workspaceShards/main`;
  try {
    const snap = await getDoc(doc(db, 'organizations', safeOrgId, 'workspaceShards', 'main'));
    if (!snap.exists()) return null;
    const docData = snap.data();
    if (docData?.data && typeof docData.data === 'object') {
      return docData.data as CmmsState;
    }
    if (typeof docData?.payloadJson === 'string') {
      return JSON.parse(docData.payloadJson) as CmmsState;
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, shardPath);
  }
}

export async function saveWorkOrderWithCapaToFirestore(
  orgId: string,
  breakdown: BreakdownLog,
  equipmentCriticality: string,
  equipment?: EquipmentAsset
): Promise<void> {
  if (!auth.currentUser) return;
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const safeWorkOrderId = sanitizeId(breakdown.id, 'wo');
  const safeEqId = sanitizeId(breakdown.equipmentId, 'eq');

  // Ensure prerequisite equipment document exists in Firestore before writing workOrder
  if (equipment) {
    await saveEquipmentToFirestore(safeOrgId, equipment);
  }

  const path = `organizations/${safeOrgId}/workOrders/${safeWorkOrderId}`;
  const rawWhys = (breakdown.fiveWhys || []).map((w) => w.trim()).filter(Boolean).slice(0, 5);
  const effectiveDate =
    (breakdown.effectivenessVerificationDate || '').length >= 8
      ? breakdown.effectivenessVerificationDate!
      : new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

  const woPayload: Record<string, unknown> = {
    id: safeWorkOrderId,
    ownerId: auth.currentUser.uid,
    complaintCode: (breakdown.complaintCode || safeWorkOrderId).slice(0, 64),
    equipmentId: safeEqId,
    equipmentCriticality: (equipmentCriticality || 'Medium Risk').slice(0, 64),
    status: breakdown.status,
    correctiveAction: (breakdown.correctiveAction || 'Root cause remediation verified.').slice(0, 1000),
    effectivenessVerificationDate: effectiveDate.slice(0, 40),
    payloadJson: JSON.stringify({
      assetTag: breakdown.assetTag,
      rcaSummary: breakdown.rcaSummary,
      verificationTestResult: breakdown.verificationTestResult,
      auditHash: breakdown.auditHash || '',
      attachmentKey: breakdown.attachmentKey || '',
      attachmentName: breakdown.attachmentName || '',
    }).slice(0, 16384),
  };

  if (rawWhys.length > 0) {
    woPayload.fiveWhys = rawWhys.map((w) => w.slice(0, 300));
  }

  try {
    const ref = doc(db, 'organizations', safeOrgId, 'workOrders', safeWorkOrderId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...woPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...woPayload,
        ownerId: existing.data()?.ownerId || auth.currentUser.uid,
        equipmentId: existing.data()?.equipmentId || safeEqId,
        createdAt: existing.data()?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveVendorSubmissionToFirestore(
  orgId: string,
  submission: VendorPortalSubmission
): Promise<void> {
  if (!auth.currentUser) return;
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const safeId = sanitizeId(submission.id, 'vsub');
  const path = `organizations/${safeOrgId}/vendorSubmissions/${safeId}`;
  const mappedStatus =
    submission.status === 'Verified into EHC'
      ? 'Verified'
      : submission.status === 'Rejected'
        ? 'Rejected'
        : 'Submitted';

  try {
    const ref = doc(db, 'organizations', safeOrgId, 'vendorSubmissions', safeId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        submittedByUid: auth.currentUser.uid,
        vendorName: (submission.vendorName || 'Vendor').slice(0, 160),
        assetTag: (submission.assetTag || 'UNKNOWN').slice(0, 64),
        certificateNo: (submission.certificateNo || 'CERT-NA').slice(0, 120),
        workOrderRef: (submission.workOrderRef || '').slice(0, 80),
        summary: (submission.summary || '').slice(0, 1000),
        postServiceTestPassed: Boolean(submission.postServiceTestPassed),
        status: mappedStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: mappedStatus,
        summary: (submission.summary || existing.data()?.summary || '').slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function appendImmutableAuditToFirestore(orgId: string, entry: AuditTrailEntry): Promise<void> {
  if (!auth.currentUser) return;
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const safeAuditId = sanitizeId(entry.id, 'AUD');
  const path = `organizations/${safeOrgId}/auditLogs/${safeAuditId}`;
  try {
    await setDoc(doc(db, 'organizations', safeOrgId, 'auditLogs', safeAuditId), {
      id: safeAuditId,
      actorUid: auth.currentUser.uid,
      actorEmail: (entry.actorEmail || auth.currentUser.email || 'user@sunmedx.org').slice(0, 160),
      actionType: (entry.actionType || 'SYSTEM_EVENT').slice(0, 80),
      entityRef: (entry.entityRef || 'WORKSPACE').slice(0, 160),
      summary: (entry.summary || 'Audit record').slice(0, 500),
      prevHash: (entry.prevHash || '00000000').slice(0, 128),
      entryHash: (entry.entryHash || '00000000').slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogsFromFirestore(orgId: string): Promise<AuditTrailEntry[]> {
  if (!auth.currentUser) return [];
  const safeOrgId = sanitizeId(orgId, 'sunmedx-default-org');
  const path = `organizations/${safeOrgId}/auditLogs`;
  try {
    const q = query(collection(db, 'organizations', safeOrgId, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150));
    const snaps = await getDocs(q);
    const total = snaps.docs.length;
    return snaps.docs.map((d, idx) => {
      const data = d.data();
      const createdAtVal = data.createdAt;
      const iso =
        createdAtVal instanceof Timestamp
          ? createdAtVal.toDate().toISOString()
          : typeof createdAtVal === 'string'
            ? createdAtVal
            : new Date().toISOString();
      return {
        id: String(data.id || d.id),
        seq: total - idx,
        timestamp: iso,
        actorName: String(data.actorEmail || 'Authenticated Staff'),
        actorEmail: String(data.actorEmail || ''),
        actorRole: 'verified_staff',
        actionType: String(data.actionType || 'AUDIT'),
        entityRef: String(data.entityRef || ''),
        summary: String(data.summary || ''),
        prevHash: String(data.prevHash || ''),
        entryHash: String(data.entryHash || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
