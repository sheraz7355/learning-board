import { expect, test } from 'vitest';
import { markTerms } from './Glossary';

const g = [{ term: 'datagram', meaning: 'm' }, { term: 'head-of-line blocking', meaning: 'm' }, { term: 'O(n)', meaning: 'm' }, { term: 'head', meaning: 'm' }];
test('marks whole words, plurals, symbols; longest first; first occurrence only', () => {
  const s = markTerms('Datagrams avoid head-of-line blocking; the head waits. O(n) beats O(n²). datagram again', g);
  const marked = s.filter((x) => typeof x !== 'string').map((x) => (x as { text: string }).text);
  expect(marked).toEqual(['Datagrams', 'head-of-line blocking', 'head', 'O(n)']);
  expect(s.map((x) => (typeof x === 'string' ? x : x.text)).join('')).toBe('Datagrams avoid head-of-line blocking; the head waits. O(n) beats O(n²). datagram again');
});
test('does not match inside other words', () => {
  expect(markTerms('overhead heading', [{ term: 'head', meaning: 'm' }])).toEqual(['overhead heading']);
});
test('skip set: a term is marked once per block', () => {
  const skip = new Set<string>();
  markTerms('a datagram', g, skip);
  expect(markTerms('another datagram', g, skip)).toEqual(['another datagram']);
});
