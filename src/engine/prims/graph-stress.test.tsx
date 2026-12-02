import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { GRAPH_FLAVORS } from '../flavors/graph';
import { LIGHT } from '../theme';
import { GRAPH_PRIMS } from './graph';

const N = 40;
const big = {
  nodes: Array.from({ length: N }, (_, i) => ({ id: `n${i}`, label: i % 5 ? `Service number ${i}` : `A really long node label that will not fit ${i}`, kind: ['producer', 'consumer', 'store', 'stock', 'aux'][i % 5] })),
  edges: Array.from({ length: 70 }, (_, i) => ({ from: `n${(i * 7) % N}`, to: `n${(i * 13 + 1) % N}`, label: i % 3 ? `edge ${i}` : undefined, sign: i % 2 ? '+' : '-' })).concat([{ from: 'ghost', to: 'n1', label: 'auto-created' } as never]),
  loops: [{ type: 'R', label: 'loop' }, { type: 'B', label: 'other' }],
  start: 'n0',
};
const tree = (d: number): unknown => ({ name: `node at depth ${d} with a longish name`, edge: '0.5', children: d < 4 ? [tree(d + 1), tree(d + 1)] : undefined });
const inputs: Record<string, unknown[]> = {
  graph: [undefined, { nodes: [], edges: [] }, big, { edges: [{ from: 'a', to: 'a' }] }, { edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }] }],
  tree: [undefined, { root: { name: 'solo' } }, { root: tree(0) }, { root: { name: 'effect', children: [{ name: 'only one' }] } }],
  sequence: [undefined, { actors: ['A'], messages: [{ from: 'A', to: 'A', label: 'self' }, { from: 'A', to: 'Z', label: 'unknown actor' }] }],
  lanes: [undefined, { lanes: ['a', 'b'], steps: Array.from({ length: 24 }, (_, i) => ({ lane: i % 3 ? 'a' : 'b', label: `step ${i} does a thing` })) }],
  io: [undefined, { inputs: Array.from({ length: 8 }, (_, i) => `input ${i} with words`), process: 'P', outputs: ['o'] }],
  steps: [undefined, { steps: Array.from({ length: 14 }, (_, i) => ({ title: `Step ${i} has a long title that wraps`, body: 'Body text '.repeat(12) })) }],
};

test('graph prims never throw and never emit NaN', () => {
  for (const f of GRAPH_FLAVORS) {
    const P = GRAPH_PRIMS[f.prim];
    for (const data of inputs[f.shape] ?? []) {
      for (const width of [320, 680]) {
        let html = '';
        expect(() => { html = renderToStaticMarkup(<P data={data} params={f.params ?? {}} pal={LIGHT} width={width} />); }, `${f.id} @${width}`).not.toThrow();
        expect(html.includes('NaN'), `${f.id} @${width} NaN`).toBe(false);
        expect(html.includes('Infinity'), `${f.id} @${width} Infinity`).toBe(false);
      }
    }
  }
});

test.skipIf(!process.env.LBX_BIG)('big gallery', async () => {
  const { writeFileSync } = await import('node:fs');
  const pick = ['dependency-dag', 'causal-loop', 'network-topology', 'event-bus', 'org-chart', 'swimlane'];
  const cards = pick.map((id) => {
    const f = GRAPH_FLAVORS.find((x) => x.id === id)!;
    const data = (inputs[f.shape] ?? [])[f.shape === 'graph' ? 2 : f.shape === 'tree' ? 2 : 1];
    const P = GRAPH_PRIMS[f.prim];
    return `<section class="card" id="${id}-big" style="background:#fff"><h3>${id}</h3>${renderToStaticMarkup(<P data={data} params={f.params ?? {}} pal={LIGHT} width={680} />)}</section>`;
  });
  writeFileSync(process.env.LBX_BIG!, `<!doctype html><style>body{background:#ddd}.card{width:680px;padding:16px;margin:12px}</style>${cards.join('')}`);
});
