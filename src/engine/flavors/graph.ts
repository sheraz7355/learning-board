// Systems, flows & architecture flavors (plus a few mental-model diagrams) drawn by the graph primitives.

import type { Flavor } from '../types';

export const GRAPH_FLAVORS: Flavor[] = [
  {
    id: 'state-machine', name: 'State machine', group: 'systems', family: 'nodes', intents: ['state', 'process'], shape: 'graph', prim: 'graph-layered',
    params: { dir: 'LR', variant: 'state' }, aliases: ['fsm', 'state-diagram', 'finite-state-machine'],
    use: 'Something is always in exactly one state and events move it between states (TCP, order status, a parser).',
    example: {
      start: 'closed',
      nodes: [{ id: 'closed', label: 'CLOSED' }, { id: 'syn_sent', label: 'SYN-SENT' }, { id: 'established', label: 'ESTABLISHED' }, { id: 'fin_wait', label: 'FIN-WAIT' }, { id: 'time_wait', label: 'TIME-WAIT', kind: 'final' }],
      edges: [
        { from: 'closed', to: 'syn_sent', label: 'connect() / send SYN' },
        { from: 'syn_sent', to: 'established', label: 'recv SYN+ACK' },
        { from: 'established', to: 'established', label: 'send / recv data' },
        { from: 'established', to: 'fin_wait', label: 'close() / send FIN' },
        { from: 'fin_wait', to: 'time_wait', label: 'recv FIN' },
        { from: 'syn_sent', to: 'closed', label: 'timeout' },
      ],
    },
  },
  {
    id: 'dependency-dag', name: 'Dependency graph', group: 'systems', family: 'nodes', intents: ['network', 'hierarchy', 'process'], shape: 'graph', prim: 'graph-layered',
    params: { dir: 'TB', variant: 'dag' }, aliases: ['dag', 'dependency-graph', 'build-graph'],
    use: 'What must exist or finish before what: build targets, course prerequisites, package imports.',
    example: {
      nodes: [{ id: 'app', label: 'app.js' }, { id: 'router', label: 'router' }, { id: 'auth', label: 'auth' }, { id: 'db', label: 'db client' }, { id: 'jwt', label: 'jsonwebtoken' }, { id: 'pg', label: 'pg' }, { id: 'log', label: 'logger' }],
      edges: [{ from: 'app', to: 'router' }, { from: 'app', to: 'log' }, { from: 'router', to: 'auth' }, { from: 'router', to: 'db' }, { from: 'auth', to: 'jwt' }, { from: 'auth', to: 'db' }, { from: 'db', to: 'pg' }, { from: 'db', to: 'log' }],
    },
  },
  {
    id: 'data-pipeline', name: 'Data pipeline', group: 'systems', family: 'nodes', intents: ['flow', 'process'], shape: 'graph', prim: 'graph-layered',
    params: { dir: 'LR', variant: 'pipeline' }, aliases: ['pipeline', 'etl', 'ci-pipeline'],
    use: 'Data or work moves through stages that each transform it; label edges with what travels between them.',
    example: {
      start: 'test',
      nodes: [
        { id: 'push', label: 'git push', kind: 'source' }, { id: 'build', label: 'Build', note: 'npm ci && vite build', kind: 'transform' },
        { id: 'test', label: 'Test', note: '412 unit tests', kind: 'transform' }, { id: 'registry', label: 'Artifact store', kind: 'store' },
        { id: 'deploy', label: 'Deploy', kind: 'sink' },
      ],
      edges: [{ from: 'push', to: 'build', label: 'commit' }, { from: 'build', to: 'test', label: 'dist/' }, { from: 'test', to: 'registry', label: 'tagged image' }, { from: 'registry', to: 'deploy', label: 'pull v1.4' }],
    },
  },
  {
    id: 'decision-tree', name: 'Decision tree', group: 'systems', family: 'tree', intents: ['process', 'hierarchy'], shape: 'tree', prim: 'graph-tree',
    params: { leafEmph: true, decisions: false }, aliases: ['decision-flow', 'classification-tree'],
    use: 'A choice is made by answering questions in order; branches carry the conditions, leaves the outcomes.',
    example: {
      root: {
        name: 'Which sort?', children: [
          { name: 'Nearly sorted?', edge: 'n < 1M', children: [{ name: 'Insertion sort', edge: 'yes' }, { name: 'Quicksort', edge: 'no' }] },
          { name: 'Fits in RAM?', edge: 'n ≥ 1M', children: [{ name: 'Introsort', edge: 'yes' }, { name: 'External merge sort', edge: 'no' }] },
        ],
      },
    },
  },
  {
    id: 'probability-tree', name: 'Probability tree', group: 'systems', family: 'tree', intents: ['process', 'distribution'], shape: 'tree', prim: 'graph-tree',
    params: { prob: true, dir: 'LR' }, aliases: ['tree-diagram', 'bayes-tree'],
    use: 'Chained chance events: put each branch probability on its edge; leaves show the product along the path.',
    example: {
      root: {
        name: 'Patient', children: [
          { name: 'Has disease', edge: '0.01', children: [{ name: 'Test +', edge: '0.95' }, { name: 'Test −', edge: '0.05' }] },
          { name: 'Healthy', edge: '0.99', children: [{ name: 'Test +', edge: '0.10' }, { name: 'Test −', edge: '0.90' }] },
        ],
      },
    },
  },
  {
    id: 'causal-loop', name: 'Causal loop diagram', group: 'systems', family: 'loop', intents: ['causal-loop'], shape: 'graph', prim: 'graph-ring',
    params: { variant: 'causal' }, aliases: ['cld', 'causal-loop-diagram', 'feedback-loops'],
    use: 'Variables push each other up (+) or down (−) and the pushes come back around as reinforcing/balancing loops.',
    example: {
      nodes: [{ id: 'rate', label: 'Interest rate' }, { id: 'borrow', label: 'Borrowing' }, { id: 'spend', label: 'Spending' }, { id: 'inflation', label: 'Inflation' }, { id: 'prices', label: 'Prices' }],
      edges: [
        { from: 'rate', to: 'borrow', sign: '-' }, { from: 'borrow', to: 'spend', sign: '+' }, { from: 'spend', to: 'prices', sign: '+' },
        { from: 'prices', to: 'inflation', sign: '+' }, { from: 'inflation', to: 'rate', sign: '+', dashed: true, label: 'central bank reacts' },
      ],
      loops: [{ type: 'B', label: 'rates cool inflation' }],
    },
  },
  {
    id: 'feedback-cycle', name: 'Feedback cycle', group: 'systems', family: 'loop', intents: ['causal-loop', 'process'], shape: 'graph', prim: 'graph-ring',
    params: { variant: 'cycle' }, aliases: ['cycle', 'cycle-diagram', 'virtuous-cycle', 'vicious-cycle'],
    use: 'A repeating sequence where the last step feeds the first (event loop, learning loop, flywheel).',
    example: {
      nodes: [{ id: 'timers', label: 'Timers' }, { id: 'poll', label: 'Poll I/O' }, { id: 'check', label: 'setImmediate' }, { id: 'close', label: 'Close callbacks' }],
      edges: [{ from: 'timers', to: 'poll', label: 'expired callbacks run' }, { from: 'poll', to: 'check', label: 'I/O done' }, { from: 'check', to: 'close' }, { from: 'close', to: 'timers', label: 'next tick' }],
      loops: [{ type: 'R', label: 'Node.js event loop' }],
    },
  },
  {
    id: 'control-loop', name: 'Control loop', group: 'systems', family: 'loop', intents: ['causal-loop', 'process'], shape: 'graph', prim: 'graph-ring',
    params: { variant: 'control' }, aliases: ['feedback-control', 'pid-loop', 'closed-loop'],
    use: 'A controller measures the output, compares it with a target and corrects (thermostat, autoscaler, TCP congestion).',
    example: {
      nodes: [{ id: 'target', label: 'Target: 60% CPU' }, { id: 'cmp', label: 'Σ' }, { id: 'ctl', label: 'Autoscaler' }, { id: 'pods', label: 'Pods' }, { id: 'metrics', label: 'Metrics server' }, { id: 'load', label: 'Traffic spike' }],
      edges: [
        { from: 'target', to: 'cmp', sign: '+' }, { from: 'cmp', to: 'ctl', label: 'error' }, { from: 'ctl', to: 'pods', label: 'replicas' },
        { from: 'pods', to: 'metrics', label: 'CPU %' }, { from: 'metrics', to: 'cmp', sign: '-' }, { from: 'load', to: 'pods' },
      ],
    },
  },
  {
    id: 'event-bus', name: 'Event bus', group: 'systems', family: 'bus', intents: ['flow', 'network'], shape: 'graph', prim: 'graph-bus',
    aliases: ['pub-sub', 'message-bus', 'kafka-topology', 'event-driven'],
    use: 'Producers publish events to a shared bus and consumers subscribe, never calling each other directly.',
    example: {
      nodes: [
        { id: 'kafka', label: 'Kafka · orders topic', kind: 'bus' }, { id: 'checkout', label: 'Checkout', kind: 'producer' }, { id: 'admin', label: 'Admin panel', kind: 'producer' },
        { id: 'email', label: 'Email service', kind: 'consumer' }, { id: 'stock', label: 'Inventory', kind: 'consumer' }, { id: 'bi', label: 'Analytics', kind: 'consumer' },
      ],
      edges: [
        { from: 'checkout', to: 'email', label: 'OrderPlaced' }, { from: 'checkout', to: 'stock', label: 'OrderPlaced' }, { from: 'admin', to: 'stock', label: 'OrderCancelled' },
        { from: 'checkout', to: 'bi', label: 'OrderPlaced' }, { from: 'admin', to: 'bi', label: 'OrderCancelled' },
      ],
    },
  },
  {
    id: 'network-topology', name: 'Network topology', group: 'systems', family: 'nodes', intents: ['network'], shape: 'graph', prim: 'graph-radial',
    params: { arrows: false }, aliases: ['topology', 'network-map', 'infrastructure-map'],
    use: 'Which machines connect to which, and how many hops from the core each one sits.',
    example: {
      nodes: [
        { id: 'core', label: 'Core router', kind: 'router' }, { id: 'fw', label: 'Firewall' }, { id: 'sw1', label: 'Switch A', kind: 'switch' }, { id: 'sw2', label: 'Switch B', kind: 'switch' },
        { id: 'web', label: 'Web servers' }, { id: 'db', label: 'Postgres', kind: 'db' }, { id: 'wifi', label: 'Office Wi-Fi' }, { id: 'isp', label: 'ISP uplink' },
      ],
      edges: [{ from: 'core', to: 'fw' }, { from: 'fw', to: 'isp', label: '1 Gbps' }, { from: 'core', to: 'sw1' }, { from: 'core', to: 'sw2' }, { from: 'sw1', to: 'web' }, { from: 'sw1', to: 'db' }, { from: 'sw2', to: 'wifi' }],
    },
  },
  {
    id: 'hub-spoke', name: 'Hub and spoke', group: 'systems', family: 'hub', intents: ['network', 'flow'], shape: 'graph', prim: 'graph-radial',
    params: { variant: 'hub' }, aliases: ['star', 'hub-and-spoke', 'star-topology'],
    use: 'One central thing that everything else talks to (API gateway, kernel, message broker, a central idea).',
    example: {
      start: 'gw',
      nodes: [{ id: 'gw', label: 'API gateway' }, { id: 'users', label: 'Users svc' }, { id: 'orders', label: 'Orders svc' }, { id: 'pay', label: 'Payments' }, { id: 'search', label: 'Search' }, { id: 'web', label: 'Web app' }, { id: 'mobile', label: 'Mobile app' }],
      edges: [{ from: 'web', to: 'gw', label: 'HTTPS' }, { from: 'mobile', to: 'gw', label: 'HTTPS' }, { from: 'gw', to: 'users' }, { from: 'gw', to: 'orders' }, { from: 'gw', to: 'pay', label: 'mTLS' }, { from: 'gw', to: 'search' }],
    },
  },
  {
    id: 'concept-map', name: 'Concept map', group: 'systems', family: 'nodes', intents: ['network', 'definition'], shape: 'graph', prim: 'graph-layered',
    params: { dir: 'LR', variant: 'concept' }, aliases: ['concept-graph', 'knowledge-map'],
    use: 'How ideas relate, where each edge label makes a sentence: "process — has a → PCB".',
    example: {
      nodes: [{ id: 'process', label: 'Process' }, { id: 'pcb', label: 'PCB' }, { id: 'thread', label: 'Thread' }, { id: 'stack', label: 'Stack' }, { id: 'heap', label: 'Address space' }, { id: 'sched', label: 'Scheduler' }],
      edges: [
        { from: 'process', to: 'pcb', label: 'is described by' }, { from: 'process', to: 'thread', label: 'contains one or more' }, { from: 'process', to: 'heap', label: 'owns' },
        { from: 'thread', to: 'stack', label: 'has its own' }, { from: 'thread', to: 'heap', label: 'shares' }, { from: 'sched', to: 'thread', label: 'picks the next' },
      ],
    },
  },
  {
    id: 'stock-and-flow', name: 'Stock and flow', group: 'systems', family: 'nodes', intents: ['flow', 'causal-loop'], shape: 'graph', prim: 'graph-layered',
    params: { dir: 'LR', variant: 'stock' }, aliases: ['stock-flow', 'system-dynamics', 'bathtub'],
    use: 'Something accumulates (a stock) because of inflows and outflows: queues, bank balances, memory, backlog.',
    example: {
      nodes: [
        { id: 'in', label: 'arrivals', kind: 'cloud' }, { id: 'queue', label: 'Request queue', kind: 'stock', note: 'backlog grows if in > out' },
        { id: 'out', label: 'served', kind: 'cloud' }, { id: 'workers', label: 'worker count', kind: 'aux' },
      ],
      edges: [{ from: 'in', to: 'queue', label: '120 req/s' }, { from: 'queue', to: 'out', label: '100 req/s' }, { from: 'workers', to: 'out', label: 'sets rate' }],
    },
  },
  {
    id: 'sequence-diagram', name: 'Sequence diagram', group: 'systems', family: 'lanes', intents: ['process', 'chronology'], shape: 'sequence', prim: 'graph-seq',
    aliases: ['sequence', 'message-sequence', 'call-flow'],
    use: 'Who sends what to whom, in time order: protocols, API calls, auth handshakes.',
    example: {
      actors: ['Browser', 'App server', 'Auth (OAuth)'],
      messages: [
        { from: 'Browser', to: 'App server', label: 'GET /dashboard' },
        { from: 'App server', to: 'Browser', label: '302 → /authorize', reply: true },
        { from: 'Browser', to: 'Auth (OAuth)', label: 'login + consent' },
        { from: 'Auth (OAuth)', to: 'Browser', label: 'redirect with ?code', reply: true },
        { from: 'Browser', to: 'App server', label: 'GET /callback?code' },
        { from: 'App server', to: 'Auth (OAuth)', label: 'exchange code for token', note: 'server-to-server: the secret never touches the browser' },
        { from: 'Auth (OAuth)', to: 'App server', label: 'access token', reply: true },
      ],
    },
  },
  {
    id: 'swimlane', name: 'Swimlane', group: 'systems', family: 'lanes', intents: ['process'], shape: 'lanes', prim: 'graph-lanes',
    aliases: ['swimlanes', 'cross-functional-flow', 'responsibility-flow'],
    use: 'A process where ownership changes hands: each lane is a role, the hand-offs are where things go wrong.',
    example: {
      lanes: ['Developer', 'CI', 'Reviewer', 'Release'],
      steps: [
        { lane: 'Developer', label: 'Open pull request' }, { lane: 'CI', label: 'Run tests + lint' }, { lane: 'Reviewer', label: 'Review diff' },
        { lane: 'Developer', label: 'Address comments' }, { lane: 'Reviewer', label: 'Approve' }, { lane: 'Release', label: 'Merge + tag' },
      ],
    },
  },
  {
    id: 'org-chart', name: 'Org chart', group: 'systems', family: 'tree', intents: ['hierarchy'], shape: 'tree', prim: 'graph-tree',
    params: { links: 'elbow' }, aliases: ['hierarchy-tree', 'tree-chart', 'class-hierarchy'],
    use: 'Strict parent → child structure read top-down: reporting lines, class inheritance, DOM nesting.',
    example: {
      root: {
        name: 'Exception', children: [
          { name: 'IOException', children: [{ name: 'FileNotFound' }, { name: 'EOFException' }] },
          { name: 'RuntimeException', note: 'unchecked', children: [{ name: 'NullPointer' }, { name: 'IndexOutOfBounds' }, { name: 'Arithmetic' }] },
        ],
      },
    },
  },
  {
    id: 'mind-map', name: 'Mind map', group: 'models', family: 'hub', intents: ['hierarchy', 'definition'], shape: 'tree', prim: 'graph-tree',
    params: { variant: 'radial' }, aliases: ['mindmap', 'radial-tree', 'topic-map'],
    use: 'One central topic branching into sub-topics for a quick overview of a whole chapter.',
    example: {
      root: {
        name: 'Operating systems', children: [
          { name: 'Processes', children: [{ name: 'States' }, { name: 'PCB' }, { name: 'Context switch' }] },
          { name: 'Scheduling', children: [{ name: 'FCFS' }, { name: 'SJF' }, { name: 'Round robin' }] },
          { name: 'Sync', children: [{ name: 'Mutex' }, { name: 'Semaphore' }, { name: 'Deadlock' }] },
          { name: 'Memory', children: [{ name: 'Paging' }, { name: 'Virtual memory' }] },
        ],
      },
    },
  },
  {
    id: 'indented-tree', name: 'Indented tree', group: 'systems', family: 'outline', intents: ['hierarchy'], shape: 'tree', prim: 'graph-tree',
    params: { variant: 'outline' }, aliases: ['file-tree', 'outline', 'directory-tree', 'project-structure'],
    use: 'Deep, label-heavy hierarchies read like a file tree: project folders, table of contents, nested config.',
    example: {
      root: {
        name: 'my_app/', children: [
          { name: 'android/', note: 'native Android shell' }, { name: 'ios/', note: 'native iOS shell' },
          { name: 'lib/', note: 'your Dart code', children: [{ name: 'main.dart', note: 'entry point: runApp()' }, { name: 'screens/' }, { name: 'widgets/' }] },
          { name: 'test/' }, { name: 'pubspec.yaml', note: 'packages + assets' },
        ],
      },
    },
  },
  {
    id: 'fishbone', name: 'Fishbone (Ishikawa)', group: 'systems', family: 'spine', intents: ['causal-loop', 'anatomy'], shape: 'tree', prim: 'graph-tree',
    params: { variant: 'fishbone' }, aliases: ['ishikawa', 'cause-and-effect', 'root-cause'],
    use: 'Root-cause analysis: one effect at the head, causes grouped by category along the ribs.',
    example: {
      root: {
        name: 'API p99 latency 2s', children: [
          { name: 'Database', children: [{ name: 'Missing index' }, { name: 'Lock waits' }] },
          { name: 'Code', children: [{ name: 'N+1 queries' }, { name: 'Sync JSON parse' }] },
          { name: 'Infra', children: [{ name: 'Cold starts' }, { name: 'Noisy neighbour' }] },
          { name: 'Network', children: [{ name: 'Cross-region calls' }] },
        ],
      },
    },
  },
  {
    id: 'black-box', name: 'Black box', group: 'systems', family: 'io', intents: ['anatomy', 'process'], shape: 'io', prim: 'graph-io',
    aliases: ['input-output', 'ipo', 'function-box'],
    use: 'Explain a function/system by what goes in and what comes out, before opening it up.',
    example: {
      inputs: ['Source code (.c)', 'Header files', 'Compiler flags -O2'], process: 'Compiler (gcc)', detail: 'preprocess → compile → assemble → link',
      outputs: ['Executable a.out', 'Warnings'],
    },
  },
  {
    id: 'process-chevrons', name: 'Process chevrons', group: 'systems', family: 'chevrons', intents: ['process', 'chronology'], shape: 'steps', prim: 'graph-chain',
    aliases: ['chevrons', 'stages', 'value-chain', 'phases'],
    use: 'A short linear process (3–7 stages) where order matters and each stage gets one line of detail.',
    example: {
      steps: [
        { title: 'Fetch', body: 'Read the next instruction at the program counter' },
        { title: 'Decode', body: 'Work out the opcode and the registers it uses' },
        { title: 'Execute', body: 'The ALU does the arithmetic or the jump' },
        { title: 'Memory', body: 'Load or store if the instruction needs RAM' },
        { title: 'Write back', body: 'Result lands in the destination register' },
      ],
    },
  },
  {
    id: 'domino-chain', name: 'Domino chain', group: 'models', family: 'chain', intents: ['causal-loop', 'process'], shape: 'steps', prim: 'graph-chain',
    params: { variant: 'domino' }, aliases: ['cause-effect-chain', 'chain-reaction', 'knock-on-effects'],
    use: 'One cause knocks over the next, step by step, to an end effect (a cascade failure, a chain of reasoning).',
    example: {
      steps: [
        { title: 'Disk fills up on the DB server', body: 'logs were never rotated' },
        { title: 'Postgres cannot write WAL', body: 'every INSERT starts failing' },
        { title: 'API returns 500 on checkout' },
        { title: 'Retries triple the load', body: 'clients retry with no back-off' },
        { title: 'Whole site goes down' },
      ],
    },
  },
];
