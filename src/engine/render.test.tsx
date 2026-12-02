// Every flavor renders from its example: light, dark, static (export/print) and narrow (phone width).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { FLAVORS } from './flavors';
import { PRIMS } from './prims';
import { validateShape } from './shapes';
import { DARK, LIGHT } from './theme';

describe.each(FLAVORS.map((f) => [f.id, f] as const))('%s', (_id, f) => {
  const data = validateShape(f.shape, f.example, { issues: [] });
  const P = PRIMS[f.prim];
  test('has a primitive', () => expect(P, f.prim).toBeTypeOf('function'));
  test.each([
    ['light', LIGHT, 680, false],
    ['dark', DARK, 680, false],
    ['still', LIGHT, 680, true],
    ['narrow', LIGHT, 300, false],
  ] as const)('renders %s', (_n, pal, width, still) => {
    const html = renderToStaticMarkup(<P data={data} params={f.params ?? {}} pal={pal} width={width} still={still} />);
    expect(html.length).toBeGreaterThan(40);
    expect(html).not.toMatch(/NaN|undefined|\[object Object\]/);
  });
  if (!f.html) {
    test('static render is an SVG', () => {
      const html = renderToStaticMarkup(<P data={data} params={f.params ?? {}} pal={LIGHT} width={680} still />);
      expect(html.startsWith('<svg')).toBe(true);
    });
  }
});

describe('send to canvas', () => {
  test.each(FLAVORS.filter((f) => !f.html).map((f) => [f.id, f] as const))('%s exports as an SVG image that fits', async (_id, f) => {
    const { blockToImage } = await import('./view/exportSvg');
    const data = validateShape(f.shape, f.example, { issues: [] });
    const img = await blockToImage({ id: 'x', flavor: f.id, title: f.name, takeaway: f.use, data });
    expect(img?.dataURL.startsWith('data:image/svg+xml;base64,')).toBe(true);
    const svg = Buffer.from(img!.dataURL.split(',')[1], 'base64').toString('utf8');
    const inner = /<svg x="([\d.]+)" y="[\d.]+"[^>]*?width="([\d.]+)"/.exec(svg);
    expect(inner, 'inner svg placed').not.toBeNull();
    expect(Number(inner![1]) + Number(inner![2])).toBeLessThanOrEqual(img!.width - 23);
  });
});
