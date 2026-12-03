import React from 'react';
import { Activity, ArrowRight, BookOpen, FileCheck2, Lock, Plus, ShieldAlert, ShieldCheck, UploadCloud, Zap } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

export const DashboardView: React.FC = () => {
  const {
    state,
    activeSite,
    setActiveModule,
    openEhcModal,
    ppmCompletionRate,
    overdueCalibrationsCount,
    fleetMtbfHours,
    auditReadiness,
    overallReadinessPct,
    getLatestAssetRiskScore,
    loadDemoData,
  } = useCmms();

  const siteEquipments =
    activeSite === 'ALL' ? state.equipments : state.equipments.filter((e) => e.site === activeSite);
  const siteEquipmentIds = new Set(siteEquipments.map((e) => e.id));

  const totalAssets = siteEquipments.length;
  const activeCount = siteEquipments.filter((v) => v.status === 'Active').length;
  const openComplaints = state.breakdowns.filter(
    (b) => b.status !== 'Resolved' && (activeSite === 'ALL' || siteEquipmentIds.has(b.equipmentId))
  ).length;
  const pmDueCount = state.pmTasks.filter(
    (p) => (p.status === 'Due Soon' || p.status === 'Overdue') && (activeSite === 'ALL' || siteEquipmentIds.has(p.equipmentId))
  ).length;
  const pendingApprovals = state.approvals.filter((a) => a.stage !== 'Approved' && a.stage !== 'Rejected').length;
  const lowStockCount = state.spares.filter((s) => s.stockQty <= s.minReorderLevel).length;
  const auditPassed = auditReadiness.filter((a) => a.passed).length;

  const pendingCapaEffectiveness = state.breakdowns.filter(
    (b) => b.status === 'Resolved' && b.effectivenessStatus === 'Scheduled'
  ).length;

  const highRiskIoTAssets = siteEquipments
    .map((eq) => ({ eq, riskScore: getLatestAssetRiskScore(eq.id) }))
    .filter((item): item is { eq: typeof siteEquipments[number]; riskScore: number } => item.riskScore !== null)
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 4);

  const totalSafetyCerts = state.safetyCertificates.length;
  const passedSafetyCerts = state.safetyCertificates.filter((c) => c.result === 'Pass').length;
  const safetyPassPct = totalSafetyCerts > 0 ? Math.round((passedSafetyCerts / totalSafetyCerts) * 100) : 0;
  const coveredSafetyIds = new Set(
    state.safetyCertificates.filter((c) => c.result === 'Pass').map((c) => c.equipmentId)
  );
  const highRiskUncoveredCount = siteEquipments.filter(
    (e) => e.status !== 'Condemned' && e.criticality === 'Life-Support / High Risk' && !coveredSafetyIds.has(e.id)
  ).length;

  const deptNames = Array.from(
    new Set([
      ...state.departments.map((d) => d.name),
      ...siteEquipments.map((e) => e.department),
    ])
  ).filter(Boolean);

  const deptCounts = deptNames.map((name) => ({
    name,
    total: siteEquipments.filter((v) => v.department === name).length,
    active: siteEquipments.filter((v) => v.department === name && v.status === 'Active').length,
  }));

  const approvalStages = [
    { label: 'With BME', count: state.approvals.filter((a) => a.stage === 'With BME').length },
    { label: 'With Administrator', count: state.approvals.filter((a) => a.stage === 'With Administrator').length },
    { label: 'With Management', count: state.approvals.filter((a) => a.stage === 'With Management').length },
  ];

  const upcomingItems = [
    ...state.pmTasks
      .filter((p) => p.status !== 'Completed')
      .map((p) => ({
        id: p.id,
        kind: 'Preventive',
        assetTag: p.assetTag,
        name: p.equipmentName,
        dept: p.department,
        due: p.scheduledDate,
        status: p.status,
        target: 'pm' as const,
      })),
    ...state.calibrations
      .filter((c) => c.status !== 'Valid')
      .map((c) => ({
        id: c.id,
        kind: 'Calibration',
        assetTag: c.assetTag,
        name: c.equipmentName,
        dept: c.department,
        due: c.dueDate,
        status: c.status,
        target: 'calibration' as const,
      })),
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Hospital Biomedical Equipment Fleet, Maintenance & Compliance Status
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Biomedical Operations Overview
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {totalAssets === 0 && (
            <button
              type="button"
              onClick={loadDemoData}
              className="px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Load Demo Hospital Data
            </button>
          )}
          <button
            onClick={() => setActiveModule('assets')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            Daily Pre-Use Checklist
          </button>
          <button
            onClick={() => setActiveModule('inventory')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Register Equipment
          </button>
        </div>
      </div>

      {/* 6 Core SunMedX KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
        <button
          onClick={() => setActiveModule('inventory')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">Total Assets</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{totalAssets}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">{activeCount} Active</div>
        </button>

        <button
          onClick={() => setActiveModule('complaints')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">Open Complaints</div>
          <div className={`text-2xl font-bold mt-1.5 tabular-nums ${openComplaints > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {openComplaints}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            MTBF {fleetMtbfHours > 0 ? `${fleetMtbfHours.toLocaleString()} hrs` : '—'}
          </div>
        </button>

        <button
          onClick={() => setActiveModule('pm')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">PM Due</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{pmDueCount}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {state.pmTasks.length > 0 ? `${ppmCompletionRate}% Rate (≥95%)` : 'No PMs logged'}
          </div>
        </button>

        <button
          onClick={() => setActiveModule('calibration')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">Calibration Due</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{overdueCalibrationsCount}</div>
          <div className="text-xs text-slate-500 mt-1">NABL 12-mo check</div>
        </button>

        <button
          onClick={() => setActiveModule('approvals')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">Pending Approvals</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{pendingApprovals}</div>
          <div className="text-xs text-slate-500 mt-1">Governance queue</div>
        </button>

        <button
          onClick={() => setActiveModule('supply')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs text-slate-500">Low Stock</div>
          <div className={`text-2xl font-bold mt-1.5 tabular-nums ${lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {lowStockCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Spares & consumables</div>
        </button>
      </div>

      {/* Middle 3-Column Spacious Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assets by Department */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold text-slate-900">Assets by Department</h3>
              <button
                onClick={() => setActiveModule('inventory')}
                className="text-xs text-sky-700 hover:underline inline-flex items-center gap-1"
              >
                Asset Master <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {deptCounts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 space-y-3">
                <p>No departments or equipment registered yet.</p>
                <button
                  onClick={() => setActiveModule('master')}
                  className="px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
                >
                  Configure Departments
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {deptCounts.map((d) => {
                  const pct = totalAssets > 0 ? Math.round((d.total / totalAssets) * 100) : 0;
                  return (
                    <div key={d.name}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-700 font-medium truncate">{d.name}</span>
                        <span className="font-mono text-slate-600 tabular-nums shrink-0">
                          {d.active}/{d.total} active
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#0B7CB8] rounded-full" style={{ width: `${Math.max(pct, 6)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Approval Pipeline & NABH Readiness */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold text-slate-900">Approval Pipeline</h3>
              <button
                onClick={() => setActiveModule('approvals')}
                className="text-xs text-sky-700 hover:underline inline-flex items-center gap-1"
              >
                Approvals <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {approvalStages.map((s) => (
                <div key={s.label} className="py-3.5 flex items-center justify-between text-sm">
                  <span className="text-slate-700">{s.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">{s.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Accreditation Readiness</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {overallReadinessPct}% · {auditPassed}/{auditReadiness.length}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  overallReadinessPct >= 85 ? 'bg-emerald-600' : overallReadinessPct >= 50 ? 'bg-amber-500' : 'bg-[#0B7CB8]'
                }`}
                style={{ width: `${Math.max(4, overallReadinessPct)}%` }}
              />
            </div>
            <button
              onClick={() => setActiveModule('compliance')}
              className="w-full py-2.5 px-3 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors cursor-pointer"
            >
              Open Compliance Hub
            </button>
          </div>
        </section>

        {/* Upcoming & Overdue */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold text-slate-900">Upcoming & Overdue</h3>
              <button
                onClick={() => setActiveModule('pm')}
                className="text-xs text-sky-700 hover:underline inline-flex items-center gap-1"
              >
                PPM Program <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {upcomingItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No pending PPM or calibration tasks. Schedule tasks from PPM Program or Calibration &amp; Performance.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingItems.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {item.assetTag} · {item.kind}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {item.name} · Due {item.due}
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveModule(item.target)}
                      className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md whitespace-nowrap shrink-0"
                    >
                      {item.status}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              QPS Incidents / Near-Misses
            </span>
            <button
              onClick={() => setActiveModule('compliance')}
              className="font-mono font-semibold text-sky-700 hover:underline tabular-nums"
            >
              {state.incidents.length} Logged
            </button>
          </div>
        </section>
      </div>

      {/* Continuous Telemetry Watchlist, CAPA Effectiveness & Audit Ledger Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <button
          type="button"
          onClick={() => setActiveModule('predictive')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#0B7CB8]" />
              IoT Telemetry Watchlist
            </span>
            <span className="font-mono text-slate-500 tabular-nums">{state.iotReadings.length} logs</span>
          </div>
          {highRiskIoTAssets.length === 0 ? (
            <p className="text-xs text-slate-500">Log vibration &amp; thermal sensor readings in Predictive Insights for hourly fleet risk scoring.</p>
          ) : (
            <div className="space-y-1 text-xs">
              {highRiskIoTAssets.slice(0, 2).map(({ eq, riskScore }) => (
                <div key={eq.id} className="flex items-center justify-between font-mono">
                  <span className="text-slate-700 truncate">{eq.assetTag} · {eq.name}</span>
                  <span className={`font-bold tabular-nums ${riskScore >= 75 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {riskScore}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('complaints')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              5-Whys CAPA Effectiveness Gate
            </span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">{pendingCapaEffectiveness}</span>
          </div>
          <p className="text-xs text-slate-500">
            {pendingCapaEffectiveness > 0
              ? `${pendingCapaEffectiveness} closed work order(s) have a scheduled 30-day Effectiveness Verification due.`
              : 'All resolved work orders meet CAPA 5-Whys & effectiveness verification rules.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('compliance')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#0B7CB8]" />
              21 CFR Part 11 Audit Chain
            </span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">{state.auditLogs.length}</span>
          </div>
          <p className="text-xs text-slate-500">
            {state.auditLogs.length > 0
              ? `Latest SHA-256 hash: ${state.auditLogs[0].entryHash.slice(0, 14)}...`
              : 'Cryptographic SHA-256 chain initializes automatically on your first auditable action.'}
          </p>
        </button>
      </div>

      {/* Safety Measures Insight & Upcoming Capabilities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <button
          type="button"
          onClick={() => setActiveModule('safety')}
          className="text-left bg-white/75 backdrop-blur-xl border border-white/80 hover:bg-white/90 rounded-xl p-6 flex flex-col justify-between gap-4 transition-all shadow-[0_8px_30px_rgba(15,23,42,0.05)] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-50/90 border border-sky-100 text-[#0B7CB8] flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Safety Measures</h3>
                <p className="text-xs text-slate-500">IS/IEC 60601-1 Electrical Safety Certificates</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 text-xs">
            <div>
              <div className="text-slate-500">Certificates Issued</div>
              <div className="font-mono font-bold text-slate-900 text-lg tabular-nums mt-0.5">
                {totalSafetyCerts}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Pass Compliance</div>
              <div className="font-mono font-bold text-emerald-700 text-lg tabular-nums mt-0.5">
                {totalSafetyCerts > 0 ? `${safetyPassPct}%` : '—'}
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-600 flex items-center justify-between">
            <span>
              {totalAssets === 0
                ? 'Track electrical leakage & earth continuity tests'
                : highRiskUncoveredCount > 0
                  ? `${highRiskUncoveredCount} high-risk unit(s) awaiting safety cert`
                  : 'All life-support units hold valid safety certs'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-sky-700 shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('equipmentsop')}
          className="text-left bg-white/75 backdrop-blur-xl border border-white/80 hover:bg-white/90 rounded-xl p-6 flex flex-col justify-between gap-4 transition-all shadow-[0_8px_30px_rgba(15,23,42,0.05)] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-50/90 border border-sky-100 text-[#0B7CB8] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Equipment SOP Library</h3>
                <p className="text-xs text-slate-500">Clinical Pre-Use, Alarm &amp; Disinfection Guides</p>
              </div>
            </div>
            <span className="font-mono font-bold text-lg text-slate-900 tabular-nums shrink-0">
              {state.equipmentSops.length}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Version-controlled start-up checklists, bedside alarm escalation steps, and IS/IEC sanitization protocols.
          </p>
          <div className="text-xs font-semibold text-sky-700 inline-flex items-center gap-1">
            Open Equipment SOPs <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('assets')}
          className="text-left bg-white/75 backdrop-blur-xl border border-white/80 hover:bg-white/90 rounded-xl p-6 flex flex-col justify-between gap-4 transition-all shadow-[0_8px_30px_rgba(15,23,42,0.05)] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-50/90 border border-sky-100 text-[#0B7CB8] flex items-center justify-center shrink-0">
                <UploadCloud className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Vendor Deliverable Queue</h3>
                <p className="text-xs text-slate-500">Sandboxed NABL &amp; OEM Submissions</p>
              </div>
            </div>
            <span className="font-mono font-bold text-lg text-amber-700 tabular-nums shrink-0">
              {state.vendorSubmissions.filter((v) => v.status === 'Pending BME Verification').length}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Pending external partner calibration certificates and field service reports awaiting BME Admin sign-off into EHC.
          </p>
          <div className="text-xs font-semibold text-sky-700 inline-flex items-center gap-1">
            Review Vendor Queue <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>

      {/* Recent Complaints Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Breakdown & Corrective Logs</h3>
            <p className="text-xs text-slate-500 mt-0.5">Complaint timestamps, downtime, RCA, and verification</p>
          </div>
          <button
            onClick={() => setActiveModule('complaints')}
            className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0"
          >
            Open Complaint Logger
          </button>
        </div>

        {state.breakdowns.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">No breakdown complaints logged yet.</p>
            <button
              onClick={() => setActiveModule('complaints')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Log First Breakdown
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-5 font-semibold">Complaint</th>
                  <th className="py-3 px-5 font-semibold">Equipment</th>
                  <th className="py-3 px-5 font-semibold">Nature of Fault</th>
                  <th className="py-3 px-5 font-semibold">Criticality</th>
                  <th className="py-3 px-5 font-semibold">Downtime</th>
                  <th className="py-3 px-5 font-semibold">Status</th>
                  <th className="py-3 px-5 font-semibold text-right">EHC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.breakdowns.slice(0, 6).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {b.complaintCode}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{b.assetTag} · {b.equipmentName}</div>
                      <div className="text-slate-500">{b.department}</div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 max-w-xs truncate">{b.natureOfFault}</td>
                    <td className="py-3.5 px-5 whitespace-nowrap font-medium">{b.criticality}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums whitespace-nowrap">{b.downtimeHours} hrs</td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span className={`font-semibold ${b.status === 'Resolved' ? 'text-emerald-700' : 'text-red-700'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEhcModal(b.equipmentId)}
                        className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        EHC
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
