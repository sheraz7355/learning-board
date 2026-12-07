// Forces and sets.
//   space-forces  params.variant: balance (beam tilts toward the heavier side) | field (Lewin force-field:
//                 driving → subject ← restraining, arrow length/weight by strength) | tug (tug-of-war, the marker
//                 shifts toward the stronger team)
//   space-sets    2–3 overlapping sets (Venn); `nested` (data or params) → Euler containment, first = outermost

import type { ForceSide, ForcesData, SetsData } from '../shapes';
import { catColor, clip, mix, textWidth, wrap } from '../theme';
import type { Palette, PrimProps } from '../types';
import { Empty, PAD, Svg, T } from './svg';
import { blockArrow, clamp, sum } from './space-util';

const total = (s: ForceSide) => sum(s.items.map((i) => i.weight ?? 3));

function Verdict({ pal, text, y, width }: { pal: Palette; text?: string; y: number; width: number }) {
  if (!text) return null;
  const ls = wrap(text, width - 2 * PAD - 40, 12.5, 2);
  return (
    <T pal={pal} x={width / 2} y={y} size={12.5} textAnchor="middle" muted>
      {ls.map((l, i) => <tspan key={i} x={width / 2} dy={i ? 16 : 0}>{l}</tspan>)}
    </T>
  );
}
const verdictH = (text: string | undefined, width: number) => (text ? wrap(text, width - 2 * PAD - 40, 12.5, 2).length * 16 + 10 : 0);

// ── Balance scale ─────────────────────────────────────────────────────────────
function Balance({ data, pal, width }: PrimProps<ForcesData>) {
  const L = total(data.left), R = total(data.right);
  const a = (Math.max(-14, Math.min(14, ((R - L) / Math.max(1, L + R)) * 40)) * Math.PI) / 180; // + → right side down
  const cx = width / 2;
  const subjLines = wrap(data.subject, width - 2 * PAD, 15, 2);
  const py = PAD + subjLines.length * 19 + 22;
  const Lb = Math.min(width * 0.33, 230);
  const ends = [
    { x: cx - Lb * Math.cos(a), y: py - Lb * Math.sin(a) },
    { x: cx + Lb * Math.cos(a), y: py + Lb * Math.sin(a) },
  ];
  const drop = 44, panW = Math.min(150, width * 0.24);
  const pans = ends.map((e) => ({ x: e.x, y: e.y + drop }));
  const baseY = py + 112;
  const listTop = Math.max(baseY, ...pans.map((p) => p.y)) + 34;
  const colW = (width - 2 * PAD) / 2 - 24;
  const rows = (s: ForceSide) => s.items.length * 24;
  const listH = Math.max(rows(data.left), rows(data.right)) + 26;
  const H = listTop + listH + verdictH(data.verdict, width) + PAD;
  const heavier = R > L ? 1 : L > R ? 0 : -1;
  const maxW = Math.max(1, ...data.left.items.map((i) => i.weight ?? 3), ...data.right.items.map((i) => i.weight ?? 3));
  const side = (s: ForceSide, k: 0 | 1) => {
    const x0 = k === 0 ? PAD + 12 : width / 2 + 12;
    const barMax = Math.min(110, colW * 0.4);
    return (
      <g key={k}>
        <T pal={pal} x={x0} y={listTop} size={13} bold>{clip(s.label, colW - 50, 13)}</T>
        <T pal={pal} x={x0 + colW} y={listTop} size={12} muted textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>Σ {total(s)}</T>
        {s.items.map((it, i) => {
          const y = listTop + 22 + i * 24;
          const bw = Math.max(3, ((it.weight ?? 3) / maxW) * barMax);
          return (
            <g key={i}>
              <title>{`${it.label}: weight ${it.weight ?? 3}`}</title>
              <rect x={x0} y={y - 9} width={bw} height={10} rx={2} fill={heavier === k ? pal.accent : pal.muted} />
              <T pal={pal} x={x0 + barMax + 10} y={y} size={12}>{clip(it.label, colW - barMax - 10, 12)}</T>
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <Svg width={width} height={H} pal={pal} label={`Balance: ${data.left.label} ${L} vs ${data.right.label} ${R}`}>
      <T pal={pal} x={cx} y={PAD + 14} size={15} bold textAnchor="middle">
        {subjLines.map((l, i) => <tspan key={i} x={cx} dy={i ? 19 : 0}>{l}</tspan>)}
      </T>
      <path d={`M${cx},${py + 6} L${cx - 26},${baseY} L${cx + 26},${baseY} Z`} fill={pal.mutedFill} stroke={pal.ink2} strokeWidth={1.25} strokeLinejoin="round" />
      <line x1={cx - 60} x2={cx + 60} y1={baseY} y2={baseY} stroke={pal.ink2} strokeWidth={2} strokeLinecap="round" />
      {ends.map((e, k) => (
        <g key={k}>
          <line x1={e.x} y1={e.y} x2={pans[k].x - panW / 2 + 8} y2={pans[k].y} stroke={pal.axis} />
          <line x1={e.x} y1={e.y} x2={pans[k].x + panW / 2 - 8} y2={pans[k].y} stroke={pal.axis} />
          <path d={`M${pans[k].x - panW / 2},${pans[k].y} Q${pans[k].x},${pans[k].y + 26} ${pans[k].x + panW / 2},${pans[k].y} Z`} fill={heavier === k ? mix(pal.surface, pal.accent, 0.18) : pal.mutedFill} stroke={pal.ink2} strokeWidth={1.25} />
          <T pal={pal} x={pans[k].x} y={pans[k].y + 13} size={12} bold textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{k === 0 ? L : R}</T>
        </g>
      ))}
      <line x1={ends[0].x} y1={ends[0].y} x2={ends[1].x} y2={ends[1].y} stroke={pal.ink} strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={py} r={5} fill={pal.surface} stroke={pal.ink} strokeWidth={2} />
      {side(data.left, 0)}
      {side(data.right, 1)}
      <Verdict pal={pal} text={data.verdict} y={listTop + listH + 12} width={width} />
    </Svg>
  );
}

// ── Force-field (Lewin) ───────────────────────────────────────────────────────
function Field({ data, pal, width }: PrimProps<ForcesData>) {
  const cx = width / 2;
  const rowH = 38, top = PAD + 46;
  const n = Math.max(data.left.items.length, data.right.items.length);
  const barH = n * rowH + 10;
  const half = cx - PAD - 10;
  const maxLen = Math.min(170, half * 0.55);
  const labelW = half - maxLen - 18;
  const L = total(data.left), R = total(data.right);
  const H = top + barH + 30 + verdictH(data.verdict, width) + PAD;
  const subj = wrap(data.subject, 150, 12.5, 2);
  const arrows = (s: ForceSide, k: 0 | 1) => s.items.map((it, i) => {
    const y = top + 10 + i * rowH + rowH / 2;
    const w = it.weight ?? 3;
    const len = 34 + (clamp(w, 0, 10) / 10) * (maxLen - 34);
    const t = 3 + clamp(w, 0, 10) * 0.9;
    const tipX = k === 0 ? cx - 10 : cx + 10;
    const tailX = k === 0 ? tipX - len : tipX + len;
    const lines = wrap(it.label, labelW, 12, 2);
    const tx = k === 0 ? tailX - 10 : tailX + 10;
    return (
      <g key={`${k}-${i}`}>
        <title>{`${it.label}: strength ${w}`}</title>
        <path d={blockArrow(tailX, y, tipX, t)} fill={k === 0 ? pal.accent : catColor(pal, 1)} />
        <T pal={pal} x={tx} y={y + 4 - ((lines.length - 1) * 14) / 2} size={12} textAnchor={k === 0 ? 'end' : 'start'}>
          {lines.map((l, j) => <tspan key={j} x={tx} dy={j ? 14 : 0}>{l}</tspan>)}
        </T>
      </g>
    );
  });
  return (
    <Svg width={width} height={H} pal={pal} label={`Force field on ${data.subject}: ${data.left.label} ${L} vs ${data.right.label} ${R}`}>
      <T pal={pal} x={PAD} y={PAD + 12} size={13} bold>{clip(data.left.label, half - 40, 13)} →</T>
      <T pal={pal} x={width - PAD} y={PAD + 12} size={13} bold textAnchor="end">← {clip(data.right.label, half - 40, 13)}</T>
      <T pal={pal} x={cx} y={top - 16 - (subj.length - 1) * 15} size={12.5} bold textAnchor="middle">
        {subj.map((l, i) => <tspan key={i} x={cx} dy={i ? 15 : 0}>{l}</tspan>)}
      </T>
      <rect x={cx - 4} y={top} width={8} height={barH} rx={2} fill={pal.ink} />
      {arrows(data.left, 0)}
      {arrows(data.right, 1)}
      <T pal={pal} x={cx - 16} y={top + barH + 20} size={12} muted textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>Σ {L}</T>
      <T pal={pal} x={cx + 16} y={top + barH + 20} size={12} muted style={{ fontVariantNumeric: 'tabular-nums' }}>Σ {R}</T>
      <Verdict pal={pal} text={data.verdict} y={top + barH + 46} width={width} />
    </Svg>
  );
}

// ── Tug of war ────────────────────────────────────────────────────────────────
function Tug({ data, pal, width }: PrimProps<ForcesData>) {
  const cx = width / 2;
  const L = total(data.left), R = total(data.right);
  const shift = ((R - L) / Math.max(1, L + R)) * Math.min(120, width * 0.18);
  const half = cx - PAD - 34;
  // chips laid out from the centre outward, wrapping into rows above the rope
  const layout = (s: ForceSide, dir: -1 | 1) => {
    const chips: { x: number; row: number; w: number; label: string; weight: number }[] = [];
    let row = 0, used = 0;
    for (const it of s.items) {
      const label = clip(it.label, Math.min(170, half - 10), 12);
      const w = textWidth(label, 12) + 26;
      if (used + w > half && used > 0) { row++; used = 0; }
      const start = 26 + used;
      chips.push({ x: dir < 0 ? cx - start - w : cx + start, row, w, label, weight: it.weight ?? 3 });
      used += w + 8;
    }
    return chips;
  };
  const lc = layout(data.left, -1), rc = layout(data.right, 1);
  const rowsN = Math.max(1, ...lc.map((c) => c.row + 1), ...rc.map((c) => c.row + 1));
  const subj = wrap(data.subject, width - 2 * PAD, 14, 2);
  const top = PAD + subj.length * 18 + 14;
  const ropeY = top + rowsN * 34 + 6;
  const H = ropeY + 48 + verdictH(data.verdict, width) + PAD;
  const chip = (c: (typeof lc)[number], k: 0 | 1, i: number) => {
    const y = ropeY - 30 - c.row * 34;
    return (
      <g key={`${k}-${i}`}>
        <title>{`${c.label}: strength ${c.weight}`}</title>
        <rect x={c.x} y={y} width={c.w} height={24} rx={12} fill={pal.mutedFill} stroke={pal.axis} />
        <circle cx={c.x + 12} cy={y + 12} r={3 + clamp(c.weight, 0, 10) * 0.25} fill={k === 0 ? pal.accent : catColor(pal, 1)} />
        <T pal={pal} x={c.x + 20} y={y + 16} size={12}>{c.label}</T>
      </g>
    );
  };
  const tw = (s: number) => 2 + Math.min(8, s * 0.35);
  return (
    <Svg width={width} height={H} pal={pal} label={`Tug of war over ${data.subject}: ${data.left.label} ${L} vs ${data.right.label} ${R}`}>
      <T pal={pal} x={cx} y={PAD + 13} size={14} bold textAnchor="middle">
        {subj.map((l, i) => <tspan key={i} x={cx} dy={i ? 18 : 0}>{l}</tspan>)}
      </T>
      <line x1={cx} x2={cx} y1={top - 2} y2={ropeY + 22} stroke={pal.grid} />
      <path d={blockArrow(cx - 4, ropeY, PAD + 4, tw(L))} fill={pal.accent} opacity={0.9} />
      <path d={blockArrow(cx + 4, ropeY, width - PAD - 4, tw(R))} fill={catColor(pal, 1)} opacity={0.9} />
      <path d={`M${cx + shift},${ropeY - 12} L${cx + shift + 7},${ropeY} L${cx + shift},${ropeY + 12} L${cx + shift - 7},${ropeY} Z`} fill={pal.ink} stroke={pal.ring} strokeWidth={2}>
        <title>{L === R ? 'Balanced' : `Pulled toward ${R > L ? data.right.label : data.left.label}`}</title>
      </path>
      {lc.map((c, i) => chip(c, 0, i))}
      {rc.map((c, i) => chip(c, 1, i))}
      <T pal={pal} x={PAD} y={ropeY + 30} size={13} bold>{clip(data.left.label, cx - PAD - 50, 13)}</T>
      <T pal={pal} x={PAD} y={ropeY + 45} size={11.5} muted style={{ fontVariantNumeric: 'tabular-nums' }}>Σ {L}</T>
      <T pal={pal} x={width - PAD} y={ropeY + 30} size={13} bold textAnchor="end">{clip(data.right.label, cx - PAD - 50, 13)}</T>
      <T pal={pal} x={width - PAD} y={ropeY + 45} size={11.5} muted textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>Σ {R}</T>
      <Verdict pal={pal} text={data.verdict} y={ropeY + 66} width={width} />
    </Svg>
  );
}

export function Forces(p: PrimProps<ForcesData>) {
  if (!p.data?.left?.items?.length || !p.data?.right?.items?.length) return <Empty pal={p.pal} width={p.width} msg="Needs forces on both sides" />;
  const v = String(p.params.variant ?? 'balance');
  return v === 'field' ? <Field {...p} /> : v === 'tug' ? <Tug {...p} /> : <Balance {...p} />;
}

// ── Sets ──────────────────────────────────────────────────────────────────────
const norm = (s: string) => s.trim().toLowerCase();

function ItemList({ pal, x, y, title, items, w, bold }: { pal: Palette; x: number; y: number; title?: string; items?: string[]; w: number; bold?: boolean }) {
  const list = (items ?? []).slice(0, 5);
  const lines: { t: string; b: boolean }[] = [];
  if (title) for (const l of wrap(title, w, 12, 2)) lines.push({ t: l, b: !!bold });
  for (const it of list) lines.push({ t: clip(it, w, 11.5), b: false });
  if ((items?.length ?? 0) > 5) lines.push({ t: `+${items!.length - 5} more`, b: false });
  const y0 = y - ((lines.length - 1) * 15) / 2 + 4;
  return (
    <g>
      {lines.map((l, i) => <T key={i} pal={pal} x={x} y={y0 + i * 15} size={l.b ? 12 : 11.5} bold={l.b} muted={!l.b && !!title} textAnchor="middle">{l.t}</T>)}
    </g>
  );
}

function Venn({ data, pal, width }: PrimProps<SetsData>) {
  const sets = data.sets.slice(0, 3);
  const n = sets.length;
  const idx = (name: string) => sets.findIndex((s) => norm(s.name) === norm(name));
  const overlap = (members: number[]) => data.overlaps.find((o) => {
    const ids = o.sets.map(idx).sort();
    return ids.length === members.length && ids.every((v, i) => v === members[i]);
  });
  const fills = sets.map((_, i) => catColor(pal, i));
  if (n === 2) {
    const r = Math.min(150, (width - 2 * PAD) / 3.3);
    const d = r * 1.1;
    const cy = PAD + 26 + r;
    const c = [{ x: width / 2 - d / 2, y: cy }, { x: width / 2 + d / 2, y: cy }];
    const ov = overlap([0, 1]);
    const H = cy + r + PAD + 6;
    return (
      <Svg width={width} height={H} pal={pal} label={`Venn diagram: ${sets.map((s) => s.name).join(' and ')}`}>
        {c.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill={fills[i]} fillOpacity={pal.dark ? 0.2 : 0.12} stroke={fills[i]} strokeWidth={1.5}><title>{sets[i].name}</title></circle>)}
        <T pal={pal} x={c[0].x - r * 0.35} y={PAD + 14} size={13} bold textAnchor="middle">{clip(sets[0].name, r * 1.3, 13)}</T>
        <T pal={pal} x={c[1].x + r * 0.35} y={PAD + 14} size={13} bold textAnchor="middle">{clip(sets[1].name, r * 1.3, 13)}</T>
        <ItemList pal={pal} x={c[0].x - r * 0.38} y={cy} items={sets[0].items} w={r * 0.78} />
        <ItemList pal={pal} x={c[1].x + r * 0.38} y={cy} items={sets[1].items} w={r * 0.78} />
        {ov && <ItemList pal={pal} x={width / 2} y={cy} title={ov.label} items={ov.items} w={(2 * r - d) * 0.8} bold />}
      </Svg>
    );
  }
  // three sets: two on top, one below
  const r = Math.min(130, (width - 2 * PAD) / 3.4);
  const d = r * 1.12;
  const h = (d * Math.sqrt(3)) / 2;
  const top = PAD + 26;
  const c = [
    { x: width / 2 - d / 2, y: top + r },
    { x: width / 2 + d / 2, y: top + r },
    { x: width / 2, y: top + r + h },
  ];
  const g = { x: (c[0].x + c[1].x + c[2].x) / 3, y: (c[0].y + c[1].y + c[2].y) / 3 };
  const out = (p: { x: number; y: number }, k: number) => {
    const dx = p.x - g.x, dy = p.y - g.y, len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * k, y: p.y + (dy / len) * k };
  };
  const H = c[2].y + r + 30 + PAD;
  const excl = c.map((p) => out(p, r * 0.42));
  const pairs: [number, number][] = [[0, 1], [0, 2], [1, 2]];
  return (
    <Svg width={width} height={H} pal={pal} label={`Venn diagram: ${sets.map((s) => s.name).join(', ')}`}>
      {c.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill={fills[i]} fillOpacity={pal.dark ? 0.18 : 0.1} stroke={fills[i]} strokeWidth={1.5}><title>{sets[i].name}</title></circle>)}
      <T pal={pal} x={c[0].x - r * 0.45} y={PAD + 14} size={13} bold textAnchor="middle">{clip(sets[0].name, r * 1.2, 13)}</T>
      <T pal={pal} x={c[1].x + r * 0.45} y={PAD + 14} size={13} bold textAnchor="middle">{clip(sets[1].name, r * 1.2, 13)}</T>
      <T pal={pal} x={c[2].x} y={H - PAD - 4} size={13} bold textAnchor="middle">{clip(sets[2].name, r * 1.6, 13)}</T>
      {excl.map((p, i) => <ItemList key={i} pal={pal} x={p.x} y={p.y} items={sets[i].items} w={r * 0.7} />)}
      {pairs.map(([a, b]) => {
        const ov = overlap([a, b]);
        if (!ov) return null;
        const third = 3 - a - b;
        const m = { x: (c[a].x + c[b].x) / 2, y: (c[a].y + c[b].y) / 2 };
        const dx = m.x - c[third].x, dy = m.y - c[third].y, len = Math.hypot(dx, dy) || 1;
        const p = { x: m.x + (dx / len) * r * 0.22, y: m.y + (dy / len) * r * 0.22 };
        return <ItemList key={`${a}${b}`} pal={pal} x={p.x} y={p.y} title={ov.label} items={ov.items?.slice(0, 2)} w={r * 0.5} bold />;
      })}
      {(() => { const ov = overlap([0, 1, 2]); return ov ? <ItemList pal={pal} x={g.x} y={g.y + 4} title={ov.label} items={ov.items?.slice(0, 1)} w={r * 0.42} bold /> : null; })()}
    </Svg>
  );
}

function Euler({ data, pal, width }: PrimProps<SetsData>) {
  // first = outermost; each inner set sits inside the previous one, resting toward the bottom
  const sets = data.sets;
  const n = sets.length;
  const R0 = Math.min((width - 2 * PAD) / 2, 200);
  const cx = width / 2;
  const H = 2 * R0 * 0.82 + 2 * PAD + 4;
  const bottom = H - PAD - 2;
  const rx = (i: number) => R0 * (1 - i * (0.62 / n)) * (i === 0 ? 1 : 0.95);
  const ry = (i: number) => rx(i) * 0.82;
  return (
    <Svg width={width} height={H} pal={pal} label={`Euler diagram: ${sets.map((s) => s.name).join(' ⊃ ')}`}>
      {sets.map((s, i) => {
        const cy = bottom - ry(i) - i * 4;
        const top = cy - ry(i);
        const nextTop = i + 1 < n ? bottom - 2 * ry(i + 1) - (i + 1) * 4 : bottom - 8;
        const room = nextTop - top - 6;
        const listItems = room > 40 ? s.items : undefined;
        return (
          <g key={i}>
            <ellipse cx={cx} cy={cy} rx={rx(i)} ry={ry(i)} fill={catColor(pal, i)} fillOpacity={pal.dark ? 0.16 : 0.09} stroke={catColor(pal, i)} strokeWidth={1.5}><title>{s.name}</title></ellipse>
            {i === n - 1
              ? <ItemList pal={pal} x={cx} y={cy} title={s.name} items={s.items} w={rx(i) * 1.4} bold />
              : <ItemList pal={pal} x={cx} y={top + Math.min(room, 22 + (listItems?.length ?? 0) * 15) / 2 + 6} title={s.name} items={listItems?.slice(0, Math.max(0, Math.floor((room - 22) / 15)))} w={rx(i + 1) * 1.6} bold />}
          </g>
        );
      })}
    </Svg>
  );
}

export function Sets(p: PrimProps<SetsData>) {
  if (!p.data?.sets || p.data.sets.length < 2) return <Empty pal={p.pal} width={p.width} msg="Needs 2–3 sets" />;
  return p.data.nested || p.params.nested ? <Euler {...p} /> : <Venn {...p} />;
}

