import { describe, expect, it } from 'vitest';
import {
  addFolder, allItems, applyGroups, buildTree, emptyTree, findNode, folderKey, keepWhereTheyAre, lectureOf, move,
  placeImported, prefixOf, removeFolder, ROOT, suggestGroups, visibleRows, type Entry, type Tree,
} from './tree';

const DSA = [
  'DSA Series 1–20: the roadmap', 'L1 · Flowcharts & pseudocode', 'L1 · From code to a running program',
  'L2 · Variables & data types', 'L2 · Operators', 'L3 · if / else, ternary & switch', 'L3 · Loops traced: for, while, do-while',
  'L4 · Patterns: rows × columns', 'L4 · Pyramid, diamond, butterfly', 'L8a · Arrays: search, min & max', 'L8b · Reverse with two pointers',
  'L10a · Max subarray: brute force', 'L10b · Kadane\'s algorithm', 'L12 · Time & space complexity',
];
// Made in this order (the imported zip's order), so "rank" = position.
const boards: Entry[] = DSA.map((name, i) => ({ key: `b:${i}`, name, home: ROOT, rank: i }));
const lessons: Entry[] = ['How a web page reaches you', 'OS exam · which topics are hard', 'OS · Peterson\'s solution', 'OS · Semaphores',
  'Mid Q1 · String interpolation', 'Mid Q2 · switch: days in a month', 'Blu Sky\'s test line']
  .map((name, i) => ({ key: `l:${i}`, name, home: 'lessons', rank: i }));
const names = (t: Tree, es: Entry[]) => buildTree(t, es).map((n) => n.name);

describe('folders', () => {
  it('sorts like files: folders first, then by name with numbers in order', () => {
    let t = emptyTree();
    [t] = addFolder(t, 'Lecture 10');
    [t] = addFolder(t, 'Lecture 2');
    const es: Entry[] = [{ key: 'b:x', name: 'L10 · b', home: ROOT, rank: 0 }, { key: 'b:y', name: 'L2 · a', home: ROOT, rank: 1 }];
    expect(names(t, es)).toEqual(['Lecture 2', 'Lecture 10', 'Lessons', 'L2 · a', 'L10 · b']);
  });

  it('lessons sit in the Lessons folder until moved', () => {
    const tree = buildTree(emptyTree(), lessons);
    expect(tree.map((n) => n.key)).toEqual([folderKey('lessons')]);
    expect(tree[0].count).toBe(lessons.length);
  });

  it('keeps an order you dragged, and puts new things after it', () => {
    let t = emptyTree();
    const es: Entry[] = ['a', 'b', 'c'].map((n, i) => ({ key: `b:${n}`, name: n, home: ROOT, rank: i }));
    const sibs = buildTree(t, es).map((n) => n.key);
    t = move(t, ['b:c'], ROOT, { before: 'b:a', siblings: sibs });
    expect(names(t, es)).toEqual(['Lessons', 'c', 'a', 'b']);
    expect(names(t, [...es, { key: 'b:0', name: '0', home: ROOT, rank: 9 }])).toEqual(['Lessons', 'c', 'a', 'b', '0']);
  });

  it('never puts a folder inside itself', () => {
    let t = emptyTree();
    let a: string, b: string;
    [t, a] = addFolder(t, 'A');
    [t, b] = addFolder(t, 'B', a);
    expect(move(t, [folderKey(a)], b)).toBe(t);
    expect(move(t, [folderKey(a)], a)).toBe(t);
  });

  it('removing a folder keeps what was inside it, one level up', () => {
    let t = emptyTree();
    let a: string, b: string;
    [t, a] = addFolder(t, 'A');
    [t, b] = addFolder(t, 'B', a);
    t = move(t, ['b:1'], b);
    t = removeFolder(t, b);
    const tree = buildTree(t, [{ key: 'b:1', name: 'one', home: ROOT, rank: 0 }]);
    expect(findNode(tree, folderKey(a))!.children.map((n) => n.key)).toEqual(['b:1']);
    // Removing the Lessons folder sends lessons to the top level.
    t = removeFolder(t, 'lessons');
    expect(buildTree(t, lessons.slice(0, 1)).map((n) => n.key)).toContain('l:0');
  });

  it('shows only what is inside open folders', () => {
    let t = emptyTree();
    let a: string;
    [t, a] = addFolder(t, 'A');
    t = move(t, ['b:1'], a);
    const es = [{ key: 'b:1', name: 'one', home: ROOT, rank: 0 }];
    expect(visibleRows(buildTree(t, es), new Set()).map((n) => n.key)).not.toContain('b:1');
    expect(visibleRows(buildTree(t, es), new Set([a])).map((n) => n.key)).toContain('b:1');
    expect(allItems(buildTree(t, es))[0].folders).toEqual([folderKey(a)]);
  });

  it('a .zip with folders comes back in the same folders and order', () => {
    const t = placeImported(emptyTree(), [
      { key: 'b:2', path: ['DSA', 'Lecture 2'] }, { key: 'b:1', path: ['DSA', 'Lecture 2'] }, { key: 'b:9', path: [] },
    ]);
    const tree = buildTree(t, [
      { key: 'b:1', name: 'Operators', home: ROOT, rank: 0 }, { key: 'b:2', name: 'Variables', home: ROOT, rank: 1 }, { key: 'b:9', name: 'z', home: ROOT, rank: 2 },
    ]);
    const dsa = tree.find((n) => n.name === 'DSA')!;
    expect(dsa.children[0].name).toBe('Lecture 2');
    expect(dsa.children[0].children.map((n) => n.name)).toEqual(['Variables', 'Operators']);
  });
});

describe('tidy up', () => {
  it('reads lecture numbers and name prefixes', () => {
    expect(lectureOf('L4 · Patterns')).toEqual({ n: 4, part: '' });
    expect(lectureOf('L13b · Pow(x, n)')).toEqual({ n: 13, part: 'b' });
    expect(lectureOf('Lecture 7 part 2')).toEqual({ n: 7, part: '' });
    expect(lectureOf('Lec04: arrays')).toEqual({ n: 4, part: '' });
    expect(lectureOf('Lessons')).toBeNull();
    expect(lectureOf('Linked list 2')).toBeNull();
    expect(lectureOf('Lab 3')).toBeNull();
    expect(prefixOf('OS exam · which topics are hard')).toBe('OS');
    expect(prefixOf('Mid Q1 · String interpolation')).toBe('Mid');
    expect(prefixOf('DSA Series 1–20: the roadmap')).toBeNull();
  });

  it('suggests a folder per lecture, and folders for lessons that share a prefix', () => {
    const t = emptyTree();
    const g = suggestGroups(t, [...boards, ...lessons]);
    expect(g.filter((x) => x.lecture).map((x) => x.name)).toEqual(['Lecture 1', 'Lecture 2', 'Lecture 3', 'Lecture 4', 'Lecture 8', 'Lecture 10', 'Lecture 12']);
    expect(g.filter((x) => !x.lecture).map((x) => [x.name, x.parent, x.keys.length])).toEqual([['Mid', 'lessons', 2], ['OS', 'lessons', 3]]);
  });

  it('grouping keeps part 1 before part 2, and leaves the rest alone', () => {
    const es = [...boards, ...lessons];
    const t = applyGroups(emptyTree(), suggestGroups(emptyTree(), es), es);
    const tree = buildTree(t, es);
    expect(tree.map((n) => n.name)).toEqual(['Lecture 1', 'Lecture 2', 'Lecture 3', 'Lecture 4', 'Lecture 8', 'Lecture 10', 'Lecture 12', 'Lessons', 'DSA Series 1–20: the roadmap']);
    const l2 = tree.find((n) => n.name === 'Lecture 2')!;
    expect(l2.children.map((n) => n.name)).toEqual(['L2 · Variables & data types', 'L2 · Operators']);
    const l4 = tree.find((n) => n.name === 'Lecture 4')!;
    expect(l4.children.map((n) => n.name)).toEqual(['L4 · Patterns: rows × columns', 'L4 · Pyramid, diamond, butterfly']);
    const ls = tree.find((n) => n.name === 'Lessons')!;
    expect(ls.children.map((n) => n.name)).toEqual(['Mid', 'OS', 'Blu Sky\'s test line', 'How a web page reaches you']);
    // Nothing more to suggest afterwards.
    expect(suggestGroups(t, es)).toEqual([]);
  });

  it('a new lecture board joins its folder; "not now" stops the suggestion', () => {
    const es = [...boards];
    let t = applyGroups(emptyTree(), suggestGroups(emptyTree(), es), es);
    const extra: Entry = { key: 'b:new', name: 'L4 · Practice', home: ROOT, rank: 99 };
    const g = suggestGroups(t, [...es, extra]);
    expect(g.map((x) => [x.name, x.keys])).toEqual([['Lecture 4', ['b:new']]]);
    t = keepWhereTheyAre(t, g);
    expect(suggestGroups(t, [...es, extra])).toEqual([]);
  });
});
