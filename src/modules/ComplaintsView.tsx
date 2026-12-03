import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileCheck2, Lock, Paperclip, Plus, ShieldCheck } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

export const ComplaintsView: React.FC = () => {
  const {
    state,
    authToken,
    addBreakdown,
    closeWorkOrderWithCapa,
    markCapaEffectivenessVerified,
    getEquipmentMtbf,
    openEhcModal,
  } = useCmms();
  const [showNew, setShowNew] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [capaError, setCapaError] = useState('');
  const [capaSubmitting, setCapaSubmitting] = useState(false);

  const activeEquipments = state.equipments.filter((v) => v.status !== 'Condemned');

  const defaultEffDate = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

  const [newForm, setNewForm] = useState({
    equipmentId: activeEquipments[0]?.id ?? '',
    natureOfFault: '',
    reportedBy: '',
    criticality: 'Critical' as 'Critical' | 'High' | 'Medium' | 'Low',
    partName: '',
    partNumber: '',
    partCost: 0,
    engineerName: '',
    engineerEmpId: '',
  });

  const [resolveForm, setResolveForm] = useState({
    downtimeHours: 1.5,
    rcaSummary: '',
    correctiveAction: '',
    verificationTestResult: 'Post-repair functional & IEC 60601-1 safety verification PASS',
    engineerName: '',
    engineerEmpId: '',
    why1: '',
    why2: '',
    why3: '',
    why4: '',
    why5: '',
    effectivenessVerificationDate: defaultEffDate,
  });

  const handleLogBreakdown = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = newForm.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((v) => v.id === targetId);
    if (!eq || !newForm.natureOfFault.trim()) return;
    const nowIso = new Date().toISOString().slice(0, 16);
    const code = `CMP-${new Date().getFullYear()}-${String(state.breakdowns.length + 1).padStart(4, '0')}`;
    addBreakdown({
      complaintCode: code,
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      complaintAt: nowIso,
      natureOfFault: newForm.natureOfFault.trim(),
      reportedBy: newForm.reportedBy.trim() || 'Clinical Staff',
      downtimeStart: nowIso,
      downtimeEnd: '',
      downtimeHours: 0,
      rcaSummary: 'Investigation in progress',
      correctiveAction: 'Unit tagged and moved to BME repair bay.',
      sparePartsUsed:
        newForm.partName.trim()
          ? [{ partName: newForm.partName.trim(), partNumber: newForm.partNumber.trim() || 'OEM', qty: 1, cost: newForm.partCost }]
          : [],
      returnedToServiceAt: '',
      verificationTestResult: 'Pending repair & verification',
      engineerName: newForm.engineerName.trim() || 'Duty BME',
      engineerEmpId: newForm.engineerEmpId.trim() || 'BME-01',
      status: 'In Progress',
      criticality: newForm.criticality,
      escalationLevel: newForm.criticality === 'Critical' ? 2 : 1,
    });
    setShowNew(false);
    setNewForm((f) => ({ ...f, natureOfFault: '', partName: '', partNumber: '', partCost: 0 }));
  };

  const handleDownloadAttachment = async (objectKey: string, fileName?: string) => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/cloud/r2-object?key=${encodeURIComponent(objectKey)}`, { headers });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'fault-evidence';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore transient download failures
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setCapaError('');
    const nowIso = new Date().toISOString().slice(0, 16);
    const fiveWhys = [resolveForm.why1, resolveForm.why2, resolveForm.why3, resolveForm.why4, resolveForm.why5]
      .map((w) => w.trim())
      .filter((w) => w.length >= 3);
    if (fiveWhys.length < 5) {
      setCapaError('Complete all 5 Whys (minimum 3 characters each) before closing this work order.');
      return;
    }
    setCapaSubmitting(true);

    const result = await closeWorkOrderWithCapa(id, {
      downtimeEnd: nowIso,
      downtimeHours: resolveForm.downtimeHours,
      rcaSummary: resolveForm.rcaSummary,
      correctiveAction: resolveForm.correctiveAction,
      returnedToServiceAt: nowIso,
      verificationTestResult: resolveForm.verificationTestResult,
      engineerName: resolveForm.engineerName,
      engineerEmpId: resolveForm.engineerEmpId,
      fiveWhys,
      effectivenessVerificationDate: resolveForm.effectivenessVerificationDate,
    });
    setCapaSubmitting(false);

    if (!result.ok) {
      setCapaError(result.error || 'CAPA closure validation failed.');
      return;
    }

    setResolvingId(null);
    setResolveForm((prev) => ({
      ...prev,
      rcaSummary: '',
      correctiveAction: '',
      why1: '',
      why2: '',
      why3: '',
      why4: '',
      why5: '',
    }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Downtime Tracking, MTBF Reliability Metrics & Root Cause Analysis (RCA) for Repeated Failures (&gt;2)
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Breakdown & Corrective Maintenance Log
          </h2>
        </div>
        <button
          onClick={() => setShowNew((s) => !s)}
          disabled={activeEquipments.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Breakdown
        </button>
      </div>

      {showNew && activeEquipments.length > 0 && (
        <form onSubmit={handleLogBreakdown} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">New Breakdown Entry</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Equipment Asset</label>
              <select
                value={newForm.equipmentId || activeEquipments[0]?.id}
                onChange={(e) => setNewForm({ ...newForm, equipmentId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {activeEquipments.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.assetTag} · {v.name} ({v.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Reported By *</label>
              <input
                required
                placeholder="Nurse / Doctor / Technician"
                value={newForm.reportedBy}
                onChange={(e) => setNewForm({ ...newForm, reportedBy: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Criticality</label>
              <select
                value={newForm.criticality}
                onChange={(e) => setNewForm({ ...newForm, criticality: e.target.value as 'Critical' | 'High' | 'Medium' | 'Low' })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Assigned Engineer & Emp ID</label>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Engineer Name"
                  value={newForm.engineerName}
                  onChange={(e) => setNewForm({ ...newForm, engineerName: e.target.value })}
                  className="flex-1 px-2.5 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  required
                  placeholder="ID"
                  value={newForm.engineerEmpId}
                  onChange={(e) => setNewForm({ ...newForm, engineerEmpId: e.target.value })}
                  className="w-24 px-2.5 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block font-medium text-slate-700 mb-1.5">Nature of Fault *</label>
              <input
                required
                placeholder="Detailed description of equipment fault..."
                value={newForm.natureOfFault}
                onChange={(e) => setNewForm({ ...newForm, natureOfFault: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Spare Part (Optional)</label>
              <input
                placeholder="Part name"
                value={newForm.partName}
                onChange={(e) => setNewForm({ ...newForm, partName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Spare Cost (₹)</label>
              <input
                type="number"
                value={newForm.partCost}
                onChange={(e) => setNewForm({ ...newForm, partCost: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-3 py-2 text-slate-600">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
              Create Breakdown Log
            </button>
          </div>
        </form>
      )}

      {/* Per-Equipment MTBF Overview */}
      {activeEquipments.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900">Mean Time Between Failures (MTBF) per Equipment</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Tracks Mean Time Between Failures (MTBF) and flags equipment exceeding 2 failure occurrences for formal Root Cause Analysis.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeEquipments.map((v) => {
              const { mtbfHours, failureCount, needsFormalRca } = getEquipmentMtbf(v.id);
              return (
                <div key={v.id} className="border border-slate-200 rounded-lg p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900">{v.assetTag}</span>
                    <button onClick={() => openEhcModal(v.id)} className="text-sky-700 hover:underline font-medium">
                      EHC
                    </button>
                  </div>
                  <div className="text-slate-600 truncate">{v.name} · {v.department}</div>
                  <div className="pt-1 flex items-center justify-between font-mono tabular-nums">
                    <span className="font-bold text-slate-900">MTBF: {mtbfHours.toLocaleString()} hrs</span>
                    <span className={needsFormalRca ? 'text-amber-700 font-semibold' : 'text-slate-500'}>
                      {failureCount} fault(s)
                    </span>
                  </div>
                  {needsFormalRca && (
                    <div className="text-[11px] text-amber-800 font-medium pt-0.5 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      &gt;2 Failures: Formal RCA Required
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Breakdown List */}
      {state.breakdowns.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No breakdown complaints logged yet</p>
          <p className="text-xs text-slate-500">
            {activeEquipments.length === 0
              ? 'Register equipment in Asset Master before logging a complaint.'
              : 'Click "Log Breakdown" to record complaint timestamp, downtime, RCA, spares, and engineer verification.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {state.breakdowns.map((b) => {
            const spareCost = b.sparePartsUsed.reduce((s, p) => s + p.cost * p.qty, 0);
            return (
              <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="font-mono text-slate-500">
                      {b.complaintCode} · {b.complaintAt.replace('T', ' ')} · Reported by {b.reportedBy}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                      {b.assetTag} ({b.equipmentName} · {b.department}) — {b.natureOfFault}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`font-semibold ${b.status === 'Resolved' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {b.status}
                    </span>
                    {b.status !== 'Resolved' && (
                      <button
                        onClick={() => setResolvingId(resolvingId === b.id ? null : b.id)}
                        className="px-3 py-1.5 bg-[#0B7CB8] hover:bg-[#09699C] text-white font-semibold rounded-lg"
                      >
                        Resolve & Return to Service
                      </button>
                    )}
                    <button
                      onClick={() => openEhcModal(b.equipmentId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      EHC
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <div className="text-slate-500">Downtime Period</div>
                    <div className="font-mono text-slate-900 mt-0.5 tabular-nums">
                      {b.downtimeStart.replace('T', ' ')} → {b.downtimeEnd ? b.downtimeEnd.replace('T', ' ') : 'Ongoing'} ({b.downtimeHours} hrs)
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Root Cause Analysis</div>
                    <div className="text-slate-800 mt-0.5">{b.rcaSummary}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Corrective Action & Spares</div>
                    <div className="text-slate-800 mt-0.5">{b.correctiveAction}</div>
                    {b.sparePartsUsed.length > 0 && (
                      <div className="font-mono text-[11px] text-slate-600 mt-1">
                        {b.sparePartsUsed.map((sp) => `${sp.partName} (${sp.partNumber})`).join(', ')} · ₹{spareCost.toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-slate-500">Returned & Verified</div>
                    <div className="text-slate-800 mt-0.5">
                      {b.returnedToServiceAt ? (
                        <span className="text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {b.returnedToServiceAt.replace('T', ' ')}
                        </span>
                      ) : (
                        'Under Repair'
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{b.verificationTestResult}</div>
                    <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                      Signed: {b.engineerName} ({b.engineerEmpId})
                    </div>
                    {b.attachmentKey && (
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(b.attachmentKey!, b.attachmentName)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        <Paperclip className="w-3 h-3" />
                        <span>{b.attachmentName || 'Evidence'}</span>
                        <Download className="w-3 h-3" />
                      </button>
                    )}
                    {b.auditHash && (
                      <div className="font-mono text-[10px] text-emerald-700 mt-1 flex items-center gap-1" title={b.auditHash}>
                        <Lock className="w-3 h-3 shrink-0" />
                        SHA-256: {b.auditHash.slice(0, 14)}...
                      </div>
                    )}
                  </div>
                </div>

                {b.status === 'Resolved' && ((b.fiveWhys && b.fiveWhys.length > 0) || b.effectivenessVerificationDate) && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#0B7CB8]" />
                        CAPA 5-Whys Chain ({b.fiveWhys?.length || 0} steps)
                        {b.effectivenessVerificationDate ? ` · Effectiveness Due ${b.effectivenessVerificationDate}` : ''}
                      </div>
                      {b.fiveWhys && b.fiveWhys.length > 0 && (
                        <div className="text-[11px] text-slate-600">
                          {b.fiveWhys.map((w, idx) => `${idx + 1}) ${w}`).join(' → ')}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0">
                      {b.effectivenessStatus === 'Verified Effective' ? (
                        <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Effectiveness Verified
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => markCapaEffectivenessVerified(b.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold cursor-pointer"
                        >
                          Verify 30-Day Effectiveness
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {resolvingId === b.id && (
                  <form onSubmit={(e) => handleResolveSubmit(e, b.id)} className="border-t border-slate-200 pt-4 mt-2 space-y-4 bg-slate-50/70 p-4 rounded-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#0B7CB8]" />
                        Enforced 5-Whys CAPA &amp; Effectiveness Closure Gate
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        All 5 Whys + 30-day Verification required for Life-Support / High-Risk / Diagnostic assets
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="number"
                        step="0.5"
                        required
                        placeholder="Downtime Hours"
                        value={resolveForm.downtimeHours}
                        onChange={(e) => setResolveForm({ ...resolveForm, downtimeHours: Number(e.target.value) })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                      />
                      <input
                        required
                        placeholder="Engineer Name *"
                        value={resolveForm.engineerName}
                        onChange={(e) => setResolveForm({ ...resolveForm, engineerName: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Employee ID *"
                        value={resolveForm.engineerEmpId}
                        onChange={(e) => setResolveForm({ ...resolveForm, engineerEmpId: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                      />
                      <div>
                        <input
                          type="date"
                          required
                          title="30-Day Effectiveness Verification Date"
                          value={resolveForm.effectivenessVerificationDate}
                          onChange={(e) =>
                            setResolveForm({ ...resolveForm, effectivenessVerificationDate: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        required
                        placeholder="Root Cause Summary (RCA) *"
                        value={resolveForm.rcaSummary}
                        onChange={(e) => setResolveForm({ ...resolveForm, rcaSummary: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Corrective Action Taken *"
                        value={resolveForm.correctiveAction}
                        onChange={(e) => setResolveForm({ ...resolveForm, correctiveAction: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Post-repair Verification Test Result *"
                        value={resolveForm.verificationTestResult}
                        onChange={(e) => setResolveForm({ ...resolveForm, verificationTestResult: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      <input
                        required
                        placeholder="Why 1 (Symptom cause) *"
                        value={resolveForm.why1}
                        onChange={(e) => setResolveForm({ ...resolveForm, why1: e.target.value })}
                        className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Why 2 (Direct mechanism) *"
                        value={resolveForm.why2}
                        onChange={(e) => setResolveForm({ ...resolveForm, why2: e.target.value })}
                        className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Why 3 (Systemic factor) *"
                        value={resolveForm.why3}
                        onChange={(e) => setResolveForm({ ...resolveForm, why3: e.target.value })}
                        className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Why 4 (Process gap) *"
                        value={resolveForm.why4}
                        onChange={(e) => setResolveForm({ ...resolveForm, why4: e.target.value })}
                        className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        required
                        placeholder="Why 5 (Root CAPA) *"
                        value={resolveForm.why5}
                        onChange={(e) => setResolveForm({ ...resolveForm, why5: e.target.value })}
                        className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>

                    {capaError && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 font-medium">
                        {capaError}
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setResolvingId(null)} className="px-3 py-1.5 text-slate-600 cursor-pointer">
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={capaSubmitting}
                        className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        {capaSubmitting ? 'Verifying CAPA Gate...' : 'Verify CAPA & Return to Service'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
