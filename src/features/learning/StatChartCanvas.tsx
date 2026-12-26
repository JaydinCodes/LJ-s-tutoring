import { useEffect, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  PieController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

function isDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export type StatChartPalette = {
  ink: string;
  muted: string;
  grid: string;
  blue: string;
  teal: string;
  amber: string;
  coral: string;
  violet: string;
  slate: string;
};

export function chartPalette(dark: boolean): StatChartPalette {
  return dark
    ? {
        ink: '#f1f5f9',
        muted: '#cbd5e1',
        grid: 'rgba(148, 163, 184, 0.18)',
        blue: '#60a5fa',
        teal: '#2dd4bf',
        amber: '#facc15',
        coral: '#f87171',
        violet: '#a78bfa',
        slate: '#94a3b8',
      }
    : {
        ink: '#0f172a',
        muted: '#475569',
        grid: 'rgba(15, 23, 42, 0.10)',
        blue: '#1d4ed8',
        teal: '#0f766e',
        amber: '#d97706',
        coral: '#dc2626',
        violet: '#6d28d9',
        slate: '#64748b',
      };
}

type StatChartCanvasProps = {
  ariaLabel: string;
  height?: number;
  buildConfig: (palette: StatChartPalette, dark: boolean) => ChartConfiguration;
};

/**
 * Pure HTML5 HiDPI <canvas> statistical chart component powered by tree-shaken Chart.js v4.
 * Automatically tracks light/dark theme flips and honours prefers-reduced-motion.
 */
export function StatChartCanvas({
  ariaLabel,
  height = 270,
  buildConfig,
}: StatChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const [dark, setDark] = useState<boolean>(isDarkMode);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setDark(isDarkMode()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();
    const palette = chartPalette(dark);
    const config = buildConfig(palette, dark);
    const reduced = prefersReducedMotion();
    const mergedOptions: ChartConfiguration['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      animation: reduced ? false : { duration: 280 },
      ...config.options,
      plugins: {
        legend: {
          labels: {
            color: palette.ink,
            font: { size: 12, weight: 600 },
            boxWidth: 14,
            padding: 12,
          },
        },
        tooltip: {
          backgroundColor: dark ? '#0f172a' : '#1e293b',
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0',
          padding: 10,
          cornerRadius: 8,
        },
        ...config.options?.plugins,
      },
    };
    chartRef.current = new Chart(canvas, { ...config, options: mergedOptions });
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [buildConfig, dark]);

  return (
    <div className="od-chart-stage" style={{ height }}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}
