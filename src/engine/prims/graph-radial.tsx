// Radial node-link: network topology (hub in the centre, rings by hop distance) and hub-and-spoke.
// Plus the event bus: producers above a bus bar, consumers below, event names on the taps.

import type { GraphData } from '../shapes';
import type { PrimProps } from '../types';
import { textWidth, wrap } from '../theme';
import { Empty, MarkerDefs, NodeBox, PAD, Svg, boxEdge, nodeWidth, useMarkers } from './svg';
import { Halo, isFocus, normGraph, shapeFor, uniq, type GNode } from './graph-common';

export function Radial({ data, params, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const { nodes, edges, by } = normGraph(data, 40);
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No nodes to draw" />;
  const arrows = params.arrows !== false;
  const hubOnly = params.variant === 'hub';
  const deg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) { deg.set(e.from, deg.get(e.from)! + 1); deg.set(e.to, deg.get(e.to)! + 1); }
  const hub = data?.start && by.has(data.start) ? data.start : [...nodes].sort((a, b) => deg.get(b.id)! - deg.get(a.id)!)[0].id;
  // Rings by BFS distance (undirected); hub-and-spoke puts everyone on ring 1.
  const adj = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) { adj.get(e.from)!.push(e.to); adj.get(e.to)!.push(e.from); }
  const dist = new Map<string, number>([[hub, 0]]);
  const parent = new Map<string, string>();
  const q = [hub];
  while (q.length) { const u = q.shift()!; for (const v of adj.get(u)!) if (!dist.has(v)) { dist.set(v, dist.get(u)! + 1); parent.set(v, u); q.push(v); } }
  let maxD = Math.max(0, ...dist.values());
  for (const n of nodes) if (!dist.has(n.id)) dist.set(n.id, hubOnly ? 1 : maxD + 1);
  if (hubOnly) for (const n of nodes) if (n.id !== hub) dist.set(n.id, 1);
  maxD = Math.max(1, ...dist.values());
  const rings: string[][] = Array.from({ length: maxD + 1 }, () => []);
  for (const n of nodes) rings[dist.get(n.id)!].push(n.id);

  const cx = width / 2;
  const hubW = Math.min(170, nodeWidth(by.get(hub)!.label, 90, 170));
  const outerCount = Math.max(...rings.slice(1).map((r) => r.length), 1);
  let nodeW = Math.min(130, Math.max(...nodes.filter((n) => n.id !== hub).map((n) => nodeWidth(n.label, 64, 130)), 64));
  // Rings share the half-width evenly; a hub-and-spoke uses most of it for its single ring.
  const room = width / 2 - PAD - nodeW / 2;
  const first = hubOnly ? Math.min(room, Math.max(hubW / 2 + nodeW / 2 + 70, 150 + outerCount * 6, room * 0.8)) : Math.min(room, Math.max(hubW / 2 + nodeW / 2 + 30, room / maxD));
  const ringGapX = maxD > 1 ? Math.max(0, (room - first) / (maxD - 1)) : 0;
  const Rx = (r: number) => first + (r - 1) * ringGapX;
  // Fit: the outermost ring's circumference must hold its nodes.
  const outerR = Rx(maxD);
  const need = outerCount * (nodeW + 12);
  if (need > Math.PI * 2 * outerR * 0.8) nodeW = Math.max(56, (Math.PI * 2 * outerR * 0.8) / outerCount - 12);
  const sy = Math.min(1, Math.max(0.62, 0.55 + outerCount * 0.03));
  const hOf = (id: string) => (wrap(by.get(id)!.label, (id === hub ? hubW : nodeW) - 16, 13, 2).length > 1 || by.get(id)!.note ? 48 : 36);
  const angle = new Map<string, number>();
  const pos = new Map<string, { x: number; y: number }>();
  const outerRy = Rx(maxD) * sy;
  const cy = PAD + outerRy + 30;
  pos.set(hub, { x: cx, y: cy });
  rings.forEach((ring, r) => {
    if (!r) return;
    const sorted = r === 1 ? ring : [...ring].sort((a, b) => (angle.get(parent.get(a) ?? '') ?? 0) - (angle.get(parent.get(b) ?? '') ?? 0));
    // Outer rings start next to the first child's parent so children sit near their parents.
    const first0 = r === 1 ? -Math.PI / 2 : (angle.get(parent.get(sorted[0]) ?? '') ?? 0) - Math.PI / Math.max(2, sorted.length);
    sorted.forEach((id, i) => {
      const a = first0 + (i / sorted.length) * Math.PI * 2;
      angle.set(id, a);
      const stagger = ring.length > 10 && i % 2 ? -22 : 0;
      pos.set(id, { x: cx + Math.cos(a) * (Rx(r) + stagger), y: cy + Math.sin(a) * (Rx(r) + stagger) * sy });
    });
  });
  const boxOf = (id: string) => { const p = pos.get(id)!; const w = id === hub ? hubW : nodeW, h = hOf(id); return { x: p.x - w / 2, y: p.y - h / 2, w, h }; };
  const H = cy + outerRy + 30 + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Network of ${nodes.length} nodes around ${by.get(hub)!.label}`}>
      <MarkerDefs pal={pal} ids={ids} />
      {!hubOnly && rings.slice(1).map((_, i) => <ellipse key={i} cx={cx} cy={cy} rx={Rx(i + 1)} ry={Rx(i + 1) * sy} fill="none" stroke={pal.grid} strokeWidth={1} />)}
      {edges.filter((e) => e.from !== e.to).map((e, i) => {
        const A = boxOf(e.from), B = boxOf(e.to);
        const a = boxEdge(A, B.x + B.w / 2, B.y + B.h / 2, 2), b = boxEdge(B, A.x + A.w / 2, A.y + A.h / 2, arrows ? 4 : 2);
        return (
          <g key={i}>
            <title>{`${by.get(e.from)!.label} — ${by.get(e.to)!.label}${e.label ? `: ${e.label}` : ''}`}</title>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={pal.ink2} strokeWidth={1.25} strokeDasharray={e.dashed ? '4 3' : undefined} markerEnd={arrows ? `url(#${ids.arrow})` : undefined} />
          </g>
        );
      })}
      {nodes.map((n) => {
        const b = boxOf(n.id);
        const focus = isFocus(n, data?.start) || n.id === hub;
        return <NodeBox key={n.id} pal={pal} x={b.x} y={b.y} w={b.w} h={b.h} label={n.label} sub={n.note} shape={shapeFor(n.kind, n.id === hub ? 'pill' : 'rect')} strong={focus} stroke={isFocus(n, data?.start) ? pal.accent : undefined} fill={n.id === hub ? pal.mutedFill : undefined} title={`${n.label}${n.kind ? ` (${n.kind})` : ''}${n.note ? ` — ${n.note}` : ''}`} />;
      })}
      {edges.filter((e) => e.label && e.from !== e.to).map((e, i) => {
        const A = boxOf(e.from), B = boxOf(e.to);
        const a = boxEdge(A, B.x + B.w / 2, B.y + B.h / 2, 2), b = boxEdge(B, A.x + A.w / 2, A.y + A.h / 2, 2);
        return <Halo key={`l${i}`} pal={pal} x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} text={e.label!} maxW={100} plate />;
      })}
    </Svg>
  );
}

// ── Event bus ────────────────────────────────────────────────────────────────
export function Bus({ data, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const { nodes, edges } = normGraph(data, 24);
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No services to draw" />;
  const kind = (n: GNode) => (n.kind ?? '').toLowerCase();
  const busNode = nodes.find((n) => /^(bus|broker|topic|queue|stream)$/.test(kind(n)));
  const others = nodes.filter((n) => n !== busNode);
  const outs = (id: string) => edges.filter((e) => e.from === id);
  const ins = (id: string) => edges.filter((e) => e.to === id);
  const role = (n: GNode) => {
    const k = kind(n);
    if (/producer|publisher|source/.test(k)) return 'p';
    if (/consumer|subscriber|sink|listener/.test(k)) return 'c';
    const o = outs(n.id).length, i = ins(n.id).length;
    return o && !i ? 'p' : i && !o ? 'c' : o >= i ? 'p' : 'c';
  };
  const prod = others.filter((n) => role(n) === 'p');
  const cons = others.filter((n) => role(n) === 'c');
  // Events each node publishes / subscribes to (edge labels; an unlabeled edge contributes nothing).
  const pubs = (n: GNode) => uniq(outs(n.id).map((e) => e.label).filter(Boolean) as string[]);
  const subs = (n: GNode) => uniq(ins(n.id).map((e) => e.label).filter(Boolean) as string[]);
  // Rows share one width; when a row cannot fit, the whole drawing widens and the SVG scales down.
  const perRow = Math.max(prod.length, cons.length, 1);
  const gapX = perRow > 6 ? 12 : 18;
  const boxW = Math.max(64, Math.min(160, (width - 2 * PAD - (perRow - 1) * gapX) / perRow));
  const W = Math.max(width, 2 * PAD + perRow * boxW + (perRow - 1) * gapX);
  const rowLayout = (list: GNode[]) => {
    const total = list.length * boxW + (list.length - 1) * gapX;
    const x0 = (W - total) / 2;
    return list.map((n, i) => ({ n, x: x0 + i * (boxW + gapX), w: boxW }));
  };
  const top = rowLayout(prod), bot = rowLayout(cons);
  const nh = (n: GNode, w: number) => (wrap(n.label, w - 16, 13, 2).length > 1 || n.note ? 48 : 38);
  const chipLines = (list: string[], w: number) => list.length ? wrap(list.join(' · '), w + 10, 11, 3).length : 0;
  const tapTop = Math.max(26, ...top.map((t) => chipLines(pubs(t.n), t.w) * 14 + 16));
  const tapBot = Math.max(26, ...bot.map((t) => chipLines(subs(t.n), t.w) * 14 + 16));
  const topH = Math.max(38, ...top.map((t) => nh(t.n, t.w)));
  const busY = PAD + (top.length ? topH + tapTop : 10);
  const busH = 30;
  const botY = busY + busH + (bot.length ? tapBot : 0);
  const botH = Math.max(38, ...bot.map((t) => nh(t.n, t.w)));
  const H = botY + (bot.length ? botH : 0) + PAD;
  const busLabel = busNode?.label ?? 'event bus';
  return (
    <Svg width={W} height={H} pal={pal} label={`Event bus with ${prod.length} producers and ${cons.length} consumers`}>
      <MarkerDefs pal={pal} ids={ids} />
      <g>
        <title>{busLabel}</title>
        <rect x={PAD} y={busY} width={W - 2 * PAD} height={busH} rx={busH / 2} fill={pal.mutedFill} stroke={pal.ink} strokeWidth={1.25} />
        <text x={PAD + 16} y={busY + busH / 2 + 4} fontSize={12} fontWeight={600} fill={pal.ink}>{busLabel}</text>
        <path d={`M${W - PAD - 40},${busY + busH / 2} l14,0 m-5,-4 l5,4 l-5,4`} fill="none" stroke={pal.ink2} strokeWidth={1.25} />
      </g>
      {top.map(({ n, x, w }) => {
        const h = nh(n, w), cxn = x + w / 2, y = PAD + topH - h;
        const ev = pubs(n);
        return (
          <g key={n.id}>
            <line x1={cxn} x2={cxn} y1={y + h + 2} y2={busY - 4} stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
            <NodeBox pal={pal} x={x} y={y} w={w} h={h} label={n.label} sub={n.note} strong={isFocus(n, data?.start)} stroke={isFocus(n, data?.start) ? pal.accent : undefined} title={`${n.label} publishes ${ev.join(', ') || '—'}`} />
            {ev.length > 0 && <Halo pal={pal} x={cxn} y={(y + h + busY) / 2} text={ev.join(' · ')} maxW={w + 10} lines={3} plate />}
          </g>
        );
      })}
      {bot.map(({ n, x, w }) => {
        const h = nh(n, w), cxn = x + w / 2;
        const ev = subs(n);
        return (
          <g key={n.id}>
            <line x1={cxn} x2={cxn} y1={busY + busH + 2} y2={botY - 4} stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
            <NodeBox pal={pal} x={x} y={botY} w={w} h={h} label={n.label} sub={n.note} strong={isFocus(n, data?.start)} stroke={isFocus(n, data?.start) ? pal.accent : undefined} title={`${n.label} consumes ${ev.join(', ') || '—'}`} />
            {ev.length > 0 && <Halo pal={pal} x={cxn} y={(busY + busH + botY) / 2} text={ev.join(' · ')} maxW={w + 10} lines={3} plate />}
          </g>
        );
      })}
    </Svg>
  );
}

