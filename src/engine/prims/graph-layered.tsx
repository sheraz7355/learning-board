// Layered node-link diagrams (state machines, DAGs, pipelines, concept maps, stock-and-flow).
// A small deterministic Sugiyama: DFS back-edge breaking → longest-path layers → dummy nodes for long edges →
// barycenter ordering sweeps → neighbour-pulled coordinates. Back edges route around the outside, self-loops
// sit above their node, edge labels sit on a surface plate. A left→right graph that cannot fit the width
// turns top→bottom by itself.

import { curveBumpX, curveBumpY, line } from 'd3-shape';
import type { GraphData, GraphEdge } from '../shapes';
import type { PrimProps } from '../types';
import { textWidth, wrap } from '../theme';
import { Empty, MarkerDefs, NodeBox, PAD, Svg, nodeWidth, useMarkers } from './svg';
import { Halo, cloudPath, haloSize, isFinal, isFocus, normGraph, shapeFor, type GNode, type NodeShape, type Pt } from './graph-common';

type Dir = 'LR' | 'TB';
type LN = { id: string; dummy: boolean; layer: number; w: number; h: number; x: number; y: number; node?: GNode };
type Chain = { edge: GraphEdge; ids: string[]; back: boolean; self: boolean; index: number };

export type LayeredParams = { dir?: Dir; variant?: 'state' | 'dag' | 'pipeline' | 'concept' | 'stock'; nodeShape?: NodeShape; strictDir?: boolean };

const LABEL_LINES = 3;

/** Pure layout. Exported for tests. */
export function layout(nodes: GNode[], edges: GraphEdge[], opts: { dir: Dir; width: number; start?: string; sizeOf: (n: GNode, maxW: number) => { w: number; h: number } }) {
  const ids = nodes.map((n) => n.id);
  const out = new Map<string, string[]>(ids.map((i) => [i, []]));
  const indeg = new Map<string, number>(ids.map((i) => [i, 0]));
  edges.forEach((e) => { if (e.from !== e.to) { out.get(e.from)!.push(e.to); indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1); } });

  // 1. DFS from the start, then sources, then the rest; an edge to a node on the stack is a back edge.
  const state = new Map<string, number>();
  const disc: string[] = [];
  const backSet = new Set<string>();
  const visit = (u: string) => {
    state.set(u, 1); disc.push(u);
    for (const v of out.get(u) ?? []) {
      const s = state.get(v) ?? 0;
      if (s === 1) backSet.add(`${u}>${v}`);
      else if (s === 0) visit(v);
    }
    state.set(u, 2);
  };
  const roots = [...(opts.start && out.has(opts.start) ? [opts.start] : []), ...ids.filter((i) => !indeg.get(i)), ...ids];
  for (const r of roots) if (!state.get(r)) visit(r);

  // 2. Longest-path layering on the DAG (back edges reversed).
  const dagPred = new Map<string, string[]>(ids.map((i) => [i, []]));
  const dagSucc = new Map<string, string[]>(ids.map((i) => [i, []]));
  for (const e of edges) {
    if (e.from === e.to) continue;
    const back = backSet.has(`${e.from}>${e.to}`);
    const [a, b] = back ? [e.to, e.from] : [e.from, e.to];
    if (!dagSucc.get(a)!.includes(b)) { dagSucc.get(a)!.push(b); dagPred.get(b)!.push(a); }
  }
  const layer = new Map<string, number>();
  const pending = new Map(ids.map((i) => [i, dagPred.get(i)!.length]));
  const queue = ids.filter((i) => !pending.get(i));
  const topo: string[] = [];
  while (queue.length) {
    const u = queue.shift()!;
    topo.push(u);
    for (const v of dagSucc.get(u)!) {
      layer.set(v, Math.max(layer.get(v) ?? 0, (layer.get(u) ?? 0) + 1));
      pending.set(v, pending.get(v)! - 1);
      if (!pending.get(v)) queue.push(v);
    }
  }
  for (const i of ids) if (!layer.has(i)) layer.set(i, 0);
  // Tighten sources toward their successors (a lone input sits next to what it feeds).
  for (const u of [...topo].reverse()) {
    const succ = dagSucc.get(u)!;
    if (!dagPred.get(u)!.length && succ.length) layer.set(u, Math.min(...succ.map((s) => layer.get(s)!)) - 1);
  }
  const minL = Math.min(...ids.map((i) => layer.get(i)!));
  for (const i of ids) layer.set(i, layer.get(i)! - minL);

  // 3. Dummy nodes along long edges.
  const lns = new Map<string, LN>();
  for (const n of nodes) lns.set(n.id, { id: n.id, dummy: false, layer: layer.get(n.id)!, w: 0, h: 0, x: 0, y: 0, node: n });
  const chains: Chain[] = [];
  const adjDown = new Map<string, string[]>(), adjUp = new Map<string, string[]>();
  const link = (a: string, b: string) => { (adjDown.get(a) ?? adjDown.set(a, []).get(a)!).push(b); (adjUp.get(b) ?? adjUp.set(b, []).get(b)!).push(a); };
  edges.forEach((e, index) => {
    if (e.from === e.to) { chains.push({ edge: e, ids: [e.from], back: false, self: true, index }); return; }
    const back = backSet.has(`${e.from}>${e.to}`);
    const [a, b] = back ? [e.to, e.from] : [e.from, e.to];
    const la = layer.get(a)!, lb = layer.get(b)!;
    const chain = [a];
    if (!back) for (let l = la + 1; l < lb; l++) {
      const id = `~${index}-${l}`;
      lns.set(id, { id, dummy: true, layer: l, w: 0, h: 0, x: 0, y: 0 });
      chain.push(id);
    }
    chain.push(b);
    if (!back) for (let i = 1; i < chain.length; i++) link(chain[i - 1], chain[i]);
    else link(a, b);
    chains.push({ edge: e, ids: back ? [e.from, e.to] : chain, back, self: false, index });
  });

  // 4. Ordering: discovery order, then barycenter sweeps.
  const L = Math.max(...[...lns.values()].map((n) => n.layer)) + 1;
  const layers: string[][] = Array.from({ length: L }, () => []);
  const rank = new Map(disc.map((id, i) => [id, i]));
  const dummyRank = (id: string) => 1e3 + Number(id.slice(1).split('-')[0]);
  [...lns.values()].sort((a, b) => (rank.get(a.id) ?? dummyRank(a.id)) - (rank.get(b.id) ?? dummyRank(b.id))).forEach((n) => layers[n.layer].push(n.id));
  const pos = () => new Map(layers.flatMap((ls) => ls.map((id, i) => [id, i] as const)));
  for (let it = 0; it < 6; it++) {
    const down = it % 2 === 0;
    const range = down ? [...Array(L).keys()].slice(1) : [...Array(L).keys()].reverse().slice(1);
    for (const l of range) {
      const p = pos();
      const nb = down ? adjUp : adjDown;
      const bary = new Map(layers[l].map((id, i) => {
        const ns = (nb.get(id) ?? []).map((n) => p.get(n)!).filter((v) => v !== undefined);
        return [id, ns.length ? ns.reduce((s, v) => s + v, 0) / ns.length : i] as const;
      }));
      layers[l] = [...layers[l]].sort((a, b) => bary.get(a)! - bary.get(b)!);
    }
  }

  // 5. Sizes. LR: columns are layers; TB: rows are layers.
  const avail = opts.width - 2 * PAD;
  const realIn = (l: number) => layers[l].filter((id) => !lns.get(id)!.dummy).length;
  const maxPer = Math.max(...layers.map((_, l) => realIn(l)));
  const hasLabels = chains.some((c) => !c.back && !c.self && c.edge.label);
  const crossGap = opts.dir === 'LR' ? 22 : hasLabels ? 48 : 22;
  let maxW = opts.dir === 'LR' ? 170 : Math.min(170, Math.max(64, (avail - (maxPer - 1) * crossGap) / Math.max(1, maxPer)));
  const sizeAll = () => { for (const n of lns.values()) { if (n.dummy) { n.w = opts.dir === 'LR' ? 2 : 10; n.h = opts.dir === 'LR' ? 10 : 2; } else { const s = opts.sizeOf(n.node!, maxW); n.w = s.w; n.h = s.h; } } };
  sizeAll();
  const colSize = () => layers.map((ls) => Math.max(0, ...ls.map((id) => (opts.dir === 'LR' ? lns.get(id)!.w : lns.get(id)!.h))));

  // Labels sit on the first segment of an edge: each gap must hold the widest label starting in it.
  let labelCap = opts.dir === 'LR' ? 130 : 100;
  const fitGaps = () => {
    const need = Array.from({ length: Math.max(0, L - 1) }, () => 0);
    for (const c of chains) if (!c.back && !c.self && c.edge.label) {
      const l = lns.get(c.ids[0])!.layer;
      const s = haloSize(c.edge.label, labelCap, 11, LABEL_LINES);
      need[l] = Math.max(need[l], opts.dir === 'LR' ? s.w : s.h);
    }
    return need.map((g) => (opts.dir === 'LR' ? Math.max(48, g ? g + 26 : 0) : Math.max(52, g + 30)));
  };
  let gaps = fitGaps();
  if (opts.dir === 'LR' && L > 1) {
    for (let k = 0; k < 12; k++) {
      const nodesW = colSize().reduce((s, v) => s + v, 0);
      labelCap = Math.max(56, Math.min(130, (avail - nodesW) / (L - 1) - 26));
      gaps = fitGaps();
      if (nodesW + gaps.reduce((s, v) => s + v, 0) <= avail || maxW <= 84) break;
      maxW -= 12; sizeAll();
    }
  }

  // 6. Coordinates: main axis from layer sizes; cross axis packed in order, pulled toward neighbours.
  const cs = colSize();
  const main: number[] = [];
  let acc = 0;
  cs.forEach((s, l) => { main.push(acc); acc += s + (gaps[l] ?? 0); });
  const cross = (n: LN) => (opts.dir === 'LR' ? n.h : n.w);
  const crossC = new Map<string, number>();
  const pack = (l: number, want?: Map<string, number>) => {
    const ls = layers[l];
    let prev = -Infinity;
    const placed = ls.map((id) => {
      const n = lns.get(id)!;
      const half = cross(n) / 2;
      const c = Math.max(want?.get(id) ?? 0, prev + half);
      prev = c + half + (n.dummy ? 6 : crossGap);
      return c;
    });
    // Shift the block back so its mean matches the targets' mean (keeps it centred on its neighbours).
    const sh = want ? ls.reduce((s, id) => s + (want.get(id) ?? 0), 0) / ls.length - placed.reduce((s, v) => s + v, 0) / placed.length : 0;
    ls.forEach((id, i) => crossC.set(id, placed[i] + sh));
  };
  layers.forEach((_, l) => pack(l));
  const span = (l: number) => { const ls = layers[l]; const a = lns.get(ls[0])!, b = lns.get(ls[ls.length - 1])!; return [crossC.get(a.id)! - cross(a) / 2, crossC.get(b.id)! + cross(b) / 2]; };
  const widest = Math.max(...layers.map((_, l) => span(l)[1] - span(l)[0]));
  layers.forEach((ls, l) => { const [a, b] = span(l); const sh = (widest - (b - a)) / 2 - a; ls.forEach((id) => crossC.set(id, crossC.get(id)! + sh)); });
  for (let it = 0; it < 4; it++) {
    const range = it % 2 === 0 ? [...Array(L).keys()] : [...Array(L).keys()].reverse();
    for (const l of range) {
      const want = new Map<string, number>();
      for (const id of layers[l]) {
        const ns = [...(adjUp.get(id) ?? []), ...(adjDown.get(id) ?? [])];
        want.set(id, ns.length ? ns.reduce((s, n) => s + crossC.get(n)!, 0) / ns.length : crossC.get(id)!);
      }
      pack(l, want);
    }
  }
  const minC = Math.min(...[...lns.values()].map((n) => crossC.get(n.id)! - cross(n) / 2));
  const maxC = Math.max(...[...lns.values()].map((n) => crossC.get(n.id)! + cross(n) / 2));
  // Centre horizontally in the available width.
  const extentX = opts.dir === 'LR' ? acc - (gaps[L - 1] ?? 0) : maxC - minC;
  const offX = PAD + Math.max(0, (avail - extentX) / 2);
  for (const n of lns.values()) {
    const c = crossC.get(n.id)! - minC;
    const m = main[n.layer] + ((opts.dir === 'LR' ? cs[n.layer] - n.w : cs[n.layer] - n.h) / 2);
    if (opts.dir === 'LR') { n.x = offX + m; n.y = c - n.h / 2; } else { n.y = m; n.x = offX + c - n.w / 2; }
  }
  return { lns, chains, layers, L, labelCap, fits: offX + extentX <= opts.width - PAD + 1 };
}

const AUX = /^(aux|auxiliary|variable|param|parameter|info)$/;

export function Layered({ data, params, pal, width }: PrimProps<GraphData>) {
  const ids = useMarkers();
  const p = params as LayeredParams;
  const variant = p.variant ?? 'dag';
  const { nodes: allNodes, edges: allEdges } = normGraph(data);
  if (!allNodes.length) return <Empty pal={pal} width={width} msg="No nodes to draw" />;
  const start = data?.start;
  const kindOf = (n?: { kind?: string }) => (n?.kind ?? '').toLowerCase();
  // Stock-and-flow: auxiliary variables stay out of the layering and point at the valve they regulate.
  const isAux = (n: GNode) => variant === 'stock' && AUX.test(kindOf(n));
  const auxIds = new Set(allNodes.filter(isAux).map((n) => n.id));
  const nodes = allNodes.filter((n) => !auxIds.has(n.id));
  const edges = allEdges.filter((e) => !auxIds.has(e.from) && !auxIds.has(e.to));
  const auxEdges = allEdges.filter((e) => auxIds.has(e.from) || auxIds.has(e.to));
  const defShape: NodeShape = p.nodeShape ?? (variant === 'state' || variant === 'concept' ? 'pill' : 'rect');
  const sizeOf = (n: GNode, maxW: number) => {
    if (variant === 'stock' && kindOf(n) === 'cloud') return { w: 52, h: 32 };
    const shape = shapeFor(n.kind, defShape);
    const want = Math.max(nodeWidth(n.label, 64, 180), n.note ? Math.min(200, textWidth(n.note, 11) + 26) : 0, kindOf(n) === 'stock' ? 130 : 0);
    const w = Math.min(maxW, want + (shape === 'diamond' ? 36 : 0));
    const lines = wrap(n.label, w - 16 - (shape === 'diamond' ? 30 : 0), 13, 2).length;
    const h = (shape === 'diamond' ? 56 : lines > 1 || n.note ? 50 : 38) + (shape === 'cylinder' ? 10 : 0) + (kindOf(n) === 'stock' ? 8 : 0);
    return { w, h };
  };
  if (!nodes.length) return <Empty pal={pal} width={width} msg="No nodes to draw" />;
  let dir: Dir = p.dir === 'TB' ? 'TB' : 'LR';
  let lay = layout(nodes, edges, { dir, width, start, sizeOf });
  if (dir === 'LR' && !lay.fits && !p.strictDir) { dir = 'TB'; lay = layout(nodes, edges, { dir, width, start, sizeOf }); }
  const { lns, chains, labelCap } = lay;
  const real = [...lns.values()].filter((n) => !n.dummy);

  // Margins for self-loops (above) and back edges (below / right).
  const selfs = chains.filter((c) => c.self);
  const backs = chains.filter((c) => c.back);
  const startDot = variant === 'state' && !!start && lns.has(start);
  const shiftY = PAD + (selfs.length && dir === 'LR' ? 44 : 0) + (startDot && dir === 'TB' ? 30 : 0);
  const shiftX = startDot && dir === 'LR' ? Math.max(0, 40 - (Math.min(...real.map((n) => n.x)) - PAD)) : 0;
  for (const n of lns.values()) { n.y += shiftY; n.x += shiftX; }

  const box = (id: string) => lns.get(id)!;
  const ctr = (n: LN): Pt => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
  // Ports: spread the forward edges leaving/entering each side by their partner's position.
  const portOff = new Map<string, number>();
  const spread = (key: (c: Chain) => string, other: (c: Chain) => LN) => {
    const groups = new Map<string, Chain[]>();
    for (const c of chains) if (!c.back && !c.self) { const k = key(c); (groups.get(k) ?? groups.set(k, []).get(k)!).push(c); }
    for (const [k, cs] of groups) {
      const sorted = [...cs].sort((a, b) => (dir === 'LR' ? other(a).y - other(b).y : other(a).x - other(b).x));
      const n = box(k.split('|')[0]);
      const room = (dir === 'LR' ? n.h : n.w) / 2 - 8;
      const step = Math.min(9, sorted.length > 1 ? (2 * room) / (sorted.length - 1) : 0);
      sorted.forEach((c, i) => portOff.set(`${k}|${c.index}`, (i - (sorted.length - 1) / 2) * step));
    }
  };
  spread((c) => `${c.ids[0]}|out`, (c) => box(c.ids[1]));
  spread((c) => `${c.ids[c.ids.length - 1]}|in`, (c) => box(c.ids[c.ids.length - 2]));

  const curve = line<Pt>().x((d) => d.x).y((d) => d.y).curve(dir === 'LR' ? curveBumpX : curveBumpY);
  type Drawn = { d: string; label?: Pt; c: Chain; valve?: Pt; end?: Pt; flow?: boolean };
  const drawn: Drawn[] = [];
  const stockish = (id: string) => /^(stock|cloud|flow)$/.test(kindOf(box(id).node));
  const bottom = Math.max(...real.map((n) => n.y + n.h));
  backs.forEach((c, k) => {
    const a = box(c.edge.from), b = box(c.edge.to);
    const l0 = Math.min(a.layer, b.layer), l1 = Math.max(a.layer, b.layer);
    const between = [...lns.values()].filter((n) => n.layer >= l0 && n.layer <= l1);
    if (dir === 'LR') {
      const dip = Math.max(...between.map((n) => n.y + n.h)) + 24 + k * 18;
      const p0 = { x: ctr(a).x, y: a.y + a.h + 2 }, p1 = { x: ctr(b).x, y: b.y + b.h + 4 };
      const e = dip + (dip - Math.max(p0.y, p1.y)) / 3;
      drawn.push({ d: `M${p0.x},${p0.y} C${p0.x},${e} ${p1.x},${e} ${p1.x},${p1.y}`, label: { x: (p0.x + p1.x) / 2, y: dip }, c });
    } else {
      const dip = Math.max(...between.map((n) => n.x + n.w)) + 24 + k * 18;
      const p0 = { x: a.x + a.w + 2, y: ctr(a).y }, p1 = { x: b.x + b.w + 4, y: ctr(b).y };
      const e = dip + (dip - Math.max(p0.x, p1.x)) / 3;
      drawn.push({ d: `M${p0.x},${p0.y} C${e},${p0.y} ${e},${p1.y} ${p1.x},${p1.y}`, label: { x: dip, y: (p0.y + p1.y) / 2 }, c });
    }
  });
  for (const c of chains) {
    if (c.back || c.self) continue;
    const a = box(c.ids[0]), b = box(c.ids[c.ids.length - 1]);
    const oo = portOff.get(`${a.id}|out|${c.index}`) ?? 0, io = portOff.get(`${b.id}|in|${c.index}`) ?? 0;
    const p0 = dir === 'LR' ? { x: a.x + a.w + 2, y: ctr(a).y + oo } : { x: ctr(a).x + oo, y: a.y + a.h + 2 };
    const p1 = dir === 'LR' ? { x: b.x - 4, y: ctr(b).y + io } : { x: ctr(b).x + io, y: b.y - 4 };
    const pts = [p0, ...c.ids.slice(1, -1).map((id) => ctr(box(id))), p1];
    const flow = variant === 'stock' && stockish(c.edge.from) && stockish(c.edge.to);
    const mi = Math.floor((pts.length - 1) / 2);
    drawn.push({
      d: curve(pts) ?? '', c, flow, end: p1,
      // LR: the middle of the first gap. TB: 3/4 along the first segment, where fanned-out edges have spread apart.
      label: dir === 'LR' ? { x: (p0.x + pts[1].x) / 2, y: (p0.y + pts[1].y) / 2 } : { x: p0.x + (pts[1].x - p0.x) * 0.844, y: p0.y + (pts[1].y - p0.y) * 0.703 },
      valve: { x: (pts[mi].x + pts[mi + 1].x) / 2, y: (pts[mi].y + pts[mi + 1].y) / 2 },
    });
  }
  // Labels: nudge colliding ones apart (away from each other along the cross axis).
  const labs = drawn.filter((d) => d.c.edge.label && d.label && !d.flow).map((d) => ({ d, ...haloSize(d.c.edge.label!, labelCap, 11, LABEL_LINES) }));
  labs.sort((a, b) => (dir === 'LR' ? a.d.label!.y - b.d.label!.y : a.d.label!.x - b.d.label!.x));
  for (let i = 1; i < labs.length; i++) for (let j = 0; j < i; j++) {
    const A = labs[j], B = labs[i];
    const a = A.d.label!, b = B.d.label!;
    if (Math.abs(a.x - b.x) < (A.w + B.w) / 2 + 6 && Math.abs(a.y - b.y) < (A.h + B.h) / 2 + 2) {
      if (dir === 'LR') b.y = a.y + (A.h + B.h) / 2 + 3;
      else { const half = ((A.w + B.w) / 2 + 8 - Math.abs(a.x - b.x)) / 2; a.x -= half; b.x += half; }
    }
  }

  // Auxiliary variables (stock-and-flow) sit under the valve they regulate.
  const auxPos = new Map<string, Pt>();
  const auxLinks: { from: Pt; to: Pt; e: GraphEdge }[] = [];
  const auxY = Math.max(bottom, ...drawn.filter((d) => d.flow && d.valve).map((d) => d.valve!.y + 34)) + 46;
  const auxNodes = allNodes.filter((n) => auxIds.has(n.id));
  auxNodes.forEach((n, i) => {
    const e = auxEdges.find((x) => x.from === n.id || x.to === n.id);
    const target = e ? (e.from === n.id ? e.to : e.from) : undefined;
    const flowD = target ? drawn.find((d) => d.flow && (d.c.edge.to === target || d.c.edge.from === target) && d.c.edge.to === target) ?? drawn.find((d) => d.flow && (d.c.edge.to === target || d.c.edge.from === target)) : undefined;
    const tp = flowD?.valve ? { x: flowD.valve.x, y: flowD.valve.y + 11 } : target && lns.has(target) ? { x: ctr(box(target)).x, y: box(target).y + box(target).h + 2 } : undefined;
    const x = tp?.x ?? PAD + 60 + i * 140;
    auxPos.set(n.id, { x, y: auxY });
    if (tp && e) auxLinks.push({ from: { x, y: auxY - 10 }, to: tp, e });
  });
  const maxX = Math.max(...[...lns.values()].map((n) => n.x + n.w), ...[...auxPos.values()].map((a) => a.x + 60));
  const maxY = Math.max(bottom, auxPos.size ? auxY + 14 : 0, ...drawn.filter((d) => d.flow && d.valve).map((d) => d.valve!.y + 34));
  const backExtent = backs.length ? 30 + backs.length * 18 : 0;
  const selfExtent = dir === 'TB' && selfs.length ? 30 + Math.max(...selfs.map((c) => (c.edge.label ? haloSize(c.edge.label, 120).w + 8 : 0))) : 0;
  const W = Math.max(width, maxX + PAD + (dir === 'TB' ? Math.max(backExtent, selfExtent) : 0));
  const H = maxY + PAD + (dir === 'LR' ? backExtent : 0);

  const focusEdge = (c: Chain) => !!start && variant !== 'state' && c.edge.from === start;
  const lineCol = pal.ink2;
  return (
    <Svg width={W} height={H} pal={pal} label={`Diagram of ${real.length + auxNodes.length} nodes and ${allEdges.length} connections`}>
      <MarkerDefs pal={pal} ids={ids} />
      {drawn.map(({ d, c, flow, valve, end }) => (
        <g key={`e${c.index}`}>
          <title>{`${box(c.edge.from).node?.label ?? c.edge.from} → ${box(c.edge.to).node?.label ?? c.edge.to}${c.edge.label ? `: ${c.edge.label}` : ''}`}</title>
          {flow ? (
            <>
              <path d={d} fill="none" stroke={lineCol} strokeWidth={7} />
              <path d={d} fill="none" stroke={pal.surface} strokeWidth={4} />
              {end && <line x1={dir === 'LR' ? end.x - 8 : end.x} y1={dir === 'LR' ? end.y : end.y - 8} x2={end.x} y2={end.y} stroke={lineCol} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />}
              {valve && <path d={dir === 'LR' ? `M${valve.x - 8},${valve.y - 9} L${valve.x + 8},${valve.y + 9} L${valve.x + 8},${valve.y - 9} L${valve.x - 8},${valve.y + 9} Z` : `M${valve.x - 9},${valve.y - 8} L${valve.x + 9},${valve.y + 8} L${valve.x - 9},${valve.y + 8} L${valve.x + 9},${valve.y - 8} Z`} fill={pal.surface} stroke={pal.ink} strokeWidth={1.25} strokeLinejoin="round" />}
            </>
          ) : (
            <path d={d} fill="none" stroke={focusEdge(c) ? pal.accent : lineCol} strokeWidth={focusEdge(c) ? 1.75 : 1.25} strokeDasharray={c.edge.dashed ? '4 3' : undefined} markerEnd={`url(#${focusEdge(c) ? ids.arrowAccent : ids.arrow})`} />
          )}
        </g>
      ))}
      {auxLinks.map(({ from, to, e }, i) => (
        <g key={`x${i}`}>
          <title>{`${e.from} → ${e.to}${e.label ? `: ${e.label}` : ''}`}</title>
          <path d={`M${from.x},${from.y} C${from.x},${(from.y + to.y) / 2} ${to.x},${(from.y + to.y) / 2} ${to.x},${to.y + 4}`} fill="none" stroke={lineCol} strokeWidth={1.1} strokeDasharray="4 3" markerEnd={`url(#${ids.arrow})`} />
          {e.label && <Halo pal={pal} x={(from.x + to.x) / 2 + 8} y={(from.y + to.y) / 2 + 4} text={e.label} anchor="start" maxW={110} plate />}
        </g>
      ))}
      {selfs.map((c) => {
        const n = box(c.edge.from);
        const x = ctr(n).x, y = n.y;
        const rx = n.x + n.w, cy = ctr(n).y;
        return (
          <g key={`s${c.index}`}>
            <title>{`${n.node?.label} → itself${c.edge.label ? `: ${c.edge.label}` : ''}`}</title>
            {dir === 'LR'
              ? <path d={`M${x - 10},${y - 1} C${x - 30},${y - 38} ${x + 30},${y - 38} ${x + 10},${y - 3}`} fill="none" stroke={lineCol} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
              : <path d={`M${rx - 4},${cy - 9} C${rx + 34},${cy - 30} ${rx + 34},${cy + 30} ${rx},${cy + 9}`} fill="none" stroke={lineCol} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />}
            {c.edge.label && (dir === 'LR'
              ? <Halo pal={pal} x={x} y={y - 37} text={c.edge.label} lines={1} maxW={150} plate />
              : <Halo pal={pal} x={rx + 32} y={cy} text={c.edge.label} lines={2} maxW={120} anchor="start" plate />)}
          </g>
        );
      })}
      {startDot && (() => {
        const n = box(start!);
        const c = ctr(n);
        return dir === 'LR'
          ? <g><title>start</title><circle cx={n.x - 30} cy={c.y} r={5} fill={pal.ink} /><line x1={n.x - 25} y1={c.y} x2={n.x - 4} y2={c.y} stroke={pal.ink} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} /></g>
          : <g><title>start</title><circle cx={c.x} cy={n.y - 26} r={5} fill={pal.ink} /><line x1={c.x} y1={n.y - 21} x2={c.x} y2={n.y - 4} stroke={pal.ink} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} /></g>;
      })()}
      {real.map((n) => {
        const g = n.node!;
        const k = kindOf(g);
        const focus = isFocus(g, variant === 'state' ? undefined : start);
        const title = `${g.label}${g.note ? ` — ${g.note}` : ''}`;
        if (variant === 'stock' && k === 'cloud') {
          return (
            <g key={n.id}>
              <title>{title}</title>
              <path d={cloudPath(n.x + n.w / 2, n.y + n.h / 2, n.w, n.h)} fill={pal.surface} stroke={pal.axis} strokeWidth={1.25} strokeDasharray="3 2" />
              <Halo pal={pal} x={n.x + n.w / 2} y={n.y + n.h + 10} text={g.label} maxW={90} lines={1} />
            </g>
          );
        }
        const shape = shapeFor(g.kind, defShape);
        return (
          <g key={n.id}>
            <NodeBox pal={pal} x={n.x} y={n.y} w={n.w} h={n.h} label={g.label} sub={g.note} shape={shape} strong={focus || k === 'stock'} stroke={focus ? pal.accent : undefined} fill={k === 'stock' ? pal.mutedFill : undefined} title={title} />
            {isFinal(g) && <rect x={n.x + 3} y={n.y + 3} width={n.w - 6} height={n.h - 6} rx={shape === 'pill' ? (n.h - 6) / 2 : 4} fill="none" stroke={pal.ink2} strokeWidth={1} />}
          </g>
        );
      })}
      {auxNodes.map((n) => {
        const a = auxPos.get(n.id)!;
        return <g key={n.id}><title>{`${n.label}${n.note ? ` — ${n.note}` : ''}`}</title><circle cx={a.x} cy={a.y - 6} r={4} fill={pal.surface} stroke={pal.ink2} strokeWidth={1.25} /><Halo pal={pal} x={a.x} y={a.y + 10} text={n.label} size={12} maxW={130} lines={1} muted={false} /></g>;
      })}
      {drawn.map(({ c, label, flow, valve }) => {
        if (!c.edge.label) return null;
        if (flow && valve) return <Halo key={`l${c.index}`} pal={pal} x={valve.x} y={valve.y + (dir === 'LR' ? 22 : 0)} text={c.edge.label} maxW={110} anchor={dir === 'LR' ? 'middle' : 'start'} plate />;
        if (!label) return null;
        const side = c.back && dir === 'TB';
        return <Halo key={`l${c.index}`} pal={pal} x={label.x + (side ? 4 : 0)} y={label.y} text={c.edge.label} maxW={labelCap} lines={LABEL_LINES} anchor={side ? 'start' : 'middle'} plate />;
      })}
      {drawn.map(({ c, label }) => (c.edge.sign && label ? <Halo key={`g${c.index}`} pal={pal} x={label.x} y={label.y - (c.edge.label ? 16 : 0)} text={c.edge.sign === '-' ? '−' : '+'} size={13} muted={false} bold plate /> : null))}
    </Svg>
  );
}

