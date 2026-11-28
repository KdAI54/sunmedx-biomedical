import React from 'react';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number | string;
  icon?: React.ReactNode;
}

interface SegmentedTabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (id: T) => void;
  variant?: 'elevated' | 'underline';
  className?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'elevated',
  className = '',
}: SegmentedTabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        className={`flex items-center gap-6 border-b border-slate-200 overflow-x-auto no-scrollbar ${className}`}
      >
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt.id)}
              className={`relative inline-flex items-center gap-2 pb-3 pt-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#0B7CB8]' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {opt.icon && (
                <span className={active ? 'text-[#0B7CB8]' : 'text-slate-400'}>{opt.icon}</span>
              )}
              <span>{opt.label}</span>
              {opt.count !== undefined && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#0B7CB8]' : 'text-slate-400'
                  }`}
                >
                  {opt.count}
                </span>
              )}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0B7CB8] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 bg-white/55 backdrop-blur-md border border-white/80 shadow-[0_4px_16px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] rounded-xl overflow-x-auto max-w-full ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`relative inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white/95 text-slate-900 shadow-sm ring-1 ring-slate-900/5'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            {opt.icon && (
              <span className={active ? 'text-[#0B7CB8]' : 'text-slate-400'}>{opt.icon}</span>
            )}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-[#0B7CB8] font-semibold' : 'text-slate-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
