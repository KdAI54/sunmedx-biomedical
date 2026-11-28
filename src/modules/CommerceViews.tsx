import React, { useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { EQUIPMENT_TYPE_PRESETS } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import { ProcurementRequest } from '../types/cmms';

export const ProcurementHubView: React.FC = () => {
  const { state, addProcurement, advanceProcurement } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Spare Parts' as ProcurementRequest['category'],
    department: '',
    vendorName: state.vendors[0]?.name ?? '',
    estimatedCost: 0,
    cdscoVerified: true,
    bisCompliant: true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addProcurement({
      reqCode: `PR-${new Date().getFullYear()}-${String(state.procurements.length + 1).padStart(3, '0')}`,
      ...form,
      department: form.department.trim() || 'Biomedical',
      vendorName: form.vendorName.trim() || 'Authorized Vendor',
      stage: 'Requested',
      requestedBy: 'BME Admin',
      requestedDate: new Date().toISOString().slice(0, 10),
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, title: '', estimatedCost: 0 }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">CDSCO Medical Device Rules 2017 & BIS Compliance Procurement Gate</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Procurement Hub</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Requisition
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Item / spare / service description"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
          />
          <input
            type="number"
            value={form.estimatedCost}
            onChange={(e) => setForm({ ...form, estimatedCost: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
            placeholder="Est. Cost ₹"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Submit Requisition
          </button>
        </form>
      )}

      {state.procurements.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No procurement requisitions logged yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Req Code</th>
                  <th className="py-3.5 px-5 font-semibold">Item & Department</th>
                  <th className="py-3.5 px-5 font-semibold">Vendor</th>
                  <th className="py-3.5 px-5 font-semibold">Est. Cost</th>
                  <th className="py-3.5 px-5 font-semibold">CDSCO / BIS</th>
                  <th className="py-3.5 px-5 font-semibold">Stage</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.procurements.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{p.reqCode}</td>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{p.title}</div>
                      <div className="text-slate-500">{p.category} · {p.department}</div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">{p.vendorName}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">₹{p.estimatedCost.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 px-5 text-emerald-700 font-medium">
                      {p.cdscoVerified && p.bisCompliant ? 'Verified' : 'Check Req'}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{p.stage}</td>
                    <td className="py-3.5 px-5 text-right">
                      {p.stage !== 'Delivered' && (
                        <button
                          onClick={() => advanceProcurement(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold rounded-md"
                        >
                          Advance <ArrowRight className="w-3 h-3" />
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

export const NewPurchaseView: React.FC = () => {
  const { state, addNewPurchase, advanceNewPurchaseIqOqPq } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    equipmentName: '',
    equipmentType: EQUIPMENT_TYPE_PRESETS[0],
    manufacturer: '',
    targetDepartment: '',
    qty: 1,
    unitCost: 0,
    cdscoRegNo: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.equipmentName.trim()) return;
    addNewPurchase({
      poCode: `CAPEX-PO-${new Date().getFullYear()}-${String(state.newPurchases.length + 1).padStart(2, '0')}`,
      ...form,
      targetDepartment: form.targetDepartment.trim() || 'Clinical Unit',
      manufacturer: form.manufacturer.trim() || 'OEM',
      cdscoRegNo: form.cdscoRegNo.trim() || 'Pending',
      iecVerified: true,
      iqOqPqStatus: 'Pending IQ',
      expectedDelivery: new Date().toISOString().slice(0, 10),
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, equipmentName: '', manufacturer: '', cdscoRegNo: '', unitCost: 0 }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">New Biomedical Equipment Acquisition · IQ / OQ / PQ Commissioning</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">New Purchase & Commissioning</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Equipment PO
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            value={form.equipmentName}
            onChange={(e) => setForm({ ...form, equipmentName: e.target.value })}
            placeholder="Equipment & Model"
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <select
            value={form.equipmentType}
            onChange={(e) => setForm({ ...form, equipmentType: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            {EQUIPMENT_TYPE_PRESETS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            value={form.cdscoRegNo}
            onChange={(e) => setForm({ ...form, cdscoRegNo: e.target.value })}
            placeholder="CDSCO Reg No"
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Create CapEx PO
          </button>
        </form>
      )}

      {state.newPurchases.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No new capital equipment purchase orders logged yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">PO Code</th>
                  <th className="py-3.5 px-5 font-semibold">Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Target Dept</th>
                  <th className="py-3.5 px-5 font-semibold">Qty & Cost</th>
                  <th className="py-3.5 px-5 font-semibold">CDSCO & IEC</th>
                  <th className="py-3.5 px-5 font-semibold">IQ / OQ / PQ Stage</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Commissioning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.newPurchases.map((po) => (
                  <tr key={po.id}>
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{po.poCode}</td>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{po.equipmentName}</div>
                      <div className="text-slate-500">{po.equipmentType} · {po.manufacturer}</div>
                    </td>
                    <td className="py-3.5 px-5">{po.targetDepartment}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">
                      {po.qty} × ₹{po.unitCost.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-emerald-700">{po.cdscoRegNo} · Verified</td>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{po.iqOqPqStatus}</td>
                    <td className="py-3.5 px-5 text-right">
                      {po.iqOqPqStatus !== 'PQ Passed & Commissioned' && (
                        <button
                          onClick={() => advanceNewPurchaseIqOqPq(po.id)}
                          className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold rounded-md"
                        >
                          Advance IQ/OQ/PQ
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

export const SupplyChainView: React.FC = () => {
  const { state, adjustSpareStock, addSpareItem } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    partNumber: '',
    name: '',
    compatibleEquipment: 'General Biomedical Equipment',
    category: 'Sensors' as const,
    stockQty: 5,
    minReorderLevel: 2,
    unitCost: 0,
    vendorName: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.partNumber.trim() || !form.name.trim()) return;
    addSpareItem({
      ...form,
      lastRestocked: new Date().toISOString().slice(0, 10),
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, partNumber: '', name: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Biomedical Spares, Sensors, Batteries, Probes & Consumables Inventory</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Supply Chain & Spares Inventory</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Spare SKU
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Part Number"
            value={form.partNumber}
            onChange={(e) => setForm({ ...form, partNumber: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <input
            required
            placeholder="Spare / Accessory Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <input
            type="number"
            placeholder="Initial Qty"
            value={form.stockQty}
            onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Save SKU
          </button>
        </form>
      )}

      {state.spares.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No spare parts or consumables added to inventory yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Part Number</th>
                  <th className="py-3.5 px-5 font-semibold">Spare / Consumable</th>
                  <th className="py-3.5 px-5 font-semibold">Compatible Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Stock / Min</th>
                  <th className="py-3.5 px-5 font-semibold">Unit Cost</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Stock Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.spares.map((sp) => {
                  const low = sp.stockQty <= sp.minReorderLevel;
                  return (
                    <tr key={sp.id}>
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">{sp.partNumber}</td>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{sp.name}</div>
                        <div className="text-slate-500">{sp.category}</div>
                      </td>
                      <td className="py-3.5 px-5 text-slate-700">{sp.compatibleEquipment}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">
                        <span className={low ? 'text-red-700 font-bold' : 'text-slate-900 font-semibold'}>
                          {sp.stockQty}
                        </span>{' '}
                        / min {sp.minReorderLevel} {low ? '· LOW' : ''}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">₹{sp.unitCost.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => adjustSpareStock(sp.id, 1, 'GRN Restock', 'BME Stores')}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-medium"
                        >
                          +1 Inward
                        </button>
                        <button
                          onClick={() => adjustSpareStock(sp.id, -1, 'Issued to Maintenance', 'BME Duty Eng')}
                          className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded font-medium"
                        >
                          -1 Issue
                        </button>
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
