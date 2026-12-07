// "Send to canvas": a block's static render (light palette) as a self-contained SVG image with its title and
// takeaway, ready to drop onto a drawing board as an Excalidraw image element. Interactive HTML blocks are not
// exported (they stay in the lesson view).

import { FLAVOR_BY_ID } from '../flavors';
import { LIGHT, wrap } from '../theme';
import type { Block } from '../types';
import { BlockVisual } from './render';

const W = 680, PADX = 24;

export const canExport = (b: Block) => !b.broken && !!FLAVOR_BY_ID.get(b.flavor) && !FLAVOR_BY_ID.get(b.flavor)!.html;

export async function blockToImage(block: Block): Promise<{ dataURL: string; width: number; height: number } | null> {
  if (!canExport(block)) return null;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const inner = renderToStaticMarkup(<BlockVisual block={block} pal={LIGHT} width={W - PADX * 2} still />);
  const m = /^<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"[^>]*\bheight="(\d+(?:\.\d+)?)"/.exec(inner);
  if (!m) return null;
  // Some diagrams draw wider than asked (their viewBox scales down): fit them into the image.
  const k = Math.min(1, (W - PADX * 2) / Number(m[1]));
  const iw = Number(m[1]) * k, ih = Number(m[2]) * k;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const titleLines = block.title ? wrap(block.title, W - PADX * 2, 19, 2) : [];
  const takeLines = block.takeaway ? wrap(block.takeaway, W - PADX * 2 - 14, 14, 3) : [];
  let y = 22;
  const parts: string[] = [];
  for (const l of titleLines) { y += 22; parts.push(`<text x="${PADX}" y="${y}" font-size="19" font-weight="600" fill="${LIGHT.ink}">${esc(l)}</text>`); }
  y += titleLines.length ? 16 : 0;
  const top = y;
  const ox = PADX + Math.max(0, (W - PADX * 2 - iw) / 2);
  const sized = inner.replace(/^(<svg[^>]*?)\bwidth="[^"]*"/, `$1width="${iw}"`).replace(/^(<svg[^>]*?)\bheight="[^"]*"/, `$1height="${ih}"`);
  parts.push(sized.replace(/^<svg/, `<svg x="${ox}" y="${top}"`).replace(/\sstyle="[^"]*"/, ''));
  y = top + ih + 18;
  if (takeLines.length) {
    parts.push(`<rect x="${PADX}" y="${y - 2}" width="2" height="${takeLines.length * 20 + 2}" fill="${LIGHT.accent}"/>`);
    takeLines.forEach((l, i) => parts.push(`<text x="${PADX + 14}" y="${y + 14 + i * 20}" font-size="14" fill="${LIGHT.ink}">${esc(l)}</text>`));
    y += takeLines.length * 20 + 14;
  }
  const width = W + 0, height = Math.ceil(y + 10);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${LIGHT.font.replace(/"/g, "'")}">`
    + `<rect width="100%" height="100%" rx="12" fill="${LIGHT.surface}" stroke="${LIGHT.grid}"/>${parts.join('')}</svg>`;
  return { dataURL: `data:image/svg+xml;base64,${toBase64(svg)}`, width, height };
}

function toBase64(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
