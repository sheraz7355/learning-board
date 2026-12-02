// Shared SVG pieces for every primitive: the frame, text, wrapped labels, legend, axes and arrowheads.
// Rules (dataviz skill): thin marks, recessive hairline grid, text in text inks (never the series colour),
// a legend for 2+ series, native <title> tooltips on every mark, ids unique per block (useId).

import { useId, type ReactNode, type SVGProps } from 'react';
import type { Palette } from '../types';
import { fmt, textWidth, ticks, wrap } from '../theme';

export const PAD = 12;

export function Svg({ width, height, pal, label, children }: { width: number; height: number; pal: Palette; label: string; children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${Math.round(width)} ${Math.round(height)}`}
      width={Math.round(width)}
      height={Math.round(height)}
      role="img"
      aria-label={label}
      fontFamily={pal.font}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      {children}
    </svg>
  );
}

type TxtProps = Omit<SVGProps<SVGTextElement>, 'children'> & { pal: Palette; size?: number; muted?: boolean; bold?: boolean; mono?: boolean; children: ReactNode };
export function T({ pal, size = 12, muted, bold, mono, children, ...rest }: TxtProps) {
  return (
    <text fontSize={size} fill={muted ? pal.ink2 : pal.ink} fontWeight={bold ? 600 : 400} fontFamily={mono ? pal.mono : undefined} {...rest}>
      {children}
    </text>
  );
}

/** Wrapped multi-line text; returns the element and its height via `lines` length. `y` is the first baseline. */
export function Wrapped({ pal, x, y, text, width, size = 12, lines = 3, anchor = 'start', muted, bold, lh = 1.3 }: {
  pal: Palette; x: number; y: number; text: string; width: number; size?: number; lines?: number; anchor?: 'start' | 'middle' | 'end'; muted?: boolean; bold?: boolean; lh?: number;
}) {
  const ls = wrap(text, width, size, lines);
  return (
    <T pal={pal} x={x} y={y} size={size} textAnchor={anchor} muted={muted} bold={bold}>
      {ls.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : size * lh}>{l}</tspan>)}
    </T>
  );
}
export const wrappedHeight = (text: string, width: number, size = 12, lines = 3, lh = 1.3) => wrap(text, width, size, lines).length * size * lh;

/** Legend rows (swatch + label in text ink). Returns height used; place at (x, y) top-left. */
export function legendLayout(items: { label: string; color: string }[], width: number, size = 12) {
  const pos: { x: number; y: number; label: string; color: string }[] = [];
  let x = 0, y = 0;
  for (const it of items) {
    const w = 14 + textWidth(it.label, size) + 16;
    if (x > 0 && x + w > width) { x = 0; y += size + 8; }
    pos.push({ x, y, ...it });
    x += w;
  }
  return { pos, height: items.length ? y + size + 8 : 0 };
}
export function Legend({ pal, items, x, y, width, size = 12 }: { pal: Palette; items: { label: string; color: string }[]; x: number; y: number; width: number; size?: number }) {
  if (items.length < 2) return null;
  const { pos } = legendLayout(items, width, size);
  return (
    <g transform={`translate(${x},${y})`} aria-label="Legend">
      {pos.map((p) => (
        <g key={p.label} transform={`translate(${p.x},${p.y})`}>
          <rect width={10} height={10} y={1} rx={2} fill={p.color} />
          <T pal={pal} x={14} y={10} size={size} muted>{p.label}</T>
        </g>
      ))}
    </g>
  );
}

/** One number style per axis: compact (10K) when any tick reaches 10,000. */
export const compactAxis = (all: number[]) => all.some((t) => Math.abs(t) >= 1e4);

/** Horizontal gridlines + y tick labels for a linear y scale. */
export function YGrid({ pal, x0, x1, y, domain, unit, n = 5, labels = true }: { pal: Palette; x0: number; x1: number; y: (v: number) => number; domain: [number, number]; unit?: string; n?: number; labels?: boolean }) {
  return (
    <g>
      {ticks(domain[0], domain[1], n).map((t, _i, all) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} stroke={t === 0 ? pal.axis : pal.grid} strokeWidth={1} />
          {labels && <T pal={pal} x={x0 - 6} y={y(t) + 4} size={11} muted textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(t, unit, compactAxis(all))}</T>}
        </g>
      ))}
    </g>
  );
}

/** Vertical gridlines + x tick labels for a linear x scale. */
export function XGrid({ pal, y0, y1, x, domain, unit, n = 5 }: { pal: Palette; y0: number; y1: number; x: (v: number) => number; domain: [number, number]; unit?: string; n?: number }) {
  return (
    <g>
      {ticks(domain[0], domain[1], n).map((t, _i, all) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y0} y2={y1} stroke={t === 0 ? pal.axis : pal.grid} strokeWidth={1} />
          <T pal={pal} x={x(t)} y={y1 + 14} size={11} muted textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(t, unit, compactAxis(all))}</T>
        </g>
      ))}
    </g>
  );
}

/** Arrowhead markers, unique per block. Use `url(#${ids.arrow})`. */
export function useMarkers() {
  const id = useId().replace(/:/g, '');
  return { arrow: `a${id}`, arrowMuted: `m${id}`, arrowAccent: `c${id}`, dot: `d${id}`, clip: `k${id}` };
}
export function MarkerDefs({ pal, ids }: { pal: Palette; ids: ReturnType<typeof useMarkers> }) {
  const head = (id: string, color: string) => (
    <marker id={id} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={8} markerHeight={8} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M0,1 L9,5 L0,9 z" fill={color} />
    </marker>
  );
  return (
    <defs>
      {head(ids.arrow, pal.ink2)}
      {head(ids.arrowMuted, pal.axis)}
      {head(ids.arrowAccent, pal.accent)}
      <marker id={ids.dot} viewBox="0 0 10 10" refX={5} refY={5} markerWidth={5} markerHeight={5}><circle cx={5} cy={5} r={4} fill={pal.ink2} /></marker>
    </defs>
  );
}

/** A rounded box with a wrapped, centred label (and optional sub-line) — the node of every diagram. */
export function NodeBox({ pal, x, y, w, h, label, sub, fill, stroke, shape = 'rect', strong, title }: {
  pal: Palette; x: number; y: number; w: number; h: number; label: string; sub?: string; fill?: string; stroke?: string;
  shape?: 'rect' | 'pill' | 'diamond' | 'circle' | 'cylinder'; strong?: boolean; title?: string;
}) {
  const f = fill ?? pal.surface, s = stroke ?? (strong ? pal.ink : pal.axis);
  const cx = x + w / 2;
  const subH = sub ? 14 : 0;
  const lines = wrap(label, w - 16, 13, sub ? 1 : 2);
  const top = y + h / 2 - ((lines.length - 1) * 16 + subH) / 2 + 4;
  let outline: ReactNode;
  if (shape === 'diamond') outline = <path d={`M${cx},${y} L${x + w},${y + h / 2} L${cx},${y + h} L${x},${y + h / 2} Z`} fill={f} stroke={s} strokeWidth={1.25} />;
  else if (shape === 'circle') outline = <ellipse cx={cx} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={f} stroke={s} strokeWidth={1.25} />;
  else if (shape === 'cylinder') outline = (
    <g>
      <path d={`M${x},${y + 6} L${x},${y + h - 6} A${w / 2},6 0 0 0 ${x + w},${y + h - 6} L${x + w},${y + 6}`} fill={f} stroke={s} strokeWidth={1.25} />
      <ellipse cx={cx} cy={y + 6} rx={w / 2} ry={6} fill={f} stroke={s} strokeWidth={1.25} />
    </g>
  );
  else outline = <rect x={x} y={y} width={w} height={h} rx={shape === 'pill' ? h / 2 : 6} fill={f} stroke={s} strokeWidth={strong ? 1.75 : 1.25} />;
  return (
    <g>
      {title && <title>{title}</title>}
      {outline}
      <T pal={pal} x={cx} y={top} size={13} textAnchor="middle" bold={strong}>
        {lines.map((l, i) => <tspan key={i} x={cx} dy={i === 0 ? 0 : 16}>{l}</tspan>)}
      </T>
      {sub && <T pal={pal} x={cx} y={top + (lines.length - 1) * 16 + 15} size={11} muted textAnchor="middle">{wrap(sub, w - 12, 11, 1)[0]}</T>}
    </g>
  );
}

/** Size a node to its label (between min and max width). */
export const nodeWidth = (label: string, min = 84, max = 180) => Math.max(min, Math.min(max, textWidth(label, 13) + 28));

/** Point on a rectangle's outline toward (tx, ty) — where an edge leaves a box. */
export function boxEdge(b: { x: number; y: number; w: number; h: number }, tx: number, ty: number, gap = 2) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const sx = (b.w / 2 + gap) / Math.abs(dx || 1e-9), sy = (b.h / 2 + gap) / Math.abs(dy || 1e-9);
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}

/** Small "empty / not enough data" placeholder that keeps the board rendering. */
export function Empty({ pal, width, msg }: { pal: Palette; width: number; msg: string }) {
  return (
    <Svg width={width} height={64} pal={pal} label={msg}>
      <rect x={0.5} y={0.5} width={width - 1} height={63} rx={8} fill="none" stroke={pal.grid} />
      <T pal={pal} x={width / 2} y={36} textAnchor="middle" muted>{msg}</T>
    </Svg>
  );
}
