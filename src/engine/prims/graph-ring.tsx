// Loops: causal loop diagrams (variables as text, curved links with +/− polarity, R/B loop markers),
// feedback cycles (boxes on a ring joined by arcs) and control loops (forward path on top, feedback below).

import type { GraphData, GraphEdge } from '../shapes';
import type { PrimProps } from '../types';
import { textWidth, wrap } from '../theme';
import { Empty, MarkerDefs, NodeBox, PAD, Svg, nodeWidth, useMarkers } from './svg';
import { Halo, isFocus, normGraph, quadAt, quadTangent, rectToward, type GNode, type Pt } from './graph-common';

/** Order nodes by walking edges from the start (so a loop's members sit next to each other on the ring). */
function walkOrder(nodes: GNode[], edges: GraphEdge[], start?: string) {
  const out = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) if (e.from !== e.to) out.get(e.from)?.push(e.to);
  const seen = new Set<string>();
  const order: string[] = [];
  const visit = (u: string) => { if (seen.has(u)) return; seen.add(u); order.push(u); for (const v of out.get(u) ?? []) visit(v); };
  visit(start && out.has(start) ? start : nodes[0].id);
  for (const n of nodes) visit(n.id);
  return order;
}

export function Ring({ data, params, pal, width }: PrimProps<GraphData>) {
  const variant = (params.variant as string) ?? 'causal';
  if (variant === 'control') return <ControlLoop data={data} params={params} pal={pal} width={width} />;
  return variant === 'cycle' ? <Cycle data={data} params={params} pal={pal} width={width} /> : <Causal data={data} params={params} pal={pal} width={width} />;
}

// ── Causal loop diagram ──────────────────────────────────────────────────────
function Causal({ data, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const { nodes, edges, by } = normGraph(data, 16);
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No variables to draw" />;
  const order = walkOrder(nodes, edges, data?.start);
  const n = order.length;
  const labW = Math.min(130, Math.max(...order.map((id) => Math.min(130, textWidth(by.get(id)!.label, 13) + 4))));
  const rx = Math.max(90, Math.min(250, (width - 2 * PAD - labW) / 2 - 8));
  const ry = Math.max(80, Math.min(rx * 0.72, 40 + n * 22), n * 15);
  const cx = width / 2, cy = PAD + 24 + ry;
  const place = new Map<string, Pt & { w: number; h: number; lines: string[] }>();
  order.forEach((id, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const lines = wrap(by.get(id)!.label, labW, 13, 2);
    place.set(id, { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, w: Math.max(...lines.map((l) => textWidth(l, 13))) + 6, h: lines.length * 16 + 4, lines });
  });
  const centre = { x: cx, y: cy };
  const paths = edges.filter((e) => e.from !== e.to).map((e, k) => {
    const A = place.get(e.from)!, B = place.get(e.to)!;
    const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    // Bow to the left-normal of travel: clockwise links follow the ring outward; the return link of a pair bows inward.
    const nrm = { x: dy / len, y: -dx / len };
    const bow = Math.max(24, len * 0.28);
    const c = { x: mid.x + nrm.x * bow, y: mid.y + nrm.y * bow };
    const p0 = rectToward(A, A.w, A.h, c, 3), p1 = rectToward(B, B.w, B.h, c, 6);
    const signAt = quadAt(p0, c, p1, 0.82), tan = quadTangent(p0, c, p1, 0.82);
    const side = { x: -tan.y, y: tan.x };
    const toC = (signAt.x + side.x - centre.x) ** 2 + (signAt.y + side.y - centre.y) ** 2 > (signAt.x - side.x - centre.x) ** 2 + (signAt.y - side.y - centre.y) ** 2 ? 1 : -1;
    const sign = { x: signAt.x + side.x * 11 * toC, y: signAt.y + side.y * 11 * toC };
    const mid5 = quadAt(p0, c, p1, 0.5), tan5 = quadTangent(p0, c, p1, 0.5);
    return { e, k, d: `M${p0.x},${p0.y} Q${c.x},${c.y} ${p1.x},${p1.y}`, sign, mid5, tan5 };
  });
  const loops = data?.loops ?? [];
  // +1 when the left-normal of the tangent points away from the centre.
  const outSide = (m: Pt, t: Pt) => ((-t.y) * (m.x - cx) + t.x * (m.y - cy) > 0 ? 1 : -1);
  const H = cy + ry + 28 + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Causal loop diagram of ${n} variables`}>
      <MarkerDefs pal={pal} ids={ids} />
      {paths.map(({ e, k, d, sign, mid5, tan5 }) => (
        <g key={k}>
          <title>{`${by.get(e.from)!.label} ${e.sign === '-' ? '↓ opposite' : '↑ same'} → ${by.get(e.to)!.label}${e.label ? `: ${e.label}` : ''}`}</title>
          <path d={d} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
          {e.dashed && [-4, 4].map((o) => (
            <line key={o} x1={mid5.x + tan5.x * o - tan5.y * 7} y1={mid5.y + tan5.y * o + tan5.x * 7} x2={mid5.x + tan5.x * o + tan5.y * 7} y2={mid5.y + tan5.y * o - tan5.x * 7} stroke={pal.ink2} strokeWidth={1.5} />
          ))}
          {e.sign && <Halo pal={pal} x={sign.x} y={sign.y} text={e.sign === '-' ? '−' : '+'} size={15} muted={false} bold />}
          {e.label && <Halo pal={pal} x={mid5.x - tan5.y * 14 * outSide(mid5, tan5)} y={mid5.y + tan5.x * 14 * outSide(mid5, tan5)} text={e.label} maxW={100} plate />}
        </g>
      ))}
      {order.map((id) => {
        const P = place.get(id)!;
        const g = by.get(id)!;
        const focus = isFocus(g, data?.start);
        return (
          <g key={id}>
            <title>{`${g.label}${g.note ? ` — ${g.note}` : ''}`}</title>
            <text x={P.x} y={P.y - ((P.lines.length - 1) * 16) / 2 + 5} fontSize={13} textAnchor="middle" fill={pal.ink} fontWeight={focus ? 700 : 500} stroke={pal.surface} strokeWidth={5} paintOrder="stroke" strokeLinejoin="round">
              {P.lines.map((l, i) => <tspan key={i} x={P.x} dy={i ? 16 : 0}>{l}</tspan>)}
            </text>
            {focus && <line x1={P.x - P.w / 2 + 3} x2={P.x + P.w / 2 - 3} y1={P.y + P.h / 2 + 1} y2={P.y + P.h / 2 + 1} stroke={pal.accent} strokeWidth={2} />}
          </g>
        );
      })}
      {loops.slice(0, 3).map((l, i) => {
        const k = Math.min(loops.length, 3);
        const x = cx + (i - (k - 1) / 2) * Math.min(150, (rx * 1.3) / Math.max(1, k - 1 || 1));
        return <LoopMark key={i} pal={pal} x={x} y={cy - 6} type={l.type} label={l.label} arrowId={ids.arrow} />;
      })}
    </Svg>
  );
}

function LoopMark({ pal, x, y, type, label, arrowId }: { pal: PrimProps['pal']; x: number; y: number; type: 'R' | 'B'; label: string; arrowId: string }) {
  const r = 17;
  // A 300° arc (clockwise for reinforcing, counter-clockwise for balancing).
  const cw = type === 'R';
  const a0 = -Math.PI / 2 + (cw ? 0.5 : -0.5), a1 = a0 + (cw ? 1 : -1) * (Math.PI * 2 - 1.1);
  const p0 = { x: x + Math.cos(a0) * r, y: y + Math.sin(a0) * r }, p1 = { x: x + Math.cos(a1) * r, y: y + Math.sin(a1) * r };
  return (
    <g>
      <title>{`${type === 'R' ? 'Reinforcing' : 'Balancing'} loop: ${label}`}</title>
      <path d={`M${p0.x},${p0.y} A${r},${r} 0 1 ${cw ? 1 : 0} ${p1.x},${p1.y}`} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${arrowId})`} />
      <text x={x} y={y + 5} fontSize={14} fontWeight={700} textAnchor="middle" fill={pal.ink}>{type}</text>
      <Halo pal={pal} x={x} y={y + r + 16} text={label} maxW={120} />
    </g>
  );
}

// ── Feedback cycle: boxes on a circle, consecutive arcs ──────────────────────
function Cycle({ data, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const { nodes, edges, by } = normGraph(data, 12);
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No steps to draw" />;
  const order = walkOrder(nodes, edges, data?.start);
  const n = order.length;
  const nodeW = Math.min(150, Math.max(...order.map((id) => nodeWidth(by.get(id)!.label, 80, 150))));
  const hasLabels = edges.some((e) => e.label);
  const side = Math.max(nodeW / 2, hasLabels ? 100 : 0);
  const R = Math.max(80, Math.min(190, (width - 2 * PAD) / 2 - side - 6, Math.max(nodeW + 24, 60 + n * 20)));
  const cx = width / 2, cy = PAD + 30 + R;
  const ang = new Map(order.map((id, i) => [id, (i / n) * Math.PI * 2 - Math.PI / 2]));
  const pos = (id: string) => ({ x: cx + Math.cos(ang.get(id)!) * R, y: cy + Math.sin(ang.get(id)!) * R });
  const hOf = (id: string) => (wrap(by.get(id)!.label, nodeW - 16, 13, 2).length > 1 ? 50 : 38);
  const clear = (id: string) => Math.asin(Math.min(0.95, (Math.hypot(nodeW / 2, hOf(id) / 2) * 0.78 + 8) / R));
  const arcs = edges.filter((e) => e.from !== e.to).map((e, k) => {
    const a = ang.get(e.from)!, b0 = ang.get(e.to)!;
    let b = b0;
    while (b <= a) b += Math.PI * 2;
    const s = a + clear(e.from), t = b - clear(e.to);
    if (t <= s || b - a > Math.PI * 1.5) {
      // Not a neighbour: a chord through the inside.
      const A = pos(e.from), B = pos(e.to);
      const p0 = rectToward(A, nodeW, hOf(e.from), B, 3), p1 = rectToward(B, nodeW, hOf(e.to), A, 6);
      return { e, k, d: `M${p0.x},${p0.y} L${p1.x},${p1.y}`, lab: { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }, anchor: 'middle' as const };
    }
    const P = { x: cx + Math.cos(s) * R, y: cy + Math.sin(s) * R }, Q = { x: cx + Math.cos(t) * R, y: cy + Math.sin(t) * R };
    const m = (s + t) / 2;
    const lab = { x: cx + Math.cos(m) * (R + 12), y: cy + Math.sin(m) * (R + 12) };
    const anchor = Math.cos(m) > 0.3 ? 'start' as const : Math.cos(m) < -0.3 ? 'end' as const : 'middle' as const;
    return { e, k, d: `M${P.x},${P.y} A${R},${R} 0 ${t - s > Math.PI ? 1 : 0} 1 ${Q.x},${Q.y}`, lab: { x: lab.x, y: lab.y + (Math.sin(m) > 0.3 ? 8 : Math.sin(m) < -0.3 ? -6 : 0) }, anchor };
  });
  const centre = data?.loops?.[0]?.label;
  const H = cy + R + 30 + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Cycle of ${n} steps`}>
      <MarkerDefs pal={pal} ids={ids} />
      {arcs.map(({ e, k, d }) => <g key={k}><title>{`${by.get(e.from)!.label} → ${by.get(e.to)!.label}${e.label ? `: ${e.label}` : ''}`}</title><path d={d} fill="none" stroke={pal.ink2} strokeWidth={1.5} strokeDasharray={e.dashed ? '4 3' : undefined} markerEnd={`url(#${ids.arrow})`} /></g>)}
      {arcs.map(({ e, k, lab, anchor }) => (e.label ? <Halo key={`l${k}`} pal={pal} x={lab.x} y={lab.y} text={e.label} maxW={side - 14} anchor={anchor} /> : null))}
      {order.map((id, i) => {
        const P = pos(id), g = by.get(id)!, h = hOf(id);
        const focus = isFocus(g, data?.start);
        return (
          <g key={id}>
            <NodeBox pal={pal} x={P.x - nodeW / 2} y={P.y - h / 2} w={nodeW} h={h} label={g.label} shape="pill" strong={focus} stroke={focus ? pal.accent : undefined} title={`${i + 1}. ${g.label}${g.note ? ` — ${g.note}` : ''}`} />
          </g>
        );
      })}
      {centre && <Halo pal={pal} x={cx} y={cy} text={centre} size={13} maxW={Math.max(80, R * 1.1)} lines={3} muted={false} bold />}
    </Svg>
  );
}

// ── Control loop: forward path on top, feedback path underneath ──────────────
function ControlLoop({ data, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const { nodes, edges, by } = normGraph(data, 12);
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No loop to draw" />;
  // Find the loop: walk from the start (or the first node fed from outside the loop) until an edge returns.
  const out = new Map<string, GraphEdge[]>(nodes.map((n) => [n.id, []]));
  for (const e of edges) if (e.from !== e.to) out.get(e.from)!.push(e);
  let cycle: string[] = [];
  const dfs = (u: string, path: string[]): boolean => {
    for (const e of out.get(u)!) {
      const i = path.indexOf(e.to);
      if (i >= 0) { cycle = path.slice(i); return true; }
      if (dfs(e.to, [...path, e.to])) return true;
    }
    return false;
  };
  for (const s of [data?.start, ...nodes.map((n) => n.id)]) { if (s && by.has(s) && dfs(s, [s])) break; }
  if (!cycle.length) cycle = nodes.map((n) => n.id);
  // Rotate so the loop starts at the node fed from outside (the comparator), if any.
  const inCycle = new Set(cycle);
  const fedIdx = cycle.findIndex((id) => edges.some((e) => e.to === id && !inCycle.has(e.from)));
  if (fedIdx > 0) cycle = [...cycle.slice(fedIdx), ...cycle.slice(0, fedIdx)];
  const topN = cycle.length - Math.floor(cycle.length / 3);
  const topRow = cycle.slice(0, topN), botRow = cycle.slice(topN).reverse();
  const inputs = nodes.filter((n) => !inCycle.has(n.id) && edges.some((e) => e.from === n.id && inCycle.has(e.to)));
  const outputs = nodes.filter((n) => !inCycle.has(n.id) && !inputs.includes(n) && edges.some((e) => e.to === n.id && inCycle.has(e.from)));
  const leftIn = inputs.filter((n) => edges.some((e) => e.from === n.id && e.to === topRow[0]));
  const aboveIn = inputs.filter((n) => !leftIn.includes(n));
  const sideW = (list: GNode[]) => (list.length ? Math.min(110, Math.max(...list.map((n) => textWidth(n.label, 12))) + 30) : 0);
  const lw = sideW(leftIn), rw = sideW(outputs);
  const avail = width - 2 * PAD - lw - rw;
  const topLabels = topRow.slice(0, -1).map((id, i) => edges.find((e) => e.from === id && e.to === topRow[i + 1])?.label ?? '');
  const gap = Math.max(44, Math.min(130, Math.max(0, ...topLabels.map((l) => textWidth(l, 11))) + 20));
  const nodeW = Math.max(70, Math.min(150, (avail - (topRow.length - 1) * gap) / topRow.length));
  const h = 46;
  const topY = PAD + (aboveIn.length ? 56 : 8) + (edges.some((e) => e.label) ? 10 : 0);
  const botY = topY + h + 70;
  const rowX = (i: number, count: number) => PAD + lw + (avail - (count * nodeW + (count - 1) * gap)) / 2 + i * (nodeW + gap);
  const P = new Map<string, { x: number; y: number }>();
  topRow.forEach((id, i) => P.set(id, { x: rowX(i, topRow.length), y: topY }));
  const x0 = P.get(topRow[0])!.x, x1 = P.get(topRow[topRow.length - 1])!.x;
  botRow.forEach((id, i) => {
    const count = botRow.length;
    const x = count === 1 ? (x0 + x1) / 2 + (topRow.length > 2 ? nodeW / 2 : 0) : x0 + nodeW / 2 + ((x1 - x0) * (count - i)) / (count + 1);
    P.set(id, { x, y: botY });
  });
  // The comparator (Σ) is drawn as a circle when its label is short.
  const cmpId = topRow[0];
  const isCmp = (id: string) => id === cmpId && fedIdx >= 0 && textWidth(by.get(id)!.label, 13) < 30;
  const W = width;
  const H = botY + h + PAD + 10;
  const cen = (id: string) => ({ x: P.get(id)!.x + nodeW / 2, y: P.get(id)!.y + h / 2 });
  const segs: { d: string; e: GraphEdge; lab?: Pt; signAt?: Pt }[] = [];
  const edgeOf = (a: string, b: string) => edges.find((e) => e.from === a && e.to === b) ?? { from: a, to: b };
  for (let i = 0; i < topRow.length - 1; i++) {
    const a = cen(topRow[i]), b = cen(topRow[i + 1]);
    const ax = a.x + (isCmp(topRow[i]) ? 18 : nodeW / 2), bx = b.x - (isCmp(topRow[i + 1]) ? 18 : nodeW / 2) - 4;
    segs.push({ d: `M${ax},${a.y} L${bx},${b.y}`, e: edgeOf(topRow[i], topRow[i + 1]), lab: { x: (ax + bx) / 2, y: a.y - 14 } });
  }
  const last = topRow[topRow.length - 1];
  if (botRow.length) {
    const a = cen(last), b = cen(botRow[0]);
    segs.push({ d: `M${a.x},${a.y + h / 2} L${a.x},${(a.y + b.y) / 2} L${b.x},${(a.y + b.y) / 2} L${b.x},${b.y - h / 2 - 4}`, e: edgeOf(last, botRow[0]), lab: { x: a.x + 6, y: (a.y + b.y) / 2 - 12 } });
    for (let i = 0; i < botRow.length - 1; i++) {
      const p = cen(botRow[i]), q = cen(botRow[i + 1]);
      segs.push({ d: `M${p.x - nodeW / 2},${p.y} L${q.x + nodeW / 2 + 4},${q.y}`, e: edgeOf(botRow[i], botRow[i + 1]), lab: { x: (p.x + q.x) / 2, y: p.y - 14 } });
    }
    const z = cen(botRow[botRow.length - 1]), c = cen(cmpId);
    const r = isCmp(cmpId) ? 18 : h / 2;
    segs.push({ d: `M${z.x - nodeW / 2},${z.y} L${c.x},${z.y} L${c.x},${c.y + r + 4}`, e: edgeOf(botRow[botRow.length - 1], cmpId), lab: { x: (z.x - nodeW / 2 + c.x) / 2, y: z.y - 14 }, signAt: { x: c.x - 12, y: c.y + r + 12 } });
  } else {
    const a = cen(last), c = cen(cmpId);
    const yb = a.y + h / 2 + 34;
    segs.push({ d: `M${a.x},${a.y + h / 2} L${a.x},${yb} L${c.x},${yb} L${c.x},${c.y + h / 2 + 4}`, e: edgeOf(last, cmpId), lab: { x: (a.x + c.x) / 2, y: yb - 12 }, signAt: { x: c.x - 12, y: c.y + h / 2 + 12 } });
  }
  for (const n of leftIn) {
    const c = cen(cmpId), r = isCmp(cmpId) ? 18 : nodeW / 2;
    const e = edges.find((x) => x.from === n.id && x.to === cmpId)!;
    segs.push({ d: `M${PAD + lw - 26},${c.y} L${c.x - r - 4},${c.y}`, e, signAt: { x: c.x - r - 10, y: c.y - 10 } });
  }
  aboveIn.forEach((n) => {
    const target = edges.find((x) => x.from === n.id && inCycle.has(x.to))!;
    const c = cen(target.to);
    segs.push({ d: `M${c.x},${PAD + 22} L${c.x},${c.y - h / 2 - 4}`, e: target });
  });
  outputs.forEach((n) => {
    const src = edges.find((x) => x.to === n.id && inCycle.has(x.from))!;
    const c = cen(src.from);
    segs.push({ d: `M${c.x + nodeW / 2},${c.y} L${W - PAD - rw + 26},${c.y}`, e: src });
  });
  return (
    <Svg width={W} height={H} pal={pal} label={`Control loop with ${cycle.length} stages`}>
      <MarkerDefs pal={pal} ids={ids} />
      {segs.map(({ d, e }, i) => <g key={i}><title>{`${by.get(e.from)?.label ?? e.from} → ${by.get(e.to)?.label ?? e.to}${e.label ? `: ${e.label}` : ''}`}</title><path d={d} fill="none" stroke={pal.ink2} strokeWidth={1.25} strokeLinejoin="round" strokeDasharray={e.dashed ? '4 3' : undefined} markerEnd={`url(#${ids.arrow})`} /></g>)}
      {[...P.keys()].map((id) => {
        const g = by.get(id)!, p = P.get(id)!;
        const focus = isFocus(g, undefined);
        if (isCmp(id)) {
          const c = cen(id);
          return <g key={id}><title>{g.label}</title><circle cx={c.x} cy={c.y} r={18} fill={pal.surface} stroke={pal.ink} strokeWidth={1.25} /><text x={c.x} y={c.y + 5} fontSize={14} textAnchor="middle" fill={pal.ink}>{g.label}</text></g>;
        }
        return <NodeBox key={id} pal={pal} x={p.x} y={p.y} w={nodeW} h={h} label={g.label} sub={g.note} strong={focus} stroke={focus ? pal.accent : undefined} title={`${g.label}${g.note ? ` — ${g.note}` : ''}`} />;
      })}
      {leftIn.map((n) => <Halo key={n.id} pal={pal} x={PAD + lw - 30} y={cen(cmpId).y} text={n.label} anchor="end" maxW={lw - 30} muted={false} size={12} />)}
      {aboveIn.map((n) => { const t = edges.find((x) => x.from === n.id && inCycle.has(x.to))!; return <Halo key={n.id} pal={pal} x={cen(t.to).x} y={PAD + 12} text={n.label} maxW={150} lines={1} muted={false} size={12} />; })}
      {outputs.map((n) => { const s = edges.find((x) => x.to === n.id && inCycle.has(x.from))!; return <Halo key={n.id} pal={pal} x={W - PAD - rw + 30} y={cen(s.from).y} text={n.label} anchor="start" maxW={rw - 30} muted={false} size={12} />; })}
      {segs.map(({ e, lab }, i) => (e.label && lab ? <Halo key={`l${i}`} pal={pal} x={lab.x} y={lab.y} text={e.label} maxW={Math.max(60, gap - 8)} plate /> : null))}
      {segs.map(({ e, signAt }, i) => (e.sign && signAt ? <Halo key={`s${i}`} pal={pal} x={signAt.x} y={signAt.y} text={e.sign === '-' ? '−' : '+'} size={14} muted={false} bold /> : null))}
    </Svg>
  );
}

