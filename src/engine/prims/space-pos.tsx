// Positioning primitives.
//   space-plane  two axes crossing at the centre; params.quadrants → name the four quadrants
//                (data.quadrants order: top-left, top-right, bottom-left, bottom-right), params.goal → wash that quadrant
//   space-scale  one track between two poles; params.variant: spectrum | tradeoff (sweet spot) | numberline (numeric ticks)
// Coordinates on the plane/spectrum are 0..1 (0.5 = centre); 0..10, 0..100 and -1..1 are rescaled, never rejected.

import type { PlaneData, SpectrumData } from '../shapes';
import { clip, fmt, mix, textWidth, ticks } from '../theme';
import type { PrimProps } from '../types';
import { Empty, PAD, Svg, T } from './svg';
import type { Palette } from '../types';

/** A surface-coloured outline behind text so leader lines and gridlines never run through a label. */
export const halo = (pal: Palette) => ({ stroke: pal.surface, strokeWidth: 3, strokeLinejoin: 'round' as const, paintOrder: 'stroke' });
import { packRows, unitScale } from './space-util';

// ── Plane ────────────────────────────────────────────────────────────────────
export function Plane({ data, params, pal, width }: PrimProps<PlaneData>) {
  if (!data?.items?.length) return <Empty pal={pal} width={width} msg="Nothing to place" />;
  const showQ = !!params.quadrants;
  const plotX = PAD + 8, plotW = width - 2 * PAD - 16;
  const plotY = PAD + 22, plotH = Math.round(Math.min(plotW * 0.62, 430));
  const H = plotY + plotH + 30;
  const sx = unitScale(data.items.map((i) => i.x)), sy = unitScale(data.items.map((i) => i.y));
  const px = (v: number) => plotX + sx(v) * plotW;
  const py = (v: number) => plotY + (1 - sy(v)) * plotH;
  const cx = plotX + plotW / 2, cy = plotY + plotH / 2;
  const q = data.quadrants ?? [];
  const goal = String(params.goal ?? '');
  const qRect: Record<string, [number, number]> = { tl: [plotX, plotY], tr: [cx, plotY], bl: [plotX, cy], br: [cx, cy] };

  // Labels: try right, left, above, below of each dot; keep the first spot that hits nothing placed so far.
  type Box = { x: number; y: number; w: number; h: number };
  const placed: Box[] = [];
  const hit = (a: Box) => placed.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
  const pts = data.items.map((it) => ({ it, x: px(it.x), y: py(it.y) }));
  for (const p of pts) placed.push({ x: p.x - 7, y: p.y - 7, w: 14, h: 14 });
  const xl = Math.min(textWidth(data.x.low, 12) + 18, plotW * 0.4), xh = Math.min(textWidth(data.x.high, 12) + 18, plotW * 0.4);
  placed.push({ x: plotX + 4, y: cy + 4, w: xl, h: 16 }, { x: plotX + plotW - 4 - xh, y: cy + 4, w: xh, h: 16 });
  if (showQ) {
    // reserve the quadrant-name corners
    q.slice(0, 4).forEach((name, i) => {
      const w = Math.min(textWidth(name, 12) + 4, plotW / 2 - 16);
      const right = i % 2 === 1, bottom = i >= 2;
      placed.push({ x: right ? plotX + plotW - 8 - w : plotX + 8, y: bottom ? plotY + plotH - 22 : plotY + 6, w, h: 16 });
    });
  }
  const labels = pts.map((p) => {
    const text = clip(p.it.label, 150, 12);
    const w = textWidth(text, 12), h = 14;
    const spots: [number, number, 'start' | 'end' | 'middle'][] = [
      [p.x + 10, p.y + 4, 'start'], [p.x - 10, p.y + 4, 'end'], [p.x, p.y - 12, 'middle'], [p.x, p.y + 20, 'middle'],
      [p.x + 10, p.y - 10, 'start'], [p.x + 10, p.y + 18, 'start'], [p.x - 10, p.y - 10, 'end'], [p.x - 10, p.y + 18, 'end'],
    ];
    const boxOf = ([x, y, a]: [number, number, string]): Box => ({ x: a === 'start' ? x : a === 'end' ? x - w : x - w / 2, y: y - 11, w, h });
    const inside = (b: Box) => b.x >= PAD - 2 && b.x + b.w <= width - PAD + 2 && b.y >= plotY - 4 && b.y + b.h <= plotY + plotH + 4;
    const pick = spots.find((s) => { const b = boxOf(s); return inside(b) && !hit(b); }) ?? spots.find((s) => inside(boxOf(s))) ?? spots[0];
    placed.push(boxOf(pick));
    return { text, x: pick[0], y: pick[1], anchor: pick[2] };
  });

  return (
    <Svg width={width} height={H} pal={pal} label={`Map of ${data.items.length} items: ${data.x.low} to ${data.x.high} across, ${data.y.low} to ${data.y.high} up`}>
      {showQ && goal in qRect && <rect x={qRect[goal][0]} y={qRect[goal][1]} width={plotW / 2} height={plotH / 2} fill={mix(pal.surface, pal.accent, pal.dark ? 0.12 : 0.07)} />}
      <rect x={plotX} y={plotY} width={plotW} height={plotH} fill="none" stroke={pal.grid} />
      <line x1={plotX} x2={plotX + plotW} y1={cy} y2={cy} stroke={pal.axis} strokeWidth={1.25} />
      <line x1={cx} x2={cx} y1={plotY} y2={plotY + plotH} stroke={pal.axis} strokeWidth={1.25} />
      <T pal={pal} x={cx} y={plotY - 8} size={12} bold textAnchor="middle">↑ {clip(data.y.high, plotW * 0.6, 12)}</T>
      <T pal={pal} x={cx} y={plotY + plotH + 18} size={12} bold textAnchor="middle">↓ {clip(data.y.low, plotW * 0.6, 12)}</T>
      <T pal={pal} x={plotX + 6} y={cy + 16} size={12} bold>← {clip(data.x.low, plotW * 0.4, 12)}</T>
      <T pal={pal} x={plotX + plotW - 6} y={cy + 16} size={12} bold textAnchor="end">{clip(data.x.high, plotW * 0.4, 12)} →</T>
      {showQ && q.slice(0, 4).map((name, i) => {
        const right = i % 2 === 1, bottom = i >= 2;
        return <T key={i} pal={pal} x={right ? plotX + plotW - 8 : plotX + 8} y={bottom ? plotY + plotH - 10 : plotY + 18} size={12} muted textAnchor={right ? 'end' : 'start'} style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>{clip(name, plotW / 2 - 20, 12)}</T>;
      })}
      {pts.map((p, i) => (
        <g key={i}>
          <title>{[p.it.label, p.it.note].filter(Boolean).join(' — ')}</title>
          <circle cx={p.x} cy={p.y} r={6} fill={pal.accent} stroke={pal.ring} strokeWidth={2} />
          <circle cx={p.x} cy={p.y} r={12} fill="transparent" />
        </g>
      ))}
      {labels.map((l, i) => <T key={i} pal={pal} x={l.x} y={l.y} size={12} textAnchor={l.anchor}>{l.text}</T>)}
    </Svg>
  );
}

// ── Scale (spectrum / trade-off / number line) ────────────────────────────────
export function Scale({ data, params, pal, width }: PrimProps<SpectrumData>) {
  if (!data?.items?.length) return <Empty pal={pal} width={width} msg="Nothing on the scale" />;
  const variant = String(params.variant ?? 'spectrum');
  const numeric = variant === 'numberline';
  const x0 = PAD + 10, x1 = width - PAD - 10;
  let pos: (v: number) => number;
  let dom: [number, number] = [0, 1];
  if (numeric) {
    const vals = data.items.map((i) => i.at);
    let lo = data.min ?? Math.min(...vals), hi = data.max ?? Math.max(...vals);
    if (!(hi > lo)) { lo -= 1; hi += 1; }
    const t = ticks(lo, hi, 6);
    const step = t.length > 1 ? t[1] - t[0] : 1;
    if (data.min === undefined) lo = Math.floor(lo / step) * step;
    if (data.max === undefined) hi = Math.ceil(hi / step) * step;
    dom = [lo, hi];
    pos = (v) => x0 + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (x1 - x0);
  } else {
    const s = data.min !== undefined && data.max !== undefined && data.max > data.min
      ? (v: number) => Math.max(0, Math.min(1, (v - data.min!) / (data.max! - data.min!)))
      : unitScale(data.items.map((i) => i.at));
    pos = (v) => x0 + s(v) * (x1 - x0);
  }
  const sweet = variant === 'tradeoff' ? Math.max(0, data.items.findIndex((i) => i.note)) : -1;

  // Label blocks: name (+ one note line), packed in rows; numberline puts all labels above (ticks go below).
  const blocks = data.items.map((it) => {
    const name = clip(it.label, 170, 12);
    const note = it.note ? clip(it.note, Math.max(210, textWidth(name, 12)), 11) : '';
    const w = Math.max(textWidth(name, 12), note ? textWidth(note, 11) : 0) + 4;
    return { it, name, note, w, cx: pos(it.at) };
  });
  const { row, left } = packRows(blocks, PAD, width - PAD, { alternate: !numeric, maxRows: numeric ? 4 : 6 });
  const rowH = 34;
  const side = (r: number) => (numeric ? { above: true, level: r } : { above: r % 2 === 0, level: Math.floor(r / 2) });
  const levelsAbove = Math.max(0, ...row.map((r) => (side(r).above ? side(r).level + 1 : 0)));
  const levelsBelow = Math.max(0, ...row.map((r) => (!side(r).above ? side(r).level + 1 : 0)));
  const head = 24;
  const trackY = PAD + head + levelsAbove * rowH + 14;
  const H = trackY + 16 + (numeric ? 22 : 0) + levelsBelow * rowH + PAD;

  return (
    <Svg width={width} height={H} pal={pal} label={`${data.low} to ${data.high}: ${data.items.map((i) => i.label).join(', ')}`}>
      <T pal={pal} x={x0} y={PAD + 12} size={13} bold>← {clip(data.low, (x1 - x0) / 2 - 20, 13)}</T>
      <T pal={pal} x={x1} y={PAD + 12} size={13} bold textAnchor="end">{clip(data.high, (x1 - x0) / 2 - 20, 13)} →</T>
      <line x1={x0} x2={x1} y1={trackY} y2={trackY} stroke={pal.axis} strokeWidth={4} strokeLinecap="round" />
      {sweet >= 0 && (() => {
        const c = pos(data.items[sweet].at), half = Math.max(18, (x1 - x0) * 0.07);
        return <line x1={Math.max(x0, c - half)} x2={Math.min(x1, c + half)} y1={trackY} y2={trackY} stroke={pal.accent} strokeWidth={8} strokeLinecap="round" opacity={0.35} />;
      })()}
      {numeric && ticks(dom[0], dom[1], 6).map((t) => (
        <g key={t}>
          <line x1={pos(t)} x2={pos(t)} y1={trackY + 4} y2={trackY + 10} stroke={pal.axis} />
          <T pal={pal} x={pos(t)} y={trackY + 24} size={11} muted textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(t, data.unit)}</T>
        </g>
      ))}
      {blocks.map((b, i) => {
        const s = side(row[i]);
        const top = s.above ? trackY - 14 - (s.level + 1) * rowH + 6 : trackY + 18 + (numeric ? 22 : 0) + s.level * rowH;
        const base = top + 12;
        const hl = i === sweet;
        const ly1 = s.above ? top + (b.note ? 28 : 16) : trackY + 8;
        const ly2 = s.above ? trackY - 8 : top - 2;
        const centered = Math.abs(left[i] - (b.cx - b.w / 2)) < 0.5;
        const tx = centered ? b.cx : left[i];
        const anchor = centered ? 'middle' : 'start';
        return (
          <g key={i}>
            <title>{[b.it.label, numeric ? fmt(b.it.at, data.unit) : '', hl ? 'sweet spot' : '', b.it.note].filter(Boolean).join(' — ')}</title>
            {ly2 - ly1 > 4 && <line x1={b.cx} x2={b.cx} y1={ly1} y2={ly2} stroke={pal.grid} />}
            <circle cx={b.cx} cy={trackY} r={hl ? 8 : 6} fill={hl ? pal.accent : pal.ink2} stroke={pal.ring} strokeWidth={2} />
            <T pal={pal} x={tx} y={base} size={12} bold={hl} textAnchor={anchor} {...halo(pal)}>{b.name}</T>
            {b.note && <T pal={pal} x={tx} y={base + 14} size={11} muted textAnchor={anchor} {...halo(pal)}>{b.note}</T>}
          </g>
        );
      })}
    </Svg>
  );
}

