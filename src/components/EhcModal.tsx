import React from 'react';
import { Printer, X, FileCheck2, AlertTriangle, Wrench, ShieldCheck, Activity } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

export const EhcModal: React.FC = () => {
  const { state, selectedEhcEquipmentId, closeEhcModal, getEquipmentMtbf } = useCmms();

  if (!selectedEhcEquipmentId) return null;
  const eq = state.equipments.find((v) => v.id === selectedEhcEquipmentId);
  if (!eq) return null;

  const vendor = state.vendors.find((vn) => vn.id === eq.vendorId);
  const pms = state.pmTasks.filter((p) => p.equipmentId === eq.id);
  const cals = state.calibrations.filter((c) => c.equipmentId === eq.id);
  const breakdowns = state.breakdowns.filter((b) => b.equipmentId === eq.id);
  const incidents = state.incidents.filter((i) => i.equipmentId === eq.id);
  const amcs = state.amcRecords.filter((a) => a.equipmentIds.includes(eq.id));
  const dailyChecks = state.dailyChecklists.filter((d) => d.equipmentId === eq.id);
  const { mtbfHours, failureCount, needsFormalRca } = getEquipmentMtbf(eq.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-md p-4 overflow-y-auto">
      <div className="bg-white/88 backdrop-blur-2xl border border-white/85 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-[0_24px_64px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/5 print-full">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 bg-white/60 no-print">
          <div>
            <p className="text-xs text-slate-500">
              Consolidated Equipment History Card (EHC) · Retention: Life of equipment + 3 years
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              {eq.assetTag} — {eq.name} ({eq.equipmentType})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Print EHC Dossier
            </button>
            <button
              onClick={closeEhcModal}
              aria-label="Close Equipment History Card"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-800">
          <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
            <h1 className="text-xl font-bold text-slate-900">{state.hospitalName}</h1>
            <p className="text-xs text-slate-600">
              Consolidated Equipment History Card · Asset {eq.assetTag}
            </p>
          </div>

          {/* 1. Identity Page */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-3 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-sky-700" />
              1. Identity Page (Asset Details)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50/60">
              <div>
                <div className="text-xs text-slate-500">Asset Tag</div>
                <div className="font-mono font-semibold text-slate-900">{eq.assetTag}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Equipment Type</div>
                <div className="font-medium text-slate-900">{eq.equipmentType}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Serial Number</div>
                <div className="font-mono text-slate-900">{eq.serialNumber}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Manufacturer / Model</div>
                <div className="font-medium text-slate-900">
                  {eq.manufacturer} · {eq.model}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Department & Location</div>
                <div className="font-medium text-slate-900">
                  {eq.department} · {eq.locationDetail}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">CDSCO Registration</div>
                <div className="font-mono text-xs text-slate-900">{eq.cdscoRegNo || 'N/A'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Regulatory Standards</div>
                <div className="text-xs font-medium text-slate-900">{eq.iecStandards.join(' · ')}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Criticality & Status</div>
                <div className="font-semibold text-slate-900">
                  {eq.criticality} · {eq.status}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">MTBF / Operating Hrs</div>
                <div className="font-mono font-semibold text-slate-900 tabular-nums">
                  {mtbfHours.toLocaleString()} hrs ({failureCount} faults)
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Commissioning Date</div>
                <div className="font-mono text-xs text-slate-900">{eq.commissioningDate}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Authorized Vendor</div>
                <div className="text-xs font-medium text-slate-900">{vendor?.name ?? '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Calibration Sticker</div>
                <div className="font-mono text-xs text-slate-900">
                  {eq.calStickerNo || 'Pending'} ({eq.calStatus})
                </div>
              </div>
            </div>
            {eq.segregatedTag && (
              <div className="mt-3 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-900 font-medium">
                Quarantine / Segregation Notice: {eq.segregatedTag}
              </div>
            )}
            {needsFormalRca && (
              <div className="mt-3 p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 font-medium">
                NABH Repeat-Failure Alert: {failureCount} breakdown occurrences logged (&gt;2 threshold). Formal Root Cause Analysis mandatory on file.
              </div>
            )}
          </section>

          {/* 2. PPM Record Sheets */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-sky-700" />
              2. PPM Record Sheets (3-Year Retention)
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">PM Code</th>
                    <th className="py-2.5 px-3 font-semibold">Frequency</th>
                    <th className="py-2.5 px-3 font-semibold">Scheduled</th>
                    <th className="py-2.5 px-3 font-semibold">Completed</th>
                    <th className="py-2.5 px-3 font-semibold">Leakage (60601-1)</th>
                    <th className="py-2.5 px-3 font-semibold">Engineer</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pms.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 px-3 text-slate-500 text-center">
                        No PPM sheets recorded yet.
                      </td>
                    </tr>
                  ) : (
                    pms.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-mono">{p.pmCode}</td>
                        <td className="py-2 px-3">{p.frequency}</td>
                        <td className="py-2 px-3 font-mono">{p.scheduledDate}</td>
                        <td className="py-2 px-3 font-mono">{p.completedDate || 'Pending'}</td>
                        <td className="py-2 px-3 font-mono tabular-nums">{p.electricalSafetyLeakageUa} µA</td>
                        <td className="py-2 px-3">
                          {p.engineerName} ({p.engineerEmpId})
                        </td>
                        <td className="py-2 px-3 font-medium">{p.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Calibration Record Sheets */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-700" />
              3. Calibration Record Sheets (3 Years + Equipment Life)
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">NABL Cert No.</th>
                    <th className="py-2.5 px-3 font-semibold">Agency</th>
                    <th className="py-2.5 px-3 font-semibold">Cal Date</th>
                    <th className="py-2.5 px-3 font-semibold">Due Date</th>
                    <th className="py-2.5 px-3 font-semibold">Parameters Verified</th>
                    <th className="py-2.5 px-3 font-semibold">Sticker</th>
                    <th className="py-2.5 px-3 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 px-3 text-slate-500 text-center">
                        No calibration certificates recorded.
                      </td>
                    </tr>
                  ) : (
                    cals.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3 font-mono">{c.nablCertNo}</td>
                        <td className="py-2 px-3">{c.agencyName}</td>
                        <td className="py-2 px-3 font-mono">{c.calibrationDate}</td>
                        <td className="py-2 px-3 font-mono">{c.dueDate}</td>
                        <td className="py-2 px-3">{c.parameterSummary}</td>
                        <td className="py-2 px-3 font-mono">{c.stickerNumber}</td>
                        <td className="py-2 px-3 font-semibold text-emerald-700">{c.result}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Breakdown Record Sheets */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              4. Breakdown & Corrective Maintenance Sheets (3-Year Retention)
            </h3>
            {breakdowns.length === 0 ? (
              <div className="border border-slate-200 rounded-lg p-4 text-xs text-slate-500">
                No breakdowns logged for this equipment.
              </div>
            ) : (
              <div className="space-y-2">
                {breakdowns.map((b) => (
                  <div key={b.id} className="border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        {b.complaintCode} · {b.complaintAt.replace('T', ' ')}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Downtime: {b.downtimeHours} hrs · Status: {b.status}
                      </span>
                    </div>
                    <p className="text-slate-800">
                      <span className="font-semibold">Fault:</span> {b.natureOfFault}
                    </p>
                    <p className="text-slate-700">
                      <span className="font-semibold">RCA:</span> {b.rcaSummary || 'Pending'}
                    </p>
                    <p className="text-slate-700">
                      <span className="font-semibold">Corrective Action:</span> {b.correctiveAction}
                    </p>
                    <p className="text-slate-600">
                      <span className="font-semibold">Returned & Verified:</span> {b.returnedToServiceAt || 'Under Repair'} · {b.verificationTestResult} · Signed: {b.engineerName} ({b.engineerEmpId})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5 & 6. Incident Linkage + AMC/Warranty + Daily Checklist Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="border border-slate-200 rounded-lg p-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-700" />
                5. Incident Linkage References (5-Year Retention)
              </h3>
              {incidents.length === 0 ? (
                <p className="text-xs text-slate-500">No adverse events or near-misses linked.</p>
              ) : (
                incidents.map((inc) => (
                  <div key={inc.id} className="text-xs border-t border-slate-100 pt-2">
                    <div className="font-mono font-semibold text-slate-900">
                      {inc.incidentCode} · {inc.category}
                    </div>
                    <p className="text-slate-700 mt-0.5">{inc.description}</p>
                    <p className="text-slate-500 mt-0.5">
                      Risk Committee Ref: {inc.riskCommitteeRef} · RCA: {inc.rcaStatus}
                    </p>
                  </div>
                ))
              )}
            </section>

            <section className="border border-slate-200 rounded-lg p-4 space-y-2">
              <h3 className="text-xs font-semibold text-slate-500">
                6. AMC / CMC & Daily Checklist Summary
              </h3>
              {amcs.length === 0 ? (
                <p className="text-xs text-slate-500">Coverage: {eq.amcCmcType}</p>
              ) : (
                amcs.map((a) => (
                  <div key={a.id} className="text-xs border-t border-slate-100 pt-2">
                    <div className="font-mono font-semibold text-slate-900">
                      {a.contractCode} ({a.contractType}) · {a.vendorName}
                    </div>
                    <p className="text-slate-600">
                      Valid: {a.startDate} to {a.endDate} · {a.isoCertNumber}
                    </p>
                  </div>
                ))
              )}
              <div className="text-xs border-t border-slate-100 pt-2 text-slate-700">
                <span className="font-semibold">Daily Pre-Use Checks Logged:</span> {dailyChecks.length} shifts verified
                {dailyChecks[0] ? ` (Last: ${dailyChecks[0].shiftDate} by ${dailyChecks[0].staffName})` : ''}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
