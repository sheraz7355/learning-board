// A small, SAFE arithmetic language for what-if sandboxes: numbers, variables, + - * / ^ %, parentheses,
// unary minus, a few functions and constants. Parsed once into a tree; no eval, no Function.

type Node =
  | { k: 'n'; v: number }
  | { k: 'v'; name: string }
  | { k: 'u'; op: '-' | '+'; a: Node }
  | { k: 'b'; op: '+' | '-' | '*' | '/' | '^' | '%'; a: Node; b: Node }
  | { k: 'f'; name: string; args: Node[] };

const FUNCS: Record<string, { n: [number, number]; f: (...a: number[]) => number }> = {
  min: { n: [1, 16], f: Math.min }, max: { n: [1, 16], f: Math.max }, abs: { n: [1, 1], f: Math.abs },
  sqrt: { n: [1, 1], f: Math.sqrt }, log: { n: [1, 2], f: (x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)) },
  ln: { n: [1, 1], f: Math.log }, exp: { n: [1, 1], f: Math.exp }, pow: { n: [2, 2], f: Math.pow },
  round: { n: [1, 2], f: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d }, floor: { n: [1, 1], f: Math.floor },
  ceil: { n: [1, 1], f: Math.ceil }, sin: { n: [1, 1], f: Math.sin }, cos: { n: [1, 1], f: Math.cos }, tan: { n: [1, 1], f: Math.tan },
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

type Tok = { t: 'num' | 'id' | 'op' | '(' | ')' | ','; v: string; at: number };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (num) { out.push({ t: 'num', v: num[0], at: i }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ t: 'id', v: id[0], at: i }); i += id[0].length; continue; }
    if (c === '*' && src[i + 1] === '*') { out.push({ t: 'op', v: '^', at: i }); i += 2; continue; }
    if ('+-*/^%×÷−'.includes(c)) { out.push({ t: 'op', v: c === '×' ? '*' : c === '÷' ? '/' : c === '−' ? '-' : c, at: i }); i++; continue; }
    if (c === '(' || c === ')' || c === ',') { out.push({ t: c, v: c, at: i }); i++; continue; }
    throw new Error(`Unexpected "${c}" at position ${i + 1}`);
  }
  return out;
}

function parse(src: string): Node {
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];
  const fail = (msg: string): never => { throw new Error(`${msg} at position ${(peek()?.at ?? src.length) + 1}`); };
  const expect = (t: Tok['t']) => { if (peek()?.t !== t) fail(`Expected "${t}"`); return toks[p++]; };

  // expr := term (('+'|'-') term)*
  const expr = (): Node => {
    let a = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) { const op = toks[p++].v as '+' | '-'; a = { k: 'b', op, a, b: term() }; }
    return a;
  };
  // term := unary (('*'|'/'|'%') unary | implicit-multiply)*
  const term = (): Node => {
    let a = unary();
    for (;;) {
      const t = peek();
      if (t?.t === 'op' && (t.v === '*' || t.v === '/' || t.v === '%')) { p++; a = { k: 'b', op: t.v as '*' | '/' | '%', a, b: unary() }; }
      else if (t && (t.t === 'id' || t.t === '(') && a.k === 'n') a = { k: 'b', op: '*', a, b: unary() }; // 2x, 2(x+1)
      else return a;
    }
  };
  // unary := ('-'|'+') unary | power
  const unary = (): Node => {
    const t = peek();
    if (t?.t === 'op' && (t.v === '-' || t.v === '+')) { p++; return { k: 'u', op: t.v as '-' | '+', a: unary() }; }
    return power();
  };
  // power := atom ('^' unary)?   (right associative; -2^2 = -4)
  const power = (): Node => {
    const a = atom();
    if (peek()?.t === 'op' && peek().v === '^') { p++; return { k: 'b', op: '^', a, b: unary() }; }
    return a;
  };
  const atom = (): Node => {
    const t = peek();
    if (!t) return fail('Unexpected end of formula');
    if (t.t === 'num') { p++; return { k: 'n', v: Number(t.v) }; }
    if (t.t === '(') { p++; const e = expr(); expect(')'); return e; }
    if (t.t === 'id') {
      p++;
      const name = t.v;
      if (peek()?.t === '(') {
        const fn = FUNCS[name.toLowerCase()];
        if (!fn) { p--; return fail(`Unknown function "${name}"`); }
        p++;
        const args: Node[] = [];
        if (peek()?.t !== ')') { args.push(expr()); while (peek()?.t === ',') { p++; args.push(expr()); } }
        expect(')');
        if (args.length < fn.n[0] || args.length > fn.n[1]) throw new Error(`${name}() takes ${fn.n[0] === fn.n[1] ? fn.n[0] : `${fn.n[0]}–${fn.n[1]}`} argument${fn.n[1] === 1 ? '' : 's'}, got ${args.length}`);
        return { k: 'f', name: name.toLowerCase(), args };
      }
      return { k: 'v', name };
    }
    return fail(`Unexpected "${t.v}"`);
  };
  const root = expr();
  if (p < toks.length) fail(`Unexpected "${toks[p].v}"`);
  return root;
}

function collect(n: Node, out: Set<string>) {
  if (n.k === 'v') { if (!(n.name.toLowerCase() in CONSTS)) out.add(n.name); }
  else if (n.k === 'u') collect(n.a, out);
  else if (n.k === 'b') { collect(n.a, out); collect(n.b, out); }
  else if (n.k === 'f') n.args.forEach((a) => collect(a, out));
}

function run(n: Node, vars: Record<string, number>): number {
  switch (n.k) {
    case 'n': return n.v;
    case 'v': {
      if (n.name in vars) return vars[n.name];
      const c = CONSTS[n.name.toLowerCase()];
      if (c !== undefined) return c;
      throw new Error(`No value for "${n.name}"`);
    }
    case 'u': return n.op === '-' ? -run(n.a, vars) : run(n.a, vars);
    case 'f': return FUNCS[n.name].f(...n.args.map((a) => run(a, vars)));
    case 'b': {
      const a = run(n.a, vars), b = run(n.b, vars);
      switch (n.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return a / b;
        case '%': return a % b;
        case '^': return a ** b;
      }
    }
  }
}

/** Compile a formula once; evaluate it many times. Throws a readable Error (with position) on bad input. */
export function compile(src: string): { eval(vars: Record<string, number>): number; vars: string[] } {
  const tree = parse(String(src ?? ''));
  const names = new Set<string>();
  collect(tree, names);
  return { eval: (vars) => run(tree, vars), vars: [...names] };
}
