// Flavors drawn by the space primitives: layers, positioning, forces, sets and time.

import type { Flavor } from '../types';

export const SPACE_FLAVORS: Flavor[] = [
  // ── Layers ──────────────────────────────────────────────────────────────────
  {
    id: 'layered-stack', name: 'Layered stack', group: 'systems', family: 'stack', intents: ['hierarchy', 'anatomy'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'stack' }, aliases: ['architecture-stack', 'protocol-stack', 'osi'],
    use: 'Architecture or protocol layers where each layer only talks to its neighbours (top → bottom).',
    example: { layers: [
      { label: 'Application', detail: 'HTTP, DNS, SMTP — what the program actually asks for' },
      { label: 'Transport', detail: 'TCP / UDP — ports, ordering, retransmission' },
      { label: 'Network', detail: 'IP — addresses and routing between networks' },
      { label: 'Link', detail: 'Ethernet, Wi-Fi — frames to the next hop on the same wire' },
      { label: 'Physical', detail: 'Voltages, light pulses, radio waves' },
    ] },
  },
  {
    id: 'call-stack', name: 'Call stack', group: 'systems', family: 'stack', intents: ['state', 'process'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'callstack' }, aliases: ['stack-frames', 'recursion-stack'],
    use: 'Recursion or nested calls at one moment: first frame = top of the stack (running now).',
    example: { layers: [
      { label: 'fact(1)', detail: 'base case: returns 1' },
      { label: 'fact(2)', detail: 'waiting for fact(1), then 2 × 1' },
      { label: 'fact(3)', detail: 'waiting for fact(2), then 3 × 2' },
      { label: 'main()', detail: 'called fact(3); prints the result' },
    ] },
  },
  {
    id: 'iceberg', name: 'Iceberg model', group: 'models', family: 'iceberg', intents: ['anatomy', 'hierarchy'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'iceberg' }, aliases: ['iceberg-model', 'above-below'],
    use: 'What people see vs the hidden layers causing it; `split` = how many layers sit above the waterline.',
    example: { split: 1, layers: [
      { label: 'Page loads in 40 ms', detail: 'what the user sees' },
      { label: 'CDN cache hit', detail: 'the HTML was served from an edge node nearby' },
      { label: 'Cache headers', detail: 'Cache-Control and ETag decide what may be reused' },
      { label: 'Build pipeline', detail: 'hashed file names let assets be cached forever' },
    ] },
  },
  {
    id: 'concentric', name: 'Concentric rings', group: 'models', family: 'rings', intents: ['hierarchy', 'anatomy'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'rings' }, aliases: ['onion', 'onion-model', 'concentric-circles'],
    use: 'Layers wrapping a core (onion architecture, privilege rings, circles of control); first = core.',
    example: { layers: [
      { label: 'Kernel', detail: 'ring 0: full access to the hardware' },
      { label: 'Drivers', detail: 'rings 1–2 on x86, rarely used today' },
      { label: 'User programs', detail: 'ring 3: must ask the kernel through system calls' },
    ] },
  },
  {
    id: 'pyramid', name: 'Pyramid', group: 'models', family: 'pyramid', intents: ['hierarchy', 'scale'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'pyramid' }, aliases: ['hierarchy-pyramid', 'test-pyramid'],
    use: 'A hierarchy where the base is broad and each level up is smaller or builds on the one below; first = top.',
    example: { layers: [
      { label: 'End-to-end', detail: 'few, slow, test the whole app through the UI' },
      { label: 'Integration', detail: 'modules together: database, API calls' },
      { label: 'Unit tests', detail: 'many, fast, one function at a time' },
    ] },
  },
  {
    id: 'abstraction-ladder', name: 'Abstraction ladder', group: 'models', family: 'ladder', intents: ['hierarchy', 'definition'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'ladder' }, aliases: ['ladder-of-abstraction', 'ladder'],
    use: 'The same idea from most abstract to most concrete (first = top rung); for climbing down to an example.',
    example: { layers: [
      { label: 'Data structure', detail: 'a way to organise data for some operations' },
      { label: 'Hash table', detail: 'key → bucket by a hash function' },
      { label: 'Python dict', detail: 'open addressing, resizes at 2/3 full' },
      { label: "ages['umer'] = 21", detail: 'one concrete insert you can run' },
    ] },
  },
  {
    id: 'nested-boxes', name: 'Nested boxes', group: 'models', family: 'nested', intents: ['hierarchy', 'anatomy'],
    shape: 'layers', prim: 'space-layers', params: { variant: 'nested' }, aliases: ['containment', 'zoom-in', 'matryoshka'],
    use: 'Strict containment, zooming in level by level (first = outermost); e.g. cloud → region → VM → process.',
    example: { layers: [
      { label: 'Computer', detail: 'one machine, one OS' },
      { label: 'Process', detail: 'its own memory space, files, at least one thread' },
      { label: 'Thread', detail: 'its own stack and registers, shares the heap' },
      { label: 'Stack frame', detail: 'one function call: locals and return address' },
    ] },
  },
  // ── Positioning ─────────────────────────────────────────────────────────────
  {
    id: 'quadrant-2x2', name: '2×2 quadrant', group: 'models', family: 'plane', intents: ['positioning', 'trade-off'],
    shape: 'plane', prim: 'space-plane', params: { quadrants: true, goal: 'tr' }, aliases: ['2x2', 'quadrant', 'magic-quadrant', 'eisenhower-matrix'],
    use: 'Sort items by two independent criteria into four named quadrants (quadrants order: TL, TR, BL, BR).',
    example: {
      x: { low: 'Slow to learn', high: 'Quick to learn' },
      y: { low: 'Low exam weight', high: 'High exam weight' },
      quadrants: ['Plan time for it', 'Do first', 'Skip if short on time', 'Quick wins'],
      items: [
        { label: 'Round robin', x: 0.75, y: 0.85 },
        { label: "Peterson's solution", x: 0.3, y: 0.8 },
        { label: 'Semaphores', x: 0.35, y: 0.7 },
        { label: 'FCFS', x: 0.9, y: 0.6 },
        { label: 'Context switch', x: 0.8, y: 0.3 },
        { label: 'Multilevel feedback queue', x: 0.15, y: 0.25 },
      ],
    },
  },
  {
    id: 'perceptual-map', name: 'Perceptual map', group: 'models', family: 'plane', intents: ['positioning', 'comparison'],
    shape: 'plane', prim: 'space-plane', params: { quadrants: false }, aliases: ['positioning-map', 'landscape'],
    use: 'Place options on two continuous axes to show clusters and empty space; no quadrant names.',
    example: {
      x: { low: 'Strong consistency', high: 'High availability' },
      y: { low: 'Simple to run', high: 'Complex to run' },
      items: [
        { label: 'PostgreSQL', x: 0.2, y: 0.35 },
        { label: 'Spanner', x: 0.35, y: 0.85 },
        { label: 'Cassandra', x: 0.85, y: 0.7 },
        { label: 'DynamoDB', x: 0.8, y: 0.3 },
        { label: 'Redis', x: 0.6, y: 0.15 },
      ],
    },
  },
  {
    id: 'spectrum', name: 'Spectrum', group: 'models', family: 'scale', intents: ['positioning', 'comparison'],
    shape: 'spectrum', prim: 'space-scale', params: { variant: 'spectrum' }, aliases: ['continuum', 'spectrum-slider'],
    use: 'Options placed along one continuum between two named poles (at: 0..1).',
    example: {
      low: 'Compiled ahead of time', high: 'Interpreted line by line',
      items: [
        { label: 'C', at: 0.05 }, { label: 'Rust', at: 0.1 }, { label: 'Java', at: 0.4, note: 'bytecode + JIT' },
        { label: 'JavaScript', at: 0.65, note: 'JIT in V8' }, { label: 'Python', at: 0.8 }, { label: 'Bash', at: 0.97 },
      ],
    },
  },
  {
    id: 'trade-off-slider', name: 'Trade-off slider', group: 'models', family: 'scale', intents: ['trade-off', 'positioning'],
    shape: 'spectrum', prim: 'space-scale', params: { variant: 'tradeoff' }, aliases: ['tradeoff', 'sweet-spot'],
    use: 'Two costs pulling opposite ways with one sweet spot (the item with a note, else the first).',
    example: {
      low: 'Tiny time slice: fair, but lots of switching', high: 'Huge time slice: behaves like FCFS',
      items: [
        { label: '20–50 ms', at: 0.35, note: 'typical round-robin quantum' },
        { label: '1 ms', at: 0.05 },
        { label: '1 s', at: 0.9 },
      ],
    },
  },
  {
    id: 'number-line', name: 'Number line', group: 'models', family: 'scale', intents: ['scale', 'positioning'],
    shape: 'spectrum', prim: 'space-scale', params: { variant: 'numberline' }, aliases: ['numberline', 'axis-line'],
    use: 'Real values on a numeric axis (at = the value itself; optional min/max); e.g. ranges, limits, thresholds.',
    example: {
      low: 'Most negative int8', high: 'Most positive int8', min: -128, max: 127,
      items: [
        { label: 'min: 10000000', at: -128 }, { label: '-1 = 11111111', at: -1, note: "two's complement" }, { label: '100 still fits', at: 100 }, { label: 'max: 01111111', at: 127 },
      ],
    },
  },
  // ── Forces ──────────────────────────────────────────────────────────────────
  {
    id: 'balance-scale', name: 'Balance scale', group: 'models', family: 'balance', intents: ['trade-off', 'comparison'],
    shape: 'forces', prim: 'space-forces', params: { variant: 'balance' }, aliases: ['scale', 'pros-cons-scale', 'weighing'],
    use: 'Weigh two sides of a decision; the beam tilts toward the heavier total (weights 0–10).',
    example: {
      subject: 'Move the backup server to a second region?',
      left: { label: 'For', items: [{ label: 'Survives a region outage', weight: 8 }, { label: 'Faster for EU users', weight: 3 }] },
      right: { label: 'Against', items: [{ label: 'Double hosting bill', weight: 5 }, { label: 'Cross-region data sync', weight: 4 }] },
      verdict: 'Worth it: one outage costs more than a year of the extra hosting.',
    },
  },
  {
    id: 'force-field', name: 'Force-field analysis', group: 'models', family: 'forces', intents: ['trade-off', 'causal-loop'],
    shape: 'forces', prim: 'space-forces', params: { variant: 'field' }, aliases: ['lewin', 'force-field-analysis', 'driving-restraining'],
    use: 'Driving vs restraining forces acting on one change (Lewin); arrow length and weight = strength.',
    example: {
      subject: 'Team adopts code review',
      left: { label: 'Driving', items: [{ label: 'Fewer bugs reach production', weight: 8 }, { label: 'Juniors learn faster', weight: 6 }, { label: 'Shared ownership of code', weight: 4 }] },
      right: { label: 'Restraining', items: [{ label: 'Slower merges', weight: 6 }, { label: 'Reviewer fatigue', weight: 4 }, { label: 'Feels like criticism', weight: 3 }] },
    },
  },
  {
    id: 'tug-of-war', name: 'Tug of war', group: 'models', family: 'forces', intents: ['trade-off', 'comparison'],
    shape: 'forces', prim: 'space-forces', params: { variant: 'tug' }, aliases: ['tug', 'tension'],
    use: 'Two camps pulling on one question; the marker shifts toward the stronger side.',
    example: {
      subject: 'Bigger CPU cache?',
      left: { label: 'Bigger', items: [{ label: 'More hits', weight: 7 }, { label: 'Fewer RAM trips', weight: 6 }] },
      right: { label: 'Smaller', items: [{ label: 'Faster lookup', weight: 6 }, { label: 'Less chip area', weight: 4 }, { label: 'Lower power', weight: 3 }] },
      verdict: 'So CPUs use both: a tiny fast L1 and a big slower L3.',
    },
  },
  // ── Sets ────────────────────────────────────────────────────────────────────
  {
    id: 'venn', name: 'Venn diagram', group: 'models', family: 'sets', intents: ['comparison', 'definition'],
    shape: 'sets', prim: 'space-sets', aliases: ['venn-diagram', 'overlap', 'venn-3'],
    use: 'What 2–3 things share and what is unique to each; name each overlap.',
    example: {
      sets: [
        { name: 'Process', items: ['own memory', 'own file table'] },
        { name: 'Thread', items: ['own stack', 'own registers'] },
      ],
      overlaps: [{ sets: ['Process', 'Thread'], label: 'Both', items: ['scheduled by the OS', 'has a state'] }],
    },
  },
  {
    id: 'euler', name: 'Euler containment', group: 'models', family: 'sets', intents: ['hierarchy', 'definition'],
    shape: 'sets', prim: 'space-sets', params: { nested: true }, aliases: ['euler-diagram', 'subset', 'containment-sets'],
    use: 'Subsets inside supersets (every B is an A); first set = outermost.',
    example: {
      nested: true,
      sets: [
        { name: 'Real numbers', items: ['π', '√2'] },
        { name: 'Rational numbers', items: ['1/3', '0.75'] },
        { name: 'Integers', items: ['-4', '0', '17'] },
      ],
    },
  },
  // ── Time ────────────────────────────────────────────────────────────────────
  {
    id: 'timeline', name: 'Timeline', group: 'interactive', family: 'timeline', intents: ['chronology', 'change-over-time'],
    shape: 'events', prim: 'space-time', params: { variant: 'points' }, aliases: ['timeline-track', 'chronology', 'history'],
    use: 'Point events in order on one track; years, ISO dates or ordinal labels.',
    example: { events: [
      { when: '1897', label: 'Thomson finds the electron', note: 'cathode rays bend in electric fields' },
      { when: '1909', label: 'Gold foil experiment' },
      { when: '1911', label: 'Rutherford: a tiny dense nucleus' },
      { when: '1913', label: 'Bohr model of the atom' },
      { when: '1919', label: 'Proton identified' },
      { when: '1932', label: 'Chadwick finds the neutron' },
    ] },
  },
  {
    id: 'era-bands', name: 'Era bands', group: 'interactive', family: 'timeline', intents: ['chronology', 'comparison'],
    shape: 'events', prim: 'space-time', params: { variant: 'bands' }, aliases: ['eras', 'periods', 'spans'],
    use: 'Periods that last (when → end), stacked where they overlap; shows what coexisted.',
    example: { events: [
      { when: '1945', end: '1956', label: 'Vacuum tubes' },
      { when: '1956', end: '1964', label: 'Transistors' },
      { when: '1964', end: '1971', label: 'Integrated circuits' },
      { when: '1971', end: '2025', label: 'Microprocessors' },
      { when: '1969', end: '1983', label: 'ARPANET' },
      { when: '1991', end: '2025', label: 'World Wide Web' },
    ] },
  },
  {
    id: 'gantt', name: 'Gantt / critical path', group: 'systems', family: 'gantt', intents: ['process', 'chronology'],
    shape: 'events', prim: 'space-time', params: { variant: 'gantt' }, aliases: ['gantt-chart', 'schedule', 'critical-path'],
    use: 'Tasks per lane over time (when → end); no end = milestone. Ordinal labels like W1…W6 are fine.',
    example: { events: [
      { lane: 'Design', label: 'Schema', when: 'W1', end: 'W2' },
      { lane: 'Backend', label: 'API', when: 'W2', end: 'W4' },
      { lane: 'Backend', label: 'Backups', when: 'W5', end: 'W5' },
      { lane: 'Frontend', label: 'Screens', when: 'W3', end: 'W5' },
      { lane: 'Release', label: 'Launch', when: 'W6' },
    ] },
  },
];
