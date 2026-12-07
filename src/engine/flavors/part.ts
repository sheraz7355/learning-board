// Part-to-whole, flow, radial and grid flavors (fork "part"). Data shapes: shapes.ts. Primitives: prims/part.tsx.

import type { Flavor } from '../types';

export const PART_FLAVORS: Flavor[] = [
  // ── Hierarchies as area ──────────────────────────────────────────────────
  {
    id: 'treemap', name: 'Treemap', group: 'data', family: 'tiles', intents: ['part-to-whole', 'hierarchy', 'magnitude'],
    shape: 'tree', prim: 'part-hier', params: { layout: 'treemap' },
    use: 'Nested parts of a whole by size, when exact comparison matters less than "what dominates"',
    aliases: ['tree-map', 'nested-rectangles'],
    example: {
      unit: 'MB',
      root: {
        name: 'App bundle', children: [
          { name: 'Vendor', children: [{ name: 'React', value: 140 }, { name: 'Excalidraw', value: 620 }, { name: 'd3', value: 90 }] },
          { name: 'App code', children: [{ name: 'Board', value: 120 }, { name: 'Engine', value: 160 }, { name: 'UI', value: 70 }] },
          { name: 'Fonts', children: [{ name: 'Excalifont', value: 210 }, { name: 'Nunito', value: 80 }] },
          { name: 'Images', value: 60 },
        ],
      },
    },
  },
  {
    id: 'sunburst', name: 'Sunburst', group: 'data', family: 'radial', intents: ['hierarchy', 'part-to-whole'],
    shape: 'tree', prim: 'part-hier', params: { layout: 'sunburst' },
    use: 'A hierarchy 2–4 levels deep where each ring is a level and share of the circle is size',
    aliases: ['radial-treemap', 'ring-chart', 'multilevel-pie'],
    example: {
      unit: '%',
      root: {
        name: 'CPU time', children: [
          { name: 'User', children: [{ name: 'Browser', value: 28 }, { name: 'Editor', value: 12 }, { name: 'Build', value: 15 }] },
          { name: 'Kernel', children: [{ name: 'Scheduler', value: 6 }, { name: 'I/O', value: 9 }, { name: 'Net', value: 5 }] },
          { name: 'Idle', value: 25 },
        ],
      },
    },
  },
  {
    id: 'icicle', name: 'Icicle', group: 'data', family: 'tiles', intents: ['hierarchy', 'part-to-whole'],
    shape: 'tree', prim: 'part-hier', params: { layout: 'icicle' },
    use: 'A hierarchy read top-down, level by level, with width as size (call trees, budgets, file sizes)',
    aliases: ['partition', 'flame-chart', 'flame-graph'],
    example: {
      unit: 'ms',
      root: {
        name: 'main()', children: [
          { name: 'parse()', children: [{ name: 'tokenize', value: 18 }, { name: 'buildAst', value: 22 }] },
          { name: 'solve()', children: [{ name: 'kadane', value: 9 }, { name: 'sort', value: 31 }] },
          { name: 'print()', value: 6 },
        ],
      },
    },
  },
  {
    id: 'circle-pack', name: 'Circle packing', group: 'data', family: 'bubbles', intents: ['hierarchy', 'part-to-whole'],
    shape: 'tree', prim: 'part-hier', params: { layout: 'pack' },
    use: 'Containment first, size second: groups inside groups, where "what belongs where" is the point',
    aliases: ['packed-circles', 'bubble-pack', 'circle-packing'],
    example: {
      root: {
        name: 'Memory of a process', children: [
          { name: 'Stack', children: [{ name: 'main frame', value: 4 }, { name: 'solve frame', value: 3 }, { name: 'helper frame', value: 2 }] },
          { name: 'Heap', children: [{ name: 'vector<int>', value: 24 }, { name: 'string pool', value: 12 }, { name: 'map nodes', value: 16 }] },
          { name: 'Code (text)', value: 18 },
          { name: 'Globals', value: 6 },
        ],
      },
      unit: 'KB',
    },
  },
  // ── Counting in units ────────────────────────────────────────────────────
  {
    id: 'waffle', name: 'Waffle chart', group: 'data', family: 'grid', intents: ['part-to-whole'],
    shape: 'values', prim: 'part-units', params: { mode: 'waffle' },
    use: 'Shares of a whole as 100 squares, when "about 1 in 4" is clearer than a pie angle',
    aliases: ['square-pie', 'grid-plot', 'waffle-chart'],
    example: {
      unit: '$',
      items: [
        { label: 'Needs (rent, food)', value: 1250 },
        { label: 'Wants', value: 600 },
        { label: 'Savings', value: 400 },
        { label: 'Debt repayment', value: 250 },
      ],
    },
  },
  {
    id: 'parliament', name: 'Parliament chart', group: 'data', family: 'radial', intents: ['part-to-whole'],
    shape: 'values', prim: 'part-units', params: { mode: 'parliament' },
    use: 'Seats or votes out of a fixed body, when the majority line is the question',
    aliases: ['hemicycle', 'seat-chart', 'arc-chart'],
    example: {
      items: [
        { label: 'Robotics club', value: 24 },
        { label: 'Debate society', value: 17 },
        { label: 'Coding club', value: 12 },
        { label: 'Independents', value: 7 },
      ],
    },
  },
  {
    id: 'pictogram', name: 'Pictogram', group: 'data', family: 'grid', intents: ['magnitude', 'scale'],
    shape: 'values', prim: 'part-units', params: { mode: 'pictogram', glyph: 'person' },
    use: 'Counts of people or things, one glyph per unit, when a human count makes the scale felt',
    aliases: ['icon-array', 'isotype', 'unit-chart', 'pictograph'],
    example: {
      unit: 'students',
      items: [
        { label: 'Wrote code daily', value: 18 },
        { label: 'Weekly', value: 42 },
        { label: 'Before exams only', value: 64 },
        { label: 'Never', value: 11 },
      ],
      focus: 'Wrote code daily',
    },
  },
  // ── Radial ───────────────────────────────────────────────────────────────
  {
    id: 'donut', name: 'Donut chart', group: 'data', family: 'radial', intents: ['part-to-whole'],
    shape: 'values', prim: 'part-radial', params: { mode: 'donut' },
    use: '2–6 parts of one whole, with one part named in the centre (use focus); not for comparing sizes',
    aliases: ['pie', 'pie-chart', 'doughnut', 'donut-chart', 'ring'],
    example: {
      unit: 'ms',
      items: [
        { label: 'DNS lookup', value: 20 },
        { label: 'TCP + TLS handshake', value: 60 },
        { label: 'Server work', value: 140 },
        { label: 'Download', value: 80 },
      ],
      focus: 'Server work',
    },
  },
  {
    id: 'radial-bar', name: 'Radial bar', group: 'data', family: 'radial', intents: ['magnitude', 'ranking'],
    shape: 'values', prim: 'part-radial', params: { mode: 'radial-bar' },
    use: 'A few progress-like values (≤ 8) where a compact, round form fits better than straight bars',
    aliases: ['radial-bars', 'circular-bar', 'race-track', 'progress-rings'],
    example: {
      unit: '%',
      items: [
        { label: 'Arrays', value: 92 },
        { label: 'Linked lists', value: 74 },
        { label: 'Trees', value: 55 },
        { label: 'Graphs', value: 31 },
        { label: 'DP', value: 18 },
      ],
    },
  },
  {
    id: 'radar', name: 'Radar chart', group: 'data', family: 'radial', intents: ['comparison', 'trade-off'],
    shape: 'series', prim: 'part-radial', params: { mode: 'radar' },
    use: 'Profiles of 1–3 things across 4–8 qualities on one scale, when the overall shape is the point',
    aliases: ['spider', 'spider-chart', 'star-chart', 'web-chart', 'polar-chart'],
    example: {
      x: ['Lookup speed', 'Insert speed', 'Memory use', 'Ordered?', 'Simplicity'],
      series: [
        { name: 'Hash table', values: [9, 9, 5, 1, 7] },
        { name: 'Balanced BST', values: [6, 6, 7, 10, 4] },
        { name: 'Sorted array', values: [7, 2, 10, 10, 9] },
      ],
    },
  },
  // ── Flow ────────────────────────────────────────────────────────────────
  {
    id: 'sankey', name: 'Sankey diagram', group: 'data', family: 'ribbons', intents: ['flow', 'part-to-whole'],
    shape: 'flows', prim: 'part-flow', params: { mode: 'sankey' },
    use: 'Where a quantity goes: a budget, energy or traffic splitting and merging across steps (no loops)',
    aliases: ['sankey-diagram', 'flow-diagram', 'energy-flow'],
    example: {
      unit: '$',
      links: [
        { from: 'Salary', to: 'Take-home', value: 3600 },
        { from: 'Salary', to: 'Tax', value: 900 },
        { from: 'Take-home', to: 'Rent', value: 1400 },
        { from: 'Take-home', to: 'Food', value: 600 },
        { from: 'Take-home', to: 'Savings', value: 900 },
        { from: 'Take-home', to: 'Other', value: 700 },
        { from: 'Savings', to: 'Index fund', value: 600 },
        { from: 'Savings', to: 'Emergency fund', value: 300 },
      ],
    },
  },
  {
    id: 'alluvial', name: 'Alluvial diagram', group: 'data', family: 'ribbons', intents: ['flow', 'change-over-time'],
    shape: 'flows', prim: 'part-flow', params: { mode: 'alluvial' },
    use: 'How members move between categories across 2–4 stages; prefix nodes "Stage: name"',
    aliases: ['alluvial-diagram', 'parallel-sets', 'stage-flow'],
    example: {
      unit: 'students',
      links: [
        { from: 'Start: New to code', to: 'Midterm: Passed', value: 30 },
        { from: 'Start: New to code', to: 'Midterm: Struggled', value: 25 },
        { from: 'Start: Some code', to: 'Midterm: Passed', value: 40 },
        { from: 'Start: Some code', to: 'Midterm: Struggled', value: 8 },
        { from: 'Midterm: Passed', to: 'Final: A or B', value: 52 },
        { from: 'Midterm: Passed', to: 'Final: C or below', value: 18 },
        { from: 'Midterm: Struggled', to: 'Final: A or B', value: 9 },
        { from: 'Midterm: Struggled', to: 'Final: C or below', value: 24 },
      ],
    },
  },
  {
    id: 'chord', name: 'Chord diagram', group: 'data', family: 'radial', intents: ['flow', 'network'],
    shape: 'flows', prim: 'part-flow', params: { mode: 'chord' },
    use: 'Two-way exchange among 3–8 parties (who sends how much to whom), when loops and symmetry matter',
    aliases: ['chord-diagram', 'circular-flow'],
    example: {
      unit: 'emails/week',
      links: [
        { from: 'Engineering', to: 'Product', value: 40 },
        { from: 'Product', to: 'Engineering', value: 55 },
        { from: 'Product', to: 'Design', value: 30 },
        { from: 'Design', to: 'Product', value: 25 },
        { from: 'Design', to: 'Engineering', value: 20 },
        { from: 'Engineering', to: 'Design', value: 12 },
        { from: 'Support', to: 'Engineering', value: 35 },
        { from: 'Engineering', to: 'Support', value: 10 },
        { from: 'Support', to: 'Product', value: 18 },
        { from: 'Sales', to: 'Product', value: 22 },
        { from: 'Sales', to: 'Support', value: 15 },
        { from: 'Support', to: 'Sales', value: 9 },
      ],
    },
  },
  // ── Grids ───────────────────────────────────────────────────────────────
  {
    id: 'heatmap', name: 'Heatmap', group: 'data', family: 'grid', intents: ['correlation', 'magnitude', 'comparison'],
    shape: 'matrix', prim: 'part-grid', params: { mode: 'heatmap' },
    use: 'A value for every row × column pair, when the pattern across the grid matters more than any one cell',
    aliases: ['heat-map', 'matrix-chart', 'correlation-matrix'],
    example: {
      unit: 'ms',
      rows: ['n = 10', 'n = 1K', 'n = 100K', 'n = 10M'],
      cols: ['Linear search', 'Binary search', 'Hash lookup', 'Sort first'],
      values: [[0.01, 0.01, 0.01, 0.02], [0.5, 0.02, 0.01, 3], [48, 0.03, 0.01, 520], [4900, 0.05, 0.02, 82000]],
    },
  },
  {
    id: 'calendar-heatmap', name: 'Calendar heatmap', group: 'data', family: 'grid', intents: ['change-over-time', 'distribution'],
    shape: 'calendar', prim: 'part-grid', params: { mode: 'calendar' },
    use: 'Daily values over weeks or months, to show streaks, weekly rhythm and gaps',
    aliases: ['calendar', 'contribution-graph', 'activity-calendar'],
    example: {
      start: '2026-09-07',
      unit: 'problems',
      values: [
        2, 3, 0, 4, 1, 0, 0, 3, 4, 2, 5, 0, 1, 0, 2, 0, 0, 1, 0, 0, 0, 4, 6, 5, 7, 3, 2, 1,
        5, 4, 6, 3, 2, 0, 0, 1, 2, 0, 3, 4, 0, 0, 6, 7, 5, 8, 6, 3, 1, 4, 5, 2, 6, 1, 0, 2,
        3, 4, 2, 5, 3, 0, 0, 7, 8, 6, 9, 5, 2, 1,
      ],
    },
  },
  {
    id: 'marimekko', name: 'Marimekko chart', group: 'data', family: 'tiles', intents: ['part-to-whole', 'comparison'],
    shape: 'matrix', prim: 'part-grid', params: { mode: 'marimekko' },
    use: 'Two-level shares: how big each category is (width) and how it splits inside (height); rows = segments',
    aliases: ['mekko', 'mosaic', 'mosaic-plot', 'variable-width-stacked-bar'],
    example: {
      unit: 'GB',
      rows: ['Photos', 'Video', 'Apps', 'Documents'],
      cols: ['Phone', 'Laptop', 'Cloud'],
      values: [[40, 30, 120], [30, 80, 40], [25, 60, 0], [5, 30, 40]],
    },
  },
  {
    id: 'dependency-matrix', name: 'Dependency matrix (DSM)', group: 'systems', family: 'grid', intents: ['network', 'hierarchy'],
    shape: 'matrix', prim: 'part-grid', params: { mode: 'dsm' },
    use: 'Who depends on whom among 4–15 modules; reads cleaner than a hairball graph. Row depends on column',
    aliases: ['dsm', 'design-structure-matrix', 'adjacency-matrix', 'n2-chart'],
    example: {
      rows: ['UI', 'Engine', 'Storage', 'Parser', 'Theme'],
      cols: ['UI', 'Engine', 'Storage', 'Parser', 'Theme'],
      values: [[0, 1, 1, 0, 1], [0, 0, 1, 1, 1], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
    },
  },
  // ── Scale ───────────────────────────────────────────────────────────────
  {
    id: 'size-comparison', name: 'Size comparison', group: 'models', family: 'bubbles', intents: ['scale', 'magnitude'],
    shape: 'values', prim: 'part-scale', params: { mode: 'sizes' },
    use: 'Make orders of magnitude felt: circles with area ∝ value, ×N between neighbours (2–6 items)',
    aliases: ['proportional-area', 'scale-comparison', 'orders-of-magnitude', 'area-comparison'],
    example: {
      unit: 'ns',
      items: [
        { label: 'L1 cache', value: 1 },
        { label: 'RAM', value: 100 },
        { label: 'SSD read', value: 16000 },
        { label: 'Network round trip', value: 150000 },
      ],
    },
  },
  {
    id: 'funnel', name: 'Funnel', group: 'models', family: 'funnel', intents: ['process', 'part-to-whole'],
    shape: 'values', prim: 'part-scale', params: { mode: 'funnel' },
    use: 'Stages that only shrink (sign-ups, filters, pipelines), with the % that survives each step',
    aliases: ['funnel-chart', 'conversion-funnel', 'drop-off'],
    example: {
      items: [
        { label: 'Packets arrive', value: 10000 },
        { label: 'Pass firewall', value: 8200 },
        { label: 'Valid checksum', value: 8150 },
        { label: 'Routed to app', value: 6400 },
        { label: 'Handled', value: 6100 },
      ],
      unit: 'packets',
    },
  },
];
