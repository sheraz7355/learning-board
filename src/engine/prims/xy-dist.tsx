// Distributions: one row per group on a shared value axis — beeswarm, strip, ridgeline (KDE), box plot, histogram.

import type { ReactElement } from 'react';
import { bin } from 'd3-array';
import { area, curveBasis, line } from 'd3-shape';
import type { PrimProps } from '../types';
import type { DistData } from '../shapes';
import { clip, fmt, mix, niceDomain, textWidth, ticks } from '../theme';
import { Empty, Svg, T, XGrid } from './svg';
import { barPath, finite, hash01, lin, quantile } from './xy-common';

type Mode = 'beeswarm' | 'strip' | 'ridgeline' | 'box' | 'histogram';

export function XyDist({ data, params, pal, width }: PrimProps<DistData>) {
  const mode = (params.mode ?? 'beeswarm') as Mode;
  const groups = (data?.groups ?? []).map((g) => ({ name: g.name, values: finite(g.values) })).filter((g) => g.values.length);
  if (!groups.length) return <Empty pal={pal} width={width} msg="No values to draw" />;
  const all = groups.flatMap((g) => g.values);
  const domain = niceDomain(all, false);
  const single = groups.length === 1;
  const labelW = single && mode !== 'ridgeline' ? 0 : Math.min(width * 0.26, Math.max(...groups.map((g) => textWidth(g.name, 12))) + 14);
  const left = Math.max(labelW + 8, 22), right = width - 24;
  const x = lin(domain, [left, right]);
  const n = Math.max(2, Math.min(7, Math.floor((right - left) / 70)));
  if (mode === 'histogram') return <Histogram groups={groups} domain={domain} x={x} left={left} right={right} labelW={labelW} pal={pal} width={width} unit={data.unit} />;

  // Row heights per mode
  const rows: { name: string; values: number[]; h: number; render: (y0: number) => ReactElement }[] = groups.map((g, gi) => {
    const sorted = [...g.values].sort((a, b) => a - b);
    const med = quantile(sorted, 0.5);
    const medTip = `${g.name} median ${fmt(med, data.unit)} (n=${g.values.length})`;
    if (mode === 'beeswarm') {
      let r = 4, placed: number[] = [];
      for (; r >= 2; r -= 0.5) { placed = dodge(sorted.map((v) => x(v)), r * 2 + 1); if (Math.max(0, ...placed.map(Math.abs)) * 2 + r * 2 + 8 <= 120) break; }
      r = Math.max(2, r);
      const ext = Math.max(r * 2, ...placed.map((p) => Math.abs(p))) + r + 4;
      const h = Math.min(140, Math.max(36, ext * 2));
      const scale = ext * 2 > 140 ? 140 / (ext * 2) : 1;
      return {
        name: g.name, values: g.values, h,
        render: (y0) => (
          <g>
            {sorted.map((v, k) => (
              <circle key={k} cx={x(v)} cy={y0 + h / 2 + placed[k] * scale} r={r} fill={pal.accent} stroke={pal.ring} strokeWidth={1}>
                <title>{`${g.name}: ${fmt(v, data.unit)}`}</title>
              </circle>
            ))}
            <line x1={x(med)} x2={x(med)} y1={y0 + 4} y2={y0 + h - 4} stroke={pal.ink} strokeWidth={2}><title>{medTip}</title></line>
          </g>
        ),
      };
    }
    if (mode === 'strip') {
      const h = 40;
      return {
        name: g.name, values: g.values, h,
        render: (y0) => (
          <g>
            <line x1={left} x2={right} y1={y0 + h / 2} y2={y0 + h / 2} stroke={pal.grid} />
            {sorted.map((v, k) => (
              <circle key={k} cx={x(v)} cy={y0 + h / 2 + (hash01(k + gi * 977) - 0.5) * 18} r={3.5} fill={pal.accent} fillOpacity={0.55}>
                <title>{`${g.name}: ${fmt(v, data.unit)}`}</title>
              </circle>
            ))}
            <line x1={x(med)} x2={x(med)} y1={y0 + 6} y2={y0 + h - 6} stroke={pal.ink} strokeWidth={2}><title>{medTip}</title></line>
          </g>
        ),
      };
    }
    if (mode === 'box') {
      const h = 40;
      const q1 = quantile(sorted, 0.25), q3 = quantile(sorted, 0.75), iqr = q3 - q1;
      const lo = sorted.find((v) => v >= q1 - 1.5 * iqr) ?? sorted[0];
      const hi = [...sorted].reverse().find((v) => v <= q3 + 1.5 * iqr) ?? sorted[sorted.length - 1];
      const outliers = sorted.filter((v) => v < lo || v > hi);
      return {
        name: g.name, values: g.values, h,
        render: (y0) => {
          const cy = y0 + h / 2;
          return (
            <g>
              <title>{`${g.name}: min ${fmt(sorted[0], data.unit)}, Q1 ${fmt(q1, data.unit)}, median ${fmt(med, data.unit)}, Q3 ${fmt(q3, data.unit)}, max ${fmt(sorted[sorted.length - 1], data.unit)}`}</title>
              <line x1={x(lo)} x2={x(q1)} y1={cy} y2={cy} stroke={pal.ink2} strokeWidth={1.25} />
              <line x1={x(q3)} x2={x(hi)} y1={cy} y2={cy} stroke={pal.ink2} strokeWidth={1.25} />
              <line x1={x(lo)} x2={x(lo)} y1={cy - 6} y2={cy + 6} stroke={pal.ink2} strokeWidth={1.25} />
              <line x1={x(hi)} x2={x(hi)} y1={cy - 6} y2={cy + 6} stroke={pal.ink2} strokeWidth={1.25} />
              <rect x={x(q1)} y={cy - 10} width={Math.max(2, x(q3) - x(q1))} height={20} rx={3} fill={mix(pal.surface, pal.accent, 0.22)} stroke={pal.accent} strokeWidth={1.25} />
              <line x1={x(med)} x2={x(med)} y1={cy - 10} y2={cy + 10} stroke={pal.ink} strokeWidth={2.5} />
              {outliers.map((v, k) => <circle key={k} cx={x(v)} cy={cy} r={3} fill="none" stroke={pal.ink2} strokeWidth={1.25}><title>{`outlier ${fmt(v, data.unit)}`}</title></circle>)}
            </g>
          );
        },
      };
    }
    // ridgeline
    const h = 34;
    const kde = density(sorted, domain, 80);
    return {
      name: g.name, values: g.values, h,
      render: (y0) => {
        const maxD = Math.max(...kde.map((p) => p[1])) || 1;
        const peak = h * 1.7;
        const yv = (d: number) => y0 + h - (d / maxD) * peak;
        const a = area<[number, number]>().x((p) => x(p[0])).y0(y0 + h).y1((p) => yv(p[1])).curve(curveBasis)(kde) ?? '';
        const l = line<[number, number]>().x((p) => x(p[0])).y((p) => yv(p[1])).curve(curveBasis)(kde) ?? '';
        return (
          <g>
            <title>{medTip}</title>
            <path d={a} fill={pal.surface} />
            <path d={a} fill={pal.accent} fillOpacity={0.14} />
            <path d={l} fill="none" stroke={pal.accent} strokeWidth={2} />
            <line x1={left} x2={right} y1={y0 + h} y2={y0 + h} stroke={pal.axis} />
            <line x1={x(med)} x2={x(med)} y1={yv(kde.reduce((b, p) => (Math.abs(p[0] - med) < Math.abs(b[0] - med) ? p : b))[1])} y2={y0 + h} stroke={pal.ink2} strokeWidth={1.25} />
          </g>
        );
      },
    };
  });

  const top = mode === 'ridgeline' ? 40 : 4;
  let acc = top;
  const ys = rows.map((r) => { const y0 = acc; acc += r.h + (mode === 'ridgeline' ? 0 : 6); return y0; });
  const plotBottom = acc;
  const H = plotBottom + 24;
  return (
    <Svg width={width} height={H} pal={pal} label={`${mode} of ${groups.map((g) => g.name).join(', ')}`}>
      <XGrid pal={pal} y0={mode === 'ridgeline' ? top - 30 : 0} y1={plotBottom} x={x} domain={domain} unit={data.unit} n={n} />
      {rows.map((r, i) => (
        <g key={r.name}>
          {r.render(ys[i])}
          {labelW > 0 && <T pal={pal} x={labelW} y={ys[i] + (mode === 'ridgeline' ? r.h - 4 : r.h / 2 + 4)} size={12} textAnchor="end">{clip(r.name, labelW - 6, 12)}</T>}
        </g>
      ))}
      {single && labelW === 0 && <T pal={pal} x={right} y={10} size={11} muted textAnchor="end">{`n = ${groups[0].values.length} · median line in black`}</T>}
    </Svg>
  );
}

function Histogram({ groups, domain, x, left, right, labelW, pal, width, unit }: {
  groups: { name: string; values: number[] }[]; domain: [number, number]; x: (v: number) => number; left: number; right: number; labelW: number; pal: PrimProps['pal']; width: number; unit?: string;
}) {
  const nb = Math.max(6, Math.min(20, Math.round(Math.sqrt(Math.max(...groups.map((g) => g.values.length))) * 1.6)));
  const th = ticks(domain[0], domain[1], nb);
  const b = bin().domain(domain).thresholds(th);
  const binned = groups.map((g) => b(g.values));
  const maxC = Math.max(1, ...binned.flatMap((bs) => bs.map((x0) => x0.length)));
  const ph = groups.length === 1 ? 170 : 84;
  const gap = 16;
  const H = groups.length * (ph + gap) + 20;
  return (
    <Svg width={width} height={H} pal={pal} label={`Histogram of ${groups.map((g) => g.name).join(', ')}`}>
      <XGrid pal={pal} y0={0} y1={groups.length * (ph + gap) - gap} x={x} domain={domain} unit={unit} n={Math.max(2, Math.min(7, Math.floor((right - left) / 70)))} />
      {binned.map((bs, gi) => {
        const y0 = gi * (ph + gap);
        const y = lin([0, maxC], [y0 + ph, y0 + 14]);
        return (
          <g key={groups[gi].name}>
            {labelW > 0 && <T pal={pal} x={labelW} y={y0 + ph - 4} size={12} textAnchor="end">{clip(groups[gi].name, labelW - 6, 12)}</T>}
            <T pal={pal} x={left} y={y0 + 10} size={10} muted>{`count (max ${maxC})`}</T>
            {bs.map((bk, k) => {
              const x0 = x(bk.x0 ?? 0) + 1, x1 = x(bk.x1 ?? 0) - 1;
              const h = y0 + ph - y(bk.length);
              return bk.length > 0 && (
                <path key={k} d={barPath(x0, y(bk.length), Math.max(1, x1 - x0), h, 'up', 3)} fill={pal.accent}>
                  <title>{`${groups[gi].name}: ${fmt(bk.x0 ?? 0, unit)}–${fmt(bk.x1 ?? 0, unit)}: ${bk.length}`}</title>
                </path>
              );
            })}
            <line x1={left} x2={right} y1={y0 + ph} y2={y0 + ph} stroke={pal.axis} />
          </g>
        );
      })}
    </Svg>
  );
}

/** Beeswarm "dodge": place sorted x positions at the smallest vertical offset that doesn't overlap (deterministic). */
function dodge(xs: number[], d: number): number[] {
  const out: number[] = [];
  const placed: { x: number; y: number }[] = [];
  for (const x of xs) {
    const near = placed.filter((p) => Math.abs(p.x - x) < d);
    let y = 0;
    if (near.length) {
      const cands = [0];
      for (const p of near) {
        const dy = Math.sqrt(Math.max(0, d * d - (p.x - x) ** 2));
        cands.push(p.y + dy + 0.01, p.y - dy - 0.01);
      }
      cands.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
      y = cands.find((c) => near.every((p) => (p.x - x) ** 2 + (p.y - c) ** 2 >= d * d - 0.01)) ?? 0;
    }
    placed.push({ x, y });
    out.push(y);
  }
  return out;
}

/** Gaussian KDE with Silverman's bandwidth, sampled at m points across the domain. */
function density(sorted: number[], domain: [number, number], m: number): [number, number][] {
  const n = sorted.length;
  const mean = sorted.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1)) || (domain[1] - domain[0]) / 10 || 1;
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  const bw = 0.9 * Math.min(sd, iqr > 0 ? iqr / 1.34 : sd) * n ** -0.2 || 1;
  const out: [number, number][] = [];
  for (let i = 0; i <= m; i++) {
    const t = domain[0] + ((domain[1] - domain[0]) * i) / m;
    let s = 0;
    for (const v of sorted) { const z = (t - v) / bw; s += Math.exp(-0.5 * z * z); }
    out.push([t, s / (n * bw * Math.sqrt(2 * Math.PI))]);
  }
  return out;
}
