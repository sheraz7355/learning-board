// Local helpers for the space primitives (layers, plane, scale, forces, sets, time).

/** Map raw values to 0..1: accepts 0..1, -1..1, 0..10, 0..100 (or 0..max). Never throws. */
export function unitScale(values: number[]): (v: number) => number {
  const vals = values.filter(Number.isFinite);
  const clamp = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5);
  if (!vals.length) return clamp;
  const max = Math.max(...vals), min = Math.min(...vals);
  if (min >= 0 && max <= 1) return clamp;
  if (min >= -1 && max <= 1) return (v) => clamp((v + 1) / 2);
  const top = max <= 10 ? 10 : max <= 100 ? 100 : max;
  const bot = min < 0 ? min : 0;
  return (v) => clamp((v - bot) / (top - bot || 1));
}

/**
 * Label rows: items (in x order) get a row so labels in one row never overlap.
 * Rows alternate preference (0,1 / 1,0) so neighbours swap sides; `maxRows` caps it (last row then overlaps).
 * Returns the row per item and each item's clamped left edge.
 */
export function packRows(items: { cx: number; w: number }[], minX: number, maxX: number, opts: { alternate?: boolean; maxRows?: number; gap?: number } = {}) {
  const { alternate = true, maxRows = 6, gap = 10 } = opts;
  const ends: number[] = [];
  const order = items.map((_, i) => i).sort((a, b) => items[a].cx - items[b].cx);
  const row = new Array<number>(items.length).fill(0);
  const left = new Array<number>(items.length).fill(0);
  order.forEach((i, k) => {
    const it = items[i];
    const l = Math.max(minX, Math.min(maxX - it.w, it.cx - it.w / 2));
    left[i] = l;
    const cands: number[] = [];
    for (let r = 0; r < maxRows; r++) cands.push(r);
    if (alternate && k % 2 === 1) for (let r = 0; r + 1 < maxRows; r += 2) [cands[r], cands[r + 1]] = [cands[r + 1], cands[r]];
    let pick = cands.find((r) => ends[r] === undefined || ends[r] + gap <= l);
    if (pick === undefined) pick = cands.reduce((a, b) => ((ends[a] ?? 0) <= (ends[b] ?? 0) ? a : b));
    row[i] = pick;
    ends[pick] = Math.max(ends[pick] ?? -Infinity, l + it.w);
  });
  return { row, left };
}

/** A horizontal block arrow (shaft + head) from x1 to x2 at y, shaft thickness t. */
export function blockArrow(x1: number, y: number, x2: number, t: number) {
  const dir = Math.sign(x2 - x1) || 1;
  const hl = Math.min(Math.abs(x2 - x1) * 0.6, t * 1.4 + 7);
  const hh = t / 2 + 5;
  const hx = x2 - dir * hl;
  return `M${x1},${y - t / 2} L${hx},${y - t / 2} L${hx},${y - hh} L${x2},${y} L${hx},${y + hh} L${hx},${y + t / 2} L${x1},${y + t / 2} Z`;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
