import React, { useState } from 'react';
import { FileCheck2, Plus, Search, Tag } from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { EQUIPMENT_TYPE_PRESETS } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import { CriticalityClass, EquipmentAsset, EquipmentStatus } from '../types/cmms';

export const AssetMasterView: React.FC = () => {
  const { state, addEquipment, updateEquipmentStatus, openEhcModal, getEquipmentMtbf } = useCmms();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | EquipmentStatus>('All');
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    assetTag: '',
    name: '',
    equipmentType: EQUIPMENT_TYPE_PRESETS[0],
    customType: '',
    model: '',
    manufacturer: '',
    serialNumber: '',
    cdscoRegNo: '',
    department: state.departments[0]?.name ?? 'MICU',
    locationDetail: '',
    site: state.sites[0]?.name ?? 'Main Hospital',
    criticality: 'Life-Support / High Risk' as CriticalityClass,
    purchaseCost: 0,
    amcCmcType: 'Warranty' as EquipmentAsset['amcCmcType'],
    vendorId: state.vendors[0]?.id ?? '',
    calStickerNo: '',
    operatingHours: 0,
    include80601: false,
  });

  const filtered = state.equipments.filter((v) => {
    const matchesStatus = statusFilter === 'All' || v.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      v.assetTag.toLowerCase().includes(q) ||
      v.name.toLowerCase().includes(q) ||
      v.equipmentType.toLowerCase().includes(q) ||
      v.serialNumber.toLowerCase().includes(q) ||
      v.department.toLowerCase().includes(q) ||
      v.manufacturer.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.assetTag.trim() || !form.name.trim() || !form.serialNumber.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextPm = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
    const nextCal = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
    const resolvedType = form.customType.trim() || form.equipmentType;
    const isVent = resolvedType.toLowerCase().includes('ventilator') || form.include80601;

    addEquipment({
      assetTag: form.assetTag.trim(),
      name: form.name.trim(),
      equipmentType: resolvedType,
      model: form.model.trim() || 'Standard',
      manufacturer: form.manufacturer.trim() || 'OEM',
      serialNumber: form.serialNumber.trim(),
      cdscoRegNo: form.cdscoRegNo.trim() || 'Pending CDSCO Entry',
      iecStandards: isVent ? ['IS/IEC 60601-1', 'IS/IEC 80601-2-12'] : ['IS/IEC 60601-1'],
      department: form.department.trim() || 'General',
      locationDetail: form.locationDetail.trim() || 'Bay 01',
      site: form.site.trim() || 'Main Hospital',
      criticality: form.criticality,
      status: 'Active',
      purchaseDate: today,
      commissioningDate: today,
      purchaseCost: form.purchaseCost,
      warrantyEnd: nextCal,
      amcCmcType: form.amcCmcType,
      vendorId: form.vendorId,
      operatingHours: form.operatingHours,
      lastPmDate: today,
      nextPmDate: nextPm,
      lastCalDate: today,
      nextCalDate: nextCal,
      calStickerNo: form.calStickerNo.trim() || 'CAL-PENDING',
      calStatus: 'Valid',
      segregatedTag: '',
      notes: 'Registered in Biomedical Asset Master.',
    });
    setShowAdd(false);
    setForm((f) => ({
      ...f,
      assetTag: '',
      name: '',
      model: '',
      manufacturer: '',
      serialNumber: '',
      cdscoRegNo: '',
      calStickerNo: '',
    }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Hospital Biomedical Equipment Registry, Risk Classification & Equipment History Cards
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Biomedical Asset Master
          </h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Register Equipment
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Register Biomedical Equipment (Identity + CDSCO + IEC Standards)
            </h3>
            <button type="button" onClick={() => setShowAdd(false)} className="text-xs text-slate-500 hover:text-slate-900">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Asset Tag *</label>
              <input
                required
                placeholder="e.g. BME-MON-ICU-01"
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Equipment Name *</label>
              <input
                required
                placeholder="e.g. Multiparameter Monitor / Ventilator"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Equipment Category</label>
              <select
                value={form.equipmentType}
                onChange={(e) => setForm({ ...form, equipmentType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {EQUIPMENT_TYPE_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Or Custom Category</label>
              <input
                placeholder="Optional custom type"
                value={form.customType}
                onChange={(e) => setForm({ ...form, customType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Manufacturer *</label>
              <input
                required
                placeholder="e.g. Philips / Dräger / GE / Mindray"
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Model *</label>
              <input
                required
                placeholder="e.g. IntelliVue MX700 / Evita V800"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Serial Number *</label>
              <input
                required
                placeholder="Manufacturer Serial No."
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Department / Ward *</label>
              <input
                required
                list="dept-suggestions"
                placeholder="e.g. MICU, OT-1, Dialysis, ER"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <datalist id="dept-suggestions">
                {state.departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Bed / Room / Bay</label>
              <input
                placeholder="e.g. Bed 04 / OT-2"
                value={form.locationDetail}
                onChange={(e) => setForm({ ...form, locationDetail: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Criticality Classification</label>
              <select
                value={form.criticality}
                onChange={(e) => setForm({ ...form, criticality: e.target.value as CriticalityClass })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Life-Support / High Risk">Life-Support / High Risk</option>
                <option value="Medium Risk">Medium Risk</option>
                <option value="Low Risk">Low Risk</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">CDSCO Registration No.</label>
              <input
                placeholder="CDSCO MDR 2017 Reg No."
                value={form.cdscoRegNo}
                onChange={(e) => setForm({ ...form, cdscoRegNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Calibration Sticker No.</label>
              <input
                placeholder="e.g. NABL-CAL-2026-001"
                value={form.calStickerNo}
                onChange={(e) => setForm({ ...form, calStickerNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 text-xs">
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.include80601}
                onChange={(e) => setForm({ ...form, include80601: e.target.checked })}
              />
              <span>Applies IS/IEC 80601-2-12 (Critical Care Ventilator standard) in addition to IS/IEC 60601-1</span>
            </label>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors"
            >
              Save Equipment & Generate EHC
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search asset tag, equipment name, type, serial no, or department..."
            className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
          />
        </div>
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={(['All', 'Active', 'Under Repair', 'Idle', 'Condemned'] as const).map((st) => ({
            id: st,
            label: st,
            count:
              st === 'All'
                ? state.equipments.length
                : state.equipments.filter((v) => v.status === st).length,
          }))}
        />
      </div>

      {/* Empty State or Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            {state.equipments.length === 0 ? 'No biomedical equipment registered yet' : 'No matching equipment found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add hospital assets (e.g., ventilators, patient monitors, defibrillators, infusion pumps, anesthesia machines) to start tracking NABH EHC, PPM, calibrations, and breakdowns.
          </p>
          {state.equipments.length === 0 && (
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Register First Equipment
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Asset Tag / Serial</th>
                  <th className="py-3.5 px-5 font-semibold">Equipment & Type</th>
                  <th className="py-3.5 px-5 font-semibold">Department & Location</th>
                  <th className="py-3.5 px-5 font-semibold">CDSCO & IEC</th>
                  <th className="py-3.5 px-5 font-semibold">Cal Sticker</th>
                  <th className="py-3.5 px-5 font-semibold">MTBF / Faults</th>
                  <th className="py-3.5 px-5 font-semibold">Status & Tagging</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((v) => {
                  const { mtbfHours, failureCount, needsFormalRca } = getEquipmentMtbf(v.id);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{v.assetTag}</div>
                        <div className="font-mono text-[11px] text-slate-500">SN: {v.serialNumber}</div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{v.name}</div>
                        <div className="text-slate-500">
                          {v.equipmentType} · {v.manufacturer} {v.model}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="text-slate-900 font-medium">{v.department}</div>
                        <div className="text-slate-500">{v.locationDetail}</div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-mono text-[11px] text-slate-800">{v.cdscoRegNo}</div>
                        <div className="text-[11px] text-slate-500">{v.iecStandards.join(' / ')}</div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-mono text-[11px] text-slate-800">{v.calStickerNo}</div>
                        <div
                          className={`text-[11px] font-semibold ${
                            v.calStatus === 'Valid' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {v.calStatus} · Due {v.nextCalDate}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap font-mono tabular-nums">
                        <div className="text-slate-900 font-semibold">{mtbfHours.toLocaleString()} hrs</div>
                        <div className={`text-[11px] ${needsFormalRca ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                          {failureCount} fault(s) {needsFormalRca ? '· RCA Req' : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div
                          className={`font-semibold ${
                            v.status === 'Active'
                              ? 'text-emerald-700'
                              : v.status === 'Idle'
                                ? 'text-sky-700'
                                : 'text-red-700'
                          }`}
                        >
                          {v.status}
                        </div>
                        {v.segregatedTag && (
                          <div className="text-[11px] text-red-700 max-w-[200px] truncate" title={v.segregatedTag}>
                            <Tag className="w-3 h-3 inline mr-1" />
                            {v.segregatedTag}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => openEhcModal(v.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-md transition-colors"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          EHC
                        </button>
                        {v.status === 'Active' && (
                          <button
                            onClick={() =>
                              updateEquipmentStatus(
                                v.id,
                                'Condemned',
                                'CONDEMNED TAG: Segregated from clinical area'
                              )
                            }
                            className="px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                          >
                            Segregate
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
