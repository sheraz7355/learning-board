// Data shapes: the small set of data layouts every flavor reads. ~30 shapes serve 100+ flavors.
// Each shape is a validator that COERCES slightly-wrong LLM output (numbers as "12%", a single object where a
// list was expected, `name` instead of `label`) and reports what it fixed, instead of rejecting the block.

import type { Issue } from './types';

export type Ctx = { issues: Issue[]; block?: number };
type Fn<T> = (v: unknown, path: string, c: Ctx) => T | undefined;
export type V<T> = Fn<T> & { optional?: boolean; fallback?: T; describe: string };

const mk = <T>(fn: Fn<T>, describe: string): V<T> => Object.assign(fn, { describe });
const err = (c: Ctx, path: string, msg: string, hint?: string) => { c.issues.push({ level: 'error', block: c.block, path, msg, hint }); return undefined; };
const fix = (c: Ctx, path: string, msg: string) => { c.issues.push({ level: 'fix', block: c.block, path, msg }); };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Optional field (returns `fallback` when missing). */
export function opt<T>(v: V<T>, fallback?: T): V<T> {
  const f = mk<T>((x, p, c) => (x === undefined || x === null || x === '' ? fallback : v(x, p, c)), `${v.describe}?`);
  return Object.assign(f, { optional: true, fallback });
}

export const str = (max = 400): V<string> => mk((v, p, c) => {
  if (typeof v === 'string') {
    const s = v.trim();
    if (s.length > max) { fix(c, p, `shortened to ${max} characters`); return `${s.slice(0, max - 1)}…`; }
    return s;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (isObj(v) && typeof (v.label ?? v.name ?? v.text) === 'string') { fix(c, p, 'used the object\'s label as text'); return String(v.label ?? v.name ?? v.text); }
  return err(c, p, `expected text, got ${kind(v)}`);
}, 'string');

/** Numbers: 12, "12", "1,200", "12%", "$3.4k", "-5", "2.1M". */
export function parseNum(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v !== 'string') return undefined;
  const m = /^\s*([-+−]?)\s*[$€£¥₹]?\s*([\d.,]+)\s*([kmbt]?)\s*(%|[a-z/]*)?\s*$/i.exec(v.replace(/[−]/g, '-'));
  if (!m) return undefined;
  const n = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(n)) return undefined;
  const mult = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[3].toLowerCase()] ?? 1;
  return (m[1] === '-' || m[1] === '−' ? -1 : 1) * n * mult;
}

export const num = (lo = -Infinity, hi = Infinity): V<number> => mk((v, p, c) => {
  const n = parseNum(v);
  if (n === undefined) return err(c, p, `expected a number, got ${kind(v)}`, 'write plain numbers like 12 or 3.5, without units');
  if (typeof v !== 'number') fix(c, p, `read "${String(v)}" as ${n}`);
  if (n < lo || n > hi) { fix(c, p, `${n} clamped to ${Math.max(lo, Math.min(hi, n))}`); return Math.max(lo, Math.min(hi, n)); }
  return n;
}, 'number');

export const bool: V<boolean> = mk((v) => v === true || v === 'true' || v === 'yes' || v === 1, 'boolean');

export const oneOf = <T extends string>(values: readonly T[], dflt?: T): V<T> => mk((v, p, c) => {
  const s = String(v ?? '').trim().toLowerCase();
  const hit = values.find((x) => x.toLowerCase() === s);
  if (hit) return hit;
  if (dflt !== undefined) { fix(c, p, `"${String(v)}" is not one of ${values.join(', ')}; used ${dflt}`); return dflt; }
  return err(c, p, `expected one of ${values.join(', ')}`);
}, values.map((x) => `"${x}"`).join('|'));

/** A list. A single item is wrapped; a comma/semicolon string becomes items when the items are text or numbers. */
export const arr = <T>(of: V<T>, min = 0, max = 200): V<T[]> => mk((v, p, c) => {
  let list: unknown[];
  if (Array.isArray(v)) list = v;
  else if (typeof v === 'string' && /[,;\n]/.test(v) && (of.describe === 'string' || of.describe === 'number')) { list = v.split(/\s*[;\n]\s*|\s*,\s*/).filter(Boolean); fix(c, p, 'split text into a list'); }
  else if (v !== undefined && v !== null) { list = [v]; fix(c, p, 'wrapped a single value in a list'); }
  else return err(c, p, 'expected a list');
  if (list.length > max) { fix(c, p, `kept the first ${max} of ${list.length} items`); list = list.slice(0, max); }
  const out: T[] = [];
  list.forEach((x, i) => { const r = of(x, `${p}[${i}]`, c); if (r !== undefined) out.push(r); });
  if (out.length < min) return err(c, p, `needs at least ${min} valid item${min === 1 ? '' : 's'} (has ${out.length})`);
  return out;
}, `${of.describe}[]`);

type Spec = Record<string, V<any>>;
type Out<S extends Spec> = { [K in keyof S]: S[K] extends V<infer T> ? T : never };
/**
 * An object. `aliases` maps a field to other names LLMs use for it (label ← name, title, text).
 * Unknown keys are ignored (with a fix note), never fatal.
 */
export function obj<S extends Spec>(spec: S, aliases: Partial<Record<keyof S, string[]>> = {}): V<Out<S>> {
  const describe = `{ ${Object.entries(spec).map(([k, v]) => `${k}${v.optional ? '?' : ''}: ${v.optional ? v.describe.replace(/\?$/, '') : v.describe}`).join(', ')} }`;
  return mk((v, p, c) => {
    if (!isObj(v)) {
      // A bare value for an object with one required text/number field: { label: v }.
      const req = Object.entries(spec).filter(([, s]) => !s.optional);
      if (req.length === 1 && (typeof v === 'string' || typeof v === 'number')) { fix(c, p, `read "${String(v)}" as ${req[0][0]}`); return obj(spec, aliases)({ [req[0][0]]: v }, p, c); }
      return err(c, p, `expected an object ${describe}, got ${kind(v)}`);
    }
    const out: Record<string, unknown> = {};
    let ok = true;
    for (const [k, s] of Object.entries(spec)) {
      let raw = v[k];
      if (raw === undefined) {
        const alt = (aliases[k as keyof S] ?? []).find((a) => v[a] !== undefined);
        if (alt) { raw = v[alt]; fix(c, `${p}.${alt}`, `read "${alt}" as "${k}"`); }
      }
      if (raw === undefined && !s.optional) { err(c, `${p}.${k}`, `missing "${k}"${s.describe.length <= 24 ? ` (${s.describe})` : s.describe.endsWith('[]') ? ' (a list)' : ''}`); ok = false; continue; }
      const r = s(raw, `${p}.${k}`, c);
      if (r === undefined && !s.optional) ok = false;
      out[k] = r;
    }
    return ok ? (out as Out<S>) : undefined;
  }, describe);
}

const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'an object' : typeof v === 'string' ? `"${v.slice(0, 24)}"` : typeof v);

// ── Field helpers ────────────────────────────────────────────────────────────
const label = str(80);
const short = str(140);
const body = str(600);
const LBL = { label: ['name', 'title', 'text', 'key', 'category'] };
const unit = opt(str(12));

// ── The shapes ───────────────────────────────────────────────────────────────
export type TreeNode = { name: string; value?: number; note?: string; edge?: string; children?: TreeNode[] };
const treeNode: V<TreeNode> = mk((v, p, c) => {
  const base = obj({ name: label, value: opt(num()), note: opt(short), edge: opt(str(40)), children: opt(arr(mk((x, pp, cc) => treeNode(x, pp, cc), 'node'), 0, 40)) },
    { name: ['label', 'title', 'id'], children: ['kids', 'items', 'nodes'], edge: ['branch', 'condition', 'p'] });
  return base(v, p, c) as TreeNode | undefined;
}, '{ name, value?, note?, edge?, children?: node[] }');

const node = obj({ id: str(40), label: opt(label), kind: opt(str(20)), note: opt(short), group: opt(str(30)) }, { id: ['name', 'key'], label: ['title', 'text'], kind: ['type', 'role'] });
const edge = obj({ from: str(40), to: str(40), label: opt(str(50)), sign: opt(oneOf(['+', '-'] as const)), dashed: opt(bool), value: opt(num()) },
  { from: ['source', 'src', 'a'], to: ['target', 'dst', 'b'], label: ['text', 'event', 'on'], sign: ['polarity'] });

export const SHAPES = {
  series: obj({ x: arr(str(30), 2, 60), series: arr(obj({ name: label, values: arr(num(), 1, 60) }, { name: ['label', 'key'], values: ['data', 'y'] }), 1, 12), unit, focus: opt(label) },
    { x: ['labels', 'categories', 'periods', 'years'], series: ['lines', 'datasets', 'groups'] }),
  values: obj({ items: arr(obj({ label, value: num(), group: opt(str(30)), note: opt(short) }, { ...LBL, value: ['v', 'count', 'amount', 'y', 'score'] }), 1, 60), unit, focus: opt(label) },
    { items: ['data', 'values', 'categories', 'bars'] }),
  pairs: obj({ a: label, b: label, items: arr(obj({ label, a: num(), b: num() }, { ...LBL, a: ['before', 'start', 'from', 'left'], b: ['after', 'end', 'to', 'right'] }), 1, 40), unit, focus: opt(label) },
    { a: ['aLabel', 'before', 'start', 'left'], b: ['bLabel', 'after', 'end', 'right'], items: ['data', 'rows'] }),
  ranges: obj({ items: arr(obj({ label, low: num(), high: num(), mid: opt(num()) }, { ...LBL, low: ['min', 'from', 'start'], high: ['max', 'to', 'end'], mid: ['value', 'median', 'avg'] }), 1, 40), unit },
    { items: ['data', 'rows'] }),
  ohlc: obj({ items: arr(obj({ label, open: num(), high: num(), low: num(), close: num() }, { ...LBL, label: ['date', 'day', 'name', 'period'] }), 2, 60), unit },
    { items: ['data', 'candles'] }),
  dist: obj({ groups: arr(obj({ name: label, values: arr(num(), 2, 400) }, { name: ['label', 'group'], values: ['data', 'samples'] }), 1, 10), unit },
    { groups: ['data', 'series', 'distributions'] }),
  points: obj({ x: label, y: label, points: arr(obj({ x: num(), y: num(), label: opt(label), size: opt(num(0)), group: opt(str(30)) }, { label: ['name', 'id'], size: ['r', 'value', 'weight'] }), 2, 300), unit },
    { x: ['xLabel', 'xAxis'], y: ['yLabel', 'yAxis'], points: ['data', 'items'] }),
  bullets: obj({ items: arr(obj({ label, value: num(), target: num(), bands: opt(arr(num(), 1, 4)) }, { ...LBL, value: ['actual', 'current'], target: ['goal'], bands: ['ranges', 'thresholds'] }), 1, 10), unit },
    { items: ['data', 'metrics'] }),
  tree: obj({ root: treeNode, unit }, { root: ['tree', 'data', 'node'] }),
  matrix: obj({ rows: arr(str(40), 1, 40), cols: arr(str(40), 1, 40), values: arr(arr(num(), 1, 40), 1, 40), unit },
    { rows: ['y', 'rowLabels'], cols: ['x', 'columns', 'colLabels'], values: ['data', 'cells', 'grid'] }),
  calendar: obj({ start: str(10), values: arr(num(), 7, 371), unit }, { start: ['from', 'date', 'begin'], values: ['data', 'days'] }),
  flows: obj({ links: arr(edge, 1, 80), unit }, { links: ['flows', 'edges', 'data'] }),
  graph: obj({ nodes: opt(arr(node, 0, 40), []), edges: arr(edge, 1, 80), loops: opt(arr(obj({ type: oneOf(['R', 'B'] as const, 'R'), label: label }, { type: ['kind', 'polarity'] }), 0, 6), []), start: opt(str(40)) },
    { edges: ['links', 'arrows', 'transitions', 'connections'] }),
  sequence: obj({ actors: arr(str(30), 2, 8), messages: arr(obj({ from: str(30), to: str(30), label: str(60), reply: opt(bool), note: opt(short) }, { from: ['source', 'a'], to: ['target', 'b'], label: ['text', 'message', 'msg'], reply: ['return', 'response'] }), 1, 30) },
    { actors: ['participants', 'lifelines', 'parties'], messages: ['steps', 'calls'] }),
  lanes: obj({ lanes: arr(str(30), 2, 7), steps: arr(obj({ lane: str(30), label: str(60) }, { lane: ['actor', 'owner', 'who'], label: ['text', 'step', 'action'] }), 2, 24) },
    { lanes: ['actors', 'roles', 'swimlanes'], steps: ['actions', 'flow'] }),
  layers: obj({ layers: arr(obj({ label, detail: opt(short), value: opt(num()) }, { ...LBL, detail: ['note', 'desc', 'description', 'sub'] }), 2, 10), split: opt(num(0, 10)) },
    { layers: ['levels', 'items', 'tiers', 'rings', 'frames'], split: ['waterline', 'visible'] }),
  plane: obj({ x: obj({ low: label, high: label }, { low: ['left', 'min'], high: ['right', 'max'] }), y: obj({ low: label, high: label }, { low: ['bottom', 'min'], high: ['top', 'max'] }), items: arr(obj({ label, x: num(), y: num(), note: opt(short) }, LBL), 1, 24), quadrants: opt(arr(str(40), 4, 4)) },
    { x: ['xAxis', 'horizontal'], y: ['yAxis', 'vertical'], items: ['points', 'data'], quadrants: ['labels', 'quadrantLabels'] }),
  spectrum: obj({ low: label, high: label, items: arr(obj({ label, at: num(), note: opt(short) }, { ...LBL, at: ['position', 'value', 'x'] }), 1, 12), min: opt(num()), max: opt(num()), unit },
    { low: ['left', 'from', 'start'], high: ['right', 'to', 'end'], items: ['points', 'markers'] }),
  forces: obj({ subject: label, left: obj({ label, items: arr(obj({ label, weight: opt(num(0, 10), 3) }, { ...LBL, weight: ['strength', 'value', 'w'] }), 1, 8) }, { label: ['name', 'title'], items: ['forces', 'points'] }), right: obj({ label, items: arr(obj({ label, weight: opt(num(0, 10), 3) }, { ...LBL, weight: ['strength', 'value', 'w'] }), 1, 8) }, { label: ['name', 'title'], items: ['forces', 'points'] }), verdict: opt(short) },
    { subject: ['topic', 'decision', 'change', 'goal'], left: ['for', 'pros', 'driving'], right: ['against', 'cons', 'restraining'] }),
  sets: obj({ sets: arr(obj({ name: label, items: opt(arr(str(40), 0, 8)) }, { name: ['label', 'title'] }), 2, 3), overlaps: opt(arr(obj({ sets: arr(str(80), 2, 3), items: opt(arr(str(40), 0, 8)), label: opt(label) }, { sets: ['of', 'between'] }), 0, 4), []), nested: opt(bool) },
    { sets: ['circles', 'groups'], overlaps: ['intersections', 'shared'] }),
  table: obj({ columns: arr(str(40), 1, 8), rows: arr(obj({ label, cells: arr(str(80), 0, 8) }, { ...LBL, cells: ['values', 'data'] }), 1, 24), highlight: opt(str(40)), weights: opt(arr(num(), 1, 8)) },
    { columns: ['cols', 'headers', 'options'], rows: ['data', 'criteria', 'items'] }),
  contrast: obj({ left: obj({ label, points: arr(short, 1, 8) }, { label: ['name', 'title'], points: ['items', 'bullets'] }), right: obj({ label, points: arr(short, 1, 8) }, { label: ['name', 'title'], points: ['items', 'bullets'] }) },
    { left: ['before', 'pros', 'a', 'old'], right: ['after', 'cons', 'b', 'new'] }),
  mapping: obj({ left: label, right: label, pairs: arr(obj({ a: short, b: short, note: opt(short) }, { a: ['from', 'familiar', 'left'], b: ['to', 'new', 'right'] }), 2, 8) },
    { left: ['familiar', 'from', 'source'], right: ['new', 'to', 'target'], pairs: ['mappings', 'items'] }),
  quad: obj({ quads: arr(obj({ label, points: arr(short, 0, 6) }, { ...LBL, points: ['items', 'bullets'] }), 4, 4), x: opt(str(40)), y: opt(str(40)) },
    { quads: ['quadrants', 'boxes', 'cells'] }),
  io: obj({ inputs: arr(str(60), 1, 8), process: label, outputs: arr(str(60), 1, 8), detail: opt(short) },
    { inputs: ['in', 'input'], process: ['box', 'system', 'function', 'name'], outputs: ['out', 'output'] }),
  anatomy: obj({ subject: str(240), mono: opt(bool), parts: arr(obj({ match: str(80), label, note: opt(short) }, { match: ['text', 'token', 'part'], label: ['name', 'title'], note: ['detail', 'desc', 'explain'] }), 1, 8) },
    { subject: ['formula', 'expression', 'text', 'sentence', 'thing'], parts: ['callouts', 'annotations', 'labels'] }),
  code: obj({ code: str(3000), lang: opt(str(20)), parts: arr(obj({ lines: str(12), note: body, label: opt(label) }, { lines: ['line', 'range', 'at'], note: ['explain', 'detail', 'text'] }), 1, 12), bug: opt(num(1, 400)) },
    { code: ['source', 'snippet'], parts: ['annotations', 'notes', 'callouts'] }),
  events: obj({ events: arr(obj({ when: str(30), label, note: opt(short), end: opt(str(30)), lane: opt(str(30)) }, { when: ['date', 'start', 'at', 'year', 'time'], label: ['name', 'title', 'event', 'text'], end: ['until', 'to'], lane: ['track', 'group'] }), 2, 30) },
    { events: ['items', 'milestones', 'timeline', 'tasks'] }),
  steps: obj({ steps: arr(obj({ title: label, body: opt(body), code: opt(str(1200)) }, { title: ['label', 'name', 'step', 'heading'], body: ['text', 'detail', 'say', 'explain'] }), 2, 14) },
    { steps: ['items', 'stages', 'phases'] }),
  cards: obj({ cards: arr(obj({ front: str(200), back: str(400) }, { front: ['q', 'question', 'term', 'prompt'], back: ['a', 'answer', 'definition'] }), 2, 30) },
    { cards: ['items', 'flashcards'] }),
  quiz: obj({ questions: arr(obj({ q: str(240), choices: arr(str(120), 2, 6), answer: mk((v, p, c) => (typeof v === 'string' && !/^\d+$/.test(v) ? v : num(0, 9)(v, p, c)), 'index|string'), why: opt(body) }, { q: ['question', 'prompt'], choices: ['options', 'answers'], answer: ['correct', 'solution'], why: ['explanation', 'because'] }), 1, 12) },
    { questions: ['items', 'quiz'] }),
  sandbox: obj({ formula: str(200), result: obj({ label, unit, digits: opt(num(0, 6), 2) }, LBL), vars: arr(obj({ name: str(20), label: opt(label), min: num(), max: num(), step: opt(num()), value: num(), unit }, { name: ['id', 'var', 'symbol'], value: ['default', 'initial', 'start'] }), 1, 6), plot: opt(str(20)) },
    { formula: ['expr', 'expression', 'equation'], result: ['output'], vars: ['variables', 'params', 'inputs', 'sliders'], plot: ['sweep', 'xVar'] }),
  sections: obj({ sections: arr(obj({ title: label, body: str(1200) }, { title: ['label', 'heading', 'q'], body: ['text', 'content', 'a'] }), 2, 12) },
    { sections: ['items', 'panels'] }),
  cloze: obj({ text: str(1200) }, { text: ['passage', 'sentence', 'content'] }),
  order: obj({ prompt: opt(short), items: arr(str(100), 3, 10) }, { items: ['steps', 'sequence', 'order'], prompt: ['question', 'task'] }),
  myths: obj({ items: arr(obj({ myth: short, truth: short, why: opt(body) }, { myth: ['misconception', 'wrong', 'claim'], truth: ['reality', 'right', 'fact'], why: ['because', 'explain'] }), 1, 8) },
    { items: ['pairs', 'myths', 'misconceptions'] }),
  stats: obj({ items: arr(obj({ value: str(20), label, context: opt(short) }, { ...LBL, value: ['number', 'figure', 'stat'], context: ['note', 'delta', 'detail'] }), 1, 6) },
    { items: ['stats', 'figures', 'numbers'] }),
  text: obj({ text: str(800), term: opt(label), cite: opt(label), example: opt(short) }, { text: ['body', 'definition', 'quote', 'content'], term: ['word', 'name'], cite: ['source', 'by', 'author'] }),
  arrays: obj({ frames: arr(obj({ cells: arr(str(12), 1, 24), pointers: opt(mk((v, p, c) => {
    if (!isObj(v)) return err(c, p, 'expected { name: index }');
    const o: Record<string, number> = {};
    for (const [k, x] of Object.entries(v)) { const n = parseNum(x); if (n !== undefined) o[k.slice(0, 8)] = Math.round(n); }
    return o;
  }, '{ name: index }'), {}), mark: opt(arr(num(0, 23), 0, 24), []), note: opt(short) }, { cells: ['array', 'values', 'state'], pointers: ['ptrs', 'indices', 'vars'], mark: ['highlight', 'done'], note: ['say', 'text'] }), 1, 30) },
    { frames: ['states', 'steps', 'trace'] }),
} as const;

export type ShapeId = keyof typeof SHAPES;

/** Validate data against a shape. Issues are appended to `c`. */
export function validateShape(shape: string, data: unknown, c: Ctx, path = 'data') {
  const v = (SHAPES as Record<string, V<unknown>>)[shape];
  if (!v) return err(c, path, `unknown shape "${shape}"`);
  return v(data, path, c);
}

/** One-line description of a shape's data (for the skill catalog and error hints). */
export const describeShape = (shape: string) => (SHAPES as Record<string, V<unknown>>)[shape]?.describe ?? '?';

// Shape data types used by primitives.
export type SeriesData = { x: string[]; series: { name: string; values: number[] }[]; unit?: string; focus?: string };
export type ValuesData = { items: { label: string; value: number; group?: string; note?: string }[]; unit?: string; focus?: string };
export type PairsData = { a: string; b: string; items: { label: string; a: number; b: number }[]; unit?: string; focus?: string };
export type RangesData = { items: { label: string; low: number; high: number; mid?: number }[]; unit?: string };
export type OhlcData = { items: { label: string; open: number; high: number; low: number; close: number }[]; unit?: string };
export type DistData = { groups: { name: string; values: number[] }[]; unit?: string };
export type PointsData = { x: string; y: string; points: { x: number; y: number; label?: string; size?: number; group?: string }[]; unit?: string };
export type BulletsData = { items: { label: string; value: number; target: number; bands?: number[] }[]; unit?: string };
export type TreeData = { root: TreeNode; unit?: string };
export type MatrixData = { rows: string[]; cols: string[]; values: number[][]; unit?: string };
export type CalendarData = { start: string; values: number[]; unit?: string };
export type FlowsData = { links: { from: string; to: string; value?: number; label?: string }[]; unit?: string };
export type GraphNode = { id: string; label?: string; kind?: string; note?: string; group?: string };
export type GraphEdge = { from: string; to: string; label?: string; sign?: '+' | '-'; dashed?: boolean; value?: number };
export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[]; loops: { type: 'R' | 'B'; label: string }[]; start?: string };
export type SequenceData = { actors: string[]; messages: { from: string; to: string; label: string; reply?: boolean; note?: string }[] };
export type LanesData = { lanes: string[]; steps: { lane: string; label: string }[] };
export type LayersData = { layers: { label: string; detail?: string; value?: number }[]; split?: number };
export type PlaneData = { x: { low: string; high: string }; y: { low: string; high: string }; items: { label: string; x: number; y: number; note?: string }[]; quadrants?: string[] };
export type SpectrumData = { low: string; high: string; items: { label: string; at: number; note?: string }[]; min?: number; max?: number; unit?: string };
export type ForceSide = { label: string; items: { label: string; weight: number }[] };
export type ForcesData = { subject: string; left: ForceSide; right: ForceSide; verdict?: string };
export type SetsData = { sets: { name: string; items?: string[] }[]; overlaps: { sets: string[]; items?: string[]; label?: string }[]; nested?: boolean };
export type TableData = { columns: string[]; rows: { label: string; cells: string[] }[]; highlight?: string; weights?: number[] };
export type ContrastData = { left: { label: string; points: string[] }; right: { label: string; points: string[] } };
export type MappingData = { left: string; right: string; pairs: { a: string; b: string; note?: string }[] };
export type QuadData = { quads: { label: string; points: string[] }[]; x?: string; y?: string };
export type IoData = { inputs: string[]; process: string; outputs: string[]; detail?: string };
export type AnatomyData = { subject: string; mono?: boolean; parts: { match: string; label: string; note?: string }[] };
export type CodeData = { code: string; lang?: string; parts: { lines: string; note: string; label?: string }[]; bug?: number };
export type EventsData = { events: { when: string; label: string; note?: string; end?: string; lane?: string }[] };
export type StepsData = { steps: { title: string; body?: string; code?: string }[] };
export type CardsData = { cards: { front: string; back: string }[] };
export type QuizData = { questions: { q: string; choices: string[]; answer: number | string; why?: string }[] };
export type SandboxData = { formula: string; result: { label: string; unit?: string; digits?: number }; vars: { name: string; label?: string; min: number; max: number; step?: number; value: number; unit?: string }[]; plot?: string };
export type SectionsData = { sections: { title: string; body: string }[] };
export type ClozeData = { text: string };
export type OrderData = { prompt?: string; items: string[] };
export type MythsData = { items: { myth: string; truth: string; why?: string }[] };
export type StatsData = { items: { value: string; label: string; context?: string }[] };
export type TextData = { text: string; term?: string; cite?: string; example?: string };
export type ArraysData = { frames: { cells: string[]; pointers: Record<string, number>; mark: number[]; note?: string }[] };
