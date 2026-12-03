# SunMedX Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Master Gate Tenant Isolation**: No user may read or write any document inside `/organizations/{orgId}/...` unless they have an active membership document under `/organizations/{orgId}/members/{uid}` or hold global admin privilege.
2. **Mandatory CAPA Closure Gate**: A `workOrders` document with `status == 'Resolved'` for `Life-Support / High Risk` or `Diagnostic` equipment cannot be written unless `fiveWhys` has 5 non-empty entries, `correctiveAction` has at least 5 characters, and `effectivenessVerificationDate` is populated.
3. **Immutable Audit Trail**: `/organizations/{orgId}/auditLogs/{auditId}` enforces create-only semantics (`update: false`, `delete: false`) with server timestamp verification (`createdAt == request.time`).
4. **PII Split Isolation**: User emails and facility details reside strictly under `/users/{uid}/private/{docId}` accessible only to the owning user or global admin.
5. **No Self-Assigned Escalation**: Creating `/users/{uid}` or updating own profile cannot elevate role to `super_admin` without trusted admin verification.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /organizations/org1/equipments/eq1` with `auth = null`.
2. **Unverified Email Write**: `CREATE /organizations/org1/equipments/eq1` with `email_verified = false`.
3. **Cross-Tenant Scraping (`list`)**: `LIST /organizations/org2/equipments` by member of `org1`.
4. **ID Poisoning**: `CREATE /organizations/org1/equipments/bad$id/with/slashes` exceeding pattern `^[a-zA-Z0-9_\-]+$`.
5. **Life-Support CAPA Bypass**: `UPDATE /organizations/org1/workOrders/wo1` setting `status = 'Resolved'` with empty `fiveWhys`.
6. **Audit Log Tampering**: `UPDATE /organizations/org1/auditLogs/aud1` modifying `summary` or `entryHash`.
7. **Audit Log Deletion**: `DELETE /organizations/org1/auditLogs/aud1` even by an admin.
8. **Shadow Field Injection**: `CREATE /organizations/org1/equipments/eq2` adding undocumented key `isAdminOverride: true`.
9. **Client Timestamp Forgery**: `CREATE /organizations/org1/auditLogs/aud2` with backdated `createdAt` (`!= request.time`).
10. **PII Blanket Read**: `GET /users/userB/private/info` by `userA` (non-owner, non-admin).
11. **Self-Privilege Escalation**: `UPDATE /organizations/org1/members/userA` changing `role` from `clinical_user` to `super_admin`.
12. **Denial-of-Wallet Oversized String**: `CREATE /organizations/org1/equipments/eq3` with 10,000-char `name`.
