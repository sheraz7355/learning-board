// Two measures against each other: scatter, bubble, connected scatter (points in order, e.g. over time).

import { curveCatmullRom, line } from 'd3-shape';
import type { PrimProps } from '../types';
import type { PointsData } from '../shapes';
import { catColor, clip, fmt, niceDomain, textWidth } from '../theme';
import { Empty, Legend, legendLayout, MarkerDefs, Svg, T, useMarkers, XGrid, YGrid } from './svg';
import { lin, tickLabelWidth } from './xy-common';

export function XyScatter({ data, params, pal, width }: PrimProps<PointsData>) {
  const mode = (params.mode ?? 'scatter') as 'scatter' | 'bubble' | 'connected';
  const ids = useMarkers();
  const pts = (data?.points ?? []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2) return <Empty pal={pal} width={width} msg="Needs at least two points" />;
  // Groups: at most 3 coloured (all-pairs safe), the rest fold into "Other".
  const groups = [...new Set(pts.map((p) => p.group).filter(Boolean))] as string[];
  const shown = groups.slice(0, 3);
  const colorOf = (g?: string) => (!groups.length || mode === 'connected' ? pal.accent : g && shown.includes(g) ? catColor(pal, shown.indexOf(g)) : pal.muted);
  const legendItems = groups.length > 1 && mode !== 'connected' ? [...shown.map((g, i) => ({ label: g, color: catColor(pal, i) })), ...(groups.length > 3 ? [{ label: 'Other', color: pal.muted }] : [])] : [];
  const legH = legendLayout(legendItems, width).height;
  const padded = (vs: number[], f: number) => { const lo = Math.min(...vs), hi = Math.max(...vs), p = (hi - lo || Math.abs(hi) || 1) * f; return [lo - p, hi + p]; };
  const pf = mode === 'bubble' ? 0.12 : 0.03;
  const xd = niceDomain(padded(pts.map((p) => p.x), pf), false), yd = niceDomain(padded(pts.map((p) => p.y), pf), false);
  const left = tickLabelWidth(yd, data.unit) + 10;
  const top = legH + 22;
  const plotH = Math.min(300, Math.max(200, width * 0.45));
  const right = width - 12;
  const x = lin(xd, [left + 4, right]);
  const y = lin(yd, [top + plotH, top]);
  const H = top + plotH + 40;
  const maxSize = Math.max(...pts.map((p) => p.size ?? 0));
  const r = (p: PointsData['points'][number]) => (mode === 'bubble' && maxSize > 0 ? Math.max(4, Math.sqrt(Math.max(0, p.size ?? 0) / maxSize) * Math.min(30, width / 22)) : mode === 'connected' ? 4.5 : 5);

  // Selective labels: all when few; else extremes.
  const labelled = pts.filter((p) => p.label);
  let toLabel = new Set(labelled);
  if (labelled.length > 10) {
    const byY = [...labelled].sort((a, b) => b.y - a.y), byX = [...labelled].sort((a, b) => b.x - a.x);
    toLabel = new Set([byY[0], byY[byY.length - 1], byX[0], byX[byX.length - 1]]);
  }
  if (mode === 'connected') {
    const step = Math.max(1, Math.ceil(labelled.length / 8));
    toLabel = new Set(pts.filter((p, i) => p.label && (i === 0 || i === pts.length - 1 || i % step === 0)));
  }
  const order = mode === 'bubble' ? [...pts].sort((a, b) => (b.size ?? 0) - (a.size ?? 0)) : pts;
  const path = mode === 'connected' ? line<PointsData['points'][number]>().x((p) => x(p.x)).y((p) => y(p.y)).curve(curveCatmullRom.alpha(0.5))(pts) ?? '' : '';
  return (
    <Svg width={width} height={H} pal={pal} label={`${mode === 'connected' ? 'Connected scatter' : mode === 'bubble' ? 'Bubble chart' : 'Scatter plot'} of ${data.y} against ${data.x}`}>
      <MarkerDefs pal={pal} ids={ids} />
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <YGrid pal={pal} x0={left} x1={right} y={y} domain={yd} unit={data.unit} />
      <XGrid pal={pal} y0={top} y1={top + plotH} x={x} domain={xd} n={Math.max(2, Math.min(7, Math.floor((right - left) / 70)))} />
      <T pal={pal} x={left - 6} y={top - 10} size={11} muted bold>{clip(`↑ ${data.y}`, width * 0.6, 11)}</T>
      <T pal={pal} x={right} y={top + plotH + 32} size={11} muted bold textAnchor="end">{clip(`${data.x} →`, width * 0.6, 11)}</T>
      {mode === 'connected' && <path d={path} fill="none" stroke={pal.accent} strokeWidth={2} strokeLinejoin="round" markerEnd={`url(#${ids.arrowAccent})`} />}
      {order.map((p, i) => (
        <circle key={i} cx={x(p.x)} cy={y(p.y)} r={r(p)} fill={colorOf(p.group)} fillOpacity={mode === 'bubble' ? 0.7 : 1} stroke={pal.ring} strokeWidth={2}>
          <title>{`${p.label ? `${p.label}: ` : ''}${data.x} ${fmt(p.x)}, ${data.y} ${fmt(p.y, data.unit)}${p.size !== undefined ? `, size ${fmt(p.size)}` : ''}${p.group ? ` (${p.group})` : ''}`}</title>
        </circle>
      ))}
      {pts.filter((p) => toLabel.has(p)).map((p, i) => {
        const px = x(p.x), py = y(p.y), rr = r(p);
        const w = textWidth(p.label ?? '', 11);
        const onLeft = px + rr + 6 + w > right;
        return <T key={`l${i}`} pal={pal} x={onLeft ? px - rr - 5 : px + rr + 5} y={py + 4} size={11} textAnchor={onLeft ? 'end' : 'start'} stroke={pal.surface} strokeWidth={3} paintOrder="stroke" strokeLinejoin="round">{p.label}</T>;
      })}
    </Svg>
  );
}
