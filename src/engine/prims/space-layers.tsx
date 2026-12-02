// Layer primitive: one ordered list of layers drawn seven ways (params.variant):
//   stack      architecture layers, top → bottom (OSI, app stack)
//   callstack  frames, first = top of stack (running), push/pop affordance
//   iceberg    `split` layers above the waterline, the rest hidden below
//   rings      concentric rings, first = core
//   pyramid    first = top (narrowest)
//   ladder     abstraction ladder, first = most abstract (top rung)
//   nested     containment boxes, first = outermost

import type { ReactNode } from 'react';
import type { LayersData } from '../shapes';
import { mix, textWidth, wrap } from '../theme';
import type { Palette, PrimProps } from '../types';
import { Empty, PAD, Svg, T } from './svg';
import { clamp } from './space-util';

type Layer = LayersData['layers'][number];

const tip = (l: Layer) => [l.label, l.detail, l.value !== undefined ? `value: ${l.value}` : ''].filter(Boolean).join(' — ');

/** Multi-line text block (already wrapped lines). */
function Lines({ pal, x, y, lines, size = 12, lh = 15, muted, bold, anchor = 'start', mono }: { pal: Palette; x: number; y: number; lines: string[]; size?: number; lh?: number; muted?: boolean; bold?: boolean; anchor?: 'start' | 'middle' | 'end'; mono?: boolean }) {
  if (!lines.length) return null;
  return (
    <T pal={pal} x={x} y={y} size={size} muted={muted} bold={bold} textAnchor={anchor} mono={mono}>
      {lines.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : lh}>{l}</tspan>)}
    </T>
  );
}

/** A label + detail column entry; returns the node and its height. */
function entry(pal: Palette, x: number, y: number, w: number, label: string | undefined, detail: string | undefined): { node: ReactNode; h: number } {
  const ll = label ? wrap(label, w, 13, 2) : [];
  const dl = detail ? wrap(detail, w, 12, 3) : [];
  const h = ll.length * 16 + dl.length * 15;
  return {
    h,
    node: (
      <g>
        <Lines pal={pal} x={x} y={y + 12} lines={ll} size={13} lh={16} bold />
        <Lines pal={pal} x={x} y={y + 12 + ll.length * 16} lines={dl} size={12} muted />
      </g>
    ),
  };
}

function Stack({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const inner = width - 2 * PAD;
  const labelW = clamp(Math.max(...L.map((l) => textWidth(l.label, 13))) + 28, 110, Math.min(220, inner * 0.38));
  const detW = inner - labelW - 28;
  const rows = L.map((l) => {
    const ll = wrap(l.label, labelW - 24, 13, 2);
    const dl = l.detail ? wrap(l.detail, detW, 12, 3) : [];
    const h = Math.max(42, Math.max(ll.length * 16, dl.length * 15) + 22);
    return { l, ll, dl, h };
  });
  let y = PAD;
  const H = PAD * 2 + rows.reduce((a, r) => a + r.h + 2, 0) - 2;
  return (
    <Svg width={width} height={H} pal={pal} label={`Layered stack: ${L.map((l) => l.label).join(', ')}`}>
      {rows.map((r, i) => {
        const top = y;
        y += r.h + 2;
        const mid = top + r.h / 2;
        return (
          <g key={i}>
            <title>{tip(r.l)}</title>
            <rect x={PAD} y={top} width={inner} height={r.h} rx={4} fill={pal.mutedFill} />
            <line x1={PAD + labelW} x2={PAD + labelW} y1={top + 8} y2={top + r.h - 8} stroke={pal.axis} />
            <Lines pal={pal} x={PAD + 14} y={mid - ((r.ll.length - 1) * 16) / 2 + 4} lines={r.ll} size={13} lh={16} bold />
            <Lines pal={pal} x={PAD + labelW + 14} y={mid - ((r.dl.length - 1) * 15) / 2 + 4} lines={r.dl} size={12} muted />
          </g>
        );
      })}
    </Svg>
  );
}

function CallStack({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const fw = clamp(Math.max(...L.map((l) => textWidth(l.label, 13, true))) + 40, 180, Math.min(300, width * 0.46));
  const x0 = PAD + 4;
  const colX = x0 + fw + 18, colW = width - colX - PAD;
  const top0 = PAD + 26;
  const rows = L.map((l, i) => {
    const head = i === 0 ? ['← top · running now'] : [];
    const dl = l.detail ? wrap(l.detail, colW, 12, 3) : [];
    const h = Math.max(40, (head.length + dl.length) * 15 + 14);
    return { l, dl, head, h };
  });
  const H = top0 + rows.reduce((a, r) => a + r.h + 2, 0) + 30;
  let y = top0;
  return (
    <Svg width={width} height={H} pal={pal} label={`Call stack, top first: ${L.map((l) => l.label).join(', ')}`}>
      <T pal={pal} x={x0 + fw / 2} y={PAD + 8} size={11} muted textAnchor="middle">push ↓   pop ↑</T>
      {rows.map((r, i) => {
        const top = y;
        y += r.h + 2;
        const mid = top + r.h / 2;
        const isTop = i === 0;
        return (
          <g key={i}>
            <title>{tip(r.l)}</title>
            <rect x={x0} y={top} width={fw} height={r.h} rx={4} fill={isTop ? mix(pal.surface, pal.accent, 0.12) : pal.mutedFill} stroke={isTop ? pal.accent : 'none'} strokeWidth={isTop ? 1.75 : 0} />
            <T pal={pal} x={x0 + 14} y={mid + 4} size={13} mono bold={isTop}>{wrap(r.l.label, fw - 24, 13, 1)[0]}</T>
            <Lines pal={pal} x={colX} y={mid - ((r.head.length + r.dl.length - 1) * 15) / 2 + 4} lines={r.head} size={12} bold />
            <Lines pal={pal} x={colX} y={mid - ((r.head.length + r.dl.length - 1) * 15) / 2 + 4 + r.head.length * 15} lines={r.dl} size={12} muted />
          </g>
        );
      })}
      <line x1={x0 - 4} x2={x0 + fw + 4} y1={y + 2} y2={y + 2} stroke={pal.ink2} strokeWidth={2} />
      <T pal={pal} x={x0 + fw / 2} y={y + 18} size={11} muted textAnchor="middle">bottom of the stack</T>
    </Svg>
  );
}

function Iceberg({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const n = L.length;
  const split = clamp(Math.round(data.split ?? 1), 0, n - 1);
  const m = n - split;
  const shapeW = Math.min(width * 0.44, 300);
  const cx = PAD + 54 + shapeW / 2;
  const colX = PAD + 54 + shapeW + 28, colW = width - colX - PAD;
  const rows = L.map((l) => {
    const eh = entry(pal, 0, 0, colW, l.label, l.detail).h;
    return { l, eh, h: Math.max(44, eh + 16) };
  });
  const top = PAD + 4;
  const ys: number[] = [top];
  rows.forEach((r) => ys.push(ys[ys.length - 1] + r.h));
  const H = ys[n] + PAD + 8;
  const wa = (b: number) => (0.16 + 0.34 * (split ? b / split : 1)) * shapeW;
  const wb = (b: number) => { const t = m ? (b - split) / m : 1; return (t <= 0.45 ? 0.72 + 0.28 * (t / 0.45) : 1 - 0.72 * ((t - 0.45) / 0.55)) * shapeW; };
  const waterY = ys[split];
  const trap = (y1: number, w1: number, y2: number, w2: number) => `M${cx - w1 / 2},${y1} L${cx + w1 / 2},${y1} L${cx + w2 / 2},${y2} L${cx - w2 / 2},${y2} Z`;
  return (
    <Svg width={width} height={H} pal={pal} label={`Iceberg: visible ${L.slice(0, split).map((l) => l.label).join(', ') || 'nothing'}; hidden ${L.slice(split).map((l) => l.label).join(', ')}`}>
      <rect x={0} y={waterY} width={width} height={H - waterY} fill={mix(pal.surface, pal.accent, pal.dark ? 0.1 : 0.06)} />
      {rows.map((r, i) => {
        const above = i < split;
        const y1 = ys[i] + 1, y2 = ys[i + 1] - 1;
        const w1 = above ? wa(i) : wb(i), w2 = above ? wa(i + 1) : wb(i + 1);
        const midY = (ys[i] + ys[i + 1]) / 2;
        const edgeX = cx + Math.max(w1, w2) / 2;
        const e = entry(pal, colX, midY - r.eh / 2 - 1, colW, r.l.label, r.l.detail);
        const fill = above ? pal.surface : mix(pal.surface, pal.accent, 0.16 + 0.22 * ((i - split) / Math.max(1, m - 1)));
        return (
          <g key={i}>
            <title>{`${above ? 'Visible' : 'Hidden'}: ${tip(r.l)}`}</title>
            <path d={trap(y1, w1, y2, w2)} fill={fill} stroke={above ? pal.ink2 : pal.axis} strokeWidth={above ? 1.25 : 1} strokeLinejoin="round" />
            <line x1={edgeX + 6} x2={colX - 8} y1={midY} y2={midY} stroke={pal.axis} />
            {e.node}
          </g>
        );
      })}
      <line x1={0} x2={width} y1={waterY} y2={waterY} stroke={pal.accent} strokeWidth={1.25} />
      {split > 0 && <T pal={pal} x={PAD} y={waterY - 7} size={11} muted>visible</T>}
      <T pal={pal} x={PAD} y={waterY + 16} size={11} muted>hidden</T>
    </Svg>
  );
}

function Rings({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const n = L.length;
  const hasCol = L.some((l) => l.detail);
  const R = hasCol ? Math.min(width * 0.27, 190, n * 42 + 34) : Math.min((width - 2 * PAD) / 2, 210, n * 46 + 34);
  const cx = hasCol ? PAD + R + 4 : width / 2;
  const colX = cx + R + 28, colW = width - colX - PAD;
  const t = R / n;
  const fills = L.map((_, i) => mix(pal.surface, pal.accent, 0.3 - 0.24 * (i / Math.max(1, n - 1))));
  // column entries
  let cy0 = PAD;
  const col = hasCol ? L.map((l, i) => {
    const e = entry(pal, colX + 18, cy0, colW - 18, l.label, l.detail);
    const node = (
      <g key={i}>
        <circle cx={colX + 6} cy={cy0 + 8} r={6} fill={fills[i]} stroke={pal.axis} />
        {e.node}
      </g>
    );
    cy0 += e.h + 12;
    return node;
  }) : [];
  const H = Math.max(2 * R + 2 * PAD + 4, cy0 + PAD);
  const cy = H / 2;
  const colShift = Math.max(0, (H - (cy0 + PAD)) / 2);
  return (
    <Svg width={width} height={H} pal={pal} label={`Concentric layers, core first: ${L.map((l) => l.label).join(', ')}`}>
      {L.map((l, k) => {
        const i = n - 1 - k;
        return <circle key={i} cx={cx} cy={cy} r={t * (i + 1)} fill={fills[i]} stroke={pal.surface} strokeWidth={2}><title>{tip(L[i])}</title></circle>;
      })}
      {L.map((l, i) => {
        if (i === 0) {
          const ls = wrap(l.label, 2 * t * 0.82, 12, 2);
          return <Lines key={i} pal={pal} x={cx} y={cy + 4 - ((ls.length - 1) * 14) / 2} lines={ls} size={12} lh={14} bold anchor="middle" />;
        }
        const rm = t * (i + 0.5);
        const avail = 2 * Math.sqrt(Math.max(0, (t * (i + 1)) ** 2 - rm ** 2)) * 0.85;
        return <T key={i} pal={pal} x={cx} y={cy - rm + 4} size={t < 22 ? 10.5 : 12} textAnchor="middle" bold>{wrap(l.label, avail, t < 22 ? 10.5 : 12, 1)[0]}</T>;
      })}
      <g transform={`translate(0,${colShift})`}>{col}</g>
    </Svg>
  );
}

function Pyramid({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const n = L.length;
  const shapeW = Math.min(width * 0.5, 360);
  const x0 = PAD + 4;
  const cx = x0 + shapeW / 2;
  const colX = x0 + shapeW + 30, colW = width - colX - PAD;
  const rows = L.map((l) => {
    const eh = entry(pal, 0, 0, colW, l.label, l.detail).h;
    return { l, h: Math.max(46, eh + 14) };
  });
  const top = PAD;
  const ys: number[] = [top];
  rows.forEach((r) => ys.push(ys[ys.length - 1] + r.h));
  const total = ys[n] - top;
  const wAt = (y: number) => ((y - top) / total) * shapeW;
  const H = ys[n] + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Pyramid, top first: ${L.map((l) => l.label).join(', ')}`}>
      {rows.map((r, i) => {
        const y1 = ys[i] + (i ? 1 : 0), y2 = ys[i + 1] - 1;
        const w1 = wAt(y1), w2 = wAt(y2);
        const midY = (ys[i] + ys[i + 1]) / 2;
        const wm = wAt(midY);
        const inside = textWidth(r.l.label, 13) + 18 <= wm && (y2 - y1) >= 22;
        const fill = mix(pal.surface, pal.accent, 0.32 - 0.24 * (i / Math.max(1, n - 1)));
        const eh = entry(pal, 0, 0, colW, inside ? undefined : r.l.label, r.l.detail).h;
        const e = entry(pal, colX, midY - eh / 2 - 1, colW, inside ? undefined : r.l.label, r.l.detail);
        const hasCol = !inside || !!r.l.detail;
        return (
          <g key={i}>
            <title>{tip(r.l)}</title>
            <path d={`M${cx - w1 / 2},${y1} L${cx + w1 / 2},${y1} L${cx + w2 / 2},${y2} L${cx - w2 / 2},${y2} Z`} fill={fill} />
            {inside && <T pal={pal} x={cx} y={midY + 4} size={13} bold textAnchor="middle">{r.l.label}</T>}
            {hasCol && <line x1={cx + wm / 2 + 6} x2={colX - 8} y1={midY} y2={midY} stroke={pal.axis} />}
            {hasCol && e.node}
          </g>
        );
      })}
    </Svg>
  );
}

function Ladder({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const r1 = PAD + 34, r2 = PAD + 96;
  const tx = r2 + 22, tw = width - tx - PAD;
  const rows = L.map((l) => {
    const eh = entry(pal, 0, 0, tw, l.label, l.detail).h;
    return { l, eh, h: Math.max(48, eh + 18) };
  });
  const top = PAD + 24;
  const ys: number[] = [top];
  rows.forEach((r) => ys.push(ys[ys.length - 1] + r.h));
  const H = ys[L.length] + 34;
  const ax = PAD + 10;
  return (
    <Svg width={width} height={H} pal={pal} label={`Abstraction ladder, most abstract first: ${L.map((l) => l.label).join(', ')}`}>
      <T pal={pal} x={(r1 + r2) / 2} y={PAD + 8} size={11} muted textAnchor="middle">more abstract</T>
      <T pal={pal} x={(r1 + r2) / 2} y={H - PAD + 2} size={11} muted textAnchor="middle">more concrete</T>
      <line x1={ax} x2={ax} y1={ys[L.length] - 4} y2={top + 6} stroke={pal.axis} strokeWidth={1.25} />
      <path d={`M${ax - 4},${top + 13} L${ax},${top + 5} L${ax + 4},${top + 13}`} fill="none" stroke={pal.axis} strokeWidth={1.25} />
      <line x1={r1} x2={r1} y1={top - 6} y2={ys[L.length] + 6} stroke={pal.ink2} strokeWidth={2} strokeLinecap="round" />
      <line x1={r2} x2={r2} y1={top - 6} y2={ys[L.length] + 6} stroke={pal.ink2} strokeWidth={2} strokeLinecap="round" />
      {rows.map((r, i) => {
        const midY = (ys[i] + ys[i + 1]) / 2;
        const e = entry(pal, tx, midY - r.eh / 2 - 1, tw, r.l.label, r.l.detail);
        return (
          <g key={i}>
            <title>{tip(r.l)}</title>
            <line x1={r1} x2={r2} y1={midY} y2={midY} stroke={pal.ink2} strokeWidth={2} strokeLinecap="round" />
            {e.node}
          </g>
        );
      })}
    </Svg>
  );
}

function Nested({ data, pal, width }: PrimProps<LayersData>) {
  const L = data.layers;
  const n = L.length;
  const inset = 16, bottomInset = 14;
  const heads = L.map((l, i) => {
    const w = width - 2 * PAD - 2 * i * inset - 28;
    const ll = wrap(l.label, w, 13, 1);
    const dl = l.detail ? wrap(l.detail, w, 12, 2) : [];
    return { l, ll, dl, h: 14 + ll.length * 16 + dl.length * 15 + 8 };
  });
  const tops: number[] = [PAD];
  heads.forEach((h) => tops.push(tops[tops.length - 1] + h.h));
  const innerBottom = tops[n] + 8;
  const bottom = (i: number) => innerBottom + (n - 1 - i) * bottomInset;
  const H = bottom(0) + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Nested, outermost first: ${L.map((l) => l.label).join(' ⊃ ')}`}>
      {heads.map((h, i) => {
        const x = PAD + i * inset, w = width - 2 * PAD - 2 * i * inset;
        const y = tops[i];
        const inner = i === n - 1;
        return (
          <g key={i}>
            <title>{tip(h.l)}</title>
            <rect x={x} y={y} width={w} height={bottom(i) - y} rx={6} fill={mix(pal.surface, pal.ink, 0.025 + 0.03 * i)} stroke={inner ? pal.accent : pal.axis} strokeWidth={inner ? 1.75 : 1} />
            <Lines pal={pal} x={x + 14} y={y + 18} lines={h.ll} size={13} lh={16} bold />
            <Lines pal={pal} x={x + 14} y={y + 18 + h.ll.length * 16} lines={h.dl} size={12} muted />
          </g>
        );
      })}
    </Svg>
  );
}

const VARIANTS: Record<string, (p: PrimProps<LayersData>) => ReturnType<typeof Stack>> = {
  stack: Stack, callstack: CallStack, iceberg: Iceberg, rings: Rings, pyramid: Pyramid, ladder: Ladder, nested: Nested,
};

export function Layers(p: PrimProps<LayersData>) {
  if (!p.data?.layers?.length) return <Empty pal={p.pal} width={p.width} msg="No layers" />;
  const V = VARIANTS[String(p.params.variant ?? 'stack')] ?? Stack;
  return <V {...p} />;
}
