// Communicative intents: route every concept by WHAT IT MUST SHOW before choosing a flavor.
// Used by the engine (inferring a missing intent, suggesting swaps) and by the skill builder (catalog by intent).

import type { Intent } from './types';

export const INTENTS: { id: Intent; ask: string; signal: string }[] = [
  { id: 'change-over-time', ask: 'How did it move across time or iterations?', signal: 'years, versions, iterations, before/after a change' },
  { id: 'ranking', ask: 'Who is ahead, and did the order change?', signal: 'top-N, leaderboard, rank shifts' },
  { id: 'magnitude', ask: 'How big is each one compared with the others?', signal: 'counts, sizes, costs, latencies' },
  { id: 'deviation', ask: 'How far from a baseline, target or zero?', signal: 'vs target, gain/loss, error, delta' },
  { id: 'correlation', ask: 'Do two measures move together?', signal: 'x vs y, trade-off curve, relationship' },
  { id: 'distribution', ask: 'How are the values spread? Where is the bulk, where are the outliers?', signal: 'samples, timings, scores, variance' },
  { id: 'part-to-whole', ask: 'What is it made of, in proportion?', signal: 'shares, budget split, composition' },
  { id: 'flow', ask: 'Where does a quantity go from A to B?', signal: 'traffic, money, energy, users moving between states' },
  { id: 'causal-loop', ask: 'What reinforces or balances itself?', signal: 'feedback, vicious/virtuous cycle, second-order effects' },
  { id: 'process', ask: 'What happens, in what order, by whom?', signal: 'pipeline, request path, procedure, algorithm steps' },
  { id: 'state', ask: 'Which states exist, and what moves it between them?', signal: 'lifecycle, protocol, status transitions' },
  { id: 'hierarchy', ask: 'What contains or owns what?', signal: 'tree, taxonomy, file system, org, breakdown' },
  { id: 'network', ask: 'What connects to or depends on what?', signal: 'dependencies, topology, relationships, imports' },
  { id: 'trade-off', ask: 'What do you gain and give up?', signal: 'pros/cons, forces, tension between two goods' },
  { id: 'positioning', ask: 'Where does each option sit on the dimensions that matter?', signal: '2×2, spectrum, landscape of options' },
  { id: 'comparison', ask: 'How do these options differ, side by side?', signal: 'X vs Y, feature matrix, old vs new' },
  { id: 'anatomy', ask: 'What are the parts of this one thing, and what does each do?', signal: 'syntax, formula, structure, components' },
  { id: 'chronology', ask: 'When did each thing happen, and how long did it last?', signal: 'history, schedule, phases, eras' },
  { id: 'scale', ask: 'How big is this compared with things I already know?', signal: 'orders of magnitude, layers of abstraction' },
  { id: 'recall', ask: 'Can the learner retrieve it without looking?', signal: 'flashcards, quiz, fill-in, ordering' },
  { id: 'exploration', ask: 'What happens if a parameter changes?', signal: 'formula, model, simulation, what-if' },
  { id: 'definition', ask: 'What exactly does this term mean, and what is the one takeaway?', signal: 'term, definition, key idea, quote' },
];

export const INTENT_IDS = new Set<string>(INTENTS.map((i) => i.id));
