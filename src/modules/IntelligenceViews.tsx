import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Cpu, Download, Plus, Printer, RefreshCw, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { useCmms } from '../store/useCmmsStore';

interface AiAssetPrediction {
  assetTag: string;
  riskLevel: 'Low' | 'Elevated' | 'Critical';
  failureProbabilityPct: number;
  predictedWindow: string;
  likelyFailureMode: string;
  recommendedAction: string;
  recommendedSpares: string;
}

interface AiPredictiveReport {
  generatedAt: string;
  fleetSummary: string;
  highestRiskAssetTag: string;
  preventivePriorities: string[];
  assetPredictions: AiAssetPrediction[];
}

export const PredictiveMaintenanceView: React.FC = () => {
  const {
    state,
    authToken,
    focusedEquipmentId,
    getEquipmentMtbf,
    openEhcModal,
    submitIoTTelemetry,
    getLatestAssetRiskScore,
  } = useCmms();
  const activeEq = state.equipments.filter((v) => v.status !== 'Condemned');

  const [viewTab, setViewTab] = useState<'live' | 'iot'>('live');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiReport, setAiReport] = useState<AiPredictiveReport | null>(null);

  const [iotForm, setIotForm] = useState({
    equipmentId: focusedEquipmentId || activeEq[0]?.id || '',
    vibrationRms: 1.8,
    tempCelsius: 37.5,
    pressureDrift: 1.5,
  });
  const [iotBusy, setIotBusy] = useState(false);
  const [iotNotice, setIotNotice] = useState('');

  useEffect(() => {
    if (focusedEquipmentId && activeEq.some((e) => e.id === focusedEquipmentId)) {
      setIotForm((prev) => ({ ...prev, equipmentId: focusedEquipmentId }));
    }
  }, [focusedEquipmentId, activeEq.length]);

  const selectedIotEq = activeEq.find((item) => item.id === (iotForm.equipmentId || activeEq[0]?.id));

  const handleLogIoT = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = iotForm.equipmentId || activeEq[0]?.id;
    const eq = activeEq.find((item) => item.id === targetId);
    if (!eq) return;
    setIotBusy(true);
    setIotNotice('');
    const failureCount = state.breakdowns.filter((b) => b.equipmentId === eq.id).length;
    const res = await submitIoTTelemetry({
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      vibrationRms: Number(iotForm.vibrationRms) || 0,
      tempCelsius: Number(iotForm.tempCelsius) || 24,
      pressureDrift: Number(iotForm.pressureDrift) || 0,
      calStatus: eq.calStatus,
      operatingHours: eq.operatingHours,
      failureCount,
    });
    setIotBusy(false);
    if (res.ok && res.reading) {
      setIotNotice(`Telemetry recorded for ${eq.assetTag}: Risk Score ${res.reading.riskScore}/100 (${eq.calStatus} Cal).`);
    }
  };

  const runAiAnalysis = async () => {
    if (activeEq.length === 0) return;
    setLoadingAi(true);
    setAiError('');

    try {
      const payload = activeEq.map((eq) => {
        const failures = state.breakdowns.filter((b) => b.equipmentId === eq.id);
        const totalDowntimeHours = failures.reduce((sum, b) => sum + (b.downtimeHours || 0), 0);
        return {
          assetTag: eq.assetTag,
          name: eq.name,
          equipmentType: eq.equipmentType,
          manufacturer: eq.manufacturer,
          model: eq.model,
          department: eq.department,
          criticality: eq.criticality,
          status: eq.status,
          operatingHours: eq.operatingHours,
          failureCount: failures.length,
          totalDowntimeHours,
          lastPmDate: eq.lastPmDate,
          nextCalDate: eq.nextCalDate,
          calStatus: eq.calStatus,
          recentFaults: failures.slice(0, 5).map((f) => f.natureOfFault),
        };
      });

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch('/api/predictive-maintenance', {
        method: 'POST',
        headers,
        body: JSON.stringify({ equipments: payload }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError((data as { error?: string }).error || `AI analysis failed (${res.status}).`);
        setLoadingAi(false);
        return;
      }

      setAiReport(data as AiPredictiveReport);
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI Predictive Maintenance endpoint.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            AI Failure Forecasting, Fleet MTBF Telemetry & Proactive Spares Readiness
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Predictive Insights
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            value={viewTab}
            onChange={setViewTab}
            options={[
              {
                id: 'live',
                label: 'Live AI Diagnostics',
                icon: <Cpu className="w-3.5 h-3.5" />,
              },
              {
                id: 'iot',
                label: 'Continuous IoT Risk',
                count: state.iotReadings.length,
                icon: <Activity className="w-3.5 h-3.5" />,
              },
            ]}
          />
          {viewTab === 'live' && (
            <button
              type="button"
              onClick={runAiAnalysis}
              disabled={loadingAi || activeEq.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingAi ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {loadingAi ? 'Analyzing Fleet Telemetry...' : 'Analyze Fleet with AI'}
            </button>
          )}
        </div>
      </div>

      {viewTab === 'iot' ? (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Continuous IoT Telemetry &amp; 5-Factor Risk Scoring Engine</h3>
                <p className="text-slate-500 mt-0.5">
                  Ingests vibration RMS, thermal &amp; pressure drift, operating hours, fault frequency, and calibration validity to score asset failure risk 0–100.
                </p>
              </div>
              {selectedIotEq && (
                <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 shrink-0">
                  Cal Status: {selectedIotEq.calStatus}
                </span>
              )}
            </div>

            {activeEq.length === 0 ? (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-6 text-slate-600">
                Register biomedical equipment in Asset Master to start logging telemetry readings.
              </div>
            ) : (
              <form onSubmit={handleLogIoT} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Equipment Asset</label>
                  <select
                    value={iotForm.equipmentId || activeEq[0]?.id}
                    onChange={(e) => setIotForm({ ...iotForm, equipmentId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {activeEq.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.assetTag} · {eq.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Vibration RMS (mm/s)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="50"
                    value={iotForm.vibrationRms}
                    onChange={(e) => setIotForm({ ...iotForm, vibrationRms: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Enclosure Temp (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="-10"
                    max="120"
                    value={iotForm.tempCelsius}
                    onChange={(e) => setIotForm({ ...iotForm, tempCelsius: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Pressure / Flow Drift (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={iotForm.pressureDrift}
                    onChange={(e) => setIotForm({ ...iotForm, pressureDrift: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={iotBusy}
                  className="px-4 py-2 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                >
                  {iotBusy ? 'Scoring...' : 'Ingest & Score Risk'}
                </button>
              </form>
            )}
            {iotNotice && <div className="text-emerald-700 font-semibold">{iotNotice}</div>}
          </section>

          {state.iotReadings.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Recent Edge IoT Risk Readings</h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">{state.iotReadings.length} samples</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Timestamp</th>
                      <th className="py-3 px-4 font-semibold">Asset Tag</th>
                      <th className="py-3 px-4 font-semibold">Sensors (Vib / Temp / Press)</th>
                      <th className="py-3 px-4 font-semibold">Operating Hrs</th>
                      <th className="py-3 px-4 font-semibold">5-Factor Breakdown</th>
                      <th className="py-3 px-4 font-semibold">Risk Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.iotReadings.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">{r.recordedAt.slice(0, 19).replace('T', ' ')}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {r.assetTag}
                          {r.calStatus && (
                            <span className="block text-[10px] font-normal text-slate-500">Cal: {r.calStatus}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          {r.vibrationRms} mm/s · {r.tempCelsius}°C · {r.pressureDrift ?? 0}%
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">{r.operatingHours.toLocaleString()} hrs</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {r.breakdown
                            ? `Vib ${r.breakdown.vibScore} · TP ${r.breakdown.thermalPressureScore} · Wear ${r.breakdown.wearScore} · Fault ${r.breakdown.faultScore} · Cal ${r.breakdown.calScore}`
                            : 'Composite'}
                        </td>
                        <td className={`py-3 px-4 font-mono font-bold tabular-nums whitespace-nowrap ${r.riskScore >= 75 ? 'text-red-700' : r.riskScore >= 45 ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {r.riskScore} / 100
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>

      {/* AI Diagnostic Engine Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0B7CB8] flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Clinical Fleet Predictive Diagnostic Engine
              </h3>
              <p className="text-xs text-slate-500">
                Evaluates operating hours, breakdown patterns, downtime duration, and calibration state across all registered equipment.
              </p>
            </div>
          </div>
          {aiReport && (
            <div className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
              Generated {aiReport.generatedAt.slice(0, 16).replace('T', ' ')}
            </div>
          )}
        </div>

        {aiError && (
          <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>{aiError}</div>
          </div>
        )}

        {!aiReport && !aiError && (
          <div className="p-6 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600">
            {activeEq.length === 0
              ? 'Register hospital equipment in Asset Master first, then run AI predictive diagnostics on your live fleet.'
              : `Ready to analyze ${activeEq.length} active biomedical asset(s). Click "Analyze Fleet with AI" to generate risk forecasts, likely failure modes, and spare part recommendations.`}
          </div>
        )}

        {aiReport && (
          <div className="space-y-6 pt-2">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Executive Reliability Assessment
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">{aiReport.fleetSummary}</p>
              </div>
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Priority Watch Asset
                </div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {aiReport.highestRiskAssetTag || 'None'}
                </div>
                <div className="text-xs text-slate-600">Highest predicted near-term service priority</div>
              </div>
            </div>

            {aiReport.preventivePriorities.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900">Prioritized Preventive Actions</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {aiReport.preventivePriorities.map((action, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#0B7CB8] shrink-0 mt-0.5" />
                      <span>{action}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiReport.assetPredictions.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {aiReport.assetPredictions.map((pred) => {
                  const riskColor =
                    pred.riskLevel === 'Critical'
                      ? 'text-red-700'
                      : pred.riskLevel === 'Elevated'
                        ? 'text-amber-700'
                        : 'text-emerald-700';
                  const matchedEq = activeEq.find((e) => e.assetTag === pred.assetTag);
                  return (
                    <div
                      key={pred.assetTag}
                      className="border border-slate-200 rounded-xl p-5 space-y-3 text-xs bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          {matchedEq ? (
                            <button
                              type="button"
                              onClick={() => openEhcModal(matchedEq.id)}
                              className="font-mono font-bold text-sky-700 hover:underline"
                            >
                              {pred.assetTag}
                            </button>
                          ) : (
                            <span className="font-mono font-bold text-slate-900">{pred.assetTag}</span>
                          )}
                          {matchedEq && (
                            <span className="text-slate-500 ml-2">
                              {matchedEq.name} · {matchedEq.department}
                            </span>
                          )}
                        </div>
                        <div className={`font-mono font-bold tabular-nums ${riskColor}`}>
                          {pred.riskLevel} · {pred.failureProbabilityPct}%
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-slate-500">Predicted Window</div>
                          <div className="font-mono font-medium text-slate-900 mt-0.5">
                            {pred.predictedWindow}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Likely Failure Mode</div>
                          <div className="font-medium text-slate-900 mt-0.5">{pred.likelyFailureMode}</div>
                        </div>
                      </div>

                      <div>
                        <div className="text-slate-500">Recommended Action</div>
                        <div className="text-slate-800 mt-0.5">{pred.recommendedAction}</div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 text-slate-600">
                        <span className="font-semibold text-slate-700">Spares to Stock:</span>{' '}
                        {pred.recommendedSpares}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live Fleet MTBF Ledger */}
      {activeEq.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No active biomedical equipment registered yet. Predictive MTBF health scoring populates once equipment is added.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Live Fleet MTBF & Failure Telemetry</h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">{activeEq.length} active units</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Operating Hrs</th>
                  <th className="py-3.5 px-5 font-semibold">Fault Count</th>
                  <th className="py-3.5 px-5 font-semibold">MTBF</th>
                  <th className="py-3.5 px-5 font-semibold">Baseline Risk</th>
                  <th className="py-3.5 px-5 font-semibold">Recommended Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeEq.map((v) => {
                  const { mtbfHours, failureCount, needsFormalRca } = getEquipmentMtbf(v.id);
                  const iotRisk = getLatestAssetRiskScore(v.id);
                  const highRisk = needsFormalRca || v.status === 'Under Repair' || v.operatingHours > 12000 || (iotRisk !== null && iotRisk >= 70);
                  return (
                    <tr key={v.id}>
                      <td className="py-3.5 px-5">
                        <button onClick={() => openEhcModal(v.id)} className="font-mono font-semibold text-sky-700 hover:underline">
                          {v.assetTag}
                        </button>
                        <div className="text-slate-500">{v.name} · {v.department}</div>
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{v.operatingHours.toLocaleString()} hrs</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{failureCount}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums font-semibold">{mtbfHours.toLocaleString()} hrs</td>
                      <td className={`py-3.5 px-5 font-semibold ${highRisk ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {iotRisk !== null ? `IoT ${iotRisk}/100` : highRisk ? 'Elevated Watch' : 'Nominal'}
                      </td>
                      <td className="py-3.5 px-5 text-slate-700">
                        {v.status === 'Under Repair'
                          ? 'Complete corrective maintenance & post-repair verification'
                          : needsFormalRca
                            ? 'Review repeat-failure RCA & schedule preventive overhaul'
                            : 'Continue scheduled PPM & traceable calibration'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export const UtilityRoiView: React.FC = () => {
  const { state, addUtilizationRecord } = useCmms();
  const [showAdd, setShowAdd] = useState(false);

  const activeEquipments = state.equipments.filter((e) => e.status !== 'Condemned');
  const [form, setForm] = useState({
    equipmentId: activeEquipments[0]?.id ?? '',
    usageDaysMonth: 24,
    activeHoursMonth: 380,
    standbyHoursMonth: 280,
    downtimeHoursMonth: 8,
    revenuePerDayInr: 4500,
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = form.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((item) => item.id === targetId);
    if (!eq) return;
    addUtilizationRecord({
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      usageDaysMonth: Number(form.usageDaysMonth) || 0,
      activeHoursMonth: Number(form.activeHoursMonth) || 0,
      standbyHoursMonth: Number(form.standbyHoursMonth) || 0,
      downtimeHoursMonth: Number(form.downtimeHoursMonth) || 0,
      revenuePerDayInr: Number(form.revenuePerDayInr) || 0,
    });
    setShowAdd(false);
  };

  const totalRevenue = state.utilization.reduce((s, u) => s + u.usageDaysMonth * u.revenuePerDayInr, 0);
  const totalActiveHrs = state.utilization.reduce((s, u) => s + u.activeHoursMonth, 0);
  const totalDowntimeHrs = state.utilization.reduce((s, u) => s + u.downtimeHoursMonth, 0);
  const totalWindowHrs = state.utilization.reduce(
    (s, u) => s + u.activeHoursMonth + u.standbyHoursMonth + u.downtimeHoursMonth,
    0
  );
  const fleetAvailabilityPct =
    totalWindowHrs > 0 ? (((totalWindowHrs - totalDowntimeHrs) / totalWindowHrs) * 100).toFixed(1) : '—';
  const revenuePerActiveHr = totalActiveHrs > 0 ? Math.round(totalRevenue / totalActiveHrs) : 0;

  const topAsset =
    state.utilization.length > 0
      ? [...state.utilization].sort(
          (a, b) => b.usageDaysMonth * b.revenuePerDayInr - a.usageDaysMonth * a.revenuePerDayInr
        )[0]
      : null;

  const exportDeliverablesCsv = () => {
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = [
      'Asset Tag',
      'Equipment',
      'Department',
      'Usage Days/Mo',
      'Active Hrs/Mo',
      'Standby Hrs/Mo',
      'Downtime Hrs/Mo',
      'Availability %',
      'Revenue Per Day (INR)',
      'Monthly Revenue (INR)',
    ];
    const rows = state.utilization.map((u) => {
      const total = u.activeHoursMonth + u.standbyHoursMonth + u.downtimeHoursMonth;
      const avail = total > 0 ? (((total - u.downtimeHoursMonth) / total) * 100).toFixed(1) : '100.0';
      return [
        u.assetTag,
        u.equipmentName,
        u.department,
        u.usageDaysMonth,
        u.activeHoursMonth,
        u.standbyHoursMonth,
        u.downtimeHoursMonth,
        `${avail}%`,
        u.revenuePerDayInr,
        u.usageDaysMonth * u.revenuePerDayInr,
      ];
    });
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunmedx-deliverables-utility-roi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Equipment Utilization Deliverables, Uptime Availability % &amp; Clinical ROI Report Generation
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Deliverables - Utility &amp; ROI
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {state.utilization.length > 0 && (
            <>
              <button
                type="button"
                onClick={exportDeliverablesCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Generate ROI CSV Report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Deliverables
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
            Log Utilization &amp; ROI
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Monthly Active Equipment Hours</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1.5 tabular-nums">
            {totalActiveHrs.toLocaleString()} hrs
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Monthly Clinical Revenue</div>
          <div className="text-2xl font-bold font-mono text-emerald-700 mt-1.5 tabular-nums">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Fleet Uptime Availability</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1.5 tabular-nums">
            {fleetAvailabilityPct === '—' ? '—' : `${fleetAvailabilityPct}%`}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Yield / Active Hour</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1.5 tabular-nums">
            {revenuePerActiveHr > 0 ? `₹${revenuePerActiveHr.toLocaleString('en-IN')}` : '—'}
          </div>
        </div>
      </div>

      {/* Deliverables & ROI Insights */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <TrendingUp className="w-4 h-4 text-[#0B7CB8]" />
          Deliverables &amp; ROI Insights
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Top Revenue Contributor</div>
            <p className="text-slate-600 leading-relaxed">
              {topAsset
                ? `${topAsset.assetTag} (${topAsset.equipmentName}) generated ₹${(topAsset.usageDaysMonth * topAsset.revenuePerDayInr).toLocaleString('en-IN')} across ${topAsset.usageDaysMonth} usage days.`
                : 'Log equipment utilization records to identify top clinical revenue contributors.'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Downtime Impact</div>
            <p className="text-slate-600 leading-relaxed">
              {state.utilization.length > 0
                ? `${totalDowntimeHrs} total downtime hours recorded across ${state.utilization.length} tracked asset(s), yielding ${fleetAvailabilityPct}% uptime.`
                : 'Track active vs. standby vs. downtime hours to quantify SLA availability deliverables.'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
            <div className="font-semibold text-slate-900">Executive Deliverable Pack</div>
            <p className="text-slate-600 leading-relaxed">
              Export CSV utilization sheets or print formatted monthly biomedical ROI deliverables for hospital management review.
            </p>
          </div>
        </div>
      </section>

      {showAdd && activeEquipments.length > 0 && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Log Monthly Equipment Utilization &amp; ROI</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Equipment</label>
              <select
                value={form.equipmentId || activeEquipments[0]?.id}
                onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {activeEquipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.assetTag} · {eq.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Usage Days/Mo</label>
              <input
                type="number"
                value={form.usageDaysMonth}
                onChange={(e) => setForm({ ...form, usageDaysMonth: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Active Hrs/Mo</label>
              <input
                type="number"
                value={form.activeHoursMonth}
                onChange={(e) => setForm({ ...form, activeHoursMonth: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Downtime Hrs</label>
              <input
                type="number"
                value={form.downtimeHoursMonth}
                onChange={(e) => setForm({ ...form, downtimeHoursMonth: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Revenue/Day (₹)</label>
              <input
                type="number"
                value={form.revenuePerDayInr}
                onChange={(e) => setForm({ ...form, revenuePerDayInr: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-2 text-slate-600">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg cursor-pointer">
              Save Utilization Entry
            </button>
          </div>
        </form>
      )}

      {state.utilization.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No utilization logs recorded yet</p>
          <p className="text-xs text-slate-500">
            {activeEquipments.length === 0
              ? 'Register equipment in Asset Master first, then log monthly utilization and ROI deliverables.'
              : 'Click "Log Utilization & ROI" to track uptime availability, active hours, and revenue attribution.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Department</th>
                  <th className="py-3.5 px-5 font-semibold">Usage Days</th>
                  <th className="py-3.5 px-5 font-semibold">Active Hrs</th>
                  <th className="py-3.5 px-5 font-semibold">Downtime Hrs</th>
                  <th className="py-3.5 px-5 font-semibold">Availability</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Monthly Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.utilization.map((u) => {
                  const totalHrs = u.activeHoursMonth + u.standbyHoursMonth + u.downtimeHoursMonth;
                  const avail = totalHrs > 0 ? (((totalHrs - u.downtimeHoursMonth) / totalHrs) * 100).toFixed(1) : '100.0';
                  return (
                    <tr key={u.id}>
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{u.assetTag}</td>
                      <td className="py-3.5 px-5">{u.department}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{u.usageDaysMonth}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{u.activeHoursMonth}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{u.downtimeHoursMonth}</td>
                      <td className="py-3.5 px-5 font-mono font-semibold text-emerald-700 tabular-nums">{avail}%</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right">
                        ₹{(u.usageDaysMonth * u.revenuePerDayInr).toLocaleString('en-IN')}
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

export const ReportsAnalysisView: React.FC = () => {
  const { state, getEquipmentMtbf, openEhcModal } = useCmms();

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportBreakdownsCsv = () => {
    downloadCsv(
      `sunmedx-breakdown-mtbf-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Complaint Code', 'Asset Tag', 'Equipment', 'Department', 'Timestamp', 'Fault', 'Downtime Hrs', 'RCA', 'Returned To Service', 'Engineer Emp ID', 'Status'],
      state.breakdowns.map((b) => [
        b.complaintCode,
        b.assetTag,
        b.equipmentName,
        b.department,
        b.complaintAt,
        b.natureOfFault,
        b.downtimeHours,
        b.rcaSummary,
        b.returnedToServiceAt,
        `${b.engineerName} (${b.engineerEmpId})`,
        b.status,
      ])
    );
  };

  const exportInventoryCsv = () => {
    downloadCsv(
      `sunmedx-equipment-asset-master-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Asset Tag', 'Name', 'Category', 'Model', 'Manufacturer', 'Serial No', 'CDSCO Reg', 'Department', 'Status', 'Cal Sticker', 'Next Cal Date', 'MTBF Hrs'],
      state.equipments.map((v) => [
        v.assetTag,
        v.name,
        v.equipmentType,
        v.model,
        v.manufacturer,
        v.serialNumber,
        v.cdscoRegNo,
        v.department,
        v.status,
        v.calStickerNo,
        v.nextCalDate,
        getEquipmentMtbf(v.id).mtbfHours,
      ])
    );
  };

  const exportChecklistsCsv = () => {
    downloadCsv(
      `sunmedx-daily-preuse-checklists-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Shift', 'Asset Tag', 'Equipment', 'Department', 'Status', 'Signed By', 'Role', 'Reg No', 'In-Charge Countersign', 'Retain Until'],
      state.dailyChecklists.map((d) => [
        d.shiftDate,
        d.shift,
        d.assetTag,
        d.equipmentName,
        d.department,
        d.status,
        d.staffName,
        d.staffRole,
        d.staffRegNo,
        d.unitInChargeCountersign || 'Pending Weekly Review',
        d.retentionUntil,
      ])
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">NABH Assessment Dossiers, CSV Audit Extracts & Printable EHC Reports</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Reports & Analysis</h2>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          Print Summary
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Equipment Asset & MTBF Master CSV</h3>
            <p className="text-xs text-slate-500 mt-1.5">
              Hospital asset inventory with CDSCO registration, NABL calibration stickers, and calculated MTBF hours.
            </p>
          </div>
          <button
            onClick={exportInventoryCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-lg"
          >
            <Download className="w-4 h-4" />
            Download Asset CSV
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">IM.2 Breakdown & RCA Register CSV</h3>
            <p className="text-xs text-slate-500 mt-1.5">
              Complaint timestamps, downtime durations, spares cost, verification tests, and engineer ID sign-offs.
            </p>
          </div>
          <button
            onClick={exportBreakdownsCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-lg"
          >
            <Download className="w-4 h-4" />
            Download Breakdown CSV
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Daily Pre-Use Checklists CSV</h3>
            <p className="text-xs text-slate-500 mt-1.5">
              Shift signatures, weekly In-charge countersignatures, and 3-year NABH retention dates.
            </p>
          </div>
          <button
            onClick={exportChecklistsCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-lg"
          >
            <Download className="w-4 h-4" />
            Download Checklists CSV
          </button>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Direct Printable Equipment History Cards (EHC)</h3>
        {state.equipments.length === 0 ? (
          <p className="text-xs text-slate-500">No equipment registered yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {state.equipments.map((v) => (
              <button
                key={v.id}
                onClick={() => openEhcModal(v.id)}
                className="text-left p-4 border border-slate-200 hover:border-sky-400 rounded-lg transition-colors"
              >
                <div className="font-mono font-semibold text-slate-900">{v.assetTag}</div>
                <div className="text-slate-600 truncate mt-0.5">{v.name}</div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
