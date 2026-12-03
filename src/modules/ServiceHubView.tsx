import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, ClipboardCheck, Copy, Download, FileText, KeyRound, Lock, Paperclip, Plus, ShieldCheck, UploadCloud } from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { useCmms } from '../store/useCmmsStore';
import { DailyChecklistEntry } from '../types/cmms';

export const ServiceHubView: React.FC = () => {
  const {
    state,
    authToken,
    focusedEquipmentId,
    addDailyChecklist,
    countersignWeeklyChecklist,
    addAmcRecord,
    addVendorServiceVisit,
    submitVendorPortalReport,
    verifyVendorSubmission,
    uploadCloudAttachment,
    createVendorPortalToken,
    openEhcModal,
  } = useCmms();
  const [activeTab, setActiveTab] = useState<'daily' | 'amc' | 'vendor_portal' | 'lifecycle'>('daily');
  const [showCheckForm, setShowCheckForm] = useState(false);
  const [showVisitFormId, setShowVisitFormId] = useState<string | null>(null);
  const [showAmcForm, setShowAmcForm] = useState(false);
  const [vpForm, setVpForm] = useState({
    vendorName: state.vendors[0]?.name ?? '',
    assetTag: state.equipments[0]?.assetTag ?? '',
    workOrderRef: '',
    certificateNo: '',
    summary: '',
    postServiceTestPassed: true,
  });
  const [vpFile, setVpFile] = useState<File | null>(null);
  const [vpSubmitting, setVpSubmitting] = useState(false);
  const [vpNotice, setVpNotice] = useState('');
  const [vpError, setVpError] = useState('');
  const [tokenVendor, setTokenVendor] = useState(state.vendors[0]?.name ?? '');
  const [tokenAssetTag, setTokenAssetTag] = useState(state.equipments[0]?.assetTag ?? '');
  const [tokenWorkOrderRef, setTokenWorkOrderRef] = useState('');
  const [tokenResult, setTokenResult] = useState<{ url: string; expiresAt?: string } | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const activeEquipments = state.equipments.filter((v) => v.status !== 'Condemned');

  const [chkForm, setChkForm] = useState({
    equipmentId: focusedEquipmentId || activeEquipments[0]?.id || '',
    shift: 'Morning' as 'Morning' | 'Evening' | 'Night',
    powerAndBattery: true,
    alarmsAndIndicators: true,
    sensorsAndCalibration: true,
    accessoriesAndTubing: true,
    cleanlinessAndSafety: true,
    staffName: '',
    staffRole: 'Registered Nurse' as DailyChecklistEntry['staffRole'],
    staffRegNo: '',
  });

  useEffect(() => {
    if (!focusedEquipmentId) return;
    const eq = state.equipments.find((item) => item.id === focusedEquipmentId);
    if (!eq) return;
    setChkForm((prev) => ({ ...prev, equipmentId: eq.id }));
    setVpForm((prev) => ({ ...prev, assetTag: eq.assetTag }));
    setTokenAssetTag(eq.assetTag);
  }, [focusedEquipmentId, state.equipments]);

  const [visitForm, setVisitForm] = useState({
    engineerName: '',
    summary: '',
    genuinePartsDeclared: true,
    postServiceTestPassed: true,
    reportRef: '',
  });

  const [amcForm, setAmcForm] = useState({
    contractCode: '',
    vendorId: state.vendors[0]?.id ?? '',
    vendorNameInput: '',
    contractType: 'CMC' as 'AMC' | 'CMC',
    annualCost: 0,
    isoCertNumber: '',
    engineerCredentials: '',
  });

  const handleSaveDailyCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedId = chkForm.equipmentId || activeEquipments[0]?.id;
    const eq = state.equipments.find((v) => v.id === selectedId);
    if (!eq || !chkForm.staffName.trim() || !chkForm.staffRegNo.trim()) return;
    const allPassed =
      chkForm.powerAndBattery &&
      chkForm.alarmsAndIndicators &&
      chkForm.sensorsAndCalibration &&
      chkForm.accessoriesAndTubing &&
      chkForm.cleanlinessAndSafety;
    const today = new Date().toISOString().slice(0, 10);
    const retainYear = Number(today.slice(0, 4)) + 3;
    addDailyChecklist({
      equipmentId: eq.id,
      assetTag: eq.assetTag,
      equipmentName: eq.name,
      department: eq.department,
      shiftDate: today,
      shift: chkForm.shift,
      checks: {
        powerAndBattery: chkForm.powerAndBattery,
        alarmsAndIndicators: chkForm.alarmsAndIndicators,
        sensorsAndCalibration: chkForm.sensorsAndCalibration,
        accessoriesAndTubing: chkForm.accessoriesAndTubing,
        cleanlinessAndSafety: chkForm.cleanlinessAndSafety,
      },
      status: allPassed ? 'Pass' : 'Fail - Flagged',
      staffName: chkForm.staffName.trim(),
      staffRole: chkForm.staffRole,
      staffRegNo: chkForm.staffRegNo.trim(),
      signedAt: new Date().toISOString().slice(0, 19),
      unitInChargeCountersign: '',
      countersignedAt: '',
      weeklyReviewPeriod: `${today.slice(0, 4)}-W${Math.ceil(new Date().getDate() / 7)}`,
      retentionUntil: `${retainYear}${today.slice(4)}`,
    });
    setShowCheckForm(false);
    setChkForm((f) => ({ ...f, staffName: '', staffRegNo: '' }));
  };

  const handleAddVisit = (e: React.FormEvent, amcId: string) => {
    e.preventDefault();
    if (!visitForm.engineerName.trim() || !visitForm.summary.trim()) return;
    addVendorServiceVisit(amcId, {
      date: new Date().toISOString().slice(0, 10),
      engineerName: visitForm.engineerName.trim(),
      summary: visitForm.summary.trim(),
      genuinePartsDeclared: visitForm.genuinePartsDeclared,
      postServiceTestPassed: visitForm.postServiceTestPassed,
      reportRef: visitForm.reportRef.trim() || `SVR-${Date.now().toString().slice(-4)}`,
    });
    setShowVisitFormId(null);
    setVisitForm({
      engineerName: '',
      summary: '',
      genuinePartsDeclared: true,
      postServiceTestPassed: true,
      reportRef: '',
    });
  };

  const handleAddAmc = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = state.vendors.find((v) => v.id === amcForm.vendorId);
    const vendorName = vendor?.name ?? amcForm.vendorNameInput.trim();
    if (!amcForm.contractCode.trim() || !vendorName) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
    addAmcRecord({
      contractCode: amcForm.contractCode.trim(),
      vendorId: vendor?.id ?? 'custom',
      vendorName,
      contractType: amcForm.contractType,
      equipmentIds: state.equipments.filter((v) => v.vendorId === vendor?.id).map((v) => v.id),
      startDate: today,
      endDate: nextYear,
      annualCost: amcForm.annualCost,
      agreementOnFile: true,
      isoCertNumber: amcForm.isoCertNumber.trim() || 'ISO 13485:2016',
      engineerCredentials: amcForm.engineerCredentials.trim() || 'Authorized Service Engineer',
      serviceVisits: [],
    });
    setShowAmcForm(false);
    setAmcForm((f) => ({ ...f, contractCode: '', vendorNameInput: '', annualCost: 0 }));
  };

  const handleVendorPortalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVpNotice('');
    setVpError('');
    setVpSubmitting(true);
    let attachmentKey: string | undefined;
    let attachmentName: string | undefined;
    if (vpFile) {
      const up = await uploadCloudAttachment(vpFile);
      if (!up.ok) {
        setVpSubmitting(false);
        setVpError(up.error || 'Certificate file upload failed.');
        return;
      }
      attachmentKey = up.objectKey;
      attachmentName = up.fileName || vpFile.name;
    }
    const res = await submitVendorPortalReport({
      ...vpForm,
      attachmentKey,
      attachmentName,
    });
    setVpSubmitting(false);
    if (!res.ok) {
      setVpError(res.error || 'Vendor submission failed.');
      return;
    }
    setVpNotice(`Submitted ${vpForm.certificateNo} for ${vpForm.assetTag} to BME Verification queue.`);
    setVpFile(null);
    setVpForm((prev) => ({ ...prev, workOrderRef: '', certificateNo: '', summary: '' }));
  };

  const handleMintVendorToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenError('');
    setTokenResult(null);
    setTokenBusy(true);
    const res = await createVendorPortalToken({
      vendorName: tokenVendor.trim() || 'Authorized NABL Lab',
      allowedAssetTag: tokenAssetTag.trim(),
      workOrderRef: tokenWorkOrderRef.trim(),
      validHours: 72,
    });
    setTokenBusy(false);
    if (!res.ok || !res.url) {
      setTokenError(res.error || 'Unable to generate external vendor portal link.');
      return;
    }
    setTokenResult({ url: res.url, expiresAt: res.expiresAt });
  };

  const handleDownloadVendorAttachment = async (objectKey: string, fileName?: string) => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/cloud/r2-object?key=${encodeURIComponent(objectKey)}`, { headers });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'vendor-certificate';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore transient download errors
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Daily Pre-Use Checklists, AMC/CMC Contracts, Sandboxed Vendor Deliverables &amp; Lifecycle
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Biomedical Service Hub
          </h2>
        </div>
        <SegmentedTabs
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              id: 'daily',
              label: 'Daily Pre-Use Checklist',
              count: state.dailyChecklists.length,
              icon: <ClipboardCheck className="w-3.5 h-3.5" />,
            },
            {
              id: 'amc',
              label: 'AMC/CMC Contracts',
              count: state.amcRecords.length,
              icon: <ShieldCheck className="w-3.5 h-3.5" />,
            },
            {
              id: 'vendor_portal',
              label: 'Vendor Portal',
              count: state.vendorSubmissions.length,
              icon: <UploadCloud className="w-3.5 h-3.5" />,
            },
            {
              id: 'lifecycle',
              label: 'Lifecycle',
              count: state.equipments.length,
              icon: <Activity className="w-3.5 h-3.5" />,
            },
          ]}
        />
      </div>

      {/* TAB 1: DAILY PRE-USE CHECKLIST */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-sky-700" />
                Shift Pre-Use Sign-Off & Weekly In-Charge Review
              </div>
              <p>
                Signed by Registered Nurse / Respiratory Therapist / OT Technician · Countersigned weekly by Unit/ICU In-charge · Retained 3 years.
              </p>
            </div>
            <button
              onClick={() => setShowCheckForm((s) => !s)}
              disabled={activeEquipments.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Log Shift Check
            </button>
          </div>

          {showCheckForm && activeEquipments.length > 0 && (
            <form onSubmit={handleSaveDailyCheck} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <h3 className="text-sm font-semibold text-slate-900">Daily Equipment Pre-Use Checklist</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Equipment</label>
                  <select
                    value={chkForm.equipmentId || activeEquipments[0]?.id}
                    onChange={(e) => setChkForm({ ...chkForm, equipmentId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {activeEquipments.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.assetTag} · {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Shift</label>
                  <select
                    value={chkForm.shift}
                    onChange={(e) => setChkForm({ ...chkForm, shift: e.target.value as 'Morning' | 'Evening' | 'Night' })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Role</label>
                  <select
                    value={chkForm.staffRole}
                    onChange={(e) => setChkForm({ ...chkForm, staffRole: e.target.value as DailyChecklistEntry['staffRole'] })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Registered Nurse">Registered Nurse</option>
                    <option value="Respiratory Therapist">Respiratory Therapist</option>
                    <option value="OT Technician">OT Technician</option>
                    <option value="Clinical User">Clinical User</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Staff Name *</label>
                  <input
                    required
                    placeholder="Full name"
                    value={chkForm.staffName}
                    onChange={(e) => setChkForm({ ...chkForm, staffName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Reg / Emp ID *</label>
                  <input
                    required
                    placeholder="e.g. RN-1024"
                    value={chkForm.staffRegNo}
                    onChange={(e) => setChkForm({ ...chkForm, staffRegNo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs pt-2">
                {[
                  ['powerAndBattery', 'AC mains & battery backup verified'],
                  ['alarmsAndIndicators', 'Audio/visual alarms & safety limits tested'],
                  ['sensorsAndCalibration', 'Self-test & sensor/O2 calibration passed (if applicable)'],
                  ['accessoriesAndTubing', 'Circuits, leads, probes & accessories intact'],
                  ['cleanlinessAndSafety', 'Sanitized & ready for clinical use'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={chkForm[key as keyof typeof chkForm] as boolean}
                      onChange={(e) => setChkForm({ ...chkForm, [key]: e.target.checked })}
                    />
                    <span className="text-slate-700">{label}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCheckForm(false)} className="px-3.5 py-2 text-xs text-slate-600">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg">
                  Sign & Save Checklist
                </button>
              </div>
            </form>
          )}

          {state.dailyChecklists.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No daily pre-use checklists logged yet</p>
              <p className="text-xs text-slate-500">
                {activeEquipments.length === 0
                  ? 'Register equipment in Asset Master first, then log daily shift pre-use checks here.'
                  : 'Click "Log Shift Check" to record a signed nurse, RT, or technician pre-use verification.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3.5 px-5 font-semibold">Date & Shift</th>
                      <th className="py-3.5 px-5 font-semibold">Equipment</th>
                      <th className="py-3.5 px-5 font-semibold">Pre-Use Status</th>
                      <th className="py-3.5 px-5 font-semibold">Signed By</th>
                      <th className="py-3.5 px-5 font-semibold">Unit / ICU In-Charge Weekly Countersign</th>
                      <th className="py-3.5 px-5 font-semibold">Retention</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.dailyChecklists.map((d) => {
                      const dept = state.departments.find((dp) => dp.name === d.department);
                      const defaultInCharge = dept?.inChargeName ?? `${d.department} In-charge`;
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-slate-900">{d.shiftDate}</div>
                            <div className="text-slate-500">{d.shift}</div>
                          </td>
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-mono font-medium text-slate-900">{d.assetTag}</div>
                            <div className="text-slate-500">{d.equipmentName} · {d.department}</div>
                          </td>
                          <td className="py-3.5 px-5 font-semibold">
                            <span className={d.status === 'Pass' ? 'text-emerald-700' : 'text-red-700'}>{d.status}</span>
                          </td>
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-medium text-slate-900">{d.staffName} ({d.staffRole})</div>
                            <div className="font-mono text-[11px] text-slate-500">{d.staffRegNo}</div>
                          </td>
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            {d.unitInChargeCountersign ? (
                              <div>
                                <div className="text-emerald-700 font-medium flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {d.unitInChargeCountersign}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">{d.countersignedAt.replace('T', ' ')}</div>
                              </div>
                            ) : (
                              <button
                                onClick={() => countersignWeeklyChecklist(d.id, defaultInCharge)}
                                className="px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-md"
                              >
                                Countersign Weekly Review
                              </button>
                            )}
                          </td>
                          <td className="py-3.5 px-5 font-mono text-slate-600 whitespace-nowrap">
                            Until {d.retentionUntil}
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
      )}

      {/* TAB 2: AMC/CMC VENDOR RECORDS (SECTION G) */}
      {activeTab === 'amc' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-700" />
                AMC / CMC Vendor Service Record
              </div>
              <p>
                Agreement on file · Vendor ISO qualification & engineer credentials · Service visit reports · Genuine part declarations · Post-service performance test reports.
              </p>
            </div>
            <button
              onClick={() => setShowAmcForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add AMC/CMC Contract
            </button>
          </div>

          {showAmcForm && (
            <form onSubmit={handleAddAmc} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <h3 className="text-sm font-semibold text-slate-900">Register OEM / Third-Party Service Contract</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  required
                  placeholder="Contract Code (e.g. CMC-2026-01)"
                  value={amcForm.contractCode}
                  onChange={(e) => setAmcForm({ ...amcForm, contractCode: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                {state.vendors.length > 0 ? (
                  <select
                    value={amcForm.vendorId}
                    onChange={(e) => setAmcForm({ ...amcForm, vendorId: e.target.value })}
                    className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {state.vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    placeholder="Vendor / OEM Name"
                    value={amcForm.vendorNameInput}
                    onChange={(e) => setAmcForm({ ...amcForm, vendorNameInput: e.target.value })}
                    className="px-3 py-2 border border-slate-200 rounded-lg"
                  />
                )}
                <div className="flex gap-2">
                  <select
                    value={amcForm.contractType}
                    onChange={(e) => setAmcForm({ ...amcForm, contractType: e.target.value as 'AMC' | 'CMC' })}
                    className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="CMC">CMC</option>
                    <option value="AMC">AMC</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Annual Cost ₹"
                    value={amcForm.annualCost}
                    onChange={(e) => setAmcForm({ ...amcForm, annualCost: Number(e.target.value) })}
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <input
                  placeholder="ISO Certification (e.g. ISO 13485:2016)"
                  value={amcForm.isoCertNumber}
                  onChange={(e) => setAmcForm({ ...amcForm, isoCertNumber: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  placeholder="Service Engineer Credentials"
                  value={amcForm.engineerCredentials}
                  onChange={(e) => setAmcForm({ ...amcForm, engineerCredentials: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAmcForm(false)} className="px-3 py-2 text-slate-600">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
                  Save Contract
                </button>
              </div>
            </form>
          )}

          {state.amcRecords.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
              No AMC or CMC vendor service contracts recorded yet.
            </div>
          ) : (
            <div className="space-y-5">
              {state.amcRecords.map((amc) => (
                <div key={amc.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="font-mono text-xs text-slate-500">
                        {amc.contractCode} · {amc.contractType} · {amc.startDate} to {amc.endDate}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{amc.vendorName}</h3>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        ₹{amc.annualCost.toLocaleString('en-IN')}/yr
                      </span>
                      <button
                        onClick={() => setShowVisitFormId(showVisitFormId === amc.id ? null : amc.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-lg"
                      >
                        + Log Service Visit
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="text-slate-500">Agreement On File</div>
                      <div className="font-semibold text-emerald-700 mt-0.5">
                        {amc.agreementOnFile ? 'Verified & Archived' : 'Pending'}
                      </div>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="text-slate-500">Vendor ISO Qualification</div>
                      <div className="font-mono font-medium text-slate-900 mt-0.5">{amc.isoCertNumber}</div>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="text-slate-500">Engineer Credentials</div>
                      <div className="font-medium text-slate-900 mt-0.5">{amc.engineerCredentials}</div>
                    </div>
                  </div>

                  {showVisitFormId === amc.id && (
                    <form onSubmit={(e) => handleAddVisit(e, amc.id)} className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          required
                          placeholder="Service Engineer Name"
                          value={visitForm.engineerName}
                          onChange={(e) => setVisitForm({ ...visitForm, engineerName: e.target.value })}
                          className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                        <input
                          placeholder="Service Report Ref"
                          value={visitForm.reportRef}
                          onChange={(e) => setVisitForm({ ...visitForm, reportRef: e.target.value })}
                          className="px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                        />
                        <input
                          required
                          placeholder="Service summary & parts replaced"
                          value={visitForm.summary}
                          onChange={(e) => setVisitForm({ ...visitForm, summary: e.target.value })}
                          className="px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={visitForm.genuinePartsDeclared}
                              onChange={(e) => setVisitForm({ ...visitForm, genuinePartsDeclared: e.target.checked })}
                            />
                            Genuine OEM parts declared
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={visitForm.postServiceTestPassed}
                              onChange={(e) => setVisitForm({ ...visitForm, postServiceTestPassed: e.target.checked })}
                            />
                            Post-service performance test passed
                          </label>
                        </div>
                        <button type="submit" className="px-3.5 py-1.5 bg-[#0B7CB8] text-white font-semibold rounded-lg">
                          Save Visit
                        </button>
                      </div>
                    </form>
                  )}

                  {amc.serviceVisits.length > 0 && (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Date</th>
                            <th className="py-2.5 px-4 font-semibold">Report Ref</th>
                            <th className="py-2.5 px-4 font-semibold">Engineer</th>
                            <th className="py-2.5 px-4 font-semibold">Summary</th>
                            <th className="py-2.5 px-4 font-semibold">Genuine Parts</th>
                            <th className="py-2.5 px-4 font-semibold">Post-Service Test</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {amc.serviceVisits.map((sv) => (
                            <tr key={sv.id}>
                              <td className="py-2.5 px-4 font-mono">{sv.date}</td>
                              <td className="py-2.5 px-4 font-mono">{sv.reportRef}</td>
                              <td className="py-2.5 px-4">{sv.engineerName}</td>
                              <td className="py-2.5 px-4">{sv.summary}</td>
                              <td className="py-2.5 px-4 font-medium text-emerald-700">
                                {sv.genuinePartsDeclared ? 'Certified' : 'Pending'}
                              </td>
                              <td className="py-2.5 px-4 font-medium text-emerald-700">
                                {sv.postServiceTestPassed ? 'PASS' : 'Pending'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SANDBOXED EXTERNAL VENDOR & NABL LAB PORTAL */}
      {activeTab === 'vendor_portal' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#0B7CB8]" />
                  Sandboxed External OEM / NABL Lab Deliverable Portal
                </h3>
                <p className="text-slate-500 mt-0.5">
                  External partners submit calibration certificates and field service reports into a sandboxed queue — records enter the Equipment History Card only after BME Admin sign-off.
                </p>
              </div>
              <span className="font-mono text-slate-500 shrink-0">Zero Trust Scoped</span>
            </div>

            <form onSubmit={handleVendorPortalSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                required
                placeholder="Vendor / NABL Lab Name *"
                value={vpForm.vendorName}
                onChange={(e) => setVpForm({ ...vpForm, vendorName: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg"
              />
              <input
                required
                placeholder="Asset Tag (e.g. SMX-ICU-001) *"
                value={vpForm.assetTag}
                onChange={(e) => setVpForm({ ...vpForm, assetTag: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
              <input
                required
                placeholder="NABL / OEM Certificate No *"
                value={vpForm.certificateNo}
                onChange={(e) => setVpForm({ ...vpForm, certificateNo: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
              <input
                placeholder="Work Order / PO Ref (Optional)"
                value={vpForm.workOrderRef}
                onChange={(e) => setVpForm({ ...vpForm, workOrderRef: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
              <input
                required
                placeholder="Service summary, replaced spares & calibration delta *"
                value={vpForm.summary}
                onChange={(e) => setVpForm({ ...vpForm, summary: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
              />
              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={vpForm.postServiceTestPassed}
                      onChange={(e) => setVpForm({ ...vpForm, postServiceTestPassed: e.target.checked })}
                    />
                    Post-service performance &amp; safety check passed per IEC 60601-1
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5 text-[#0B7CB8]" />
                    <span>{vpFile ? vpFile.name : 'Attach NABL PDF / Photo'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*,.csv"
                      onChange={(e) => setVpFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={vpSubmitting}
                  className="px-4 py-2 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                >
                  {vpSubmitting ? 'Uploading Deliverable...' : 'Submit Deliverable to Verification Queue'}
                </button>
              </div>
            </form>

            {vpError && <div className="text-red-700 font-medium">{vpError}</div>}
            {vpNotice && <div className="text-emerald-700 font-semibold">{vpNotice}</div>}
          </div>

          {state.activeRole !== 'clinical_user' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0B7CB8]" />
                  Generate Scoped External Vendor Link (72h Zero Trust Token)
                </h4>
                <p className="text-slate-500 mt-0.5">
                  Issue an isolated link restricted to one asset tag so external NABL labs or OEM service engineers can upload certificates without staff workspace access.
                </p>
              </div>
              <form onSubmit={handleMintVendorToken} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <input
                  required
                  placeholder="NABL Lab / OEM Vendor *"
                  value={tokenVendor}
                  onChange={(e) => setTokenVendor(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  required
                  placeholder="Allowed Asset Tag *"
                  value={tokenAssetTag}
                  onChange={(e) => setTokenAssetTag(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  placeholder="Work Order / PO Ref"
                  value={tokenWorkOrderRef}
                  onChange={(e) => setTokenWorkOrderRef(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <button
                  type="submit"
                  disabled={tokenBusy}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                >
                  {tokenBusy ? 'Minting Token...' : 'Create External Partner Link'}
                </button>
              </form>
              {tokenError && <div className="text-red-700 font-medium">{tokenError}</div>}
              {tokenResult && (
                <div className="p-3.5 rounded-lg border border-sky-200 bg-sky-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      Scoped Portal URL {tokenResult.expiresAt ? `(Expires ${tokenResult.expiresAt.slice(0, 16).replace('T', ' ')})` : ''}
                    </div>
                    <div className="font-mono text-[11px] text-sky-900 truncate mt-0.5">{tokenResult.url}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(tokenResult.url);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-sky-200 text-sky-800 font-semibold shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              )}
            </div>
          )}

          {state.vendorSubmissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              No external vendor deliverables queued yet.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Submitted</th>
                      <th className="py-3 px-4 font-semibold">Vendor</th>
                      <th className="py-3 px-4 font-semibold">Asset &amp; Cert</th>
                      <th className="py-3 px-4 font-semibold">Summary</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">BME Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.vendorSubmissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {sub.submittedAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{sub.vendorName}</td>
                        <td className="py-3 px-4 font-mono">
                          <div className="font-semibold text-slate-900">{sub.assetTag}</div>
                          <div className="text-[11px] text-slate-500">{sub.certificateNo}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-md">
                          <div>{sub.summary}</div>
                          {sub.attachmentKey && (
                            <button
                              type="button"
                              onClick={() => handleDownloadVendorAttachment(sub.attachmentKey!, sub.attachmentName)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{sub.attachmentName || 'Certificate Attachment'}</span>
                              <Download className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          <span
                            className={
                              sub.status === 'Verified into EHC'
                                ? 'text-emerald-700'
                                : sub.status === 'Rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {sub.status === 'Pending BME Verification' && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => verifyVendorSubmission(sub.id, true)}
                                className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold cursor-pointer"
                              >
                                Verify into EHC
                              </button>
                              <button
                                type="button"
                                onClick={() => verifyVendorSubmission(sub.id, false)}
                                className="px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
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
      )}

      {/* TAB 4: LIFECYCLE */}
      {activeTab === 'lifecycle' && (
        state.equipments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
            No equipment registered in Asset Master yet.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3.5 px-5 font-semibold">Asset Tag</th>
                    <th className="py-3.5 px-5 font-semibold">Equipment</th>
                    <th className="py-3.5 px-5 font-semibold">Commissioned</th>
                    <th className="py-3.5 px-5 font-semibold">Operating Hrs</th>
                    <th className="py-3.5 px-5 font-semibold">Last PM</th>
                    <th className="py-3.5 px-5 font-semibold">Last Cal</th>
                    <th className="py-3.5 px-5 font-semibold">Status</th>
                    <th className="py-3.5 px-5 font-semibold text-right">EHC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.equipments.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{v.assetTag}</td>
                      <td className="py-3.5 px-5">{v.name} ({v.equipmentType})</td>
                      <td className="py-3.5 px-5 font-mono">{v.commissioningDate}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">{v.operatingHours.toLocaleString()}</td>
                      <td className="py-3.5 px-5 font-mono">{v.lastPmDate}</td>
                      <td className="py-3.5 px-5 font-mono">{v.lastCalDate}</td>
                      <td className="py-3.5 px-5 font-semibold">{v.status}</td>
                      <td className="py-3.5 px-5 text-right">
                        <button onClick={() => openEhcModal(v.id)} className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium">
                          <FileText className="w-3.5 h-3.5" />
                          EHC
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
};
