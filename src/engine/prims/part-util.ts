// Local helpers for the part-to-whole / flow / radial / grid primitives.

import type { Palette } from '../types';
import { catColor, textWidth } from '../theme';

/** Text width with bold text measured ~9% wider. */
export const tw = (text: string, size: number, bold = false) => textWidth(text, size) * (bold ? 1.09 : 1);

/** White or near-black text on a fill, by the fill's luminance (works for tints too). */
export function inkOn(fill: string): string {
  const s = fill.replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast vs white = 1.05/(L+.05); vs near-black ≈ (L+.05)/.054. Pick the higher.
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.054 ? '#ffffff' : '#0b0b0b';
}

/** Colour for the i-th category; slot 8+ folds into the muted "Other" grey. */
export const cat = (pal: Palette, i: number) => catColor(pal, i);

/** Largest-remainder split of `total` units across `values` (sum of result === total when any value > 0). */
export function apportion(values: number[], total: number): number[] {
  const pos = values.map((v) => Math.max(0, v));
  const sum = pos.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const raw = pos.map((v) => (v / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && k < order.length; k++, left--) out[order[k][1]]++;
  return out;
}

/** "12%" style share. */
export const pct = (v: number, total: number) => (total > 0 ? `${Math.round((v / total) * 100)}%` : '0%');

/** Positive finite number or 0. */
export const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** "stage: name" → { stage, name } (stage undefined when no prefix). */
export function splitStage(raw: string): { stage?: string; name: string } {
  const m = /^\s*([^:]{1,30}):\s*(.+)$/.exec(raw);
  return m ? { stage: m[1].trim(), name: m[2].trim() } : { name: raw };
}
