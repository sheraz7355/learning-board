import { describe, expect, it } from 'vitest';
import { fontSizeForWriting, scaleOf } from './textSize';

describe('neat text size', () => {
  it('makes letters as tall as the writing at scale 1', () => {
    // "The art of doing": tall letters (0.8) and a tail (0.375) → the writing spans 1.175 × the font size.
    expect(fontSizeForWriting('The art of doing', 117.5, 1)).toBe(100);
    // "now": small letters only (0.42 + 0.07).
    expect(fontSizeForWriting('now', 49, 1)).toBe(100);
  });

  it('is smaller than the writing by default', () => {
    expect(scaleOf(null)).toBe(0.6);
    expect(fontSizeForWriting('The art of doing', 117.5, scaleOf('small'))).toBe(60);
    // Much smaller than the old rule, which made it about 1.1 × the whole writing height (≈129 here).
    expect(fontSizeForWriting('The art of doing', 117.5, scaleOf('small'))).toBeLessThan(117.5 * 1.1 / 2);
  });

  it('stays readable and bounded', () => {
    expect(fontSizeForWriting('a', 2, 0.6)).toBe(12);
    expect(fontSizeForWriting('Hello', 5000, 1)).toBe(160);
  });
});
