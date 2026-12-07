import { describe, expect, it } from 'vitest';
import { compile } from './expr';

const ev = (s: string, v: Record<string, number> = {}) => compile(s).eval(v);

describe('expr', () => {
  it('does arithmetic with precedence', () => {
    expect(ev('1 + 2 * 3')).toBe(7);
    expect(ev('(1 + 2) * 3')).toBe(9);
    expect(ev('2 ^ 3 ^ 2')).toBe(512);
    expect(ev('-2 ^ 2')).toBe(-4);
    expect(ev('10 % 4')).toBe(2);
    expect(ev('2 ** 10')).toBe(1024);
    expect(ev('7 / 2')).toBe(3.5);
  });
  it('uses variables, functions and constants', () => {
    expect(ev('P * (1 + r/100) ^ n', { P: 1000, r: 10, n: 2 })).toBeCloseTo(1210);
    expect(ev('max(a, b, 3)', { a: 1, b: 9 })).toBe(9);
    expect(ev('round(pi, 2)')).toBe(3.14);
    expect(ev('sqrt(16) + abs(-2) + log(100) + ln(e)')).toBe(9);
    expect(ev('2x + 1', { x: 3 })).toBe(7);
    expect(compile('a * b + pi + c').vars.sort()).toEqual(['a', 'b', 'c']);
  });
  it('rejects unsafe or broken input with a position', () => {
    expect(() => compile('alert(1)')).toThrow(/Unknown function "alert"/);
    expect(() => compile('1 +')).toThrow(/position/);
    expect(() => compile('2 $ 3')).toThrow(/Unexpected "\$" at position 3/);
    expect(() => compile('(1 + 2')).toThrow(/Expected "\)"/);
    expect(() => compile('constructor.constructor("x")')).toThrow();
    expect(() => ev('x + 1')).toThrow(/No value for "x"/);
    expect(() => compile('pow(2)')).toThrow(/takes 2 arguments/);
  });
});
