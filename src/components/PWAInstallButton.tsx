import React, { useState } from 'react';
import { CloudOff, Download, RefreshCw, Share, Smartphone } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePwa';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0B7CB8] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#075985] transition cursor-pointer"
        title="Install SunMedX as an offline-ready desktop or tablet app"
      >
        <Download className="w-3.5 h-3.5" />
        {compact ? 'Install' : 'Install App'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#0B7CB8]" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Share className="w-5 h-5 text-[#0B7CB8]" />
                <h3 className="text-base font-bold font-display">Install on iPhone / iPad</h3>
              </div>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong> for offline clinical engineering access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ pendingCount: number; onFlushSync: () => void }> = ({
  pendingCount,
  onFlushSync,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-lg border ${
        !isOnline
          ? 'bg-amber-600 border-amber-500 text-white'
          : 'bg-slate-900 border-slate-700 text-white'
      }`}
    >
      {!isOnline ? (
        <>
          <CloudOff className="w-4 h-4 shrink-0" />
          <span>
            Offline Mode · Local cache active{pendingCount > 0 ? ` (${pendingCount} queued)` : ''}
          </span>
        </>
      ) : (
        <>
          <RefreshCw className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>{pendingCount} offline record(s) ready to sync</span>
          <button
            type="button"
            onClick={onFlushSync}
            className="ml-1 rounded-md bg-sky-500 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-sky-400 cursor-pointer"
          >
            Sync Now
          </button>
        </>
      )}
    </div>
  );
};
