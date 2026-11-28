import React, { useState } from 'react';
import { ArrowRight, Cpu, TrendingUp } from 'lucide-react';
import { useCmms } from '../store/useCmmsStore';
import { SegmentedTabs } from './SegmentedTabs';

type HorizonOption = '30d' | '60d' | '90d';

interface EquipmentForecastSeries {
  id: string;
  assetTag: string;
  name: string;
  department: string;
  color: string;
  riskLabel: 'Critical' | 'Elevated' | 'Moderate' | 'Nominal';
  predictedWindow: string;
  likelyComponent: string;
  recommendedAction: string;
  probabilities: number[]; // [Now, +15d, +30d, +45d, +60d, +90d]
}

const HORIZON_LABELS = ['Now', '+15d', '+30d', '+45d', '+60d', '+90d'];

const CRITICAL_EQUIPMENT_TRENDS: EquipmentForecastSeries[] = [
  {
    id: 'vent-04',
    assetTag: 'ICU-VENT-04',
    name: 'ICU Ventilator · Evita V800',
    department: 'MICU',
    color: '#DC2626',
    riskLabel: 'Critical',
    predictedWindow: '30–45 days',
    likelyComponent: 'Expiratory Flow Sensor & O2 Cell',
    recommendedAction: 'Schedule sensor replacement & flow calibration',
    probabilities: [14, 23, 35, 48, 59, 71],
  },
  {
    id: 'anes-02',
    assetTag: 'OT-ANES-02',
    name: 'Anesthesia Workstation · Aisys CS2',
    department: 'OT-2',
    color: '#D97706',
    riskLabel: 'Elevated',
    predictedWindow: '45–60 days',
    likelyComponent: 'Vaporizer Seal & Bellows Valve',
    recommendedAction: 'Inspect pneumatic seals during upcoming PPM',
    probabilities: [11, 16, 24, 33, 41, 49],
  },
  {
    id: 'defb-01',
    assetTag: 'ER-DEFB-01',
    name: 'Defibrillator · Lifepak 15',
    department: 'Emergency',
    color: '#0B7CB8',
    riskLabel: 'Moderate',
    predictedWindow: '60–75 days',
    likelyComponent: 'High-Voltage Capacitor & Battery Cell',
    recommendedAction: 'Run energy discharge verification & battery load test',
    probabilities: [8, 12, 17, 22, 28, 35],
  },
  {
    id: 'mon-09',
    assetTag: 'NICU-MON-09',
    name: 'Multiparameter Monitor · MX700',
    department: 'NICU',
    color: '#059669',
    riskLabel: 'Nominal',
    predictedWindow: '> 90 days',
    likelyComponent: 'NIBP Pneumatic Cuff Tubing',
    recommendedAction: 'Continue routine quarterly PPM checks',
    probabilities: [5, 7, 9, 11, 14, 17],
  },
];

export const PredictiveInsightsWidget: React.FC = () => {
  const { setActiveModule } = useCmms();
  const [horizon, setHorizon] = useState<HorizonOption>('90d');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  const sliceCount = horizon === '30d' ? 3 : horizon === '60d' ? 5 : 6;
  const labels = HORIZON_LABELS.slice(0, sliceCount);

  // SVG coordinate space
  const svgWidth = 640;
  const svgHeight = 250;
  const padLeft = 42;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const yTicks = [0, 20, 40, 60, 80];

  const getX = (idx: number) =>
    labels.length <= 1 ? padLeft : padLeft + (idx / (labels.length - 1)) * plotW;

  const getY = (val: number) =>
    padTop + plotH - (Math.min(85, Math.max(0, val)) / 85) * plotH;

  const focusedAsset =
    CRITICAL_EQUIPMENT_TRENDS.find((item) => item.id === selectedAssetId) ??
    CRITICAL_EQUIPMENT_TRENDS[0];

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Widget Header */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0B7CB8] flex items-center justify-center shrink-0 mt-0.5">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-semibold text-slate-900">Predictive Insights</h3>
              <span className="text-[11px] font-mono text-slate-500">
                Sample AI Forecast Showcase · Critical Equipment
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Projected failure probability trajectories modeled from operating hours, fault frequency, and component wear curves.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            value={horizon}
            onChange={setHorizon}
            options={[
              { id: '30d', label: '30 Days' },
              { id: '60d', label: '60 Days' },
              { id: '90d', label: '90 Days' },
            ]}
          />
          <button
            type="button"
            onClick={() => setActiveModule('predictive')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Run Live AI Diagnostics
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: Failure Probability Trend Visualization */}
        <div className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#0B7CB8]" />
              Failure Probability Trend (%)
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              {CRITICAL_EQUIPMENT_TRENDS.map((series) => {
                const isSelected = selectedAssetId === series.id;
                return (
                  <button
                    key={series.id}
                    type="button"
                    onClick={() =>
                      setSelectedAssetId((prev) => (prev === series.id ? null : series.id))
                    }
                    className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                      selectedAssetId && !isSelected ? 'opacity-40' : 'opacity-100'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: series.color }}
                    />
                    <span className="font-mono font-medium">{series.assetTag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto min-w-[460px]"
              role="img"
              aria-label="Critical equipment failure probability trend chart"
            >
              {/* Horizontal Gridlines & Y-Axis Labels */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* 50% Intervention Threshold Line */}
              <line
                x1={padLeft}
                y1={getY(50)}
                x2={svgWidth - padRight}
                y2={getY(50)}
                stroke="#FCA5A5"
                strokeWidth="1"
                strokeDasharray="5 4"
              />
              <text
                x={svgWidth - padRight}
                y={getY(50) - 5}
                textAnchor="end"
                className="fill-red-500 text-[10px] font-mono font-medium"
              >
                50% Action Threshold
              </text>

              {/* X-Axis Labels */}
              {labels.map((lbl, idx) => (
                <text
                  key={lbl}
                  x={getX(idx)}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-mono"
                >
                  {lbl}
                </text>
              ))}

              {/* Trend Curves & Points */}
              {CRITICAL_EQUIPMENT_TRENDS.map((series) => {
                const pts = series.probabilities.slice(0, sliceCount);
                const pathD = pts
                  .map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(val).toFixed(1)}`)
                  .join(' ');
                const dimmed = selectedAssetId !== null && selectedAssetId !== series.id;
                const emphasized = selectedAssetId === series.id;

                return (
                  <g
                    key={series.id}
                    style={{ opacity: dimmed ? 0.2 : 1, transition: 'opacity 160ms ease' }}
                  >
                    <path
                      d={pathD}
                      fill="none"
                      stroke={series.color}
                      strokeWidth={emphasized ? 3 : 2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.map((val, idx) => (
                      <circle
                        key={`${series.id}-${idx}`}
                        cx={getX(idx)}
                        cy={getY(val)}
                        r={emphasized || idx === pts.length - 1 ? 4 : 2.75}
                        fill="#FFFFFF"
                        stroke={series.color}
                        strokeWidth={2}
                      />
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Equipment Action Callout */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-slate-600">
              <span className="font-mono font-semibold text-slate-900">{focusedAsset.assetTag}</span>
              {' · '}
              <span>Likely Watch: {focusedAsset.likelyComponent}</span>
            </div>
            <div className="font-medium text-sky-800">{focusedAsset.recommendedAction}</div>
          </div>
        </div>

        {/* Right: Critical Equipment Forecast Ledger */}
        <div className="lg:col-span-5 divide-y divide-slate-100">
          <div className="px-6 py-3.5 bg-slate-50/70 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Critical Asset Watchlist</span>
            <span>{horizon.toUpperCase()} Risk</span>
          </div>

          {CRITICAL_EQUIPMENT_TRENDS.map((item) => {
            const horizonProb = item.probabilities[sliceCount - 1];
            const isSelected = focusedAsset.id === item.id;
            const riskTextColor =
              horizonProb >= 50
                ? 'text-red-700'
                : horizonProb >= 35
                  ? 'text-amber-700'
                  : horizonProb >= 20
                    ? 'text-sky-800'
                    : 'text-emerald-700';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedAssetId(item.id)}
                className={`w-full text-left px-6 py-4 transition-colors cursor-pointer ${
                  isSelected ? 'bg-sky-50/50' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {item.assetTag}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.department}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 mt-1 truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      Window: {item.predictedWindow} · {item.likelyComponent}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-mono text-sm font-bold tabular-nums ${riskTextColor}`}>
                      {horizonProb}%
                    </div>
                    <div className={`text-[11px] font-semibold ${riskTextColor}`}>
                      {item.riskLabel}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
