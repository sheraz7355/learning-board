// Bars and dots over categories.
//   xy-bar   (values): bar (horizontal, sorted), column, diverging, lollipop, dot (Cleveland), waterfall, segmented
//   xy-group (series): stacked, grouped columns

import type { PrimProps } from '../types';
import type { SeriesData, ValuesData } from '../shapes';
import { catColor, clip, fmt, niceDomain, onFill, textWidth, wrap } from '../theme';
import { Empty, Legend, legendLayout, Svg, T, XGrid, YGrid } from './svg';
import { barPath, lin, seriesColors, tickLabelWidth } from './xy-common';

type BarMode = 'bar' | 'column' | 'diverging' | 'lollipop' | 'dot' | 'waterfall' | 'segmented';

export function XyBar({ data, params, pal, width }: PrimProps<ValuesData>) {
  const mode = (params.mode ?? 'bar') as BarMode;
  const items0 = (data?.items ?? []).filter((d) => Number.isFinite(d.value));
  if (!items0.length) return <Empty pal={pal} width={width} msg="No values to draw" />;
  if (mode === 'segmented') return <Segmented data={data} pal={pal} width={width} />;
  if (mode === 'column' || mode === 'waterfall') return <Columns data={data} mode={mode} pal={pal} width={width} />;

  const items = params.sort === false ? items0 : [...items0].sort((a, b) => b.value - a.value);
  // Colour: by group (legend) if groups exist; else accent, or focus/rest.
  const groups = [...new Set(items.map((d) => d.group).filter(Boolean))] as string[];
  const focus = data.focus?.toLowerCase();
  const color = (d: ValuesData['items'][number]) => {
    if (mode === 'diverging') return d.value < 0 ? pal.neg : pal.pos;
    if (focus) return d.label.toLowerCase() === focus ? pal.accent : pal.muted;
    if (groups.length > 1) return catColor(pal, groups.indexOf(d.group ?? ''));
    return pal.accent;
  };
  const legendItems = mode === 'diverging' ? [] : groups.length > 1 ? groups.map((g, i) => ({ label: g, color: catColor(pal, i) })) : [];
  const legH = legendLayout(legendItems, width).height;
  const vals = items.map((d) => d.value);
  const domain = mode === 'dot' ? niceDomain(vals, false) : niceDomain(vals, true);
  const labelW = Math.min(width * 0.34, Math.max(...items.map((d) => textWidth(d.label, 12) * (focus ? 1.1 : 1))) + 12);
  const valW = Math.max(...items.map((d) => textWidth(fmt(d.value, data.unit), 12))) + 12;
  const hasNeg = items.some((d) => d.value < 0) && mode !== 'dot';
  const row = items.length > 18 ? 22 : 28;
  const top = legH + 6;
  const left = labelW + (hasNeg ? valW : 0), right = width - valW;
  const x = lin(domain, [left, right]);
  const H = top + items.length * row + 22;
  const thick = mode === 'bar' || mode === 'diverging' ? Math.min(18, row - 8) : 0;
  const zero = x(Math.max(domain[0], Math.min(0, domain[1])));

  return (
    <Svg width={width} height={H} pal={pal} label={`${mode} chart: ${items.map((d) => `${d.label} ${fmt(d.value, data.unit)}`).join(', ')}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <XGrid pal={pal} y0={top} y1={top + items.length * row} x={x} domain={domain} unit={data.unit} n={Math.max(2, Math.min(6, Math.floor((right - left) / 70)))} />
      {items.map((d, i) => {
        const cy = top + i * row + row / 2;
        const c = color(d);
        const xv = x(d.value);
        const neg = d.value < 0;
        const tip = `${d.label}: ${fmt(d.value, data.unit)}${d.note ? ` — ${d.note}` : ''}`;
        const valX = neg ? Math.min(xv, zero) - 6 : Math.max(xv, zero) + 6;
        const divLabelLeft = mode === 'diverging';
        return (
          <g key={`${d.label}${i}`}>
            <title>{tip}</title>
            {mode === 'dot' && <line x1={left} x2={right} y1={cy} y2={cy} stroke={pal.grid} />}
            <T pal={pal} x={labelW - 8} y={cy + 4} size={12} textAnchor="end" bold={!!focus && d.label.toLowerCase() === focus}>{clip(d.label, (labelW - 12) / (focus ? 1.1 : 1), 12)}</T>
            {thick > 0 && <path d={barPath(Math.min(xv, zero), cy - thick / 2, Math.abs(xv - zero), thick, neg ? 'left' : 'right')} fill={c} />}
            {mode === 'lollipop' && <line x1={zero} x2={xv} y1={cy} y2={cy} stroke={c} strokeWidth={2} />}
            {(mode === 'lollipop' || mode === 'dot') && <circle cx={xv} cy={cy} r={5.5} fill={c} stroke={pal.ring} strokeWidth={2} />}
            <T pal={pal} x={mode === 'dot' || mode === 'lollipop' ? xv + (neg ? -10 : 10) : valX} y={cy + 4} size={12} textAnchor={neg ? 'end' : 'start'} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {(divLabelLeft || mode === 'bar' || i === 0 || items.length <= 12) ? fmt(d.value, data.unit) : ''}
            </T>
          </g>
        );
      })}
      {(mode === 'bar' || mode === 'diverging' || mode === 'lollipop') && <line x1={zero} x2={zero} y1={top - 2} y2={top + items.length * row} stroke={pal.axis} />}
    </Svg>
  );
}

/** Vertical columns; waterfall floats each delta from the running total and adds a computed total. */
function Columns({ data, mode, pal, width }: { data: ValuesData; mode: 'column' | 'waterfall'; pal: PrimProps['pal']; width: number }) {
  type Bar = { label: string; lo: number; hi: number; value: number; kind: 'total' | 'up' | 'down' | 'plain'; note?: string };
  const bars: Bar[] = [];
  if (mode === 'waterfall') {
    let run = 0;
    data.items.forEach((d, i) => {
      if (i === 0) { run = d.value; bars.push({ label: d.label, lo: Math.min(0, d.value), hi: Math.max(0, d.value), value: d.value, kind: 'total', note: d.note }); return; }
      const next = run + d.value;
      bars.push({ label: d.label, lo: Math.min(run, next), hi: Math.max(run, next), value: d.value, kind: d.value >= 0 ? 'up' : 'down', note: d.note });
      run = next;
    });
    bars.push({ label: 'End', lo: Math.min(0, run), hi: Math.max(0, run), value: run, kind: 'total' });
  } else data.items.forEach((d) => bars.push({ label: d.label, lo: Math.min(0, d.value), hi: Math.max(0, d.value), value: d.value, kind: 'plain', note: d.note }));

  const focus = data.focus?.toLowerCase();
  const domain = niceDomain(bars.flatMap((b) => [b.lo, b.hi]), true);
  const left = tickLabelWidth(domain, data.unit) + 10;
  const band = (width - left) / bars.length;
  const thick = Math.min(24, band * 0.62);
  const labelLines = bars.map((b) => wrap(b.label, band - 6, 11, 2));
  const xLabH = Math.max(...labelLines.map((l) => l.length)) * 13 + 8;
  const top = 18;
  const plotH = Math.min(240, Math.max(160, width * 0.34));
  const y = lin(domain, [top + plotH, top]);
  const H = top + plotH + xLabH + (mode === 'waterfall' ? 24 : 4);
  const colorOf = (b: Bar) => {
    if (b.kind === 'total') return pal.ink2;
    if (b.kind === 'up') return pal.pos;
    if (b.kind === 'down') return pal.neg;
    if (focus) return b.label.toLowerCase() === focus ? pal.accent : pal.muted;
    return pal.accent;
  };
  const showAll = bars.length <= 14;
  return (
    <Svg width={width} height={H} pal={pal} label={`${mode} chart: ${bars.map((b) => `${b.label} ${fmt(b.value, data.unit)}`).join(', ')}`}>
      <YGrid pal={pal} x0={left} x1={width} y={y} domain={domain} unit={data.unit} />
      {bars.map((b, i) => {
        const cx = left + band * i + band / 2;
        const y0 = y(b.hi), h = Math.max(1, y(b.lo) - y(b.hi));
        const down = mode === 'column' ? b.value < 0 : b.kind === 'down';
        const dir = mode === 'column' ? (b.value < 0 ? 'down' : 'up') : 'up';
        const labelY = (down && mode === 'column') ? y(b.lo) + 14 : y0 - 6;
        const txt = mode === 'waterfall' && b.kind !== 'total' ? `${b.value >= 0 ? '+' : ''}${fmt(b.value, data.unit)}` : fmt(b.value, data.unit);
        return (
          <g key={`${b.label}${i}`}>
            <title>{`${b.label}: ${txt}${b.note ? ` — ${b.note}` : ''}`}</title>
            <path d={mode === 'waterfall' && b.kind !== 'total' ? barPath(cx - thick / 2, y0, thick, h, 'up', 2) : barPath(cx - thick / 2, y0, thick, h, dir)} fill={colorOf(b)} />
            {mode === 'waterfall' && i < bars.length - 1 && (
              <line x1={cx + thick / 2} x2={cx + band - thick / 2} y1={y(b.kind === 'down' ? b.lo : b.kind === 'total' ? b.value : b.hi)} y2={y(b.kind === 'down' ? b.lo : b.kind === 'total' ? b.value : b.hi)} stroke={pal.axis} strokeDasharray="none" />
            )}
            {(showAll || i === 0 || i === bars.length - 1) && <T pal={pal} x={cx} y={labelY} size={11} textAnchor="middle" bold={b.kind === 'total'}>{txt}</T>}
            <T pal={pal} x={cx} y={top + plotH + 15} size={11} muted textAnchor="middle">
              {labelLines[i].map((l, k) => <tspan key={k} x={cx} dy={k ? 13 : 0}>{l}</tspan>)}
            </T>
          </g>
        );
      })}
      {mode === 'waterfall' && (
        <g transform={`translate(${left},${H - 8})`}>
          {[{ c: pal.pos, l: 'Increase' }, { c: pal.neg, l: 'Decrease' }, { c: pal.ink2, l: 'Total' }].map((k, i) => (
            <g key={k.l} transform={`translate(${i * 90},0)`}><rect y={-9} width={10} height={10} rx={2} fill={k.c} /><T pal={pal} x={14} y={0} size={11} muted>{k.l}</T></g>
          ))}
        </g>
      )}
    </Svg>
  );
}

/** One whole split into parts: a 28px bar, share printed inside when it fits, legend in block order. */
function Segmented({ data, pal, width }: { data: ValuesData; pal: PrimProps['pal']; width: number }) {
  const items = data.items.filter((d) => d.value > 0);
  const total = items.reduce((s, d) => s + d.value, 0) || 1;
  const gap = 2;
  const usable = width - gap * (items.length - 1);
  const legendItems = items.map((d, i) => ({ label: d.label, color: catColor(pal, i) }));
  const leg = legendLayout(legendItems, width);
  let x = 0;
  const H = 28 + 12 + leg.height + 22;
  return (
    <Svg width={width} height={H} pal={pal} label={`Parts of ${fmt(total, data.unit)}: ${items.map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`).join(', ')}`}>
      {items.map((d, i) => {
        const w = (d.value / total) * usable;
        const x0 = x;
        x += w + gap;
        const c = catColor(pal, i);
        const share = `${Math.round((d.value / total) * 100)}%`;
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label}: ${fmt(d.value, data.unit)} (${share})`}</title>
            <rect x={x0} y={0} width={Math.max(1, w)} height={28} rx={4} fill={c} />
            {textWidth(share, 12) + 14 < w && <text x={x0 + 7} y={18} fontSize={12} fontWeight={600} fill={onFill(c)}>{share}</text>}
          </g>
        );
      })}
      <Legend pal={pal} items={legendItems} x={0} y={40} width={width} />
      {legendItems.length === 1 && <T pal={pal} x={0} y={52} size={12} muted>{legendItems[0].label}</T>}
      <T pal={pal} x={0} y={H - 4} size={11} muted>{`Total ${fmt(total, data.unit)}`}</T>
    </Svg>
  );
}

// ── Series bars ─────────────────────────────────────────────────────────────
export function XyGroup({ data, params, pal, width }: PrimProps<SeriesData>) {
  const stacked = params.mode === 'stacked';
  const cats = data?.x ?? [];
  const series = data?.series ?? [];
  if (!cats.length || !series.length) return <Empty pal={pal} width={width} msg="Needs categories and at least one series" />;
  const names = series.map((s) => s.name);
  const colors = seriesColors(pal, names, data.focus);
  const legendItems = names.map((n, i) => ({ label: n, color: colors[i] }));
  const legH = legendLayout(legendItems, width).height;
  const val = (s: number, c: number) => { const v = series[s].values[c]; return Number.isFinite(v) ? v : 0; };
  const totals = cats.map((_, c) => series.reduce((sum, _s, s) => sum + Math.max(0, val(s, c)), 0));
  const domain = stacked ? niceDomain(totals, true) : niceDomain(series.flatMap((s) => s.values.filter(Number.isFinite)), true);
  const left = tickLabelWidth(domain, data.unit) + 10;
  const band = (width - left) / cats.length;
  const top = legH + 18;
  const plotH = Math.min(240, Math.max(160, width * 0.34));
  const y = lin(domain, [top + plotH, top]);
  const labelLines = cats.map((c) => wrap(c, band - 6, 11, 2));
  const H = top + plotH + Math.max(...labelLines.map((l) => l.length)) * 13 + 10;
  const gap = 2;
  const groupThick = Math.min(24, (band * 0.78 - gap * (series.length - 1)) / series.length);
  const stackThick = Math.min(24, band * 0.6);
  const showVals = !stacked && cats.length * series.length <= 16 && series.every((s) => s.values.every((v) => textWidth(fmt(v, data.unit), 10) <= groupThick + gap + 2));
  return (
    <Svg width={width} height={H} pal={pal} label={`${stacked ? 'Stacked' : 'Grouped'} bars of ${names.join(', ')} by ${cats.join(', ')}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <YGrid pal={pal} x0={left} x1={width} y={y} domain={domain} unit={data.unit} />
      {cats.map((cat, c) => {
        const cx = left + band * c + band / 2;
        let acc = 0;
        const segs = series.map((s, si) => {
          const v = val(si, c);
          if (stacked) {
            const lo = acc, hi = acc + Math.max(0, v);
            acc = hi;
            const top0 = y(hi) + (si > 0 ? 0 : 0), h = Math.max(0, y(lo) - y(hi) - (si > 0 ? gap : 0));
            const isTop = si === series.length - 1 || series.slice(si + 1).every((_, k) => val(si + 1 + k, c) <= 0);
            return <path key={s.name} d={isTop ? barPath(cx - stackThick / 2, top0, stackThick, h, 'up') : `M${cx - stackThick / 2},${top0} h${stackThick} v${h} h${-stackThick} Z`} fill={colors[si]}><title>{`${cat} · ${s.name}: ${fmt(v, data.unit)}`}</title></path>;
          }
          const total = series.length * groupThick + (series.length - 1) * gap;
          const bx = cx - total / 2 + si * (groupThick + gap);
          const y0 = y(Math.max(0, v)), h = Math.abs(y(v) - y(0));
          return (
            <g key={s.name}>
              <path d={barPath(bx, y0, groupThick, Math.max(1, h), v < 0 ? 'down' : 'up')} fill={colors[si]}><title>{`${cat} · ${s.name}: ${fmt(v, data.unit)}`}</title></path>
              {showVals && <T pal={pal} x={bx + groupThick / 2} y={v < 0 ? y(v) + 13 : y0 - 5} size={10} textAnchor="middle">{fmt(v, data.unit)}</T>}
            </g>
          );
        });
        return (
          <g key={`${cat}${c}`}>
            {segs}
            {stacked && <T pal={pal} x={cx} y={y(totals[c]) - 6} size={11} textAnchor="middle" bold>{fmt(totals[c], data.unit)}</T>}
            <T pal={pal} x={cx} y={top + plotH + 15} size={11} muted textAnchor="middle">
              {labelLines[c].map((l, k) => <tspan key={k} x={cx} dy={k ? 13 : 0}>{l}</tspan>)}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}
