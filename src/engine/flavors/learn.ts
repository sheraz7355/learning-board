// Interactive & narrative learning blocks, plus the text-first comparison models.

import type { Flavor } from '../types';

export const LEARN_FLAVORS: Flavor[] = [
  // ── Narrative & stepping ───────────────────────────────────────────────────
  {
    id: 'walkthrough', name: 'Step-by-step walkthrough', group: 'interactive', family: 'stepper', intents: ['process'],
    shape: 'steps', prim: 'learn-stepper', params: { mode: 'walk' }, html: true, aliases: ['step-by-step', 'stepper', 'steps'],
    use: 'A procedure the learner should take one step at a time, each step a single idea',
    example: { steps: [
      { title: 'Client sends SYN', body: 'The client picks a random sequence number x and asks to open a connection.' },
      { title: 'Server replies SYN-ACK', body: 'The server acknowledges x+1 and sends its own sequence number y.' },
      { title: 'Client sends ACK', body: 'The client acknowledges y+1. Both sides now agree on where each byte stream starts.' },
      { title: 'Data flows', body: 'Every later segment carries sequence numbers, so lost or reordered bytes can be detected.' },
    ] },
  },
  {
    id: 'worked-example', name: 'Worked example', group: 'interactive', family: 'stepper', intents: ['process', 'recall'],
    shape: 'steps', prim: 'learn-stepper', params: { mode: 'worked' }, html: true, aliases: ['solution', 'worked-solution'],
    use: 'Solving one concrete problem where the learner should try each next step before revealing it',
    example: { steps: [
      { title: 'Set up', body: 'Kadane on [-2, 1, -3, 4, -1, 2, 1, -5, 4]: keep the best sum ending here (cur) and the best seen (best).', code: 'cur = best = nums[0]  # -2' },
      { title: 'Extend or restart', body: 'At each value, either extend the running sum or start fresh — whichever is larger.', code: 'cur = max(x, cur + x)' },
      { title: 'Track the best', body: 'After 4, -1, 2, 1 the running sum reaches 6, the largest so far.', code: 'best = max(best, cur)  # 6' },
      { title: 'Answer', body: 'The maximum subarray is [4, -1, 2, 1] with sum 6, found in one pass: O(n) time, O(1) space.' },
    ] },
  },
  {
    id: 'checklist', name: 'Checklist', group: 'interactive', family: 'checklist', intents: ['process'],
    shape: 'steps', prim: 'learn-checklist', html: true, aliases: ['todo', 'check-list'],
    use: 'Things to verify or practise, ticked off by the learner (progress is kept)',
    example: { steps: [
      { title: 'Initialise the semaphore', body: 'mutex = 1, empty = N, full = 0' },
      { title: 'Producer waits on empty before mutex' },
      { title: 'Consumer waits on full before mutex' },
      { title: 'Signal in the opposite order', body: 'release mutex, then signal full / empty' },
      { title: 'Trace one run with N = 2 by hand' },
    ] },
  },
  {
    id: 'accordion', name: 'Progressive-disclosure accordion', group: 'interactive', family: 'accordion', intents: ['definition', 'recall'],
    shape: 'sections', prim: 'learn-accordion', html: true, aliases: ['faq', 'disclosure', 'details'],
    use: 'Layered depth: short questions the learner opens only when they need the detail',
    example: { sections: [
      { title: 'Why does binary search need a sorted array?', body: 'Each comparison throws away half the range. That is only safe if everything left of mid is smaller and everything right of it is larger.' },
      { title: 'Why lo + (hi - lo) / 2 instead of (lo + hi) / 2?', body: 'lo + hi can overflow a 32-bit int when both are large. The subtraction form stays in range.' },
      { title: 'When does the loop stop?', body: 'When lo > hi: the range is empty and the target is not present. With while (lo <= hi) every index is checked once at most.' },
    ] },
  },
  {
    id: 'trace-table', name: 'Trace table', group: 'interactive', family: 'trace', intents: ['process', 'recall'],
    shape: 'table', prim: 'learn-trace', html: true, aliases: ['dry-run', 'trace', 'variable-trace'],
    use: 'Variable values per loop iteration, revealed row by row so the learner predicts each one',
    example: {
      columns: ['i', 'x', 'cur', 'best'],
      rows: [
        { label: 'start', cells: ['0', '-2', '-2', '-2'] },
        { label: 'step 1', cells: ['1', '1', '1', '1'] },
        { label: 'step 2', cells: ['2', '-3', '-2', '1'] },
        { label: 'step 3', cells: ['3', '4', '4', '4'] },
        { label: 'step 4', cells: ['4', '-1', '3', '4'] },
        { label: 'step 5', cells: ['5', '2', '5', '5'] },
        { label: 'step 6', cells: ['6', '1', '6', '6'] },
      ],
    },
  },
  {
    id: 'array-trace', name: 'Array & pointer trace', group: 'interactive', family: 'array', intents: ['process', 'state'],
    shape: 'arrays', prim: 'learn-array', html: true, aliases: ['two-pointers', 'pointer-trace', 'array-states'],
    use: 'An algorithm moving indexes over an array (two pointers, binary search, sliding window), frame by frame',
    example: { frames: [
      { cells: ['1', '8', '6', '2', '5', '4', '8', '3', '7'], pointers: { L: 0, R: 8 }, note: 'Area = min(1, 7) × 8 = 8. The left wall is shorter, so move L.' },
      { cells: ['1', '8', '6', '2', '5', '4', '8', '3', '7'], pointers: { L: 1, R: 8 }, mark: [1, 8], note: 'Area = min(8, 7) × 7 = 49 — the best so far. Now R is shorter, so move R.' },
      { cells: ['1', '8', '6', '2', '5', '4', '8', '3', '7'], pointers: { L: 1, R: 7 }, note: 'Area = min(8, 3) × 6 = 18. Move R again.' },
      { cells: ['1', '8', '6', '2', '5', '4', '8', '3', '7'], pointers: { L: 1, R: 6 }, note: 'Area = min(8, 8) × 5 = 40. Equal walls: moving either is safe.' },
    ] },
  },

  // ── Recall & practice ──────────────────────────────────────────────────────
  {
    id: 'flashcards', name: 'Flashcards', group: 'interactive', family: 'cards', intents: ['recall', 'definition'],
    shape: 'cards', prim: 'learn-cards', html: true, aliases: ['flash-cards', 'recall-cards'],
    use: 'Terms or facts to memorise by active recall, with a got-it / again tally',
    example: { cards: [
      { front: 'What does a semaphore\'s wait() (P) do?', back: 'Decrements the count; if it drops below zero, the calling process blocks until a signal().' },
      { front: 'Race condition', back: 'The result depends on the timing of concurrent accesses to shared data, at least one of them a write.' },
      { front: 'Critical section', back: 'Code that touches shared data and must not run in two processes at once.' },
      { front: 'Starvation vs deadlock', back: 'Starvation: one process waits forever while others progress. Deadlock: a set of processes all wait on each other.' },
    ] },
  },
  {
    id: 'recall-quiz', name: 'Recall quiz', group: 'interactive', family: 'quiz', intents: ['recall'],
    shape: 'quiz', prim: 'learn-quiz', params: { mode: 'quiz' }, html: true, aliases: ['quiz', 'mcq', 'multiple-choice', 'recall-check'],
    use: 'Check understanding with multiple choice; every answer explains why (answer = 0-based index or choice text)',
    example: { questions: [
      { q: 'Round robin with a quantum of 4 ms: a process needs 10 ms. How many times is it preempted?', choices: ['1', '2', '3', '0'], answer: 1, why: 'It runs 4 + 4 ms and is preempted twice, then finishes in its third turn (2 ms).' },
      { q: 'Which scheduler can starve long jobs?', choices: ['FCFS', 'Round robin', 'Shortest job first', 'None of them'], answer: 'Shortest job first', why: 'If short jobs keep arriving, a long job can wait forever unless aging is added.' },
    ] },
  },
  {
    id: 'predict-reveal', name: 'Predict, then reveal', group: 'interactive', family: 'reveal', intents: ['recall', 'exploration'],
    shape: 'quiz', prim: 'learn-quiz', params: { mode: 'predict' }, html: true, aliases: ['predict', 'prediction', 'guess-first'],
    use: 'One surprising result the learner should commit to a guess about before seeing it',
    example: { questions: [
      { q: 'A ball is dropped and another is thrown horizontally from the same height at the same instant. Which lands first?', choices: ['The dropped ball', 'The thrown ball', 'They land together'], answer: 2, why: 'Horizontal speed does not change vertical motion: both fall with g from rest vertically, so both take √(2h/g).' },
    ] },
  },
  {
    id: 'cloze', name: 'Fill in the blanks', group: 'interactive', family: 'cloze', intents: ['recall', 'definition'],
    shape: 'cloze', prim: 'learn-cloze', html: true, aliases: ['fill-in-the-blanks', 'fill-blanks', 'gap-fill'],
    use: 'Key terms inside a sentence the learner must produce; write blanks as [[answer]] or [[a|b]]',
    example: { text: 'Binary search runs in [[O(log n)|log n|O(logn)]] time because each comparison halves the [[search range|range|interval]]. It only works on a [[sorted]] array.' },
  },
  {
    id: 'ordering-exercise', name: 'Put in order', group: 'interactive', family: 'order', intents: ['process', 'recall', 'chronology'],
    shape: 'order', prim: 'learn-order', html: true, aliases: ['ordering', 'sequence-it', 'sort-the-steps'],
    use: 'A sequence whose order is the lesson; list items in the CORRECT order (the engine shuffles them)',
    example: { prompt: 'Put the steps of a DNS lookup in order.', items: ['Browser checks its own cache', 'OS resolver asks the recursive resolver', 'Recursive resolver asks a root server', 'TLD server points to the domain\'s name server', 'Authoritative server returns the IP address'] },
  },
  {
    id: 'misconception-reality', name: 'Misconception vs reality', group: 'interactive', family: 'myth', intents: ['recall', 'comparison'],
    shape: 'myths', prim: 'learn-myths', html: true, aliases: ['myth-vs-reality', 'myths', 'misconceptions'],
    use: 'A belief learners commonly hold that is wrong, corrected with the reason',
    example: { items: [
      { myth: 'Electrons move through the wire at nearly the speed of light.', truth: 'Their drift speed is about a millimetre per second.', why: 'The signal (the electric field) travels fast; the electrons themselves barely move.' },
      { myth: 'O(log n) is always faster than O(n).', truth: 'Only for large enough n.', why: 'Big-O hides constants: for tiny inputs a linear scan can beat a tree lookup.' },
    ] },
  },
  {
    id: 'spot-the-bug', name: 'Spot the bug', group: 'interactive', family: 'code', intents: ['recall', 'anatomy'],
    shape: 'code', prim: 'learn-code', params: { mode: 'bug' }, html: true, aliases: ['find-the-bug', 'bug-hunt'],
    use: 'Code with one wrong line the learner must find; `bug` = its 1-based line, parts explain it',
    example: {
      lang: 'cpp',
      code: 'int search(vector<int>& a, int t) {\n  int lo = 0, hi = a.size() - 1;\n  while (lo < hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (a[mid] == t) return mid;\n    if (a[mid] < t) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}',
      bug: 3,
      parts: [{ lines: '3', label: 'Off by one', note: 'With lo < hi the loop stops when lo == hi, so the last remaining element is never checked. Use while (lo <= hi).' }],
    },
  },

  // ── Exploration ────────────────────────────────────────────────────────────
  {
    id: 'what-if-sandbox', name: 'What-if sandbox', group: 'interactive', family: 'control', intents: ['exploration'],
    shape: 'sandbox', prim: 'learn-sandbox', html: true, aliases: ['sandbox', 'what-if', 'sliders', 'calculator'],
    use: 'A formula whose behaviour the learner should feel by moving its inputs (arithmetic only, ^ for power)',
    example: {
      formula: 'P * (1 + r / 100) ^ n',
      result: { label: 'Balance', unit: '$', digits: 0 },
      vars: [
        { name: 'P', label: 'Starting amount', min: 100, max: 10000, step: 100, value: 1000, unit: '$' },
        { name: 'r', label: 'Yearly interest', min: 0, max: 15, step: 0.5, value: 7, unit: '%' },
        { name: 'n', label: 'Years', min: 0, max: 40, step: 1, value: 10 },
      ],
    },
  },
  {
    id: 'parameter-sweep', name: 'Parameter sweep', group: 'interactive', family: 'control', intents: ['exploration', 'change-over-time'],
    shape: 'sandbox', prim: 'learn-sandbox', params: { plot: true }, html: true, aliases: ['sweep', 'function-explorer', 'curve-explorer'],
    use: 'How a result changes across the whole range of one input; `plot` names that input',
    example: {
      formula: 'v^2 * sin(2 * a * pi / 180) / 9.8',
      result: { label: 'Range', unit: 'm', digits: 1 },
      vars: [
        { name: 'v', label: 'Launch speed', min: 5, max: 40, step: 1, value: 20, unit: 'm/s' },
        { name: 'a', label: 'Launch angle', min: 0, max: 90, step: 1, value: 30, unit: '°' },
      ],
      plot: 'a',
    },
  },

  // ── Dissection ─────────────────────────────────────────────────────────────
  {
    id: 'code-dissector', name: 'Annotated code dissector', group: 'interactive', family: 'code', intents: ['anatomy', 'process'],
    shape: 'code', prim: 'learn-code', params: { mode: 'dissect' }, html: true, aliases: ['annotated-code', 'code-walkthrough', 'code-annotations'],
    use: 'Explaining real code by its parts; each note points at lines like "3" or "4-6"',
    example: {
      lang: 'python',
      code: 'def max_subarray(nums):\n    cur = best = nums[0]\n    for x in nums[1:]:\n        cur = max(x, cur + x)\n        best = max(best, cur)\n    return best',
      parts: [
        { lines: '2', label: 'Two running values', note: 'cur = best sum ending at this index; best = best sum seen anywhere.' },
        { lines: '4', label: 'Extend or restart', note: 'A negative running sum only hurts, so start a new subarray at x.' },
        { lines: '5', label: 'Remember the peak', note: 'The answer is the largest cur ever seen, not the final one.' },
      ],
    },
  },
  {
    id: 'formula-dissector', name: 'Formula dissector', group: 'interactive', family: 'formula', intents: ['anatomy', 'definition'],
    shape: 'anatomy', prim: 'learn-anatomy', params: { mode: 'formula' }, aliases: ['equation-breakdown', 'formula-anatomy'],
    use: 'A formula whose symbols each need a meaning; `match` is the exact text of each term',
    example: { subject: 'F = G·m₁·m₂ / r²', mono: true, parts: [
      { match: 'F', label: 'Force', note: 'Attraction between the two masses, in newtons.' },
      { match: 'G', label: 'Gravitational constant', note: '6.674 × 10⁻¹¹ N·m²/kg², the same everywhere.' },
      { match: 'm₁·m₂', label: 'Both masses', note: 'Double either mass and the force doubles.' },
      { match: 'r²', label: 'Distance squared', note: 'Double the distance and the force drops to a quarter.' },
    ] },
  },
  {
    id: 'anatomy-callouts', name: 'Anatomy callouts', group: 'models', family: 'callouts', intents: ['anatomy'],
    shape: 'anatomy', prim: 'learn-anatomy', params: { mode: 'callouts' }, aliases: ['side-by-side-anatomy', 'anatomy', 'labelled-parts', 'callouts'],
    use: 'One thing (a URL, a packet, a command, a sentence) whose parts each have a job',
    example: { subject: 'https://shop.example.com:443/cart/items?id=42#reviews', mono: true, parts: [
      { match: 'https', label: 'Scheme', note: 'How to talk: HTTP over TLS.' },
      { match: 'shop.example.com', label: 'Host', note: 'Turned into an IP address by DNS.' },
      { match: '443', label: 'Port', note: 'Which program on that machine; 443 is the HTTPS default.' },
      { match: '/cart/items', label: 'Path', note: 'Which resource on the server.' },
      { match: 'id=42', label: 'Query', note: 'Key-value inputs sent to the server.' },
      { match: 'reviews', label: 'Fragment', note: 'Stays in the browser: where to scroll. Never sent.' },
    ] },
  },

  // ── Figures & text ─────────────────────────────────────────────────────────
  {
    id: 'stat-tiles', name: 'Key-number tiles', group: 'interactive', family: 'figures', intents: ['magnitude', 'scale'],
    shape: 'stats', prim: 'learn-stats', aliases: ['stats', 'big-numbers', 'kpi', 'key-numbers', 'hero-number'],
    use: 'Two to four headline numbers worth remembering, each with context (one item = hero figure)',
    example: { items: [
      { value: '~100 ns', label: 'Main memory read', context: 'about 200× an L1 cache hit' },
      { value: '~16 µs', label: 'SSD random read', context: 'about 160× a memory read' },
      { value: '~150 ms', label: 'Round trip CA → Netherlands', context: 'light in fibre is the limit' },
    ] },
  },
  {
    id: 'definition', name: 'Definition card', group: 'interactive', family: 'definition', intents: ['definition'],
    shape: 'text', prim: 'learn-text', params: { kind: 'definition' }, aliases: ['term', 'glossary-entry', 'define'],
    use: 'A precise term the rest of the lesson depends on, with one concrete example',
    example: { term: 'Amortised O(1)', text: 'An operation that is occasionally expensive but averages to constant time over any long sequence of operations.', example: 'Appending to a dynamic array: a rare resize copies n items, but n cheap appends pay for it.' },
  },
  {
    id: 'pull-quote', name: 'Pull quote', group: 'interactive', family: 'quote', intents: ['definition'],
    shape: 'text', prim: 'learn-text', params: { kind: 'quote' }, aliases: ['quote', 'blockquote'],
    use: 'A short memorable line from a named source that frames the idea (never invented quotes)',
    example: { text: 'Premature optimization is the root of all evil.', cite: 'Donald Knuth, 1974' },
  },
  {
    id: 'callout', name: 'Key-idea callout', group: 'interactive', family: 'callout', intents: ['definition'],
    shape: 'text', prim: 'learn-text', params: { kind: 'callout' }, aliases: ['key-idea', 'takeaway', 'tldr', 'remember'],
    use: 'The single sentence the learner must leave with; once per board at most',
    example: { term: 'Exam tip', text: 'A semaphore is just a counter with two atomic operations: wait() may block, signal() never does.' },
  },

  // ── Comparisons (text-first models) ─────────────────────────────────────────
  {
    id: 'pros-cons', name: 'Pros and cons', group: 'models', family: 'columns', intents: ['trade-off', 'comparison'],
    shape: 'contrast', prim: 'learn-columns', params: { variant: 'pros-cons' }, aliases: ['pros-and-cons', 'advantages-disadvantages'],
    use: 'Arguments for and against ONE option (for two options use comparison-matrix)',
    example: {
      left: { label: 'Linked list: strengths', points: ['O(1) insert and delete at a known node', 'Grows without copying', 'No wasted capacity'] },
      right: { label: 'Linked list: weaknesses', points: ['O(n) to reach the k-th element', 'Poor cache locality: nodes scattered in memory', 'Extra pointer per node'] },
    },
  },
  {
    id: 'before-after', name: 'Before / after', group: 'models', family: 'columns', intents: ['comparison', 'change-over-time'],
    shape: 'contrast', prim: 'learn-columns', params: { variant: 'before-after' }, aliases: ['before-and-after', 'diff', 'then-now', 'old-new'],
    use: 'What changes when a fix, refactor or new idea is applied: the old state then the new',
    example: {
      left: { label: 'Before: nested loops', points: ['Check every pair (i, j)', 'n² comparisons', '10⁵ items → 10¹⁰ steps: too slow'] },
      right: { label: 'After: hash set', points: ['One pass, remember what you have seen', 'n lookups at O(1) each', '10⁵ items → 10⁵ steps'] },
    },
  },
  {
    id: 'comparison-matrix', name: 'Comparison matrix', group: 'models', family: 'table', intents: ['comparison', 'trade-off'],
    shape: 'table', prim: 'learn-table', params: { mode: 'compare' }, html: true, aliases: ['comparison-table', 'feature-matrix', 'versus-table'],
    use: 'Two to five options compared on the same criteria; yes / no / partial become glyphs',
    example: {
      columns: ['FCFS', 'SJF', 'Round robin', 'Priority'],
      highlight: 'Round robin',
      rows: [
        { label: 'Preemptive', cells: ['no', 'optional', 'yes', 'optional'] },
        { label: 'Can starve', cells: ['no', 'yes', 'no', 'yes'] },
        { label: 'Good response time', cells: ['no', 'partial', 'yes', 'partial'] },
        { label: 'Needs burst estimate', cells: ['no', 'yes', 'no', 'no'] },
      ],
    },
  },
  {
    id: 'decision-matrix', name: 'Weighted decision matrix', group: 'models', family: 'table', intents: ['trade-off', 'comparison'],
    shape: 'table', prim: 'learn-table', params: { mode: 'decision' }, html: true, aliases: ['weighted-scoring', 'scoring-matrix', 'decision-table'],
    use: 'Choosing between options by scoring criteria (numbers) × weights; the best total is marked',
    example: {
      columns: ['PostgreSQL', 'MongoDB', 'SQLite'],
      weights: [3, 2, 2, 1],
      rows: [
        { label: 'Joins & integrity', cells: ['5', '2', '4'] },
        { label: 'Scale-out', cells: ['3', '5', '1'] },
        { label: 'Operational ease', cells: ['3', '3', '5'] },
        { label: 'Flexible schema', cells: ['3', '5', '2'] },
      ],
    },
  },
  {
    id: 'analogy-bridge', name: 'Analogy bridge', group: 'models', family: 'bridge', intents: ['comparison', 'definition'],
    shape: 'mapping', prim: 'learn-bridge', aliases: ['analogy', 'mapping', 'is-like'],
    use: 'Explaining a new idea by mapping each part to something familiar, with where the analogy breaks',
    example: {
      left: 'Restaurant', right: 'Web server',
      pairs: [
        { a: 'Customer places an order', b: 'Browser sends an HTTP request' },
        { a: 'Waiter carries it to the kitchen', b: 'Load balancer routes it to a worker' },
        { a: 'Kitchen cooks', b: 'Application code runs and queries the database' },
        { a: 'Plate comes back', b: 'Response with status code and body', note: 'Breaks down here: a server can serve thousands of “customers” at once.' },
      ],
    },
  },
  {
    id: 'four-box', name: 'Four-box (2×2 text grid)', group: 'models', family: 'plane-text', intents: ['positioning', 'comparison'],
    shape: 'quad', prim: 'learn-quad', aliases: ['swot', 'eisenhower', 'two-by-two-text', '2x2-text', 'four-quadrants-text'],
    use: 'Four categories formed by two yes/no questions, each with its own examples; order TL, TR, BL, BR',
    example: {
      y: 'Shared data → more risk', x: 'More processes → more risk',
      quads: [
        { label: 'Shared, single process', points: ['Re-entrancy bugs (signal handlers)', 'Usually safe'] },
        { label: 'Shared, many processes', points: ['Race conditions', 'Needs mutex or semaphore'] },
        { label: 'Private, single process', points: ['No synchronisation needed'] },
        { label: 'Private, many processes', points: ['Message passing', 'No locks, but copying costs'] },
      ],
    },
  },
];
