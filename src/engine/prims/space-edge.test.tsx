// Space primitives must never throw on awkward but valid data.

import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DARK, LIGHT } from '../theme';
import { SPACE_PRIMS } from './space';
import { timeScale } from './space-time';

const render = (prim: string, data: unknown, params: Record<string, unknown> = {}, width = 680) => {
  const P = SPACE_PRIMS[prim];
  for (const pal of [LIGHT, DARK]) for (const w of [width, 360]) expect(renderToStaticMarkup(<P data={data} params={params} pal={pal} width={w} />)).toContain('<svg');
};

test('layers: every variant with long text, split beyond range, two layers', () => {
  const long = { layers: [{ label: 'A very long layer name that keeps going and going', detail: 'x '.repeat(200) }, { label: 'B' }], split: 9 };
  for (const variant of ['stack', 'callstack', 'iceberg', 'rings', 'pyramid', 'ladder', 'nested']) render('space-layers', long, { variant });
  const ten = { layers: Array.from({ length: 10 }, (_, i) => ({ label: `Layer ${i}`, detail: i % 2 ? 'detail' : undefined })), split: 0 };
  for (const variant of ['iceberg', 'rings', 'pyramid', 'nested']) render('space-layers', ten, { variant });
});

test('plane rescales 0..10, 0..100 and -1..1 coordinates', () => {
  const base = { x: { low: 'a', high: 'b' }, y: { low: 'c', high: 'd' } };
  render('space-plane', { ...base, items: [{ label: 'p', x: 7, y: 3 }, { label: 'q', x: 7, y: 3 }] }, { quadrants: true });
  render('space-plane', { ...base, items: [{ label: 'p', x: 70, y: 30 }], quadrants: ['1', '2', '3', '4'] }, { quadrants: true, goal: 'tr' });
  render('space-plane', { ...base, items: [{ label: 'p', x: -0.5, y: 0.9 }] });
});

test('scale: one item, many crowded items, numberline with equal values', () => {
  render('space-scale', { low: 'l', high: 'h', items: [{ label: 'only', at: 0.5 }] });
  render('space-scale', { low: 'l', high: 'h', items: Array.from({ length: 12 }, (_, i) => ({ label: `item ${i}`, at: 0.5 + i * 0.001, note: 'n' })) }, { variant: 'tradeoff' });
  render('space-scale', { low: 'l', high: 'h', items: [{ label: 'a', at: 5 }, { label: 'b', at: 5 }] }, { variant: 'numberline' });
});

test('forces: all variants, zero weights, many items', () => {
  const side = (n: number, w: number) => ({ label: 'S', items: Array.from({ length: n }, (_, i) => ({ label: `force number ${i}`, weight: w })) });
  for (const variant of ['balance', 'field', 'tug']) {
    render('space-forces', { subject: 'X', left: side(1, 0), right: side(8, 10), verdict: 'v' }, { variant });
    render('space-forces', { subject: 'X', left: side(8, 3), right: side(1, 0) }, { variant });
  }
});

test('sets: three with all overlaps, unknown overlap names, nested', () => {
  render('space-sets', {
    sets: [{ name: 'A', items: ['1', '2', '3', '4', '5', '6', '7'] }, { name: 'B' }, { name: 'C' }],
    overlaps: [{ sets: ['A', 'B'], label: 'ab' }, { sets: ['A', 'C'], label: 'ac' }, { sets: ['B', 'C'], label: 'bc' }, { sets: ['A', 'B', 'C'], label: 'all' }, { sets: ['A', 'Z'] }],
  });
  render('space-sets', { sets: [{ name: 'Outer' }, { name: 'Inner', items: ['x'] }], overlaps: [], nested: true });
});

test('time: years, BC, ISO dates, ordinal and mixed', () => {
  expect(timeScale([{ when: '300 BC', label: 'a' }, { when: '1990s', label: 'b' }]).kind).toBe('number');
  expect(timeScale([{ when: '2024-01', label: 'a' }, { when: '2024-03-15', label: 'b' }]).kind).toBe('date');
  const ord = timeScale([{ when: 'W10', label: 'a' }, { when: 'W2', label: 'b' }]);
  expect(ord.kind).toBe('ordinal');
  expect(ord.at('W2')).toBeLessThan(ord.at('W10'));
  const mixed = { events: [{ when: '2020', label: 'a', end: 'Boot' }, { when: 'Boot', label: 'b' }, { when: '2020', label: 'c' }] };
  for (const variant of ['points', 'bands', 'gantt']) render('space-time', mixed, { variant });
  render('space-time', { events: [{ when: '2024-01-01', end: '2024-01-03', label: 'x', lane: 'L' }, { when: '2024-01-02', label: 'y', lane: 'L' }] }, { variant: 'gantt' });
  render('space-time', { events: [{ when: '1', label: 'same' }, { when: '1', label: 'same' }] }, { variant: 'points' });
});
