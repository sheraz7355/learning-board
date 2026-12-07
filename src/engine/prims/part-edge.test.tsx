// Edge cases for the part-* primitives: they must render (never throw) on degenerate data.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { DARK, LIGHT } from '../theme';
import { PART_PRIMS } from './part';

const long = 'An extremely long category label that will never fit anywhere sensible';
const many = Array.from({ length: 40 }, (_, i) => ({ label: `Item ${i + 1}`, value: (i * 7) % 13 }));
const values = {
  one: { items: [{ label: 'Only', value: 5 }] },
  zeros: { items: [{ label: 'A', value: 0 }, { label: 'B', value: 0 }] },
  many: { items: many },
  long: { items: [{ label: long, value: 3 }, { label: 'Short', value: 1e9 }, { label: 'neg', value: -4 }] },
};
const trees = {
  leaf: { root: { name: 'Root alone' } },
  zero: { root: { name: 'R', children: [{ name: 'a', value: 0 }, { name: 'b', value: 0 }] } },
  deep: { root: { name: 'R', children: [{ name: long, children: [{ name: 'x', children: [{ name: 'y', value: 1 }, { name: 'z', value: 2 }] }] }, ...many.slice(0, 12).map((m) => ({ name: m.label, value: m.value }))] } },
};
const flows = {
  cycle: { links: [{ from: 'A', to: 'B', value: 3 }, { from: 'B', to: 'C', value: 2 }, { from: 'C', to: 'A', value: 1 }, { from: 'A', to: 'A', value: 4 }] },
  zero: { links: [{ from: 'A', to: 'B', value: 0 }] },
  one: { links: [{ from: 'A', to: 'B' }] },
  stages: { links: [{ from: 'S1: a', to: 'S2: b', value: 2 }, { from: 'S1: c', to: 'S3: d', value: 1 }] },
};
const matrices = {
  ragged: { rows: ['r1', 'r2'], cols: ['c1', 'c2', 'c3'], values: [[1], [2, 3, 4, 5]] },
  neg: { rows: ['a', 'b'], cols: ['x', 'y'], values: [[-5, 0], [3, 12]] },
  zeros: { rows: ['a'], cols: ['x'], values: [[0]] },
  big: { rows: many.slice(0, 30).map((m) => m.label), cols: many.slice(0, 30).map((m) => m.label), values: many.slice(0, 30).map((_, i) => many.slice(0, 30).map((__, j) => (i * j) % 5)) },
};
const series = {
  two: { x: ['a', 'b'], series: [{ name: 's', values: [1, 2] }] },
  ok: { x: ['a', 'b', 'c', 'd'], series: [1, 2, 3, 4, 5].map((k) => ({ name: `s${k}`, values: [k, 2, 0, -1] })) },
};

const cases: [string, Record<string, unknown>, Record<string, unknown>][] = [
  ...['treemap', 'icicle', 'sunburst', 'pack'].map((layout) => ['part-hier', { layout }, trees] as [string, Record<string, unknown>, Record<string, unknown>]),
  ...['waffle', 'pictogram', 'parliament'].map((mode) => ['part-units', { mode }, values] as [string, Record<string, unknown>, Record<string, unknown>]),
  ['part-radial', { mode: 'donut' }, values], ['part-radial', { mode: 'radial-bar' }, values], ['part-radial', { mode: 'radar' }, series],
  ...['sankey', 'alluvial', 'chord'].map((mode) => ['part-flow', { mode }, flows] as [string, Record<string, unknown>, Record<string, unknown>]),
  ...['heatmap', 'dsm', 'marimekko'].map((mode) => ['part-grid', { mode }, matrices] as [string, Record<string, unknown>, Record<string, unknown>]),
  ['part-grid', { mode: 'calendar' }, { bad: { start: 'not a date', values: [1, 2, 3, 4, 5, 6, 7] }, year: { start: '2026-01-01', values: Array.from({ length: 371 }, (_, i) => i % 9) } }],
  ['part-scale', { mode: 'sizes' }, values], ['part-scale', { mode: 'funnel' }, values],
];

describe('part prims survive degenerate data', () => {
  for (const [prim, params, datasets] of cases) {
    for (const [name, data] of Object.entries(datasets)) {
      test(`${prim} ${JSON.stringify(params)} ${name}`, () => {
        const P = PART_PRIMS[prim];
        for (const pal of [LIGHT, DARK]) for (const width of [320, 680]) {
          const html = renderToStaticMarkup(<P data={data} params={params} pal={pal} width={width} />);
          expect(html).toContain('<svg');
          expect(html).not.toMatch(/NaN|Infinity/);
        }
      });
    }
  }
});
