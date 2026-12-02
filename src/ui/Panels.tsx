import { STYLES } from '../learn/styles';
import { useKeys } from './shortcuts';
import { TEXT_SIZES, type TextSize } from '../ink/textSize';

type StepsProps = {
  last: number;
  counts: number[];
  notes: string[];
  onNote: (step: number, text: string) => void;
  onPlay: (step: number) => void;
  onSelect: (step: number) => void;
  onAdd: () => void;
  onClose: () => void;
};

export function StepsPanel(p: StepsProps) {
  const { hint } = useKeys();
  const steps = Array.from({ length: p.last + 1 }, (_, i) => i);
  return (
    <aside className="lb-panel right" aria-label="Steps">
      <header>
        <h2>Steps</h2>
        <button type="button" className="lb-x" onClick={p.onClose} aria-label="Close">×</button>
      </header>
      <p className="lb-hint">Select things on the board and press <b>Next step</b>{hint('step')} to make them appear one step later. Write what to say for each step here. Then press <b>Play</b>.</p>
      <ol className="lb-steps">
        {steps.map((s) => (
          <li key={s}>
            <div className="lb-step-head">
              <strong>{s === 0 ? 'Start' : `Step ${s}`}</strong>
              <small>{p.counts[s] ?? 0} item{(p.counts[s] ?? 0) === 1 ? '' : 's'}</small>
              <span className="lb-grow" />
              {s > 0 && <button type="button" className="lb-link" onClick={() => p.onSelect(s)}>select</button>}
              <button type="button" className="lb-link" onClick={() => p.onPlay(s)}>play from here</button>
            </div>
            <textarea
              rows={2}
              placeholder={s === 0 ? 'The big idea in one sentence…' : 'What to say at this step…'}
              defaultValue={p.notes[s] ?? ''}
              onBlur={(e) => e.target.value !== (p.notes[s] ?? '') && p.onNote(s, e.target.value)}
            />
          </li>
        ))}
      </ol>
      <button type="button" className="lb-btn" style={{ marginTop: 12 }} onClick={p.onAdd} title="A step that only says something (or only ticks, crosses or flows)">+ Add a step</button>
    </aside>
  );
}

export function HelpPanel({ onClose, onShortcuts, auto, hold, onAuto, onHold, textSize, onTextSize }: {
  onClose: () => void; onShortcuts: () => void; auto: boolean; hold: boolean; onAuto: (v: boolean) => void; onHold: (v: boolean) => void;
  textSize: TextSize; onTextSize: (v: TextSize) => void;
}) {
  const { hint } = useKeys();
  const rows: [string, string][] = [
    [`Boards and lessons${hint('boards')}`, 'a file tree on the left: folders (drag boards onto them), find, arrow keys; opening a board never reorders the list'],
    ['Draw with the pen (P), then pause a moment before letting go', 'a ring buzzes, and the stroke snaps into a perfect circle, ellipse, rectangle, square, triangle, diamond or line'],
    ['Double-click a stroke', 'perfect it afterwards'],
    ['Draw a line from one shape to another', 'they get an arrow that stays attached when you move them'],
    ['Hold C for a second', 'the word or line you just wrote (or the writing under the mouse) becomes neat, correctly spelled text (needs internet)'],
    [`Select handwriting → Aa To text${hint('text')}`, 'the same for exactly what you selected; other readings are offered in the bar'],
    ['/ (or ＋ Blocks)', 'type array 3 1 4, list 1 2 3, tree 8 3 10 1 6, heap, stack, queue, graph A-B B->C, matrix, grid 3x4, hash 7'],
    [`Select boxes → ⊞ Tidy${hint('tidy')}`, 'lines them up in rows and columns, evenly spaced; their arrows follow'],
    [`Clean up${hint('clean')}`, 'every rough shape on the board becomes perfect at once (letters are left alone)'],
    [`Highlighter${hint('highlight')}`, 'a wide see-through marker; again for the pen'],
    [`Select handwriting → Straighten${hint('straighten')}`, 'keeps your handwriting, lines it up level and smooths it'],
    [`Select an arrow → Flow${hint('flow')}`, 'a glowing dot travels along it (and on through connected arrows); pick Dot, Stream, Comet, Ants or Wave and a colour'],
    ['🎨 Style', 'restyle the whole board: Sketch, Chalkboard, Clean, Marker, Blueprint or Notebook'],
    [`Select things → Next step${hint('step')}`, 'they appear one step later in Play'],
    [`Select a box → Quiz${hint('quiz')}`, 'in Play it is hidden under a card until clicked'],
    [`Play${hint('play')}`, '→ / Space next, ← back, S spotlight, Esc close'],
    ['K', 'laser pointer — point at things while explaining'],
    ['Ctrl/⌘ + Z', 'undo (a perfected shape goes back to your ink)'],
    ['Scroll / pinch, or Ctrl/⌘ + scroll', 'move around and zoom; Space + drag pans'],
  ];
  return (
    <aside className="lb-panel right" aria-label="Help">
      <header>
        <h2>How it works</h2>
        <button type="button" className="lb-x" onClick={onClose} aria-label="Close">×</button>
      </header>
      <button type="button" className="lb-btn" style={{ marginBottom: 12 }} onClick={onShortcuts}>⌨ Change keyboard shortcuts{hint('keys')}</button>
      <dl className="lb-help">
        {rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>
      <h3>Smart ink</h3>
      <label className="lb-check"><input type="checkbox" checked={hold} onChange={(e) => onHold(e.target.checked)} /> Hold still to perfect a shape</label>
      <label className="lb-check"><input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} /> Perfect every shape automatically (off keeps letters like O and l as you wrote them)</label>
      <label className="lb-field" style={{ marginTop: 6 }}>
        <span>Neat text size (hold C or Aa To text)</span>
        <select value={textSize} onChange={(e) => onTextSize(e.target.value as TextSize)}>
          {TEXT_SIZES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <p className="lb-hint">Boards are saved in this browser on this computer. Use Boards → Download to keep a copy or share one.</p>
    </aside>
  );
}

export function StylePanel({ current, onPick, onClose, busy }: {
  current: string;
  onPick: (id: string) => void;
  onClose: () => void;
  busy: boolean;
}) {
  return (
    <aside className="lb-panel right" aria-label="Art style">
      <header>
        <h2>Art style</h2>
        <button type="button" className="lb-x" onClick={onClose} aria-label="Close">×</button>
      </header>
      <p className="lb-hint">Restyles the whole board — lines, fills, font, paper and the flowing dots. New drawing follows it. Ctrl/⌘+Z undoes it.</p>
      <div className="lb-styles">
        {STYLES.map((s) => (
          <button key={s.id} type="button" className={`lb-style${s.id === current ? ' on' : ''}`} onClick={() => onPick(s.id)} disabled={busy}>
            <span className="lb-style-preview" style={{ background: s.paper }}>
              <StylePreview s={s} />
            </span>
            <span className="lb-style-name"><strong>{s.name}</strong><small>{s.hint}</small></span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function StylePreview({ s }: { s: (typeof STYLES)[number] }) {
  const id = `rough-${s.id}`;
  const fill = s.dark ? 'rgba(255,255,255,0.10)' : '#eef3fb';
  const pattern = s.fill === 'solid' ? fill : `url(#hatch-${s.id})`;
  return (
    <svg viewBox="0 0 160 74" aria-hidden="true">
      <defs>
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale={s.roughness * 2.2} />
        </filter>
        <pattern id={`hatch-${s.id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={s.ink} strokeOpacity="0.35" strokeWidth="1.2" />
          {s.fill === 'cross-hatch' && <line x1="0" y1="0" x2="6" y2="0" stroke={s.ink} strokeOpacity="0.35" strokeWidth="1.2" />}
        </pattern>
        {s.grid && (
          <pattern id={`grid-${s.id}`} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M10 0 L0 0 0 10" fill="none" stroke={s.ink} strokeOpacity="0.12" strokeWidth="0.6" />
          </pattern>
        )}
      </defs>
      {s.grid && <rect width="160" height="74" fill={`url(#grid-${s.id})`} />}
      <g filter={s.roughness ? `url(#${id})` : undefined} stroke={s.ink} strokeWidth={Math.max(1.2, s.strokeWidth * 0.8)} fill="none" strokeLinecap="round">
        <circle cx="34" cy="37" r="20" fill={pattern} />
        <rect x="96" y="18" width="50" height="38" rx="8" fill={pattern} />
        <path d="M56 37 L92 37 M85 31 L93 37 L85 43" />
      </g>
      <circle cx="74" cy="37" r="4.5" fill={s.flow} />
      <circle cx="74" cy="37" r="8" fill={s.flow} opacity="0.3" />
      <text x="121" y="41" textAnchor="middle" fontSize="13" fill={s.ink} style={{ fontFamily: `"${s.fontName}", cursive` }}>Aa</text>
    </svg>
  );
}
