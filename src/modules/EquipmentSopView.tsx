import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { EQUIPMENT_TYPE_PRESETS } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import type { EquipmentSopItem } from '../types/cmms';

const SOP_CATEGORIES: Array<EquipmentSopItem['category']> = [
  'Critical Care',
  'OT & Anesthesia',
  'Monitoring & Diagnostics',
  'Renal & Dialysis',
  'Neonatal Care',
];

export const EquipmentSopView: React.FC = () => {
  const { state, addEquipmentSop, openEhcModal, focusedEquipmentId, setFocusedEquipmentId } = useCmms();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedSopId, setSelectedSopId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const focusedAsset = useMemo(
    () => (focusedEquipmentId ? state.equipments.find((e) => e.id === focusedEquipmentId) || null : null),
    [focusedEquipmentId, state.equipments]
  );

  const [newSop, setNewSop] = useState({
    sopCode: '',
    title: '',
    equipmentType: EQUIPMENT_TYPE_PRESETS[0],
    category: 'Critical Care' as EquipmentSopItem['category'],
    iecStandard: 'IS/IEC 60601-1',
    revision: 'Rev 1.0',
    approvedBy: '',
    startupChecklistText: '',
    alarmThresholdText: '',
    disinfectionProtocol: '',
    safetyPrecautionsText: '',
  });

  const filteredSops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.equipmentSops.filter((sop) => {
      if (categoryFilter !== 'ALL' && sop.category !== categoryFilter) return false;
      if (focusedAsset && !q && categoryFilter === 'ALL') {
        const typeMatch =
          sop.equipmentType.toLowerCase().includes(focusedAsset.equipmentType.toLowerCase()) ||
          focusedAsset.equipmentType.toLowerCase().includes(sop.equipmentType.toLowerCase()) ||
          sop.title.toLowerCase().includes(focusedAsset.name.split(' ')[0].toLowerCase());
        if (!typeMatch) return false;
      }
      if (!q) return true;
      return (
        sop.sopCode.toLowerCase().includes(q) ||
        sop.title.toLowerCase().includes(q) ||
        sop.equipmentType.toLowerCase().includes(q) ||
        sop.iecStandard.toLowerCase().includes(q)
      );
    });
  }, [state.equipmentSops, categoryFilter, search, focusedAsset]);

  const activeSop = useMemo(() => {
    if (selectedSopId) {
      const exact = filteredSops.find((s) => s.id === selectedSopId);
      if (exact) return exact;
    }
    return filteredSops[0] || null;
  }, [filteredSops, selectedSopId]);

  const matchingAssets = useMemo(() => {
    if (!activeSop) return [];
    return state.equipments.filter(
      (eq) =>
        eq.equipmentType.toLowerCase() === activeSop.equipmentType.toLowerCase() ||
        activeSop.title.toLowerCase().includes(eq.model.toLowerCase())
    );
  }, [activeSop, state.equipments]);

  const handleCreateSop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSop.sopCode.trim() || !newSop.title.trim()) return;
    const startupChecklist = newSop.startupChecklistText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const alarmThresholds = newSop.alarmThresholdText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [alarm, ...rest] = line.split('::');
        return {
          alarm: (alarm || line).trim(),
          action: rest.join('::').trim() || 'Inspect patient & escalate to Biomedical Engineering immediately.',
        };
      });
    const safetyPrecautions = newSop.safetyPrecautionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    addEquipmentSop({
      sopCode: newSop.sopCode.trim().toUpperCase(),
      title: newSop.title.trim(),
      equipmentType: newSop.equipmentType,
      category: newSop.category,
      iecStandard: newSop.iecStandard.trim() || 'IS/IEC 60601-1',
      revision: newSop.revision.trim() || 'Rev 1.0',
      approvedBy: newSop.approvedBy.trim() || 'Clinical & Biomedical Governance Lead',
      approvedDate: new Date().toISOString().slice(0, 10),
      startupChecklist:
        startupChecklist.length > 0
          ? startupChecklist
          : ['Verify mains power, battery reserve, and valid NABL calibration sticker before clinical use.'],
      alarmThresholds:
        alarmThresholds.length > 0
          ? alarmThresholds
          : [{ alarm: 'Critical Device Fault', action: 'Shift patient to backup unit and apply RED TAG quarantine.' }],
      disinfectionProtocol:
        newSop.disinfectionProtocol.trim() || 'Wipe external enclosure with hospital-approved 70% IPA wipes between cases.',
      safetyPrecautions:
        safetyPrecautions.length > 0
          ? safetyPrecautions
          : ['Never bypass interlock alarms or operate equipment with an expired calibration sticker.'],
    });

    setNewSop({
      sopCode: '',
      title: '',
      equipmentType: EQUIPMENT_TYPE_PRESETS[0],
      category: 'Critical Care',
      iecStandard: 'IS/IEC 60601-1',
      revision: 'Rev 1.0',
      approvedBy: '',
      startupChecklistText: '',
      alarmThresholdText: '',
      disinfectionProtocol: '',
      safetyPrecautionsText: '',
    });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-700">
            <BookOpen className="w-4 h-4" /> NABH & IEC Clinical Operations Library
          </div>
          <h2 className="text-xl font-bold text-slate-900 mt-1">Equipment Standard Operating Procedures (SOPs)</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Controlled bedside start-up checklists, alarm escalation thresholds, and infection-control disinfection protocols.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {focusedAsset && (
            <button
              type="button"
              onClick={() => setFocusedEquipmentId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100"
            >
              Filtered for {focusedAsset.assetTag} <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" /> Print Bedside Card
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> {showAddForm ? 'Close Form' : 'Publish New SOP'}
          </button>
        </div>
      </div>

      {/* Add SOP Drawer */}
      {showAddForm && (
        <form onSubmit={handleCreateSop} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-sky-600" /> Publish Controlled Equipment SOP
            </h3>
            <button type="button" onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SOP Code *</label>
              <input
                type="text"
                required
                placeholder="e.g. SOP-BME-006"
                value={newSop.sopCode}
                onChange={(e) => setNewSop({ ...newSop, sopCode: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">SOP Document Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. Neonatal Radiant Warmer Servo Mode & Skin Probe SOP"
                value={newSop.title}
                onChange={(e) => setNewSop({ ...newSop, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Equipment Category Preset</label>
              <select
                value={newSop.equipmentType}
                onChange={(e) => setNewSop({ ...newSop, equipmentType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {EQUIPMENT_TYPE_PRESETS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Group</label>
              <select
                value={newSop.category}
                onChange={(e) => setNewSop({ ...newSop, category: e.target.value as EquipmentSopItem['category'] })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {SOP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">IS / IEC Standard</label>
              <input
                type="text"
                value={newSop.iecStandard}
                onChange={(e) => setNewSop({ ...newSop, iecStandard: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Revision</label>
              <input
                type="text"
                value={newSop.revision}
                onChange={(e) => setNewSop({ ...newSop, revision: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Approved By (Medical & BME Leads)</label>
              <input
                type="text"
                placeholder="e.g. Dr. Anjali Kulkarni & Er. Aditya Kulkarni"
                value={newSop.approvedBy}
                onChange={(e) => setNewSop({ ...newSop, approvedBy: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pre-Use Start-Up Checks (one step per line)
              </label>
              <textarea
                rows={3}
                placeholder="Verify skin thermistor continuity&#10;Confirm 39 °C over-temperature cut-off indicator"
                value={newSop.startupChecklistText}
                onChange={(e) => setNewSop({ ...newSop, startupChecklistText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alarm Thresholds (format: Alarm Condition :: Clinical Action)
              </label>
              <textarea
                rows={3}
                placeholder="Skin Temp > 37.8 °C :: Inspect probe adhesion and check heater duty cycle."
                value={newSop.alarmThresholdText}
                onChange={(e) => setNewSop({ ...newSop, alarmThresholdText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Disinfection & Infection Control</label>
              <textarea
                rows={2}
                placeholder="Clean mattress tray and canopy guard with quaternary disinfectant wipes."
                value={newSop.disinfectionProtocol}
                onChange={(e) => setNewSop({ ...newSop, disinfectionProtocol: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Safety Precautions (one per line)</label>
              <textarea
                rows={2}
                placeholder="Never operate warmer in manual > 50% without timer alarm."
                value={newSop.safetyPrecautionsText}
                onChange={(e) => setNewSop({ ...newSop, safetyPrecautionsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800"
            >
              Save Controlled SOP
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by SOP code, equipment name, or IEC standard..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              categoryFilter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({state.equipmentSops.length})
          </button>
          {SOP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                categoryFilter === cat ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Split Master-Detail SOP Library */}
      {filteredSops.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <div className="text-base font-bold text-slate-800">No Matching Equipment SOPs Found</div>
          <p className="text-sm text-slate-500 mt-1">
            Publish a new controlled SOP or clear your search/category filter to inspect the hospital SOP library.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Index */}
          <div className="lg:col-span-4 space-y-2.5">
            {filteredSops.map((sop) => {
              const isSelected = activeSop?.id === sop.id;
              return (
                <button
                  key={sop.id}
                  type="button"
                  onClick={() => setSelectedSopId(sop.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-sky-50/70 border-sky-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-slate-900 text-white">
                      {sop.sopCode}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">{sop.revision}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-2 leading-snug">{sop.title}</div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
                    <span>{sop.category}</span>
                    <span className="font-mono text-[11px] text-sky-700">{sop.iecStandard}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detailed SOP Viewer */}
          {activeSop && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold font-mono px-2.5 py-1 rounded bg-slate-900 text-white">
                      {activeSop.sopCode}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-sky-50 text-sky-800 border border-sky-200">
                      {activeSop.iecStandard}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {activeSop.revision} · Approved {activeSop.approvedDate}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-2.5">{activeSop.title}</h3>
                  <div className="text-xs text-slate-500 mt-1">
                    Equipment Type: <span className="font-semibold text-slate-700">{activeSop.equipmentType}</span> ·
                    Authorized by <span className="font-semibold text-slate-700">{activeSop.approvedBy}</span>
                  </div>
                </div>
              </div>

              {/* Linked Fleet Assets */}
              {matchingAssets.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-sky-600" /> Linked Hospital Fleet Units (Click to open EHC)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {matchingAssets.map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => openEhcModal(eq.id)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:border-sky-400 hover:text-sky-800"
                      >
                        <span className="font-mono text-sky-700">{eq.assetTag}</span>
                        <span className="text-slate-400">·</span>
                        <span>{eq.department}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 1. Start-Up Safety Checklist */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 1. Pre-Use Start-Up Verification Checklist
                </h4>
                <ol className="space-y-2">
                  {activeSop.startupChecklist.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-800">
                      <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* 2. Alarm Thresholds & Escalation */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> 2. Alarm Thresholds & Immediate Clinical Response
                </h4>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Alarm / Condition</th>
                        <th className="px-4 py-2.5 font-semibold">Mandatory Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {activeSop.alarmThresholds.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-3 font-semibold text-amber-900 bg-amber-50/40 w-2/5">{row.alarm}</td>
                          <td className="px-4 py-3 text-slate-700">{row.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3. Disinfection & Safety */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-900 flex items-center gap-1.5 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-sky-700" /> 3. Disinfection & Infection Control
                  </h4>
                  <p className="text-sm text-slate-700 leading-relaxed">{activeSop.disinfectionProtocol}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5 mb-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-700" /> 4. Safety Precautions
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {activeSop.safetyPrecautions.map((p, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-rose-600 font-bold">•</span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
