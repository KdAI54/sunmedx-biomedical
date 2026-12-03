import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardCheck, FileText, FolderCheck, Lock, Plus, Printer, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { useCmms } from '../store/useCmmsStore';
import { IncidentReport, ModuleId, RecordDocument } from '../types/cmms';

const RETENTION_TABLE = [
  { type: 'PPM Logs', period: '3 years', scope: 'Preventive Maintenance' },
  { type: 'Calibration Certificates', period: '3 years + equipment life', scope: 'NABL Traceable Calibration' },
  { type: 'Daily Pre-Use Checklists', period: '3 years', scope: 'Shift Clinical Verification' },
  { type: 'Breakdown Logs', period: '3 years', scope: 'Corrective & RCA Records' },
  { type: 'Incident Reports & RCA', period: '5 years', scope: 'Adverse Event & Near-Miss' },
  { type: 'Equipment History Card (EHC)', period: 'Life of equipment + 3 years', scope: 'Consolidated Asset Dossier' },
];

export const RecordsVaultView: React.FC = () => {
  const { state, addDocument, openEhcModal } = useCmms();
  const [filterType, setFilterType] = useState<'All' | RecordDocument['logType']>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    logType: 'PPM Logs' as RecordDocument['logType'],
    assetTag: state.equipments[0]?.assetTag ?? '',
    department: state.departments[0]?.name ?? '',
  });

  const retentionLookup: Record<RecordDocument['logType'], string> = {
    'PPM Logs': '3 years',
    'Calibration Certificates': '3 years + equipment life',
    'Breakdown Logs': '3 years',
    'Incident Reports': '5 years',
    'Equipment History Card': 'Life of equipment + 3 years',
    'Daily Checklists': '3 years',
    'AMC/CMC Agreements': '3 years',
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const years = form.logType === 'Incident Reports' ? 5 : 3;
    const retainUntil =
      form.logType === 'Equipment History Card'
        ? 'Active + 3 yrs post-disposal'
        : `${Number(today.slice(0, 4)) + years}${today.slice(4)}`;
    addDocument({
      docCode: `DOC-${Date.now().toString().slice(-4)}`,
      title: form.title.trim(),
      logType: form.logType,
      assetTag: form.assetTag.trim() || 'GENERAL',
      department: form.department.trim() || 'Biomedical',
      createdDate: today,
      retentionPolicy: retentionLookup[form.logType],
      retainUntil,
      custodian: 'BME Admin',
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, title: '' }));
  };

  const docs = filterType === 'All' ? state.documents : state.documents.filter((d) => d.logType === filterType);

  const filterOptions = (
    [
      'All',
      'Equipment History Card',
      'Calibration Certificates',
      'PPM Logs',
      'Breakdown Logs',
      'Incident Reports',
      'Daily Checklists',
      'AMC/CMC Agreements',
    ] as const
  ).map((t) => ({
    id: t,
    label: t,
    count: t === 'All' ? state.documents.length : state.documents.filter((d) => d.logType === t).length,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Digital CMMS Document Archive & Mandatory Retention Tracking
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Record & Docs Vault
          </h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Archive Document
        </button>
      </div>

      {/* Retention Policy Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Record Retention Schedule</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {RETENTION_TABLE.map((r) => (
            <div key={r.type} className="p-5 text-xs">
              <div className="text-slate-500">{r.scope}</div>
              <div className="font-semibold text-slate-900 mt-1">{r.type}</div>
              <div className="font-mono font-bold text-sky-800 mt-1.5">{r.period}</div>
            </div>
          ))}
        </div>
      </section>

      {showAdd && (
        <form onSubmit={handleAddDoc} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Document title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
          />
          <select
            value={form.logType}
            onChange={(e) => setForm({ ...form, logType: e.target.value as RecordDocument['logType'] })}
            className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            {Object.keys(retentionLookup).map((lt) => (
              <option key={lt} value={lt}>
                {lt}
              </option>
            ))}
          </select>
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Archive Document
          </button>
        </form>
      )}

      <SegmentedTabs
        variant="underline"
        value={filterType}
        onChange={setFilterType}
        options={filterOptions}
      />

      {docs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No archived records in this category yet. Records are created automatically when you register equipment or archive documents.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Doc Code</th>
                  <th className="py-3.5 px-5 font-semibold">Document Title</th>
                  <th className="py-3.5 px-5 font-semibold">Log Type</th>
                  <th className="py-3.5 px-5 font-semibold">Asset Tag</th>
                  <th className="py-3.5 px-5 font-semibold">Retention Policy</th>
                  <th className="py-3.5 px-5 font-semibold">Retain Until</th>
                  <th className="py-3.5 px-5 font-semibold text-right">EHC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((doc) => {
                  const eq = state.equipments.find((v) => v.assetTag === doc.assetTag);
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{doc.docCode}</td>
                      <td className="py-3.5 px-5 font-medium text-slate-900">{doc.title}</td>
                      <td className="py-3.5 px-5 text-slate-700">{doc.logType}</td>
                      <td className="py-3.5 px-5 font-mono">{doc.assetTag}</td>
                      <td className="py-3.5 px-5 text-slate-700">{doc.retentionPolicy}</td>
                      <td className="py-3.5 px-5 font-mono text-sky-800">{doc.retainUntil}</td>
                      <td className="py-3.5 px-5 text-right">
                        {eq && (
                          <button onClick={() => openEhcModal(eq.id)} className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium">
                            <FileText className="w-3.5 h-3.5" />
                            Open
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const NabComplianceView: React.FC = () => {
  const {
    state,
    setActiveModule,
    auditReadiness,
    complianceClauses,
    overallReadinessPct,
    addIncident,
    updateIncidentRca,
    toggleManualAuditCheck,
    openEhcModal,
    verifyAuditLedgerChain,
  } = useCmms();
  const [tab, setTab] = useState<'audit' | 'ledger' | 'incidents' | 'ehc'>('audit');
  const [showIncForm, setShowIncForm] = useState(false);
  const [showBinder, setShowBinder] = useState(false);
  const [chainVerification, setChainVerification] = useState<{
    valid: boolean;
    checkedCount: number;
    message: string;
  } | null>(null);

  const [incForm, setIncForm] = useState({
    equipmentId: state.equipments[0]?.id ?? '',
    category: 'Near-Miss (Silent Alarm / Fault)' as IncidentReport['category'],
    description: '',
    immediateAction: '',
    reportedBy: '',
    rcaFindings: '',
    preventiveAction: '',
  });

  const passedCount = auditReadiness.filter((a) => a.passed).length;

  const handleAddIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = incForm.equipmentId || state.equipments[0]?.id;
    const eq = state.equipments.find((v) => v.id === targetId);
    if (!eq || !incForm.description.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const retainUntil = `${Number(today.slice(0, 4)) + 5}${today.slice(4)}`;
    addIncident({
      incidentCode: `QPS-INC-${new Date().getFullYear()}-${String(state.incidents.length + 1).padStart(3, '0')}`,
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      incidentDate: today,
      category: incForm.category,
      description: incForm.description.trim(),
      immediateAction: incForm.immediateAction.trim() || 'Equipment isolated and standby unit arranged.',
      reportedToRiskCommittee: true,
      riskCommitteeRef: `RMC-${new Date().getFullYear()}-${String(state.incidents.length + 1).padStart(2, '0')}`,
      rcaStatus: incForm.rcaFindings.trim() ? 'Completed' : 'Pending',
      rcaFindings: incForm.rcaFindings.trim() || 'Pending Risk Management Committee RCA',
      preventiveAction: incForm.preventiveAction.trim() || 'Under biomedical & clinical review',
      reportedBy: incForm.reportedBy.trim() || 'Clinical Staff',
      retentionUntil: retainUntil,
    });
    setShowIncForm(false);
    setIncForm((f) => ({ ...f, description: '', immediateAction: '', rcaFindings: '', preventiveAction: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Continuous NABH 2023 · JCI FMS · TJC · 21 CFR Part 11 Accreditation Readiness
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Compliance &amp; Audit Readiness
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              {
                id: 'audit',
                label: 'Audit Readiness',
                count: `${overallReadinessPct}%`,
                icon: <ClipboardCheck className="w-3.5 h-3.5" />,
              },
              {
                id: 'ledger',
                label: 'Audit Ledger',
                count: state.auditLogs.length,
                icon: <Lock className="w-3.5 h-3.5" />,
              },
              {
                id: 'incidents',
                label: 'Incidents',
                count: state.incidents.length,
                icon: <ShieldAlert className="w-3.5 h-3.5" />,
              },
              {
                id: 'ehc',
                label: 'EHC Registry',
                count: state.equipments.length,
                icon: <FolderCheck className="w-3.5 h-3.5" />,
              },
            ]}
          />
          <button
            type="button"
            onClick={() => setShowBinder(true)}
            className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Compliance Binder
          </button>
        </div>
      </div>

      {/* TAB 1: AUDIT CHECKLIST & CLAUSE READINESS */}
      {tab === 'audit' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-sky-700" />
                  Continuous Clause-Mapped Accreditation Readiness
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Auto-calculated continuously from live PPM, NABL calibration, 5-Whys CAPA gates, IEC 60601-1 safety certs, and SHA-256 audit logs.
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">{overallReadinessPct}%</div>
                <div className="text-[11px] font-mono text-slate-500">{passedCount}/{auditReadiness.length} criteria verified</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 pt-2 border-t border-slate-100">
              {complianceClauses.map((cl) => {
                const clauseTarget: ModuleId | 'ledger' =
                  cl.id === 'nabh-fms5'
                    ? 'pm'
                    : cl.id === 'tjc-cal'
                      ? 'calibration'
                      : cl.id === 'jci-fms8'
                        ? 'complaints'
                        : cl.id === 'iec-60601'
                          ? 'safety'
                          : 'ledger';
                return (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => {
                      if (clauseTarget === 'ledger') {
                        setTab('ledger');
                      } else {
                        setActiveModule(clauseTarget);
                      }
                    }}
                    className="text-left rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-sky-300 p-3.5 space-y-2 text-xs transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0B7CB8]">{cl.standard} · {cl.clauseCode}</span>
                      <span className="font-mono font-bold tabular-nums text-slate-900">{cl.scorePct}%</span>
                    </div>
                    <div className="font-semibold text-slate-900 leading-snug">{cl.title}</div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          cl.scorePct >= 90 ? 'bg-emerald-600' : cl.scorePct >= 60 ? 'bg-amber-500' : 'bg-red-600'
                        }`}
                        style={{ width: `${Math.max(4, cl.scorePct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500 leading-snug flex items-center justify-between gap-1">
                      <span className="truncate">{cl.detail}</span>
                      <ArrowRight className="w-3 h-3 text-sky-700 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {auditReadiness.map((item) => {
              const targetModule: ModuleId =
                item.id === 'cal_stickers' || item.id === 'zero_overdue_cal'
                  ? 'calibration'
                  : item.id === 'ppm_rate'
                    ? 'pm'
                    : item.id === 'daily_checklists_3m'
                      ? 'assets'
                      : item.id === 'rca_gt_2'
                        ? 'complaints'
                        : item.id === 'staff_training_linked'
                          ? 'stafftraining'
                          : 'inventory';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(targetModule)}
                  className="w-full text-left p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className={`w-5 h-5 mt-0.5 shrink-0 ${item.passed ? 'text-emerald-600' : 'text-slate-300'}`}
                    />
                    <div>
                      <div className="text-sm font-medium text-slate-900">{item.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      item.passed ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {item.passed ? 'Compliant' : 'Pending'}
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs">
            <h3 className="font-semibold text-slate-900">Physical Floor Audit Attestations</h3>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(state.manualAuditChecks.sticker_physical_verified)}
                onChange={() => toggleManualAuditCheck('sticker_physical_verified')}
              />
              <span>Physical calibration stickers visually verified on active clinical equipment</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(state.manualAuditChecks.daily_checklist_3m_archived)}
                onChange={() => toggleManualAuditCheck('daily_checklist_3m_archived')}
              />
              <span>Last 3 months minimum signed clinical daily checklists reconciled with CMMS archive</span>
            </label>
          </div>
        </div>
      )}

      {/* TAB 2: IMMUTABLE SHA-256 AUDIT LEDGER */}
      {tab === 'ledger' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0B7CB8]" />
                21 CFR Part 11 · Tamper-Evident SHA-256 Hash-Chained Audit Ledger
              </div>
              <p>
                Every asset registration, CAPA closure, calibration certificate, safety check, and cloud sync is cryptographically chained to the previous entry hash.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs font-semibold text-emerald-700">
                {state.auditLogs.length} Immutable Entries
              </span>
              <button
                type="button"
                onClick={() => setChainVerification(verifyAuditLedgerChain())}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Verify Hash Chain Integrity
              </button>
            </div>
          </div>

          {chainVerification && (
            <div
              className={`rounded-xl border p-4 text-xs font-medium flex items-center justify-between gap-3 ${
                chainVerification.valid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <span>{chainVerification.message}</span>
              <button
                type="button"
                onClick={() => setChainVerification(null)}
                className="text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {state.auditLogs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
              No audit events logged yet. Register equipment, close a CAPA work order, or log a safety certificate to begin the cryptographic chain.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Seq</th>
                      <th className="py-3.5 px-4 font-semibold">Timestamp</th>
                      <th className="py-3.5 px-4 font-semibold">Actor</th>
                      <th className="py-3.5 px-4 font-semibold">Event &amp; Ref</th>
                      <th className="py-3.5 px-4 font-semibold">Summary</th>
                      <th className="py-3.5 px-4 font-semibold">SHA-256 Chain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold tabular-nums text-slate-900">#{log.seq}</td>
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {log.timestamp.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{log.actorName}</div>
                          <div className="text-[11px] text-slate-500">{log.actorEmail}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0B7CB8]">{log.actionType}</div>
                          <div className="font-mono text-[11px] text-slate-500">{log.entityRef}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-md">{log.summary}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-emerald-700 whitespace-nowrap" title={`Prev: ${log.prevHash}\nCurr: ${log.entryHash}`}>
                          {log.entryHash.slice(0, 14)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INCIDENT & NEAR-MISS */}
      {tab === 'incidents' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Incident & Near-Miss Reporting Log
              </div>
              <p>
                Linked to Adverse Event Reporting System · Reported to Risk Management Committee · RCA filed · Retained 5 years.
              </p>
            </div>
            <button
              onClick={() => setShowIncForm((s) => !s)}
              disabled={state.equipments.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Report Incident / Near-Miss
            </button>
          </div>

          {showIncForm && state.equipments.length > 0 && (
            <form onSubmit={handleAddIncident} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <select
                  value={incForm.equipmentId || state.equipments[0]?.id}
                  onChange={(e) => setIncForm({ ...incForm, equipmentId: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {state.equipments.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.assetTag} · {v.name} ({v.department})
                    </option>
                  ))}
                </select>
                <select
                  value={incForm.category}
                  onChange={(e) => setIncForm({ ...incForm, category: e.target.value as IncidentReport['category'] })}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Near-Miss (Silent Alarm / Fault)">Near-Miss (e.g. Silent Alarm / Fault)</option>
                  <option value="Adverse Event (Patient Harm)">Adverse Event (Patient Harm)</option>
                  <option value="Equipment Malfunction">Equipment Malfunction</option>
                </select>
                <input
                  required
                  placeholder="Reported by (Name & Role)"
                  value={incForm.reportedBy}
                  onChange={(e) => setIncForm({ ...incForm, reportedBy: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <textarea
                required
                rows={2}
                placeholder="Incident or near-miss description..."
                value={incForm.description}
                onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  placeholder="Immediate clinical / safety action taken"
                  value={incForm.immediateAction}
                  onChange={(e) => setIncForm({ ...incForm, immediateAction: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  placeholder="RCA Findings (if completed)"
                  value={incForm.rcaFindings}
                  onChange={(e) => setIncForm({ ...incForm, rcaFindings: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowIncForm(false)} className="px-3 py-2 text-slate-600">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
                  Submit to Risk Management Committee
                </button>
              </div>
            </form>
          )}

          {state.incidents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
              No incidents or near-misses reported.
            </div>
          ) : (
            <div className="space-y-4">
              {state.incidents.map((inc) => (
                <div key={inc.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="font-mono text-slate-500">
                        {inc.incidentCode} · {inc.incidentDate} · Risk Committee Ref: {inc.riskCommitteeRef} · Retain until {inc.retentionUntil}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                        {inc.assetTag} ({inc.equipmentName} · {inc.department}) — {inc.category}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-emerald-700">RCA: {inc.rcaStatus}</span>
                      {inc.rcaStatus !== 'Filed' && (
                        <button
                          onClick={() => updateIncidentRca(inc.id, 'Filed', inc.rcaFindings, inc.preventiveAction)}
                          className="px-2.5 py-1 bg-sky-50 text-sky-800 hover:bg-sky-100 font-semibold rounded-md"
                        >
                          Mark RCA Filed
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-slate-800"><span className="font-semibold">Event:</span> {inc.description}</p>
                  <p className="text-slate-700"><span className="font-semibold">Immediate Action:</span> {inc.immediateAction}</p>
                  <p className="text-slate-700"><span className="font-semibold">RCA & Preventive Action:</span> {inc.rcaFindings} · {inc.preventiveAction}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EHC REGISTRY */}
      {tab === 'ehc' && (
        state.equipments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
            No equipment registered yet. Add equipment in Asset Master to generate Equipment History Cards.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {state.equipments.map((v) => (
              <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 text-xs">
                <div>
                  <div className="font-mono font-bold text-slate-900">{v.assetTag}</div>
                  <div className="text-slate-700 font-medium mt-1">{v.name}</div>
                  <div className="text-slate-500 mt-0.5">{v.equipmentType} · {v.department}</div>
                </div>
                <button
                  onClick={() => openEhcModal(v.id)}
                  className="w-full py-2 px-3 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold rounded-lg transition-colors"
                >
                  Open Consolidated EHC
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {showBinder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl">
            <div className="px-6 py-4 bg-[#0B1324] text-white flex items-center justify-between gap-4 no-print">
              <div>
                <h3 className="font-display font-bold text-base">Executive Accreditation Compliance Binder</h3>
                <p className="text-[11px] text-slate-300">
                  {state.hospitalName} · Readiness {overallReadinessPct}% · Generated {new Date().toISOString().slice(0, 10)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B7CB8] hover:bg-[#09699C] text-xs font-semibold text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save Binder PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowBinder(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close binder"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 text-xs text-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-base font-bold text-slate-900">{state.hospitalName}</div>
                  <div className="text-slate-500">
                    NABH 2023 · JCI FMS · TJC · IEC 60601-1 · FDA 21 CFR Part 11 Summary Dossier
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-xl font-bold text-emerald-700">{overallReadinessPct}% Ready</div>
                  <div className="text-[11px] text-slate-500">{passedCount}/{auditReadiness.length} criteria verified</div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">1. Standard Clause Mapping</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {complianceClauses.map((cl) => (
                    <div key={cl.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                      <div className="font-mono text-[11px] font-bold text-[#0B7CB8]">{cl.standard} · {cl.clauseCode}</div>
                      <div className="font-semibold text-slate-900">{cl.scorePct}% · {cl.status}</div>
                      <div className="text-[11px] text-slate-600">{cl.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">2. Calibration &amp; Safety Exceptions</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border border-slate-200">
                    <div className="font-semibold text-slate-900">Overdue / Expiring Calibrations</div>
                    <div className="font-mono text-amber-700 mt-1">
                      {state.calibrations.filter((c) => c.status !== 'Valid').length} flagged calibration record(s)
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200">
                    <div className="font-semibold text-slate-900">Safety Holds (IEC 60601-1)</div>
                    <div className="font-mono text-red-700 mt-1">
                      {state.safetyCertificates.filter((s) => s.result !== 'Pass').length} quarantined safety hold(s)
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">3. Latest Immutable Audit Chain Hashes</h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {state.auditLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span>#{log.seq} · {log.actionType} · {log.entityRef}</span>
                      <span className="text-emerald-700">{log.entryHash.slice(0, 20)}...</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
