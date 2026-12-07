// Per-block interaction state (flashcard progress, checklist ticks, quiz answers) kept in this browser.
// Best-effort: private mode or blocked storage just means the state lasts until the page closes.

import { useCallback, useState } from 'react';

const KEY = (k: string) => `lbx:${k}`;

export function useBlockState<T>(key: string | undefined, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => {
    if (!key) return init;
    try { const s = localStorage.getItem(KEY(key)); return s ? (JSON.parse(s) as T) : init; } catch { return init; }
  });
  const set = useCallback((next: T | ((p: T) => T)) => {
    setV((prev) => {
      const val = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      if (key) { try { localStorage.setItem(KEY(key), JSON.stringify(val)); } catch { /* storage blocked */ } }
      return val;
    });
  }, [key]);
  return [v, set];
}
