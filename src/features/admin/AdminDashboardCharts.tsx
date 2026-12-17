import { useState } from 'react';
import { formatZar } from './adminFinanceRepository';
import type { MonthlyFinancePoint } from './adminExecutiveRepository';

export function FinancialPerformanceChart({ series }: { series: MonthlyFinancePoint[] }) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, series.length - 1));

  if (!series.length) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-academy-muted dark:border-white/15">
        Financial trend data will appear once charges, receipts, or expenses are recorded.
      </div>
    );
  }

  const clampedIndex = Math.min(activeIndex, series.length - 1);
  const selected = series[clampedIndex];
  const maxVal = Math.max(
    100,
    ...series.flatMap((point) => [point.revenue, point.expenses, Math.abs(point.profit)]),
  );

  const width = 560;
  const height = 200;
  const padX = 28;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / series.length;
  const barW = Math.min(24, Math.max(10, slotW * 0.28));

  const yPos = (value: number) => padTop + plotH - (Math.max(0, value) / maxVal) * plotH;

  const profitLinePoints = series
    .map((point, index) => {
      const cx = padX + index * slotW + slotW / 2;
      const cy = yPos(Math.max(0, point.profit));
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-3">
      {/* Interactive Selected Month Readout */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs sm:grid-cols-4 dark:border-white/10 dark:bg-white/[0.04]">
        <div>
          <span className="block text-[0.68rem] font-semibold uppercase tracking-wide text-academy-muted">Selected month</span>
          <span className="mt-0.5 block font-semibold text-academy-navy dark:text-white">{selected.label}</span>
        </div>
        <div>
          <span className="block text-[0.68rem] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Revenue</span>
          <span className="mt-0.5 block font-semibold tabular-nums text-academy-navy dark:text-white">{formatZar(selected.revenue)}</span>
        </div>
        <div>
          <span className="block text-[0.68rem] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Expenses</span>
          <span className="mt-0.5 block font-semibold tabular-nums text-academy-navy dark:text-white">{formatZar(selected.expenses)}</span>
        </div>
        <div>
          <span className="block text-[0.68rem] font-semibold uppercase tracking-wide text-academy-aegean dark:text-academy-gold">Net profit</span>
          <span className={`mt-0.5 block font-semibold tabular-nums ${selected.profit < 0 ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>
            {formatZar(selected.profit)}
          </span>
        </div>
      </div>

      {/* Responsive SVG Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Monthly revenue, expenses, and net profit chart"
          className="h-52 w-full min-w-[360px]"
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-white/10"
                strokeWidth="1"
              />
            );
          })}

          {/* Grouped bars per month */}
          {series.map((point, index) => {
            const cx = padX + index * slotW + slotW / 2;
            const revH = (Math.max(0, point.revenue) / maxVal) * plotH;
            const expH = (Math.max(0, point.expenses) / maxVal) * plotH;
            const isActive = index === clampedIndex;
            return (
              <g
                key={point.month_key}
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${point.label}: Revenue ${formatZar(point.revenue)}, Expenses ${formatZar(point.expenses)}, Profit ${formatZar(point.profit)}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => setActiveIndex(index)}
              >
                {isActive ? (
                  <rect
                    x={padX + index * slotW + 3}
                    y={padTop - 4}
                    width={slotW - 6}
                    height={plotH + 8}
                    rx={8}
                    className="fill-academy-aegean/[0.06] dark:fill-white/[0.06]"
                  />
                ) : null}
                <rect
                  x={cx - barW - 2}
                  y={padTop + plotH - revH}
                  width={barW}
                  height={Math.max(2, revH)}
                  rx={4}
                  className={isActive ? 'fill-emerald-600 dark:fill-emerald-400' : 'fill-emerald-500/75 dark:fill-emerald-500/60'}
                />
                <rect
                  x={cx + 2}
                  y={padTop + plotH - expH}
                  width={barW}
                  height={Math.max(2, expH)}
                  rx={4}
                  className={isActive ? 'fill-amber-500 dark:fill-amber-400' : 'fill-amber-400/75 dark:fill-amber-500/60'}
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className={`text-[10px] ${isActive ? 'fill-academy-navy font-bold dark:fill-white' : 'fill-slate-500 dark:fill-slate-400'}`}
                >
                  {point.label}
                </text>
              </g>
            );
          })}

          {/* Net profit trend line */}
          {series.length > 1 ? (
            <polyline
              fill="none"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-academy-navy dark:stroke-academy-gold"
              points={profitLinePoints}
            />
          ) : null}
          {series.map((point, index) => {
            const cx = padX + index * slotW + slotW / 2;
            const cy = yPos(Math.max(0, point.profit));
            const isActive = index === clampedIndex;
            return (
              <circle
                key={`pt-${point.month_key}`}
                cx={cx}
                cy={cy}
                r={isActive ? 4.5 : 3}
                className="fill-academy-navy stroke-white dark:fill-academy-gold dark:stroke-slate-900"
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
      </div>

      {/* Compact legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-academy-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Expenses &amp; payroll
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-academy-navy dark:bg-academy-gold" /> Net profit trend
        </span>
      </div>
    </div>
  );
}

export function CompactDistributionBars({
  items,
  unit = '',
  maxOverride,
}: {
  items: Array<{ label: string; value: number; meta?: string }>;
  unit?: string;
  maxOverride?: number;
}) {
  if (!items.length) {
    return <p className="text-xs text-academy-muted">No records in this breakdown yet.</p>;
  }
  const maxValue = maxOverride ?? Math.max(1, ...items.map((item) => item.value));

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.min(100, Math.max(4, Math.round((item.value / maxValue) * 100)));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-academy-navy dark:text-slate-100">{item.label}</span>
              <span className="shrink-0 tabular-nums font-semibold text-academy-navy dark:text-white">
                {item.value}{unit}
                {item.meta ? <span className="ml-1 font-normal text-academy-muted">({item.meta})</span> : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-academy-navy to-academy-aegean transition-all dark:from-academy-gold dark:to-amber-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
