// Lines and areas over an ordered x: line, area, streamgraph, bump (ranks), small multiples, horizon.

import { area, curveBasis, curveLinear, curveMonotoneX, line, stack, stackOffsetWiggle, stackOrderInsideOut } from 'd3-shape';
import type { PrimProps } from '../types';
import type { SeriesData } from '../shapes';
import { clip, fmt, mix, niceDomain, onFill, textWidth } from '../theme';
import { Empty, Legend, legendLayout, Svg, T, YGrid } from './svg';
import { labelStep, lin, seriesColors, spread, tickLabelWidth } from './xy-common';

type Mode = 'line' | 'area' | 'stream' | 'bump' | 'multiples' | 'horizon';

export function XyLine({ data, params, pal, width }: PrimProps<SeriesData>) {
  const mode = (params.mode ?? 'line') as Mode;
  const xs = data?.x ?? [];
  const series = (data?.series ?? []).map((s) => ({ name: s.name, values: xs.map((_, i) => s.values[i] ?? NaN) }));
  if (xs.length < 2 || !series.length) return <Empty pal={pal} width={width} msg="Needs at least two x values and one series" />;
  if (mode === 'multiples') return <Multiples data={data} series={series} pal={pal} width={width} />;
  if (mode === 'horizon') return <Horizon data={data} series={series} pal={pal} width={width} />;

  const names = series.map((s) => s.name);
  const colors = seriesColors(pal, names, data.focus);
  const legendItems = names.map((n, i) => ({ label: n, color: colors[i] }));
  const { height: legH } = series.length > 1 ? legendLayout(legendItems, width) : { height: 0 };
  const bump = mode === 'bump';
  const stream = mode === 'stream';
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  const domain: [number, number] = bump ? [1, Math.max(series.length, ...all)] : niceDomain(all, mode === 'area' || mode === 'line' ? Math.min(...all) >= 0 && Math.min(...all) < Math.max(...all) * 0.5 : true);
  const direct = !stream && series.length <= (bump ? 10 : 5);
  const valW = bump ? 0 : Math.max(...series.map((s) => textWidth(fmt(s.values[s.values.length - 1], data.unit), 12) * 1.08));
  const nameW = series.length > 1 || bump ? Math.max(...names.map((n) => textWidth(n, 12))) + 6 : 0;
  const endW = direct ? Math.min(bump ? 150 : 190, valW + nameW + 20) : 14;
  const left = bump ? Math.min(150, Math.max(...names.map((n) => textWidth(n, 12))) + 14) : stream ? 8 : tickLabelWidth(domain, data.unit) + 10;
  const top = legH + 10;
  const plotH = bump ? Math.max(120, series.length * 30) : Math.min(260, Math.max(170, width * 0.38));
  const right = width - endW;
  const x = lin([0, xs.length - 1], [left + 6, right - 6]);
  const y = bump ? lin([1, domain[1]], [top + 8, top + plotH - 8]) : lin(domain, [top + plotH, top]);
  const H = top + plotH + 28;
  const step = labelStep(xs, (right - left) / Math.max(1, xs.length - 1));

  const pts = (vals: number[]) => vals.map((v, i) => [x(i), y(v)] as [number, number]).filter((_, i) => Number.isFinite(vals[i]));
  const ln = line<[number, number]>().curve(bump ? curveMonotoneX : curveLinear);

  // Streamgraph layers
  let layers: { d: string; name: string; color: string; lx: number; ly: number; th: number }[] = [];
  if (stream) {
    const rows = xs.map((_, i) => Object.fromEntries(series.map((s) => [s.name, Math.max(0, s.values[i] || 0)])));
    const st = stack<Record<string, number>>().keys(names).offset(stackOffsetWiggle).order(stackOrderInsideOut)(rows);
    const lo = Math.min(...st.flatMap((l) => l.map((p) => p[0]))), hi = Math.max(...st.flatMap((l) => l.map((p) => p[1])));
    const ys = lin([lo, hi], [top + plotH, top]);
    const ar = area<[number, number]>().x((_, i) => x(i)).y0((p) => ys(p[0])).y1((p) => ys(p[1])).curve(curveBasis);
    layers = st.map((l) => {
      const idx = names.indexOf(l.key);
      let best = 0, th = -1;
      l.forEach((p, i) => { const t = ys(p[0]) - ys(p[1]); if (t > th) { th = t; best = i; } });
      return { d: ar(l as unknown as [number, number][]) ?? '', name: l.key, color: colors[idx], lx: x(best), ly: (ys(l[best][0]) + ys(l[best][1])) / 2, th };
    });
  }

  // End labels (direct), spread apart, with a leader when moved.
  const ends = series.map((s, i) => {
    let k = s.values.length - 1;
    while (k > 0 && !Number.isFinite(s.values[k])) k--;
    return { i, k, v: s.values[k], y0: y(s.values[k]) };
  });
  const endYs = spread(ends.map((e) => e.y0), 15, top, top + plotH + 4);
  const starts = series.map((s) => y(s.values.find(Number.isFinite) ?? NaN));
  const startYs = bump ? spread(starts, 15, top, top + plotH + 4) : [];

  return (
    <Svg width={width} height={H} pal={pal} label={`${mode} chart of ${names.join(', ')}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      {!stream && !bump && <YGrid pal={pal} x0={left} x1={right} y={y} domain={domain} unit={data.unit} />}
      {bump && Array.from({ length: domain[1] }, (_, r) => (
        <line key={r} x1={left} x2={right} y1={y(r + 1)} y2={y(r + 1)} stroke={pal.grid} />
      ))}
      {xs.map((l, i) => {
        if (!((i % step === 0 && xs.length - 1 - i >= step) || i === xs.length - 1 || i === 0)) return null;
        const t = clip(l, 90, 11), w = textWidth(t, 11);
        const anchor = x(i) - w / 2 < 0 ? 'start' : x(i) + w / 2 > width ? 'end' : 'middle';
        return <T key={i} pal={pal} x={anchor === 'start' ? Math.max(0, x(i) - 6) : anchor === 'end' ? width : x(i)} y={top + plotH + 18} size={11} muted textAnchor={anchor}>{t}</T>;
      })}
      {stream && layers.map((l) => (
        <g key={l.name}>
          <path d={l.d} fill={l.color} stroke={pal.surface} strokeWidth={1.5}><title>{l.name}</title></path>
          {l.th > 18 && textWidth(l.name, 11) < 140 && <T pal={pal} x={Math.min(Math.max(l.lx, left + textWidth(l.name, 11) / 2 + 4), right - textWidth(l.name, 11) / 2 - 4)} y={l.ly + 4} size={11} textAnchor="middle" fill={onFill(l.color)}>{l.name}</T>}
        </g>
      ))}
      {!stream && series.map((s, si) => {
        const p = pts(s.values);
        const c = colors[si];
        const d = ln(p) ?? '';
        const focusOn = data.focus && c === pal.accent;
        return (
          <g key={s.name} opacity={1}>
            {mode === 'area' && (
              <path d={area<[number, number]>().curve(curveLinear).y0(y(Math.max(domain[0], 0))).y1((q) => q[1])(p) ?? ''} fill={c} opacity={0.1} />
            )}
            <path d={d} fill="none" stroke={c} strokeWidth={focusOn ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
            {(bump ? p : p.slice(-1)).map(([px, py], j) => (
              <circle key={j} cx={px} cy={py} r={4} fill={c} stroke={pal.ring} strokeWidth={2} />
            ))}
            {s.values.map((v, i) => Number.isFinite(v) && (
              <circle key={`h${i}`} cx={x(i)} cy={y(v)} r={9} fill="transparent"><title>{`${s.name} · ${xs[i]}: ${bump ? `#${v}` : fmt(v, data.unit)}`}</title></circle>
            ))}
          </g>
        );
      })}
      {direct && !stream && ends.map((e, j) => {
        const s = series[e.i];
        const ly = endYs[j];
        const ex = x(e.k);
        const moved = Math.abs(ly - e.y0) > 3;
        return (
          <g key={s.name}>
            {moved && <line x1={ex + 6} y1={e.y0} x2={ex + 14} y2={ly - 4} stroke={pal.axis} />}
            <T pal={pal} x={ex + (moved ? 16 : 10)} y={ly + 0} size={12} dominantBaseline="middle">
              {bump ? clip(s.name, endW - 12, 12) : (
                <>
                  <tspan fontWeight={600}>{fmt(e.v, data.unit)}</tspan>
                  {series.length > 1 && <tspan fill={pal.ink2}>{` ${clip(s.name, endW - valW - 22, 12)}`}</tspan>}
                </>
              )}
            </T>
          </g>
        );
      })}
      {bump && series.map((s, j) => (
        <T key={s.name} pal={pal} x={left - 10} y={startYs[j]} size={12} textAnchor="end" dominantBaseline="middle">{clip(s.name, left - 14, 12)}</T>
      ))}
    </Svg>
  );
}

/** One small panel per series on a shared y; the other series sit behind as faint context. */
function Multiples({ data, series, pal, width }: { data: SeriesData; series: { name: string; values: number[] }[]; pal: PrimProps['pal']; width: number }) {
  const cols = series.length <= 2 ? series.length : width >= 560 ? 3 : 2;
  const rows = Math.ceil(series.length / cols);
  const gap = 18;
  const pw = (width - gap * (cols - 1)) / cols;
  const ph = 104;
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  const domain = niceDomain(all, Math.min(...all) >= 0);
  const H = rows * (ph + 44) + 16;
  const ln = line<[number, number]>().curve(curveLinear);
  return (
    <Svg width={width} height={H} pal={pal} label={`Small multiples of ${series.map((s) => s.name).join(', ')}`}>
      {series.map((s, i) => {
        const cx = (i % cols) * (pw + gap), cy = Math.floor(i / cols) * (ph + 44);
        const x = lin([0, data.x.length - 1], [cx + 4, cx + pw - 4]);
        const y = lin(domain, [cy + 22 + ph, cy + 22]);
        const path = (vals: number[]) => ln(vals.map((v, k) => [x(k), y(v)] as [number, number]).filter((_, k) => Number.isFinite(vals[k]))) ?? '';
        let k = s.values.length - 1;
        while (k > 0 && !Number.isFinite(s.values[k])) k--;
        return (
          <g key={s.name}>
            <T pal={pal} x={cx} y={cy + 12} size={12} bold>{clip(s.name, pw - 60, 12)}</T>
            <T pal={pal} x={cx + pw} y={cy + 12} size={12} textAnchor="end">{fmt(s.values[k], data.unit)}</T>
            <line x1={cx} x2={cx + pw} y1={y(domain[0])} y2={y(domain[0])} stroke={pal.axis} />
            <line x1={cx} x2={cx + pw} y1={y(domain[1])} y2={y(domain[1])} stroke={pal.grid} />
            {series.map((o, j) => j !== i && <path key={o.name} d={path(o.values)} fill="none" stroke={mix(pal.surface, pal.muted, 0.55)} strokeWidth={1.25} />)}
            <path d={path(s.values)} fill="none" stroke={pal.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(k)} cy={y(s.values[k])} r={4} fill={pal.accent} stroke={pal.ring} strokeWidth={2} />
            {s.values.map((v, j) => Number.isFinite(v) && <circle key={j} cx={x(j)} cy={y(v)} r={7} fill="transparent"><title>{`${s.name} · ${data.x[j]}: ${fmt(v, data.unit)}`}</title></circle>)}
            <T pal={pal} x={cx} y={cy + 22 + ph + 15} size={10} muted>{clip(data.x[0], pw / 2 - 4, 10)}</T>
            <T pal={pal} x={cx + pw} y={cy + 22 + ph + 15} size={10} muted textAnchor="end">{clip(data.x[data.x.length - 1], pw / 2 - 4, 10)}</T>
          </g>
        );
      })}
      <T pal={pal} x={0} y={H - 4} size={10} muted>{`Same scale in every panel: ${fmt(domain[0], data.unit)} – ${fmt(domain[1], data.unit)}. Grey lines are the other series.`}</T>
    </Svg>
  );
}

/** Horizon chart: each series a thin band; values folded into 3 bands of increasing depth (negatives in the other arm). */
function Horizon({ data, series, pal, width }: { data: SeriesData; series: { name: string; values: number[] }[]; pal: PrimProps['pal']; width: number }) {
  const bands = 3;
  const bh = 34, gap = 8;
  const labelW = Math.min(150, Math.max(...series.map((s) => textWidth(s.name, 12))) + 14);
  const max = Math.max(1e-9, ...series.flatMap((s) => s.values.filter(Number.isFinite).map(Math.abs)));
  const stepV = max / bands;
  const x = lin([0, data.x.length - 1], [labelW, width]);
  const H = series.length * (bh + gap) + 34;
  const posC = [0.3, 0.6, 1].map((t) => mix(pal.surface, pal.pos, t));
  const negC = [0.3, 0.6, 1].map((t) => mix(pal.surface, pal.neg, t));
  const hasNeg = series.some((s) => s.values.some((v) => v < 0));
  return (
    <Svg width={width} height={H} pal={pal} label={`Horizon chart of ${series.map((s) => s.name).join(', ')}`}>
      {series.map((s, i) => {
        const y0 = i * (bh + gap);
        const paths: { d: string; c: string }[] = [];
        for (let b = 0; b < bands; b++) {
          for (const sign of [1, -1]) {
            const vals = s.values.map((v) => (Number.isFinite(v) ? Math.min(Math.max(sign * v - b * stepV, 0), stepV) / stepV : 0));
            if (!vals.some((v) => v > 0)) continue;
            const d = area<number>().x((_, k) => x(k)).y0(y0 + bh).y1((v) => y0 + bh - v * bh).curve(curveMonotoneX)(vals) ?? '';
            paths.push({ d, c: (sign > 0 ? posC : negC)[b] });
          }
        }
        return (
          <g key={s.name}>
            <rect x={labelW} y={y0} width={width - labelW} height={bh} fill={pal.mutedFill} />
            {paths.map((p, k) => <path key={k} d={p.d} fill={p.c} />)}
            <line x1={labelW} x2={width} y1={y0 + bh} y2={y0 + bh} stroke={pal.axis} />
            <T pal={pal} x={labelW - 10} y={y0 + bh / 2 + 4} size={12} textAnchor="end">{clip(s.name, labelW - 14, 12)}</T>
            {s.values.map((v, k) => Number.isFinite(v) && <rect key={k} x={x(k) - 4} y={y0} width={8} height={bh} fill="transparent"><title>{`${s.name} · ${data.x[k]}: ${fmt(v, data.unit)}`}</title></rect>)}
          </g>
        );
      })}
      <T pal={pal} x={labelW} y={H - 18} size={10} muted>{clip(data.x[0], 120, 10)}</T>
      <T pal={pal} x={width} y={H - 18} size={10} muted textAnchor="end">{clip(data.x[data.x.length - 1], 120, 10)}</T>
      <g transform={`translate(${labelW},${H - 8})`}>
        {posC.map((c, k) => <rect key={k} x={k * 18} y={-7} width={16} height={7} fill={c} />)}
        <T pal={pal} x={60} y={0} size={10} muted>{`each shade = ${fmt(stepV, data.unit)}${hasNeg ? ' · red = below zero' : ''}`}</T>
      </g>
    </Svg>
  );
}
