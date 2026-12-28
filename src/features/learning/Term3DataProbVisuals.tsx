import { useCallback, useMemo, useState } from 'react';
import { MathEquation } from './LearnerMath';
import { StatChartCanvas, type StatChartPalette } from './StatChartCanvas';
import type { DataHandlingVisualKind, ProbabilityVisualKind } from './term3DataProbContent';

/* ==========================================================================
   DATA HANDLING (Pure HiDPI HTML5 <canvas> Chart.js v4 interactive graphs)
   ========================================================================== */

const TEST_MARKS = [42, 46, 48, 51, 53, 55, 56, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 76, 78, 82, 86];

function HistogramBinsVisual() {
  const [binWidth, setBinWidth] = useState<10 | 20>(10);

  const { labels, counts } = useMemo(() => {
    const nextLabels =
      binWidth === 10
        ? ['[40;50)', '[50;60)', '[60;70)', '[70;80)', '[80;90)']
        : ['[40;60)', '[60;80)', '[80;100)'];
    const nextCounts =
      binWidth === 10
        ? [
            TEST_MARKS.filter((v) => v >= 40 && v < 50).length,
            TEST_MARKS.filter((v) => v >= 50 && v < 60).length,
            TEST_MARKS.filter((v) => v >= 60 && v < 70).length,
            TEST_MARKS.filter((v) => v >= 70 && v < 80).length,
            TEST_MARKS.filter((v) => v >= 80 && v < 90).length,
          ]
        : [
            TEST_MARKS.filter((v) => v >= 40 && v < 60).length,
            TEST_MARKS.filter((v) => v >= 60 && v < 80).length,
            TEST_MARKS.filter((v) => v >= 80 && v < 100).length,
          ];
    return { labels: nextLabels, counts: nextCounts };
  }, [binWidth]);

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels,
        datasets: [
          {
            label: `Learners (bin width ${binWidth})`,
            data: counts,
            backgroundColor: `${p.blue}cc`,
            borderColor: p.blue,
            borderWidth: 2,
            categoryPercentage: 1.0,
            barPercentage: 0.99,
          },
        ],
      },
      options: {
        scales: {
          x: {
            ticks: { color: p.ink, font: { weight: 600 } },
            grid: { display: false },
            title: { display: true, text: 'Maths test mark (%) — continuous intervals', color: p.muted },
          },
          y: {
            beginAtZero: true,
            ticks: { stepSize: 2, color: p.ink },
            grid: { color: p.grid },
            title: { display: true, text: 'Frequency (learners)', color: p.muted },
          },
        },
      },
    }),
    [binWidth, counts, labels],
  );

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose histogram bin width">
        <button type="button" aria-pressed={binWidth === 10} onClick={() => setBinWidth(10)}>10-mark intervals</button>
        <button type="button" aria-pressed={binWidth === 20} onClick={() => setBinWidth(20)}>20-mark intervals</button>
      </div>
      <StatChartCanvas
        ariaLabel={`Continuous histogram of 25 Grade 9 test marks grouped into ${binWidth}-mark intervals`}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`N = ${counts.join(' + ')} = 25 \\qquad \\text{Modal class: } ${binWidth === 10 ? '[60; 70)' : '[60; 80)'}`} display />
        <span className="int-badge is-accent">Touching bars = continuous numerical intervals</span>
      </div>
    </div>
  );
}

function OutlierLabVisual() {
  const [outlier, setOutlier] = useState(65);
  const { values, mean, median, range } = useMemo(() => {
    const nextValues = [48, 52, 54, 56, 58, 60, outlier];
    const sorted = [...nextValues].sort((a, b) => a - b);
    const nextMean = nextValues.reduce((s, v) => s + v, 0) / nextValues.length;
    return {
      values: nextValues,
      mean: nextMean,
      median: sorted[3],
      range: sorted[sorted.length - 1] - sorted[0],
    };
  }, [outlier]);

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7 (adjustable)'],
        datasets: [
          {
            label: 'Learner score',
            data: values,
            backgroundColor: values.map((_, i) => (i === 6 ? `${p.coral}dd` : `${p.blue}bb`)),
            borderColor: values.map((_, i) => (i === 6 ? p.coral : p.blue)),
            borderWidth: 1.5,
            borderRadius: 6,
          },
          {
            type: 'line' as const,
            label: `Mean (${mean.toFixed(1)})`,
            data: values.map(() => Number(mean.toFixed(1))),
            borderColor: p.amber,
            borderWidth: 2.5,
            borderDash: [6, 4],
            pointRadius: 0,
          },
          {
            type: 'line' as const,
            label: `Median (${median})`,
            data: values.map(() => median),
            borderColor: p.teal,
            borderWidth: 2.5,
            pointRadius: 0,
          },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink }, grid: { display: false } },
          y: { beginAtZero: true, max: 200, ticks: { color: p.ink }, grid: { color: p.grid } },
        },
      },
    }),
    [mean, median, values],
  );

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="dh-outlier">
          <span>Slide 7th value (outlier test)</span>
          <strong>{outlier}</strong>
        </label>
        <input id="dh-outlier" className="int-slider" type="range" min={55} max={195} step={5} value={outlier} onChange={(e) => setOutlier(Number(e.target.value))} />
      </div>
      <StatChartCanvas
        ariaLabel={`Bar chart comparing mean ${mean.toFixed(1)} and median ${median} as the 7th value changes to ${outlier}`}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`\\bar{x} = ${mean.toFixed(1)} \\qquad \\text{Median} = ${median} \\qquad \\text{Range} = ${range}`} display />
        <span className={`int-badge ${outlier >= 110 ? 'is-warn' : 'is-accent'}`}>
          {outlier >= 110 ? 'Outlier pulls the Mean up while Median stays at 56!' : 'No strong outlier — Mean and Median agree'}
        </span>
      </div>
    </div>
  );
}

const galleryMarks = [
  { subject: 'Maths', first: 64, second: 72 },
  { subject: 'Science', first: 61, second: 68 },
  { subject: 'English', first: 70, second: 74 },
  { subject: 'Tech', first: 68, second: 75 },
];
const galleryTravel = [
  { mode: 'Walk', count: 15 }, { mode: 'Taxi', count: 12 },
  { mode: 'Bus', count: 8 }, { mode: 'Car', count: 5 },
];
const galleryRainfall = [
  { month: 'Jan', mm: 15 }, { month: 'Feb', mm: 17 }, { month: 'Mar', mm: 22 },
  { month: 'Apr', mm: 48 }, { month: 'May', mm: 92 }, { month: 'Jun', mm: 118 },
];
const galleryStudy = [
  { x: 15, y: 46 }, { x: 20, y: 52 }, { x: 30, y: 58 }, { x: 35, y: 63 },
  { x: 45, y: 71 }, { x: 50, y: 74 }, { x: 60, y: 82 }, { x: 70, y: 88 },
];
const travelTotal = galleryTravel.reduce((total, { count }) => total + count, 0);

const galleryTable = {
  doubleBar: { headers: ['Subject', 'Term 1 (%)', 'Term 2 (%)'], rows: galleryMarks.map(({ subject, first, second }) => [subject, first, second]) },
  pie: { headers: ['Transport', 'Learners', 'Sector (degrees)'], rows: galleryTravel.map(({ mode, count }) => [mode, count, count * 360 / travelTotal]) },
  line: { headers: ['Month', 'Rainfall (mm)'], rows: galleryRainfall.map(({ month, mm }) => [month, mm]) },
  scatter: { headers: ['Study (min)', 'Mark (%)'], rows: galleryStudy.map(({ x, y }) => [x, y]) },
};

type GalleryMode = keyof typeof galleryTable;

function ChartGalleryVisual() {
  const [mode, setMode] = useState<GalleryMode>('doubleBar');

  const buildDoubleBar = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels: galleryMarks.map(({ subject }) => subject),
        datasets: [
          { label: 'Term 1 (%)', data: galleryMarks.map(({ first }) => first), backgroundColor: `${p.blue}cc`, borderRadius: 5 },
          { label: 'Term 2 (%)', data: galleryMarks.map(({ second }) => second), backgroundColor: `${p.teal}cc`, borderRadius: 5 },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink }, grid: { display: false } },
          y: { beginAtZero: true, max: 100, ticks: { color: p.ink }, grid: { color: p.grid } },
        },
      },
    }),
    [],
  );

  const buildPie = useCallback(
    (p: StatChartPalette) => ({
      type: 'pie' as const,
      data: {
        labels: galleryTravel.map(({ mode, count }) => mode + ' (' + (count * 360 / travelTotal) + '°)'),
        datasets: [
          {
            data: galleryTravel.map(({ count }) => count),
            backgroundColor: [p.blue, p.teal, p.amber, p.violet],
            borderWidth: 2,
          },
        ],
      },
    }),
    [],
  );

  const buildLine = useCallback(
    (p: StatChartPalette) => ({
      type: 'line' as const,
      data: {
        labels: galleryRainfall.map(({ month }) => month),
        datasets: [
          {
            label: 'Example rainfall (mm)',
            data: galleryRainfall.map(({ mm }) => mm),
            borderColor: p.blue,
            backgroundColor: `${p.blue}26`,
            tension: 0,
            pointRadius: 5,
            pointBackgroundColor: p.amber,
          },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: p.ink }, grid: { color: p.grid } },
        },
      },
    }),
    [],
  );

  const buildScatter = useCallback(
    (p: StatChartPalette) => ({
      type: 'line' as const,
      data: {
        datasets: [
          {
            label: 'Study minutes vs Test score',
            data: galleryStudy,
            showLine: false,
            backgroundColor: p.teal,
            borderColor: p.teal,
            pointRadius: 6,
          },
        ],
      },
      options: {
        scales: {
          x: { type: 'linear' as const, title: { display: true, text: 'Daily study (min)', color: p.muted }, ticks: { color: p.ink }, grid: { color: p.grid } },
          y: { min: 30, max: 100, title: { display: true, text: 'Maths mark (%)', color: p.muted }, ticks: { color: p.ink }, grid: { color: p.grid } },
        },
      },
    }),
    [],
  );

  const caption =
    mode === 'doubleBar'
      ? 'Double bar graph compares two groups across discrete categories.'
      : mode === 'pie'
        ? 'Pie chart shows each share of a 360° whole (40 learners total).'
        : mode === 'line'
          ? 'A broken-line graph joins consecutive recorded values so you can compare change over time.'
          : 'Scatter plot reveals positive correlation between two numerical variables.';

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose statistical chart type">
        <button type="button" aria-pressed={mode === 'doubleBar'} onClick={() => setMode('doubleBar')}>Double bar</button>
        <button type="button" aria-pressed={mode === 'pie'} onClick={() => setMode('pie')}>Pie chart</button>
        <button type="button" aria-pressed={mode === 'line'} onClick={() => setMode('line')}>Broken-line</button>
        <button type="button" aria-pressed={mode === 'scatter'} onClick={() => setMode('scatter')}>Scatter plot</button>
      </div>
      {mode === 'doubleBar' ? <StatChartCanvas ariaLabel="Double bar graph comparing Term 1 and Term 2 marks" buildConfig={buildDoubleBar} /> : null}
      {mode === 'pie' ? <StatChartCanvas ariaLabel="Pie chart of learner transport modes" buildConfig={buildPie} /> : null}
      {mode === 'line' ? <StatChartCanvas ariaLabel="Broken-line graph of example monthly rainfall totals" buildConfig={buildLine} /> : null}
      {mode === 'scatter' ? <StatChartCanvas ariaLabel="Scatter plot showing positive correlation between study time and marks" buildConfig={buildScatter} /> : null}
      <div className="int-eq-banner" aria-live="polite">
        <span className="int-badge is-accent">{caption}</span>
      </div>
      <details className="int-disclosure">
        <summary>Read the chart data</summary>
        <table className="pat-table">
          <caption>Example values for the selected chart</caption>
          <thead><tr>{galleryTable[mode].headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
          <tbody>{galleryTable[mode].rows.map(([label, ...values]) => (
            <tr key={label}><th scope="row">{label}</th>{values.map((value, index) => <td key={index}>{value}</td>)}</tr>
          ))}</tbody>
        </table>
      </details>
    </div>
  );
}

function BiasAxisDemoVisual() {
  const [truncated, setTruncated] = useState(false);

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels: ['School A (78%)', 'School B (81%)'],
        datasets: [
          {
            label: 'Pass rate (%)',
            data: [78, 81],
            backgroundColor: [truncated ? `${p.slate}bb` : `${p.blue}cc`, truncated ? `${p.coral}dd` : `${p.teal}cc`],
            borderRadius: 8,
            barThickness: 64,
          },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink, font: { weight: 600 } }, grid: { display: false } },
          y: {
            min: truncated ? 74 : 0,
            max: truncated ? 84 : 100,
            ticks: { color: p.ink },
            grid: { color: p.grid },
            title: { display: true, text: truncated ? 'TRUNCATED y-axis (starts at 74!)' : 'Honest y-axis (starts at 0)', color: truncated ? p.coral : p.teal },
          },
        },
      },
    }),
    [truncated],
  );

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Toggle vertical axis start">
        <button type="button" aria-pressed={!truncated} onClick={() => setTruncated(false)}>Honest axis (starts at 0)</button>
        <button type="button" aria-pressed={truncated} onClick={() => setTruncated(true)}>Truncated axis (starts at 74)</button>
      </div>
      <StatChartCanvas
        ariaLabel={`Bar chart of 78 percent vs 81 percent with ${truncated ? 'misleading truncated y-axis starting at 74' : 'honest y-axis starting at 0'}`}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={truncated ? '\\text{Visual height ratio: } \\dfrac{81 - 74}{78 - 74} = 1.75\\times \\;(\\text{MISLEADING!})' : '\\text{True data ratio: } \\dfrac{81}{78} \\approx 1.04\\times \\;(\\text{only 3\\% apart})'} display />
        <span className={`int-badge ${truncated ? 'is-warn' : 'is-accent'}`}>
          {truncated ? 'Same data — truncated axis exaggerates a tiny 3% gap!' : 'Starting at 0 shows the true small difference'}
        </span>
      </div>
    </div>
  );
}

export function DataHandlingDiscoveryVisual({ kind }: { kind: DataHandlingVisualKind }) {
  if (kind === 'histogramBins') return <HistogramBinsVisual />;
  if (kind === 'outlierLab') return <OutlierLabVisual />;
  if (kind === 'chartGallery') return <ChartGalleryVisual />;
  return <BiasAxisDemoVisual />;
}

/* ==========================================================================
   PROBABILITY (Pure HiDPI HTML5 <canvas> Chart.js v4 interactive simulators)
   ========================================================================== */

function MarbleProbChartVisual() {
  const [red, setRed] = useState(3);
  const [blue, setBlue] = useState(5);
  const [green, setGreen] = useState(2);
  const total = red + blue + green;

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels: [`Red (${red}/${total})`, `Blue (${blue}/${total})`, `Green (${green}/${total})`],
        datasets: [
          {
            label: 'Probability (%)',
            data: [
              Number(((red / total) * 100).toFixed(1)),
              Number(((blue / total) * 100).toFixed(1)),
              Number(((green / total) * 100).toFixed(1)),
            ],
            backgroundColor: [`${p.coral}dd`, `${p.blue}dd`, `${p.teal}dd`],
            borderRadius: 8,
            barThickness: 56,
          },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink, font: { weight: 600 } }, grid: { display: false } },
          y: { beginAtZero: true, max: 100, ticks: { color: p.ink }, grid: { color: p.grid }, title: { display: true, text: 'Probability (%)', color: p.muted } },
        },
      },
    }),
    [blue, green, red, total],
  );

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="pr-red"><span>Red marbles</span><strong>{red}</strong></label>
        <input id="pr-red" className="int-slider" type="range" min={1} max={8} value={red} onChange={(e) => setRed(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="pr-blue"><span>Blue marbles</span><strong>{blue}</strong></label>
        <input id="pr-blue" className="int-slider" type="range" min={1} max={8} value={blue} onChange={(e) => setBlue(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="pr-green"><span>Green marbles</span><strong>{green}</strong></label>
        <input id="pr-green" className="int-slider" type="range" min={0} max={8} value={green} onChange={(e) => setGreen(Number(e.target.value))} />
      </div>
      <StatChartCanvas
        ariaLabel={`Probability bar chart for bag with ${red} red, ${blue} blue, and ${green} green marbles`}
        height={240}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`P(\\text{Red}) = \\dfrac{${red}}{${total}} \\qquad P(\\text{not Red}) = 1 - \\dfrac{${red}}{${total}} = \\dfrac{${total - red}}{${total}}`} display />
      </div>
    </div>
  );
}

const TWO_WAY_QUERIES = [
  { id: 'both', label: 'P(Soccer AND Gr 9)', fav: 14, tex: 'P(\\text{Soccer and Gr 9}) = \\dfrac{14}{60} = \\dfrac{7}{30} \\approx 23.3\\%' },
  { id: 'soccer', label: 'P(Soccer)', fav: 24, tex: 'P(\\text{Soccer}) = \\dfrac{10 + 14}{60} = \\dfrac{24}{60} = \\dfrac{2}{5} = 40\\%' },
  { id: 'gr9', label: 'P(Grade 9)', fav: 32, tex: 'P(\\text{Grade 9}) = \\dfrac{14 + 18}{60} = \\dfrac{32}{60} = \\dfrac{8}{15} \\approx 53.3\\%' },
] as const;

function TwoWayLabVisual() {
  const [idx, setIdx] = useState(0);
  const q = TWO_WAY_QUERIES[idx];

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'bar' as const,
      data: {
        labels: ['Grade 8', 'Grade 9'],
        datasets: [
          { label: 'Soccer', data: [10, 14], backgroundColor: `${p.blue}cc`, borderRadius: 6 },
          { label: 'Netball', data: [18, 18], backgroundColor: `${p.teal}cc`, borderRadius: 6 },
        ],
      },
      options: {
        scales: {
          x: { ticks: { color: p.ink, font: { weight: 600 } }, grid: { display: false } },
          y: { beginAtZero: true, max: 25, ticks: { color: p.ink }, grid: { color: p.grid }, title: { display: true, text: 'Learners (N = 60)', color: p.muted } },
        },
      },
    }),
    [],
  );

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Select compound probability query">
        {TWO_WAY_QUERIES.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{item.label}</button>
        ))}
      </div>
      <table className="pat-table" aria-label="Two-way table of grade and sport for 60 learners">
        <thead>
          <tr><th scope="col">Grade</th><th scope="col">Soccer</th><th scope="col">Netball</th><th scope="col">Total</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Grade 8</th><td>10</td><td>18</td><td><strong>28</strong></td></tr>
          <tr><th scope="row">Grade 9</th><td><strong>14</strong></td><td>18</td><td><strong>32</strong></td></tr>
          <tr><th scope="row">Total</th><td><strong>24</strong></td><td><strong>36</strong></td><td><strong>60</strong></td></tr>
        </tbody>
      </table>
      <StatChartCanvas ariaLabel="Grouped bar chart of two-way sport counts for Grade 8 and Grade 9" height={220} buildConfig={buildConfig} />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={q.tex} display />
        <span className="int-badge is-accent">{q.fav} favourable out of 60 learners</span>
      </div>
    </div>
  );
}

// Deterministic pseudo-random sequence so Playwright & learner runs are smooth and reproducible.
function seededRoll(index: number): number {
  const x = Math.sin((index + 1) * 12.9898) * 43758.5453;
  return Math.floor((x - Math.floor(x)) * 6) + 1;
}

function RelativeFreqLabVisual() {
  const [trials, setTrials] = useState(10);

  const { points, sixes, currentRf } = useMemo(() => {
    const nextPoints: Array<{ n: number; rf: number }> = [];
    let nextSixes = 0;
    const step = Math.max(1, Math.floor(trials / 25));
    for (let i = 1; i <= trials; i++) {
      if (seededRoll(i) === 6) nextSixes++;
      if (i === 1 || i % step === 0 || i === trials) {
        nextPoints.push({ n: i, rf: Number(((nextSixes / i) * 100).toFixed(1)) });
      }
    }
    return {
      points: nextPoints,
      sixes: nextSixes,
      currentRf: ((nextSixes / trials) * 100).toFixed(1),
    };
  }, [trials]);

  const buildConfig = useCallback(
    (p: StatChartPalette) => ({
      type: 'line' as const,
      data: {
        labels: points.map((pt) => String(pt.n)),
        datasets: [
          {
            label: 'Experimental rel. freq of rolling 6 (%)',
            data: points.map((pt) => pt.rf),
            borderColor: p.blue,
            backgroundColor: `${p.blue}22`,
            tension: 0.15,
            pointRadius: 3,
          },
          {
            label: 'Theoretical P(6) = 1/6 ≈ 16.7%',
            data: points.map(() => 16.7),
            borderColor: p.amber,
            borderWidth: 2.5,
            borderDash: [6, 4],
            pointRadius: 0,
          },
        ],
      },
      options: {
        scales: {
          x: { title: { display: true, text: 'Number of die rolls (n)', color: p.muted }, ticks: { color: p.ink }, grid: { display: false } },
          y: { beginAtZero: true, max: 50, title: { display: true, text: 'Relative frequency (%)', color: p.muted }, ticks: { color: p.ink }, grid: { color: p.grid } },
        },
      },
    }),
    [points],
  );

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Simulate die rolls">
        <button type="button" onClick={() => setTrials((n) => Math.min(1000, n + 10))}>+10 rolls</button>
        <button type="button" onClick={() => setTrials((n) => Math.min(1000, n + 50))}>+50 rolls</button>
        <button type="button" onClick={() => setTrials((n) => Math.min(1000, n + 200))}>+200 rolls</button>
        <button type="button" onClick={() => setTrials(10)}>Reset (10)</button>
      </div>
      <StatChartCanvas
        ariaLabel={`Line chart showing experimental relative frequency of rolling a six after ${trials} trials is ${currentRf} percent compared to 16.7 percent theoretical probability`}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`\\text{Rel. freq} = \\dfrac{${sixes}}{${trials}} = ${currentRf}\\% \\qquad \\text{Theoretical } P(6) = \\dfrac{1}{6} \\approx 16.7\\%`} display />
        <span className="int-badge is-accent">
          {trials >= 200 ? 'Large n: experimental rate settles close to 16.7%!' : 'Try +200 rolls to watch random fluctuation shrink'}
        </span>
      </div>
    </div>
  );
}

export function ProbabilityDiscoveryVisual({ kind }: { kind: ProbabilityVisualKind }) {
  if (kind === 'marbleProbChart') return <MarbleProbChartVisual />;
  if (kind === 'twoWayLab') return <TwoWayLabVisual />;
  return <RelativeFreqLabVisual />;
}
