import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileUp,
  Lock,
  ShieldCheck,
  UploadCloud,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';

interface ScopedVendorSession {
  orgId: string;
  vendorName: string;
  allowedAssetTag: string;
  workOrderRef: string;
  expiresAt: string;
}

export const ExternalVendorPortalView: React.FC<{
  token: string;
  onExit: () => void;
}> = ({ token, onExit }) => {
  const { state, submitVendorPortalReport, uploadCloudAttachment } = useCmms();
  const [session, setSession] = useState<ScopedVendorSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyError, setVerifyError] = useState('');

  const [assetTag, setAssetTag] = useState('');
  const [workOrderRef, setWorkOrderRef] = useState('');
  const [certificateNo, setCertificateNo] = useState('');
  const [summary, setSummary] = useState('');
  const [postServiceTestPassed, setPostServiceTestPassed] = useState(true);
  const [attachmentKey, setAttachmentKey] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/vendor-portal/session?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          session?: ScopedVendorSession;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.session) {
          setVerifyError(data.error || 'Vendor access token is invalid or expired.');
          setLoading(false);
          return;
        }
        setSession(data.session);
        setAssetTag(data.session.allowedAssetTag !== '*' ? data.session.allowedAssetTag : '');
        setWorkOrderRef(data.session.workOrderRef || '');
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setVerifyError('Unable to reach server to validate scoped vendor token.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    const res = await uploadCloudAttachment(file, token);
    setUploadingFile(false);
    if (res.ok && res.objectKey) {
      setAttachmentKey(res.objectKey);
      setAttachmentName(res.fileName || file.name);
      setSubmitMessage({ ok: true, text: `Certificate file "${file.name}" staged cleanly in cloud vault.` });
    } else {
      setSubmitMessage({ ok: false, text: res.error || 'Certificate file upload failed.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitMessage(null);
    const res = await submitVendorPortalReport({
      vendorName: session.vendorName,
      assetTag: assetTag.trim(),
      workOrderRef: workOrderRef.trim(),
      certificateNo: certificateNo.trim(),
      summary: summary.trim(),
      postServiceTestPassed,
      attachmentKey: attachmentKey || undefined,
      attachmentName: attachmentName || undefined,
      vendorToken: token,
    });
    if (res.ok) {
      setSubmitMessage({
        ok: true,
        text: 'Service / Calibration report submitted cleanly to the Biomedical Engineering verification queue.',
      });
      setCertificateNo('');
      setSummary('');
      setAttachmentKey('');
      setAttachmentName('');
    } else {
      setSubmitMessage({ ok: false, text: res.error || 'Unable to submit report.' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                {state.brandConfig.brandName} · Sandboxed Partner Portal
              </div>
              <h1 className="text-lg font-bold text-slate-900">External NABL / OEM Deliverable Upload</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Staff Login
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Verifying cryptographic vendor token...</div>
        ) : verifyError || !session ? (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-rose-900">Token Verification Failed</div>
              <p className="text-xs text-rose-700 mt-1">{verifyError}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 text-xs text-sky-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-700" /> Scoped Zero-Trust Partner Session Active
              </div>
              <div>
                Partner: <span className="font-semibold">{session.vendorName}</span> · Asset Scope:{' '}
                <span className="font-mono font-bold">{session.allowedAssetTag}</span>
              </div>
              <div className="text-sky-700">
                Valid until {new Date(session.expiresAt).toLocaleString()} · Hospital fleet & patient records remain hidden.
              </div>
            </div>

            {submitMessage && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
                  submitMessage.ok
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {submitMessage.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{submitMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Authorized Partner</label>
                  <input
                    type="text"
                    readOnly
                    value={session.vendorName}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Asset Tag *</label>
                  <input
                    type="text"
                    required
                    readOnly={session.allowedAssetTag !== '*'}
                    value={assetTag}
                    onChange={(e) => setAssetTag(e.target.value)}
                    placeholder="e.g. SMX-INFU-004"
                    className={`w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono ${
                      session.allowedAssetTag !== '*' ? 'bg-slate-50 text-slate-700' : ''
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Order / Cal Ref</label>
                  <input
                    type="text"
                    value={workOrderRef}
                    onChange={(e) => setWorkOrderRef(e.target.value)}
                    placeholder="e.g. CAL-REQ-2026-044"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NABL / OEM Certificate No *</label>
                  <input
                    type="text"
                    required
                    value={certificateNo}
                    onChange={(e) => setCertificateNo(e.target.value)}
                    placeholder="e.g. NABL-CC2841-2026-5012"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Service / Calibration Summary *</label>
                <textarea
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Enter calibration accuracy results, spare parts installed, and safety check verification..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-700 flex items-center gap-2">
                  <FileUp className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>{attachmentName ? `Attached: ${attachmentName}` : 'Upload NABL / OEM Certificate PDF or Photo'}</span>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer hover:bg-slate-100">
                  <UploadCloud className="w-3.5 h-3.5" />
                  {uploadingFile ? 'Uploading...' : 'Select File'}
                  <input type="file" accept=".pdf,image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={postServiceTestPassed}
                  onChange={(e) => setPostServiceTestPassed(e.target.checked)}
                  className="rounded border-slate-300"
                />
                I certify post-service functional & electrical safety verification passed within OEM tolerances.
              </label>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Submit Deliverable to Biomedical Queue
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
