import React from 'react';
import { BookOpen, Bot, Clock, FileText, Sparkles, X } from 'lucide-react';

export type ComingSoonFeature = 'agentlog' | 'equipmentsop';

const FEATURE_META: Record<
  ComingSoonFeature,
  {
    title: string;
    subtitle: string;
    description: string;
    highlights: string[];
    icon: React.ReactNode;
  }
> = {
  agentlog: {
    title: 'Agent Decision Log',
    subtitle: 'Automated Biomedical Triage & AI Recommendation Audit Trail',
    description:
      'Every automated AI escalation, predictive risk flag, spare-part forecast, and PM rescheduling recommendation will be recorded with timestamps, confidence rationale, and biomedical engineer approval sign-offs.',
    highlights: [
      'Chronological decision ledger linking AI risk alerts to work orders',
      'Human-in-the-loop engineer override & approval audit trail',
      'Department-level escalation reasoning and SLA impact traceability',
    ],
    icon: <Bot className="w-5 h-5" />,
  },
  equipmentsop: {
    title: 'Equipment SOP',
    subtitle: 'Standard Operating Procedures & Clinical Quick-Start Guides',
    description:
      'Centralized, version-controlled Standard Operating Procedures per equipment category—covering safe start-up checks, alarm limits, infection-control disinfection protocols, and first-line troubleshooting.',
    highlights: [
      'Category-indexed SOP manuals linked directly to Asset Master & EHC',
      'Quick-reference alarm troubleshooting & pre-use safety checklists',
      'Revision control with biomedical & clinical quality sign-off dates',
    ],
    icon: <BookOpen className="w-5 h-5" />,
  },
};

export const ComingSoonFlashModal: React.FC<{
  feature: ComingSoonFeature | null;
  onClose: () => void;
}> = ({ feature, onClose }) => {
  if (!feature) return null;
  const meta = FEATURE_META[feature];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-md p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coming-soon-title"
    >
      <div className="bg-white/85 backdrop-blur-2xl border border-white/80 rounded-2xl w-full max-w-xl overflow-hidden shadow-[0_24px_64px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/5 animate-[fadeIn_180ms_cubic-bezier(0.16,1,0.3,1)]">
        <div className="px-6 py-4 bg-[#0B1324]/92 backdrop-blur-xl text-white flex items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-400 text-amber-950 shrink-0 whitespace-nowrap">
              <Clock className="w-3 h-3" />
              COMING SOON
            </span>
            <h2 id="coming-soon-title" className="font-display text-base font-bold text-white truncate">
              {meta.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Coming Soon popup"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50/90 border border-sky-100 text-[#0B7CB8] flex items-center justify-center shrink-0">
              {meta.icon}
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">{meta.subtitle}</div>
              <p className="text-slate-600 mt-1.5 leading-relaxed">{meta.description}</p>
            </div>
          </div>

          <div className="bg-white/60 border border-white/80 rounded-xl p-4 space-y-2.5 shadow-inner">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Planned Capabilities
            </div>
            {meta.highlights.map((item) => (
              <div key={item} className="flex items-start gap-2 text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-[#0B7CB8] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 bg-white/60 border-t border-white/75 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">Scheduled for upcoming SunMedX release</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};

export const ComingSoonModuleView: React.FC<{
  feature: ComingSoonFeature;
  onTriggerFlash: (feature: ComingSoonFeature) => void;
}> = ({ feature, onTriggerFlash }) => {
  const meta = FEATURE_META[feature];
  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">{meta.subtitle}</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1 flex items-center gap-3">
            <span>{meta.title}</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-400 text-amber-950 whitespace-nowrap shrink-0">
              COMING SOON
            </span>
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onTriggerFlash(feature)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          Preview Release Notes
        </button>
      </div>

      <div className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-xl p-8 space-y-5 text-xs shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
        <p className="text-sm text-slate-700 leading-relaxed">{meta.description}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {meta.highlights.map((item) => (
            <div key={item} className="p-4 bg-white/60 border border-white/80 rounded-lg text-slate-700 leading-relaxed">
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
