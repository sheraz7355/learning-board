import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CaptureUpdateAction, Excalidraw, getSceneVersion, MainMenu, WelcomeScreen } from '@excalidraw/excalidraw';
import type { AppState, BinaryFiles, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import '@excalidraw/excalidraw/index.css';
import type { El } from './board/elements';
import { cleanUpBoard, perfectStrokes, replaceText, straightenStrokes, strokesToText, writingNear, type PerfectResult } from './board/inkActions';
import { tidy } from './board/tidy';
import { buildBlock, layoutFor } from './learn/blocks';
import { CommandBar } from './ui/CommandBar';
import { useSmartInk } from './board/useSmartInk';
import {
  blankBoard, boardFromFile, boardsFromZip, boardsToZip, boardToFile, deleteBoard, download, getBoard, isZip, lastBoardId,
  listBoards, rememberLast, safeName, saveBoard, type Board, type BoardMeta,
} from './board/storage';
import { fetchLesson, fetchLessons, fontsReady, LESSON_PAPER, LESSON_STYLE, lessonToBoard, type LessonRow } from './board/lessons';
import { FlowLayer, flowKindOf, type FlowKind } from './learn/FlowLayer';
import { applyStyle, styleById } from './learn/styles';
import { Player } from './learn/Player';
import { flowsAlways, isCover, lastStep, maxStep, setLearning, stepOf, withAttached } from './learn/steps';
import { HelpPanel, StepsPanel, StylePanel } from './ui/Panels';
import { Explorer, type ZipPick } from './ui/Explorer';
import { loadTree, move, parentOf, placeImported, ROOT, saveTree, type Tree } from './board/tree';
import { SmartBar, type Selection } from './ui/SmartBar';
import { ShortcutsPanel } from './ui/ShortcutsPanel';
import { scaleOf, type TextSize } from './ink/textSize';
import { installColorWheel } from './ui/colorWheel';
import { actionFor, comboFromEvent, formatCombo, hasModifier, KeysContext, loadBindings, saveBindings, type ActionId, type Bindings } from './ui/shortcuts';
import { LessonView } from './engine/view/LessonView';
import { ImportPanel } from './engine/view/ImportPanel';
import { Gallery } from './engine/view/Gallery';
import { toPayload } from './engine/ingest';
import type { Block, LessonDoc } from './engine/types';
import { lessonToCanvas, sendToSketch } from './board/sketch';
import { ThinkingOrb } from 'thinking-orbs';
import { palFor, paletteVars } from './engine/view/render';

/** Pasted text that looks like a lesson payload (so a paste on the board opens Import instead of making a text box). */
const looksLikePayload = (t: string) => /```\s*learning-?board/i.test(t) || (/"blocks"\s*:/.test(t) && /"flavou?r"\s*:/.test(t));
const docDarkPref = () => {
  try { const v = localStorage.getItem('lb:docTheme'); if (v) return v === 'dark'; } catch { /* private mode */ }
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; }
};

type Panel = 'none' | 'steps' | 'help' | 'style' | 'keys';
type Snap = { key: number; x: number; y: number; w: number; h: number };

const pref = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const setPref = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* private mode */ } };

export default function App() {
  const [board, setBoard] = useState<Board | null>(null);
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [panel, setPanel] = useState<Panel>('none');
  const [boards, setBoards] = useState<BoardMeta[]>([]);
  // The last lesson list is kept, so the tree does not shuffle while the server answers.
  const [lessons, setLessonsState] = useState<LessonRow[]>(() => { try { return JSON.parse(localStorage.getItem('lb:lessons') || '[]'); } catch { return []; } });
  const setLessons = useCallback((rows: LessonRow[]) => {
    setLessonsState(rows);
    try { localStorage.setItem('lb:lessons', JSON.stringify(rows.map(({ id, title, error }) => ({ id, title, error })))); } catch { /* private mode */ }
  }, []);
  // Boards on the left (Shift+Tab): a file tree that stays open beside the board.
  const [explorer, setExplorerState] = useState(() => pref('lb:explorer', false));
  const [explorerW, setExplorerW] = useState(() => { try { return Math.min(560, Math.max(220, Number(localStorage.getItem('lb:explorerW')) || 300)); } catch { return 300; } });
  const [focusTick, setFocusTick] = useState(0);
  const [tree, setTreeState] = useState<Tree>(loadTree);
  const [renameKey, setRenameKey] = useState<string | null>(null);
  const setExplorer = useCallback((on: boolean, focus = true) => {
    setExplorerState(on);
    setPref('lb:explorer', on);
    if (on && focus) setFocusTick((n) => n + 1);
  }, []);
  const toggleExplorer = useCallback(() => setExplorerState((on) => { setPref('lb:explorer', !on); if (!on) setFocusTick((n) => n + 1); return !on; }), []);
  const changeTree = useCallback((change: (t: Tree) => Tree) => setTreeState((t) => { const n = change(t); if (n !== t) saveTree(n); return n; }), []);
  const [sel, setSel] = useState<Selection | null>(null);
  const [dark, setDark] = useState(false);
  const [playing, setPlaying] = useState<{ elements: El[]; files: BinaryFiles; step: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [alts, setAlts] = useState<{ textId: string; options: string[] } | null>(null);
  const [auto, setAuto] = useState(() => pref('lb:auto', false));
  const [hold, setHold] = useState(() => pref('lb:hold', true));
  const [textSize, setTextSize] = useState<TextSize>(() => { try { return (localStorage.getItem('lb:textSize') as TextSize) || 'small'; } catch { return 'small'; } });
  const [stepInfo, setStepInfo] = useState<{ last: number; counts: number[] }>({ last: 0, counts: [] });
  const [snaps, setSnaps] = useState<Snap[]>([]);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cHold, setCHold] = useState<{ x: number; y: number; p: number } | null>(null);
  const highlighter = useRef<{ color: string; opacity: number; width: number } | null>(null);
  const [styling, setStyling] = useState(false);
  const [packing, setPacking] = useState(false);
  // Lesson boards (engine/): import panel, flavor gallery, their own light/dark choice and a small toast.
  const [importing, setImporting] = useState<{ text: string } | null>(null);
  const [gallery, setGallery] = useState(false);
  const [docDark, setDocDark] = useState(docDarkPref);
  // The side panels follow whatever the board in front of you uses (canvas theme or lesson theme), not the OS:
  // a dark Mac with a light canvas otherwise gets black toolbar buttons and a black boards list on white paper.
  const uiDark = board?.doc ? docDark : dark;
  useEffect(() => { document.documentElement.dataset.theme = uiDark ? 'dark' : 'light'; }, [uiDark]);
  const [docToast, setDocToast] = useState<{ msg: string; open?: string } | null>(null);
  const [keys, setKeys] = useState<Bindings>(loadBindings);
  const keysRef = useRef(keys);
  keysRef.current = keys;
  const changeKeys = useCallback((b: Bindings) => { setKeys(b); saveBindings(b); }, []);
  // A full colour picker in every colour popover (stroke, background, canvas).
  useEffect(() => installColorWheel(), []);

  const boardRef = useRef<Board | null>(null);
  boardRef.current = board;
  const lastVersion = useRef(-1);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selKey = useRef('');

  // ── Load the last board (or make the first one) ────────────────────────────
  useEffect(() => {
    (async () => {
      const id = lastBoardId();
      let b = id ? await getBoard(id) : null;
      if (!b) {
        const all = await listBoards();
        b = all.length ? await getBoard(all[0].id) : null;
      }
      if (!b) {
        b = { ...blankBoard('My first board'), style: LESSON_STYLE, appState: { viewBackgroundColor: LESSON_PAPER } };
        await saveBoard(b);
      }
      rememberLast(b.id);
      setBoard(b);
      setBoards(await listBoards());
    })();
  }, []);

  // A board bigger than the window opens zoomed out to show all of it (a small one stays at 100%).
  useEffect(() => {
    if (!api) return;
    const t = setTimeout(() => {
      const els = api.getSceneElements();
      if (!els.length) return;
      const st = api.getAppState();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const e of els) {
        minX = Math.min(minX, e.x); minY = Math.min(minY, e.y);
        maxX = Math.max(maxX, e.x + Math.abs(e.width)); maxY = Math.max(maxY, e.y + Math.abs(e.height));
      }
      if ((maxX - minX) * st.zoom.value > st.width * 0.92 || (maxY - minY) * st.zoom.value > st.height * 0.85) {
        api.scrollToContent(els, { fitToViewport: true, viewportZoomFactor: 0.88, animate: false });
      }
    }, 80);
    return () => clearTimeout(t);
  }, [api]);

  // The board's own API on the page (window.lb) — handy from the browser console.
  useEffect(() => { (window as unknown as { lb?: unknown }).lb = api ?? undefined; }, [api]);

  const toast = useCallback((message: string, ms = 1800) => api?.setToast({ message, closable: false, duration: ms }), [api]);

  // ── Saving: a moment after the last change, in this browser ────────────────
  const flushSave = useCallback(async () => {
    const b = boardRef.current;
    if (saveTimer.current && b?.doc) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    // A lesson board saves itself (saveDoc); the canvas API may still be the last drawing board's.
    if (!api || !b || b.doc) return;
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const st = api.getAppState();
    const next: Board = {
      ...b,
      elements: api.getSceneElements() as readonly El[],
      appState: { viewBackgroundColor: st.viewBackgroundColor, gridModeEnabled: st.gridModeEnabled },
      files: api.getFiles(),
      updatedAt: Date.now(),
    };
    boardRef.current = next;
    await saveBoard(next);
  }, [api]);

  const scheduleSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void flushSave(); }, 600);
  }, [flushSave]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden' && saveTimer.current) void flushSave(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); };
  }, [flushSave]);

  // ── Every change on the board: keep this cheap (it runs on every pen move) ──
  const onChange = useCallback((elements: readonly El[], appState: AppState) => {
    const v = getSceneVersion(elements as never) + (appState.viewBackgroundColor === '#ffffff' ? 0 : 1);
    if (lastVersion.current !== -1 && v !== lastVersion.current) scheduleSave();
    if (v !== lastVersion.current) {
      lastVersion.current = v;
      const last = lastStep(elements, boardRef.current?.notes ?? []);
      const counts = Array.from({ length: last + 1 }, () => 0);
      for (const e of elements) if (!(e.type === 'text' && e.containerId)) counts[stepOf(e)]++;
      setStepInfo((s) => (s.last === last && s.counts.join() === counts.join() ? s : { last, counts }));
    }
    const isDark = appState.theme === 'dark';
    setDark((d) => (d === isDark ? d : isDark));
    const ids = Object.keys(appState.selectedElementIds).filter((k) => appState.selectedElementIds[k]);
    const key = ids.join(',') + '|' + v;
    if (key === selKey.current) return;
    selKey.current = key;
    if (!ids.length) { setSel(null); return; }
    const pick = new Set(ids);
    const chosen = elements.filter((e) => pick.has(e.id));
    const steps = new Set(chosen.filter((e) => !(e.type === 'text' && e.containerId)).map(stepOf));
    const arrows = chosen.filter((e) => e.type === 'arrow' || e.type === 'line');
    const shapes = chosen.filter((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'freedraw');
    setSel({
      ids,
      freedraw: chosen.filter((e) => e.type === 'freedraw').length,
      arrows: arrows.length,
      shapes: shapes.length,
      step: steps.size === 1 ? [...steps][0] : steps.size === 0 ? 0 : 'mixed',
      flow: arrows.length > 0 && arrows.every(flowsAlways),
      flowKind: arrows.length ? (new Set(arrows.map(flowKindOf)).size === 1 ? flowKindOf(arrows[0]) : null) : null,
      flowColour: arrows.length && new Set(arrows.map((e) => e.customData?.flowColor ?? '')).size === 1 ? (arrows[0].customData?.flowColor ?? null) : null,
      cover: shapes.length > 0 && shapes.every(isCover),
    });
  }, [scheduleSave]);

  const onPerfected = useCallback((r: PerfectResult) => {
    if (api && r.newIds.length) {
      const st = api.getAppState();
      const z = st.zoom.value;
      const ids = new Set(r.newIds);
      const fresh: Snap[] = api.getSceneElements().filter((e) => ids.has(e.id) && e.type !== 'arrow').map((e) => ({
        key: Math.random(),
        x: (e.x + st.scrollX) * z + st.offsetLeft - 6,
        y: (e.y + st.scrollY) * z + st.offsetTop - 6,
        w: Math.abs(e.width) * z + 12,
        h: Math.abs(e.height) * z + 12,
      }));
      if (fresh.length) {
        setSnaps((s) => [...s, ...fresh]);
        setTimeout(() => setSnaps((s) => s.filter((x) => !fresh.includes(x))), 600);
      }
      try { navigator.vibrate?.([14, 40, 10]); } catch { /* no vibration on this device */ }
    }
    const k = r.kinds[0];
    toast(r.kinds.length > 1 ? `${r.kinds.length} shapes perfected` : k === 'arrow' ? 'Connected ✓  (Ctrl/⌘+Z to undo)' : `${k[0].toUpperCase()}${k.slice(1)} ✓  (Ctrl/⌘+Z to undo)`);
  }, [toast, api]);

  const ink = useSmartInk(api, { hold, auto, onPerfected });

  // ── Actions on the selection ────────────────────────────────────────────────
  const selected = useCallback(() => {
    if (!api) return [] as string[];
    const st = api.getAppState();
    return Object.keys(st.selectedElementIds).filter((k) => st.selectedElementIds[k]);
  }, [api]);

  const doPerfect = useCallback(() => {
    if (!api) return;
    const r = perfectStrokes(api, selected(), { select: true });
    if (r.changed) onPerfected(r);
    else toast('No shape found in that ink — try a closed loop or a straight stroke');
  }, [api, selected, onPerfected, toast]);

  const doText = useCallback(async (ids?: string[]) => {
    if (!api || busy) return;
    setBusy('text');
    try {
      const r = await strokesToText(api, ids ?? selected(), scaleOf(textSize));
      if (r) { setAlts(r.alternatives.length ? { textId: r.textId, options: r.alternatives } : null); toast(`“${r.text}”`); }
    } catch (e) {
      toast(navigator.onLine ? (e instanceof Error ? e.message : 'Could not read it') : 'To text needs internet', 2600);
    } finally {
      setBusy(null);
    }
  }, [api, busy, selected, toast, textSize]);

  // Hold C: the selected handwriting, or the word / line under (or nearest) the mouse, becomes neat text.
  const correctWriting = useCallback(async () => {
    if (!api) return;
    const st = api.getAppState();
    const chosen = Object.keys(st.selectedElementIds).filter((k) => st.selectedElementIds[k]);
    const scene = api.getSceneElements();
    let ids = scene.filter((e) => chosen.includes(e.id) && e.type === 'freedraw').map((e) => e.id);
    if (!ids.length) {
      const ptr = ink.pointer.current;
      ids = writingNear(api, ptr && Date.now() - ptr.at < 60_000 ? ptr : null);
    }
    if (!ids.length) { toast('Write something with the pen first'); return; }
    await doText(ids);
  }, [api, doText, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  const doTidy = useCallback(() => {
    if (!api) return;
    const n = tidy(api, selected());
    toast(n ? `Tidied ${n}  (Ctrl/⌘+Z to undo)` : 'Select two or more boxes to tidy');
  }, [api, selected, toast]);

  const doCleanUp = useCallback(() => {
    if (!api) return;
    const r = cleanUpBoard(api);
    if (r.changed) onPerfected(r);
    toast(r.changed ? `Cleaned up ${r.changed} shape${r.changed === 1 ? '' : 's'}  (Ctrl/⌘+Z to undo)` : 'Nothing rough to clean up');
  }, [api, onPerfected, toast]);

  // Highlighter: a wide, see-through yellow pen; the same key switches back to the pen you had.
  const toggleHighlighter = useCallback(() => {
    if (!api) return;
    const st = api.getAppState();
    if (highlighter.current) {
      const prev = highlighter.current;
      highlighter.current = null;
      api.updateScene({ appState: { currentItemStrokeColor: prev.color, currentItemOpacity: prev.opacity, currentItemStrokeWidth: prev.width } as never });
      toast('Pen');
    } else {
      highlighter.current = { color: st.currentItemStrokeColor, opacity: st.currentItemOpacity, width: st.currentItemStrokeWidth };
      api.updateScene({ appState: { currentItemStrokeColor: '#fab005', currentItemOpacity: 40, currentItemStrokeWidth: 4 } as never });
      const k = formatCombo(keysRef.current.highlight);
      toast(k ? `Highlighter (${k} again for the pen)` : 'Highlighter');
    }
    api.setActiveTool({ type: 'freedraw' });
  }, [api, toast]);

  // "/" bar: a block (array, list, tree, …) or a command (tidy, clean, import).
  const runCommand = useCallback((cmd: string): string | null => {
    const word = cmd.split(/\s+/)[0].toLowerCase();
    if (word === 'import' || word === 'paste' || word === 'lesson') { setImporting({ text: '' }); return null; }
    if (word === 'visuals' || word === 'flavors' || word === 'gallery') { setGallery(true); return null; }
    if (!api) return 'Not ready yet';
    if (word === 'tidy') { doTidy(); return null; }
    if (word === 'clean' || word === 'cleanup') { doCleanUp(); return null; }
    if (word === 'highlight' || word === 'highlighter') { toggleHighlighter(); return null; }
    const layout = layoutFor(cmd);
    if (!layout) return `"${word}" is not a block. Try array, list, tree, heap, stack, queue, graph, matrix, grid or hash.`;
    const st = api.getAppState();
    const z = st.zoom.value;
    const at = { x: -st.scrollX + st.width / 2 / z, y: -st.scrollY + st.height / 2 / z };
    const style = styleById(boardRef.current?.style);
    const els = buildBlock(layout, at, {
      stroke: st.currentItemStrokeColor === '#1e1e1e' ? style.ink : st.currentItemStrokeColor,
      roughness: st.currentItemRoughness, strokeWidth: Math.max(1, Math.min(4, st.currentItemStrokeWidth)),
      font: st.currentItemFontFamily, fill: style.fill === 'solid' ? 'solid' : st.currentItemFillStyle, style,
    });
    api.updateScene({
      elements: [...api.getSceneElementsIncludingDeleted(), ...els],
      appState: { selectedElementIds: Object.fromEntries(els.filter((e) => !(e.type === 'text' && e.containerId)).map((e) => [e.id, true])) as never },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    api.setActiveTool({ type: 'selection' });
    toast(`${word} added  (Ctrl/⌘+Z to undo)`);
    return null;
  }, [api, doTidy, doCleanUp, toggleHighlighter, toast]);

  const doStraighten = useCallback(() => { if (api && straightenStrokes(api, selected())) toast('Straightened'); }, [api, selected, toast]);

  const doFlow = useCallback(() => {
    if (!api) return;
    const ids = selected();
    const els = api.getSceneElements().filter((e) => ids.includes(e.id) && (e.type === 'arrow' || e.type === 'line'));
    if (!els.length) return toast('Select an arrow first');
    const on = !els.every(flowsAlways);
    setLearning(api, els.map((e) => e.id), on ? { flow: true } : { flow: undefined });
    toast(on ? 'Flowing ● →  (pick a kind and colour in the bar)' : 'Flow off');
  }, [api, selected, toast]);

  const doFlowKind = useCallback((k: FlowKind) => {
    if (!api) return;
    const ids = selected();
    const arrows = api.getSceneElements().filter((e) => ids.includes(e.id) && (e.type === 'arrow' || e.type === 'line')).map((e) => e.id);
    setLearning(api, arrows, { flow: true, flowStyle: k });
  }, [api, selected]);

  const doFlowColour = useCallback((c: string) => {
    if (!api) return;
    const ids = selected();
    const arrows = api.getSceneElements().filter((e) => ids.includes(e.id) && (e.type === 'arrow' || e.type === 'line')).map((e) => e.id);
    setLearning(api, arrows, { flow: true, flowColor: c });
  }, [api, selected]);

  const pickStyle = useCallback(async (id: string) => {
    if (!api || !boardRef.current || styling) return;
    setStyling(true);
    try {
      const st = styleById(id);
      await applyStyle(api, st);
      const b = { ...boardRef.current, style: st.id };
      boardRef.current = b;
      setBoard(b);
      await flushSave();
      toast(`${st.name} style  (Ctrl/⌘+Z to undo)`);
    } finally {
      setStyling(false);
    }
  }, [api, styling, flushSave, toast]);

  const doCover = useCallback(() => {
    if (!api) return;
    const ids = selected();
    const els = api.getSceneElements().filter((e) => ids.includes(e.id) && !(e.type === 'text' && e.containerId) && e.type !== 'arrow');
    if (!els.length) return;
    const on = !els.every(isCover);
    setLearning(api, els.map((e) => e.id), { cover: on ? true : undefined });
    toast(on ? 'Hidden under a quiz card in Play' : 'Quiz card removed');
  }, [api, selected, toast]);

  const doStep = useCallback((d: number | 'next' | 'clear') => {
    if (!api) return;
    const scene = api.getSceneElements() as readonly El[];
    const ids = withAttached(scene, selected());
    if (!ids.size) return;
    const chosen = scene.filter((e) => ids.has(e.id));
    const cur = Math.max(0, ...chosen.map(stepOf));
    const target = d === 'clear' ? 0 : d === 'next' ? maxStep(scene) + 1 : Math.max(0, cur + d);
    setLearning(api, ids, { step: target || undefined });
    toast(target ? `Appears at step ${target}` : 'Always visible');
  }, [api, selected, toast]);

  const doMark = useCallback((mark: 'ok' | 'cross') => {
    if (!api) return;
    const ids = selected();
    const els = api.getSceneElements().filter((e) => ids.includes(e.id));
    for (const e of els) {
      const s = stepOf(e);
      if (!s) continue;
      const markAt = { ...(e.customData?.markAt ?? {}) };
      markAt[s] = markAt[s] === mark ? undefined : mark;
      setLearning(api, [e.id], { markAt });
    }
  }, [api, selected]);

  const play = useCallback(async (step?: number) => {
    if (!api) return;
    await flushSave();
    setPanel('none');
    api.setToast(null);
    setPlaying({ elements: api.getSceneElements() as El[], files: api.getFiles(), step: step ?? 0 });
  }, [api, flushSave]);

  // ── Keyboard: the shortcuts in Help → Keyboard shortcuts… (by key position, so ⌥ on a Mac works too) ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (playing || e.isComposing) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const combo = comboFromEvent(e);
      const id = combo && actionFor(keys, combo);
      if (!combo || !id) return;
      // Tab moves between buttons: leave it alone while a button or link has focus.
      if (/(^|\+)Tab$/.test(combo) && t?.closest('button, a[href], [role="button"], [role="menuitem"], [role="radio"]')) return;
      // In the boards tree, plain keys move around the tree (only the boards key still closes it).
      if (!hasModifier(combo) && id !== 'boards' && t?.closest('.lb-explorer')) return;
      // A key without Alt/Ctrl/⌘ must not fire while writing text on the board or with the "/" bar open.
      if (!hasModifier(combo) && (cmdOpen || (api?.getAppState() as unknown as { editingTextElement?: unknown } | undefined)?.editingTextElement)) return;
      const toggle = (p: Panel) => setPanel((cur) => (cur === p ? 'none' : p));
      const run: Record<ActionId, () => void> = {
        boards: toggleExplorer, keys: () => toggle('keys'), play: () => void play(), step: () => doStep('next'),
        perfect: doPerfect, text: () => void doText(), straighten: doStraighten, flow: doFlow, quiz: doCover,
        tidy: doTidy, clean: doCleanUp, highlight: toggleHighlighter,
      };
      e.preventDefault(); e.stopPropagation();
      run[id]();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [keys, api, cmdOpen, doPerfect, doText, doStraighten, doFlow, doCover, doStep, play, playing, doTidy, doCleanUp, toggleHighlighter, toggleExplorer]);

  // "/" opens the block bar; holding C (about a second) turns writing into neat text.
  useEffect(() => {
    const HOLD_C_MS = 1000;
    let t0 = 0, raf = 0, holding = false;
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    };
    const stop = () => { holding = false; cancelAnimationFrame(raf); setCHold(null); };
    const down = (e: KeyboardEvent) => {
      if (playing || cmdOpen || !api || typing(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement | null)?.closest?.('.lb-explorer')) return;
      if ((api.getAppState() as unknown as { editingTextElement?: unknown }).editingTextElement) return;
      if (e.key === '/') { e.preventDefault(); e.stopPropagation(); setCmdOpen(true); return; }
      if (e.code !== 'KeyC' || e.shiftKey) return;
      e.preventDefault(); e.stopPropagation();
      if (holding) return; // key repeat
      holding = true;
      t0 = performance.now();
      const st = api.getAppState();
      const ptr = ink.pointer.current;
      const pos = ptr
        ? { x: (ptr.x + st.scrollX) * st.zoom.value + st.offsetLeft, y: (ptr.y + st.scrollY) * st.zoom.value + st.offsetTop }
        : { x: st.offsetLeft + st.width / 2, y: st.offsetTop + st.height / 2 };
      const tick = () => {
        if (!holding) return;
        const p = Math.min(1, (performance.now() - t0) / HOLD_C_MS);
        setCHold({ ...pos, p });
        if (p >= 1) { stop(); try { navigator.vibrate?.(12); } catch { /* none */ } void correctWriting(); return; }
        raf = requestAnimationFrame(tick);
      };
      tick();
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'KeyC' && holding) { e.preventDefault(); e.stopPropagation(); stop(); } };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); stop(); };
  }, [api, playing, cmdOpen, correctWriting]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Boards ──────────────────────────────────────────────────────────────────
  const refreshLists = useCallback(async () => {
    setBoards(await listBoards());
    setLessons(await fetchLessons());
  }, []);

  useEffect(() => { if (explorer) void refreshLists(); }, [explorer, refreshLists]);

  // New lessons appear in the list while the panel is open (local server only).
  useEffect(() => {
    let es: EventSource | null = null;
    try { es = new EventSource('/events'); } catch { return; }
    es.onmessage = (m) => { try { const d = JSON.parse(m.data); if (d.type === 'lessons' || d.type === 'lesson') void fetchLessons().then(setLessons); } catch { /* ignore */ } };
    es.onerror = () => { es?.close(); };
    return () => es?.close();
  }, [setLessons]);

  const open = useCallback(async (b: Board) => {
    // Save the board you leave only if it has changes waiting: just looking at it must not count as an edit.
    if (saveTimer.current) await flushSave();
    lastVersion.current = -1;
    selKey.current = '';
    setSel(null);
    setAlts(null);
    rememberLast(b.id);
    setBoard(b);
    setBoards(await listBoards());
  }, [flushSave]);

  const openById = useCallback(async (id: string) => { const b = await getBoard(id); if (b) await open(b); }, [open]);
  // A new board goes in the folder you are in (the open board's folder), and the tree asks for its name.
  const newBoard = useCallback(async (folder?: string) => {
    const b = blankBoard();
    await saveBoard(b);
    const cur = boardRef.current;
    const curKey = cur?.lessonId && lessons.some((l) => l.id === cur.lessonId) ? `l:${cur.lessonId}` : `b:${cur?.id}`;
    const where = folder ?? parentOf(tree, curKey, curKey.startsWith('l:') ? tree.lessonsHome : ROOT);
    if (where !== ROOT) changeTree((t) => move(t, [`b:${b.id}`], where));
    await open(b);
    setRenameKey(`b:${b.id}`);
    setExplorer(true, false);
  }, [open, tree, lessons, changeTree, setExplorer]);
  // Rename any board from the tree (the open one, or another).
  const renameBoard = useCallback(async (id: string, name: string) => {
    if (id !== boardRef.current?.id) {
      const b = await getBoard(id);
      if (b) await saveBoard({ ...b, name, updatedAt: Date.now() });
      setBoards(await listBoards());
      return;
    }
    const b = { ...boardRef.current, name };
    boardRef.current = b;
    setBoard(b);
    await flushSave();
    setBoards(await listBoards());
  }, [flushSave]);
  const remove = useCallback(async (id: string) => {
    await deleteBoard(id);
    const rest = await listBoards();
    setBoards(rest);
    if (id === boardRef.current?.id) {
      const next = rest.length ? await getBoard(rest[0].id) : null;
      const b = next ?? blankBoard();
      if (!next) await saveBoard(b);
      lastVersion.current = -1;
      rememberLast(b.id);
      setBoard(b);
    }
  }, []);
  const downloadBoard = useCallback(async () => {
    await flushSave();
    const b = boardRef.current;
    if (b) download(boardToFile(b), `${b.name.replace(/[\\/:*?"<>|]+/g, '-')}.excalidraw`);
  }, [flushSave]);
  const downloadById = useCallback(async (id: string) => {
    if (id === boardRef.current?.id) { await downloadBoard(); return; }
    const b = await getBoard(id);
    if (b) download(boardToFile(b), `${safeName(b.name)}.excalidraw`);
  }, [downloadBoard]);
  // Many boards (and lessons) in one .zip, in their folders, to share or move to another computer.
  const downloadZip = useCallback(async (picks: ZipPick[]) => {
    setPacking(true);
    try {
      await flushSave();
      const picked: Board[] = [];
      const paths: string[][] = [];
      const all = await listBoards();
      let fontsLoaded = false;
      for (const { key, path } of picks) {
        const id = key.slice(2);
        let b: Board | null = null;
        if (key.startsWith('b:')) b = await getBoard(id);
        else if (!picked.some((x) => x.lessonId === id)) {
          // A lesson opened before goes with your edits; one never opened is built from its file.
          const saved = all.find((x) => x.lessonId === id);
          b = saved ? await getBoard(saved.id) : null;
          if (!b) {
            const lesson = await fetchLesson(id);
            if (!fontsLoaded) { await fontsReady(); fontsLoaded = true; }
            const { elements, notes } = lessonToBoard(lesson);
            b = { ...blankBoard(lesson.title || id), elements, notes, lessonId: id, style: LESSON_STYLE, appState: { viewBackgroundColor: LESSON_PAPER } };
          }
        }
        if (b) { picked.push(b); paths.push(path); }
      }
      if (!picked.length) return;
      const day = new Date().toISOString().slice(0, 10);
      const name = picked.length === 1 ? safeName(picked[0].name) : `Learning Board - ${picked.length} boards - ${day}`;
      download(await boardsToZip(picked, paths), `${name}.zip`);
      toast(`Downloaded ${picked.length} board${picked.length === 1 ? '' : 's'} in one .zip`);
    } catch (e) {
      toast(e instanceof Error ? `Could not make the zip: ${e.message}` : 'Could not make the zip');
    } finally {
      setPacking(false);
    }
  }, [flushSave, toast]);

  // Open file…: a board file, several, or a .zip of boards. Everything is added to your boards.
  const importFiles = useCallback(async (files: File[]) => {
    const added: Board[] = [];
    const placed: { key: string; path: string[] }[] = [];
    let bad = 0;
    for (const f of files) {
      try {
        const got = (await isZip(f)) ? await boardsFromZip(f) : [{ board: await boardFromFile(f), path: [] }];
        if (!got.length) bad++;
        for (const { board: b, path } of got) { await saveBoard(b); added.push(b); placed.push({ key: `b:${b.id}`, path }); }
      } catch { bad++; }
    }
    if (!added.length) { toast(files.length > 1 ? 'Those files are not boards' : 'That file is not a board'); return; }
    // Boards from a .zip go back into the folders they were in.
    if (placed.some((x) => x.path.length)) changeTree((t) => placeImported(t, placed));
    await open(added[0]);
    if (added.length > 1) setExplorer(true, false);
    if (added.length > 1 || bad) toast(`Added ${added.length} board${added.length === 1 ? '' : 's'}${bad ? ` (${bad} file${bad === 1 ? '' : 's'} skipped)` : ''}`, 2600);
  }, [open, toast, changeTree, setExplorer]);
  const openLesson = useCallback(async (id: string, rebuild = false) => {
    try {
      if (rebuild) {
        for (const b of (await listBoards()).filter((x) => x.lessonId === id)) await deleteBoard(b.id);
      }
      // A lesson opened before keeps your edits: open that board again.
      const existing = (await listBoards()).find((b) => b.lessonId === id);
      const saved = existing ? await getBoard(existing.id) : null;
      if (saved) { await open(saved); return; }
      const lesson = await fetchLesson(id);
      await fontsReady();
      const { elements, notes } = lessonToBoard(lesson);
      const b: Board = { ...blankBoard(lesson.title || id), elements, notes, lessonId: id, style: LESSON_STYLE, appState: { viewBackgroundColor: LESSON_PAPER } };
      await saveBoard(b);
      await open(b);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not open that lesson');
    }
  }, [open, toast]);

  // ── Lesson boards: made from a pasted payload, saved directly (no canvas) ─────
  const createLesson = useCallback(async (doc: LessonDoc, source: string, mode: 'new' | 'replace') => {
    const cur = boardRef.current;
    setImporting(null);
    if (mode === 'replace' && cur?.doc) {
      const b: Board = { ...cur, doc: { ...doc, ink: cur.doc.ink }, docSource: source, updatedAt: Date.now() };
      boardRef.current = b;
      setBoard(b);
      await saveBoard(b);
      setDocToast({ msg: 'Lesson replaced' });
      return;
    }
    const b: Board = { ...blankBoard(doc.title), doc, docSource: source };
    await saveBoard(b);
    const curKey = cur?.lessonId && lessons.some((l) => l.id === cur.lessonId) ? `l:${cur.lessonId}` : `b:${cur?.id}`;
    const where = parentOf(tree, curKey, curKey.startsWith('l:') ? tree.lessonsHome : ROOT);
    if (where !== ROOT) changeTree((t) => move(t, [`b:${b.id}`], where));
    await open(b);
  }, [open, tree, lessons, changeTree]);

  const saveDoc = useCallback(async (doc: LessonDoc) => {
    const cur = boardRef.current;
    if (!cur?.doc) return;
    const b: Board = { ...cur, doc, updatedAt: Date.now() };
    boardRef.current = b;
    setBoard(b);
    await saveBoard(b);
  }, []);

  const sendBlock = useCallback(async (block: Block) => {
    const cur = boardRef.current;
    if (!cur?.doc) return;
    try {
      const r = await sendToSketch(cur, block);
      if (!r) { setDocToast({ msg: 'This block stays in the lesson view (it is interactive)' }); return; }
      if (r.lesson !== cur) { boardRef.current = { ...r.lesson, doc: cur.doc }; setBoard(boardRef.current); }
      if (r.created) {
        const where = parentOf(tree, `b:${cur.id}`, ROOT);
        if (where !== ROOT) changeTree((t) => move(t, [`b:${r.sketch.id}`], where));
      }
      setBoards(await listBoards());
      setDocToast({ msg: `Added to “${r.sketch.name}”`, open: r.sketch.id });
    } catch (e) {
      setDocToast({ msg: e instanceof Error ? `Could not send it: ${e.message}` : 'Could not send it' });
    }
  }, [tree, changeTree]);

  // "Edit on canvas": the whole lesson on its drawing board, then open it.
  const drawLesson = useCallback(async () => {
    const cur = boardRef.current;
    if (!cur?.doc) return;
    try {
      const r = await lessonToCanvas(cur);
      if (!r) return;
      if (r.created) {
        const where = parentOf(tree, `b:${cur.id}`, ROOT);
        if (where !== ROOT) changeTree((t) => move(t, [`b:${r.sketch.id}`], where));
      }
      setBoards(await listBoards());
      await openById(r.sketch.id);
    } catch (e) {
      setDocToast({ msg: e instanceof Error ? `Could not open it on the canvas: ${e.message}` : 'Could not open it on the canvas' });
    }
  }, [tree, changeTree, openById]);

  // Leaving the canvas for a lesson board: forget the canvas API so nothing writes through it.
  useEffect(() => { if (board?.doc) setApi(null); }, [board?.id, board?.doc]);
  useEffect(() => { if (!docToast) return; const t = setTimeout(() => setDocToast(null), 4200); return () => clearTimeout(t); }, [docToast]);
  // Paste a payload anywhere on a lesson board (outside a text field) → Import, already filled in.
  useEffect(() => {
    if (!board?.doc || importing) return;
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!text.trim()) return;
      e.preventDefault();
      setImporting({ text });
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [board?.doc, importing]);

  const setNote = useCallback((step: number, text: string) => {
    if (!boardRef.current) return;
    const notes = boardRef.current.notes.slice();
    while (notes.length <= step) notes.push('');
    notes[step] = text;
    const b = { ...boardRef.current, notes };
    boardRef.current = b;
    setBoard(b);
    scheduleSave();
  }, [scheduleSave]);

  const selectStep = useCallback((step: number) => {
    if (!api) return;
    const ids = api.getSceneElements().filter((e) => stepOf(e) === step).map((e) => e.id);
    api.updateScene({ appState: { selectedElementIds: Object.fromEntries(ids.map((i) => [i, true])) as never }, captureUpdate: CaptureUpdateAction.NEVER });
  }, [api]);

  const initialData = useMemo(() => board && ({
    elements: board.elements,
    appState: (() => {
      const st = styleById(board.style);
      return {
        ...board.appState,
        currentItemRoughness: st.roughness, currentItemFontFamily: st.font, currentItemStrokeWidth: st.strokeWidth,
        currentItemStrokeColor: st.ink, currentItemFillStyle: st.fill, name: board.name,
      };
    })(),
    files: board.files,
    scrollToContent: true,
  }), [board?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!board || !initialData) return <div className="lb-loading">Learning Board</div>;

  const panelDark = board.doc ? docDark : dark;
  const lessonExtras = (
    <>
      {importing && (
        <ImportPanel
          initial={importing.text}
          dark={panelDark}
          canReplace={!!board.doc}
          onCreate={(doc, source, mode) => void createLesson(doc, source, mode)}
          onClose={() => setImporting(null)}
          onGallery={() => setGallery(true)}
        />
      )}
      {gallery && <Gallery dark={panelDark} onClose={() => setGallery(false)} />}
    </>
  );

  const hint = (id: ActionId) => (keys[id] ? ` (${formatCombo(keys[id])})` : '');

  return (
    <KeysContext.Provider value={keys}>
    <div className={`lb-app${explorer ? ' with-explorer' : ''}`} style={{ ['--lb-explorer-w' as string]: `${explorerW}px` }}>
      <div className="lb-editor">
        {board.doc ? (
          <LessonView
            doc={board.doc}
            boardId={board.id}
            dark={docDark}
            onDoc={(d) => void saveDoc(d)}
            onSend={(b) => void sendBlock(b)}
            topbar={(drawButton) => (
              <>
                <button type="button" className="lbx-btn" onClick={toggleExplorer} aria-pressed={explorer} title={`Your boards and lessons${keys.boards ? ` (${formatCombo(keys.boards)})` : ''}`} style={{ maxWidth: 280 }}>☰ <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{board.name}</span></button>
                <span className="lbx-crumb" />
                {drawButton}
                <button type="button" className="lbx-btn" onClick={() => void drawLesson()} title="Open the whole lesson on a drawing board, with every drawing tool">✎ Edit on canvas</button>
                <button type="button" className="lbx-btn" onClick={() => setImporting({ text: board.docSource ?? toPayload(board.doc!) })} title="See or edit the payload this lesson was made from">Edit source</button>
                <button type="button" className="lbx-btn" onClick={() => setGallery(true)} title="Browse every visual a lesson can use">Visuals</button>
                <button type="button" className="lbx-btn" onClick={() => { setDocDark((d) => { try { localStorage.setItem('lb:docTheme', d ? 'light' : 'dark'); } catch { /* private mode */ } return !d; }); }} aria-label={docDark ? 'Light theme' : 'Dark theme'} title={docDark ? 'Light theme' : 'Dark theme'}>{docDark ? '☀' : '☾'}</button>
                <button type="button" className="lbx-btn primary" onClick={() => setImporting({ text: '' })} title="Paste a lesson from Gemini or any AI">Import lesson</button>
              </>
            )}
          />
        ) : (<>
        <Excalidraw
          key={board.id}
          excalidrawAPI={setApi}
          initialData={initialData as never}
          onChange={onChange as never}
          onPointerUpdate={ink.onPointerUpdate as never}
          onPaste={(data) => {
            if (data.text && looksLikePayload(data.text)) { setImporting({ text: data.text }); return false; }
            return true;
          }}
          renderTopRightUI={() => (
            <div className="lb-top">
              <button type="button" className={`lb-btn${explorer ? ' on' : ''}`} onClick={toggleExplorer} aria-pressed={explorer} title={`Your boards and lessons${hint('boards')}`}>☰ {board.name}</button>
              {board.canvasFor && <button type="button" className="lb-btn" onClick={() => void openById(board.canvasFor!)} title="Back to the lesson this canvas was made from">↩ Lesson</button>}
              <span className="lb-top-sep" aria-hidden="true" />
              <button type="button" className="lb-btn" onClick={() => setCmdOpen(true)} title="Add an array, list, tree, stack, queue, graph… (/)">＋ Blocks</button>
              <button type="button" className="lb-btn" onClick={() => setImporting({ text: '' })} title="Paste a lesson from Gemini or any AI: it becomes a lesson board">⇣ Import lesson</button>
              <span className="lb-top-sep" aria-hidden="true" />
              <button type="button" className="lb-btn" onClick={() => setPanel((p) => (p === 'style' ? 'none' : 'style'))} title="Art style for the whole board">🎨 Style</button>
              <button type="button" className="lb-btn" onClick={() => setPanel((p) => (p === 'steps' ? 'none' : 'steps'))} title="Steps and what to say">Steps{stepInfo.last ? ` (${stepInfo.last})` : ''}</button>
              <span className="lb-top-sep" aria-hidden="true" />
              <button type="button" className="lb-btn primary" onClick={() => void play()} title={`Play step by step${hint('play')}`}>▶ Play</button>
              <button type="button" className="lb-btn" onClick={() => setPanel((p) => (p === 'help' ? 'none' : 'help'))} aria-label="Help">?</button>
            </div>
          )}
        >
          <MainMenu>
            <MainMenu.Item onSelect={() => void newBoard()}>New board</MainMenu.Item>
            <MainMenu.Item onSelect={() => setExplorer(true)}>Boards and lessons…</MainMenu.Item>
            <MainMenu.Item onSelect={() => void downloadBoard()}>Download this board</MainMenu.Item>
            <MainMenu.Item onSelect={() => setPanel('keys')}>Keyboard shortcuts…</MainMenu.Item>
            <MainMenu.Separator />
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.DefaultItems.SearchMenu />
            <MainMenu.DefaultItems.ToggleTheme />
            <MainMenu.DefaultItems.ChangeCanvasBackground />
            <MainMenu.DefaultItems.ClearCanvas />
          </MainMenu>
          <WelcomeScreen>
            <WelcomeScreen.Center>
              <WelcomeScreen.Center.Heading>Learning Board</WelcomeScreen.Center.Heading>
              <div className="lb-welcome">
                <p><b>Draw a shape with the pen (P) and pause a moment before letting go</b> — it snaps into a perfect shape.</p>
                <p><b>Draw a line from one shape to another</b> — they get connected.</p>
                <p><b>Select things → Next step</b>, then <b>▶ Play</b> to explain it step by step.</p>
              </div>
            </WelcomeScreen.Center>
            <WelcomeScreen.Hints.ToolbarHint />
            <WelcomeScreen.Hints.HelpHint />
          </WelcomeScreen>
        </Excalidraw>
        <FlowLayer api={api} mode="edit" showBadges={stepInfo.last > 0} flowColour={styleById(board.style).flow} />
        {snaps.map((s) => <div key={s.key} className="lb-snap" style={{ left: s.x, top: s.y, width: s.w, height: s.h }} aria-hidden="true" />)}
        {cHold && (
          <>
            <div className="lb-hold" style={{ left: cHold.x, top: cHold.y, ['--p' as string]: cHold.p }} aria-hidden="true" />
            <div className="lb-hold-label" style={{ left: cHold.x, top: cHold.y }}>keep holding C — correcting</div>
          </>
        )}
        {busy === 'text' && !cHold && <ReadingLabel />}
        {cmdOpen && <CommandBar onRun={runCommand} onClose={() => setCmdOpen(false)} />}
        {ink.ring && <div className="lb-ring" style={{ left: ink.ring.x, top: ink.ring.y }} aria-hidden="true" />}
        {sel && !playing && (
          <SmartBar
            sel={sel}
            busy={busy}
            alternatives={alts?.options ?? []}
            onPerfect={doPerfect}
            onText={() => void doText()}
            onTidy={doTidy}
            onStraighten={doStraighten}
            onFlow={doFlow}
            onFlowKind={doFlowKind}
            onFlowColour={doFlowColour}
            defaultFlowColour={styleById(board.style).flow}
            onCover={doCover}
            onStep={doStep}
            onMark={doMark}
            onAlternative={(v) => { if (api && alts) { replaceText(api, alts.textId, v); setAlts(null); } }}
          />
        )}
        </>)}
        {docToast && (
          <div className="lbx-doc lbx-toast" role="status" style={paletteVars(palFor(board.doc ? docDark : dark))}>
            {docToast.msg}
            {docToast.open && <button type="button" onClick={() => { const id = docToast.open!; setDocToast(null); void openById(id); }}>Open</button>}
          </div>
        )}
        {lessonExtras}
      </div>
      {explorer && (
        <Explorer
          tree={tree}
          onTree={changeTree}
          current={board}
          boards={boards}
          lessons={lessons}
          onOpen={(id) => void openById(id)}
          onOpenLesson={(id) => void openLesson(id)}
          onRebuildLesson={(id) => void openLesson(id, true)}
          onNew={(folder) => void newBoard(folder)}
          onRename={(id, name) => void renameBoard(id, name)}
          onDelete={(id) => void remove(id)}
          onDownloadBoard={(id) => void downloadById(id)}
          onImport={(f) => void importFiles(f)}
          onDownloadZip={(picks) => void downloadZip(picks)}
          packing={packing}
          renameKey={renameKey}
          onRenameStarted={() => setRenameKey(null)}
          focusTick={focusTick}
          onWidth={(w, done) => { setExplorerW(w); if (done) { try { localStorage.setItem('lb:explorerW', String(w)); } catch { /* private mode */ } } }}
          onClose={() => setExplorer(false)}
        />
      )}
      {panel === 'steps' && (
        <StepsPanel
          last={stepInfo.last}
          counts={stepInfo.counts}
          notes={board.notes}
          onNote={setNote}
          onPlay={(s) => void play(s)}
          onSelect={selectStep}
          onAdd={() => { const n = Math.max(stepInfo.last, board.notes.length - 1) + 1; setNote(n, ''); setStepInfo((s) => ({ last: n, counts: [...s.counts, 0] })); }}
          onClose={() => setPanel('none')}
        />
      )}
      {panel === 'style' && (
        <StylePanel current={styleById(board.style).id} busy={styling} onPick={(id) => void pickStyle(id)} onClose={() => setPanel('none')} />
      )}
      {panel === 'help' && (
        <HelpPanel
          onClose={() => setPanel('none')}
          onShortcuts={() => setPanel('keys')}
          auto={auto}
          hold={hold}
          onAuto={(v) => { setAuto(v); setPref('lb:auto', v); }}
          onHold={(v) => { setHold(v); setPref('lb:hold', v); }}
          textSize={textSize}
          onTextSize={(v) => { setTextSize(v); try { localStorage.setItem('lb:textSize', v); } catch { /* private mode */ } }}
        />
      )}
      {panel === 'keys' && <ShortcutsPanel keys={keys} onChange={changeKeys} onClose={() => setPanel('none')} />}
      {playing && (
        <Player
          elements={playing.elements}
          files={playing.files}
          notes={board.notes}
          background={board.appState.viewBackgroundColor ?? '#ffffff'}
          dark={dark}
          flowColour={styleById(board.style).flow}
          startStep={playing.step}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
    </KeysContext.Provider>
  );
}

// Handwriting recognition goes over the network. The label shows at once; the orb joins only if the wait
// reaches 2 s (shorter waits would just flash it). The pill is always light green, so the orb's ink is pinned light.
function ReadingLabel() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 2000); return () => clearTimeout(t); }, []);
  return (
    <div className="lb-hold-label lb-reading" role="status" style={{ left: '50%', top: 70 }}>
      {slow && <ThinkingOrb state="working" size={20} theme="light" aria-hidden="true" />}
      Reading your writing…
    </div>
  );
}
