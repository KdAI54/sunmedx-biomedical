import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Mic,
  Paperclip,
  QrCode,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export const QrPointOfWorkModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialTag?: string;
}> = ({ open, onClose, initialTag }) => {
  const {
    state,
    setActiveModule,
    setFocusedEquipmentId,
    openEhcModal,
    addBreakdown,
    uploadCloudAttachment,
    getLatestAssetRiskScore,
    currentUser,
  } = useCmms();
  const [queryTag, setQueryTag] = useState(initialTag || '');
  const [quickFault, setQuickFault] = useState('');
  const [listening, setListening] = useState(false);
  const [faultNotice, setFaultNotice] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [uploadingFault, setUploadingFault] = useState(false);

  useEffect(() => {
    if (open && initialTag) {
      setQueryTag(initialTag);
    }
  }, [open, initialTag]);

  const matchedAsset = useMemo(() => {
    const q = queryTag.trim().toLowerCase();
    if (!q) return state.equipments[0] || null;
    return (
      state.equipments.find(
        (e) =>
          e.assetTag.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.serialNumber.toLowerCase().includes(q)
      ) || null
    );
  }, [queryTag, state.equipments]);

  if (!open) return null;

  const latestRisk = matchedAsset ? getLatestAssetRiskScore(matchedAsset.id) : null;

  const startVoiceNote = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setFaultNotice('Voice dictation is not supported in this browser; please type the fault summary.');
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    setFaultNotice('');
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuickFault((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleQuickFaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedAsset || !quickFault.trim()) return;
    setUploadingFault(true);
    setFaultNotice('');
    let attachmentKey: string | undefined;
    let attachmentName: string | undefined;
    if (attachmentFile) {
      const up = await uploadCloudAttachment(attachmentFile);
      if (up.ok && up.objectKey) {
        attachmentKey = up.objectKey;
        attachmentName = up.fileName || attachmentFile.name;
      }
    }
    const nowIso = new Date().toISOString().slice(0, 16);
    const code = `CMP-${new Date().getFullYear()}-${String(state.breakdowns.length + 1).padStart(4, '0')}`;
    addBreakdown({
      complaintCode: code,
      equipmentId: matchedAsset.id,
      assetTag: matchedAsset.assetTag,
      equipmentName: matchedAsset.name,
      department: matchedAsset.department,
      complaintAt: nowIso,
      natureOfFault: quickFault.trim(),
      reportedBy: currentUser?.name || 'Bedside Clinical Staff',
      downtimeStart: nowIso,
      downtimeEnd: '',
      downtimeHours: 0,
      rcaSummary: 'Triage queued via Point-of-Work QR Drawer',
      correctiveAction: 'Unit tagged for biomedical inspection.',
      sparePartsUsed: [],
      returnedToServiceAt: '',
      verificationTestResult: 'Pending repair',
      engineerName: 'Duty BME',
      engineerEmpId: 'BME-ONCALL',
      status: 'Open',
      criticality: matchedAsset.criticality.includes('Life-Support') ? 'Critical' : 'High',
      escalationLevel: matchedAsset.criticality.includes('Life-Support') ? 2 : 1,
      attachmentKey,
      attachmentName,
    });
    setUploadingFault(false);
    setQuickFault('');
    setAttachmentFile(null);
    setFaultNotice(
      attachmentName
        ? `Work order ${code} logged for ${matchedAsset.assetTag} with evidence (${attachmentName}).`
        : `Work order ${code} logged for ${matchedAsset.assetTag}.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border border-white/80 bg-white/95 backdrop-blur-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#0B1324] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="font-display font-bold text-base">Point-of-Work QR Asset Triage</h3>
              <p className="text-[11px] text-slate-300">
                Bedside scan or Asset Tag lookup · Pre-use Check · Voice Fault Report
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close QR drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={queryTag}
              onChange={(e) => setQueryTag(e.target.value)}
              placeholder="Scan or enter Asset Tag, Serial No, or Device Name..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#0B7CB8]"
            />
          </div>

          {state.equipments.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
              <p className="text-slate-600">No assets registered yet. Register devices in Asset Master to enable QR triage.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveModule('inventory');
                }}
                className="px-4 py-2 rounded-lg bg-[#0B7CB8] text-white font-semibold cursor-pointer"
              >
                Open Asset Master
              </button>
            </div>
          ) : !matchedAsset ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              No equipment matches &ldquo;{queryTag}&rdquo;. Try another asset tag or serial number.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono font-bold text-slate-900 text-sm">{matchedAsset.assetTag}</div>
                    <div className="font-semibold text-slate-800 mt-0.5">
                      {matchedAsset.name} · {matchedAsset.model}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {matchedAsset.department} · {matchedAsset.site} · {matchedAsset.criticality}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div
                      className={`font-bold ${
                        matchedAsset.status === 'Active' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {matchedAsset.status}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Cal: {matchedAsset.calStatus}
                    </div>
                    {latestRisk !== null && (
                      <div className="text-[11px] font-semibold text-sky-800 mt-0.5 tabular-nums">
                        IoT Risk: {latestRisk}/100
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openEhcModal(matchedAsset.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-[#0B7CB8]" />
                    History Card (EHC)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedEquipmentId(matchedAsset.id);
                      onClose();
                      setActiveModule('assets');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700" />
                    Pre-Use Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedEquipmentId(matchedAsset.id);
                      onClose();
                      setActiveModule('safety');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                    Safety Certs
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedEquipmentId(matchedAsset.id);
                      onClose();
                      setActiveModule('predictive');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-amber-700" />
                    IoT Telemetry
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedEquipmentId(matchedAsset.id);
                      onClose();
                      setActiveModule('equipmentsop');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-indigo-700" />
                    Equipment SOP
                  </button>
                </div>
              </div>

              <form onSubmit={handleQuickFaultSubmit} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <AlertOctagon className="w-3.5 h-3.5 text-red-600" />
                    Quick Bedside Fault Report
                  </span>
                  <button
                    type="button"
                    onClick={startVoiceNote}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                      listening
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {listening ? 'Listening...' : 'Voice Input'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    value={quickFault}
                    onChange={(e) => setQuickFault(e.target.value)}
                    placeholder="Describe alarm, leak, cable fault, or display error..."
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={uploadingFault}
                    className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {uploadingFault ? 'Uploading...' : 'Log Fault'}
                  </button>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>{attachmentFile ? `Attached: ${attachmentFile.name}` : 'Attach bedside fault photo / error log (optional)'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.txt,.log"
                    onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                {faultNotice && <div className="text-emerald-700 font-medium">{faultNotice}</div>}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
