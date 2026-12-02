// Radial forms: donut (share of a whole), radial bar (magnitude on concentric tracks), radar (profiles on 3+ axes).

import { arc as d3arc, pie as d3pie } from 'd3-shape';
import type { PrimProps } from '../types';
import type { SeriesData, ValuesData } from '../shapes';
import { clip, fmt, niceDomain, textWidth, ticks } from '../theme';
import { Empty, Legend, legendLayout, Svg, T } from './svg';
import { cat, pct, pos } from './part-util';

export function PartRadial(props: PrimProps) {
  const mode = (props.params.mode as string) ?? 'donut';
  if (mode === 'radar') return <Radar {...(props as PrimProps<SeriesData>)} />;
  if (mode === 'radial-bar') return <RadialBar {...(props as PrimProps<ValuesData>)} />;
  return <Donut {...(props as PrimProps<ValuesData>)} />;
}

function Donut({ data, pal, width }: PrimProps<ValuesData>) {
  // More than 7 slices: keep the 6 largest and fold the rest into "Other".
  let items = data.items.map((i) => ({ label: i.label, value: pos(i.value) }));
  if (items.length > 7) {
    const sorted = [...items].sort((a, b) => b.value - a.value);
    items = [...sorted.slice(0, 6), { label: 'Other', value: sorted.slice(6).reduce((a, b) => a + b.value, 0) }];
  }
  const total = items.reduce((a, b) => a + b.value, 0);
  if (total <= 0) return <Empty pal={pal} width={width} msg="Nothing to share out: every value is zero" />;
  const side = width >= 480;
  const D = Math.min(side ? 240 : width, 260), R = D / 2, r = R * 0.62;
  const arcs = d3pie<{ label: string; value: number }>().value((d) => d.value).sort(null).padAngle(0.012)(items);
  const arc = d3arc<(typeof arcs)[number]>().innerRadius(r).outerRadius(R).cornerRadius(2);
  const color = (i: number) => (items[i].label === 'Other' && i === items.length - 1 && data.items.length > 7 ? pal.muted : cat(pal, i));
  const focus = data.focus ? items.findIndex((i) => i.label === data.focus) : -1;
  const center = focus >= 0 ? { big: pct(items[focus].value, total), small: items[focus].label } : { big: fmt(total, data.unit), small: 'total' };
  const listX = side ? D + 36 : 0, listY = side ? Math.max(0, R - (items.length * 26) / 2) : D + 16;
  const listW = side ? Math.min(320, width - D - 36) : width;
  const H = side ? Math.max(D, items.length * 26) : D + 16 + items.length * 26;
  return (
    <Svg width={width} height={H} pal={pal} label={`Donut: ${items.map((i) => `${i.label} ${pct(i.value, total)}`).join(', ')}`}>
      <g transform={`translate(${side ? R : width / 2},${R})`}>
        {arcs.map((a, i) => (
          <path key={i} d={arc(a) ?? ''} fill={color(i)} opacity={focus >= 0 && i !== focus ? 0.35 : 1}>
            <title>{`${items[i].label}: ${fmt(items[i].value, data.unit)} (${pct(items[i].value, total)})`}</title>
          </path>
        ))}
        <T pal={pal} x={0} y={2} size={24} bold textAnchor="middle">{center.big}</T>
        <T pal={pal} x={0} y={20} size={11.5} muted textAnchor="middle">{clip(center.small, r * 1.6, 11.5)}</T>
      </g>
      <g transform={`translate(${listX},${listY})`}>
        {items.map((it, i) => (
          <g key={i} transform={`translate(0,${i * 26})`}>
            <rect width={12} height={12} y={2} rx={3} fill={color(i)} opacity={focus >= 0 && i !== focus ? 0.35 : 1} />
            <T pal={pal} x={20} y={12} size={13} bold={i === focus}>{clip(it.label, listW - 110, 13)}</T>
            <T pal={pal} x={listW} y={12} size={13} textAnchor="end" muted style={{ fontVariantNumeric: 'tabular-nums' }}>{`${fmt(it.value, data.unit)} · ${pct(it.value, total)}`}</T>
          </g>
        ))}
      </g>
    </Svg>
  );
}

function RadialBar({ data, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 10);
  const vals = items.map((i) => pos(i.value));
  const max = Math.max(...vals, 0) || 1;
  const D = Math.min(width, 380), R = D / 2 - 4;
  const track = Math.min(22, (R * 0.72) / items.length);
  const gap = 4;
  const sweep = 1.5 * Math.PI; // 270°, starting at 12 o'clock, clockwise
  const cx = width / 2, cy = R + 4;
  const arc = d3arc();
  return (
    <Svg width={width} height={D} pal={pal} label={`Radial bars: ${items.map((it, i) => `${it.label} ${fmt(vals[i], data.unit)}`).join(', ')}`}>
      <g transform={`translate(${cx},${cy})`}>
        {items.map((it, i) => {
          const outer = R - i * (track + gap), inner = outer - track;
          const color = data.focus ? (it.label === data.focus ? pal.accent : pal.muted) : pal.accent;
          const end = (vals[i] / max) * sweep;
          const label = `${it.label}  ${fmt(vals[i], data.unit)}`;
          return (
            <g key={i}>
              <title>{`${it.label}: ${fmt(vals[i], data.unit)}`}</title>
              <path d={arc({ innerRadius: inner, outerRadius: outer, startAngle: 0, endAngle: sweep }) ?? ''} fill={pal.mutedFill} />
              {end > 0 && <path d={arc({ innerRadius: inner, outerRadius: outer, startAngle: 0, endAngle: end, cornerRadius: Math.min(4, track / 2) } as never) ?? ''} fill={color} />}
              <T pal={pal} x={-8} y={-(inner + outer) / 2 + 4} size={Math.min(12, track * 0.75)} textAnchor="end">{clip(label, R * 0.95, 12)}</T>
            </g>
          );
        })}
      </g>
    </Svg>
  );
}

function Radar({ data, pal, width }: PrimProps<SeriesData>) {
  const axes = data.x;
  if (axes.length < 3) return <Empty pal={pal} width={width} msg="A radar needs at least 3 axes" />;
  const series = data.series.slice(0, 3); // all-pairs-safe cap for overlapping shapes
  const all = series.flatMap((s) => s.values);
  const [, hi] = niceDomain(all.length ? all : [1], true);
  const lo = Math.min(0, ...all);
  const legendItems = series.map((s, i) => ({ label: s.name, color: cat(pal, i) }));
  const lg = legendLayout(legendItems, width);
  const top = series.length >= 2 ? lg.height + 8 : 0;
  const labelPad = Math.min(120, Math.max(...axes.map((a) => textWidth(a, 12))) + 10);
  const R = Math.max(60, Math.min(170, width / 2 - labelPad - 8));
  const cx = width / 2, cy = top + R + 22;
  const n = axes.length;
  const ang = (k: number) => -Math.PI / 2 + (k / n) * 2 * Math.PI;
  const rad = (v: number) => ((v - lo) / (hi - lo || 1)) * R;
  const pt = (k: number, v: number) => [cx + Math.cos(ang(k)) * rad(v), cy + Math.sin(ang(k)) * rad(v)] as const;
  const rings = ticks(lo, hi, 4).filter((t) => t > lo);
  const top1 = rings[rings.length - 1];
  return (
    <Svg width={width} height={cy + R + 26} pal={pal} label={`Radar of ${series.map((s) => s.name).join(', ')} across ${axes.join(', ')}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      {rings.map((t) => (
        <g key={t}>
          <polygon points={axes.map((_, k) => pt(k, t).join(',')).join(' ')} fill="none" stroke={pal.grid} strokeWidth={1} />
          {t !== top1 && <T pal={pal} x={cx + 4} y={cy - rad(t) - 3} size={10} muted style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(t, data.unit)}</T>}
        </g>
      ))}
      {axes.map((a, k) => {
        const [x, y] = pt(k, hi);
        const c = Math.cos(ang(k));
        const anchor = Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end';
        const lx = cx + Math.cos(ang(k)) * (R + 10), ly = cy + Math.sin(ang(k)) * (R + 10) + 4 + (Math.sin(ang(k)) > 0.9 ? 6 : Math.sin(ang(k)) < -0.9 ? -4 : 0);
        return (
          <g key={a}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={pal.grid} strokeWidth={1} />
            <T pal={pal} x={lx} y={ly} size={12} textAnchor={anchor} muted>{clip(a, labelPad, 12)}</T>
          </g>
        );
      })}
      {series.map((s, i) => {
        const color = cat(pal, i);
        const pts = axes.map((_, k) => pt(k, s.values[k] ?? lo));
        return (
          <g key={s.name}>
            <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={color} fillOpacity={0.1} stroke={color} strokeWidth={2} strokeLinejoin="round" />
            {pts.map(([x, y], k) => (
              <circle key={k} cx={x} cy={y} r={4} fill={color} stroke={pal.surface} strokeWidth={2}>
                <title>{`${s.name} · ${axes[k]}: ${fmt(s.values[k] ?? NaN, data.unit)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </Svg>
  );
}
