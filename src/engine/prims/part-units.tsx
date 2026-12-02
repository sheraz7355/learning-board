// Counting in units: waffle (100 squares), pictogram rows (one glyph = N), parliament (seats in a hemicycle).

import type { ReactNode } from 'react';
import type { PrimProps } from '../types';
import type { ValuesData } from '../shapes';
import { clip, fmt, textWidth } from '../theme';
import { Legend, legendLayout, Svg, T } from './svg';
import { apportion, cat, pct, pos } from './part-util';

export function PartUnits(props: PrimProps<ValuesData>) {
  const mode = (props.params.mode as string) ?? 'waffle';
  if (mode === 'pictogram') return <Pictogram {...props} />;
  if (mode === 'parliament') return <Parliament {...props} />;
  return <Waffle {...props} />;
}

/** Side legend with value and share: label · value · %. */
function ShareList({ pal, items, x, y, width, total, unit }: { pal: PrimProps['pal']; items: { label: string; value: number; color: string }[]; x: number; y: number; width: number; total: number; unit?: string }) {
  return (
    <g transform={`translate(${x},${y})`}>
      {items.map((it, i) => (
        <g key={i} transform={`translate(0,${i * 26})`}>
          <title>{`${it.label}: ${fmt(it.value, unit)} (${pct(it.value, total)})`}</title>
          <rect width={12} height={12} y={2} rx={3} fill={it.color} />
          <T pal={pal} x={20} y={12} size={13}>{clip(it.label, width - 110, 13)}</T>
          <T pal={pal} x={width} y={12} size={13} textAnchor="end" muted style={{ fontVariantNumeric: 'tabular-nums' }}>{`${fmt(it.value, unit)} · ${pct(it.value, total)}`}</T>
        </g>
      ))}
    </g>
  );
}

function Waffle({ data, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 9);
  const vals = items.map((i) => pos(i.value));
  const total = vals.reduce((a, b) => a + b, 0);
  const counts = apportion(vals, 100);
  const side = width >= 520;
  const cell = side ? Math.min(26, Math.floor((width * 0.45) / 10)) : Math.min(26, Math.floor(width / 10));
  const grid = cell * 10;
  const owner: number[] = [];
  counts.forEach((c, i) => { for (let k = 0; k < c; k++) owner.push(i); });
  const colors = items.map((_, i) => cat(pal, i));
  const listW = side ? Math.min(320, width - grid - 32) : width;
  const listH = items.length * 26;
  const H = side ? Math.max(grid, listH) : grid + 16 + listH;
  return (
    <Svg width={width} height={H} pal={pal} label={`Waffle: ${items.map((i) => i.label).join(', ')}`}>
      {Array.from({ length: 100 }, (_, k) => {
        // Fill column-major from bottom-left, like reading shares up a bar.
        const col = Math.floor(k / 10), row = 9 - (k % 10);
        const o = owner[k];
        const fill = o === undefined ? pal.mutedFill : colors[o];
        return (
          <rect key={k} x={col * cell + 1} y={row * cell + 1} width={cell - 2} height={cell - 2} rx={2} fill={fill}>
            <title>{o === undefined ? 'empty' : `${items[o].label}: ${counts[o]} of 100 squares (${pct(vals[o], total)})`}</title>
          </rect>
        );
      })}
      <ShareList pal={pal} items={items.map((it, i) => ({ label: it.label, value: vals[i], color: colors[i] }))} x={side ? grid + 32 : 0} y={side ? Math.max(0, (grid - listH) / 2) : grid + 16} width={listW} total={total} unit={data.unit} />
    </Svg>
  );
}

/** Geometric glyphs (no emoji): person, dot, square. Drawn in a 20×20 box. */
function glyph(kind: string, color: string): ReactNode {
  if (kind === 'dot') return <circle cx={10} cy={10} r={8} fill={color} />;
  if (kind === 'square') return <rect x={2} y={2} width={16} height={16} rx={3} fill={color} />;
  return (
    <g fill={color}>
      <circle cx={10} cy={4.5} r={3.8} />
      <path d="M3.5,19 L3.5,13 Q3.5,9.5 7,9.5 L13,9.5 Q16.5,9.5 16.5,13 L16.5,19 Z" />
    </g>
  );
}

function Pictogram({ data, params, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 12);
  const vals = items.map((i) => pos(i.value));
  const max = Math.max(...vals, 0);
  const g = 20, gap = 4;
  const labelW = Math.min(170, Math.max(...items.map((i) => textWidth(i.label, 13))) + 12);
  const valW = Math.max(...vals.map((v) => textWidth(fmt(v, data.unit), 12))) + 14;
  const perRow = Math.max(5, Math.min(20, Math.floor((width - labelW - valW) / (g + gap))));
  // One glyph = a clean unit so the longest row fits in perRow glyphs.
  const unitV = max > 0 ? niceUp(max / perRow) : 1;
  const kind = (params.glyph as string) ?? 'person';
  const rowH = g + 12;
  const capH = 24;
  return (
    <Svg width={width} height={items.length * rowH + capH} pal={pal} label={`Pictogram: each glyph is ${fmt(unitV, data.unit)}`}>
      {items.map((it, i) => {
        const v = vals[i];
        const n = v / unitV;
        const whole = Math.floor(n), frac = n - whole;
        const color = data.focus ? (it.label === data.focus ? pal.accent : pal.muted) : pal.accent;
        const y = i * rowH;
        return (
          <g key={i} transform={`translate(0,${y})`}>
            <title>{`${it.label}: ${fmt(v, data.unit)}`}</title>
            <T pal={pal} x={labelW - 12} y={g / 2 + 5} size={13} textAnchor="end">{clip(it.label, labelW - 12, 13)}</T>
            {Array.from({ length: whole + (frac > 0.05 ? 1 : 0) }, (_, k) => {
              const part = k === whole ? frac : 1;
              return (
                <g key={k} transform={`translate(${labelW + k * (g + gap)},0)`}>
                  {part < 1 && <g opacity={1}>{glyph(kind, pal.mutedFill)}</g>}
                  <svg width={g * part} height={g} viewBox={`0 0 ${20 * part} 20`} overflow="hidden">{glyph(kind, color)}</svg>
                </g>
              );
            })}
            <T pal={pal} x={labelW + Math.max(1, Math.ceil(n)) * (g + gap) + 4} y={g / 2 + 5} size={12} muted>{fmt(v, data.unit)}</T>
          </g>
        );
      })}
      <g transform={`translate(${labelW},${items.length * rowH + 4})`}>
        <g transform="scale(0.7)">{glyph(kind, pal.ink2)}</g>
        <T pal={pal} x={20} y={12} size={12} muted>{`= ${fmt(unitV, data.unit)}`}</T>
      </g>
    </Svg>
  );
}
const niceUp = (v: number) => { const m = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map((k) => k * m).find((s) => s >= v) ?? 10 * m; };

function Parliament({ data, pal, width }: PrimProps<ValuesData>) {
  const items = data.items.slice(0, 9);
  const vals = items.map((i) => pos(i.value));
  const total = vals.reduce((a, b) => a + b, 0);
  // Real seat counts up to 400; above that, scale to 200 seats (shares kept).
  const seats = total > 0 && total <= 400 && vals.every(Number.isInteger) ? vals : apportion(vals, Math.min(200, Math.max(20, Math.round(total) || 20)));
  const S = seats.reduce((a, b) => a + b, 0);
  const W = Math.min(width, 520), R = W / 2 - 4;
  // Rows: pick the count whose dot spacing fits all seats.
  const r0 = R * 0.38;
  let rows = 1;
  const capacity = (n: number) => { let c = 0; const d = (R - r0) / n; for (let k = 0; k < n; k++) c += Math.floor((Math.PI * (r0 + d * (k + 0.5))) / d); return c; };
  while (capacity(rows) < S && rows < 30) rows++;
  const dr = (R - r0) / rows;
  const ring: number[] = [];
  for (let k = 0; k < rows; k++) ring.push(r0 + dr * (k + 0.5));
  // Seats per row proportional to row length; distribute S.
  const perRow = apportion(ring, S);
  const spots: { a: number; r: number }[] = [];
  ring.forEach((r, k) => { const n = perRow[k]; for (let j = 0; j < n; j++) spots.push({ a: n === 1 ? Math.PI / 2 : Math.PI - (j / (n - 1)) * Math.PI, r }); });
  spots.sort((p, q) => q.a - p.a || p.r - q.r); // left → right, inner first
  const owner: number[] = [];
  seats.forEach((c, i) => { for (let k = 0; k < c; k++) owner.push(i); });
  const arcGap = Math.min(...ring.map((r, k) => (perRow[k] > 1 ? (Math.PI * r) / (perRow[k] - 1) : dr)));
  const dot = Math.max(1.5, Math.min(dr, arcGap) * 0.42);
  const cx = W / 2, cy = R + 4 - dr * 0.08;
  const listItems = items.map((it, i) => ({ label: it.label, color: cat(pal, i) }));
  const lg = legendLayout(listItems.map((l, i) => ({ ...l, label: `${l.label} ${fmt(seats[i])}` })), width);
  const majority = Math.floor(S / 2) + 1;
  return (
    <Svg width={width} height={cy + dot + 16 + lg.height} pal={pal} label={`Seats: ${items.map((it, i) => `${it.label} ${seats[i]}`).join(', ')}`}>
      <g transform={`translate(${(width - W) / 2},0)`}>
        {spots.map((s, k) => {
          const o = owner[k];
          return (
            <circle key={k} cx={cx + Math.cos(s.a) * s.r} cy={cy - Math.sin(s.a) * s.r} r={dot} fill={o === undefined ? pal.mutedFill : cat(pal, o)}>
              <title>{o === undefined ? '' : `${items[o].label}: ${seats[o]} of ${S} (${pct(seats[o], S)})`}</title>
            </circle>
          );
        })}
        <T pal={pal} x={cx} y={cy - 22} size={26} bold textAnchor="middle">{fmt(S)}</T>
        <T pal={pal} x={cx} y={cy - 4} size={11.5} muted textAnchor="middle">{`majority ${fmt(majority)}`}</T>
      </g>
      <Legend pal={pal} items={listItems.map((l, i) => ({ ...l, label: `${l.label} ${fmt(seats[i])}` }))} x={0} y={cy + dot + 14} width={width} />
    </Svg>
  );
}
