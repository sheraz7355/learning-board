// The Lesson Engine's contracts. A lesson payload (pasted from Gemini or any LLM) becomes a LessonDoc: a title,
// a thesis and a list of blocks. Each block names a flavor from the registry; the flavor says which data shape
// it reads and which primitive draws it. Everything here is offline and deterministic.

import type { ReactElement } from 'react';

export const PAYLOAD_VERSION = 1;

/** What a block is FOR. Routing starts here, before any flavor is chosen. */
export type Intent =
  | 'change-over-time' | 'ranking' | 'magnitude' | 'deviation' | 'correlation' | 'distribution'
  | 'part-to-whole' | 'flow' | 'causal-loop' | 'process' | 'state' | 'hierarchy' | 'network'
  | 'trade-off' | 'positioning' | 'comparison' | 'anatomy' | 'chronology' | 'scale'
  | 'recall' | 'exploration' | 'definition';

export type Group = 'data' | 'systems' | 'models' | 'interactive';

export type Block = {
  /** Stable id inside the doc (made by the engine when missing). */
  id: string;
  flavor: string;
  intent?: Intent;
  title?: string;
  /** The one insight this block proves. Required by the skill; the engine warns when missing. */
  takeaway?: string;
  /** At most ~2 sentences under the visual. */
  note?: string;
  /** Optional longer explanation, collapsed under "Go deeper". */
  deepDive?: string;
  /** 2–4 non-obvious terms used in this block, highlighted where they appear. */
  glossary?: GlossaryEntry[];
  /** Validated, coerced data for the flavor's shape. */
  data: unknown;
  /** Set when the block could not be validated: rendered as an error card with its raw JSON. */
  broken?: string;
  raw?: unknown;
};

/** A term the learner may not know: what it is (one plain sentence) and a concrete picture of it. */
export type GlossaryEntry = { term: string; meaning: string; intuition?: string };

export type InkColor = 'ink' | 'red' | 'blue' | 'green' | 'yellow';
export type InkStroke = { tool: 'pen' | 'highlighter'; color: InkColor; w: number; pts: number[] };

export type LessonDoc = {
  lb: typeof PAYLOAD_VERSION;
  title: string;
  thesis?: string;
  /** Where it came from (e.g. "gemini"), free text. */
  source?: string;
  /** Terms used across the whole board (highlighted in every block). */
  glossary?: GlossaryEntry[];
  /** Your own drawing over the lesson (pen / highlighter), in lesson-column pixels. Never part of a payload. */
  ink?: InkStroke[];
  blocks: Block[];
};

export type IssueLevel = 'error' | 'warn' | 'fix';
export type Issue = {
  level: IssueLevel;
  /** Block index (0-based) or undefined for the whole payload. */
  block?: number;
  /** JSON-ish path inside the block data, e.g. "data.items[2].value". */
  path?: string;
  msg: string;
  hint?: string;
  /** Flavor ids that would fix it (no-repeat swaps, intent matches). */
  suggest?: string[];
};

/** Theme palette handed to every primitive (plain hex, so an SVG can be exported as a self-contained image). */
export type Palette = {
  dark: boolean;
  surface: string; page: string; ink: string; ink2: string; grid: string; axis: string; ring: string;
  accent: string; muted: string; mutedFill: string;
  cat: string[]; seq: string[]; neg: string; mid: string; pos: string;
  good: string; bad: string; warn: string;
  font: string; mono: string;
};

export type PrimProps<D = any> = {
  data: D;
  params: Record<string, any>;
  pal: Palette;
  /** Available width in px (the SVG viewBox width). */
  width: number;
  /** Static render (export / print): interactive prims show their full content without controls. */
  still?: boolean;
  /** Per-block key for persisted interaction state (flashcard progress, checklist ticks). */
  stateKey?: string;
};

export type Prim = (p: PrimProps) => ReactElement | null;

export type Flavor = {
  id: string;
  name: string;
  group: Group;
  /** Visual family: no two consecutive blocks may share one. */
  family: string;
  intents: Intent[];
  /** Data shape id (shapes.ts). */
  shape: string;
  /** Primitive id (prims/index.ts). */
  prim: string;
  params?: Record<string, unknown>;
  /** One line for the catalog: when to use it. */
  use: string;
  /** Example data in this flavor's shape. Falls back to the shape's example. */
  example?: unknown;
  aliases?: string[];
  /** Static render can be sent to the drawing canvas as an image. */
  html?: boolean;
};
