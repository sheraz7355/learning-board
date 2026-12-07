// Shared helpers for the xy primitives (cartesian + distribution charts).

import type { Palette } from '../types';
import { catColor, fmt, textWidth, ticks } from '../theme';

export type Scale = (v: number) => number;

/** Linear scale from domain d to range r (degenerate domains map to the range's middle). */
export function lin(d: [number, number], r: [number, number]): Scale {
  const span = d[1] - d[0];
  if (!span) return () => (r[0] + r[1]) / 2;
  const k = (r[1] - r[0]) / span;
  return (v: number) => r[0] + (v - d[0]) * k;
}

/** Colour per series: with a focus, the focused one takes the accent and the rest recede; else fixed cat order. */
export function seriesColors(pal: Palette, names: string[], focus?: string): string[] {
  const f = focus?.trim().toLowerCase();
  const hit = f ? names.findIndex((n) => n.toLowerCase() === f) : -1;
  if (hit >= 0) return names.map((_, i) => (i === hit ? pal.accent : pal.muted));
  return names.map((_, i) => catColor(pal, i));
}

/** Width needed for y tick labels over a domain. */
export function tickLabelWidth(domain: [number, number], unit?: string, n = 5) {
  return Math.max(16, ...ticks(domain[0], domain[1], n).map((t) => textWidth(fmt(t, unit), 11)));
}

/** Push sorted label positions apart so they are at least `gap` apart, keeping within [lo, hi]. */
export function spread(ys: number[], gap: number, lo: number, hi: number): number[] {
  const idx = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const out = idx.map((p) => p.y);
  for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k], out[k - 1] + gap);
  const over = out.length ? out[out.length - 1] - hi : 0;
  if (over > 0) {
    out[out.length - 1] -= over;
    for (let k = out.length - 2; k >= 0; k--) out[k] = Math.min(out[k], out[k + 1] - gap);
  }
  for (let k = 0; k < out.length; k++) out[k] = Math.max(lo, out[k]);
  const res = new Array<number>(ys.length);
  idx.forEach((p, k) => { res[p.i] = out[k]; });
  return res;
}

/** Path for a bar with a 4px rounded data-end and a square base. dir: which end is the data end. */
export function barPath(x: number, y: number, w: number, h: number, dir: 'up' | 'down' | 'right' | 'left', r = 4): string {
  if (w <= 0 || h <= 0) return '';
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  switch (dir) {
    case 'up': return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
    case 'down': return `M${x},${y} V${y + h - rr} Q${x},${y + h} ${x + rr},${y + h} H${x + w - rr} Q${x + w},${y + h} ${x + w},${y + h - rr} V${y} Z`;
    case 'right': return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`;
    case 'left': return `M${x + w},${y} H${x + rr} Q${x},${y} ${x},${y + rr} V${y + h - rr} Q${x},${y + h} ${x + rr},${y + h} H${x + w} Z`;
  }
}

/** Which x labels to show so they don't collide: every k-th, always first and last. */
export function labelStep(labels: string[], slot: number, size = 11) {
  const w = Math.max(...labels.map((l) => textWidth(l, size))) + 10;
  return Math.max(1, Math.ceil(w / Math.max(1, slot)));
}

/** Deterministic pseudo-random in [0,1) from an integer (for jitter). */
export function hash01(i: number) {
  let x = (i + 1) * 2654435761;
  x ^= x >>> 15; x = Math.imul(x, 2246822507); x ^= x >>> 13;
  return ((x >>> 0) % 10000) / 10000;
}

export const finite = (vs: number[]) => vs.filter((v) => Number.isFinite(v));

export function quantile(sorted: number[], q: number) {
  if (!sorted.length) return NaN;
  const p = (sorted.length - 1) * q;
  const lo = Math.floor(p), hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
}
