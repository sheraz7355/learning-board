// Two-point and banded forms: slopegraph & dumbbell (pairs), range plot (ranges), bullet (bullets), candlestick (ohlc).

import type { PrimProps } from '../types';
import type { BulletsData, OhlcData, PairsData, RangesData } from '../shapes';
import { clip, fmt, mix, niceDomain, textWidth } from '../theme';
import { Empty, Legend, legendLayout, Svg, T, XGrid, YGrid } from './svg';
import { labelStep, lin, spread, tickLabelWidth } from './xy-common';

// ── Pairs: slope | dumbbell ───────────────────────────────────────────────────
export function XyPair({ data, params, pal, width }: PrimProps<PairsData>) {
  const items = (data?.items ?? []).filter((d) => Number.isFinite(d.a) && Number.isFinite(d.b));
  if (!items.length) return <Empty pal={pal} width={width} msg="No pairs to draw" />;
  return params.mode === 'dumbbell' ? <Dumbbell data={{ ...data, items }} pal={pal} width={width} /> : <Slope data={{ ...data, items }} pal={pal} width={width} />;
}

function Slope({ data, pal, width }: { data: PairsData; pal: PrimProps['pal']; width: number }) {
  const { items } = data;
  const focus = data.focus?.toLowerCase();
  const ups = items.filter((d) => d.b >= d.a).length;
  const mixed = ups > 0 && ups < items.length;
  const colorOf = (d: PairsData['items'][number]) => (focus ? (d.label.toLowerCase() === focus ? pal.accent : pal.muted) : d.b >= d.a ? pal.accent : pal.cat[1]);
  const legendItems = !focus && mixed ? [{ label: 'Rose', color: pal.accent }, { label: 'Fell', color: pal.cat[1] }] : [];
  const legH = legendLayout(legendItems, width).height;
  const labW = Math.min(width * 0.3, Math.max(...items.map((d) => textWidth(`${d.label}  ${fmt(Math.max(d.a, d.b), data.unit)}`, 12))) + 8);
  const xa = labW + 8, xb = width - labW - 8;
  const top = legH + 30;
  const plotH = Math.max(180, Math.min(320, items.length * 30));
  const domain = niceDomain(items.flatMap((d) => [d.a, d.b]), false);
  const y = lin(domain, [top + plotH, top]);
  const la = spread(items.map((d) => y(d.a)), 15, top - 6, top + plotH + 6);
  const lb = spread(items.map((d) => y(d.b)), 15, top - 6, top + plotH + 6);
  const H = top + plotH + 14;
  return (
    <Svg width={width} height={H} pal={pal} label={`Slopegraph from ${data.a} to ${data.b}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <T pal={pal} x={xa} y={legH + 12} size={12} bold textAnchor="middle">{clip(data.a, labW * 1.6, 12)}</T>
      <T pal={pal} x={xb} y={legH + 12} size={12} bold textAnchor="middle">{clip(data.b, labW * 1.6, 12)}</T>
      <line x1={xa} x2={xa} y1={top - 6} y2={top + plotH + 6} stroke={pal.axis} />
      <line x1={xb} x2={xb} y1={top - 6} y2={top + plotH + 6} stroke={pal.axis} />
      {items.map((d, i) => {
        const c = colorOf(d);
        const strong = !focus || d.label.toLowerCase() === focus;
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label}: ${fmt(d.a, data.unit)} → ${fmt(d.b, data.unit)}`}</title>
            <line x1={xa} y1={y(d.a)} x2={xb} y2={y(d.b)} stroke={c} strokeWidth={strong ? 2 : 1.5} strokeLinecap="round" />
            <circle cx={xa} cy={y(d.a)} r={4} fill={c} stroke={pal.ring} strokeWidth={2} />
            <circle cx={xb} cy={y(d.b)} r={4} fill={c} stroke={pal.ring} strokeWidth={2} />
            {Math.abs(la[i] - y(d.a)) > 3 && <line x1={xa - 6} y1={y(d.a)} x2={xa - 9} y2={la[i]} stroke={pal.axis} />}
            {Math.abs(lb[i] - y(d.b)) > 3 && <line x1={xb + 6} y1={y(d.b)} x2={xb + 9} y2={lb[i]} stroke={pal.axis} />}
            <T pal={pal} x={xa - 12} y={la[i] + 4} size={12} textAnchor="end" muted={!strong}>
              <tspan>{clip(d.label, labW - textWidth(fmt(d.a, data.unit), 12) - 14, 12)}</tspan><tspan fontWeight={600}>{`  ${fmt(d.a, data.unit)}`}</tspan>
            </T>
            <T pal={pal} x={xb + 12} y={lb[i] + 4} size={12} muted={!strong}>
              <tspan fontWeight={600}>{fmt(d.b, data.unit)}</tspan><tspan>{`  ${clip(d.label, labW - textWidth(fmt(d.b, data.unit), 12) - 14, 12)}`}</tspan>
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

function Dumbbell({ data, pal, width }: { data: PairsData; pal: PrimProps['pal']; width: number }) {
  const { items } = data;
  const legendItems = [{ label: data.a, color: pal.muted }, { label: data.b, color: pal.accent }];
  const legH = legendLayout(legendItems, width).height;
  const labelW = Math.min(width * 0.32, Math.max(...items.map((d) => textWidth(d.label, 12))) + 12);
  const valW = Math.max(...items.map((d) => textWidth(fmt(d.b, data.unit), 12))) + 14;
  const domain = niceDomain(items.flatMap((d) => [d.a, d.b]), false);
  const row = 28;
  const top = legH + 6;
  const x = lin(domain, [labelW + 6, width - valW]);
  const H = top + items.length * row + 22;
  return (
    <Svg width={width} height={H} pal={pal} label={`Dumbbell: ${data.a} vs ${data.b}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <XGrid pal={pal} y0={top} y1={top + items.length * row} x={x} domain={domain} unit={data.unit} n={Math.max(2, Math.min(6, Math.floor((width - labelW) / 80)))} />
      {items.map((d, i) => {
        const cy = top + i * row + row / 2;
        const xa = x(d.a), xb = x(d.b);
        const right = xb >= xa;
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label}: ${data.a} ${fmt(d.a, data.unit)} → ${data.b} ${fmt(d.b, data.unit)}`}</title>
            <T pal={pal} x={labelW - 6} y={cy + 4} size={12} textAnchor="end">{clip(d.label, labelW - 10, 12)}</T>
            <line x1={xa} x2={xb} y1={cy} y2={cy} stroke={mix(pal.surface, pal.muted, 0.8)} strokeWidth={3} strokeLinecap="round" />
            <circle cx={xa} cy={cy} r={5.5} fill={pal.muted} stroke={pal.ring} strokeWidth={2} />
            <circle cx={xb} cy={cy} r={5.5} fill={pal.accent} stroke={pal.ring} strokeWidth={2} />
            <T pal={pal} x={right ? xb + 10 : xb - 10} y={cy + 4} size={12} bold textAnchor={right ? 'start' : 'end'}>{fmt(d.b, data.unit)}</T>
          </g>
        );
      })}
    </Svg>
  );
}

// ── Ranges ───────────────────────────────────────────────────────────────────
export function XyRange({ data, pal, width }: PrimProps<RangesData>) {
  const items = (data?.items ?? []).filter((d) => Number.isFinite(d.low) && Number.isFinite(d.high));
  if (!items.length) return <Empty pal={pal} width={width} msg="No ranges to draw" />;
  const labelW = Math.min(width * 0.32, Math.max(...items.map((d) => textWidth(d.label, 12))) + 12);
  const domain = niceDomain(items.flatMap((d) => [d.low, d.high, d.mid ?? d.low]), false);
  const row = 32;
  const valW = Math.max(...items.map((d) => textWidth(fmt(Math.max(d.low, d.high), data.unit), 11))) + 10;
  const x = lin(domain, [labelW + valW, width - valW]);
  const H = items.length * row + 26;
  const band = mix(pal.surface, pal.accent, 0.35);
  return (
    <Svg width={width} height={H} pal={pal} label={`Ranges: ${items.map((d) => `${d.label} ${fmt(d.low, data.unit)}–${fmt(d.high, data.unit)}`).join(', ')}`}>
      <XGrid pal={pal} y0={0} y1={items.length * row} x={x} domain={domain} unit={data.unit} n={Math.max(2, Math.min(6, Math.floor((width - labelW) / 80)))} />
      {items.map((d, i) => {
        const cy = i * row + row / 2;
        const lo = Math.min(d.low, d.high), hi = Math.max(d.low, d.high);
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label}: ${fmt(lo, data.unit)} – ${fmt(hi, data.unit)}${d.mid !== undefined ? ` (typical ${fmt(d.mid, data.unit)})` : ''}`}</title>
            <T pal={pal} x={labelW - 6} y={cy + 4} size={12} textAnchor="end">{clip(d.label, labelW - 10, 12)}</T>
            <rect x={x(lo)} y={cy - 4} width={Math.max(8, x(hi) - x(lo))} height={8} rx={4} fill={band} />
            {d.mid !== undefined && <circle cx={x(d.mid)} cy={cy} r={5.5} fill={pal.accent} stroke={pal.ring} strokeWidth={2} />}
            <T pal={pal} x={x(lo) - 6} y={cy + 4} size={11} muted textAnchor="end">{fmt(lo, data.unit)}</T>
            <T pal={pal} x={Math.max(x(hi), x(lo) + 8) + 6} y={cy + 4} size={11} muted>{fmt(hi, data.unit)}</T>
          </g>
        );
      })}
    </Svg>
  );
}

// ── Bullet ───────────────────────────────────────────────────────────────────
export function XyBullet({ data, pal, width }: PrimProps<BulletsData>) {
  const items = (data?.items ?? []).filter((d) => Number.isFinite(d.value));
  if (!items.length) return <Empty pal={pal} width={width} msg="No measures to draw" />;
  const labelW = Math.min(width * 0.34, Math.max(...items.map((d) => Math.max(textWidth(d.label, 12) * 1.1, textWidth(`${fmt(d.value, data.unit)} of ${fmt(d.target, data.unit)}`, 11)))) + 14);
  const row = 46;
  const H = items.length * row + 26;
  const shades = [0.07, 0.13, 0.2, 0.28].map((t) => mix(pal.surface, pal.ink, t));
  return (
    <Svg width={width} height={H} pal={pal} label={`Bullet chart: ${items.map((d) => `${d.label} ${fmt(d.value, data.unit)} vs target ${fmt(d.target, data.unit)}`).join(', ')}`}>
      {items.map((d, i) => {
        const bands = [...(d.bands ?? [])].filter(Number.isFinite).sort((a, b) => a - b);
        const max = Math.max(d.value, d.target, ...bands) * 1.05 || 1;
        const x = lin([0, max], [labelW, width - 4]);
        const cy = i * row + 18;
        const edges = [0, ...bands.filter((b) => b < max), max];
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label}: ${fmt(d.value, data.unit)} (target ${fmt(d.target, data.unit)}${bands.length ? `; bands ${bands.map((b) => fmt(b, data.unit)).join(' / ')}` : ''})`}</title>
            <T pal={pal} x={labelW - 10} y={cy + 1} size={12} textAnchor="end" bold>{clip(d.label, (labelW - 14) / 1.1, 12)}</T>
            <T pal={pal} x={labelW - 10} y={cy + 15} size={11} muted textAnchor="end">{`${fmt(d.value, data.unit)} of ${fmt(d.target, data.unit)}`}</T>
            {edges.slice(0, -1).map((e, k) => (
              <rect key={k} x={x(e)} y={cy - 10} width={Math.max(0, x(edges[k + 1]) - x(e))} height={22} fill={shades[Math.min(shades.length - 1, k)]} />
            ))}
            <rect x={x(0)} y={cy - 3} width={Math.max(1, x(d.value) - x(0))} height={8} rx={2} fill={pal.accent} />
            <line x1={x(d.target)} x2={x(d.target)} y1={cy - 13} y2={cy + 15} stroke={pal.ink} strokeWidth={2.5} />
          </g>
        );
      })}
      <g transform={`translate(${labelW},${H - 6})`}>
        <rect y={-8} width={14} height={6} rx={2} fill={pal.accent} /><T pal={pal} x={18} y={0} size={11} muted>Actual</T>
        <line x1={78} x2={78} y1={-12} y2={2} stroke={pal.ink} strokeWidth={2.5} /><T pal={pal} x={84} y={0} size={11} muted>Target</T>
        <rect x={140} y={-10} width={14} height={10} fill={shades[1]} /><T pal={pal} x={158} y={0} size={11} muted>Qualitative bands (poor → good)</T>
      </g>
    </Svg>
  );
}

// ── Candlestick ──────────────────────────────────────────────────────────────
export function XyCandle({ data, pal, width }: PrimProps<OhlcData>) {
  const items = (data?.items ?? []).filter((d) => [d.open, d.high, d.low, d.close].every(Number.isFinite));
  if (!items.length) return <Empty pal={pal} width={width} msg="No candles to draw" />;
  const domain = niceDomain(items.flatMap((d) => [d.high, d.low]), false);
  const left = tickLabelWidth(domain, data.unit) + 10;
  const legendItems = [{ label: 'Closed higher', color: pal.pos }, { label: 'Closed lower', color: pal.neg }];
  const legH = legendLayout(legendItems, width).height;
  const top = legH + 10;
  const plotH = Math.min(240, Math.max(160, width * 0.34));
  const y = lin(domain, [top + plotH, top]);
  const band = (width - left) / items.length;
  const body = Math.max(3, Math.min(14, band * 0.6));
  const step = labelStep(items.map((d) => d.label), band);
  const H = top + plotH + 24;
  return (
    <Svg width={width} height={H} pal={pal} label={`Candlestick chart over ${items.length} periods`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <YGrid pal={pal} x0={left} x1={width} y={y} domain={domain} unit={data.unit} />
      {items.map((d, i) => {
        const cx = left + band * i + band / 2;
        const up = d.close >= d.open;
        const c = up ? pal.pos : pal.neg;
        const y0 = y(Math.max(d.open, d.close)), h = Math.max(1.5, Math.abs(y(d.open) - y(d.close)));
        return (
          <g key={`${d.label}${i}`}>
            <title>{`${d.label} · open ${fmt(d.open, data.unit)}, high ${fmt(d.high, data.unit)}, low ${fmt(d.low, data.unit)}, close ${fmt(d.close, data.unit)}`}</title>
            <line x1={cx} x2={cx} y1={y(d.high)} y2={y(d.low)} stroke={c} strokeWidth={1.25} />
            <rect x={cx - body / 2} y={y0} width={body} height={h} rx={1.5} fill={c} />
            <rect x={cx - band / 2} y={top} width={band} height={plotH} fill="transparent" />
            {(i % step === 0) && <T pal={pal} x={cx} y={top + plotH + 16} size={11} muted textAnchor="middle">{clip(d.label, band * step - 4, 11)}</T>}
          </g>
        );
      })}
    </Svg>
  );
}

