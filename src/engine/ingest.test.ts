import { describe, expect, test } from 'vitest';
import { extract, ingest, lint, toPayload } from './ingest';
import { parseNum } from './shapes';
import { fmt } from './theme';
import { FLAVORS } from './flavors';
import { validateShape } from './shapes';
import type { Issue } from './types';

const line = { intent: 'change-over-time', flavor: 'line-chart', title: 'Latency climbs after the deploy', takeaway: 'p95 doubled at 14:00.', data: { x: ['13:00', '14:00', '15:00'], series: [{ name: 'p95', values: [120, 250, 240] }], unit: 'ms' } };
const sankey = { intent: 'flow', flavor: 'sankey', title: 'Where requests go', takeaway: 'Most traffic is served from cache.', data: { links: [{ from: 'Requests', to: 'Cache', value: 80 }, { from: 'Requests', to: 'Origin', value: 20 }] } };
const quiz = { intent: 'recall', flavor: 'recall-quiz', title: 'Check yourself', takeaway: 'Cache hits avoid the origin.', data: { questions: [{ q: 'What serves most requests?', choices: ['Cache', 'Origin'], answer: 0 }] } };
const payload = { lb: 1, title: 'Caching', thesis: 'A cache answers most requests.', blocks: [line, sankey, quiz] };

const errors = (i: Issue[]) => i.filter((x) => x.level === 'error');

describe('extract', () => {
  test('takes the learning-board fence out of a chatty answer', () => {
    const raw = `Sure! Here it is:\n\n\`\`\`learning-board\n${JSON.stringify(payload)}\n\`\`\`\nHope this helps.`;
    expect(JSON.parse(extract(raw)).title).toBe('Caching');
  });
  test('takes a json fence that has blocks', () => {
    expect(JSON.parse(extract(`text\n\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``)).blocks).toHaveLength(3);
  });
  test('falls back to the outermost braces', () => {
    expect(JSON.parse(extract(`blah ${JSON.stringify(payload)} blah`)).lb).toBe(1);
  });
});

describe('repair', () => {
  test('clean payload: no errors, no repair', () => {
    const r = ingest(JSON.stringify(payload));
    expect(errors(r.issues)).toEqual([]);
    expect(r.repaired).toBe(false);
    expect(r.doc?.blocks.map((b) => b.flavor)).toEqual(['line-chart', 'sankey', 'recall-quiz']);
  });
  test('trailing commas, comments, single quotes and smart quotes are repaired', () => {
    const messy = `{ 'lb': 1, // version
      "title": “Caching”,
      "blocks": [ ${JSON.stringify(line)}, ${JSON.stringify(sankey)}, ], }`;
    const r = ingest(messy);
    expect(r.repaired).toBe(true);
    expect(errors(r.issues)).toEqual([]);
    expect(r.doc?.title).toBe('Caching');
    expect(r.doc?.blocks).toHaveLength(2);
  });
  test('a payload cut off mid-way still yields the complete blocks', () => {
    const full = JSON.stringify(payload, null, 2);
    const cut = full.slice(0, full.indexOf('"recall-quiz"') + 5);
    const r = ingest('```learning-board\n' + cut);
    expect(r.doc).not.toBeNull();
    expect(r.doc!.blocks.filter((b) => !b.broken).map((b) => b.flavor)).toEqual(['line-chart', 'sankey']);
  });
  test('hopeless text gives a readable error, not a throw', () => {
    const r = ingest('this is not json at all');
    expect(r.doc).toBeNull();
    expect(errors(r.issues).length).toBeGreaterThan(0);
  });
});

describe('coercion', () => {
  test('numbers with units, aliases and a misspelled flavor', () => {
    const r = ingest(JSON.stringify({
      title: 'x',
      blocks: [{ type: 'barchart', intent: 'magnitude', title: 'Sizes', takeaway: 'B is biggest.', data: { data: [{ name: 'A', value: '1,200' }, { name: 'B', value: '3.4k' }, { name: 'C', value: '12%' }] } }],
    }));
    expect(errors(r.issues)).toEqual([]);
    const b = r.doc!.blocks[0];
    expect(b.flavor).toBe('bar-chart');
    expect((b.data as { items: { value: number }[] }).items.map((i) => i.value)).toEqual([1200, 3400, 12]);
  });
  test('data flattened onto the block is read as data', () => {
    const { data, ...rest } = line;
    const r = ingest(JSON.stringify({ title: 't', blocks: [{ ...rest, ...data }] }));
    expect(errors(r.issues)).toEqual([]);
    expect(r.doc!.blocks[0].broken).toBeUndefined();
  });
  test('a bad block becomes a broken card; the others still render', () => {
    const r = ingest(JSON.stringify({ title: 't', blocks: [line, { flavor: 'sankey', data: { nope: 1 } }, { flavor: 'zzzz-nothing', data: {} }, quiz] }));
    const b = r.doc!.blocks;
    expect(b.map((x) => !!x.broken)).toEqual([false, true, true, false]);
    expect(errors(r.issues).some((e) => e.block === 1 && e.hint)).toBe(true);
  });
  test("fmt units", () => { expect(fmt(30, "°")).toBe("30°"); expect(fmt(12, "%")).toBe("12%"); expect(fmt(5, "ms")).toBe("5 ms"); expect(fmt(3400, "$")).toBe("$3,400"); });
  test("parseNum", () => {
    expect(parseNum('$3.4k')).toBe(3400);
    expect(parseNum('-12%')).toBe(-12);
    expect(parseNum('2.1M')).toBe(2100000);
    expect(parseNum('abc')).toBeUndefined();
  });
});

describe('lint', () => {
  test('no-repeat: consecutive blocks in one family are flagged with swaps', () => {
    const bar = { ...line, flavor: 'area-chart' };
    const r = ingest(JSON.stringify({ title: 't', blocks: [line, { ...line, flavor: 'line-chart' }, bar] }));
    const w = r.issues.filter((i) => i.level === 'warn' && /both/.test(i.msg));
    expect(w.length).toBeGreaterThan(0);
    expect(w[0].suggest?.length).toBeGreaterThan(0);
  });
  test('missing takeaway is flagged', () => {
    const r = ingest(JSON.stringify({ title: 't', blocks: [{ ...line, takeaway: undefined }] }));
    expect(r.issues.some((i) => /no takeaway/.test(i.msg))).toBe(true);
  });
  test('toPayload round-trips', () => {
    const r = ingest(JSON.stringify(payload));
    const again = ingest(toPayload(r.doc!));
    expect(again.doc!.blocks.map((b) => b.data)).toEqual(r.doc!.blocks.map((b) => b.data));
    expect(lint(again.doc!)).toEqual(lint(r.doc!));
  });
});

describe('registry', () => {
  test('has 100+ flavors with unique ids, valid examples and a use line', () => {
    expect(FLAVORS.length).toBeGreaterThanOrEqual(100);
    for (const f of FLAVORS) {
      const issues: Issue[] = [];
      const d = validateShape(f.shape, f.example, { issues });
      expect(d, `${f.id} example`).toBeDefined();
      expect(errors(issues), `${f.id} example errors`).toEqual([]);
      expect(f.use.length, `${f.id} use`).toBeGreaterThan(10);
      expect(f.intents.length, `${f.id} intents`).toBeGreaterThan(0);
    }
  });
  test('every family with siblings has an alternative for its shape', () => {
    const byShape = new Map<string, Set<string>>();
    for (const f of FLAVORS) byShape.set(f.shape, (byShape.get(f.shape) ?? new Set()).add(f.family));
    // Shapes used by several flavors should offer at least two families, so no-repeat always has a way out.
    // spectrum: a position on one axis has one honest look (spectrum, slider, number line); reorder instead.
    for (const [shape, fams] of byShape) if (shape !== 'spectrum' && FLAVORS.filter((f) => f.shape === shape).length >= 3) expect(fams.size, shape).toBeGreaterThan(1);
  });
});

describe('glossary', () => {
  test('block and root glossaries are read, with aliases and shorthand', () => {
    const r = ingest(JSON.stringify({
      title: 't', glossary: { 'O(n)': 'grows with input' },
      blocks: [{ ...line, deepDive: 'More detail.', glossary: [{ word: 'p95', definition: '95% of requests are faster than this.', analogy: 'the slowest of the fast' }, { term: 'p95', meaning: 'dup' }] }],
    }));
    expect(errors(r.issues)).toEqual([]);
    const b = r.doc!.blocks[0];
    expect(b.glossary).toEqual([{ term: 'p95', meaning: '95% of requests are faster than this.', intuition: 'the slowest of the fast' }]);
    expect(b.deepDive).toBe('More detail.');
    expect(r.doc!.glossary?.[0].term).toBe('O(n)');
  });
  test('a bad glossary entry is skipped with a warning, the block still renders', () => {
    const r = ingest(JSON.stringify({ title: 't', blocks: [{ ...line, glossary: [{ term: 'x' }, { term: 'ok', meaning: 'fine' }] }] }));
    expect(r.doc!.blocks[0].broken).toBeUndefined();
    expect(r.doc!.blocks[0].glossary).toEqual([{ term: 'ok', meaning: 'fine', intuition: undefined }]);
    expect(r.issues.some((i) => i.level === 'warn' && /Glossary entry skipped/.test(i.msg))).toBe(true);
  });
});
