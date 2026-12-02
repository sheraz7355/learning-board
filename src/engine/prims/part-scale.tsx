// Scale and narrowing: size comparison (areas ∝ value, for orders of magnitude) and funnel (stages that shrink).

import type { PrimProps } from '../types';
import type { ValuesData } from '../shapes';
import { clip, fmt, onFill } from '../theme';
import { Empty, Svg, T } from './svg';
import { pct, pos, tw } from './part-util';

export function PartScale(props: PrimProps<ValuesData>) {
  return (props.params.mode as string) === 'funnel' ? <Funnel {...props} /> : <Sizes {...props} />;
}

function Sizes({ data, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 8).map((i) => ({ ...i, value: pos(i.value) })).sort((a, b) => a.value - b.value);
  const max = Math.max(...items.map((i) => i.value), 0);
  if (max <= 0) return <Empty pal={pal} width={width} msg="Nothing to compare: every value is zero" />;
  // Area ∝ value. Each item gets a column at least as wide as its label; circles shrink until all columns fit.
  const gap = 14, MINR = 1.5;
  const rel = items.map((i) => Math.sqrt(i.value / max));
  const ratio = (i: number) => (i > 0 && items[i - 1].value > 0 ? items[i].value / items[i - 1].value : 0);
  const rtext = (r: number) => (r >= 10 ? fmt(Math.round(r)) : String(Number(r.toFixed(1))));
  const sub = (i: number) => `${fmt(items[i].value, data.unit)}${ratio(i) >= 1.5 ? `  ·  ×${rtext(ratio(i))}` : ''}`;
  const lab = items.map((it, i) => Math.min(170, Math.max(tw(it.label, 12, true), tw(sub(i), 11)) + 8));
  const colW = (k: number) => rel.map((r, i) => Math.max(2 * Math.max(MINR, r * k), lab[i]) + gap);
  let k = 130;
  while (k > 8 && colW(k).reduce((a, b) => a + b, 0) - gap > width) k *= 0.95;
  const cols = colW(k);
  const radii = rel.map((r) => Math.max(MINR, r * k));
  const tiny = items.filter((_, i) => rel[i] * k < MINR).length;
  const base = Math.max(...radii) * 2 + 8;
  let x = (width - (cols.reduce((a, b) => a + b, 0) - gap)) / 2;
  const slots = cols.map((w) => { const cx = x + (w - gap) / 2; x += w; return cx; });
  return (
    <Svg width={width} height={base + 52 + (tiny ? 18 : 0)} pal={pal} label={`Sizes compared by area: ${items.map((i) => `${i.label} ${fmt(i.value, data.unit)}`).join(', ')}`}>
      <line x1={0} x2={width} y1={base} y2={base} stroke={pal.axis} strokeWidth={1} />
      {items.map((it, i) => {
        const r = radii[i];
        const color = data.focus ? (it.label === data.focus ? pal.accent : pal.muted) : i === items.length - 1 ? pal.accent : pal.muted;
        return (
          <g key={i}>
            <title>{`${it.label}: ${fmt(it.value, data.unit)}${ratio(i) ? ` (${rtext(ratio(i))}× the previous)` : ''}`}</title>
            <circle cx={slots[i]} cy={base - r} r={r} fill={color} />
            <T pal={pal} x={slots[i]} y={base + 18} size={12} bold textAnchor="middle">{clip(it.label, (lab[i] - 8) / 1.09, 12)}</T>
            <T pal={pal} x={slots[i]} y={base + 33} size={11} muted textAnchor="middle">{sub(i)}</T>
          </g>
        );
      })}
      {tiny > 0 && <T pal={pal} x={0} y={base + 62} size={11} muted>{`${tiny} item${tiny === 1 ? ' is' : 's are'} too small to see at this scale (drawn as a dot): that is the point`}</T>}
    </Svg>
  );
}

function Funnel({ data, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 8).map((i) => ({ ...i, value: pos(i.value) }));
  const max = Math.max(...items.map((i) => i.value), 0);
  if (max <= 0) return <Empty pal={pal} width={width} msg="Nothing to show: every stage is zero" />;
  const rateW = 92;
  const W = width - rateW;
  const barH = 34, link = 22;
  const cx = W / 2;
  const w = (v: number) => Math.max(6, (v / max) * W);
  const color = (label: string) => (data.focus ? (label === data.focus ? pal.accent : pal.muted) : pal.accent);
  return (
    <Svg width={width} height={items.length * barH + (items.length - 1) * link} pal={pal} label={`Funnel: ${items.map((i) => `${i.label} ${fmt(i.value, data.unit)}`).join(' → ')}`}>
      {items.map((it, i) => {
        const y = i * (barH + link);
        const bw = w(it.value);
        const fill = color(it.label);
        const text = `${it.label}  ${fmt(it.value, data.unit)}`;
        const inside = tw(text, 12.5, true) + 16 <= bw;
        const next = items[i + 1];
        return (
          <g key={i}>
            <title>{`${it.label}: ${fmt(it.value, data.unit)} (${pct(it.value, items[0].value)} of the first stage)`}</title>
            <rect x={cx - bw / 2} y={y} width={bw} height={barH} rx={4} fill={fill} />
            {inside
              ? <T pal={pal} x={cx} y={y + barH / 2 + 4.5} size={12.5} textAnchor="middle" fill={onFill(fill)} bold>{text}</T>
              : <T pal={pal} x={cx + bw / 2 + 8} y={y + barH / 2 + 4.5} size={12.5} bold>{clip(text, W - (cx + bw / 2 + 8), 12.5)}</T>}
            {next && (
              <g>
                <path d={`M${cx - bw / 2},${y + barH} L${cx + bw / 2},${y + barH} L${cx + w(next.value) / 2},${y + barH + link} L${cx - w(next.value) / 2},${y + barH + link} Z`} fill={pal.mutedFill} />
                <T pal={pal} x={width} y={y + barH + link / 2 + 4} size={12} textAnchor="end" muted style={{ fontVariantNumeric: 'tabular-nums' }}>{`↓ ${pct(next.value, it.value)} continue`}</T>
              </g>
            )}
          </g>
        );
      })}
    </Svg>
  );
}
