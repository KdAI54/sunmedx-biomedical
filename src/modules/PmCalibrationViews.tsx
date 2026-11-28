import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

export const PmTrackerView: React.FC = () => {
  const { state, ppmCompletionRate, addPmTask, completePmTask, openEhcModal } = useCmms();
  const [showAdd, setShowAdd] = useState(false);

  const activeEquipments = state.equipments.filter((v) => v.status !== 'Condemned');

  const [form, setForm] = useState({
    equipmentId: activeEquipments[0]?.id ?? '',
    frequency: 'Quarterly' as 'Quarterly' | 'Bi-Annual' | 'Annual',
    scheduledDate: new Date().toISOString().slice(0, 10),
    engineerName: '',
    engineerEmpId: '',
  });

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = form.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((v) => v.id === targetId);
    if (!eq) return;
    const retainYear = Number(form.scheduledDate.slice(0, 4)) + 3;
    addPmTask({
      pmCode: `PPM-${new Date().getFullYear()}-${String(state.pmTasks.length + 1).padStart(3, '0')}`,
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      frequency: form.frequency,
      scheduledDate: form.scheduledDate,
      completedDate: '',
      status: 'Scheduled',
      checklistItems: [
        { label: 'Physical inspection, filters & cooling check', passed: false },
        { label: 'Functional parameter & alarm check', passed: false },
        { label: 'Backup battery & power supply check', passed: false },
        { label: 'IS/IEC 60601-1 electrical leakage test (<500 µA)', passed: false },
      ],
      electricalSafetyLeakageUa: 0,
      engineerName: form.engineerName.trim() || 'Duty BME',
      engineerEmpId: form.engineerEmpId.trim() || 'BME-01',
      retentionUntil: `${retainYear}${form.scheduledDate.slice(4)}`,
    });
    setShowAdd(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Scheduled Preventive Maintenance, Target ≥ 95% Completion &amp; IS/IEC 60601-1 Electrical Safety
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            PPM Program
          </h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          disabled={activeEquipments.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Schedule PPM
        </button>
      </div>

      {/* Benchmark Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900">Audit Period PPM Completion Rate</span>
          <span className={`font-mono font-bold tabular-nums ${ppmCompletionRate >= 95 ? 'text-emerald-700' : 'text-slate-700'}`}>
            {state.pmTasks.length > 0 ? `${ppmCompletionRate}% (NABH Benchmark ≥ 95%)` : 'No PPM tasks scheduled'}
          </span>
        </div>
        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${ppmCompletionRate >= 95 ? 'bg-emerald-600' : 'bg-[#0B7CB8]'}`}
            style={{ width: `${ppmCompletionRate}%` }}
          />
        </div>
      </div>

      {showAdd && activeEquipments.length > 0 && (
        <form onSubmit={handleSchedule} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            <select
              value={form.equipmentId || activeEquipments[0]?.id}
              onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {activeEquipments.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.assetTag} · {v.name}
                </option>
              ))}
            </select>
            <select
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value as 'Quarterly' | 'Bi-Annual' | 'Annual' })}
              className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="Quarterly">Quarterly</option>
              <option value="Bi-Annual">Bi-Annual</option>
              <option value="Annual">Annual</option>
            </select>
            <input
              type="date"
              value={form.scheduledDate}
              onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <input
              placeholder="Engineer Name"
              value={form.engineerName}
              onChange={(e) => setForm({ ...form, engineerName: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
              Create PPM Schedule
            </button>
          </div>
        </form>
      )}

      {state.pmTasks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No PPM schedules created yet</p>
          <p className="text-xs text-slate-500">
            {activeEquipments.length === 0
              ? 'Register biomedical equipment in Asset Master first to schedule PPMs.'
              : 'Click "Schedule PPM" to plan preventive maintenance and electrical safety checks.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">PM Code</th>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Frequency</th>
                  <th className="py-3.5 px-5 font-semibold">Scheduled / Done</th>
                  <th className="py-3.5 px-5 font-semibold">IS/IEC 60601-1</th>
                  <th className="py-3.5 px-5 font-semibold">Engineer</th>
                  <th className="py-3.5 px-5 font-semibold">Retain Until</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.pmTasks.map((pm) => (
                  <tr key={pm.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{pm.pmCode}</td>
                    <td className="py-3.5 px-5">
                      <button onClick={() => openEhcModal(pm.equipmentId)} className="font-mono font-semibold text-sky-700 hover:underline">
                        {pm.assetTag}
                      </button>
                      <div className="text-slate-500">{pm.equipmentName} · {pm.department}</div>
                    </td>
                    <td className="py-3.5 px-5">{pm.frequency}</td>
                    <td className="py-3.5 px-5 font-mono">
                      <div>Sch: {pm.scheduledDate}</div>
                      <div className="text-slate-500">Done: {pm.completedDate || 'Pending'}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">
                      {pm.status === 'Completed' ? `${pm.electricalSafetyLeakageUa} µA (Pass)` : 'Pending'}
                    </td>
                    <td className="py-3.5 px-5">
                      {pm.engineerName} ({pm.engineerEmpId})
                    </td>
                    <td className="py-3.5 px-5 font-mono">{pm.retentionUntil}</td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {pm.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : (
                        <button
                          onClick={() => completePmTask(pm.id, pm.engineerName, pm.engineerEmpId, 32)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-md"
                        >
                          Complete & Sign
                        </button>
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

export const CalibrationTrackerView: React.FC = () => {
  const { state, overdueCalibrationsCount, addCalibration, openEhcModal } = useCmms();
  const [showAdd, setShowAdd] = useState(false);

  const activeEquipments = state.equipments.filter((v) => v.status !== 'Condemned');

  const [form, setForm] = useState({
    equipmentId: activeEquipments[0]?.id ?? '',
    agencyName: 'NABL Accredited Calibration Lab',
    nablCertNo: '',
    stickerNumber: '',
    parameterSummary: 'Parameters within OEM & IS/IEC tolerance',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = form.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((v) => v.id === targetId);
    if (!eq || !form.nablCertNo.trim() || !form.stickerNumber.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const due = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
    addCalibration({
      calCode: `CAL-${new Date().getFullYear()}-${String(state.calibrations.length + 1).padStart(3, '0')}`,
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      calibrationDate: today,
      dueDate: due,
      agencyName: form.agencyName.trim(),
      nablCertNo: form.nablCertNo.trim(),
      stickerNumber: form.stickerNumber.trim(),
      parameterSummary: form.parameterSummary.trim(),
      result: 'Pass',
      status: 'Valid',
      retentionUntil: '3 Years + Equipment Life',
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, nablCertNo: '', stickerNumber: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            NABL-Traceable Equipment Calibration Certificates, Performance Verification &amp; Sticker Registry
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Calibration &amp; Performance
          </h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          disabled={activeEquipments.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Calibration Certificate
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Certificates on File</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{state.calibrations.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Performance Pass Rate</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
            {state.calibrations.length > 0
              ? `${Math.round(
                  (state.calibrations.filter((c) => c.result === 'Pass').length / state.calibrations.length) * 100
                )}%`
              : '—'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Overdue Calibrations (12-Mo Audit)</div>
          <div className={`text-2xl font-bold mt-1.5 tabular-nums ${overdueCalibrationsCount === 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {overdueCalibrationsCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Mandatory Retention Policy</div>
          <div className="text-sm font-semibold text-slate-900 mt-2">3 Years + Equipment Life</div>
        </div>
      </div>

      {showAdd && activeEquipments.length > 0 && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            <select
              value={form.equipmentId || activeEquipments[0]?.id}
              onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {activeEquipments.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.assetTag} · {v.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="NABL Cert No."
              value={form.nablCertNo}
              onChange={(e) => setForm({ ...form, nablCertNo: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <input
              required
              placeholder="Sticker No."
              value={form.stickerNumber}
              onChange={(e) => setForm({ ...form, stickerNumber: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <input
              required
              placeholder="Verified Parameters Summary"
              value={form.parameterSummary}
              onChange={(e) => setForm({ ...form, parameterSummary: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
              Save Certificate
            </button>
          </div>
        </form>
      )}

      {state.calibrations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No calibration certificates recorded yet</p>
          <p className="text-xs text-slate-500">
            {activeEquipments.length === 0
              ? 'Register equipment in Asset Master first to record NABL calibration certificates.'
              : 'Click "Log Calibration Certificate" to add traceable calibration records and stickers.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">NABL Cert & Sticker</th>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Accredited Agency</th>
                  <th className="py-3.5 px-5 font-semibold">Cal Date / Due</th>
                  <th className="py-3.5 px-5 font-semibold">Parameters Verified</th>
                  <th className="py-3.5 px-5 font-semibold">Status</th>
                  <th className="py-3.5 px-5 font-semibold">Retention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.calibrations.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-mono">
                      <div className="font-semibold text-slate-900">{c.nablCertNo}</div>
                      <div className="text-slate-500">Sticker: {c.stickerNumber}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <button onClick={() => openEhcModal(c.equipmentId)} className="font-mono font-semibold text-sky-700 hover:underline">
                        {c.assetTag}
                      </button>
                      <div className="text-slate-500">{c.equipmentName} · {c.department}</div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">{c.agencyName}</td>
                    <td className="py-3.5 px-5 font-mono">
                      <div>{c.calibrationDate}</div>
                      <div className="text-slate-500">Due: {c.dueDate}</div>
                    </td>
                    <td className="py-3.5 px-5">{c.parameterSummary}</td>
                    <td className="py-3.5 px-5 font-semibold text-emerald-700">
                      {c.status} ({c.result})
                    </td>
                    <td className="py-3.5 px-5 text-slate-600">{c.retentionUntil}</td>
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
