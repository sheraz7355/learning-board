// Hierarchies as area: treemap, icicle, sunburst, circle pack (params.layout).
// Colour follows the top-level branch (categorical, fixed order); deeper levels are lighter steps of it.

import { hierarchy, pack, partition, treemap, treemapSquarify, type HierarchyNode, type HierarchyRectangularNode } from 'd3-hierarchy';
import { arc as d3arc } from 'd3-shape';
import type { PrimProps } from '../types';
import type { TreeData, TreeNode } from '../shapes';
import { clip, fmt, mix, onFill, textWidth } from '../theme';
import { Legend, legendLayout, Svg, T } from './svg';
import { cat, inkOn, tw } from './part-util';

type H = HierarchyNode<TreeNode>;

function build(root: TreeNode) {
  const h = hierarchy<TreeNode>(root, (d) => d.children)
    .sum((d) => (d.children?.length ? 0 : Math.max(0, d.value ?? 1)))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  // All sizes zero (or missing): draw the structure with equal leaves instead of nothing.
  if (!(h.value! > 0)) h.sum((d) => (d.children?.length ? 0 : 1));
  // Index of each node's top-level branch, for colour.
  const branches = h.children ?? [];
  const branchOf = (n: H) => { const a = n.ancestors(); return a.length >= 2 ? branches.indexOf(a[a.length - 2]) : -1; };
  return { h, branches, branchOf };
}

const pathOf = (n: H) => n.ancestors().reverse().map((a) => a.data.name).join(' › ');
const tip = (n: H, unit?: string) => `${pathOf(n)}: ${fmt(n.value ?? 0, unit)}${n.data.note ? ` — ${n.data.note}` : ''}`;

export function PartHier({ data, params, pal, width }: PrimProps<TreeData>) {
  const layout = (params.layout as string) ?? 'treemap';
  const { h, branches, branchOf } = build(data.root);
  const color = (n: H) => {
    const b = branchOf(n);
    if (b < 0) return pal.mutedFill;
    const base = cat(pal, b);
    return n.depth <= 1 ? base : mix(base, pal.surface, Math.min(0.6, (n.depth - 1) * 0.28));
  };
  const base = (n: H) => { const b = branchOf(n); return b < 0 ? pal.accent : cat(pal, b); };
  const legendItems = branches.length >= 2 ? branches.map((b, i) => ({ label: b.data.name, color: cat(pal, i) })) : [];
  const lg = legendLayout(legendItems, width);
  const top = lg.height ? lg.height + 6 : 0;
  const label = `${data.root.name}: ${layout}`;

  if (layout === 'sunburst' || layout === 'pack') return layout === 'sunburst'
    ? <Sunburst {...{ h, pal, width, top, color, base, unit: data.unit, legendItems, label }} />
    : <Pack {...{ h, pal, width, top, color, base, unit: data.unit, legendItems, label }} />;

  if (layout === 'icicle') {
    const depth = h.height + 1;
    const rowH = 40;
    const H = depth * rowH;
    const p = partition<TreeNode>().size([width, H]).padding(0)(h as H);
    const nodes = p.descendants();
    return (
      <Svg width={width} height={top + H} pal={pal} label={label}>
        <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
        <g transform={`translate(0,${top})`}>
          {nodes.map((n, i) => {
            const w = n.x1 - n.x0, hh = n.y1 - n.y0;
            const fill = color(n);
            const name = n.data.name, val = fmt(n.value ?? 0, data.unit);
            const room = w - 12;
            const both = `${name} · ${val}`;
            const b = n.depth <= 1;
            const text = tw(both, 12, b) <= room ? both : tw(name, 12, b) <= room ? name : room > 34 ? clip(name, room / (b ? 1.09 : 1), 12) : '';
            return (
              <g key={i}>
                <title>{tip(n, data.unit)}</title>
                <rect x={n.x0 + 1} y={n.y0 + 1} width={Math.max(0, w - 2)} height={Math.max(0, hh - 2)} rx={3} fill={fill} />
                {text && <T pal={pal} x={n.x0 + 7} y={n.y0 + hh / 2 + 4} size={12} fill={n.depth === 0 ? pal.ink : n.depth === 1 ? onFill(fill) : inkOn(fill)} bold={b}>{text}</T>}
              </g>
            );
          })}
        </g>
      </Svg>
    );
  }

  // Treemap: top-level branches get a 20px band with their name; leaves are solid tiles.
  const H = Math.round(Math.max(260, Math.min(460, width * 0.58)));
  const t = treemap<TreeNode>().size([width, H]).tile(treemapSquarify.ratio(1.4)).paddingInner(2)
    .paddingTop((n) => (n.depth === 1 && n.children ? 20 : 0))(h as H) as HierarchyRectangularNode<TreeNode>;
  const groups = (t.children ?? []).filter((n) => n.children);
  const leaves = t.leaves();
  return (
    <Svg width={width} height={top + H} pal={pal} label={label}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <g transform={`translate(0,${top})`}>
        {groups.map((g, i) => {
          const fill = mix(cat(pal, branchOf(g)), pal.surface, 0.82);
          const w = g.x1 - g.x0;
          const head = `${g.data.name} · ${fmt(g.value ?? 0, data.unit)}`;
          return (
            <g key={`g${i}`}>
              <title>{tip(g, data.unit)}</title>
              <rect x={g.x0} y={g.y0} width={w} height={g.y1 - g.y0} rx={4} fill={fill} />
              {w > 40 && <T pal={pal} x={g.x0 + 6} y={g.y0 + 14} size={11.5} bold fill={pal.dark ? pal.ink : '#191919'}>{clip(head, w - 12, 11.5)}</T>}
            </g>
          );
        })}
        {leaves.map((n, i) => {
          const w = n.x1 - n.x0, hh = n.y1 - n.y0;
          const fill = n.depth === 0 ? pal.accent : cat(pal, branchOf(n));
          const ink = onFill(fill);
          const name = n.data.name, val = fmt(n.value ?? 0, data.unit);
          const fitsName = w - 12 >= tw(name, 12, true) && hh >= 22;
          const fitsVal = fitsName && hh >= 38 && w - 12 >= textWidth(val, 11);
          return (
            <g key={i}>
              <title>{tip(n, data.unit)}</title>
              <rect x={n.x0} y={n.y0} width={Math.max(0, w)} height={Math.max(0, hh)} rx={3} fill={fill} />
              {fitsName && <T pal={pal} x={n.x0 + 6} y={n.y0 + 16} size={12} fill={ink} bold>{name}</T>}
              {fitsVal && <T pal={pal} x={n.x0 + 6} y={n.y0 + 31} size={11} fill={ink} opacity={0.85}>{val}</T>}
            </g>
          );
        })}
      </g>
    </Svg>
  );
}

type SubProps = { h: H; pal: PrimProps['pal']; width: number; top: number; color: (n: H) => string; base: (n: H) => string; unit?: string; legendItems: { label: string; color: string }[]; label: string };

function Sunburst({ h, pal, width, top, color, unit, legendItems, label }: SubProps) {
  const D = Math.min(width, 440);
  const R = D / 2;
  const depth = h.height + 1;
  const ring = R / depth;
  const p = partition<TreeNode>().size([2 * Math.PI, R])(h as H);
  const arc = d3arc<HierarchyRectangularNode<TreeNode>>()
    .startAngle((d) => d.x0).endAngle((d) => d.x1)
    .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.006)).padRadius(R)
    .innerRadius((d) => (d.depth === 0 ? 0 : d.y0 + 1)).outerRadius((d) => Math.max(d.y0 + 1, d.y1 - 1));
  const nodes = p.descendants();
  const cx = width / 2, cy = top + R;
  return (
    <Svg width={width} height={top + D} pal={pal} label={label}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <g transform={`translate(${cx},${cy})`}>
        {nodes.map((n, i) => {
          const fill = n.depth === 0 ? pal.mutedFill : color(n);
          const a = (n.x0 + n.x1) / 2, r = n.depth === 0 ? 0 : (n.y0 + n.y1) / 2;
          const arcLen = (n.x1 - n.x0) * r;
          const name = n.data.name;
          const fits = n.depth === 0 ? tw(name, 12, true) < ring * 1.8 : tw(name, 11) + 8 < arcLen && ring > 16;
          // Horizontal text: fits along the arc when the arc's chord at mid-radius is long enough.
          const x = Math.sin(a) * r, y = -Math.cos(a) * r;
          const radialFits = !fits && n.depth > 0 && tw(name, 11) + 8 < ring && arcLen > 14;
          let rot = (a * 180) / Math.PI - 90; // radial orientation
          if (rot > 90) rot -= 180;
          return (
            <g key={i}>
              <title>{tip(n, unit)}</title>
              <path d={arc(n) ?? ''} fill={fill} />
              {n.depth === 0 && <T pal={pal} x={0} y={4} size={12} bold textAnchor="middle">{clip(name, ring * 1.8, 12)}</T>}
              {n.depth > 0 && fits && <T pal={pal} x={x} y={y + 4} size={11} textAnchor="middle" fill={n.depth === 1 ? onFill(fill) : inkOn(fill)}>{name}</T>}
              {radialFits && <T pal={pal} x={0} y={4} size={11} textAnchor="middle" fill={n.depth === 1 ? onFill(fill) : inkOn(fill)} transform={`translate(${x},${y}) rotate(${rot})`}>{name}</T>}
            </g>
          );
        })}
      </g>
    </Svg>
  );
}

function Pack({ h, pal, width, top, base, unit, legendItems, label }: SubProps) {
  const D = Math.min(width, 460);
  const p = pack<TreeNode>().size([D, D]).padding(4)(h as H);
  const nodes = p.descendants();
  const ox = (width - D) / 2;
  return (
    <Svg width={width} height={top + D} pal={pal} label={label}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <g transform={`translate(${ox},${top})`}>
        {nodes.map((n, i) => {
          const leaf = !n.children;
          const fill = n.depth === 0 ? (pal.dark ? '#202020' : '#f6f6f6') : mix(base(n), pal.surface, 0.8);
          const solid = n.depth === 0 ? pal.accent : base(n);
          const name = n.data.name;
          const fitsLeaf = leaf && tw(name, 11, true) + 10 < n.r * 2 && n.r > 12;
          const val = fmt(n.value ?? 0, unit);
          const fitsVal = fitsLeaf && n.r > 24 && tw(val, 10) + 10 < n.r * 2;
          return (
            <g key={i}>
              <title>{tip(n, unit)}</title>
              <circle cx={n.x} cy={n.y} r={n.r} fill={leaf ? solid : fill} />
              {fitsLeaf && <T pal={pal} x={n.x} y={n.y + (fitsVal ? -1 : 4)} size={11} bold textAnchor="middle" fill={onFill(solid)}>{name}</T>}
              {fitsVal && <T pal={pal} x={n.x} y={n.y + 12} size={10} textAnchor="middle" fill={onFill(solid)}>{val}</T>}
              {!leaf && n.depth > 0 && n.r > 40 && (
                <T pal={pal} x={n.x} y={n.y - n.r + 14} size={11} bold textAnchor="middle" fill={pal.dark ? pal.ink : '#191919'}>{clip(name, n.r * 1.4, 11)}</T>
              )}
            </g>
          );
        })}
      </g>
    </Svg>
  );
}
