// Ordered interactions: sequence diagrams (lifelines + numbered messages), swimlanes (who does what, in order),
// black box (inputs → process → outputs) and chains (process chevrons, cause→effect dominoes).

import type { IoData, LanesData, SequenceData, StepsData } from '../shapes';
import type { PrimProps } from '../types';
import { textWidth, wrap } from '../theme';
import { Empty, MarkerDefs, NodeBox, PAD, Svg, T, Wrapped, useMarkers, wrappedHeight } from './svg';
import { Halo, haloSize, uniq } from './graph-common';

// ── Sequence diagram ─────────────────────────────────────────────────────────
export function Seq({ data, pal, width }: PrimProps<SequenceData>) {
  const ids = useMarkers();
  const msgs = data?.messages ?? [];
  const actors = uniq([...(data?.actors ?? []), ...msgs.flatMap((m) => [m.from, m.to])]).slice(0, 8);
  if (actors.length < 1 || !msgs.length) return <Empty pal={pal} width={width} msg="No messages to draw" />;
  const n = actors.length;
  const colW = (width - 2 * PAD) / n;
  const boxW = Math.min(150, colW - 14);
  const x = (a: string) => PAD + colW * (actors.indexOf(a) + 0.5);
  const headH = Math.max(...actors.map((a) => (wrap(a, boxW - 16, 13, 2).length > 1 ? 48 : 36)));
  let y = PAD + headH + 18;
  const rows = msgs.map((m, i) => {
    const self = m.from === m.to;
    const span = self ? colW * 0.9 : Math.abs(x(m.to) - x(m.from)) - 16;
    const label = `${i + 1}. ${m.label}`;
    const lh = haloSize(label, Math.max(70, span), 12, 2).h;
    const noteH = m.note ? wrappedHeight(m.note, Math.max(80, span), 11, 2) + 2 : 0;
    const top = y + lh;
    const h = lh + (self ? 26 : 8) + noteH + 14;
    y += h;
    return { m, i, self, span, label, top, noteH };
  });
  const H = y + PAD + 4;
  return (
    <Svg width={width} height={H} pal={pal} label={`Sequence of ${msgs.length} messages between ${n} participants`}>
      <MarkerDefs pal={pal} ids={ids} />
      {actors.map((a) => (
        <g key={a}>
          <line x1={x(a)} x2={x(a)} y1={PAD + headH} y2={H - PAD} stroke={pal.axis} strokeWidth={1} strokeDasharray="3 4" />
          <NodeBox pal={pal} x={x(a) - boxW / 2} y={PAD} w={boxW} h={headH} label={a} strong title={a} />
        </g>
      ))}
      {rows.map(({ m, i, self, span, label, top }) => {
        const x0 = x(m.from), x1 = x(m.to);
        const dir = Math.sign(x1 - x0) || 1;
        const lineY = top + 4;
        return (
          <g key={i}>
            <title>{`${m.from} → ${m.to}: ${m.label}${m.note ? ` — ${m.note}` : ''}`}</title>
            {self
              ? <path d={`M${x0},${lineY} h34 v18 h-30`} fill="none" stroke={pal.ink2} strokeWidth={1.25} strokeDasharray={m.reply ? '4 3' : undefined} markerEnd={`url(#${ids.arrow})`} />
              : <line x1={x0 + dir * 2} x2={x1 - dir * 4} y1={lineY} y2={lineY} stroke={m.reply ? pal.ink2 : pal.ink} strokeWidth={1.25} strokeDasharray={m.reply ? '4 3' : undefined} markerEnd={`url(#${ids.arrow})`} />}
            <Halo pal={pal} x={self ? x0 + 6 : (x0 + x1) / 2} y={lineY - 6 - (haloSize(label, Math.max(70, span), 12, 2).h - 14) / 2 - 4} text={label} size={12} maxW={Math.max(70, span)} anchor={self ? 'start' : 'middle'} muted={!!m.reply} />
            {m.note && <Wrapped pal={pal} x={self ? x0 + 42 : (x0 + x1) / 2} y={lineY + (self ? 34 : 17)} text={m.note} width={Math.max(80, span)} size={11} lines={2} anchor={self ? 'start' : 'middle'} muted />}
          </g>
        );
      })}
    </Svg>
  );
}

// ── Swimlane ─────────────────────────────────────────────────────────────────
export function Lanes({ data, pal, width }: PrimProps<LanesData>) {
  const ids = useMarkers();
  const steps = data?.steps ?? [];
  const lanes = uniq([...(data?.lanes ?? []), ...steps.map((s) => s.lane)]).slice(0, 8);
  if (!steps.length) return <Empty pal={pal} width={width} msg="No steps to draw" />;
  const labelW = Math.min(110, Math.max(...lanes.map((l) => textWidth(l, 12))) + 22);
  const avail = width - 2 * PAD - labelW;
  // Columns: one per step; compact mode shares a column across a hand-off when steps would be too narrow.
  const minCol = 96;
  const compact = steps.length * minCol > avail;
  const col: number[] = [];
  steps.forEach((s, i) => {
    if (!i) { col.push(0); return; }
    const prev = steps[i - 1];
    col.push(compact && prev.lane !== s.lane && !steps.slice(0, i).some((o, j) => col[j] === col[i - 1] && o.lane === s.lane) ? col[i - 1] : col[i - 1] + 1);
  });
  const nCols = Math.max(...col) + 1;
  // Never narrower than a readable box: a very long process widens the drawing (the SVG scales down).
  const colW = Math.max(92, avail / nCols);
  const W = Math.max(width, 2 * PAD + labelW + nCols * colW);
  const boxW = Math.min(150, colW - 20);
  const boxH = (s: { label: string }) => Math.max(36, wrap(s.label, boxW - 14, 12, 3).length * 15 + 14);
  const laneH = lanes.map((l) => Math.max(64, ...steps.filter((s) => s.lane === l).map((s) => boxH(s) + 28)));
  const laneY: number[] = [];
  let acc = PAD;
  laneH.forEach((h) => { laneY.push(acc); acc += h; });
  const H = acc + PAD;
  const pos = steps.map((s, i) => {
    const li = lanes.indexOf(s.lane);
    const h = boxH(s);
    return { x: PAD + labelW + col[i] * colW + (colW - boxW) / 2, y: laneY[li] + (laneH[li] - h) / 2, w: boxW, h };
  });
  return (
    <Svg width={W} height={H} pal={pal} label={`Swimlane: ${steps.length} steps across ${lanes.length} roles`}>
      <MarkerDefs pal={pal} ids={ids} />
      {lanes.map((l, i) => (
        <g key={l}>
          {i % 2 === 0 && <rect x={PAD} y={laneY[i]} width={W - 2 * PAD} height={laneH[i]} fill={pal.mutedFill} opacity={0.55} />}
          <line x1={PAD} x2={W - PAD} y1={laneY[i]} y2={laneY[i]} stroke={pal.grid} />
          <Wrapped pal={pal} x={PAD + 10} y={laneY[i] + laneH[i] / 2 + 4 - (wrap(l, labelW - 18, 12, 2).length - 1) * 8} text={l} width={labelW - 18} size={12} lines={2} bold />
        </g>
      ))}
      <line x1={PAD} x2={W - PAD} y1={acc} y2={acc} stroke={pal.grid} />
      <line x1={PAD + labelW} x2={PAD + labelW} y1={PAD} y2={acc} stroke={pal.grid} />
      {pos.slice(1).map((b, k) => {
        const a = pos[k];
        const sameRow = Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) < 1;
        let d: string;
        if (sameRow) d = `M${a.x + a.w},${a.y + a.h / 2} L${b.x - 4},${b.y + b.h / 2}`;
        else if (Math.abs(a.x - b.x) < 1) d = b.y > a.y ? `M${a.x + a.w / 2},${a.y + a.h} L${b.x + b.w / 2},${b.y - 4}` : `M${a.x + a.w / 2},${a.y} L${b.x + b.w / 2},${b.y + b.h + 4}`;
        else {
          const mx = (a.x + a.w + b.x) / 2;
          d = `M${a.x + a.w},${a.y + a.h / 2} L${mx},${a.y + a.h / 2} L${mx},${b.y + b.h / 2} L${b.x - 4},${b.y + b.h / 2}`;
        }
        return <path key={k} d={d} fill="none" stroke={pal.ink2} strokeWidth={1.25} strokeLinejoin="round" markerEnd={`url(#${ids.arrow})`} />;
      })}
      {steps.map((s, i) => {
        const b = pos[i];
        const ls = wrap(s.label, b.w - 14, 12, 3);
        return (
          <g key={i}>
            <title>{`${i + 1}. ${s.lane}: ${s.label}`}</title>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} fill={pal.surface} stroke={pal.axis} strokeWidth={1.25} />
            <circle cx={b.x} cy={b.y} r={9} fill={pal.ink} />
            <text x={b.x} y={b.y + 4} fontSize={10} fontWeight={700} textAnchor="middle" fill={pal.surface}>{i + 1}</text>
            <T pal={pal} x={b.x + b.w / 2} y={b.y + b.h / 2 - ((ls.length - 1) * 15) / 2 + 4} size={12} textAnchor="middle">
              {ls.map((l, j) => <tspan key={j} x={b.x + b.w / 2} dy={j ? 15 : 0}>{l}</tspan>)}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

// ── Black box: inputs → process → outputs ────────────────────────────────────
export function Io({ data, pal, width }: PrimProps<IoData>) {
  const ids = useMarkers();
  const ins = data?.inputs ?? [], outs = data?.outputs ?? [];
  if (!data?.process) return <Empty pal={pal} width={width} msg="No process to draw" />;
  const sideW = Math.min(170, (width - 2 * PAD) * 0.28);
  const boxW = Math.min(220, width - 2 * PAD - 2 * sideW - 80);
  const rowH = 34;
  const n = Math.max(ins.length, outs.length, 2);
  const detailH = data.detail ? wrappedHeight(data.detail, boxW - 24, 11, 3) + 6 : 0;
  const boxH = Math.max(70 + detailH, n * rowH - 6);
  const H = PAD * 2 + Math.max(boxH, n * rowH) + 8;
  const bx = (width - boxW) / 2, by = (H - boxH) / 2;
  const cy = H / 2;
  const portY = (i: number, k: number) => cy + (i - (k - 1) / 2) * Math.min(14, (boxH - 20) / Math.max(1, k - 1));
  const rowY = (i: number, k: number) => cy + (i - (k - 1) / 2) * rowH;
  const lab = wrap(data.process, boxW - 24, 15, 2);
  return (
    <Svg width={width} height={H} pal={pal} label={`${data.process}: ${ins.length} inputs, ${outs.length} outputs`}>
      <MarkerDefs pal={pal} ids={ids} />
      {ins.map((t, i) => {
        const y = rowY(i, ins.length), py = portY(i, ins.length);
        const x0 = PAD + sideW;
        return (
          <g key={`i${i}`}>
            <title>{`Input: ${t}`}</title>
            <path d={`M${x0 + 6},${y} C${(x0 + bx) / 2},${y} ${(x0 + bx) / 2},${py} ${bx - 4},${py}`} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
            <Wrapped pal={pal} x={x0} y={y + 4 - (wrap(t, sideW - 4, 12, 2).length - 1) * 7.5} text={t} width={sideW - 4} size={12} lines={2} anchor="end" />
          </g>
        );
      })}
      {outs.map((t, i) => {
        const y = rowY(i, outs.length), py = portY(i, outs.length);
        const x1 = width - PAD - sideW;
        return (
          <g key={`o${i}`}>
            <title>{`Output: ${t}`}</title>
            <path d={`M${bx + boxW + 2},${py} C${(bx + boxW + x1) / 2},${py} ${(bx + boxW + x1) / 2},${y} ${x1 - 8},${y}`} fill="none" stroke={pal.ink2} strokeWidth={1.25} markerEnd={`url(#${ids.arrow})`} />
            <Wrapped pal={pal} x={x1} y={y + 4 - (wrap(t, sideW - 4, 12, 2).length - 1) * 7.5} text={t} width={sideW - 4} size={12} lines={2} bold />
          </g>
        );
      })}
      <g>
        <title>{`${data.process}${data.detail ? ` — ${data.detail}` : ''}`}</title>
        <rect x={bx} y={by} width={boxW} height={boxH} rx={10} fill={pal.mutedFill} stroke={pal.ink} strokeWidth={1.75} />
        <T pal={pal} x={width / 2} y={by + boxH / 2 - ((lab.length - 1) * 19 + detailH) / 2 + 5} size={15} bold textAnchor="middle">
          {lab.map((l, j) => <tspan key={j} x={width / 2} dy={j ? 19 : 0}>{l}</tspan>)}
        </T>
        {data.detail && <Wrapped pal={pal} x={width / 2} y={by + boxH / 2 + ((lab.length - 1) * 19) / 2 + 14 - detailH / 2 + 6} text={data.detail} width={boxW - 24} size={11} lines={3} anchor="middle" muted />}
      </g>
      <T pal={pal} x={PAD} y={PAD + 2} size={10} muted letterSpacing={1}>IN</T>
      <T pal={pal} x={width - PAD} y={PAD + 2} size={10} muted textAnchor="end" letterSpacing={1}>OUT</T>
    </Svg>
  );
}

// ── Chains: chevrons (process) and dominoes (cause → effect) ─────────────────
export function Chain({ data, params, pal, width }: PrimProps<StepsData>) {
  const steps = data?.steps ?? [];
  if (!steps.length) return <Empty pal={pal} width={width} msg="No steps to draw" />;
  return params.variant === 'domino' ? <Dominoes steps={steps} pal={pal} width={width} /> : <Chevrons steps={steps} pal={pal} width={width} />;
}

function Chevrons({ steps, pal, width }: { steps: StepsData['steps']; pal: PrimProps['pal']; width: number }) {
  const avail = width - 2 * PAD;
  const perRow = Math.max(1, Math.min(steps.length, Math.floor((avail + 10) / 124)));
  const rows = Math.ceil(steps.length / perRow);
  const tip = 14;
  const cw = (avail + tip * (perRow - 1) * 0 - (perRow - 1) * 4) / perRow;
  const chevH = 44;
  const bodyH = Math.max(0, ...steps.map((s) => (s.body ? wrappedHeight(s.body, cw - 14, 12, 5) + 8 : 0)));
  const rowH = chevH + bodyH + 18;
  const H = PAD * 2 + rows * rowH - 10;
  return (
    <Svg width={width} height={H} pal={pal} label={`Process in ${steps.length} stages`}>
      {steps.map((s, i) => {
        const r = Math.floor(i / perRow), c = i % perRow;
        const x = PAD + c * (cw + 4), y = PAD + r * rowH;
        const first = c === 0;
        const d = `M${x},${y} L${x + cw - tip},${y} L${x + cw},${y + chevH / 2} L${x + cw - tip},${y + chevH} L${x},${y + chevH} ${first ? '' : `L${x + tip},${y + chevH / 2} `}Z`;
        const title = wrap(s.title, cw - tip * 2 - 22, 13, 2);
        const last = i === steps.length - 1;
        return (
          <g key={i}>
            <title>{`${i + 1}. ${s.title}${s.body ? ` — ${s.body}` : ''}`}</title>
            <path d={d} fill={last ? pal.ink : pal.mutedFill} stroke={last ? pal.ink : pal.axis} strokeWidth={1} strokeLinejoin="round" />
            <text x={x + (first ? 10 : tip + 8)} y={y + chevH / 2 + 4} fontSize={11} fontWeight={700} fill={last ? pal.surface : pal.accent}>{String(i + 1).padStart(2, '0')}</text>
            <text x={x + (first ? 30 : tip + 28)} y={y + chevH / 2 + 4.5 - ((title.length - 1) * 14) / 2} fontSize={13} fontWeight={600} fill={last ? pal.surface : pal.ink}>
              {title.map((l, j) => <tspan key={j} x={x + (first ? 30 : tip + 28)} dy={j ? 14 : 0}>{l}</tspan>)}
            </text>
            {s.body && <Wrapped pal={pal} x={x + 4} y={y + chevH + 18} text={s.body} width={cw - 14} size={12} lines={5} muted />}
          </g>
        );
      })}
    </Svg>
  );
}

function Dominoes({ steps, pal, width }: { steps: StepsData['steps']; pal: PrimProps['pal']; width: number }) {
  const ids = useMarkers();
  const textX = PAD + 64;
  const tw = width - textX - PAD;
  const rows = steps.map((s) => {
    const th = wrap(s.title, tw, 14, 2).length * 18;
    const bh = s.body ? wrappedHeight(s.body, tw, 12, 3) + 4 : 0;
    return Math.max(44, th + bh + 6);
  });
  const gap = 30;
  const H = PAD * 2 + rows.reduce((a, b) => a + b, 0) + gap * (steps.length - 1);
  let y = PAD;
  const n = steps.length;
  return (
    <Svg width={width} height={H} pal={pal} label={`Chain of ${n} causes and effects`}>
      <MarkerDefs pal={pal} ids={ids} />
      {steps.map((s, i) => {
        const h = rows[i];
        const y0 = y;
        y += h + gap;
        const tilt = n > 1 ? (i / (n - 1)) * 38 : 0;
        const last = i === n - 1;
        const tl = wrap(s.title, tw, 14, 2);
        return (
          <g key={i}>
            <title>{`${i + 1}. ${s.title}${s.body ? ` — ${s.body}` : ''}`}</title>
            <g transform={`translate(${PAD + 22},${y0 + h / 2 + 14}) rotate(${tilt})`}>
              <rect x={-9} y={-30} width={18} height={30} rx={2.5} fill={last ? pal.accent : pal.mutedFill} stroke={last ? pal.accent : pal.ink2} strokeWidth={1.25} />
              <circle cx={0} cy={-21} r={1.8} fill={last ? pal.surface : pal.ink2} />
              <circle cx={0} cy={-9} r={1.8} fill={last ? pal.surface : pal.ink2} />
            </g>
            <text x={textX} y={y0 + 15} fontSize={14} fontWeight={600} fill={pal.ink}>
              {tl.map((l, j) => <tspan key={j} x={textX} dy={j ? 18 : 0}>{l}</tspan>)}
            </text>
            {s.body && <Wrapped pal={pal} x={textX} y={y0 + 15 + tl.length * 18} text={s.body} width={tw} size={12} lines={3} muted />}
            {!last && (
              <g>
                <line x1={PAD + 22} x2={PAD + 22} y1={y0 + h + 4} y2={y0 + h + gap - 4} stroke={pal.axis} strokeWidth={1.25} markerEnd={`url(#${ids.arrowMuted})`} />
                <text x={textX} y={y0 + h + gap / 2 + 4} fontSize={11} fontStyle="italic" fill={pal.ink2}>so…</text>
              </g>
            )}
          </g>
        );
      })}
    </Svg>
  );
}
