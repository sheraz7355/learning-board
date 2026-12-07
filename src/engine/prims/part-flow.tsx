// Flows: sankey (where a quantity goes), alluvial (how members move between stages), chord (two-way exchange).
// Colour follows a "key" column (the first column with 2+ nodes) and is carried along every link from it.

import { chord as d3chord, ribbon as d3ribbon } from 'd3-chord';
import { sankey, sankeyJustify, sankeyLinkHorizontal, type SankeyLink, type SankeyNode } from 'd3-sankey';
import { arc as d3arc } from 'd3-shape';
import type { PrimProps } from '../types';
import type { FlowsData } from '../shapes';
import { clip, fmt, mix } from '../theme';
import { Empty, Svg, T } from './svg';
import { cat, pos, splitStage, tw } from './part-util';

type N = { id: string; name: string; stage?: string; col?: number };
type L = { source: number; target: number; value: number };
type SN = SankeyNode<N, L>;
type SL = SankeyLink<N, L>;

/** Drop self-links and links that would close a cycle (sankey needs a DAG). Returns kept links and how many were dropped. */
function acyclic(links: { from: string; to: string; value: number }[]) {
  const kept: typeof links = [];
  const adj = new Map<string, Set<string>>();
  const reaches = (a: string, b: string) => {
    const seen = new Set<string>(); const stack = [a];
    while (stack.length) { const x = stack.pop()!; if (x === b) return true; if (seen.has(x)) continue; seen.add(x); for (const y of adj.get(x) ?? []) stack.push(y); }
    return false;
  };
  let dropped = 0;
  for (const l of links) {
    if (l.from === l.to || reaches(l.to, l.from)) { dropped++; continue; }
    kept.push(l);
    if (!adj.has(l.from)) adj.set(l.from, new Set());
    adj.get(l.from)!.add(l.to);
  }
  return { kept, dropped };
}

export function PartFlow(props: PrimProps<FlowsData>) {
  return (props.params.mode as string) === 'chord' ? <Chord {...props} /> : <Sankey {...props} />;
}

function Sankey({ data, params, pal, width }: PrimProps<FlowsData>) {
  const alluvial = params.mode === 'alluvial';
  const raw = data.links.map((l) => ({ from: l.from, to: l.to, value: pos(l.value ?? 1) })).filter((l) => l.value > 0);
  const { kept, dropped } = acyclic(raw);
  if (!kept.length) return <Empty pal={pal} width={width} msg="No flows to draw (all values are zero or circular)" />;
  const ids: string[] = [];
  for (const l of kept) for (const id of [l.from, l.to]) if (!ids.includes(id)) ids.push(id);
  const stages: string[] = [];
  const nodes: N[] = ids.map((id) => {
    const s = splitStage(id);
    if (s.stage && !stages.includes(s.stage)) stages.push(s.stage);
    return { id, name: s.stage ? s.name : id, stage: s.stage };
  });
  const byStage = alluvial && stages.length >= 2 && nodes.every((n) => n.stage);
  const labelW = Math.min(160, Math.max(...nodes.map((n) => tw(n.name, 12, true))) + 14);
  const H = Math.max(220, Math.min(460, nodes.length * 34));
  const top = byStage ? 22 : 0;
  const nodeW = alluvial ? 8 : 12;
  const gen = sankey<N, L>()
    .nodeWidth(nodeW).nodePadding(alluvial ? 14 : 12)
    .nodeAlign(byStage ? ((n: SN) => stages.indexOf(n.stage!)) as never : sankeyJustify)
    .extent([[labelW, top + 4], [width - labelW, top + H]]);
  if (alluvial) gen.nodeSort(null as never);
  let graph: { nodes: SN[]; links: SL[] };
  try {
    graph = gen({ nodes: nodes.map((n) => ({ ...n })), links: kept.map((l) => ({ source: ids.indexOf(l.from), target: ids.indexOf(l.to), value: l.value })) });
  } catch {
    return <Empty pal={pal} width={width} msg="These flows could not be laid out" />;
  }
  // Colour: key column = first column with 2+ nodes; nodes upstream are neutral, downstream inherit.
  const cols = new Map<number, SN[]>();
  for (const n of graph.nodes) { const c = n.depth ?? 0; cols.set(c, [...(cols.get(c) ?? []), n]); }
  const colKeys = [...cols.keys()].sort((a, b) => a - b);
  // Alluvial: colour by where members START (first column with 2+ nodes). Sankey: by the widest split.
  const keyCol = alluvial
    ? colKeys.find((c) => (cols.get(c) ?? []).length >= 2) ?? colKeys[0]
    : colKeys.reduce((best, c) => ((cols.get(c) ?? []).length > (cols.get(best) ?? []).length ? c : best), colKeys[0]);
  const color = new Map<SN, string>();
  (cols.get(keyCol) ?? []).slice().sort((a, b) => (a.y0 ?? 0) - (b.y0 ?? 0)).forEach((n, i) => color.set(n, cat(pal, i)));
  const ordered = graph.nodes.slice().sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0));
  for (const n of ordered) {
    if (color.has(n)) continue;
    if ((n.depth ?? 0) < keyCol) { color.set(n, pal.ink2); continue; }
    const inc = (n.targetLinks ?? []) as SL[];
    const big = inc.slice().sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
    color.set(n, big ? color.get(big.source as SN) ?? pal.ink2 : pal.ink2);
  }
  const linkColor = (l: SL) => {
    const s = l.source as SN, t = l.target as SN;
    if ((s.depth ?? 0) < keyCol) return color.get(t) ?? pal.muted;
    return color.get(s) ?? pal.muted;
  };
  const path = sankeyLinkHorizontal();
  const maxDepth = Math.max(...graph.nodes.map((n) => n.depth ?? 0));
  const stageX = (i: number) => { const n = graph.nodes.find((x) => x.depth === i); return n ? ((n.x0 ?? 0) + (n.x1 ?? 0)) / 2 : 0; };
  return (
    <Svg width={width} height={top + H + 8 + (dropped ? 18 : 0)} pal={pal} label={`Flows: ${kept.map((l) => `${l.from} to ${l.to} ${fmt(l.value, data.unit)}`).join('; ')}`}>
      {byStage && stages.map((s, i) => (
        <T key={s} pal={pal} x={stageX(i)} y={12} size={11.5} bold muted textAnchor={i === 0 ? 'start' : i === stages.length - 1 ? 'end' : 'middle'}>{s}</T>
      ))}
      <g fill="none">
        {graph.links.map((l, i) => (
          <path key={i} d={path(l) ?? ''} stroke={linkColor(l)} strokeOpacity={pal.dark ? 0.45 : 0.32} strokeWidth={Math.max(1, l.width ?? 1)}>
            <title>{`${(l.source as SN).name} → ${(l.target as SN).name}: ${fmt(l.value, data.unit)}`}</title>
          </path>
        ))}
      </g>
      {graph.nodes.map((n, i) => {
        const x0 = n.x0 ?? 0, x1 = n.x1 ?? 0, y0 = n.y0 ?? 0, y1 = n.y1 ?? 0;
        const left = (n.depth ?? 0) === 0 && maxDepth > 0;
        const right = (n.depth ?? 0) === maxDepth;
        const tx = left ? x0 - 6 : right ? x1 + 6 : x1 + 6;
        const anchor = left ? 'end' : 'start';
        const tall = y1 - y0 >= 26;
        const mid = (y0 + y1) / 2;
        return (
          <g key={i}>
            <title>{`${n.name}: ${fmt(n.value ?? 0, data.unit)}`}</title>
            <rect x={x0} y={y0} width={x1 - x0} height={Math.max(1, y1 - y0)} rx={2} fill={color.get(n) ?? pal.ink2} />
            <T pal={pal} x={tx} y={tall ? mid - 1 : mid + 4} size={12} textAnchor={anchor} bold>{clip(n.name, (labelW - 10) / 1.09, 12)}</T>
            {tall && <T pal={pal} x={tx} y={mid + 13} size={11} textAnchor={anchor} muted>{fmt(n.value ?? 0, data.unit)}</T>}
          </g>
        );
      })}
      {dropped > 0 && <T pal={pal} x={0} y={top + H + 20} size={11} muted>{`${dropped} circular link${dropped === 1 ? '' : 's'} left out (a flow chart cannot loop back)`}</T>}
    </Svg>
  );
}

function Chord({ data, pal, width }: PrimProps<FlowsData>) {
  const names: string[] = [];
  for (const l of data.links) for (const id of [l.from, l.to]) if (!names.includes(id)) names.push(id);
  if (names.length < 2) return <Empty pal={pal} width={width} msg="A chord diagram needs at least two parties" />;
  const n = names.length;
  const m = Array.from({ length: n }, () => Array(n).fill(0) as number[]);
  for (const l of data.links) m[names.indexOf(l.from)][names.indexOf(l.to)] += pos(l.value ?? 1);
  const labelPad = Math.min(110, Math.max(...names.map((s) => tw(s, 12))) + 14);
  const R = Math.max(70, Math.min(190, width / 2 - labelPad));
  const ri = R - 14;
  const chords = d3chord().padAngle(0.04).sortSubgroups((a, b) => b - a)(m);
  const arc = d3arc();
  const ribbon = d3ribbon<unknown, unknown>().radius(ri - 2);
  const cx = width / 2, cy = R + 26;
  return (
    <Svg width={width} height={cy * 2} pal={pal} label={`Exchange between ${names.join(', ')}`}>
      <g transform={`translate(${cx},${cy})`}>
        {[...chords].sort((a, b) => b.source.value + b.target.value - a.source.value - a.target.value).map((c, i) => (
          <path key={i} d={(ribbon(c as never) as unknown as string) ?? ''} fill={mix(cat(pal, c.source.index), pal.surface, pal.dark ? 0.45 : 0.55)} stroke={pal.surface} strokeWidth={1.5}>
            <title>{`${names[c.source.index]} → ${names[c.target.index]}: ${fmt(m[c.source.index][c.target.index], data.unit)}${c.source.index !== c.target.index ? ` · ${names[c.target.index]} → ${names[c.source.index]}: ${fmt(m[c.target.index][c.source.index], data.unit)}` : ''}`}</title>
          </path>
        ))}
        {chords.groups.map((g) => {
          const a = (g.startAngle + g.endAngle) / 2;
          const x = Math.sin(a) * (R + 8), y = -Math.cos(a) * (R + 8);
          const anchor = Math.abs(Math.sin(a)) < 0.15 ? 'middle' : Math.sin(a) > 0 ? 'start' : 'end';
          return (
            <g key={g.index}>
              <title>{`${names[g.index]}: ${fmt(g.value, data.unit)} out`}</title>
              <path d={arc({ innerRadius: ri, outerRadius: R, startAngle: g.startAngle, endAngle: g.endAngle }) ?? ''} fill={cat(pal, g.index)} />
              <T pal={pal} x={x} y={y + (Math.cos(a) < -0.9 ? 10 : 4)} size={12} textAnchor={anchor}>{clip(names[g.index], labelPad - 8, 12)}</T>
            </g>
          );
        })}
      </g>
    </Svg>
  );
}
