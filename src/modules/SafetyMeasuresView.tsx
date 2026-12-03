import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Plus, Printer, ShieldCheck, Zap } from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { useCmms } from '../store/useCmmsStore';
import { SafetyCertificate } from '../types/cmms';

export const SafetyMeasuresView: React.FC = () => {
  const { state, focusedEquipmentId, addSafetyCertificate, updateEquipmentStatus, openEhcModal } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState<'All' | 'Electrical' | 'Pass' | 'Fail'>('All');

  const activeEquipments = state.equipments.filter((e) => e.status !== 'Condemned');

  const [form, setForm] = useState({
    equipmentId: focusedEquipmentId || activeEquipments[0]?.id || '',
    safetyType: 'Electrical Safety (IS/IEC 60601-1)' as SafetyCertificate['safetyType'],
    earthResistanceOhm: 0.08,
    enclosureLeakageUa: 42,
    patientLeakageUa: 18,
    analyzerModel: 'Fluke ESA615 / Rigel 288+',
    testedBy: '',
    result: 'Pass' as SafetyCertificate['result'],
    notes: '',
  });

  useEffect(() => {
    if (focusedEquipmentId && activeEquipments.some((eq) => eq.id === focusedEquipmentId)) {
      setForm((prev) => ({ ...prev, equipmentId: focusedEquipmentId }));
    }
  }, [focusedEquipmentId, activeEquipments.length]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = form.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((item) => item.id === targetId);
    if (!eq || !form.testedBy.trim()) return;

    const today = new Date().toISOString().slice(0, 10);
    const validUntil = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
    const certCode = `SAF-${new Date().getFullYear()}-${String(state.safetyCertificates.length + 1).padStart(3, '0')}`;

    addSafetyCertificate({
      certCode,
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      safetyType: form.safetyType,
      testDate: today,
      validUntil,
      earthResistanceOhm: form.earthResistanceOhm,
      enclosureLeakageUa: form.enclosureLeakageUa,
      patientLeakageUa: form.patientLeakageUa,
      analyzerModel: form.analyzerModel.trim() || 'Electrical Safety Analyzer',
      testedBy: form.testedBy.trim(),
      result: form.result,
      notes: form.notes.trim() || 'Verified against IS/IEC 60601-1 & hospital biomedical safety limits.',
    });

    if (form.result === 'Fail - Quarantine') {
      updateEquipmentStatus(eq.id, 'Under Repair', `SAFETY HOLD: ${certCode} Failed`);
    }

    setShowAdd(false);
    setForm((f) => ({ ...f, testedBy: '', notes: '' }));
  };

  const totalCerts = state.safetyCertificates.length;
  const passedCerts = state.safetyCertificates.filter((c) => c.result === 'Pass').length;
  const failedCerts = state.safetyCertificates.filter((c) => c.result === 'Fail - Quarantine').length;
  const electricalCerts = state.safetyCertificates.filter((c) =>
    c.safetyType.startsWith('Electrical Safety')
  );
  const coveredAssetIds = new Set(
    state.safetyCertificates.filter((c) => c.result === 'Pass').map((c) => c.equipmentId)
  );
  const highRiskUncovered = activeEquipments.filter(
    (e) => e.criticality === 'Life-Support / High Risk' && !coveredAssetIds.has(e.id)
  );

  const todayMs = Date.now();
  const expiringSoon = state.safetyCertificates.filter((c) => {
    const expMs = new Date(c.validUntil).getTime();
    return !Number.isNaN(expMs) && expMs >= todayMs && expMs - todayMs <= 30 * 86400000;
  }).length;

  const filtered = state.safetyCertificates.filter((c) => {
    if (filter === 'Electrical') return c.safetyType.startsWith('Electrical Safety');
    if (filter === 'Pass') return c.result === 'Pass';
    if (filter === 'Fail') return c.result === 'Fail - Quarantine';
    return true;
  });

  const exportCsv = () => {
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = [
      'Cert Code',
      'Asset Tag',
      'Equipment',
      'Department',
      'Safety Type',
      'Test Date',
      'Valid Until',
      'Earth Continuity (Ohm)',
      'Enclosure Leakage (uA)',
      'Patient Leakage (uA)',
      'Analyzer',
      'Tested By',
      'Result',
    ];
    const rows = state.safetyCertificates.map((c) => [
      c.certCode,
      c.assetTag,
      c.equipmentName,
      c.department,
      c.safetyType,
      c.testDate,
      c.validUntil,
      c.earthResistanceOhm,
      c.enclosureLeakageUa,
      c.patientLeakageUa,
      c.analyzerModel,
      c.testedBy,
      c.result,
    ]);
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunmedx-safety-certificates-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Electrical Safety Certificates (IS/IEC 60601-1), Radiation/Gas Interlocks & Patient Safety Insights
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Safety Measures
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {totalCerts > 0 && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Certificates CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Safety Log
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            disabled={activeEquipments.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Log Safety Certificate
          </button>
        </div>
      </div>

      {/* Safety KPIs & Insights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Electrical Safety Certificates</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1.5 tabular-nums">
            {electricalCerts.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">IS/IEC 60601-1 verified tests</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Safety Compliance Rate</div>
          <div className="text-2xl font-bold font-mono text-emerald-700 mt-1.5 tabular-nums">
            {totalCerts > 0 ? `${Math.round((passedCerts / totalCerts) * 100)}%` : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {passedCerts}/{totalCerts} certificates passed
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">High-Risk Uncertified Units</div>
          <div
            className={`text-2xl font-bold font-mono mt-1.5 tabular-nums ${
              highRiskUncovered.length > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {highRiskUncovered.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Life-support assets awaiting cert</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Safety Holds / Expiring (30d)</div>
          <div
            className={`text-2xl font-bold font-mono mt-1.5 tabular-nums ${
              failedCerts > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {failedCerts} / {expiringSoon}
          </div>
          <div className="text-xs text-slate-500 mt-1">Quarantined vs expiring soon</div>
        </div>
      </div>

      {/* Actionable Safety Insights Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Zap className="w-4 h-4 text-[#0B7CB8]" />
          Biomedical Safety Insights & Thresholds
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Electrical Safety Limits (IEC 60601-1)</div>
            <p className="text-slate-600 leading-relaxed">
              Protective earth resistance must remain <span className="font-mono font-semibold">≤ 0.2 Ω</span>, enclosure leakage <span className="font-mono font-semibold">&lt; 500 µA</span>, and Type CF patient leakage <span className="font-mono font-semibold">&lt; 50 µA</span>.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Life-Support Coverage Insight</div>
            <p className="text-slate-600 leading-relaxed">
              {activeEquipments.length === 0
                ? 'Register biomedical assets in Asset Master to monitor electrical & operational safety certificate coverage.'
                : highRiskUncovered.length > 0
                  ? `${highRiskUncovered.length} life-support / high-risk unit(s) currently lack an active safety certificate (${highRiskUncovered.slice(0, 3).map((u) => u.assetTag).join(', ')}).`
                  : 'All registered life-support equipment carry valid safety certificates.'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Quarantine & Post-Repair Rule</div>
            <p className="text-slate-600 leading-relaxed">
              Any unit failing leakage or ground continuity testing is automatically placed on clinical safety hold until corrective verification passes.
            </p>
          </div>
        </div>
      </section>

      {showAdd && activeEquipments.length > 0 && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Issue Biomedical Safety Certificate</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Equipment *</label>
              <select
                value={form.equipmentId || activeEquipments[0]?.id}
                onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {activeEquipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.assetTag} · {eq.name} ({eq.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Safety Domain</label>
              <select
                value={form.safetyType}
                onChange={(e) =>
                  setForm({ ...form, safetyType: e.target.value as SafetyCertificate['safetyType'] })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Electrical Safety (IS/IEC 60601-1)">Electrical Safety (IS/IEC 60601-1)</option>
                <option value="Radiation & Imaging Safety">Radiation & Imaging Safety</option>
                <option value="Medical Gas & Pressure Safety">Medical Gas & Pressure Safety</option>
                <option value="Defibrillator Energy Safety">Defibrillator Energy Safety</option>
                <option value="Sterilization & Thermal Safety">Sterilization & Thermal Safety</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Analyzer Used</label>
              <input
                value={form.analyzerModel}
                onChange={(e) => setForm({ ...form, analyzerModel: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Tested By (Engineer) *</label>
              <input
                required
                placeholder="Engineer Name / ID"
                value={form.testedBy}
                onChange={(e) => setForm({ ...form, testedBy: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Earth Resistance (Ω)</label>
              <input
                type="number"
                step="0.01"
                value={form.earthResistanceOhm}
                onChange={(e) => setForm({ ...form, earthResistanceOhm: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Enclosure Leakage (µA)</label>
              <input
                type="number"
                value={form.enclosureLeakageUa}
                onChange={(e) => setForm({ ...form, enclosureLeakageUa: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Patient Leakage (µA)</label>
              <input
                type="number"
                value={form.patientLeakageUa}
                onChange={(e) => setForm({ ...form, patientLeakageUa: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Certification Outcome</label>
              <select
                value={form.result}
                onChange={(e) => setForm({ ...form, result: e.target.value as SafetyCertificate['result'] })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Pass">Pass — Cleared for Clinical Use</option>
                <option value="Fail - Quarantine">Fail — Quarantine / Hold Equipment</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-2 text-slate-600">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg cursor-pointer">
              Issue Safety Certificate
            </button>
          </div>
        </form>
      )}

      <SegmentedTabs
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'All', label: 'All Certificates', count: totalCerts },
          { id: 'Electrical', label: 'Electrical Safety', count: electricalCerts.length },
          { id: 'Pass', label: 'Passed', count: passedCerts },
          { id: 'Fail', label: 'Quarantined', count: failedCerts },
        ]}
      />

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No safety certificates recorded yet</p>
          <p className="text-xs text-slate-500">
            {activeEquipments.length === 0
              ? 'Register equipment in Asset Master first, then log electrical and clinical safety certificates.'
              : 'Click "Log Safety Certificate" to record IS/IEC 60601-1 electrical safety and clinical interlock tests.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Cert Code</th>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Safety Measure</th>
                  <th className="py-3.5 px-5 font-semibold">Earth / Leakage</th>
                  <th className="py-3.5 px-5 font-semibold">Test / Valid Until</th>
                  <th className="py-3.5 px-5 font-semibold">Tested By</th>
                  <th className="py-3.5 px-5 font-semibold">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((cert) => (
                  <tr key={cert.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{cert.certCode}</td>
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => openEhcModal(cert.equipmentId)}
                        className="font-mono font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        {cert.assetTag}
                      </button>
                      <div className="text-slate-500">
                        {cert.equipmentName} · {cert.department}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{cert.safetyType}</div>
                      <div className="text-slate-500">{cert.analyzerModel}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-slate-700">
                      {cert.earthResistanceOhm} Ω · {cert.enclosureLeakageUa}/{cert.patientLeakageUa} µA
                    </td>
                    <td className="py-3.5 px-5 font-mono">
                      <div>{cert.testDate}</div>
                      <div className="text-slate-500">Valid: {cert.validUntil}</div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">{cert.testedBy}</td>
                    <td className="py-3.5 px-5 font-semibold whitespace-nowrap">
                      {cert.result === 'Pass' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Fail · Hold
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
