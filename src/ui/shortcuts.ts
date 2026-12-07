// Keyboard shortcuts you can change (Help → Keyboard shortcuts…). Each is stored as a combo string such as
// "Alt+KeyB" or "Shift+Tab": modifiers in a fixed order, then the key's position (e.code), so ⌥ on a Mac works too.
// Only the shortcuts you changed are saved, so new defaults still reach you.
import { createContext, useContext } from 'react';

export const ACTIONS = [
  { id: 'boards', name: 'Open boards and lessons', key: 'Shift+Tab' },
  { id: 'keys', name: 'Keyboard shortcuts (this list)', key: 'Alt+KeyK' },
  { id: 'play', name: 'Play step by step', key: 'Alt+Enter' },
  { id: 'step', name: 'Make the selection the next step', key: 'Alt+KeyN' },
  { id: 'perfect', name: 'Perfect the selected stroke', key: 'Alt+KeyP' },
  { id: 'text', name: 'Handwriting to neat text', key: 'Alt+KeyW' },
  { id: 'straighten', name: 'Straighten handwriting', key: 'Alt+KeyL' },
  { id: 'flow', name: 'Flowing dots on the selected arrow', key: 'Alt+KeyF' },
  { id: 'quiz', name: 'Quiz card on the selected box', key: 'Alt+KeyQ' },
  { id: 'tidy', name: 'Tidy the selected boxes', key: 'Alt+KeyT' },
  { id: 'clean', name: 'Clean up every rough shape', key: 'Alt+KeyC' },
  { id: 'highlight', name: 'Highlighter on / off', key: 'Alt+KeyH' },
] as const;

export type ActionId = (typeof ACTIONS)[number]['id'];
/** Every action's combo; '' means it has no shortcut. */
export type Bindings = Record<ActionId, string>;

export const DEFAULT_BINDINGS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.key])) as Bindings;
const STORE = 'lb:keys';
const MODS = ['Ctrl', 'Meta', 'Alt', 'Shift'] as const;

export function loadBindings(): Bindings {
  const b = { ...DEFAULT_BINDINGS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, unknown>;
    for (const a of ACTIONS) if (typeof saved[a.id] === 'string') b[a.id] = saved[a.id] as string;
  } catch { /* private mode or bad data: defaults */ }
  return b;
}

export function saveBindings(b: Bindings) {
  const changed = Object.fromEntries(ACTIONS.filter((a) => b[a.id] !== a.key).map((a) => [a.id, b[a.id]]));
  try { localStorage.setItem(STORE, JSON.stringify(changed)); } catch { /* private mode */ }
}

/** The combo a key press makes, or null while only modifier keys are down. */
export function comboFromEvent(e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): string | null {
  if (!e.code || /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$|^(CapsLock|Fn|FnLock|ContextMenu)$/.test(e.code)) return null;
  const on = { Ctrl: e.ctrlKey, Meta: e.metaKey, Alt: e.altKey, Shift: e.shiftKey };
  return [...MODS.filter((m) => on[m]), e.code].join('+');
}

/** Does the combo use Alt, Ctrl or ⌘? Without one, it is a plain key (Shift alone still types letters). */
export const hasModifier = (combo: string) => /(^|\+)(Ctrl|Meta|Alt)\+/.test(combo);

export function actionFor(b: Bindings, combo: string): ActionId | null {
  return ACTIONS.find((a) => b[a.id] === combo)?.id ?? null;
}

/** Give `id` this combo; an action that already had it is left without one (and named, to say so). */
export function assign(b: Bindings, id: ActionId, combo: string): { next: Bindings; took: ActionId | null } {
  const took = combo ? actionFor(b, combo) : null;
  const next = { ...b, [id]: combo };
  if (took && took !== id) next[took] = '';
  return { next, took: took === id ? null : took };
}

/** Why a combo cannot be used, or null if it can. */
export function reserved(combo: string): string | null {
  const plain = !/(^|\+)(Ctrl|Meta|Alt|Shift)\+/.test(combo);
  const mod = /(^|\+)(Ctrl|Meta)\+/.test(combo) && !/(^|\+)Alt\+/.test(combo);
  if (plain && combo === 'KeyC') return 'C is for holding to turn writing into text.';
  if (plain && combo === 'Slash') return '/ opens the blocks bar.';
  if (plain && (combo === 'Tab' || combo === 'Escape' || combo === 'Space')) return 'That key is needed for moving around and closing things.';
  if (mod && /\+(KeyZ|KeyY|KeyC|KeyV|KeyX|KeyA|KeyQ|KeyW)$/.test(combo)) return 'That is undo, copy, paste or quit — pick another.';
  return null;
}

const isMac = () => typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '');
const NAMES: Record<string, string> = {
  Enter: 'Enter', Space: 'Space', Escape: 'Esc', Backspace: 'Backspace', Delete: 'Delete', Tab: 'Tab',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', Backslash: '\\', Comma: ',', Period: '.',
  Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
};

/** How a combo reads: "⌥B" or "⇧Tab" on a Mac, "Alt+B" or "Shift+Tab" elsewhere; '' when there is none. */
export function formatCombo(combo: string, mac = isMac()): string {
  if (!combo) return '';
  const parts = combo.split('+');
  const code = parts.pop()!;
  const key = NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
  if (mac) {
    const sym: Record<string, string> = { Ctrl: '⌃', Meta: '⌘', Alt: '⌥', Shift: '⇧' };
    return parts.map((m) => sym[m]).join('') + key;
  }
  return [...parts.map((m) => (m === 'Meta' ? 'Win' : m)), key].join('+');
}

/** The current shortcuts, for showing them in titles and help text. */
export const KeysContext = createContext<Bindings>(DEFAULT_BINDINGS);
export function useKeys() {
  const b = useContext(KeysContext);
  return {
    label: (id: ActionId) => formatCombo(b[id]),
    /** " (⌥B)" to put after a name, or '' when it has no shortcut. */
    hint: (id: ActionId) => (b[id] ? ` (${formatCombo(b[id])})` : ''),
  };
}
