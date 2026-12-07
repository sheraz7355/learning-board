// Data & quantitative flavors drawn by the xy primitives (cartesian + distribution).

import type { Flavor } from '../types';

/** Deterministic sample around a centre (for distribution examples). */
function sample(n: number, centre: number, spread: number, seed: number, skew = 0): number[] {
  const out: number[] = [];
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < n; i++) {
    const z = (rnd() + rnd() + rnd() + rnd() - 2) * 1.2; // ~normal
    out.push(Math.round((centre + z * spread + skew * Math.max(0, z) * spread) * 10) / 10);
  }
  return out;
}

const LATENCY = {
  groups: [
    { name: 'Same region', values: sample(40, 24, 5, 7) },
    { name: 'Cross-continent', values: sample(40, 140, 18, 11) },
    { name: 'Via VPN', values: sample(40, 190, 30, 3, 0.8) },
  ],
  unit: 'ms',
};

export const XY_FLAVORS: Flavor[] = [
  // ── Change over time ───────────────────────────────────────────────────────
  {
    id: 'line-chart', name: 'Line chart', group: 'data', family: 'lines', intents: ['change-over-time'], shape: 'series', prim: 'xy-line', params: { mode: 'line' },
    use: 'A trend across many ordered points; name a `focus` series to mute the rest.', aliases: ['line', 'trend', 'time-series', 'linechart'],
    example: {
      x: ['2019', '2020', '2021', '2022', '2023', '2024'],
      series: [
        { name: 'Python', values: [41, 44, 48, 48, 49, 51] },
        { name: 'JavaScript', values: [67, 67, 65, 65, 63, 62] },
        { name: 'Rust', values: [3, 5, 7, 9, 13, 13] },
      ],
      unit: '%', focus: 'Rust',
    },
  },
  {
    id: 'slopegraph', name: 'Slopegraph', group: 'data', family: 'lines', intents: ['change-over-time', 'comparison', 'ranking'], shape: 'pairs', prim: 'xy-pair', params: { mode: 'slope' },
    use: 'Before vs after for a handful of items: who rose, who fell, who overtook whom.', aliases: ['slope', 'slope-chart', 'slope-graph'],
    example: {
      a: 'Naive', b: 'With index',
      items: [
        { label: 'Lookup by id', a: 120, b: 2 },
        { label: 'Range scan', a: 340, b: 45 },
        { label: 'Full-text search', a: 900, b: 610 },
        { label: 'Insert row', a: 3, b: 6 },
      ],
      unit: 'ms',
    },
  },
  {
    id: 'bump-chart', name: 'Bump chart', group: 'data', family: 'lines', intents: ['ranking', 'change-over-time'], shape: 'series', prim: 'xy-line', params: { mode: 'bump' },
    use: 'How rank order shifts over time; values are ranks (1 = top), not amounts.', aliases: ['bump', 'rank-chart', 'ranking-over-time'],
    example: {
      x: ['2016', '2018', '2020', '2022', '2024'],
      series: [
        { name: 'Chrome', values: [1, 1, 1, 1, 1] },
        { name: 'Safari', values: [3, 2, 2, 2, 2] },
        { name: 'Firefox', values: [2, 3, 3, 4, 4] },
        { name: 'Edge', values: [4, 4, 4, 3, 3] },
      ],
    },
  },
  {
    id: 'area-chart', name: 'Area chart', group: 'data', family: 'areas', intents: ['change-over-time', 'magnitude'], shape: 'series', prim: 'xy-line', params: { mode: 'area' },
    use: 'A single quantity growing over time where the volume under the line matters.', aliases: ['area', 'filled-line'],
    example: {
      x: ['Year 0', '5', '10', '15', '20', '25', '30'],
      series: [{ name: 'Savings at 7%', values: [10000, 14026, 19672, 27590, 38697, 54274, 76123] }],
      unit: '$',
    },
  },
  {
    id: 'streamgraph', name: 'Streamgraph', group: 'data', family: 'areas', intents: ['change-over-time', 'part-to-whole'], shape: 'series', prim: 'xy-line', params: { mode: 'stream' },
    use: 'The changing mix of several parts over time, when shape matters more than exact values.', aliases: ['stream', 'stream-graph', 'themeriver'],
    example: {
      x: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
      series: [
        { name: 'Video', values: [30, 12, 20, 34, 40, 62, 44] },
        { name: 'Web', values: [10, 4, 22, 28, 26, 18, 12] },
        { name: 'Gaming', values: [8, 3, 2, 6, 14, 22, 16] },
        { name: 'Backups', values: [4, 18, 3, 2, 2, 3, 6] },
      ],
      unit: 'Gbps',
    },
  },
  {
    id: 'horizon-chart', name: 'Horizon chart', group: 'data', family: 'areas', intents: ['change-over-time', 'deviation'], shape: 'series', prim: 'xy-line', params: { mode: 'horizon' },
    use: 'Many series of deviation (above/below a baseline) compared in very little height.', aliases: ['horizon', 'horizon-graph'],
    example: {
      x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'],
      series: [
        { name: 'api-gateway', values: [2, 5, 9, 14, 8, -3, -6, 4, 11, 16] },
        { name: 'auth', values: [-2, -1, 3, 4, 2, -4, -8, -1, 2, 3] },
        { name: 'search', values: [6, 10, 12, 7, 2, -2, -1, 9, 15, 12] },
        { name: 'payments', values: [1, 2, 1, 0, -3, -9, -12, -2, 1, 3] },
      ],
      unit: '%',
    },
  },
  {
    id: 'small-multiples', name: 'Small multiples', group: 'data', family: 'multiples', intents: ['change-over-time', 'comparison'], shape: 'series', prim: 'xy-line', params: { mode: 'multiples' },
    use: 'Five or more series that would tangle on one chart: one panel each, same scale.', aliases: ['multiples', 'trellis', 'facet', 'facets', 'sparklines'],
    example: {
      x: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      series: [
        { name: 'Arrays', values: [12, 14, 15, 15, 16, 16] },
        { name: 'Linked lists', values: [4, 6, 9, 10, 10, 11] },
        { name: 'Trees', values: [0, 2, 5, 9, 12, 14] },
        { name: 'Graphs', values: [0, 0, 1, 3, 6, 10] },
        { name: 'DP', values: [0, 0, 0, 1, 2, 5] },
        { name: 'Greedy', values: [2, 3, 5, 6, 8, 9] },
      ],
    },
  },
  // ── Magnitude & ranking ────────────────────────────────────────────────────
  {
    id: 'bar-chart', name: 'Bar chart', group: 'data', family: 'bars', intents: ['ranking', 'magnitude'], shape: 'values', prim: 'xy-bar', params: { mode: 'bar' },
    use: 'Compare sizes across categories with long names; sorted largest first.', aliases: ['bar', 'bars', 'horizontal-bar', 'ranked-bar'],
    example: {
      items: [
        { label: 'Windows', value: 72 },
        { label: 'macOS', value: 15 },
        { label: 'Linux', value: 4 },
        { label: 'ChromeOS', value: 2 },
        { label: 'Other / unknown', value: 7 },
      ],
      unit: '%', focus: 'Linux',
    },
  },
  {
    id: 'column-chart', name: 'Column chart', group: 'data', family: 'bars', intents: ['magnitude', 'change-over-time'], shape: 'values', prim: 'xy-bar', params: { mode: 'column', sort: false },
    use: 'A few amounts with short labels, or counts per period, kept in their natural order.', aliases: ['column', 'columns', 'vertical-bar'],
    example: {
      items: [
        { label: 'int', value: 4 },
        { label: 'pointer', value: 8 },
        { label: 'Binary tree node', value: 24 },
        { label: 'Linked list node', value: 16 },
        { label: 'Hash map entry', value: 32 },
      ],
      unit: 'B', focus: 'Linked list node',
    },
  },
  {
    id: 'stacked-bar', name: 'Stacked bar', group: 'data', family: 'bars', intents: ['part-to-whole', 'magnitude'], shape: 'series', prim: 'xy-group', params: { mode: 'stacked' },
    use: 'Totals per category and what they are made of (x = categories, series = parts).', aliases: ['stacked', 'stacked-column', 'stacked-bars'],
    example: {
      x: ['Page load', 'API call', 'DB query'],
      series: [
        { name: 'Network', values: [180, 60, 4] },
        { name: 'Server', values: [40, 25, 2] },
        { name: 'Disk / DB', values: [10, 35, 18] },
      ],
      unit: 'ms',
    },
  },
  {
    id: 'grouped-bar', name: 'Grouped bar', group: 'data', family: 'bars', intents: ['comparison', 'magnitude'], shape: 'series', prim: 'xy-group', params: { mode: 'grouped' },
    use: 'Two or three measures side by side for each category.', aliases: ['grouped', 'clustered-bar', 'side-by-side-bar'],
    example: {
      x: ['Bubble', 'Merge', 'Quick', 'Heap'],
      series: [
        { name: 'Best case', values: [1, 17, 17, 17] },
        { name: 'Worst case', values: [100, 17, 100, 17] },
      ],
      unit: 'ms',
    },
  },
  {
    id: 'diverging-bar', name: 'Diverging bar', group: 'data', family: 'bars', intents: ['deviation', 'ranking'], shape: 'values', prim: 'xy-bar', params: { mode: 'diverging' },
    use: 'Values above and below zero (gain/loss, surplus/deficit) sorted from most to least.', aliases: ['diverging', 'deviation-bar', 'positive-negative-bar'],
    example: {
      items: [
        { label: 'Salary', value: 4200 },
        { label: 'Freelance', value: 900 },
        { label: 'Rent', value: -1600 },
        { label: 'Groceries', value: -520 },
        { label: 'Transport', value: -180 },
        { label: 'Subscriptions', value: -64 },
      ],
      unit: '$',
    },
  },
  {
    id: 'lollipop', name: 'Lollipop chart', group: 'data', family: 'dots', intents: ['ranking', 'magnitude'], shape: 'values', prim: 'xy-bar', params: { mode: 'lollipop' },
    use: 'A ranking with many similar values where heavy bars would feel like a wall.', aliases: ['lollipop-chart', 'stick-chart'],
    example: {
      items: [
        { label: 'Arrays', value: 18 },
        { label: 'Strings', value: 21 },
        { label: 'Two pointers', value: 24 },
        { label: 'Trees', value: 31 },
        { label: 'Graphs', value: 42 },
        { label: 'Dynamic programming', value: 55 },
      ],
      unit: 'min',
    },
  },
  {
    id: 'dot-plot', name: 'Dot plot', group: 'data', family: 'dots', intents: ['ranking', 'comparison'], shape: 'values', prim: 'xy-bar', params: { mode: 'dot' },
    use: 'Precise comparison when the axis need not start at zero (Cleveland dot plot).', aliases: ['dot', 'cleveland', 'cleveland-dot-plot', 'dotplot'],
    example: {
      items: [
        { label: 'Merge sort', value: 92 },
        { label: 'Quick sort', value: 88 },
        { label: 'Heap sort', value: 79 },
        { label: 'Insertion sort', value: 61 },
        { label: 'Bubble sort', value: 54 },
      ],
      unit: '%',
    },
  },
  {
    id: 'dumbbell', name: 'Dumbbell plot', group: 'data', family: 'dots', intents: ['comparison', 'change-over-time'], shape: 'pairs', prim: 'xy-pair', params: { mode: 'dumbbell' },
    use: 'The gap between two values per row (before/after, min/max, plan/actual).', aliases: ['dumbbell-plot', 'dumbbell-chart', 'barbell', 'connected-dot'],
    example: {
      a: 'Before caching', b: 'After caching',
      items: [
        { label: 'Home page', a: 1200, b: 320 },
        { label: 'Search', a: 950, b: 610 },
        { label: 'Profile', a: 700, b: 180 },
        { label: 'Checkout', a: 1500, b: 1350 },
      ],
      unit: 'ms',
    },
  },
  {
    id: 'range-plot', name: 'Range plot', group: 'data', family: 'dots', intents: ['distribution', 'comparison'], shape: 'ranges', prim: 'xy-range',
    use: 'Low–high spans per item, with an optional typical value marked.', aliases: ['range', 'range-chart', 'span-chart', 'floating-bar'],
    example: {
      items: [
        { label: 'Junior developer', low: 55000, high: 80000, mid: 65000 },
        { label: 'Mid-level developer', low: 80000, high: 120000, mid: 100000 },
        { label: 'Senior developer', low: 120000, high: 170000, mid: 140000 },
        { label: 'Engineering manager', low: 140000, high: 210000, mid: 170000 },
        { label: 'Staff engineer', low: 160000, high: 230000, mid: 190000 },
      ],
      unit: '$',
    },
  },
  {
    id: 'waterfall', name: 'Waterfall', group: 'data', family: 'bars', intents: ['part-to-whole', 'deviation'], shape: 'values', prim: 'xy-bar', params: { mode: 'waterfall' },
    use: 'How a starting total becomes an end total through signed steps (first item = start).', aliases: ['waterfall-chart', 'bridge', 'bridge-chart', 'cascade'],
    example: {
      items: [
        { label: 'Gross pay', value: 5000 },
        { label: 'Income tax', value: -900 },
        { label: 'Pension', value: -250 },
        { label: 'Bonus', value: 400 },
        { label: 'Health plan', value: -150 },
      ],
      unit: '$',
    },
  },
  {
    id: 'bullet', name: 'Bullet graph', group: 'data', family: 'bars', intents: ['magnitude', 'comparison'], shape: 'bullets', prim: 'xy-bullet',
    use: 'Actual vs target against poor/ok/good bands — a progress meter that shows context.', aliases: ['bullet-chart', 'bullet-graph', 'target-chart'],
    example: {
      items: [
        { label: 'Uptime', value: 99.2, target: 99.9, bands: [98, 99.5, 100] },
        { label: 'p95 latency budget', value: 240, target: 200, bands: [150, 250, 400] },
        { label: 'Test coverage', value: 81, target: 80, bands: [60, 75, 100] },
      ],
    },
  },
  {
    id: 'candlestick', name: 'Candlestick', group: 'data', family: 'bars', intents: ['change-over-time', 'distribution'], shape: 'ohlc', prim: 'xy-candle',
    use: 'Open/high/low/close per period: the range and the direction of each step.', aliases: ['candle', 'candles', 'ohlc', 'ohlc-chart', 'stock-chart'],
    example: {
      items: [
        { label: 'Mon', open: 100, high: 104, low: 98, close: 103 },
        { label: 'Tue', open: 103, high: 107, low: 101, close: 102 },
        { label: 'Wed', open: 102, high: 103, low: 95, close: 96 },
        { label: 'Thu', open: 96, high: 99, low: 94, close: 98 },
        { label: 'Fri', open: 98, high: 106, low: 97, close: 105 },
        { label: 'Mon', open: 105, high: 109, low: 104, close: 108 },
      ],
      unit: '$',
    },
  },
  // ── Relationships ──────────────────────────────────────────────────────────
  {
    id: 'scatter', name: 'Scatter plot', group: 'data', family: 'scatter', intents: ['correlation', 'distribution'], shape: 'points', prim: 'xy-scatter', params: { mode: 'scatter' },
    use: 'Whether two measures move together; groups (≤ 3) for clusters, labels for outliers.', aliases: ['scatterplot', 'scatter-plot', 'xy', 'correlation'],
    example: {
      x: 'Hours studied per week', y: 'Exam score',
      points: [
        { x: 2, y: 48 }, { x: 3, y: 55 }, { x: 4, y: 52 }, { x: 5, y: 61 }, { x: 6, y: 66 }, { x: 7, y: 64 },
        { x: 8, y: 72 }, { x: 9, y: 70 }, { x: 10, y: 79 }, { x: 11, y: 83 }, { x: 12, y: 81 }, { x: 14, y: 90 },
        { x: 3, y: 85, label: 'Prior experience' }, { x: 13, y: 58, label: 'Studied the wrong topic' },
      ],
    },
  },
  {
    id: 'bubble', name: 'Bubble chart', group: 'data', family: 'scatter', intents: ['correlation', 'magnitude'], shape: 'points', prim: 'xy-scatter', params: { mode: 'bubble' },
    use: 'A scatter where a third measure (bubble area, here context switches) matters; keep it under ~15.', aliases: ['bubble-chart', 'bubbles'],
    example: {
      x: 'Average wait (ms)', y: 'Throughput (jobs/s)',
      points: [
        { x: 38, y: 41, size: 120, label: 'FCFS' },
        { x: 14, y: 52, size: 260, label: 'SJF' },
        { x: 22, y: 47, size: 900, label: 'Round robin, q=4' },
        { x: 29, y: 49, size: 380, label: 'Round robin, q=20' },
        { x: 18, y: 44, size: 300, label: 'Priority' },
      ],
    },
  },
  {
    id: 'connected-scatter', name: 'Connected scatter', group: 'data', family: 'lines', intents: ['correlation', 'change-over-time'], shape: 'points', prim: 'xy-scatter', params: { mode: 'connected' },
    use: 'Two measures moving together through time; the path shows loops and reversals.', aliases: ['connected-scatterplot', 'path-chart', 'phase-plot'],
    example: {
      x: 'Unemployment', y: 'Inflation',
      points: [
        { x: 3.7, y: 1.8, label: '2019' }, { x: 8.1, y: 1.2, label: '2020' }, { x: 5.4, y: 4.7, label: '2021' },
        { x: 3.6, y: 8.0, label: '2022' }, { x: 3.6, y: 4.1, label: '2023' }, { x: 4.0, y: 2.9, label: '2024' },
      ],
      unit: '%',
    },
  },
  // ── Distribution ───────────────────────────────────────────────────────────
  {
    id: 'beeswarm', name: 'Beeswarm', group: 'data', family: 'swarm', intents: ['distribution'], shape: 'dist', prim: 'xy-dist', params: { mode: 'beeswarm' },
    use: 'Every individual value visible, packed without overlap; best under ~150 per group.', aliases: ['bee-swarm', 'swarm', 'swarm-plot'],
    example: LATENCY,
  },
  {
    id: 'ridgeline', name: 'Ridgeline', group: 'data', family: 'areas', intents: ['distribution', 'comparison'], shape: 'dist', prim: 'xy-dist', params: { mode: 'ridgeline' },
    use: 'Shapes of several distributions stacked for comparison (peaks, spread, skew).', aliases: ['ridgeline-plot', 'joyplot', 'joy-plot', 'density'],
    example: LATENCY,
  },
  {
    id: 'box-plot', name: 'Box plot', group: 'data', family: 'boxes', intents: ['distribution', 'comparison'], shape: 'dist', prim: 'xy-dist', params: { mode: 'box' },
    use: 'Median, quartiles and outliers compared across groups at a glance.', aliases: ['box', 'boxplot', 'box-and-whisker', 'whisker'],
    example: LATENCY,
  },
  {
    id: 'histogram', name: 'Histogram', group: 'data', family: 'bars', intents: ['distribution'], shape: 'dist', prim: 'xy-dist', params: { mode: 'histogram' },
    use: 'How often values fall in each range for one variable: shape, centre, tails.', aliases: ['hist', 'frequency', 'frequency-chart'],
    example: { groups: [{ name: 'Response time', values: sample(120, 210, 40, 5, 0.9) }], unit: 'ms' },
  },
  {
    id: 'strip-plot', name: 'Strip plot', group: 'data', family: 'swarm', intents: ['distribution', 'comparison'], shape: 'dist', prim: 'xy-dist', params: { mode: 'strip' },
    use: 'Raw values per group on one line with light jitter; honest for small samples.', aliases: ['strip', 'stripplot', 'jitter', 'dot-strip'],
    example: {
      groups: [
        { name: 'Class A', values: [55, 61, 64, 66, 70, 71, 72, 75, 78, 80, 84, 91] },
        { name: 'Class B', values: [40, 48, 59, 63, 69, 74, 77, 79, 86, 88, 93, 97] },
      ],
    },
  },
  {
    id: 'segmented-bar', name: 'Segmented bar', group: 'data', family: 'bars', intents: ['part-to-whole'], shape: 'values', prim: 'xy-bar', params: { mode: 'segmented' },
    use: 'One whole split into 2–6 parts, with shares printed where they fit.', aliases: ['segmented', '100-stacked-bar', 'part-bar', 'proportion-bar'],
    example: {
      items: [
        { label: 'Rent', value: 1600 },
        { label: 'Food', value: 520 },
        { label: 'Savings', value: 800 },
        { label: 'Transport', value: 180 },
        { label: 'Everything else', value: 400 },
      ],
      unit: '$',
    },
  },
];
