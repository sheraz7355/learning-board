// Help → Keyboard shortcuts…: click a shortcut, press the new keys. Esc cancels, Backspace removes it.
import { useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ACTIONS, assign, comboFromEvent, DEFAULT_BINDINGS, formatCombo, hasModifier, reserved, type ActionId, type Bindings } from './shortcuts';

const FIXED: [string, string][] = [
  ['/', 'Blocks bar: array, list, tree, stack, queue, graph…'],
  ['Hold C', 'the writing you just wrote becomes neat text'],
  ['Ctrl/⌘ + Z', 'undo'],
];

export function ShortcutsPanel({ keys, onChange, onClose }: { keys: Bindings; onChange: (b: Bindings) => void; onClose: () => void }) {
  const [recording, setRecording] = useState<ActionId | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const nameOf = (id: ActionId) => ACTIONS.find((a) => a.id === id)!.name;

  const onKey = (id: ActionId, e: ReactKeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
    if (plain && e.key === 'Escape') { setRecording(null); setNote(null); return; }
    if (plain && (e.key === 'Backspace' || e.key === 'Delete')) {
      onChange({ ...keys, [id]: '' });
      setRecording(null);
      setNote(`${nameOf(id)} has no shortcut now.`);
      return;
    }
    const combo = comboFromEvent(e.nativeEvent);
    if (!combo) return; // only modifiers so far
    const why = reserved(combo);
    if (why) { setNote(`${formatCombo(combo)} can't be used. ${why}`); return; }
    const { next, took } = assign(keys, id, combo);
    onChange(next);
    setRecording(null);
    const warn = hasModifier(combo) ? '' : ' Without ⌥, Ctrl or ⌘ it takes over that key on the board.';
    setNote(took ? `${formatCombo(combo)} was on “${nameOf(took)}”, which has no shortcut now.${warn}` : warn.trim() || null);
  };

  const changed = ACTIONS.some((a) => keys[a.id] !== a.key);

  return (
    <aside className="lb-panel right" aria-label="Keyboard shortcuts">
      <header>
        <h2>Keyboard shortcuts</h2>
        <button type="button" className="lb-x" onClick={onClose} aria-label="Close">×</button>
      </header>
      <p className="lb-hint">Click a shortcut, then press the keys you want. Esc cancels · Backspace removes it.</p>
      <ul className="lb-keys">
        {ACTIONS.map((a) => (
          <li key={a.id}>
            <span className="lb-keys-name">{a.name}</span>
            {recording === a.id ? (
              <input
                className="lb-key rec"
                readOnly
                autoFocus
                value="Press keys…"
                aria-label={`New shortcut for ${a.name}`}
                onKeyDown={(e) => onKey(a.id, e)}
                onBlur={() => setRecording(null)}
              />
            ) : (
              <button type="button" className={`lb-key${keys[a.id] ? '' : ' none'}`} onClick={() => { setNote(null); setRecording(a.id); }}
                title="Change this shortcut">
                {formatCombo(keys[a.id]) || 'none'}
              </button>
            )}
            <button type="button" className="lb-icon lb-keys-reset" title={`Back to ${formatCombo(a.key)}`} aria-label={`Reset ${a.name}`}
              style={{ visibility: keys[a.id] === a.key ? 'hidden' : 'visible' }}
              onClick={() => { const { next, took } = assign(keys, a.id, a.key); onChange(next); setNote(took ? `“${nameOf(took)}” has no shortcut now.` : null); }}>↺</button>
          </li>
        ))}
      </ul>
      {note && <p className="lb-keys-note" role="status">{note}</p>}
      <button type="button" className="lb-btn" style={{ marginTop: 10 }} disabled={!changed}
        onClick={() => { onChange({ ...DEFAULT_BINDINGS }); setNote('All shortcuts are back to how they started.'); }}>Reset all</button>
      <h3>Always the same</h3>
      <dl className="lb-help">
        {FIXED.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>
    </aside>
  );
}
