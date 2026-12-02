// Trees: tidy top-down / left-right trees (decision, probability, org chart), radial mind maps,
// file-tree outlines with guides, and fishbone (Ishikawa) cause diagrams.

import { hierarchy, tree as d3tree, type HierarchyPointNode } from 'd3-hierarchy';
import type { TreeData, TreeNode } from '../shapes';
import type { PrimProps } from '../types';
import { fmt, textWidth, wrap } from '../theme';
import { Empty, MarkerDefs, NodeBox, PAD, Svg, T, nodeWidth, useMarkers } from './svg';
import { Halo } from './graph-common';

type N = HierarchyPointNode<TreeNode>;
const cap = (root: TreeNode, max = 40): TreeNode => {
  let count = 0;
  const walk = (n: TreeNode): TreeNode | null => {
    if (count >= max) return null;
    count++;
    const kids = (n.children ?? []).map(walk).filter(Boolean) as TreeNode[];
    return { ...n, children: kids.length ? kids : undefined };
  };
  return walk(root) ?? root;
};

/** "0.3", "30%", "1/3", "p=0.3" → 0.3 */
export function prob(s?: string): number | undefined {
  if (!s) return undefined;
  const t = s.replace(/^p\s*=\s*/i, '').trim();
  let m = /^(\d*\.?\d+)\s*%$/.exec(t);
  if (m) return Number(m[1]) / 100;
  m = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  m = /^(\d*\.?\d+)$/.exec(t);
  if (m && Number(m[1]) <= 1) return Number(m[1]);
  return undefined;
}

export function TreePrim(props: PrimProps<TreeData>) {
  const v = props.params.variant ?? 'tb';
  if (!props.data?.root) return <Empty pal={props.pal} width={props.width} msg="No tree to draw" />;
  if (v === 'radial') return <RadialTree {...props} />;
  if (v === 'outline') return <Outline {...props} />;
  if (v === 'fishbone') return <Fishbone {...props} />;
  return <Tidy {...props} />;
}

// ── Tidy tree (top-down, or left-right when it is too wide) ──────────────────
function Tidy({ data, params, pal, width }: PrimProps<TreeData>) {
  const ids = useMarkers();
  const root = hierarchy(cap(data.root));
  const leaves = root.leaves().length;
  const depth = root.height;
  const isProb = !!params.prob;
  const edgeLabels = root.descendants().some((d) => d.data.edge);
  const avail = width - 2 * PAD;
  const tbNodeW = Math.min(150, (avail - (leaves - 1) * 14) / leaves);
  // A word that cannot wrap (IndexOutOfBounds) must fit a node: if it cannot, the tree runs left → right.
  const longestWord = Math.max(...root.descendants().flatMap((d) => d.data.name.split(/\s+/).map((w) => textWidth(w, 13) + 22)));
  const dir: 'TB' | 'LR' = params.dir === 'LR' || tbNodeW < Math.max(76, Math.min(150, longestWord)) ? 'LR' : 'TB';
  const elbow = params.links === 'elbow';
  // Leaf payload under probability trees: the product along the path.
  const pathP = (d: N | ReturnType<typeof root.leaves>[number]) => {
    let p = 1, ok = true;
    for (let n: typeof d | null = d; n && n.parent; n = n.parent) { const v = prob(n.data.edge); if (v === undefined) ok = false; else p *= v; }
    return ok ? p : undefined;
  };
  if (dir === 'TB') {
    const nodeW = Math.max(76, Math.min(150, tbNodeW));
    const rowGap = edgeLabels ? 92 : 74;
    const laid = d3tree<TreeNode>().nodeSize([nodeW + 14, rowGap]).separation((a, b) => (a.parent === b.parent ? 1 : 1.15))(root);
    const xs = laid.descendants().map((d) => d.x);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const span = maxX - minX + nodeW;
    const ox = PAD + (avail - span) / 2 + nodeW / 2 - minX;
    const W = Math.max(width, span + 2 * PAD);
    const nh = (d: N) => (wrap(d.data.name, nodeW - 16, 13, 2).length > 1 || d.data.note ? 50 : 38);
    const leafExtra = isProb ? 22 : 0;
    const H = PAD * 2 + depth * rowGap + 50 + leafExtra;
    const px = (d: N) => d.x + ox, py = (d: N) => PAD + d.y;
    return (
      <Svg width={W} height={H} pal={pal} label={`Tree with ${root.descendants().length} nodes`}>
        <MarkerDefs pal={pal} ids={ids} />
        {laid.links().map((l, i) => {
          const s = l.source, t = l.target;
          const x0 = px(s), y0 = py(s) + nh(s), x1 = px(t), y1 = py(t) - 3;
          const my = (y0 + y1) / 2;
          const d = elbow ? `M${x0},${y0} L${x0},${my} L${x1},${my} L${x1},${y1}` : `M${x0},${y0} C${x0},${my} ${x1},${my} ${x1},${y1}`;
          return (
            <g key={i}>
              <title>{`${s.data.name} → ${t.data.name}${t.data.edge ? `: ${t.data.edge}` : ''}`}</title>
              <path d={d} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={elbow ? undefined : `url(#${ids.arrow})`} />
            </g>
          );
        })}
        {laid.descendants().map((d, i) => {
          const leaf = !d.children;
          const emph = leaf && !!params.leafEmph;
          const h = nh(d);
          const p = isProb && leaf ? pathP(d) : undefined;
          return (
            <g key={i}>
              <NodeBox pal={pal} x={px(d) - nodeW / 2} y={py(d)} w={nodeW} h={h} label={d.data.name} sub={d.data.note ?? (d.data.value !== undefined ? fmt(d.data.value) : undefined)} shape={params.decisions && !leaf ? 'diamond' : leaf && emph ? 'pill' : 'rect'} fill={emph ? pal.mutedFill : undefined} strong={!d.parent} title={`${d.data.name}${d.data.note ? ` — ${d.data.note}` : ''}`} />
              {p !== undefined && <T pal={pal} x={px(d)} y={py(d) + h + 16} size={12} textAnchor="middle" bold>{`p = ${Number(p.toPrecision(3))}`}</T>}
            </g>
          );
        })}
        {laid.descendants().filter((d) => d.parent && d.data.edge).map((d, i) => {
          const s = d.parent!;
          const x0 = px(s), y0 = py(s) + nh(s), x1 = px(d), y1 = py(d);
          const lx = elbow ? x1 : x0 + (x1 - x0) * 0.62, ly = elbow ? (y0 + y1) / 2 + 13 : y0 + (y1 - y0) * 0.56;
          return <Halo key={`e${i}`} pal={pal} x={lx} y={ly} text={d.data.edge!} maxW={Math.max(60, nodeW - 10)} muted={!isProb} bold={isProb} plate />;
        })}
      </Svg>
    );
  }
  // Left → right.
  const nodeW = Math.min(150, Math.max(90, (avail - depth * (edgeLabels ? 70 : 44)) / (depth + 1)));
  const colGap = Math.max(40, (avail - (depth + 1) * nodeW) / Math.max(1, depth));
  const rowH = root.descendants().some((d) => d.data.note) ? 58 : 46;
  const laid = d3tree<TreeNode>().nodeSize([rowH + 8, nodeW + colGap])(root);
  const xs = laid.descendants().map((d) => d.x);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const H = maxX - minX + rowH + 2 * PAD;
  const leafW = isProb ? 70 : 0;
  const px = (d: N) => PAD + d.y, py = (d: N) => PAD + rowH / 2 + d.x - minX;
  const W = Math.max(width, PAD * 2 + depth * (nodeW + colGap) + nodeW + leafW);
  return (
    <Svg width={W} height={H} pal={pal} label={`Tree with ${root.descendants().length} nodes`}>
      <MarkerDefs pal={pal} ids={ids} />
      {laid.links().map((l, i) => {
        const s = l.source, t = l.target;
        const x0 = px(s) + nodeW, y0 = py(s), x1 = px(t) - 3, y1 = py(t);
        const mx = (x0 + x1) / 2;
        const d = elbow ? `M${x0},${y0} L${mx},${y0} L${mx},${y1} L${x1},${y1}` : `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
        return <g key={i}><title>{`${s.data.name} → ${t.data.name}${t.data.edge ? `: ${t.data.edge}` : ''}`}</title><path d={d} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={elbow ? undefined : `url(#${ids.arrow})`} /></g>;
      })}
      {laid.descendants().map((d, i) => {
        const leaf = !d.children;
        const emph = leaf && !!params.leafEmph;
        const p = isProb && leaf ? pathP(d) : undefined;
        return (
          <g key={i}>
            <NodeBox pal={pal} x={px(d)} y={py(d) - rowH / 2 + 4} w={nodeW} h={rowH - 8} label={d.data.name} sub={d.data.note} shape={params.decisions && !leaf ? 'diamond' : leaf && emph ? 'pill' : 'rect'} fill={emph ? pal.mutedFill : undefined} strong={!d.parent} title={`${d.data.name}${d.data.note ? ` — ${d.data.note}` : ''}`} />
            {p !== undefined && <T pal={pal} x={px(d) + nodeW + 8} y={py(d) + 4} size={12} bold>{`p = ${Number(p.toPrecision(3))}`}</T>}
          </g>
        );
      })}
      {laid.descendants().filter((d) => d.parent && d.data.edge).map((d, i) => {
        const s = d.parent!;
        const x0 = px(s) + nodeW, x1 = px(d);
        return <Halo key={`e${i}`} pal={pal} x={x0 + (x1 - x0) * 0.55} y={py(s) + (py(d) - py(s)) * 0.7} text={d.data.edge!} maxW={Math.max(56, colGap - 6)} muted={!isProb} bold={isProb} plate />;
      })}
    </Svg>
  );
}

// ── Radial mind map ──────────────────────────────────────────────────────────
function RadialTree({ data, pal, width }: PrimProps<TreeData>) {
  const root = hierarchy(cap(data.root));
  const depth = Math.max(1, root.height);
  const leaves = root.leaves().length;
  const rootW = Math.min(170, nodeWidth(root.data.name, 90, 170));
  const labelSpace = Math.min(140, Math.max(...root.leaves().map((l) => textWidth(l.data.name, 12))) + 10);
  const R = Math.max(110, Math.min(260, width / 2 - PAD - labelSpace));
  const ry = Math.min(1, Math.max(0.6, leaves / 14));
  const laid = d3tree<TreeNode>().size([Math.PI * 2, R]).separation((a, b) => (a.parent === b.parent ? 1 : 2) / Math.max(1, a.depth))(root);
  const cx = width / 2;
  const cy = PAD + R * ry + 24;
  const H = cy + R * ry + 24 + PAD;
  // Depth 1 clears the root pill; the leaves sit on the outer ring.
  const inner = Math.min(R * 0.62, Math.max(rootW / 2 + 60, R * 0.48));
  const ring = (d: N) => (d.depth === 0 ? 0 : depth === 1 ? R * 0.7 : inner + ((d.depth - 1) / (depth - 1)) * (R - inner));
  const xy = (d: N) => ({ x: cx + Math.sin(d.x) * ring(d), y: cy - Math.cos(d.x) * ring(d) * ry });
  const branchColor = new Map<N, string>();
  (laid.children ?? []).forEach((c, i) => c.each((d) => branchColor.set(d as N, pal.cat[i % pal.cat.length])));
  return (
    <Svg width={width} height={H} pal={pal} label={`Mind map of ${root.descendants().length} ideas around ${root.data.name}`}>
      {laid.links().map((l, i) => {
        // A quadratic that leaves the parent and bends out along the child's own direction: a clean fan.
        const a = xy(l.source), b = xy(l.target);
        const rm = (ring(l.source) + ring(l.target)) / 2;
        const c = { x: cx + Math.sin(l.target.x) * rm, y: cy - Math.cos(l.target.x) * rm * ry };
        return <path key={i} d={`M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`} fill="none" stroke={branchColor.get(l.target) ?? pal.axis} strokeOpacity={0.75} strokeWidth={Math.max(1.25, 3 - l.target.depth)} />;
      })}
      {laid.descendants().map((d, i) => {
        const p = xy(d);
        if (!d.depth) return <NodeBox key={i} pal={pal} x={p.x - rootW / 2} y={p.y - 22} w={rootW} h={44} label={d.data.name} shape="pill" strong fill={pal.mutedFill} title={d.data.name} />;
        const right = Math.sin(d.x) >= 0;
        const leaf = !d.children;
        const anchor = leaf ? (right ? 'start' : 'end') : 'middle';
        const off = leaf ? (right ? 6 : -6) : 0;
        return (
          <g key={i}>
            <title>{`${d.data.name}${d.data.note ? ` — ${d.data.note}` : ''}`}</title>
            {leaf && <circle cx={p.x} cy={p.y} r={3} fill={branchColor.get(d) ?? pal.ink2} />}
            <Halo pal={pal} x={p.x + off} y={p.y} text={d.data.name} anchor={anchor} size={d.depth === 1 ? 13 : 12} maxW={leaf ? labelSpace : 110} muted={false} bold={d.depth === 1} lines={2} plate={!leaf} />
          </g>
        );
      })}
    </Svg>
  );
}

// ── Outline (file tree) ──────────────────────────────────────────────────────
function Outline({ data, pal, width }: PrimProps<TreeData>) {
  const root = hierarchy(cap(data.root, 60));
  const rows: { d: ReturnType<typeof root.descendants>[number]; y: number }[] = [];
  const rowH = 26;
  root.eachBefore((d) => rows.push({ d, y: PAD + rows.length * rowH + rowH / 2 }));
  const yOf = new Map(rows.map((r) => [r.d, r.y]));
  const indent = 22;
  const H = PAD * 2 + rows.length * rowH;
  const hasVal = rows.some((r) => r.d.data.value !== undefined);
  return (
    <Svg width={width} height={H} pal={pal} label={`Outline of ${rows.length} items`}>
      {rows.map(({ d, y }, i) => (i % 2 ? <rect key={`z${i}`} x={PAD - 6} y={y - rowH / 2} width={width - 2 * PAD + 12} height={rowH} fill={pal.mutedFill} opacity={0.5} /> : null))}
      {rows.filter((r) => r.d.children).map(({ d, y }, i) => {
        const x = PAD + d.depth * indent + 5;
        const lastY = yOf.get(d.children![d.children!.length - 1])!;
        return (
          <g key={`g${i}`}>
            <line x1={x} x2={x} y1={y + 8} y2={lastY} stroke={pal.axis} strokeWidth={1} />
            {d.children!.map((c, j) => <line key={j} x1={x} x2={x + indent - 10} y1={yOf.get(c)!} y2={yOf.get(c)!} stroke={pal.axis} strokeWidth={1} />)}
          </g>
        );
      })}
      {rows.map(({ d, y }, i) => {
        const x = PAD + d.depth * indent;
        const branch = !!d.children;
        const labelW = textWidth(d.data.name, 13);
        const noteX = x + 18 + labelW + 10;
        const right = hasVal ? width - PAD - 70 : width - PAD;
        return (
          <g key={i}>
            <title>{`${d.data.name}${d.data.note ? ` — ${d.data.note}` : ''}`}</title>
            {branch
              ? <path d={`M${x},${y - 5} h4 l2,2 h5 v8 h-11 z`} fill={d.depth === 0 ? pal.accent : pal.ink2} />
              : <rect x={x + 1} y={y - 5} width={8} height={10} rx={1.5} fill="none" stroke={pal.ink2} strokeWidth={1.1} />}
            <T pal={pal} x={x + 18} y={y + 4} size={13} bold={branch}>{d.data.name}</T>
            {d.data.note && noteX < right - 30 && <T pal={pal} x={noteX} y={y + 4} size={12} muted>{wrap(d.data.note, right - noteX, 12, 1)[0]}</T>}
            {d.data.value !== undefined && <T pal={pal} x={width - PAD} y={y + 4} size={12} muted textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(d.data.value, data.unit)}</T>}
          </g>
        );
      })}
    </Svg>
  );
}

// ── Fishbone ─────────────────────────────────────────────────────────────────
function Fishbone({ data, pal, width }: PrimProps<TreeData>) {
  const root = cap(data.root, 40);
  const cats = root.children ?? [];
  if (!cats.length) return <Empty pal={pal} width={width} msg="Add cause categories under the effect" />;
  const headW = Math.min(170, nodeWidth(root.name, 100, 170));
  const top = cats.filter((_, i) => i % 2 === 0), bot = cats.filter((_, i) => i % 2 === 1);
  const perSide = Math.max(top.length, bot.length);
  const causeRow = 19;
  const maxCauses = Math.max(1, ...cats.map((c) => (c.children ?? []).length));
  const ribH = 34 + maxCauses * causeRow;
  const spineY = PAD + 22 + ribH;
  const H = spineY + ribH + 22 + PAD;
  const headX = width - PAD - headW;
  const spineX0 = PAD + 8;
  const slant = ribH * 0.45;
  const slot = (headX - 20 - spineX0 - slant) / perSide;
  const causeW = Math.max(60, slot - 24);
  const rib = (c: TreeNode, i: number, up: boolean) => {
    const xJ = spineX0 + slant + slot * (i + 1) - 10; // where the rib meets the spine
    const xT = xJ - slant;
    const yT = up ? spineY - ribH : spineY + ribH;
    const causes = c.children ?? [];
    return (
      <g key={`${up}${i}`}>
        <title>{`${c.name}: ${causes.map((k) => k.name).join(', ')}`}</title>
        <line x1={xT} y1={yT} x2={xJ} y2={spineY} stroke={pal.ink2} strokeWidth={1.5} />
        <T pal={pal} x={xT} y={up ? yT - 8 : yT + 18} size={13} bold textAnchor="middle">{c.name}</T>
        {causes.map((k, j) => {
          const t = (j + 0.8) / (causes.length + 0.6);
          const yy = yT + (spineY - yT) * t;
          const x = xT + (xJ - xT) * t;
          const tw = Math.min(causeW, textWidth(k.name, 12) + 6);
          return (
            <g key={j}>
              <title>{`${k.name}${k.note ? ` — ${k.note}` : ''}`}</title>
              <line x1={x - tw - 12} y1={yy} x2={x} y2={yy} stroke={pal.axis} strokeWidth={1} />
              <T pal={pal} x={x - 12} y={yy - 4} size={12} muted textAnchor="end">{wrap(k.name, causeW, 12, 1)[0]}</T>
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <Svg width={width} height={H} pal={pal} label={`Fishbone: causes of ${root.name}`}>
      <line x1={spineX0} y1={spineY} x2={headX - 4} y2={spineY} stroke={pal.ink} strokeWidth={2} />
      {top.map((c, i) => rib(c, i, true))}
      {bot.map((c, i) => rib(c, i, false))}
      <path d={`M${headX},${spineY - 30} L${headX + headW - 14},${spineY - 30} Q${headX + headW},${spineY} ${headX + headW - 14},${spineY + 30} L${headX},${spineY + 30} Z`} fill={pal.mutedFill} stroke={pal.ink} strokeWidth={1.5} />
      <Halo pal={pal} x={headX + headW / 2 - 4} y={spineY} text={root.name} maxW={headW - 24} size={13} muted={false} bold />
    </Svg>
  );
}
