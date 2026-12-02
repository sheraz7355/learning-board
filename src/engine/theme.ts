// Editorial look for lesson blocks: restrained colour roles, thin marks, no shadows.
// Data colours are the dataviz skill's validated reference palette (CVD-checked, fixed slot order, never cycled).
// Plain hex (not CSS variables) so a block can be exported as a self-contained SVG image.

import type { Palette } from './types';

const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

export const LIGHT: Palette = {
  dark: false,
  surface: '#ffffff', page: '#f9f9f9', ink: '#191919', ink2: '#666666', grid: '#e7e7e7', axis: '#c2c2c2', ring: '#ffffff',
  accent: '#257de0', muted: '#b8b8b8', mutedFill: '#f1f1f1',
  cat: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  seq: ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'],
  neg: '#ec4647', mid: '#efefef', pos: '#257de0',
  good: '#0aac23', bad: '#dc3c3d', warn: '#fbb315',
  font: SANS, mono: MONO,
};

export const DARK: Palette = {
  dark: true,
  surface: '#191919', page: '#0b0b0b', ink: '#efefef', ink2: '#9c9c9c', grid: '#303030', axis: '#474747', ring: '#191919',
  accent: '#338ced', muted: '#5a5a5a', mutedFill: '#262626',
  cat: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  seq: ['#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#338ced', '#6aabf1'],
  neg: '#eb6263', mid: '#383838', pos: '#338ced',
  good: '#0aac23', bad: '#dc3c3d', warn: '#fbb315',
  font: SANS, mono: MONO,
};

/** Label colour inside a categorical fill: white, except near-black on yellow. */
export const onFill = (fill: string) => (/^#(f2a600|d28e05|fbb315)$/i.test(fill) ? '#0b0b0b' : '#ffffff');

/** Categorical colour for slot i; past 8 slots everything folds to the muted grey ("Other"). */
export const catColor = (pal: Palette, i: number) => (i < pal.cat.length ? pal.cat[i] : pal.muted);

/** Sequential colour for t in [0,1]. */
export function seqColor(pal: Palette, t: number) {
  const s = pal.seq;
  const k = Math.max(0, Math.min(s.length - 1, Math.round(t * (s.length - 1))));
  return s[k];
}

/** Diverging colour for t in [-1,1]: neg arm, grey midpoint, pos arm. */
export function divColor(pal: Palette, t: number) {
  if (Math.abs(t) < 0.08) return pal.mid;
  return mix(pal.mid, t < 0 ? pal.neg : pal.pos, Math.min(1, Math.abs(t)));
}

export function mix(a: string, b: string, t: number) {
  const pa = hex(a), pb = hex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
function hex(h: string) {
  const s = h.replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
}

// ── Text: measured without the DOM (renders the same in tests, export and the page) ──
const NARROW = /[iljtf.,:;'|!()[\]\s]/;
const WIDE = /[mwMW@%#&]/;
/** Approximate rendered width of `text` in px at `size` in the system sans. */
export function textWidth(text: string, size = 13, mono = false) {
  if (mono) return text.length * size * 0.6;
  let w = 0;
  for (const ch of text) w += NARROW.test(ch) ? 0.3 : WIDE.test(ch) ? 0.85 : /[A-Z0-9]/.test(ch) ? 0.64 : 0.54;
  return w * size;
}

/** Greedy word wrap into lines no wider than maxW; at most maxLines (the last gets an ellipsis). */
export function wrap(text: string, maxW: number, size = 13, maxLines = 3): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (textWidth(next, size) <= maxW || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = clip(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxW, size);
    return kept;
  }
  return lines.map((l) => (textWidth(l, size) > maxW ? clip(l, maxW, size) : l));
}

/** One line, cut with an ellipsis to fit. */
export function clip(text: string, maxW: number, size = 13) {
  const t = String(text ?? '');
  if (textWidth(t, size) <= maxW) return t;
  let s = t;
  while (s.length > 1 && textWidth(`${s}…`, size) > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

// ── Numbers ──
/** 1,284 · 12.9K · 4.2M; keeps decimals for small values. `compact` (for a whole axis) uses K from 1,000 up. */
export function fmt(v: number, unit?: string, compact?: boolean) {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  let s: string;
  if (a >= 1e9) s = `${trim(v / 1e9)}B`;
  else if (a >= 1e6) s = `${trim(v / 1e6)}M`;
  else if (a >= (compact ? 1e3 : 1e4)) s = `${trim(v / 1e3)}K`;
  else if (Number.isInteger(v)) s = v.toLocaleString('en-US');
  else s = a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : String(Number(v.toPrecision(3)));
  if (!unit) return s;
  if (/^(%|°[CF]?|′|″|x|×)$/.test(unit)) return `${s}${unit}`;
  if (/^[$€£¥₹]/.test(unit)) return `${v < 0 ? '-' : ''}${unit}${v < 0 ? s.slice(1) : s}`;
  return `${s} ${unit}`;
}
const trim = (v: number) => String(Number(v.toFixed(Math.abs(v) >= 100 ? 0 : 1)));

/** Clean ticks for [lo, hi] (about n of them). */
export function ticks(lo: number, hi: number, n = 5): number[] {
  if (!(hi > lo)) return [lo];
  const step0 = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => (hi - lo) / s <= n) ?? mag * 10;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/** Nice [lo, hi] domain including zero when `zero`. */
export function niceDomain(values: number[], zero = true): [number, number] {
  let lo = Math.min(...values), hi = Math.max(...values);
  if (!values.length || !Number.isFinite(lo)) return [0, 1];
  if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { hi = lo + 1; }
  const t = ticks(lo, hi, 5);
  const step = t.length > 1 ? t[1] - t[0] : 1;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
