// Interactive & narrative learning blocks. HTML where interaction needs it (stepping, flipping, answering,
// sliders); SVG (learn-svg.tsx) for the static ones so they export to the canvas. With `still`, every block
// renders fully revealed and control-free (export, print). No DOM access while rendering.

import { useMemo, useState, type ReactNode } from 'react';
import { compile } from '../expr';
import type {
  ArraysData, CardsData, ClozeData, CodeData, MythsData, OrderData, QuizData, SandboxData, SectionsData, StepsData, TableData,
} from '../shapes';
import { catColor, fmt, niceDomain, ticks } from '../theme';
import type { Prim, PrimProps } from '../types';
import { Anatomy, Bridge, Columns, FourBox, Stats, TextBlock } from './learn-svg';
import { useBlockState } from './state';
import { Svg, T } from './svg';
import './learn.css';

const k = (stateKey: string | undefined, what: string) => (stateKey ? `${stateKey}:${what}` : undefined);

function Btn({ children, onClick, primary, disabled, label, pressed }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; label?: string; pressed?: boolean }) {
  return (
    <button type="button" className={`lbx-btn${primary ? ' primary' : ''}`} onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={pressed}>
      {children}
    </button>
  );
}

function Progress({ n, at, onPick, label }: { n: number; at: number; onPick?: (i: number) => void; label: string }) {
  return (
    <div className="lbx-dots" role="group" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <button key={i} type="button" className={`lbx-dot${i === at ? ' on' : i < at ? ' done' : ''}`} onClick={() => onPick?.(i)} aria-label={`${label} ${i + 1}`} aria-current={i === at ? 'step' : undefined} />
      ))}
    </div>
  );
}

const Mark = ({ ok }: { ok: boolean }) => <span className={`lbx-mark ${ok ? 'ok' : 'no'}`} aria-hidden="true">{ok ? '✓' : '✗'}</span>;

// ── Stepper: walkthrough (one at a time) and worked example (reveal next) ─────
function Stepper({ data, params, still, stateKey }: PrimProps<StepsData>) {
  const steps = data.steps;
  const worked = params.mode === 'worked';
  const [at, setAt] = useBlockState(k(stateKey, 'step'), 0);
  const i = Math.min(at, steps.length - 1);
  const step = (s: StepsData['steps'][number], n: number) => (
    <div key={n} className={`lbx-step${worked && !still && n === i ? ' fresh' : ''}`}>
      <div className="lbx-step-num" aria-hidden="true">{n + 1}</div>
      <div className="lbx-step-main">
        <h4>{s.title}</h4>
        {s.body && <p>{s.body}</p>}
        {s.code && <pre className="lbx-pre"><code>{s.code}</code></pre>}
      </div>
    </div>
  );
  if (still) return <div className="lbx-i lbx-steps">{steps.map((s, n) => step(s, n))}</div>;
  if (worked) {
    return (
      <div className="lbx-i lbx-steps">
        {steps.slice(0, i + 1).map((s, n) => step(s, n))}
        <div className="lbx-bar" aria-live="polite">
          {i < steps.length - 1 ? (
            <>
              <Btn primary onClick={() => setAt(i + 1)}>Show step {i + 2}</Btn>
              <Btn onClick={() => setAt(steps.length - 1)}>Show all</Btn>
            </>
          ) : <Btn onClick={() => setAt(0)}>Start again</Btn>}
          <span className="lbx-muted">{i + 1} of {steps.length} steps shown</span>
        </div>
      </div>
    );
  }
  return (
    <div className="lbx-i lbx-walk">
      <div aria-live="polite">{step(steps[i], i)}</div>
      <div className="lbx-bar">
        <Btn onClick={() => setAt(Math.max(0, i - 1))} disabled={i === 0} label="Previous step">←</Btn>
        <Progress n={steps.length} at={i} onPick={setAt} label="Step" />
        <Btn primary onClick={() => setAt(Math.min(steps.length - 1, i + 1))} disabled={i === steps.length - 1} label="Next step">→</Btn>
        <span className="lbx-muted">{i + 1} / {steps.length}</span>
      </div>
    </div>
  );
}

// ── Checklist ──────────────────────────────────────────────────────────────────
function Checklist({ data, still, stateKey }: PrimProps<StepsData>) {
  const [done, setDone] = useBlockState<number[]>(k(stateKey, 'ticks'), []);
  const count = still ? 0 : done.length;
  return (
    <div className="lbx-i lbx-check">
      <ul>
        {data.steps.map((s, i) => {
          const on = !still && done.includes(i);
          return (
            <li key={i} className={on ? 'on' : ''}>
              <label>
                <input type="checkbox" checked={on} disabled={still} onChange={() => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />
                <span><strong>{s.title}</strong>{s.body && <span className="lbx-muted"> — {s.body}</span>}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {!still && (
        <div className="lbx-bar">
          <div className="lbx-meter" role="progressbar" aria-valuemin={0} aria-valuemax={data.steps.length} aria-valuenow={count} aria-label="Checklist progress">
            <div style={{ width: `${(count / data.steps.length) * 100}%` }} />
          </div>
          <span className="lbx-muted" aria-live="polite">{count} of {data.steps.length} done</span>
          {count > 0 && <Btn onClick={() => setDone([])}>Clear</Btn>}
        </div>
      )}
    </div>
  );
}

// ── Flashcards ───────────────────────────────────────────────────────────────
function Flashcards({ data, still, stateKey }: PrimProps<CardsData>) {
  const cards = data.cards;
  const [st, setSt] = useBlockState<{ at: number; marks: Record<number, 'got' | 'again'> }>(k(stateKey, 'cards'), { at: 0, marks: {} });
  const [flipped, setFlipped] = useState(false);
  if (still) {
    return (
      <div className="lbx-i lbx-cardgrid">
        {cards.map((c, i) => (
          <div key={i} className="lbx-fc still"><div className="lbx-fc-front">{c.front}</div><div className="lbx-fc-back">{c.back}</div></div>
        ))}
      </div>
    );
  }
  const at = Math.min(st.at, cards.length - 1);
  const c = cards[at];
  const got = Object.values(st.marks).filter((m) => m === 'got').length;
  const again = Object.values(st.marks).filter((m) => m === 'again').length;
  const go = (n: number) => { setFlipped(false); setSt((s) => ({ ...s, at: (n + cards.length) % cards.length })); };
  const mark = (m: 'got' | 'again') => { setSt((s) => ({ at: (at + 1) % cards.length, marks: { ...s.marks, [at]: m } })); setFlipped(false); };
  return (
    <div className="lbx-i lbx-flash">
      <button type="button" className={`lbx-fc${flipped ? ' flipped' : ''}`} onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'Show the question' : 'Show the answer'}>
        <span className="lbx-fc-side">{flipped ? 'Answer' : 'Question'}{st.marks[at] ? ` · ${st.marks[at] === 'got' ? 'got it' : 'again'}` : ''}</span>
        <span className="lbx-fc-text" aria-live="polite">{flipped ? c.back : c.front}</span>
        {!flipped && <span className="lbx-fc-hint">Click or press Enter to flip</span>}
      </button>
      <div className="lbx-bar">
        <Btn onClick={() => go(at - 1)} label="Previous card">←</Btn>
        {flipped ? (
          <>
            <Btn primary onClick={() => mark('got')}>Got it</Btn>
            <Btn onClick={() => mark('again')}>Again</Btn>
          </>
        ) : <Btn primary onClick={() => setFlipped(true)}>Flip</Btn>}
        <Btn onClick={() => go(at + 1)} label="Next card">→</Btn>
        <span className="lbx-muted">{at + 1} / {cards.length} · {got} got it · {again} again</span>
        {(got + again) > 0 && <Btn onClick={() => { setSt({ at: 0, marks: {} }); setFlipped(false); }}>Reset</Btn>}
      </div>
    </div>
  );
}

// ── Quiz (recall quiz, predict → reveal) ─────────────────────────────────────
/** `answer` = 0-based index, the choice text, or a letter (A–F). An index one past the end is read as 1-based. */
export function answerIndex(q: QuizData['questions'][number]): number {
  const a = q.answer;
  if (typeof a === 'number') return a >= 0 && a < q.choices.length ? a : a === q.choices.length ? a - 1 : 0;
  const s = String(a).trim().toLowerCase();
  const exact = q.choices.findIndex((c) => c.trim().toLowerCase() === s);
  if (exact >= 0) return exact;
  if (/^[a-f]$/.test(s) && s.charCodeAt(0) - 97 < q.choices.length) return s.charCodeAt(0) - 97;
  const part = q.choices.findIndex((c) => c.toLowerCase().includes(s));
  return part >= 0 ? part : 0;
}

function Quiz({ data, params, still, stateKey }: PrimProps<QuizData>) {
  const predict = params.mode === 'predict';
  const qs = predict ? data.questions.slice(0, 1) : data.questions;
  const [picks, setPicks] = useBlockState<Record<number, number>>(k(stateKey, 'picks'), {});
  const [revealed, setRevealed] = useBlockState<boolean>(k(stateKey, 'revealed'), false);
  const right = qs.filter((q, i) => picks[i] === answerIndex(q)).length;
  const answered = Object.keys(picks).length;
  return (
    <div className="lbx-i lbx-quiz">
      {qs.map((q, qi) => {
        const ans = answerIndex(q);
        const pick = picks[qi];
        const show = still || (predict ? revealed : pick !== undefined);
        return (
          <fieldset key={qi} className="lbx-q">
            <legend>{!predict && qs.length > 1 && <span className="lbx-muted">{qi + 1}. </span>}{q.q}</legend>
            <div className="lbx-choices" role="radiogroup" aria-label={q.q}>
              {q.choices.map((c, ci) => {
                const cls = show ? (ci === ans ? ' right' : ci === pick ? ' wrong' : ' dim') : pick === ci ? ' picked' : '';
                return (
                  <button
                    key={ci} type="button" role="radio" aria-checked={pick === ci} className={`lbx-choice${cls}`}
                    disabled={still || (predict ? revealed : pick !== undefined)}
                    onClick={() => setPicks((p) => ({ ...p, [qi]: ci }))}
                  >
                    <span className="lbx-choice-key" aria-hidden="true">{String.fromCharCode(65 + ci)}</span>
                    <span>{c}</span>
                    {show && ci === ans && <Mark ok />}
                    {show && ci === pick && ci !== ans && <Mark ok={false} />}
                  </button>
                );
              })}
            </div>
            <div aria-live="polite">
              {show && (
                <p className="lbx-why">
                  {!still && pick !== undefined && <strong>{pick === ans ? (predict ? 'Your prediction was right. ' : 'Right. ') : (predict ? 'Not quite — ' : 'Not quite — ')}</strong>}
                  {(still || pick !== ans) && <span>The answer is <strong>{q.choices[ans]}</strong>. </span>}
                  {q.why}
                </p>
              )}
            </div>
          </fieldset>
        );
      })}
      {!still && (
        <div className="lbx-bar">
          {predict && !revealed && <Btn primary disabled={picks[0] === undefined} onClick={() => setRevealed(true)}>{picks[0] === undefined ? 'Pick your prediction first' : 'Reveal the answer'}</Btn>}
          {!predict && qs.length > 1 && <span className="lbx-muted" aria-live="polite">{answered} of {qs.length} answered · {right} right</span>}
          {answered > 0 && <Btn onClick={() => { setPicks({}); setRevealed(false); }}>Try again</Btn>}
        </div>
      )}
    </div>
  );
}

// ── Sandbox: sliders → live result (and an optional sweep plot) ──────────────
function Sandbox({ data, params, pal, width, still, stateKey }: PrimProps<SandboxData>) {
  const compiled = useMemo(() => { try { return { fn: compile(data.formula), error: '' }; } catch (e) { return { fn: null, error: (e as Error).message }; } }, [data.formula]);
  const init = Object.fromEntries(data.vars.map((v) => [v.name, v.value]));
  const [vals, setVals] = useBlockState<Record<string, number>>(k(stateKey, 'vars'), init);
  const values = { ...init, ...vals };
  const digits = data.result.digits ?? 2;
  const calc = (v: Record<string, number>) => { try { const r = compiled.fn!.eval(v); return Number.isFinite(r) ? r : NaN; } catch { return NaN; } };
  const missing = compiled.fn ? compiled.fn.vars.filter((n) => !(n in values)) : [];
  const result = compiled.fn && !missing.length ? calc(values) : NaN;
  const show = (n: number, unit?: string) => {
    if (!Number.isFinite(n)) return '–';
    return withUnit(n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 }), unit);
  };
  const plotVar = params.plot ? data.vars.find((v) => v.name === data.plot) ?? data.vars[0] : undefined;
  return (
    <div className="lbx-i lbx-sandbox">
      <div className="lbx-formula"><code>{data.result.label} = {data.formula}</code></div>
      {compiled.error && <p className="lbx-err" role="alert">The formula could not be read: {compiled.error}</p>}
      {missing.length > 0 && <p className="lbx-err" role="alert">The formula uses {missing.join(', ')}, which {missing.length === 1 ? 'has' : 'have'} no slider.</p>}
      <div className="lbx-sb-grid">
        <div className="lbx-sliders">
          {data.vars.map((v) => {
            const step = v.step ?? niceStep(v.min, v.max);
            const id = `${stateKey ?? 'sb'}-${v.name}`.replace(/[^\w-]/g, '');
            return (
              <div key={v.name} className="lbx-slider">
                <label htmlFor={id}><span>{v.label ?? v.name}</span><output htmlFor={id}>{show(values[v.name], v.unit)}</output></label>
                {still ? null : (
                  <input id={id} type="range" min={v.min} max={v.max} step={step} value={values[v.name]}
                    onChange={(e) => { const n = Number(e.target.value); setVals((p) => ({ ...p, [v.name]: n })); }} />
                )}
                {!still && <div className="lbx-range"><span>{show(v.min, v.unit)}</span><span>{show(v.max, v.unit)}</span></div>}
              </div>
            );
          })}
          {!still && JSON.stringify(values) !== JSON.stringify(init) && <Btn onClick={() => setVals(init)}>Reset</Btn>}
        </div>
        <div className="lbx-result" aria-live="polite">
          <span className="lbx-muted">{data.result.label}</span>
          <strong>{show(result, data.result.unit)}</strong>
        </div>
      </div>
      {plotVar && compiled.fn && !missing.length && <Sweep pal={pal} width={width} v={plotVar} values={values} calc={calc} unit={data.result.unit} label={data.result.label} />}
    </div>
  );
}

/** "35.3 m", "30°", "7%", "$1,967". */
function withUnit(s: string, unit?: string) {
  if (!unit) return s;
  if (/^[%°′″]/.test(unit)) return `${s}${unit}`;
  if (/^[$€£¥₹]$/.test(unit)) return s.startsWith('-') ? `-${unit}${s.slice(1)}` : `${unit}${s}`;
  return `${s} ${unit}`;
}
const tickLabel = (v: number, unit?: string) => withUnit(fmt(v), unit);

const niceStep = (lo: number, hi: number) => { const r = (hi - lo) / 100; const m = 10 ** Math.floor(Math.log10(r || 1)); return [1, 2, 5, 10].map((x) => x * m).find((s) => s >= r) ?? m; };

function Sweep({ pal, width, v, values, calc, unit, label }: { pal: PrimProps['pal']; width: number; v: SandboxData['vars'][number]; values: Record<string, number>; calc: (x: Record<string, number>) => number; unit?: string; label: string }) {
  const N = 60;
  const pts = Array.from({ length: N + 1 }, (_, i) => { const x = v.min + ((v.max - v.min) * i) / N; return { x, y: calc({ ...values, [v.name]: x }) }; }).filter((p) => Number.isFinite(p.y));
  if (pts.length < 2) return null;
  const H = 180, L = 56, R = 16, Tp = 12, B = 34;
  const ys = pts.map((p) => p.y);
  const [lo, hi] = niceDomain(Math.min(...ys) === Math.max(...ys) ? [ys[0] - 1, ys[0] + 1] : ys, Math.min(...ys) >= 0);
  const yt = ticks(lo, hi, 4);
  const sx = (x: number) => L + ((x - v.min) / (v.max - v.min || 1)) * (width - L - R);
  const sy = (y: number) => Tp + (1 - (y - lo) / (hi - lo)) * (H - Tp - B);
  const cur = { x: values[v.name], y: calc(values) };
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  return (
    <div className="lbx-sweep">
      <Svg width={width} height={H} pal={pal} label={`${label} as ${v.label ?? v.name} changes`}>
        {yt.map((t) => (
          <g key={t}>
            <line x1={L} x2={width - R} y1={sy(t)} y2={sy(t)} stroke={pal.grid} />
            <T pal={pal} x={L - 6} y={sy(t) + 4} size={11} muted textAnchor="end">{tickLabel(t, unit)}</T>
          </g>
        ))}
        {ticks(v.min, v.max, 5).map((t) => <T key={t} pal={pal} x={sx(t)} y={H - B + 16} size={11} muted textAnchor="middle">{tickLabel(t, v.unit)}</T>)}
        <T pal={pal} x={(L + width - R) / 2} y={H - 4} size={11} muted textAnchor="middle">{v.label ?? v.name}</T>
        <path d={d} fill="none" stroke={pal.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {Number.isFinite(cur.y) && (
          <g>
            <line x1={sx(cur.x)} x2={sx(cur.x)} y1={Tp} y2={H - B} stroke={pal.axis} strokeDasharray="0" />
            <circle cx={sx(cur.x)} cy={sy(cur.y)} r={5} fill={pal.accent} stroke={pal.ring} strokeWidth={2}><title>{`${v.label ?? v.name} ${tickLabel(cur.x, v.unit)} → ${tickLabel(cur.y, unit)}`}</title></circle>
          </g>
        )}
      </Svg>
    </div>
  );
}

// ── Code: dissector and spot-the-bug ─────────────────────────────────────────
/** "3", "3-5", "3–5", "L3", "3, 7-8" → line numbers (1-based). */
export function parseLines(spec: string): number[] {
  const out: number[] = [];
  for (const m of String(spec).matchAll(/(\d+)\s*(?:[-–—]|\.\.)\s*(\d+)|(\d+)/g)) {
    if (m[3]) out.push(Number(m[3]));
    else { const a = Number(m[1]), b = Number(m[2]); for (let i = Math.min(a, b); i <= Math.max(a, b) && i - a < 200; i++) out.push(i); }
  }
  return out;
}

function Code({ data, params, still, stateKey }: PrimProps<CodeData>) {
  const bugMode = params.mode === 'bug';
  const lines = data.code.replace(/\t/g, '  ').replace(/\n+$/, '').split('\n');
  const parts = data.parts.map((p) => ({ ...p, set: new Set(parseLines(p.lines)) }));
  const [active, setActive] = useState<number | null>(null);
  const [pick, setPick] = useBlockState<number | null>(k(stateKey, 'bug'), null);
  const bug = data.bug ?? (parts[0] ? [...parts[0].set][0] : 1);
  const revealed = still || (bugMode && pick !== null);
  const partOf = (n: number) => parts.findIndex((p) => p.set.has(n));
  const hot = (n: number) => (bugMode ? revealed && n === bug : active !== null ? parts[active].set.has(n) : still);
  const gutterW = String(lines.length).length;
  return (
    <div className={`lbx-i lbx-code${bugMode ? ' bug' : ''}`}>
      <div className="lbx-code-src" role={bugMode && !revealed ? 'radiogroup' : undefined} aria-label={bugMode ? 'Pick the line with the bug' : `Code${data.lang ? ` (${data.lang})` : ''}`}>
        {lines.map((l, i) => {
          const n = i + 1;
          const p = partOf(n);
          const cls = `lbx-line${hot(n) ? ' hot' : ''}${bugMode && pick === n ? (n === bug ? ' right' : ' wrong') : ''}`;
          const inner = (
            <>
              <span className="lbx-gutter" style={{ width: `${gutterW + 1}ch` }}>{n}</span>
              {!bugMode && <span className="lbx-pin" aria-hidden="true">{p >= 0 && Math.min(...parts[p].set) === n ? <b>{p + 1}</b> : null}</span>}
              <code>{l || ' '}</code>
            </>
          );
          return bugMode && !revealed ? (
            <button key={i} type="button" role="radio" aria-checked={false} className={cls} onClick={() => setPick(n)}>{inner}</button>
          ) : <div key={i} className={cls}>{inner}</div>;
        })}
      </div>
      {bugMode ? (
        <div className="lbx-code-notes" aria-live="polite">
          {!revealed && <p className="lbx-muted">Click the line you think is wrong.</p>}
          {revealed && (
            <>
              {!still && pick !== null && <p><Mark ok={pick === bug} /><strong>{pick === bug ? `Yes — line ${bug}.` : `Not line ${pick}. The bug is on line ${bug}.`}</strong></p>}
              {still && <p><strong>The bug is on line {bug}.</strong></p>}
              {parts.map((p, i) => <div key={i} className="lbx-note">{p.label && <strong>{p.label}. </strong>}{p.note}</div>)}
              {!still && <Btn onClick={() => setPick(null)}>Try again</Btn>}
            </>
          )}
        </div>
      ) : (
        <ol className="lbx-code-notes">
          {parts.map((p, i) => (
            <li key={i}>
              <button type="button" className={`lbx-note${active === i ? ' on' : ''}`} disabled={still}
                onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}>
                <span className="lbx-note-at">{i + 1} · line{p.set.size > 1 ? 's' : ''} {p.lines}</span>
                {p.label && <strong>{p.label}</strong>}
                <span>{p.note}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ── Misconception → reality ──────────────────────────────────────────────────
function Myths({ data, still, stateKey }: PrimProps<MythsData>) {
  const [open, setOpen] = useBlockState<number[]>(k(stateKey, 'open'), []);
  return (
    <div className="lbx-i lbx-myths">
      {data.items.map((m, i) => {
        const on = still || open.includes(i);
        return (
          <div key={i} className={`lbx-myth${on ? ' on' : ''}`}>
            <div className="lbx-myth-row"><span className="lbx-tag">Myth</span><span className="lbx-myth-text">{m.myth}</span></div>
            <div aria-live="polite">
              {on ? (
                <div className="lbx-myth-row"><span className="lbx-tag real">Reality</span><span><strong>{m.truth}</strong>{m.why && <span className="lbx-muted"> {m.why}</span>}</span></div>
              ) : <Btn onClick={() => setOpen((o) => [...o, i])}>Show the reality</Btn>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Accordion ────────────────────────────────────────────────────────────────
function Accordion({ data, still }: PrimProps<SectionsData>) {
  return (
    <div className="lbx-i lbx-acc">
      {data.sections.map((s, i) => (
        <details key={i} open={still || undefined}>
          <summary>{s.title}</summary>
          <div className="lbx-acc-body">{s.body.split(/\n{2,}/).map((p, j) => <p key={j}>{p}</p>)}</div>
        </details>
      ))}
    </div>
  );
}

// ── Cloze ────────────────────────────────────────────────────────────────────
function Cloze({ data, still, stateKey }: PrimProps<ClozeData>) {
  const parts = data.text.split(/(\[\[[^\]]+\]\])/g);
  const blanks = parts.filter((p) => p.startsWith('[[')).map((p) => p.slice(2, -2).split('|').map((s) => s.trim()));
  const [vals, setVals] = useBlockState<string[]>(k(stateKey, 'cloze'), []);
  const [checked, setChecked] = useState(false);
  const ok = (i: number) => blanks[i].some((a) => a.toLowerCase() === (vals[i] ?? '').trim().toLowerCase());
  const right = blanks.filter((_, i) => ok(i)).length;
  let b = -1;
  return (
    <div className="lbx-i lbx-cloze">
      <p>
        {parts.map((p, i) => {
          if (!p.startsWith('[[')) return <span key={i}>{p}</span>;
          b++;
          const j = b;
          if (still) return <strong key={i} className="lbx-blank-ans">{blanks[j][0]}</strong>;
          return (
            <span key={i} className="lbx-blank-wrap">
              <input
                className={`lbx-blank${checked ? (ok(j) ? ' right' : ' wrong') : ''}`} aria-label={`Blank ${j + 1}`}
                value={vals[j] ?? ''} size={Math.max(4, blanks[j][0].length + 1)}
                onChange={(e) => { const v = [...vals]; v[j] = e.target.value; setVals(v); setChecked(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') setChecked(true); }}
              />
              {checked && !ok(j) && <span className="lbx-blank-fix">{blanks[j][0]}</span>}
            </span>
          );
        })}
      </p>
      {!still && (
        <div className="lbx-bar">
          <Btn primary onClick={() => setChecked(true)}>Check</Btn>
          <span className="lbx-muted" aria-live="polite">{checked ? `${right} of ${blanks.length} right${right === blanks.length ? ' — all correct' : ''}` : `${blanks.length} blank${blanks.length === 1 ? '' : 's'}`}</span>
          {(vals.length > 0 || checked) && <Btn onClick={() => { setVals([]); setChecked(false); }}>Clear</Btn>}
        </div>
      )}
    </div>
  );
}

// ── Ordering exercise ────────────────────────────────────────────────────────
function seeded(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export function shuffled(items: string[]): number[] {
  const rnd = seeded(items.join('\u0000'));
  const idx = items.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  if (idx.every((v, i) => v === i)) idx.push(idx.shift()!); // never start already solved
  return idx;
}

function Order({ data, still, stateKey }: PrimProps<OrderData>) {
  const [order, setOrder] = useBlockState<number[]>(k(stateKey, 'order'), shuffled(data.items));
  const [checked, setChecked] = useState(false);
  const cur = order.length === data.items.length ? order : shuffled(data.items);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= cur.length) return;
    const n = [...cur]; [n[i], n[j]] = [n[j], n[i]]; setOrder(n); setChecked(false);
  };
  const show = still ? data.items.map((_, i) => i) : cur;
  const right = cur.filter((v, i) => v === i).length;
  return (
    <div className="lbx-i lbx-order">
      {data.prompt && <p className="lbx-prompt">{data.prompt}</p>}
      <ol>
        {show.map((v, i) => (
          <li key={v} className={checked ? (v === i ? 'right' : 'wrong') : ''}>
            <span className="lbx-order-n">{i + 1}</span>
            <span className="lbx-order-text">{data.items[v]}</span>
            {checked && <Mark ok={v === i} />}
            {!still && (
              <span className="lbx-order-btns">
                <button type="button" className="lbx-btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move "${data.items[v]}" up`}>↑</button>
                <button type="button" className="lbx-btn sm" onClick={() => move(i, 1)} disabled={i === show.length - 1} aria-label={`Move "${data.items[v]}" down`}>↓</button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!still && (
        <div className="lbx-bar">
          <Btn primary onClick={() => setChecked(true)}>Check order</Btn>
          <span className="lbx-muted" aria-live="polite">{checked ? (right === cur.length ? 'All in the right place' : `${right} of ${cur.length} in the right place`) : 'Use ↑ ↓ to put them in order'}</span>
          {checked && right < cur.length && <Btn onClick={() => { setOrder(data.items.map((_, i) => i)); setChecked(true); }}>Show answer</Btn>}
          <Btn onClick={() => { setOrder(shuffled(data.items)); setChecked(false); }}>Shuffle</Btn>
        </div>
      )}
    </div>
  );
}

// ── Tables: comparison matrix, decision matrix, trace table ──────────────────
const GLYPH: [RegExp, string, string][] = [
  [/^(yes|y|true|✓|✔|☑|supported|ok)$/i, '✓', 'ok'],
  [/^(no|n|false|✗|✘|x|☒|none|unsupported)$/i, '✗', 'no'],
  [/^(-|–|—|n\/a|na|partial|~|some|maybe)$/i, '–', 'part'],
];
function Cell({ v }: { v: string }) {
  const g = GLYPH.find(([re]) => re.test(v.trim()));
  if (!g) return <>{v}</>;
  const word = g[2] === 'ok' ? 'yes' : g[2] === 'no' ? 'no' : v.trim().length > 1 ? v.trim() : 'partly';
  return <span className={`lbx-glyph ${g[2]}`} title={word}><span aria-hidden="true">{g[1]}</span><span className="lbx-sr">{word}</span></span>;
}

/** Columns may or may not include a header for the row-label column. */
function headers(d: TableData) {
  const n = Math.max(0, ...d.rows.map((r) => r.cells.length));
  return d.columns.length === n + 1 ? { corner: d.columns[0], cols: d.columns.slice(1) } : { corner: '', cols: d.columns.slice(0, Math.max(n, d.columns.length)) };
}

function Table({ data, params }: PrimProps<TableData>) {
  const { corner, cols } = headers(data);
  const decision = params.mode === 'decision';
  const hi = data.highlight ? cols.findIndex((c) => c.toLowerCase() === data.highlight!.toLowerCase()) : -1;
  const nums = data.rows.map((r) => cols.map((_, ci) => { const v = Number(String(r.cells[ci] ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(v) && String(r.cells[ci] ?? '').trim() !== '' ? v : NaN; }));
  const w = data.rows.map((_, ri) => data.weights?.[ri] ?? 1);
  const totals = cols.map((_, ci) => nums.reduce((s, row, ri) => s + (Number.isFinite(row[ci]) ? row[ci] * w[ri] : 0), 0));
  const best = decision ? totals.indexOf(Math.max(...totals)) : -1;
  const emph = decision ? best : hi;
  const max = Math.max(1, ...nums.flat().filter(Number.isFinite));
  return (
    <div className="lbx-i lbx-tablewrap">
      <table className="lbx-table">
        <thead>
          <tr>
            <th scope="col">{corner}</th>
            {decision && <th scope="col" className="num">Weight</th>}
            {cols.map((c, ci) => <th key={ci} scope="col" className={ci === emph ? 'emph' : ''}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, ri) => (
            <tr key={ri}>
              <th scope="row">{r.label}</th>
              {decision && <td className="num lbx-muted">×{w[ri]}</td>}
              {cols.map((_, ci) => {
                const v = r.cells[ci] ?? '';
                return (
                  <td key={ci} className={`${ci === emph ? 'emph' : ''}${decision ? ' num' : ''}`}>
                    {decision && Number.isFinite(nums[ri][ci]) ? (
                      <span className="lbx-score"><span>{v}</span><span className="lbx-scorebar" aria-hidden="true"><span style={{ width: `${(nums[ri][ci] / max) * 100}%` }} /></span></span>
                    ) : <Cell v={v} />}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {decision && (
          <tfoot>
            <tr>
              <th scope="row">Weighted total</th>
              <td />
              {totals.map((t, ci) => <td key={ci} className={`num${ci === best ? ' emph win' : ''}`}>{Number(t.toFixed(2))}{ci === best && <span className="lbx-win"> ★ best</span>}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function Trace({ data, still, stateKey }: PrimProps<TableData>) {
  const { corner, cols } = headers(data);
  const [shown, setShown] = useBlockState<number>(k(stateKey, 'rows'), 1);
  const n = still ? data.rows.length : Math.min(Math.max(1, shown), data.rows.length);
  return (
    <div className="lbx-i lbx-tablewrap">
      <table className="lbx-table trace">
        <thead><tr><th scope="col">{corner}</th>{cols.map((c, ci) => <th key={ci} scope="col">{c}</th>)}</tr></thead>
        <tbody aria-live="polite">
          {data.rows.map((r, ri) => (
            <tr key={ri} className={ri >= n ? 'ghost' : !still && ri === n - 1 ? 'now' : ''} aria-hidden={ri >= n || undefined}>
              <th scope="row">{r.label}</th>
              {cols.map((_, ci) => <td key={ci} className="num">{ri < n ? r.cells[ci] ?? '' : '?'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!still && (
        <div className="lbx-bar">
          <Btn primary disabled={n >= data.rows.length} onClick={() => setShown(n + 1)}>Next row</Btn>
          <Btn disabled={n >= data.rows.length} onClick={() => setShown(data.rows.length)}>Show all</Btn>
          {n > 1 && <Btn onClick={() => setShown(1)}>Reset</Btn>}
          <span className="lbx-muted">{n} of {data.rows.length} rows — predict the next one before you reveal it</span>
        </div>
      )}
    </div>
  );
}

// ── Array trace: cells + named pointers, stepped through frames ──────────────
function ArrayFrame({ pal, width, f, names }: { pal: PrimProps['pal']; width: number; f: ArraysData['frames'][number]; names: string[] }) {
  const n = f.cells.length;
  const cw = Math.max(28, Math.min(56, (width - 8) / n));
  const x0 = (width - cw * n) / 2;
  const byCell = new Map<number, string[]>();
  for (const [name, idx] of Object.entries(f.pointers)) if (idx >= 0 && idx < n) byCell.set(idx, [...(byCell.get(idx) ?? []), name]);
  const stack = Math.max(0, ...[...byCell.values()].map((v) => v.length));
  const H = 18 + 46 + (stack ? 22 + stack * 16 : 0) + 4;
  const marked = new Set(f.mark);
  return (
    <Svg width={width} height={H} pal={pal} label={`Array [${f.cells.join(', ')}]${Object.keys(f.pointers).length ? `; ${Object.entries(f.pointers).map(([a, b]) => `${a}=${b}`).join(', ')}` : ''}`}>
      {f.cells.map((c, i) => (
        <g key={i}>
          <T pal={pal} x={x0 + i * cw + cw / 2} y={12} size={10.5} muted textAnchor="middle">{i}</T>
          <rect x={x0 + i * cw + 1} y={18} width={cw - 2} height={44} rx={4} fill={marked.has(i) ? (pal.dark ? pal.seq[1] : pal.seq[0]) : pal.mutedFill} stroke={byCell.has(i) ? pal.ink2 : 'none'} strokeWidth={1.25} />
          <T pal={pal} x={x0 + i * cw + cw / 2} y={45} size={cw < 36 ? 12 : 15} textAnchor="middle" bold={marked.has(i)} mono>{c}</T>
        </g>
      ))}
      {[...byCell.entries()].map(([i, ns]) => {
        const cx = x0 + i * cw + cw / 2;
        return (
          <g key={i}>
            <path d={`M${cx},66 l-5,8 h10 z`} fill={pal.ink2} />
            {ns.map((name, j) => {
              const color = catColor(pal, names.indexOf(name));
              return (
                <g key={name}>
                  <rect x={cx - 4 - name.length * 3.6} y={78 + j * 16} width={8 + name.length * 7.2} height={14} rx={7} fill={color} />
                  <T pal={pal} x={cx} y={89 + j * 16} size={11} bold textAnchor="middle" fill={['#f2a600', '#d28e05'].includes(color) ? '#0b0b0b' : '#ffffff'}>{name}</T>
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
}

function ArrayTrace({ data, pal, width, still, stateKey }: PrimProps<ArraysData>) {
  const names = [...new Set(data.frames.flatMap((f) => Object.keys(f.pointers)))];
  const [at, setAt] = useBlockState(k(stateKey, 'frame'), 0);
  if (still) {
    return (
      <div className="lbx-i lbx-arrays">
        {data.frames.map((f, i) => (
          <div key={i} className="lbx-frame"><div className="lbx-frame-n">{i + 1}</div><div><ArrayFrame pal={pal} width={width - 40} f={f} names={names} />{f.note && <p>{f.note}</p>}</div></div>
        ))}
      </div>
    );
  }
  const i = Math.min(at, data.frames.length - 1);
  const f = data.frames[i];
  return (
    <div className="lbx-i lbx-arrays">
      <ArrayFrame pal={pal} width={width} f={f} names={names} />
      <p className="lbx-frame-note" aria-live="polite">{f.note ?? ' '}</p>
      <div className="lbx-bar">
        <Btn onClick={() => setAt(Math.max(0, i - 1))} disabled={i === 0} label="Previous state">←</Btn>
        <Progress n={data.frames.length} at={i} onPick={setAt} label="State" />
        <Btn primary onClick={() => setAt(Math.min(data.frames.length - 1, i + 1))} disabled={i === data.frames.length - 1} label="Next state">→</Btn>
        <span className="lbx-muted">{i + 1} / {data.frames.length}</span>
      </div>
    </div>
  );
}

export const LEARN_PRIMS: Record<string, Prim> = {
  'learn-stepper': Stepper as Prim,
  'learn-checklist': Checklist as Prim,
  'learn-cards': Flashcards as Prim,
  'learn-quiz': Quiz as Prim,
  'learn-sandbox': Sandbox as Prim,
  'learn-code': Code as Prim,
  'learn-myths': Myths as Prim,
  'learn-accordion': Accordion as Prim,
  'learn-cloze': Cloze as Prim,
  'learn-order': Order as Prim,
  'learn-table': Table as Prim,
  'learn-trace': Trace as Prim,
  'learn-array': ArrayTrace as Prim,
  'learn-columns': Columns as Prim,
  'learn-bridge': Bridge as Prim,
  'learn-quad': FourBox as Prim,
  'learn-stats': Stats as Prim,
  'learn-text': TextBlock as Prim,
  'learn-anatomy': Anatomy as Prim,
};
