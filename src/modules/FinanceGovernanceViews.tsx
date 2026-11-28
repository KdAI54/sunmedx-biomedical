import React, { useState } from 'react';
import { Check, Download, Plus, Printer, Target, X } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';
import { ApprovalItem, BudgetEntry } from '../types/cmms';

export const BudgetPlannerView: React.FC = () => {
  const { state, addBudgetEntry } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    head: 'Spares & Consumables' as BudgetEntry['head'],
    department: '',
    allocated: 0,
    spent: 0,
  });

  const totalAllocated = state.budgets.reduce((s, b) => s + b.allocated, 0);
  const totalSpent = state.budgets.reduce((s, b) => s + b.spent, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addBudgetEntry({
      fiscalYear: 'FY 2026-27',
      head: form.head,
      department: form.department.trim() || 'Hospital Wide',
      allocated: form.allocated,
      spent: form.spent,
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, department: '', allocated: 0, spent: 0 }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Biomedical CapEx, AMC/CMC, Calibration & Spares Budget</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Budget Planner</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Budget Line
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Allocated (FY 2026-27)</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1.5 tabular-nums">
            ₹{totalAllocated.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Utilized Spend</div>
          <div className="text-2xl font-bold font-mono text-sky-800 mt-1.5 tabular-nums">
            ₹{totalSpent.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Remaining Headroom</div>
          <div className="text-2xl font-bold font-mono text-emerald-700 mt-1.5 tabular-nums">
            ₹{(totalAllocated - totalSpent).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-5 gap-4 text-xs">
          <select
            value={form.head}
            onChange={(e) => setForm({ ...form, head: e.target.value as BudgetEntry['head'] })}
            className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            <option value="AMC / CMC Contracts">AMC / CMC Contracts</option>
            <option value="Spares & Consumables">Spares & Consumables</option>
            <option value="NABL Calibration">NABL Calibration</option>
            <option value="New Equipment CapEx">New Equipment CapEx</option>
          </select>
          <input
            required
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <input
            type="number"
            placeholder="Allocated ₹"
            value={form.allocated}
            onChange={(e) => setForm({ ...form, allocated: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <input
            type="number"
            placeholder="Spent ₹"
            value={form.spent}
            onChange={(e) => setForm({ ...form, spent: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Save Line
          </button>
        </form>
      )}

      {state.budgets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No budget lines added yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3.5 px-5 font-semibold">Budget Head</th>
                <th className="py-3.5 px-5 font-semibold">Department</th>
                <th className="py-3.5 px-5 font-semibold">Allocated</th>
                <th className="py-3.5 px-5 font-semibold">Spent</th>
                <th className="py-3.5 px-5 font-semibold">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.budgets.map((b) => {
                const pct = b.allocated > 0 ? Math.round((b.spent / b.allocated) * 100) : 0;
                return (
                  <tr key={b.id}>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{b.head}</td>
                    <td className="py-3.5 px-5 text-slate-700">{b.department}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">₹{b.allocated.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">₹{b.spent.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums font-semibold">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const KpiGeneratorView: React.FC = () => {
  const { state, ppmCompletionRate, overdueCalibrationsCount, fleetMtbfHours, auditReadiness } = useCmms();
  const [ppmTarget, setPpmTarget] = useState(95);
  const [mttrTarget, setMttrTarget] = useState(8);
  const [mtbfTarget, setMtbfTarget] = useState(5000);

  const totalDowntime = state.breakdowns.reduce((s, b) => s + b.downtimeHours, 0);
  const mttr = state.breakdowns.length > 0 ? Number((totalDowntime / state.breakdowns.length).toFixed(1)) : 0;
  const countersignedChecks = state.dailyChecklists.filter((d) => Boolean(d.unitInChargeCountersign)).length;
  const checklistReviewPct =
    state.dailyChecklists.length > 0 ? Math.round((countersignedChecks / state.dailyChecklists.length) * 100) : 0;
  const safetyPassedCount = state.safetyCertificates.filter((c) => c.result === 'Pass').length;
  const safetyPassPct =
    state.safetyCertificates.length > 0 ? Math.round((safetyPassedCount / state.safetyCertificates.length) * 100) : 0;

  const kpis = [
    {
      name: 'PPM Completion Rate (IM.2)',
      target: `≥ ${ppmTarget}%`,
      actual: state.pmTasks.length > 0 ? `${ppmCompletionRate}%` : '—',
      status: state.pmTasks.length === 0 ? 'No Data' : ppmCompletionRate >= ppmTarget ? 'On Target' : 'Below Target',
      insight:
        state.pmTasks.length === 0
          ? 'Schedule preventive tasks in PPM Program to start tracking.'
          : ppmCompletionRate >= ppmTarget
            ? `Exceeds target by ${ppmCompletionRate - ppmTarget} percentage points.`
            : `${ppmTarget - ppmCompletionRate}% gap remaining to reach benchmark.`,
    },
    {
      name: 'Overdue NABL Calibrations (12 Months)',
      target: '0 units',
      actual: `${overdueCalibrationsCount} units`,
      status: state.calibrations.length === 0 ? 'No Data' : overdueCalibrationsCount === 0 ? 'On Target' : 'Action Needed',
      insight:
        overdueCalibrationsCount === 0
          ? 'Zero overdue calibrations across tracked active equipment.'
          : `${overdueCalibrationsCount} asset(s) require immediate NABL recalibration.`,
    },
    {
      name: 'Fleet Mean Time Between Failures (MTBF)',
      target: `> ${mtbfTarget.toLocaleString()} hrs`,
      actual: fleetMtbfHours > 0 ? `${fleetMtbfHours.toLocaleString()} hrs` : '—',
      status: fleetMtbfHours === 0 ? 'No Data' : fleetMtbfHours >= mtbfTarget ? 'On Target' : 'Monitor',
      insight:
        fleetMtbfHours === 0
          ? 'Register operating hours and breakdown logs to compute fleet MTBF.'
          : fleetMtbfHours >= mtbfTarget
            ? 'Fleet reliability meets biomedical uptime threshold.'
            : 'Repeat failures detected; review Predictive Insights & RCA logs.',
    },
    {
      name: 'Mean Time To Repair (MTTR)',
      target: `< ${mttrTarget}.0 hrs`,
      actual: state.breakdowns.length > 0 ? `${mttr.toFixed(1)} hrs` : '—',
      status: state.breakdowns.length === 0 ? 'No Data' : mttr < mttrTarget ? 'On Target' : 'Escalate',
      insight:
        state.breakdowns.length === 0
          ? 'No breakdown incidents logged yet.'
          : mttr < mttrTarget
            ? 'Corrective turnaround is within hospital SLA target.'
            : 'Average repair duration exceeds target SLA; check critical spares stock.',
    },
    {
      name: 'Weekly In-Charge Countersigned Checklists',
      target: '100%',
      actual: state.dailyChecklists.length > 0 ? `${checklistReviewPct}%` : '—',
      status: state.dailyChecklists.length === 0 ? 'No Data' : checklistReviewPct >= 80 ? 'On Target' : 'Review Due',
      insight:
        state.dailyChecklists.length === 0
          ? 'Daily pre-use checks are logged in Service Hub.'
          : `${countersignedChecks} of ${state.dailyChecklists.length} shift checklists verified by unit in-charge.`,
    },
    {
      name: 'Electrical & Clinical Safety Compliance',
      target: '100% Pass',
      actual: state.safetyCertificates.length > 0 ? `${safetyPassPct}%` : '—',
      status: state.safetyCertificates.length === 0 ? 'No Data' : safetyPassPct === 100 ? 'On Target' : 'Action Needed',
      insight:
        state.safetyCertificates.length === 0
          ? 'Record IS/IEC 60601-1 safety certificates in Safety Measures.'
          : `${safetyPassedCount} of ${state.safetyCertificates.length} safety certificates passed.`,
    },
  ];

  const activeKpis = kpis.filter((k) => k.status !== 'No Data');
  const metKpis = activeKpis.filter((k) => k.status === 'On Target' || k.status === 'Audit Ready').length;
  const auditPassedCount = auditReadiness.filter((a) => a.passed).length;

  const exportKpiCsv = () => {
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = ['KPI Indicator', 'Target Benchmark', 'Actual Value', 'Status', 'Actionable Insight'];
    const rows = [
      ...kpis.map((k) => [k.name, k.target, k.actual, k.status, k.insight]),
      [
        'Audit Preparedness Checklist',
        `${auditReadiness.length} / ${auditReadiness.length}`,
        `${auditPassedCount} / ${auditReadiness.length}`,
        auditPassedCount === auditReadiness.length ? 'Audit Ready' : 'Pending Items',
        `${auditPassedCount} of ${auditReadiness.length} hospital audit controls verified.`,
      ],
    ];
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunmedx-kpi-targets-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Biomedical Quality Indicators, Configurable Targets &amp; Scorecard Generation
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">KPI &amp; Targets</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={exportKpiCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export KPI Scorecard CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print KPI Report
          </button>
        </div>
      </div>

      {/* Target Configuration & Attainment Insight Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0B7CB8] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Target Attainment Insights</h3>
              <p className="text-xs text-slate-500">
                {activeKpis.length === 0
                  ? 'Log equipment, PPM, calibration, and safety records to generate live target attainment scores.'
                  : `${metKpis} of ${activeKpis.length} active KPIs currently meet hospital benchmark targets (${auditPassedCount}/${auditReadiness.length} audit gates passed).`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs no-print">
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>PPM ≥</span>
              <input
                type="number"
                min={50}
                max={100}
                value={ppmTarget}
                onChange={(e) => setPpmTarget(Math.min(100, Math.max(50, Number(e.target.value) || 95)))}
                className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-slate-900"
              />
              <span>%</span>
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>MTTR &lt;</span>
              <input
                type="number"
                min={1}
                max={72}
                value={mttrTarget}
                onChange={(e) => setMttrTarget(Math.min(72, Math.max(1, Number(e.target.value) || 8)))}
                className="w-14 px-2 py-1 border border-slate-200 rounded font-mono text-slate-900"
              />
              <span>hrs</span>
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>MTBF &gt;</span>
              <input
                type="number"
                min={500}
                step={500}
                value={mtbfTarget}
                onChange={(e) => setMtbfTarget(Math.max(500, Number(e.target.value) || 5000))}
                className="w-20 px-2 py-1 border border-slate-200 rounded font-mono text-slate-900"
              />
              <span>hrs</span>
            </label>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {kpis.map((k) => (
          <div key={k.name} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs text-slate-500">{k.name}</div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">{k.actual}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{k.insight}</p>
            </div>
            <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100">
              <span className="text-slate-500">Target: {k.target}</span>
              <span
                className={`font-semibold ${
                  k.status === 'On Target' || k.status === 'Audit Ready'
                    ? 'text-emerald-700'
                    : k.status === 'No Data'
                      ? 'text-slate-400'
                      : 'text-amber-700'
                }`}
              >
                {k.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ApprovalsView: React.FC = () => {
  const { state, addApproval, advanceApproval } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'High-Value Spare' as ApprovalItem['category'],
    amount: 0,
    notes: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addApproval({
      refCode: `APR-${new Date().getFullYear()}-${String(state.approvals.length + 1).padStart(3, '0')}`,
      ...form,
      stage: 'With BME',
      requestedBy: 'BME Admin',
      requestedDate: new Date().toISOString().slice(0, 10),
    });
    setShowAdd(false);
    setForm({ title: '', category: 'High-Value Spare', amount: 0, notes: '' });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Multi-Stage Governance: With BME → With Administrator → With Management</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Approvals Pipeline</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Submit Approval Request
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Proposal title (e.g. AMC Renewal / Condemnation)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
          />
          <input
            type="number"
            placeholder="Amount ₹"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Submit to Queue
          </button>
        </form>
      )}

      {state.approvals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No approval requests pending.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Ref Code</th>
                  <th className="py-3.5 px-5 font-semibold">Proposal</th>
                  <th className="py-3.5 px-5 font-semibold">Category</th>
                  <th className="py-3.5 px-5 font-semibold">Value</th>
                  <th className="py-3.5 px-5 font-semibold">Current Stage</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.approvals.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{a.refCode}</td>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{a.title}</div>
                      <div className="text-slate-500">{a.notes}</div>
                    </td>
                    <td className="py-3.5 px-5">{a.category}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">
                      {a.amount > 0 ? `₹${a.amount.toLocaleString('en-IN')}` : 'Non-CapEx'}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-sky-800">{a.stage}</td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                      {a.stage !== 'Approved' && a.stage !== 'Rejected' && (
                        <>
                          <button
                            onClick={() => advanceApproval(a.id, 'advance')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-md"
                          >
                            <Check className="w-3 h-3" />
                            Approve Stage
                          </button>
                          <button
                            onClick={() => advanceApproval(a.id, 'reject')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 font-semibold rounded-md"
                          >
                            <X className="w-3 h-3" />
                            Reject
                          </button>
                        </>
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

export const EscalationMatrixView: React.FC = () => {
  const { state, addEscalationRule } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    level: 1,
    triggerAfterMinutes: 15,
    criticality: 'Critical' as const,
    notifyRole: '',
    contactPerson: '',
    phone: '',
    actionProtocol: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.notifyRole.trim() || !form.contactPerson.trim()) return;
    addEscalationRule(form);
    setShowAdd(false);
    setForm({
      level: state.escalationRules.length + 2,
      triggerAfterMinutes: 60,
      criticality: 'Critical',
      notifyRole: '',
      contactPerson: '',
      phone: '',
      actionProtocol: '',
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">SLA Escalation Matrix for Critical & High-Risk Biomedical Equipment</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Escalation Matrix</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Escalation Level
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <input
            required
            placeholder="Notify Role (e.g. Duty Biomedical Engineer)"
            value={form.notifyRole}
            onChange={(e) => setForm({ ...form, notifyRole: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <input
            required
            placeholder="Contact Person"
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <input
            placeholder="Action Protocol"
            value={form.actionProtocol}
            onChange={(e) => setForm({ ...form, actionProtocol: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Save Rule
          </button>
        </form>
      )}

      {state.escalationRules.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No escalation rules defined yet. Add Level 1, Level 2, and Level 3 response protocols.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {state.escalationRules.map((rule) => (
            <div key={rule.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2 text-xs">
              <div className="font-mono font-bold text-sky-800">
                Level {rule.level} · Trigger &gt; {rule.triggerAfterMinutes} min
              </div>
              <div className="text-sm font-bold text-slate-900">{rule.notifyRole}</div>
              <div className="text-slate-700">
                {rule.contactPerson} · <span className="font-mono">{rule.phone}</span>
              </div>
              <p className="text-slate-600 pt-2 border-t border-slate-100">{rule.actionProtocol}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
