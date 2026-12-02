// Ingest: pasted LLM text → LessonDoc. Never all-or-nothing:
//   extract (fence / outermost braces) → repair (jsonrepair) → normalize (aliases, flattened data)
//   → resolve flavor (aliases, typo distance, intent) → validate + coerce data per shape → lint (no-repeat, anti-slop).
// A block that still fails becomes a `broken` block (an error card with its raw JSON); the rest render.

import { jsonrepair } from 'jsonrepair';
import { FLAVOR_BY_ID, FLAVORS, resolveFlavor, siblings } from './flavors';
import { INTENT_IDS } from './intents';
import { arr, describeShape, obj, opt, str, validateShape } from './shapes';
import { PAYLOAD_VERSION, type Block, type Flavor, type GlossaryEntry, type Intent, type Issue, type LessonDoc } from './types';

export type IngestResult = { doc: LessonDoc | null; issues: Issue[]; repaired: boolean };

const META = new Set(['id', 'flavor', 'intent', 'title', 'takeaway', 'note', 'data', 'type', 'kind', 'visual', 'template', 'chart', 'flavour', 'heading', 'insight', 'caption', 'family', 'group',
  'glossary', 'terms', 'keyTerms', 'key_terms', 'dictionary', 'deepDive', 'deep_dive', 'deepdive', 'details', 'more']);

const GLOSSARY_ENTRY = obj({ term: str(60), meaning: str(300), intuition: opt(str(300)) }, {
  term: ['word', 'name', 'key', 'concept'],
  meaning: ['definition', 'def', 'what', 'means', 'explanation'],
  intuition: ['analogy', 'picture', 'why', 'example', 'mentalModel', 'mental_model'],
});

/** A glossary list, leniently: bad entries are dropped with a warning (never breaking the block), duplicates merged. */
export function readGlossary(raw: unknown, issues: Issue[], block: number | undefined, max: number): GlossaryEntry[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  // { "TCP": "meaning…" } is a common shorthand.
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    if (!('term' in o)) raw = Object.entries(o).map(([term, v]) => (v && typeof v === 'object' ? { term, ...(v as object) } : { term, meaning: v }));
  }
  const local: Issue[] = [];
  const list = arr(GLOSSARY_ENTRY, 0, 40)(raw, 'glossary', { issues: local, block }) ?? [];
  for (const x of local) if (x.level === 'error') issues.push({ ...x, level: 'warn', msg: `Glossary entry skipped: ${x.msg}` });
  const seen = new Set<string>();
  const out = list.filter((g) => g.term && g.meaning && !seen.has(g.term.toLowerCase()) && seen.add(g.term.toLowerCase()));
  if (out.length > max) issues.push({ level: 'warn', block, msg: `Kept the first ${max} of ${out.length} glossary terms`, hint: 'Define only the 2–4 terms a learner would actually stumble on.' });
  return out.length ? out.slice(0, max) : undefined;
}

/** Pull the payload text out of a chat answer: a ```learning-board fence, any fence holding "blocks", or the outermost braces. */
export function extract(raw: string): string {
  const text = raw.replace(/^﻿/, '').replace(/[​-‍⁠]/g, '');
  const fences = [...text.matchAll(/```[ \t]*([\w-]*)[^\n]*\n([\s\S]*?)(?:```|$)/g)];
  const lb = fences.find((m) => /^(learning-?board|lb|lesson)$/i.test(m[1]));
  if (lb) return lb[2].trim();
  const withBlocks = fences.find((m) => /"?blocks"?\s*:/.test(m[2]));
  if (withBlocks) return withBlocks[2].trim();
  const a = text.search(/[{[]/);
  if (a < 0) return text.trim();
  const open = text[a], close = open === '{' ? '}' : ']';
  const b = text.lastIndexOf(close);
  return (b > a ? text.slice(a, b + 1) : text.slice(a)).trim();
}

/** Parse leniently. Returns the value and whether a repair was needed. */
export function parseLenient(src: string, issues: Issue[]): { value: unknown; repaired: boolean } | null {
  try { return { value: JSON.parse(src), repaired: false }; } catch (first) {
    try {
      const fixed = jsonrepair(src);
      const value = JSON.parse(fixed);
      issues.push({ level: 'fix', msg: `Repaired malformed JSON (${describeJsonError(first as Error, src)})` });
      return { value, repaired: true };
    } catch (e) {
      issues.push({
        level: 'error',
        msg: `This is not readable JSON: ${describeJsonError(e as Error, src)}`,
        hint: 'Paste the whole ```learning-board block from the AI answer. If it was cut off, ask it to "continue the JSON" and paste both parts together.',
      });
      return null;
    }
  }
}

function describeJsonError(e: Error, src: string) {
  const m = /position (\d+)/i.exec(e.message) ?? /at (\d+)/.exec(e.message);
  if (!m) return e.message.replace(/^.*?:\s*/, '').slice(0, 120);
  const pos = Number(m[1]);
  const line = src.slice(0, pos).split('\n').length;
  const snippet = src.slice(Math.max(0, pos - 24), pos + 24).replace(/\s+/g, ' ');
  return `near line ${line}: …${snippet}…`;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const pick = (o: Record<string, unknown>, keys: string[]) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };
const text = (v: unknown, max: number) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) || undefined : undefined);

/** The whole pipeline. */
export function ingest(raw: string): IngestResult {
  const issues: Issue[] = [];
  if (!raw.trim()) return { doc: null, issues: [{ level: 'error', msg: 'Nothing pasted yet.' }], repaired: false };
  const parsed = parseLenient(extract(raw), issues);
  if (!parsed) return { doc: null, issues, repaired: false };
  let top = parsed.value;
  if (Array.isArray(top)) { top = { blocks: top }; issues.push({ level: 'fix', msg: 'Read a bare list as the lesson\'s blocks' }); }
  if (!isObj(top)) return { doc: null, issues: [...issues, { level: 'error', msg: 'Expected a JSON object with "title" and "blocks".' }], repaired: parsed.repaired };
  // Some models wrap it: { "learningBoard": { … } } or { "lesson": { … } }.
  const inner = pick(top, ['learningBoard', 'learning_board', 'lesson', 'board', 'payload']);
  if (isObj(inner) && !top.blocks) { top = inner; issues.push({ level: 'fix', msg: 'Unwrapped the lesson object' }); }
  const t = top as Record<string, unknown>;

  if (t.lb === undefined) issues.push({ level: 'fix', msg: `No "lb" version: read as version ${PAYLOAD_VERSION}` });
  else if (Number(t.lb) > PAYLOAD_VERSION) issues.push({ level: 'warn', msg: `Payload is version ${t.lb}; this app reads version ${PAYLOAD_VERSION}. Newer fields are ignored.` });

  const rawBlocks = pick(t, ['blocks', 'sections', 'visuals', 'items', 'cards']);
  if (!Array.isArray(rawBlocks) || !rawBlocks.length) return { doc: null, issues: [...issues, { level: 'error', msg: 'No "blocks" list found.', hint: 'The payload needs "blocks": [ { "flavor": …, "data": … }, … ].' }], repaired: parsed.repaired };

  const usedIds = new Set<string>();
  const blocks: Block[] = rawBlocks.slice(0, 24).map((rb, i) => normalizeBlock(rb, i, issues, usedIds));
  if (rawBlocks.length > 24) issues.push({ level: 'warn', msg: `Kept the first 24 of ${rawBlocks.length} blocks` });

  const title = text(pick(t, ['title', 'topic', 'name', 'heading']), 120) ?? blocks.find((b) => b.title)?.title ?? 'Untitled lesson';
  const doc: LessonDoc = {
    lb: PAYLOAD_VERSION,
    title,
    thesis: text(pick(t, ['thesis', 'summary', 'oneLine', 'tldr', 'answer', 'subtitle']), 400),
    source: text(pick(t, ['source', 'model', 'by']), 60),
    glossary: readGlossary(pick(t, ['glossary', 'terms', 'keyTerms', 'key_terms', 'dictionary']), issues, undefined, 30),
    blocks,
  };
  issues.push(...lint(doc));
  return { doc, issues, repaired: parsed.repaired };
}

function normalizeBlock(rb: unknown, i: number, issues: Issue[], usedIds: Set<string>): Block {
  const id = uniqueId(isObj(rb) ? text(rb.id, 40) : undefined, i, usedIds);
  if (!isObj(rb)) {
    issues.push({ level: 'error', block: i, msg: `Block ${i + 1} is not an object` });
    return { id, flavor: '', data: null, broken: 'not an object', raw: rb };
  }
  const rawFlavor = text(pick(rb, ['flavor', 'flavour', 'type', 'kind', 'visual', 'template', 'chart']), 60);
  let intent = text(rb.intent, 40)?.toLowerCase().replace(/[\s_]+/g, '-') as Intent | undefined;
  if (intent && !INTENT_IDS.has(intent)) { issues.push({ level: 'warn', block: i, msg: `Unknown intent "${intent}" ignored` }); intent = undefined; }

  const base = {
    id,
    intent,
    title: text(pick(rb, ['title', 'heading']), 140),
    takeaway: text(pick(rb, ['takeaway', 'insight', 'caption']), 240),
    note: text(rb.note, 600),
    deepDive: text(pick(rb, ['deepDive', 'deep_dive', 'deepdive', 'details', 'more']), 2000),
    glossary: readGlossary(pick(rb, ['glossary', 'terms', 'keyTerms', 'key_terms', 'dictionary']), issues, i, 8),
  };
  if (!rawFlavor) {
    issues.push({ level: 'error', block: i, msg: `Block ${i + 1} has no "flavor"`, hint: 'Every block needs a flavor id from the catalog, e.g. "slopegraph".' });
    return { ...base, flavor: '', data: null, broken: 'no flavor', raw: rb };
  }
  const { flavor, guessed } = resolveFlavor(rawFlavor, intent);
  if (!flavor) {
    const near = intent ? FLAVORS.filter((f) => f.intents.includes(intent!)).slice(0, 5).map((f) => f.id) : [];
    issues.push({ level: 'error', block: i, msg: `Unknown flavor "${rawFlavor}"`, hint: near.length ? `Flavors for "${intent}": ${near.join(', ')}` : 'See the flavor catalog in LEARNING_BOARD_SKILL.md.', suggest: near });
    return { ...base, flavor: rawFlavor, data: null, broken: `unknown flavor "${rawFlavor}"`, raw: rb };
  }
  if (guessed) issues.push({ level: 'fix', block: i, msg: `Read flavor "${rawFlavor}" as "${flavor.id}"` });
  if (!intent) { intent = flavor.intents[0]; }
  else if (!flavor.intents.includes(intent)) {
    const better = FLAVORS.filter((f) => f.intents.includes(intent!) && f.shape === flavor.shape).map((f) => f.id).slice(0, 4);
    issues.push({ level: 'warn', block: i, msg: `"${flavor.id}" is not usually used for "${intent}"`, hint: better.length ? `Same data fits: ${better.join(', ')}` : undefined, suggest: better });
  }

  // Data: under "data", or flattened onto the block itself (a common LLM slip).
  let data = pick(rb, ['data', 'props', 'content', 'payload', 'spec']);
  if (data === undefined) {
    const rest = Object.fromEntries(Object.entries(rb).filter(([k]) => !META.has(k)));
    if (Object.keys(rest).length) { data = rest; issues.push({ level: 'fix', block: i, msg: 'Read the block\'s own fields as its data' }); }
  }
  const before = issues.length;
  const ok = validateShape(flavor.shape, data, { issues, block: i });
  if (ok === undefined) {
    const errs = issues.slice(before).filter((x) => x.level === 'error');
    if (!errs.some((e) => e.hint)) errs[0] && (errs[0].hint = `"${flavor.id}" expects data ${describeShape(flavor.shape)}`);
    return { ...base, intent, flavor: flavor.id, data: null, broken: errs[0]?.msg ?? 'invalid data', raw: rb };
  }
  return { ...base, intent, flavor: flavor.id, data: ok };
}

function uniqueId(want: string | undefined, i: number, used: Set<string>) {
  let id = (want ?? `b${i + 1}`).replace(/[^\w-]/g, '-').slice(0, 40) || `b${i + 1}`;
  for (let n = 2; used.has(id); n++) id = `${want ?? `b${i + 1}`}-${n}`;
  used.add(id);
  return id;
}

// ── Lint: diversity and anti-slop rules (the same rules the skill file states) ──────────────────────────
const PROSE = new Set(['definition', 'quote', 'callout', 'figures', 'accordion']);

export function lint(doc: LessonDoc): Issue[] {
  const out: Issue[] = [];
  const fl = doc.blocks.map((b) => (b.broken ? undefined : FLAVOR_BY_ID.get(b.flavor)));
  // 1. No two consecutive blocks share a visual family.
  for (let i = 1; i < fl.length; i++) {
    const a = fl[i - 1], b = fl[i];
    if (!a || !b || a.family !== b.family) continue;
    const avoid = [a.family, fl[i + 1]?.family].filter(Boolean) as string[];
    const swap = siblings(b, avoid).map((f) => f.id).slice(0, 4);
    out.push({
      level: 'warn', block: i,
      msg: `Blocks ${i} and ${i + 1} are both "${a.family}" visuals (${a.id} → ${b.id})`,
      hint: swap.length ? `Swap block ${i + 1} to ${swap.join(', ')} (same data), or reorder.` : 'Reorder the blocks, or pick a flavor from another family.',
      suggest: swap,
    });
  }
  // 2. Every block proves something.
  doc.blocks.forEach((b, i) => {
    if (b.broken) return;
    if (!b.takeaway) out.push({ level: 'warn', block: i, msg: `Block ${i + 1} has no takeaway`, hint: 'One sentence: what should the learner conclude from this visual?' });
    else if (b.title && overlap(b.title, b.takeaway) > 0.8) out.push({ level: 'warn', block: i, msg: `Block ${i + 1}'s takeaway just repeats its title`, hint: 'State the insight, not the topic.' });
    if (b.note && b.note.length > 280) out.push({ level: 'warn', block: i, msg: `Block ${i + 1}'s note is long (${b.note.length} characters)`, hint: 'Keep notes to two sentences; let the visual carry it.' });
  });
  // 3. Board-level slop.
  const ok = fl.filter(Boolean) as Flavor[];
  const prose = ok.filter((f) => PROSE.has(f.family)).length;
  if (ok.length >= 4 && prose / ok.length > 0.4) out.push({ level: 'warn', msg: `${prose} of ${ok.length} blocks are text cards`, hint: 'Show the mechanism: swap some for a diagram, chart or interactive block.' });
  const counts = new Map<string, number>();
  for (const f of ok) counts.set(f.id, (counts.get(f.id) ?? 0) + 1);
  for (const [id, n] of counts) if (n > 2) out.push({ level: 'warn', msg: `"${id}" is used ${n} times`, hint: 'Vary the flavors: the same visual three times reads as a template.' });
  const fams = new Set(ok.map((f) => f.family));
  if (ok.length >= 4 && fams.size < 3) out.push({ level: 'warn', msg: `Only ${fams.size} visual famil${fams.size === 1 ? 'y' : 'ies'} across ${ok.length} blocks` });
  if (doc.blocks.length > 12) out.push({ level: 'warn', msg: `${doc.blocks.length} blocks is a lot for one board`, hint: 'Split it into two lessons of 4–8 blocks.' });
  return out;
}

function overlap(a: string, b: string) {
  const w = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const A = w(a), B = w(b);
  if (!B.size) return 0;
  let n = 0;
  for (const x of B) if (A.has(x)) n++;
  return n / B.size;
}

/** Swap a block's flavor (for the "fix" buttons). Data is kept: siblings read the same shape. */
export function swapFlavor(doc: LessonDoc, blockId: string, flavorId: string): LessonDoc {
  return { ...doc, blocks: doc.blocks.map((b) => (b.id === blockId ? { ...b, flavor: flavorId } : b)) };
}

/** The doc back as a clean payload (for "Edit source" and copying). */
export function toPayload(doc: LessonDoc): string {
  return JSON.stringify({
    lb: doc.lb, title: doc.title, thesis: doc.thesis, glossary: doc.glossary,
    blocks: doc.blocks.map((b) => (b.broken ? b.raw : { intent: b.intent, flavor: b.flavor, title: b.title, takeaway: b.takeaway, note: b.note, deepDive: b.deepDive, glossary: b.glossary, data: b.data })),
  }, null, 2);
}
