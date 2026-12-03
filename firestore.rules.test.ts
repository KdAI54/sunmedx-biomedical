/**
 * Payload-First Security Test Specification for SunMedX Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads must be denied by firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Reject unauthenticated read on organization equipment',
    operation: 'get',
    path: '/organizations/org_sunmedx/equipments/eq_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Reject unverified email account writes',
    operation: 'create',
    path: '/organizations/org_sunmedx/equipments/eq_1',
    auth: { uid: 'u1', email: 'unverified@hospital.org', email_verified: false },
    payload: { id: 'eq_1', ownerId: 'u1', assetTag: 'VENT-01', name: 'ICU Ventilator' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Reject cross-tenant list query by non-member',
    operation: 'list',
    path: '/organizations/org_other/equipments',
    auth: { uid: 'u_org1', email: 'bme@org1.org', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Reject malformed ID poisoning with invalid characters',
    operation: 'create',
    path: '/organizations/org_sunmedx/equipments/bad$id!!',
    auth: { uid: 'u1', email: 'bme@hospital.org', email_verified: true },
    payload: { id: 'bad$id!!', ownerId: 'u1', assetTag: 'TAG-1', name: 'Monitor' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Reject resolving Life-Support work order without 5-Whys CAPA',
    operation: 'update',
    path: '/organizations/org_sunmedx/workOrders/wo_1',
    auth: { uid: 'u1', email: 'bme@hospital.org', email_verified: true },
    payload: { status: 'Resolved', fiveWhys: [], correctiveAction: 'ok' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Reject mutating immutable audit log entry',
    operation: 'update',
    path: '/organizations/org_sunmedx/auditLogs/aud_1',
    auth: { uid: 'admin_1', email: 'gml87518@gmail.com', email_verified: true },
    payload: { summary: 'Altered history' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Reject deleting immutable audit log entry even by Super Admin',
    operation: 'delete',
    path: '/organizations/org_sunmedx/auditLogs/aud_1',
    auth: { uid: 'admin_1', email: 'gml87518@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Reject shadow field injection on equipment create',
    operation: 'create',
    path: '/organizations/org_sunmedx/equipments/eq_2',
    auth: { uid: 'u1', email: 'bme@hospital.org', email_verified: true },
    payload: { id: 'eq_2', ownerId: 'u1', assetTag: 'DEF-02', name: 'Defibrillator', shadowBypass: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Reject backdated createdAt timestamp on audit log',
    operation: 'create',
    path: '/organizations/org_sunmedx/auditLogs/aud_2',
    auth: { uid: 'u1', email: 'bme@hospital.org', email_verified: true },
    payload: { id: 'aud_2', actorUid: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Reject non-owner reading another user PII document',
    operation: 'get',
    path: '/users/user_b/private/info',
    auth: { uid: 'user_a', email: 'nurse@hospital.org', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Reject self-assigned role escalation on member profile update',
    operation: 'update',
    path: '/organizations/org_sunmedx/members/user_a',
    auth: { uid: 'user_a', email: 'nurse@hospital.org', email_verified: true },
    payload: { role: 'super_admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Reject oversized string payload exceeding maxLength guard',
    operation: 'create',
    path: '/organizations/org_sunmedx/equipments/eq_3',
    auth: { uid: 'u1', email: 'bme@hospital.org', email_verified: true },
    payload: { id: 'eq_3', ownerId: 'u1', assetTag: 'MON-1', name: 'X'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
];
