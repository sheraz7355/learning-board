// Shared helpers for the node-link primitives: graph normalisation, node shapes by kind, halo'd edge labels,
// bezier maths. Pure functions; nothing here touches the DOM.

import type { GraphData, GraphEdge, GraphNode } from '../shapes';
import type { Palette } from '../types';
import { textWidth, wrap } from '../theme';

export type GNode = GraphNode & { label: string };
export type Pt = { x: number; y: number };

/** Nodes from `nodes`, plus any id an edge mentions (auto-created). Capped at `cap`; edges to dropped nodes are skipped. */
export function normGraph(d: Partial<GraphData> | undefined, cap = 40) {
  const nodes: GNode[] = [];
  const by = new Map<string, GNode>();
  const add = (id: string, n?: GraphNode): GNode | undefined => {
    const k = String(id ?? '').trim();
    if (!k) return undefined;
    const have = by.get(k);
    if (have) return have;
    if (nodes.length >= cap) return undefined;
    const g: GNode = { ...(n ?? { id: k }), id: k, label: (n?.label || k).trim() };
    by.set(k, g);
    nodes.push(g);
    return g;
  };
  for (const n of d?.nodes ?? []) add(n.id, n);
  const edges: GraphEdge[] = [];
  for (const e of d?.edges ?? []) {
    const a = add(e.from), b = add(e.to);
    if (a && b) edges.push({ ...e, from: a.id, to: b.id });
  }
  return { nodes, edges, by };
}

export type NodeShape = 'rect' | 'pill' | 'diamond' | 'circle' | 'cylinder';
export function shapeFor(kind?: string, fallback: NodeShape = 'rect'): NodeShape {
  switch ((kind ?? '').toLowerCase()) {
    case 'source': case 'sink': case 'start': case 'end': case 'state': case 'final': case 'terminal': return 'pill';
    case 'store': case 'db': case 'database': case 'storage': case 'table': case 'cache': return 'cylinder';
    case 'decision': case 'choice': case 'gate': case 'if': return 'diamond';
    case 'circle': case 'router': case 'switch': case 'event': case 'hub': return 'circle';
    case 'process': case 'transform': case 'service': case 'server': case 'stock': return 'rect';
    default: return fallback;
  }
}
export const isFocus = (n: { id: string; kind?: string }, start?: string) => (n.kind ?? '').toLowerCase() === 'focus' || (!!start && n.id === start);
export const isFinal = (n: { kind?: string }) => /^(final|end|accept|done|terminal)$/i.test(n.kind ?? '');

/** Wrapped text with a surface-coloured halo so it stays legible over lines. Centred on (x, y). */
export function Halo({ pal, x, y, text, size = 11, maxW = 120, lines = 2, anchor = 'middle', muted = true, bold, italic, plate }: {
  pal: Palette; x: number; y: number; text: string; size?: number; maxW?: number; lines?: number; anchor?: 'start' | 'middle' | 'end'; muted?: boolean; bold?: boolean; italic?: boolean;
  /** Draw a surface-coloured plate behind the text (for labels sitting on a line: no line shows between words). */
  plate?: boolean;
}) {
  const ls = wrap(text, maxW, size, lines);
  const lh = size * 1.25;
  const y0 = y - ((ls.length - 1) * lh) / 2 + size * 0.36;
  const tw = Math.max(...ls.map((l) => textWidth(l, size)), 0) * (bold ? 1.06 : 1);
  const th = ls.length * lh;
  const px = anchor === 'middle' ? x - tw / 2 : anchor === 'end' ? x - tw : x;
  const body = (
    <text
      x={x} y={y0} fontSize={size} textAnchor={anchor} fill={muted ? pal.ink2 : pal.ink} fontWeight={bold ? 600 : 400}
      fontStyle={italic ? 'italic' : undefined} stroke={pal.surface} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke"
    >
      {ls.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : lh}>{l}</tspan>)}
    </text>
  );
  if (!plate) return body;
  return (
    <g>
      <rect x={px - 3} y={y - th / 2 - 1} width={tw + 6} height={th + 2} rx={3} fill={pal.surface} />
      {body}
    </g>
  );
}
/** Size of a Halo label block. */
export function haloSize(text: string, maxW = 120, size = 11, lines = 2) {
  const ls = wrap(text, maxW, size, lines);
  return { w: Math.max(...ls.map((l) => textWidth(l, size)), 0), h: ls.length * size * 1.25 };
}

// ── Bezier maths ──
export function cubicAt(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
    y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y,
  };
}
export function quadAt(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
}
export function quadTangent(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  const x = 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x), y = 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y);
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

/** Point on an ellipse/rect "label box" boundary from its centre toward `to`. */
export function rectToward(c: Pt, w: number, h: number, to: Pt, gap = 4): Pt {
  const dx = to.x - c.x, dy = to.y - c.y;
  if (!dx && !dy) return c;
  const s = Math.min((w / 2 + gap) / Math.abs(dx || 1e-9), (h / 2 + gap) / Math.abs(dy || 1e-9));
  return { x: c.x + dx * s, y: c.y + dy * s };
}

/** Small cloud glyph (stock-and-flow source/sink), centred at (cx, cy). */
export function cloudPath(cx: number, cy: number, w = 44, h = 26) {
  const x = cx - w / 2, y = cy - h / 2;
  return `M${x + w * 0.2},${y + h} a${w * 0.2},${h * 0.32} 0 0 1 ${-w * 0.02},${-h * 0.62} a${w * 0.22},${h * 0.4} 0 0 1 ${w * 0.34},${-h * 0.3} a${w * 0.24},${h * 0.42} 0 0 1 ${w * 0.4},${h * 0.12} a${w * 0.2},${h * 0.34} 0 0 1 ${w * 0.06},${h * 0.8} Z`;
}

export const uniq = <T,>(xs: T[]) => [...new Set(xs)];
